'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer, loadConfig } = require('../src/server');
const { sanitize } = require('../src/data');
const { waDigits, waLink, validSlug, slugify, KITS, STAGES } = require('../public/js/kits');
const QR = require('../public/js/qr');

test('kits: WhatsApp, endereço da vitrine e etapas', () => {
  assert.equal(waDigits('(85) 99999-9999'), '5585999999999');
  assert.equal(waDigits('+55 85 99999-9999'), '5585999999999');
  assert.equal(waDigits(''), '');
  assert.match(waLink('85999999999', 'Oi & tudo'), /^https:\/\/wa\.me\/5585999999999\?text=Oi%20%26%20tudo$/);
  assert.equal(slugify('Imóveis da Ana & Cia!'), 'imoveis-da-ana-cia');
  assert.ok(validSlug('loja-da-ana')); assert.ok(!validSlug('ab')); assert.ok(!validSlug('api')); assert.ok(!validSlug('a--b')); assert.ok(!validSlug('-abc')); assert.ok(!validSlug('Abc'));
  for (const k of Object.values(KITS)) { assert.equal(Object.keys(k.stages).sort().join(), [...STAGES].sort().join(), k.id); assert.equal(k.fields.length, 3); assert.ok(k.examples.length >= 2); }
});

test('QR Code: tamanho por versão e marcas de localização', () => {
  const m = QR.build('https://nairboo.onrender.com/v/loja-da-ana');
  assert.equal(m.length, 29); // versão 3
  for (const [x, y] of [[0, 0], [m.length - 7, 0], [0, m.length - 7]]) { assert.equal(m[y][x], true); assert.equal(m[y + 1][x + 1], false); assert.equal(m[y + 3][x + 3], true); }
  assert.match(QR.svg('abc'), /^<svg /);
  assert.throws(() => QR.build('x'.repeat(400)));
});

test('esquema: catálogo, funil e propostas', () => {
  const ok = sanitize({ catalog: [{ id: 'c1', name: 'Casa', cents: 100, imgs: ['a'.repeat(24)], pub: true }], deals: [{ id: 'd1', name: 'João', stage: 'novo' }], quotes: [{ id: 'q1', num: 1, client: 'João', status: 'Rascunho', lines: [{ name: 'Casa', cents: 100, qty: 2 }] }], setup: { kit: 'imoveis', accent: 'blue', slug: 'ana' }, prefs: { aiModel: 'moud' } });
  assert.ok(ok.ok, ok.error); assert.equal(ok.data.quotes[0].lines[0].qty, 2); assert.equal(ok.data.prefs.aiModel, 'moud');
  assert.equal(sanitize({ deals: [{ id: 'd1', name: 'x', stage: 'inventada' }] }).ok, false);
  assert.equal(sanitize({ prefs: { aiModel: 'gpt' } }).ok, false);
  assert.equal(sanitize({ quotes: [{ id: 'q1', num: 1, client: 'x', status: 'Rascunho', lines: [{ name: 'a', cents: 1, qty: 0 }] }] }).ok, false);
});

test('vitrine: publicar, página pública, contatos e remoção', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-'));
  const server = createServer(loadConfig({ NODE_ENV: 'test', DATA_DIR: dir }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); t.after(() => { server.closeAllConnections(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const account = async (name) => {
    const reg = await fetch(base + '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, password: 'Segredo123', birthDate: '1990-01-01' }) });
    const cookie = reg.headers.getSetCookie()[0].split(';')[0];
    return (p, m = 'GET', b) => fetch(base + p, { method: m, headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: base }, body: b ? JSON.stringify(b) : undefined });
  };
  const ana = await account('Ana Corretora'), bia = await account('Bia Outra');
  const save = async (call, patch) => { const cur = await (await call('/api/data')).json(); const r = await call('/api/data', 'PUT', { baseRev: cur.rev, data: { ...cur.data, ...patch(cur.data) } }); assert.ok(r.status < 300, 'salvou: ' + r.status + ' ' + (await r.clone().text())); };

  assert.equal((await (await ana('/api/vitrine/status')).json()).published, false);
  let r = await ana('/api/vitrine/publish', 'POST', {}); assert.equal(r.status, 400, 'sem segmento não publica');

  const item = { id: 'item1', name: 'Casa <script>alert(1)</script> & jardim', cat: 'Casa', kind: 'Venda', cents: 45000000, f1: '3', pub: true, desc: 'Linda casa', u: Date.now() };
  await save(ana, (d) => ({ setup: { kit: 'imoveis', org: 'Ana Imóveis', slug: 'ana-imoveis', wa: '(85) 99999-9999', city: 'Fortaleza', accent: 'blue', about: 'Casas que parecem lar. Venha conhecer.' }, catalog: [item, { id: 'item2', name: 'Oculto', pub: false, u: Date.now() }] }));
  r = await ana('/api/vitrine/publish', 'POST', {}); assert.equal(r.status, 200, await r.clone().text()); assert.equal((await r.json()).items, 1, 'só o que está marcado');

  const page = await fetch(base + '/v/ana-imoveis'); assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /Ana Imóveis/); assert.match(html, /R\$\s?450\.000,00/); assert.match(html, /Casa &lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; jardim/);
  assert.ok(!html.includes('<script>alert'), 'nome escapado'); assert.ok(!html.includes('Oculto'), 'item oculto fora');
  assert.match(html, /wa\.me\/5585999999999/); assert.match(html, /ac-blue/);
  assert.equal((await fetch(base + '/v/nao-existe')).status, 404);
  assert.equal((await fetch(base + '/v/ana-imoveis/img/' + 'a'.repeat(24))).status, 404);

  // contatos
  const lead = (b) => fetch(base + '/api/vitrine/ana-imoveis/lead', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify(b) });
  assert.equal((await lead({ name: 'J', phone: '85988887777' })).status, 400);
  assert.equal((await lead({ name: 'João Silva', phone: '123' })).status, 400);
  assert.equal((await lead({ name: 'Robô', phone: '85988887777', site: 'http://spam' })).status, 200);
  assert.equal((await lead({ name: 'João Silva', phone: '(85) 98888-7777', msg: 'Quero visitar', item: 'item1' })).status, 200);
  const inbox = (await (await ana('/api/vitrine/inbox')).json()).leads; assert.equal(inbox.length, 1, 'robô não entra'); assert.equal(inbox[0].itemName.startsWith('Casa'), true);
  assert.equal((await (await bia('/api/vitrine/inbox')).json()).leads.length, 0, 'cada conta vê só os seus');
  assert.equal((await (await ana('/api/vitrine/status')).json()).leads, 1);
  await ana('/api/vitrine/ack', 'POST', { ids: [inbox[0].id] }); assert.equal((await (await ana('/api/vitrine/inbox')).json()).leads.length, 0);
  assert.equal((await fetch(base + '/api/vitrine/nao-existe/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Zé Silva', phone: '85988887777' }) })).status, 404);

  // endereço em uso por outra conta
  await save(bia, () => ({ setup: { kit: 'restaurante', org: 'Bia Pratos', slug: 'ana-imoveis', wa: '85977776666' }, catalog: [{ id: 'p1', name: 'Prato', pub: true, u: Date.now() }] }));
  assert.equal((await (await bia('/api/vitrine/slug?s=ana-imoveis')).json()).ok, false);
  r = await bia('/api/vitrine/publish', 'POST', {}); assert.equal(r.status, 400); assert.match((await r.json()).error, /em uso/);
  assert.equal((await (await ana('/api/vitrine/slug?s=ana-imoveis')).json()).ok, true, 'a dona pode manter');

  // tirar do ar
  await ana('/api/vitrine/unpublish', 'POST', {}); assert.equal((await fetch(base + '/v/ana-imoveis')).status, 404);
  assert.equal((await (await ana('/api/vitrine/status')).json()).published, false);
});

test('redator com IA: valida o pedido e avisa quando a IA não está ligada', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-'));
  const server = createServer(loadConfig({ NODE_ENV: 'test', DATA_DIR: dir }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); t.after(() => { server.closeAllConnections(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const reg = await fetch(base + '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Rita Redatora', password: 'Segredo123', birthDate: '1990-01-01' }) });
  const cookie = reg.headers.getSetCookie()[0].split(';')[0];
  const call = (b) => fetch(base + '/api/ai/writer', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie, Origin: base }, body: JSON.stringify(b) });
  assert.equal((await call({ kind: 'inexistente', brief: 'abc def' })).status, 400);
  assert.equal((await call({ kind: 'post', brief: 'a' })).status, 400);
  assert.equal((await call({ kind: 'post', brief: 'Promoção de sábado' })).status, 503);
  assert.equal((await fetch(base + '/api/ai/writer', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: '{}' })).status, 401);
});
