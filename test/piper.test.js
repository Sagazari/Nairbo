'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { prepareText, splitSentences, encodeWav } = require('../src/piper');

test('prepara texto para fala: sem markdown, links ou código', () => {
  const t = prepareText('# Título\n**Olá** [site](https://x.com) veja https://a.b/c\n```js\nconst a=1\n```\n- item um');
  assert.equal(t, 'Título Olá site veja item um');
});

test('divide em frases curtas sem perder texto', () => {
  const text = 'Primeira frase. Segunda frase! Terceira, com vírgula? ' + 'palavra '.repeat(80) + '.';
  const parts = splitSentences(text, 120);
  assert.ok(parts.length >= 3);
  assert.ok(parts.every((p) => p.length <= 130));
  assert.equal(parts.join(' ').replace(/\s+/g, ' ').replace(/ ([.!?,])/g, '$1'), text.replace(/\s+/g, ' ').trim().replace(/ ([.!?,])/g, '$1'));
});

test('gera WAV PCM 16 bits válido', () => {
  const wav = encodeWav(Float32Array.from([0, 1, -1, 0.5]), 22050);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.equal(wav.readUInt32LE(24), 22050);
  assert.equal(wav.readUInt32LE(40), 8);
  assert.equal(wav.readInt16LE(46), 32767);
  assert.equal(wav.readInt16LE(48), -32768);
});
