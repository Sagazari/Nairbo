'use strict';
// Voz da Nairbo sem chave e sem cartão: Piper (modelo pt-BR "faber") rodando no próprio servidor,
// via sherpa-onnx. O pacote e a voz são baixados uma vez por tools/voz-setup.js (no build ou, se faltar, em segundo plano).
const fs = require('node:fs');
const path = require('node:path');
const { spawn, fork } = require('node:child_process');

const MODEL_DIR_NAME = 'vits-piper-pt_BR-faber-medium';
const MODEL_FILE = 'pt_BR-faber-medium.onnx';

// Deixa o texto "falável": sem markdown, links ou símbolos soltos.
function prepareText(raw) {
  return String(raw || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[`*_#>~|]+/g, ' ')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Divide em frases curtas: gera mais rápido e o primeiro som sai antes.
function splitSentences(text, max = 260) {
  const parts = text.match(/[^.!?…;:\n]+[.!?…;:]*/g) || [text];
  const out = [];
  let cur = '';
  for (const p of parts.map((x) => x.trim()).filter(Boolean)) {
    if (p.length > max) { // frase enorme: corta em vírgulas/espaços
      if (cur) { out.push(cur); cur = ''; }
      let rest = p;
      while (rest.length > max) { let cut = rest.lastIndexOf(',', max); if (cut < 80) cut = rest.lastIndexOf(' ', max); if (cut < 1) cut = max; out.push(rest.slice(0, cut + 1).trim()); rest = rest.slice(cut + 1); }
      if (rest.trim()) out.push(rest.trim());
    } else if ((cur + ' ' + p).trim().length > max) { out.push(cur); cur = p; }
    else cur = (cur + ' ' + p).trim();
  }
  if (cur) out.push(cur);
  return out;
}

function encodeWav(samples, sampleRate) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + samples.length * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(sampleRate, 24); buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) { const v = Math.max(-1, Math.min(1, samples[i])); buf.writeInt16LE(Math.round(v < 0 ? v * 32768 : v * 32767), 44 + i * 2); }
  return buf;
}

function createPiper({ voiceDir, log = () => {}, setupScript } = {}) {
  const modelDir = path.join(voiceDir, MODEL_DIR_NAME);
  const installed = () => fs.existsSync(path.join(modelDir, MODEL_FILE)) && fs.existsSync(path.join(voiceDir, 'node_modules', 'sherpa-onnx-node'));
  const preferredInstalled = () => fs.existsSync(path.join(voiceDir, 'razo', 'razo.onnx'));
  let state = 'idle'; // idle | installing | starting | ready | error
  let voiceName = '', errorAt = 0;
  let worker = null, sampleRate = 22050, seq = 0, startPromise = null, lastError = '';
  const pending = new Map();

  // A síntese roda em um processo próprio; ocioso por IDLE_MS, ele é encerrado para liberar a memória do servidor.
  const IDLE_MS = Number(process.env.NAIRBO_VOICE_IDLE_MS) || 4 * 60_000;
  let idleTimer = null;
  // O ONNX Runtime reserva memória a cada tamanho novo de frase e não devolve. Reiniciamos o processo da voz antes de passar do limite.
  const RSS_LIMIT_MB = Number(process.env.NAIRBO_VOICE_RSS_MB) || 300;
  const childRssMb = () => { try { const m = /VmRSS:\s+(\d+) kB/.exec(fs.readFileSync(`/proc/${worker.pid}/status`, 'utf8')); return m ? Number(m[1]) / 1024 : 0; } catch { return 0; } };
  async function recycleIfHeavy() {
    if (!worker || pending.size) return;
    const mb = childRssMb();
    if (mb > RSS_LIMIT_MB) { log({ level: 'info', event: 'piper_recycle', rssMb: Math.round(mb) }); stopWorker(); await startWorker(); }
  }
  const armIdle = () => { clearTimeout(idleTimer); idleTimer = setTimeout(() => { if (state === 'ready' && !pending.size) { log({ level: 'info', event: 'piper_idle_unload' }); stopWorker(); } else armIdle(); }, IDLE_MS); idleTimer.unref?.(); };
  function stopWorker() { clearTimeout(idleTimer); const w = worker; worker = null; startPromise = null; if (state === 'ready' || state === 'starting') state = 'idle'; if (w) { w.removeAllListeners('exit'); w.kill(); } }
  function startWorker() {
    if (startPromise) return startPromise;
    state = 'starting';
    startPromise = new Promise((resolve, reject) => {
      const w = fork(path.join(__dirname, 'piper-worker.js'), [], { serialization: 'advanced', execArgv: ['--max-old-space-size=96'], env: { ...process.env, PIPER_CFG: JSON.stringify({ voiceDir, modelDir }) }, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] });
      let stderr = ''; w.stderr.on('data', (d) => { stderr = (stderr + d).slice(-1500); });
      const fail = (e) => { if (state === 'error') return; state = 'error'; errorAt = Date.now(); lastError = String(e && e.message || e); startPromise = null; worker = null; clearTimeout(idleTimer); for (const [, p] of pending) p.reject(new Error(lastError)); pending.clear(); reject(new Error(lastError)); log({ level: 'warn', event: 'piper_worker_failed', message: lastError, stderr: stderr.slice(-600) }); };
      w.on('message', (m) => {
        if (m.ready) { worker = w; sampleRate = m.sampleRate; voiceName = m.voice; state = 'ready'; log({ level: 'info', event: 'piper_ready', voice: m.voice }); armIdle(); resolve(); }
        else onResult(m);
      });
      w.once('error', fail); w.once('exit', (c) => fail(new Error('A voz encerrou inesperadamente (' + c + ')' + (stderr ? ': ' + stderr.trim().split('\n').pop().slice(0, 160) : ''))));
    });
    startPromise.catch(() => {});
    return startPromise;
  }
  function onResult(m) { const p = pending.get(m.id); if (!p) return; pending.delete(m.id); m.error ? p.reject(new Error(m.error)) : p.resolve(m); }

  // Instala o pacote + a voz em segundo plano, sem travar o servidor.
  function ensure(opts = {}) {
    if (state === 'installing' || state === 'starting' || state === 'ready') return;
    // Falha anterior: espera 60 s antes de tentar de novo (rede/instalação podem ter sido instabilidade passageira).
    if (state === 'error' && Date.now() - errorAt < 60_000) return;
    if (installed() && preferredInstalled()) { if (!opts.installOnly) startWorker().catch(() => {}); return; }
    if (!setupScript) { if (installed()) { startWorker().catch(() => {}); return; } state = 'error'; lastError = 'voz não instalada'; return; }
    state = 'installing';
    log({ level: 'info', event: 'piper_install_start' });
    // O npm precisa de uma pasta de cache gravável; no Render o HOME pode não ser.
    const env = { ...process.env, npm_config_cache: path.join(voiceDir, '.npm-cache'), HOME: process.env.HOME && fs.existsSync(process.env.HOME) ? process.env.HOME : voiceDir };
    const child = spawn(process.execPath, [setupScript, voiceDir], { stdio: ['ignore', 'pipe', 'pipe'], env });
    let output = '';
    const keep = (d) => { output = (output + d).slice(-4000); };
    child.stdout.on('data', keep); child.stderr.on('data', keep);
    const fail = (why) => { state = 'error'; errorAt = Date.now(); lastError = why; log({ level: 'warn', event: 'piper_install_failed', message: why, output: output.slice(-1500) }); };
    child.on('exit', (code) => {
      if (code === 0 && installed()) { state = 'idle'; log({ level: 'info', event: 'piper_install_done', voice: preferredInstalled() ? 'razo' : 'ausente' }); if (!opts.installOnly) startWorker().catch(() => {}); }
      else {
        // Mostra o motivo real (última linha de erro), não só o código de saída.
        const reason = output.trim().split('\n').reverse().find((l) => l.trim() && !/^npm (notice|warn)/i.test(l.trim()));
        fail('Instalação da voz falhou' + (reason ? ': ' + reason.trim().slice(0, 220) : ` (${code})`));
      }
    });
    child.on('error', (e) => fail('Não consegui iniciar a instalação da voz: ' + e.message));
  }

  const gen = (text, speed) => new Promise((resolve, reject) => { const id = ++seq; pending.set(id, { resolve, reject }); worker.send({ id, text, speed }); armIdle(); });

  async function synthesize(raw, { speed = 1.0, maxChars = 900 } = {}) {
    if (state !== 'ready') { ensure(); throw Object.assign(new Error('A voz local ainda está sendo preparada.'), { notReady: true }); }
    const text = prepareText(raw).slice(0, maxChars);
    if (!text) throw new Error('Sem texto para falar.');
    const chunks = [];
    let total = 0;
    for (const sentence of splitSentences(text, 200)) {
      await recycleIfHeavy();
      const r = await gen(sentence, speed);
      chunks.push(r.samples); total += r.samples.length;
      // pausa curta entre frases
      const gap = new Float32Array(Math.round(r.sampleRate * 0.12)); chunks.push(gap); total += gap.length;
    }
    const all = new Float32Array(total); let off = 0; for (const c of chunks) { all.set(c, off); off += c.length; }
    return encodeWav(all, sampleRate);
  }

  function waitReady(timeoutMs = 45000) {
    ensure();
    const started = Date.now();
    return new Promise((resolve, reject) => {
      const check = () => {
        if (state === 'ready') return resolve();
        if (state === 'error') return reject(new Error(lastError || 'A voz Razo não pôde ser iniciada.'));
        if (Date.now() - started >= timeoutMs) return reject(new Error('A voz Razo ainda está sendo preparada. Tente novamente em instantes.'));
        setTimeout(check, 250);
      };
      check();
    });
  }

  return { ensure, waitReady, synthesize, status: () => ({ state, error: lastError, voice: voiceName }), isReady: () => state === 'ready', close: () => stopWorker() };
}

module.exports = { createPiper, prepareText, splitSentences, encodeWav, MODEL_DIR_NAME, MODEL_FILE };
