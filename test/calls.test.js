'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer, loadConfig } = require('../src/server');

async function setup(env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-'));
  const server = createServer(loadConfig({ NODE_ENV: 'test', DATA_DIR: dir, ...env }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function account(name) {
    let cookie = '';
    const call = (p, method = 'GET', body) => fetch(base + p, { method, headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: body === undefined ? undefined : JSON.stringify(body) });
    const r = await call('/api/auth/register', 'POST', { name, password: 'Segredo123', birthDate: '1990-01-01' });
    cookie = r.headers.getSetCookie()[0].split(';')[0]; call.json = async (...a) => (await call(...a)).json(); return call;
  }
  return { account, close: () => { server.closeAllConnections(); server.close(); } };
}
const LK = { LIVEKIT_URL: 'wss://exemplo.livekit.cloud', LIVEKIT_API_KEY: 'chave', LIVEKIT_API_SECRET: 'segredo-bem-comprido-para-o-teste-1234567890' };

test('chamada: só membros recebem token e o canal precisa ser de voz', async (t) => {
  const s = await setup(LK); t.after(s.close);
  const dona = await s.account('Dona Sala'), fora = await s.account('Pessoa Fora');
  const room = await dona.json('/api/rooms', 'POST', { name: 'Time', template: 'geral' });
  const ch = await dona.json(`/api/rooms/${room.id}/channels`, 'POST', { name: 'Papo', kind: 'voz' });
  const chat = (await dona.json(`/api/rooms/${room.id}`)).channels.find((c) => c.kind === 'chat');
  assert.equal((await dona('/api/calls/token', 'POST', { roomId: `${room.id}-${ch.channel}` })).status, 200);
  assert.equal((await dona('/api/calls/token', 'POST', { roomId: room.id })).status, 200);
  assert.equal((await fora('/api/calls/token', 'POST', { roomId: `${room.id}-${ch.channel}` })).status, 403, 'quem não é membro não entra');
  assert.equal((await dona('/api/calls/token', 'POST', { roomId: `${room.id}-${chat.id}` })).status, 403, 'canal de texto não vira call');
  assert.equal((await dona('/api/calls/token', 'POST', { roomId: 'qualquer-coisa' })).status, 403);
  const presence = await fora.json('/api/calls/presence', 'POST', { rooms: [`${room.id}-${ch.channel}`] });
  assert.deepEqual(presence.calls, {}, 'não revela quem está em sala alheia');
});

test('chamada: mensagens e membros trazem o selo de verificado', async (t) => {
  const s = await setup(LK); t.after(s.close);
  const dona = await s.account('Dona Sala');
  const room = await dona.json('/api/rooms', 'POST', { name: 'Time', template: 'geral' });
  const v = await dona.json(`/api/rooms/${room.id}`);
  assert.equal(v.memberList[0].verified, false);
});
