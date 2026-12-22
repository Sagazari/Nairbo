'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { emptyData, sanitize } = require('../src/data');
test('central imobiliária: preserva registros no armazenamento', () => {
  const data = emptyData();
  for (const type of ['imovel','lead_imob','visita_imob','proposta_imob','comissao_imob']) {
    data.records.push({ id: type, type, title: type, status: 'Disponível', cents: 30000000, info: JSON.stringify({ bairro: 'Centro' }) });
  }
  const result = sanitize(data);
  assert.equal(result.ok, true, result.error);
  assert.equal(result.data.records.length, 5);
  assert.equal(result.data.records[0].cents, 30000000);
  assert.equal(JSON.parse(result.data.records[0].info).bairro, 'Centro');
});
