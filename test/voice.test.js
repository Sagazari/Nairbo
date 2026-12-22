'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanSpeechText, explainElevenLabs, geminiTranscribe } = require('../src/voice');

test('remove emojis e normaliza espaços antes de falar', () => {
  assert.equal(cleanSpeechText('Oi 😊  tudo bem? 👍🏽 🇧🇷 1️⃣ ok'), 'Oi tudo bem? um ok');
});

test('explica o bloqueio de atividade incomum da ElevenLabs', () => {
  const r = explainElevenLabs(401, '{"detail":{"status":"detected_unusual_activity","message":"Unusual activity detected. Free Tier usage disabled."}}');
  assert.equal(r.code, 'unusual_activity');
  assert.match(r.message, /plano pago/);
  assert.equal(explainElevenLabs(401, '').code, 'auth');
  assert.equal(explainElevenLabs(404, '').code, 'voice_not_found');
  assert.equal(explainElevenLabs(429, '').code, 'rate');
  assert.equal(explainElevenLabs(401, '{"detail":{"status":"quota_exceeded"}}').code, 'quota');
});

test('transcrição Gemini tenta a próxima chave em 429 e devolve o texto', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push(init.headers['x-goog-api-key']);
    if (calls.length === 1) return { ok: false, status: 429, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: ' olá Nairbo ' }] } }] }) };
  };
  const text = await geminiTranscribe({ keys: ['k1', 'k2'], wav: Buffer.from('x'), models: ['m1'], fetchImpl });
  assert.equal(text, 'olá Nairbo');
  assert.deepEqual(calls, ['k1', 'k2']);
});

test('transcrição Gemini falha com erro claro quando tudo recusa', async () => {
  const fetchImpl = async () => ({ ok: false, status: 403, json: async () => ({}) });
  await assert.rejects(() => geminiTranscribe({ keys: ['k'], wav: Buffer.from('x'), models: ['m1', 'm2'], fetchImpl }), /transcription failed/);
});

const { groqTranscribe, murfSynthesize } = require('../src/voice');
test('Groq: envia WAV em português e devolve o texto', async () => {
  let seen;
  const fetchImpl = async (url, init) => { seen = { url, auth: init.headers.Authorization, lang: init.body.get('language'), model: init.body.get('model') }; return { ok: true, json: async () => ({ text: ' Oi, tudo bem? ' }) }; };
  assert.equal(await groqTranscribe({ key: 'k', wav: Buffer.from('x'), fetchImpl }), 'Oi, tudo bem?');
  assert.deepEqual(seen, { url: 'https://api.groq.com/openai/v1/audio/transcriptions', auth: 'Bearer k', lang: 'pt', model: 'whisper-large-v3-turbo' });
});
test('Groq: ignora alucinação de silêncio e propaga o status de erro', async () => {
  assert.equal(await groqTranscribe({ key: 'k', wav: Buffer.from('x'), fetchImpl: async () => ({ ok: true, json: async () => ({ text: 'Obrigado.' }) }) }), '');
  await assert.rejects(() => groqTranscribe({ key: 'k', wav: Buffer.from('x'), fetchImpl: async () => ({ ok: false, status: 429 }) }), (e) => e.status === 429);
});


test('Murf Falcon 2.1: resolve Benicio no catálogo pt-BR e recebe áudio MP3 em streaming', async () => {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), headers: init.headers, body: init.body });
    if (String(url).includes('/voices?model=falcon-2.1')) {
      return { ok: true, json: async () => [{ voiceId: 'Benicio', displayName: 'Benício', locale: 'pt-BR' }] };
    }
    return { ok: true, arrayBuffer: async () => Uint8Array.from([1, 2, 3]).buffer };
  };
  const audio = await murfSynthesize({ key: 'secret', text: 'Olá 😊', fetchImpl });
  assert.deepEqual([...audio], [1, 2, 3]);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://api.murf.ai/v1/speech/voices?model=falcon-2.1');
  assert.equal(calls[1].url, 'https://global.api.murf.ai/v1/speech/stream');
  assert.equal(calls[1].headers['api-key'], 'secret');
  assert.deepEqual(JSON.parse(calls[1].body), { text: 'Olá', voiceId: 'Benicio', locale: 'pt-BR', model: 'falcon-2.1', format: 'MP3' });
});

test('humaniza texto para fala: valores, números, markdown e links', () => {
  const { cleanSpeechText: c } = require('../src/voice');
  assert.equal(c('Você gastou **R$ 1.234,50** hoje.'), 'Você gastou mil duzentos e trinta e quatro reais e cinquenta centavos hoje.');
  assert.equal(c('Veja [o relatório](https://x.com/a) e 2.500.000 itens'), 'Veja o relatório e dois milhões e quinhentos mil itens');
  assert.match(c('- item um\n- item dois'), /^item um, item dois$/);
});


test('pronúncia das marcas somente no áudio', () => {
  assert.equal(cleanSpeechText('A Nairbo foi criada pela Empathic.'), 'A Nêirbo foi criada pela Empétchiqui.');
  assert.equal(cleanSpeechText('Nairboo e Nairbo'), 'Nêirbo e Nêirbo');
});
