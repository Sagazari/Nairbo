'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanSpeechText, explainElevenLabs, geminiTranscribe } = require('../src/voice');

test('remove emojis e normaliza espaços antes de falar', () => {
  assert.equal(cleanSpeechText('Oi 😊  tudo bem? 👍🏽 🇧🇷 1️⃣ ok'), 'Oi tudo bem? 1 ok');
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
