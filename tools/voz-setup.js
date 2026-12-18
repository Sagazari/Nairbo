'use strict';
// Instala a voz local da Nairbo (Piper pt-BR rodando via sherpa-onnx). Idempotente: roda no build e/ou em segundo plano.
// Uso: node tools/voz-setup.js [pasta]   (padrão: ./.voice)
// Voz principal: Razo (Lucasllfs/Razo-piper-voice). Faber fica como reserva.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pipeline } = require('node:stream/promises');
const { Readable } = require('node:stream');

const PKG = 'sherpa-onnx-node@1.12.14'; // 2.x removeu o fonemizador embutido
const BASE = 'vits-piper-pt_BR-faber-medium'; // traz o espeak-ng-data e a voz de reserva
const URL_BASE = `https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${BASE}.tar.bz2`;
const RAZO_REPO = process.env.NAIRBO_VOICE_REPO || 'Lucasllfs/Razo-piper-voice';
const HF = process.env.NAIRBO_HF_HOST || 'https://huggingface.co'; // configurável para testes

// tokens.txt (símbolo -> id) a partir do .onnx.json do Piper.
function tokensFromConfig(config) {
  // Ordena pelo id (objetos JS põem as chaves "0"-"9" primeiro, o que mudaria a ordem original).
  const rows = Object.entries(config.phoneme_id_map).map(([symbol, ids]) => [symbol, ids[0]]).sort((x, y) => x[1] - y[1]);
  return rows.map(([symbol, id]) => `${symbol} ${id}`).join('\n') + '\n';
}

// O sherpa-onnx lê estes metadados dentro do próprio .onnx. Em protobuf, basta anexar entradas do campo 14 (metadata_props) ao fim do arquivo.
function metadataBytes(config) {
  const entries = {
    model_type: 'vits', comment: 'piper', language: config.language?.name_english || 'Portuguese', voice: config.espeak?.voice || 'pt-br',
    version: '1', has_espeak: '1', has_g2pw: '0', n_speakers: String(config.num_speakers || 1), sample_rate: String(config.audio?.sample_rate || 22050),
  };
  const varint = (n) => { const o = []; while (n > 127) { o.push((n & 127) | 128); n >>>= 7; } o.push(n); return Buffer.from(o); };
  const field = (tag, payload) => Buffer.concat([Buffer.from([tag]), varint(payload.length), payload]);
  return Buffer.concat(Object.entries(entries).map(([k, v]) => field(0x72, Buffer.concat([field(0x0a, Buffer.from(k)), field(0x12, Buffer.from(v))]))));
}

async function download(url, dest) {
  const downloadUrl = url.includes('huggingface.co/') && !url.includes('?') ? `${url}?download=true` : url;
  const res = await fetch(downloadUrl, { redirect: 'follow', cache: 'no-store', headers: { 'User-Agent': 'Nairbo-Voice-Installer/1.0', Accept: 'application/octet-stream' }, signal: AbortSignal.timeout(300000) });
  if (!res.ok) throw new Error(`download falhou (${res.status}): ${url}`);
  // Grava em disco aos poucos: não segura 70 MB na memória (o Render grátis tem 512 MB no total).
  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(dest));
}

async function main() {
  const dir = path.resolve(process.argv[2] || path.join(__dirname, '..', '.voice'));
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(path.join(dir, 'node_modules', 'sherpa-onnx-node'))) {
    if (!fs.existsSync(path.join(dir, 'package.json'))) fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"nairbo-voice","private":true}');
    const npm = spawnSync('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error', PKG], { cwd: dir, stdio: 'inherit' });
    if (npm.status !== 0) throw new Error('npm install falhou');
  }
  const baseDir = path.join(dir, BASE);
  if (!fs.existsSync(path.join(baseDir, 'pt_BR-faber-medium.onnx'))) {
    const tarball = path.join(dir, BASE + '.tar.bz2');
    await download(URL_BASE, tarball);
    const tar = spawnSync('tar', ['xjf', tarball, '-C', dir], { stdio: 'inherit' });
    fs.rmSync(tarball, { force: true });
    if (tar.status !== 0) throw new Error('extração da voz falhou');
  }
  // Voz Razo (preferida; se falhar, a Faber continua funcionando).
  const razoDir = path.join(dir, 'razo');
  if (!fs.existsSync(path.join(razoDir, 'razo.onnx'))) {
    try {
      const info = await (await fetch(`${HF}/api/models/${RAZO_REPO}`, { signal: AbortSignal.timeout(30000) })).json();
      const files = (info.siblings || []).map((s) => s.rfilename);
      const onnx = files.find((f) => /\.onnx$/.test(f) && !f.includes('/')) || 'razo.onnx';
      // A Razo publica a configuração como config.json (não .onnx.json).
      const json = files.find((f) => /\.onnx\.json$/.test(f)) || files.find((f) => f === 'config.json') || files.find((f) => /\.json$/.test(f) && !f.includes('/')) || 'config.json';
      fs.mkdirSync(razoDir, { recursive: true });
      await download(`${HF}/${RAZO_REPO}/resolve/main/${onnx}`, path.join(razoDir, 'razo.tmp'));
      await download(`${HF}/${RAZO_REPO}/resolve/main/${json}`, path.join(razoDir, 'razo.onnx.json'));
      const config = JSON.parse(fs.readFileSync(path.join(razoDir, 'razo.onnx.json'), 'utf8'));
      fs.writeFileSync(path.join(razoDir, 'tokens.txt'), tokensFromConfig(config));
      fs.appendFileSync(path.join(razoDir, 'razo.tmp'), metadataBytes(config)); // metadados anexados ao fim, sem copiar o arquivo
      fs.renameSync(path.join(razoDir, 'razo.tmp'), path.join(razoDir, 'razo.onnx')); // só existe se tudo deu certo
    } catch (e) { fs.rmSync(razoDir, { recursive: true, force: true }); throw new Error('Não foi possível instalar a voz Razo: ' + e.message); }
  }
  console.log('Voz local pronta em ' + dir);
}

if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { tokensFromConfig, metadataBytes };
