#!/usr/bin/env python3
"""Gera a narração com a voz Kokoro (gratuita, roda no próprio computador, sem chave de API).
Uso: python3 narrar.py <pasta-do-modelo> <pasta-de-saída>
Modelo: kokoro-multi-lang-v1_0.tar.bz2 em github.com/k2-fsa/sherpa-onnx/releases/tag/tts-models
Pacotes: pip install onnxruntime numpy soundfile phonemizer-fork espeakng-loader"""
import sys, os, json
import numpy as np, onnxruntime as ort, soundfile as sf, espeakng_loader
from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(espeakng_loader.get_library_path()); EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
from phonemizer import phonemize

VOZ = 42  # pf_dora (feminina). 43 = pm_alex (masculina).
model, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
vocab = {}
for line in open(os.path.join(model, 'tokens.txt'), encoding='utf8'):
    tok, i = line.rstrip('\n').rsplit(' ', 1); vocab[tok or ' '] = int(i)
voices = np.fromfile(os.path.join(model, 'voices.bin'), dtype=np.float32).reshape(-1, 510, 1, 256)
sess = ort.InferenceSession(os.path.join(model, 'model.onnx'), providers=['CPUExecutionProvider'])
durations = {}
for key, _title, text in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'narracao.json'), encoding='utf8')):
    ph = phonemize(text, language='pt-br', backend='espeak', strip=True, preserve_punctuation=True, with_stress=True)
    ids = [vocab[c] for c in ph if c in vocab][:508]
    audio = sess.run(None, {'tokens': np.array([[0, *ids, 0]], dtype=np.int64), 'style': voices[VOZ][len(ids)], 'speed': np.array([1.0], dtype=np.float32)})[0].squeeze()
    sf.write(os.path.join(out, key + '.wav'), audio, 24000); durations[key] = len(audio) / 24000
    print(key, round(durations[key], 1))
json.dump(durations, open(os.path.join(out, 'duracoes.json'), 'w'))
