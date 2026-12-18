'use strict';
// Roda a síntese de voz fora do processo principal para não travar o servidor.
const { parentPort, workerData } = require('node:worker_threads');
const path = require('node:path');
const sherpa = require(path.join(workerData.voiceDir, 'node_modules', 'sherpa-onnx-node'));
const fs = require('node:fs');
const make = (model, tokens, dataDir) => new sherpa.OfflineTts({ model: { vits: { model, tokens, dataDir }, numThreads: 2, provider: 'cpu' }, maxNumSentences: 1 });
const faber = workerData.modelDir, razo = path.join(workerData.voiceDir, 'razo');
let tts = null, voice = 'faber';
// A Nairbo usa exclusivamente a voz Razo. Não troca silenciosamente por outra voz.
if (!fs.existsSync(path.join(razo, 'razo.onnx')) || !fs.existsSync(path.join(razo, 'tokens.txt'))) throw new Error('Modelo de voz Razo não encontrado.');
tts = make(path.join(razo, 'razo.onnx'), path.join(razo, 'tokens.txt'), path.join(faber, 'espeak-ng-data'));
tts.generate({ text: 'Olá.', sid: 0, speed: 1 });
voice = 'razo';
parentPort.postMessage({ ready: true, sampleRate: tts.sampleRate, voice });
parentPort.on('message', ({ id, text, speed }) => {
  try {
    const out = tts.generate({ text, sid: 0, speed });
    const samples = Float32Array.from(out.samples);
    parentPort.postMessage({ id, samples, sampleRate: out.sampleRate }, [samples.buffer]);
  } catch (e) { parentPort.postMessage({ id, error: String(e && e.message) }); }
});
