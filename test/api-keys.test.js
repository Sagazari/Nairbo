'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer, loadConfig } = require('../src/server');

async function start() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-api-'));
  const server = createServer(loadConfig({ NODE_ENV: 'test', DATA_DIR: dir }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, dir, close: () => new Promise((resolve) => { server.closeAllConnections?.(); server.close(resolve); }) };
}
const request = (base, method, pathname, body, cookie, headers = {}) => fetch(base + pathname, {
  method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...headers },
  body: body === undefined ? undefined : JSON.stringify(body),
});
const cookieOf = (response) => response.headers.getSetCookie().find((value) => value.startsWith('nb_session=')).split(';')[0];
async function signup(base) {
  const response = await request(base, 'POST', '/api/auth/register', { name: 'API Teste', password: 'Segredo123', birthDate: '1990-01-01' });
  assert.equal(response.status, 201);
  return cookieOf(response);
}

test('API Keys: cria segredo uma vez, lista mascarado, registra venda idempotente e revoga', async () => {
  const app = await start();
  try {
    const cookie = await signup(app.base);
    const keyResponse = await request(app.base, 'POST', '/api/keys', { name: 'Minha loja' }, cookie);
    assert.equal(keyResponse.status, 201);
    const created = await keyResponse.json();
    assert.match(created.key, /^nb_[A-Za-z0-9_-]{40,}$/);
    assert.equal(created.item.name, 'Minha loja');
    assert.equal('hash' in created.item, false);

    const listed = await (await request(app.base, 'GET', '/api/keys', undefined, cookie)).json();
    assert.equal(listed.keys.length, 1);
    assert.equal(listed.keys[0].active, true);
    assert.equal('key' in listed.keys[0], false);
    assert.equal('hash' in listed.keys[0], false);

    await request(app.base, 'PUT', '/api/data', {
      baseRev: 0,
      data: { wallets: [{ id: 'wallet1', name: 'Conta principal', kind: 'dinheiro', initial: 0, color: 'orange' }] },
    }, cookie);

    const payload = { type: 'income', description: 'Venda confirmada', amount: 149.90, category: 'Vendas', external_id: 'pedido_1024' };
    const externalHeaders = { Authorization: 'Bearer ' + created.key, Origin: 'https://loja.example', 'Sec-Fetch-Site': 'cross-site' };
    const first = await request(app.base, 'POST', '/api/v1/transactions', payload, null, externalHeaders);
    assert.equal(first.status, 201);
    const firstBody = await first.json();
    assert.equal(firstBody.ok, true);
    assert.equal(firstBody.transaction.cents, 14990);
    assert.equal(firstBody.transaction.type, 'in');

    const duplicate = await request(app.base, 'POST', '/api/v1/transactions', payload, null, externalHeaders);
    assert.equal(duplicate.status, 200);
    assert.equal((await duplicate.json()).duplicate, true);

    const data = await (await request(app.base, 'GET', '/api/data', undefined, cookie)).json();
    assert.equal(data.data.transactions.length, 1);
    assert.equal(data.data.transactions[0].desc, 'Venda confirmada');

    assert.equal((await request(app.base, 'DELETE', '/api/keys/' + created.item.id, {}, cookie)).status, 200);
    assert.equal((await request(app.base, 'POST', '/api/v1/transactions', payload, null, externalHeaders)).status, 401);
  } finally { await app.close(); }
});

test('API REST rejeita chave ausente, valor inválido e carteira inexistente', async () => {
  const app = await start();
  try {
    const cookie = await signup(app.base);
    const key = await (await request(app.base, 'POST', '/api/keys', { name: 'Integração' }, cookie)).json();
    const headers = { Authorization: 'Bearer ' + key.key };
    assert.equal((await request(app.base, 'POST', '/api/v1/transactions', {}, null, {})).status, 401);
    assert.equal((await request(app.base, 'POST', '/api/v1/transactions', { type: 'income', description: 'Venda', amount: -10 }, null, headers)).status, 400);
    assert.equal((await request(app.base, 'POST', '/api/v1/transactions', { type: 'income', description: 'Venda', amount: 10 }, null, headers)).status, 400);
  } finally { await app.close(); }
});
