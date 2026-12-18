'use strict';
// Instala a voz local da Nairbo (Piper pt-BR rodando via sherpa-onnx). Idempotente: roda no build e/ou em segundo plano.
// Uso: node tools/voz-setup.js [pasta]   (padrão: ./.voice)
// Voz principal: Razo (Lucasllfs/Razo-piper-voice). Faber fica como reserva.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pipeline } = require('node:stream/promises');
const { Readable } = require('node:stream');
const crypto = require('node:crypto');

const PKG = 'sherpa-onnx-node@1.12.14'; // 2.x removeu o fonemizador embutido
const BASE = 'vits-piper-pt_BR-faber-medium'; // traz o espeak-ng-data e a voz de reserva
const URL_BASE = `https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${BASE}.tar.bz2`;
const RAZO_REPO = process.env.NAIRBO_VOICE_REPO || 'Lucasllfs/Razo-piper-voice';
const HF = process.env.NAIRBO_HF_HOST || 'https://huggingface.co'; // configurável para testes
const RAZO_REVISION = '41970eedd12125db017f94678a75b56090b0a38c';
const RAZO_MIRROR = (process.env.NAIRBO_RAZO_MIRROR_BASE || 'https://github.com/Sagazari/Nairbo/releases/download/razo-v1').replace(/\/+$/, '');
const RAZO_SHA256 = '91c815ae67edd7fbdd37925e3639a6c3dc5f57e58034223caac2a5ec5ecf548f';
const RAZO_SIZE = 63516050;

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
  const res = await fetch(downloadUrl, { redirect: 'follow', cache: 'no-store', headers: { 'User-Agent': 'Nairbo-Voice-Installer/1.1' }, signal: AbortSignal.timeout(300000) });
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
      fs.mkdirSync(razoDir, { recursive: true });
      const modelPath = path.join(razoDir, 'razo.tmp');
      const configPath = path.join(razoDir, 'razo.onnx.json');
      // Primeiro tenta a cópia espelhada no GitHub Releases; se ainda não existir, usa a origem oficial.
      try {
        await download(`${RAZO_MIRROR}/pt-BR-razo-medium.onnx`, modelPath);
        await download(`${RAZO_MIRROR}/config.json`, configPath);
      } catch (mirrorError) {
        fs.rmSync(modelPath, { force: true });
        fs.rmSync(configPath, { force: true });
        console.warn('Espelho da Razo indisponível; tentando Hugging Face:', mirrorError.message);
        await download(`${HF}/${RAZO_REPO}/resolve/${RAZO_REVISION}/pt-BR-razo-medium.onnx`, modelPath);
        await download(`${HF}/${RAZO_REPO}/resolve/${RAZO_REVISION}/config.json`, configPath);
      }
      const stat = fs.statSync(modelPath);
      if (stat.size !== RAZO_SIZE) throw new Error(`arquivo Razo incompleto: ${stat.size} bytes (esperado ${RAZO_SIZE})`);
      const digest = await new Promise((resolve, reject) => {
        const hash = crypto.createHash('sha256');
        const stream = fs.createReadStream(modelPath);
        stream.on('error', reject);
        stream.on('data', (chunk) => hash.update(chunk));
        stream.on('end', () => resolve(hash.digest('hex')));
      });
      if (digest !== RAZO_SHA256) throw new Error('SHA-256 da Razo não confere; download descartado.');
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
