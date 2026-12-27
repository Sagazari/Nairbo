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
    const call = async (p, method = 'GET', body, headers = {}) => fetch(base + p, { method, headers: { 'Content-Type': 'application/json', Cookie: cookie, ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const r = await call('/api/auth/register', 'POST', { name, password: 'Segredo123', birthDate: '1990-01-01' });
    cookie = r.headers.getSetCookie()[0].split(';')[0];
    call.id = (await r.json()).user.id;
    call.json = async (...a) => (await call(...a)).json();
    return call;
  }
  return { server, base, account, close: () => { server.closeAllConnections(); server.close(); } };
}

test('convite: busca por nome, aceitar nas configurações e permissões por função', async (t) => {
  const s = await setup(); t.after(s.close);
  const dona = await s.account('Dona Sala'), bia = await s.account('Beatriz Lima'), fora = await s.account('Pessoa Fora');
  const { id } = await dona.json('/api/rooms', 'POST', { name: 'Time', template: 'geral' });
  const found = (await dona.json('/api/users/search?q=beat')).users;
  assert.deepEqual(found.map((u) => u.name), ['Beatriz Lima']);
  assert.equal(JSON.stringify(found).includes('email'), false);
  assert.equal((await dona.json('/api/users/search?q=b')).users.length, 0);
  assert.equal((await dona(`/api/rooms/${id}/invites`, 'POST', { userId: bia.id })).status, 201);
  assert.equal((await dona(`/api/rooms/${id}/invites`, 'POST', { userId: bia.id })).status, 409);
  assert.equal((await bia(`/api/rooms/${id}`)).status, 404, 'antes de aceitar não entra');
  const [inv] = (await bia.json('/api/invites')).invites;
  assert.equal(inv.room.name, 'Time'); assert.equal(inv.from.name, 'Dona Sala');
  assert.equal((await fora(`/api/invites/${inv.id}`, 'POST', { accept: true })).status, 404, 'convite dos outros');
  assert.equal((await bia(`/api/invites/${inv.id}`, 'POST', { accept: true })).status, 200);

  let room = await bia.json(`/api/rooms/${id}`);
  assert.equal(room.role, 'member'); assert.equal(room.memberList.length, 2);
  const chat = room.channels.find((c) => c.kind === 'chat'), ann = room.channels.find((c) => c.kind === 'anuncios');
  assert.equal((await bia(`/api/rooms/${id}/channels/${chat.id}/posts`, 'POST', { text: 'oi' })).status, 201);
  assert.equal((await bia(`/api/rooms/${id}/channels/${ann.id}/posts`, 'POST', { text: 'aviso' })).status, 403);
  assert.equal((await bia(`/api/rooms/${id}`, 'POST', { name: 'Invadida' })).status, 403);
  assert.equal((await bia(`/api/rooms/${id}/invites`, 'POST', { userId: fora.id })).status, 403);
  assert.equal((await bia(`/api/rooms/${id}/perms`, 'POST', { perms: { member: { manageRoom: true } } })).status, 403);
  assert.equal((await bia(`/api/rooms/${id}`, 'DELETE')).status, 403);
  assert.equal((await bia(`/api/rooms/${id}/members/${dona.id}`, 'DELETE')).status, 403);
  assert.equal((await fora(`/api/rooms/${id}`)).status, 404);

  assert.equal((await dona(`/api/rooms/${id}/members/${bia.id}`, 'POST', { role: 'mod' })).status, 200);
  assert.equal((await bia(`/api/rooms/${id}/channels/${ann.id}/posts`, 'POST', { text: 'aviso' })).status, 201);
  assert.equal((await dona(`/api/rooms/${id}/perms`, 'POST', { perms: { mod: { announce: false } } })).status, 200);
  assert.equal((await bia(`/api/rooms/${id}/channels/${ann.id}/posts`, 'POST', { text: 'de novo' })).status, 403);
  room = await dona.json(`/api/rooms/${id}?channel=${chat.id}`);
  assert.equal(room.posts[0].author, 'Beatriz Lima');
  assert.deepEqual(await dona.json(`/api/rooms/${id}?channel=${chat.id}&rev=${room.rev}`), { unchanged: true });
});

test('arquivo da sala só abre para membros; foto de perfil aceita somente imagem', async (t) => {
  const s = await setup(); t.after(s.close);
  const a = await s.account('Ana Foto'), b = await s.account('Beto Foto');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpXpQAAAABJRU5ErkJggg==', 'base64').toString('base64');
  const { file } = await a.json('/api/files', 'POST', { name: 'x.png', data: png });
  const { id } = await a.json('/api/rooms', 'POST', { name: 'Fotos' });
  const room = await a.json(`/api/rooms/${id}`);
  const img = room.channels.find((c) => c.kind === 'imagens');
  await a(`/api/rooms/${id}/channels/${img.id}/posts`, 'POST', { file: file.id });
  const [p] = (await a.json(`/api/rooms/${id}?channel=${img.id}`)).posts;
  assert.equal((await a(p.file)).status, 200);
  assert.equal((await b(p.file)).status, 404);
  await a(`/api/rooms/${id}/invites`, 'POST', { userId: b.id });
  await b(`/api/invites/${(await b.json('/api/invites')).invites[0].id}`, 'POST', { accept: true });
  assert.equal((await b(p.file)).status, 200);

  assert.equal((await a('/api/avatar', 'POST', { data: Buffer.from('<svg onload=1>').toString('base64') })).status, 400);
  assert.equal((await a('/api/avatar', 'POST', { data: png })).status, 200);
  const me = await a.json('/api/me');
  assert.match(me.user.avatar, /^\/api\/avatar\//);
  assert.equal((await b(me.user.avatar)).headers.get('content-type'), 'image/png');
});

test('salas antigas da conta viram salas compartilhadas e excluir a conta passa a posse', async (t) => {
  const s = await setup(); t.after(s.close);
  const a = await s.account('Antiga Dona'), b = await s.account('Novo Dono');
  const data = { rooms: [{ id: 'r1', name: 'Velha', color: 'blue' }], channels: [{ id: 'c1', room: 'r1', name: 'conversa', kind: 'chat' }], posts: [{ id: 'p1', channel: 'c1', text: 'histórico', ts: 1 }] };
  assert.equal((await a('/api/data', 'PUT', { data, baseRev: 0 })).status, 200);
  const { rooms } = await a.json('/api/rooms');
  assert.equal(rooms.length, 1); assert.equal(rooms[0].name, 'Velha'); assert.equal(rooms[0].role, 'owner');
  assert.equal((await a.json('/api/rooms')).rooms.length, 1, 'não duplica');
  assert.equal((await a.json('/api/data')).data.rooms.length, 0);
  assert.equal((await a.json(`/api/rooms/${rooms[0].id}`)).posts[0].text, 'histórico');
  await a(`/api/rooms/${rooms[0].id}/invites`, 'POST', { userId: b.id });
  await b(`/api/invites/${(await b.json('/api/invites')).invites[0].id}`, 'POST', { accept: true });
  assert.equal((await a('/api/account/delete', 'POST', { confirm: 'EXCLUIR', password: 'Segredo123' })).status, 200);
  assert.equal((await b.json('/api/rooms')).rooms[0].role, 'owner');
});

test('suporte: cada um vê os seus chamados; só a equipe configurada responde os dos outros', async (t) => {
  const s = await setup({ SUPPORT_EMAILS: 'equipe@empathic.test' }); t.after(s.close);
  const u = await s.account('Cliente Um'), o = await s.account('Cliente Dois'), team = await s.account('Equipe Suporte');
  const staff = s.server.users.get(team.id); staff.email = 'equipe@empathic.test'; staff.emailVerified = true; s.server.users.save(staff);
  assert.equal((await u('/api/support', 'POST', { subject: 'Ajuda', category: 'Problema', text: 'Não consigo entrar' })).status, 201);
  const [tk] = (await u.json('/api/support')).tickets;
  assert.equal((await o.json('/api/support')).tickets.length, 0);
  assert.equal((await o(`/api/support/${tk.id}/reply`, 'POST', { text: 'oi' })).status, 404);
  assert.equal((await team.json('/api/support')).tickets[0].from, 'Cliente Um');
  assert.equal((await team(`/api/support/${tk.id}/reply`, 'POST', { text: 'Vamos resolver' })).status, 200);
  assert.equal((await u.json('/api/notifications')).support, 1);
  await u(`/api/support/${tk.id}/read`, 'POST', {});
  assert.equal((await u.json('/api/notifications')).support, 0);
});

test('vídeo aceita pedido por trecho', async (t) => {
  const s = await setup(); t.after(s.close);
  const file = path.join(__dirname, '..', 'public', 'assets', 'tutorial.mp4');
  if (!fs.existsSync(file)) return t.skip('vídeo ainda não gerado');
  const r = await fetch(`${s.base}/assets/tutorial.mp4`, { headers: { Range: 'bytes=0-99' } });
  assert.equal(r.status, 206); assert.equal((await r.arrayBuffer()).byteLength, 100); assert.equal(r.headers.get('content-type'), 'video/mp4');
});

test('mensagens diretas privadas, presença com status manual', async (t) => {
  const s = await setup(); t.after(s.close);
  const ana = await s.account('Ana Mensagens'), bia = await s.account('Bia Mensagens'), fora = await s.account('Fora');
  assert.equal((await ana('/api/presence','POST',{status:'busy'})).status,200);
  assert.equal((await ana.json('/api/presence')).presence.status,'busy');
  const started = await ana.json('/api/dm','POST',{userId:bia.id});
  assert.ok(started.id);
  assert.equal((await ana('/api/dm/'+started.id,'POST',{text:'Oi, Bia!'})).status,200);
  const opened = await bia.json('/api/dm');
  assert.equal(opened.conversations.length,1);
  assert.equal(opened.conversations[0].lastMessage.text,'Oi, Bia!');
  assert.equal((await bia.json('/api/dm/'+started.id)).messages[0].text,'Oi, Bia!');
  assert.equal((await fora('/api/dm/'+started.id)).status,404);
  assert.equal((await ana('/api/dm/'+started.id,'POST',{text:'   '})).status,400);
  assert.equal((await ana('/api/dm','POST',{userId:ana.id})).status,404);
  assert.equal((await ana('/api/presence','POST',{status:'offline'})).status,200);
  assert.equal((await ana.json('/api/presence')).presence.status,'offline');
});

test('bot externo usa API Key para listar espaços e publicar somente em sala autorizada', async (t) => {
  const s = await setup(); t.after(s.close);
  const owner = await s.account('Dona do Bot'), outsider = await s.account('Conta Externa');
  const { id } = await owner.json('/api/rooms','POST',{name:'Operação'});
  const room = await owner.json('/api/rooms/'+id);
  const channel = room.channels.find(c=>c.kind==='chat');
  const key = await owner.json('/api/keys','POST',{name:'Bot Telegram'});
  const headers = { Authorization:'Bearer '+key.key };
  const spaces = await fetch(s.base+'/api/v1/rooms',{headers});
  assert.equal(spaces.status,200);
  assert.equal((await spaces.json()).rooms[0].id,id);
  const publish = await fetch(s.base+'/api/v1/rooms/'+id+'/channels/'+channel.id+'/messages',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({text:'Pedido recebido pelo bot externo.'})});
  assert.equal(publish.status,201);
  const updated = await owner.json('/api/rooms/'+id+'?channel='+channel.id);
  assert.equal(updated.posts[0].bot,true);
  assert.equal(updated.posts[0].author,'Bot Telegram');
  const otherKey = await outsider.json('/api/keys','POST',{name:'Bot sem acesso'});
  const denied = await fetch(s.base+'/api/v1/rooms/'+id+'/channels/'+channel.id+'/messages',{method:'POST',headers:{Authorization:'Bearer '+otherKey.key,'Content-Type':'application/json'},body:JSON.stringify({text:'não deve entrar'})});
  assert.equal(denied.status,404);
});

test('bot externo usa API Key para listar espaços e publicar somente em sala autorizada', async (t) => {
  const s = await setup(); t.after(s.close);
  const owner = await s.account('Dona do Bot'), outsider = await s.account('Conta Externa');
  const { id } = await owner.json('/api/rooms','POST',{name:'Operação'});
  const room = await owner.json('/api/rooms/'+id);
  const channel = room.channels.find(c=>c.kind==='chat');
  const key = await owner.json('/api/keys','POST',{name:'Bot Telegram'});
  const headers = { Authorization:'Bearer '+key.key };
  const spaces = await fetch(s.base+'/api/v1/rooms',{headers});
  assert.equal(spaces.status,200);
  assert.equal((await spaces.json()).rooms[0].id,id);
  const publish = await fetch(s.base+'/api/v1/rooms/'+id+'/channels/'+channel.id+'/messages',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({text:'Pedido recebido pelo bot externo.'})});
  assert.equal(publish.status,201);
  const updated = await owner.json('/api/rooms/'+id+'?channel='+channel.id);
  assert.equal(updated.posts[0].bot,true);
  assert.equal(updated.posts[0].author,'Bot Telegram');
  const otherKey = await outsider.json('/api/keys','POST',{name:'Bot sem acesso'});
  const denied = await fetch(s.base+'/api/v1/rooms/'+id+'/channels/'+channel.id+'/messages',{method:'POST',headers:{Authorization:'Bearer '+otherKey.key,'Content-Type':'application/json'},body:JSON.stringify({text:'não deve entrar'})});
  assert.equal(denied.status,404);
});
