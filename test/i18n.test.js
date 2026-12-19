'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createTranslator, cleanStrings, languageName, translateBatch } = require('../src/i18n');

const ok = (arr) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(arr) }] } }] }) });

test('limpa e limita as frases enviadas', () => {
  assert.deepEqual(cleanStrings([' Olá ', 'Olá', '123', '', 5, 'a'.repeat(500), 'Salvar']), ['Olá', 'Salvar']);
  assert.equal(languageName('en'), 'English');
  assert.equal(languageName('xx'), null);
});

test('traduz em lote, guarda em cache e só pede o que falta', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => { const body = JSON.parse(init.body); calls.push(body.contents[0].parts[0].text); const input = JSON.parse(body.contents[0].parts[0].text.split('Input:\n')[1]); return ok(input.map((s) => s === 'Chaves API' ? 'API Keys' : 'EN:' + s)); };
  const t = createTranslator({ keys: () => ['k'], models: ['m'], fetchImpl });
  assert.deepEqual(await t.translate('en', ['Chaves API', 'Salvar']), { 'Chaves API': 'API Keys', Salvar: 'EN:Salvar' });
  assert.deepEqual(await t.translate('en', ['Salvar', 'Sair']), { Salvar: 'EN:Salvar', Sair: 'EN:Sair' });
  assert.equal(calls.length, 2);
  assert.ok(!calls[1].includes('"Salvar"'));
  assert.match(calls[0], /into English/);
});

test('rejeita resposta com tamanho errado e tenta a próxima chave em 429', async () => {
  let n = 0;
  const fetchImpl = async () => { n++; return n === 1 ? { ok: false, status: 429 } : ok(['só uma']); };
  await assert.rejects(() => translateBatch({ keys: ['a', 'b'], models: ['m'], lang: 'es', strings: ['um', 'dois'], fetchImpl }), /Translation failed/);
  assert.equal(n, 2);
});
