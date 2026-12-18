'use strict';
// Instala a voz local da Nairbo (Piper pt-BR via sherpa-onnx). Idempotente: roda no build e/ou em segundo plano.
// Uso: node tools/voz-setup.js [pasta]   (padrão: ./.voice)
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const dir = path.resolve(process.argv[2] || path.join(__dirname, '..', '.voice'));
const MODEL = 'vits-piper-pt_BR-faber-medium';
const URL_MODEL = `https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${MODEL}.tar.bz2`;
const PKG = 'sherpa-onnx-node@1.12.14'; // 2.x removeu o fonemizador embutido

(async () => {
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(path.join(dir, 'node_modules', 'sherpa-onnx-node'))) {
    if (!fs.existsSync(path.join(dir, 'package.json'))) fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"nairbo-voice","private":true}');
    const npm = spawnSync('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error', PKG], { cwd: dir, stdio: 'inherit' });
    if (npm.status !== 0) { console.error('npm install falhou'); process.exit(1); }
  }
  if (!fs.existsSync(path.join(dir, MODEL, 'pt_BR-faber-medium.onnx'))) {
    const res = await fetch(URL_MODEL, { redirect: 'follow', signal: AbortSignal.timeout(300000) });
    if (!res.ok) { console.error('download da voz falhou: HTTP ' + res.status); process.exit(1); }
    const tarball = path.join(dir, MODEL + '.tar.bz2');
    fs.writeFileSync(tarball, Buffer.from(await res.arrayBuffer()));
    const tar = spawnSync('tar', ['xjf', tarball, '-C', dir], { stdio: 'inherit' });
    fs.rmSync(tarball, { force: true });
    if (tar.status !== 0) { console.error('extração da voz falhou'); process.exit(1); }
  }
  console.log('Voz local pronta em ' + dir);
})().catch((e) => { console.error(e.message); process.exit(1); });
