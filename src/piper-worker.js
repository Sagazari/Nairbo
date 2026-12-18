'use strict';
// Roda a síntese de voz fora do processo principal para não travar o servidor.
const { parentPort, workerData } = require('node:worker_threads');
const path = require('node:path');
const sherpa = require(path.join(workerData.voiceDir, 'node_modules', 'sherpa-onnx-node'));
const m = workerData.modelDir;
const tts = new sherpa.OfflineTts({
  model: { vits: { model: path.join(m, workerData.modelFile), tokens: path.join(m, 'tokens.txt'), dataDir: path.join(m, 'espeak-ng-data') }, numThreads: 2, provider: 'cpu' },
  maxNumSentences: 1,
});
parentPort.postMessage({ ready: true, sampleRate: tts.sampleRate });
parentPort.on('message', ({ id, text, speed }) => {
  try {
    const out = tts.generate({ text, sid: 0, speed });
    const samples = Float32Array.from(out.samples);
    parentPort.postMessage({ id, samples, sampleRate: out.sampleRate }, [samples.buffer]);
  } catch (e) { parentPort.postMessage({ id, error: String(e && e.message) }); }
});
