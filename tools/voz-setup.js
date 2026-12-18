'use strict';
// Instala a voz local da Nairbo (Piper pt-BR rodando via sherpa-onnx). Idempotente: roda no build e/ou em segundo plano.
// Uso: node tools/voz-setup.js [pasta]   (padrão: ./.voice)
// Voz principal: Cadu (rhasspy/piper-voices, licença MIT). Razo e Faber ficam como reservas.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const PKG = 'sherpa-onnx-node@1.12.14'; // 2.x removeu o fonemizador embutido
const BASE = 'vits-piper-pt_BR-faber-medium'; // traz o espeak-ng-data e a voz de reserva
const URL_BASE = `https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${BASE}.tar.bz2`;
const RAZO_REPO = process.env.NAIRBO_VOICE_REPO || 'Lucasllfs/Razo-piper-voice';
const CADU_BASE = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_BR/cadu/medium/pt_BR-cadu-medium';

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
  const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(300000) });
  if (!res.ok) throw new Error(`download falhou (${res.status}): ${url}`);
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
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
  // Voz oficial Cadu (PiperHub/rhasspy), instalada como primeira opção.
  const caduDir = path.join(dir, 'cadu');
  if (!fs.existsSync(path.join(caduDir, 'cadu.onnx'))) {
    try {
      fs.mkdirSync(caduDir, { recursive: true });
      await download(CADU_BASE + '.onnx', path.join(caduDir, 'cadu.tmp'));
      await download(CADU_BASE + '.onnx.json', path.join(caduDir, 'cadu.onnx.json'));
      const config = JSON.parse(fs.readFileSync(path.join(caduDir, 'cadu.onnx.json'), 'utf8'));
      const model = fs.readFileSync(path.join(caduDir, 'cadu.tmp'));
      fs.writeFileSync(path.join(caduDir, 'tokens.txt'), tokensFromConfig(config));
      fs.writeFileSync(path.join(caduDir, 'cadu.onnx.tmp'), Buffer.concat([model, metadataBytes(config)]));
      fs.rmSync(path.join(caduDir, 'cadu.tmp'), { force: true });
      fs.renameSync(path.join(caduDir, 'cadu.onnx.tmp'), path.join(caduDir, 'cadu.onnx'));
    } catch (e) { console.error('Voz Cadu indisponível, usando a próxima voz: ' + e.message); fs.rmSync(caduDir, { recursive: true, force: true }); }
  }
  // Voz Razo (opcional: se falhar, a faber continua funcionando).
  const razoDir = path.join(dir, 'razo');
  if (!fs.existsSync(path.join(razoDir, 'razo.onnx'))) {
    try {
      const info = await (await fetch(`https://huggingface.co/api/models/${RAZO_REPO}`, { signal: AbortSignal.timeout(30000) })).json();
      const files = (info.siblings || []).map((s) => s.rfilename);
      const onnx = files.find((f) => /\.onnx$/.test(f) && !f.includes('/')) || 'razo.onnx';
      const json = files.find((f) => /\.onnx\.json$/.test(f)) || onnx + '.json';
      fs.mkdirSync(razoDir, { recursive: true });
      await download(`https://huggingface.co/${RAZO_REPO}/resolve/main/${onnx}`, path.join(razoDir, 'razo.tmp'));
      await download(`https://huggingface.co/${RAZO_REPO}/resolve/main/${json}`, path.join(razoDir, 'razo.onnx.json'));
      const config = JSON.parse(fs.readFileSync(path.join(razoDir, 'razo.onnx.json'), 'utf8'));
      const model = fs.readFileSync(path.join(razoDir, 'razo.tmp'));
      fs.writeFileSync(path.join(razoDir, 'tokens.txt'), tokensFromConfig(config));
      fs.writeFileSync(path.join(razoDir, 'razo.onnx.tmp'), Buffer.concat([model, metadataBytes(config)]));
      fs.rmSync(path.join(razoDir, 'razo.tmp'), { force: true });
      fs.renameSync(path.join(razoDir, 'razo.onnx.tmp'), path.join(razoDir, 'razo.onnx')); // só existe se tudo deu certo
    } catch (e) { console.error('Voz Razo indisponível, usando a faber: ' + e.message); fs.rmSync(razoDir, { recursive: true, force: true }); }
  }
  console.log('Voz local pronta em ' + dir);
}

if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { tokensFromConfig, metadataBytes };
