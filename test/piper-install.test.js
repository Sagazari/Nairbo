'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createPiper } = require('../src/piper');

test('falha de instalação mostra o motivo real e não repete antes de 60 s', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'piper-'));
  const script = path.join(dir, 'setup.js');
  fs.writeFileSync(script, "console.error('Não foi possível instalar a voz Razo: download falhou (404)'); process.exit(1);");
  const logs = [];
  const piper = createPiper({ voiceDir: path.join(dir, 'voz'), setupScript: script, log: (o) => logs.push(o) });
  await assert.rejects(() => piper.waitReady(10000), /Instalação da voz falhou: Não foi possível instalar a voz Razo: download falhou \(404\)/);
  assert.equal(piper.status().state, 'error');
  assert.equal(logs.filter((l) => l.event === 'piper_install_start').length, 1);
  piper.ensure(); // dentro da janela de 60 s: não reinicia a instalação
  assert.equal(logs.filter((l) => l.event === 'piper_install_start').length, 1);
});

test('processo da voz é encerrado quando ocioso e volta sob demanda', { skip: !fs.existsSync('/tmp/voice-razo/razo/razo.onnx') }, async () => {
  process.env.NAIRBO_VOICE_IDLE_MS = '300';
  const logs = [];
  const piper = createPiper({ voiceDir: '/tmp/voice-razo', log: (o) => logs.push(o.event) });
  await piper.waitReady(60000);
  const wav = await piper.synthesize('Olá, tudo bem?');
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  await new Promise((r) => setTimeout(r, 1200));
  assert.equal(piper.status().state, 'idle');
  assert.ok(logs.includes('piper_idle_unload'));
  await piper.waitReady(60000);
  assert.equal(piper.status().state, 'ready');
  piper.close();
  delete process.env.NAIRBO_VOICE_IDLE_MS;
});
