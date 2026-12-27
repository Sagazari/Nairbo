'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer, loadConfig } = require('../src/server');

async function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-'));
  const server = createServer(loadConfig({ NODE_ENV: 'test', DATA_DIR: dir }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function account(name) {
    let cookie = '';
    const call = async (p, method = 'GET', body) => fetch(base + p, { method, headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: body === undefined ? undefined : JSON.stringify(body) });
    const r = await call('/api/auth/register', 'POST', { name, password: 'Segredo123', birthDate: '1990-01-01' });
    cookie = r.headers.getSetCookie()[0].split(';')[0]; call.id = (await r.json()).user.id; call.json = async (...a) => (await call(...a)).json();
    return call;
  }
  return { account, close: () => { server.closeAllConnections(); server.close(); } };
}
const GIF = Buffer.concat([Buffer.from('GIF89a'), Buffer.alloc(40)]).toString('base64');

test('perfil: pronomes, bio, GIF só no Premium, menção e toque de chamada', async (t) => {
  const s = await setup(); t.after(s.close);
  const ana = await s.account('Ana Souza'), leo = await s.account('Leo Dias');
  assert.equal((await ana('/api/profile/extra', 'POST', { pronouns: 'ela/dela', bio: 'Oi!', color1: '#ff0000', color2: '#0000ff' })).status, 200);
  assert.equal((await ana('/api/avatar', 'POST', { data: GIF })).status, 403, 'GIF sem Premium');
  assert.equal((await ana('/api/banner', 'POST', { data: GIF })).status, 403);
  const p = (await leo.json(`/api/users/${ana.id}/profile`)).profile;
  assert.equal(p.pronouns, 'ela/dela'); assert.equal(p.bio, 'Oi!'); assert.equal(p.premium, false); assert.equal(p.color1, '', 'cores só com Premium');

  const { id } = await ana.json('/api/rooms', 'POST', { name: 'Time', template: 'geral' });
  const inv = await ana(`/api/rooms/${id}/invites`, 'POST', { userId: leo.id }); assert.equal(inv.status, 201);
  const [i] = (await leo.json('/api/invites')).invites; await leo(`/api/invites/${i.id}`, 'POST', { accept: true });
  const room = await ana.json(`/api/rooms/${id}`); const chat = room.channels.find((c) => c.kind === 'chat'); const vr = await ana(`/api/rooms/${id}/channels`, 'POST', { name: 'Voz', kind: 'voz' }); const voz = { id: (await vr.json()).channel };
  await ana(`/api/rooms/${id}/channels/${chat.id}/posts`, 'POST', { text: 'Fala @Leo Dias, vem aqui' });
  let n = await leo.json('/api/notifications');
  assert.equal(n.mentions.length, 1); assert.equal(n.mentions[0].from.name, 'Ana Souza'); assert.match(n.mentions[0].text, /Leo Dias/);
  await leo('/api/notifications/seen', 'POST', { ids: [n.mentions[0].id] });
  assert.equal((await leo.json('/api/notifications')).mentions.length, 0);
  assert.equal((await ana.json('/api/notifications')).mentions.length, 0, 'quem marca não recebe');

  assert.ok(voz, 'sala geral tem canal de voz');
  if (voz) {
    assert.equal((await ana('/api/calls/ring', 'POST', { key: `${id}-${voz.id}`, title: 'Time · Voz' })).status, 200);
    n = await leo.json('/api/notifications'); assert.equal(n.calls.length, 1); assert.equal(n.calls[0].from.name, 'Ana Souza');
    await leo('/api/calls/ring/dismiss', 'POST', { key: n.calls[0].key });
    assert.equal((await leo.json('/api/notifications')).calls.length, 0);
    assert.equal((await ana.json('/api/notifications')).calls.length, 0);
  }
});
