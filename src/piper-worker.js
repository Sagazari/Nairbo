'use strict';
// Processo separado da voz: quando ocioso, o servidor o encerra e devolve toda a memória (~250 MB).
const path = require('node:path');
const fs = require('node:fs');
const cfg = JSON.parse(process.env.PIPER_CFG);
const sherpa = require(path.join(cfg.voiceDir, 'node_modules', 'sherpa-onnx-node'));
const faber = cfg.modelDir, razo = path.join(cfg.voiceDir, 'razo');
// A Nairbo usa exclusivamente a voz Razo. Não troca silenciosamente por outra voz.
if (!fs.existsSync(path.join(razo, 'razo.onnx')) || !fs.existsSync(path.join(razo, 'tokens.txt'))) throw new Error('Modelo de voz Razo não encontrado.');
const tts = new sherpa.OfflineTts({ model: { vits: { model: path.join(razo, 'razo.onnx'), tokens: path.join(razo, 'tokens.txt'), dataDir: path.join(faber, 'espeak-ng-data') }, numThreads: 1, provider: 'cpu' }, maxNumSentences: 1 });
tts.generate({ text: 'Olá.', sid: 0, speed: 1 });
process.send({ ready: true, sampleRate: tts.sampleRate, voice: 'razo' });
process.on('message', ({ id, text, speed }) => {
  try {
    const out = tts.generate({ text, sid: 0, speed });
    process.send({ id, samples: Float32Array.from(out.samples), sampleRate: out.sampleRate });
  } catch (e) { process.send({ id, error: String(e && e.message) }); }
});
process.on('disconnect', () => process.exit(0));
