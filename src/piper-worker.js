'use strict';
// Roda a síntese de voz fora do processo principal para não travar o servidor.
const { parentPort, workerData } = require('node:worker_threads');
const path = require('node:path');
const sherpa = require(path.join(workerData.voiceDir, 'node_modules', 'sherpa-onnx-node'));
const fs = require('node:fs');
const make = (model, tokens, dataDir) => new sherpa.OfflineTts({ model: { vits: { model, tokens, dataDir }, numThreads: 2, provider: 'cpu' }, maxNumSentences: 1 });
const faber = workerData.modelDir, cadu = path.join(workerData.voiceDir, 'cadu'), razo = path.join(workerData.voiceDir, 'razo');
let tts = null, voice = 'faber';
// Voz preferida: Cadu oficial do PiperHub. Se falhar, tenta Razo e depois Faber.
if (fs.existsSync(path.join(cadu, 'cadu.onnx'))) {
  try { tts = make(path.join(cadu, 'cadu.onnx'), path.join(cadu, 'tokens.txt'), path.join(faber, 'espeak-ng-data')); tts.generate({ text: 'Olá.', sid: 0, speed: 1 }); voice = 'cadu'; } catch { tts = null; }
}
if (!tts && fs.existsSync(path.join(razo, 'razo.onnx'))) {
  try { tts = make(path.join(razo, 'razo.onnx'), path.join(razo, 'tokens.txt'), path.join(faber, 'espeak-ng-data')); tts.generate({ text: 'Olá.', sid: 0, speed: 1 }); voice = 'razo'; } catch { tts = null; }
}
if (!tts) tts = make(path.join(faber, workerData.modelFile), path.join(faber, 'tokens.txt'), path.join(faber, 'espeak-ng-data'));
parentPort.postMessage({ ready: true, sampleRate: tts.sampleRate, voice });
parentPort.on('message', ({ id, text, speed }) => {
  try {
    const out = tts.generate({ text, sid: 0, speed });
    const samples = Float32Array.from(out.samples);
    parentPort.postMessage({ id, samples, sampleRate: out.sampleRate }, [samples.buffer]);
  } catch (e) { parentPort.postMessage({ id, error: String(e && e.message) }); }
});
