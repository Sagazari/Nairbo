'use strict';
// Sobe um servidor temporário com contas de demonstração (usado para gravar o vídeo tutorial).
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path');
const { createServer, loadConfig } = require('../../src/server');

async function start(port = 0) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-demo-'));
  const server = createServer(loadConfig({ NODE_ENV: 'test', DATA_DIR: dir, GEMINI_API_KEY: 'demonstracao' }));
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function account(name) {
    let cookie = '';
    const call = async (p, method = 'GET', body) => { const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: body && JSON.stringify(body) }); if (r.headers.getSetCookie().length) cookie = r.headers.getSetCookie()[0].split(';')[0]; return r.json(); };
    call.id = (await call('/api/auth/register', 'POST', { name, password: 'Segredo123' })).user.id;
    call.cookie = () => cookie.split('=')[1];
    return call;
  }
  const ana = await account('Ana Souza'), bruno = await account('Bruno Lima'), carla = await account('Carla Dias');
  const { id } = await ana('/api/rooms', 'POST', { name: 'Time Comercial', desc: 'Vendas e atendimento', template: 'geral', color: 'blue' });
  const room = await ana(`/api/rooms/${id}`);
  await ana(`/api/rooms/${id}/invites`, 'POST', { userId: bruno.id });
  await bruno(`/api/invites/${(await bruno('/api/invites')).invites[0].id}`, 'POST', { accept: true });
  await ana(`/api/rooms/${id}/members/${bruno.id}`, 'POST', { role: 'mod' });
  const chat = room.channels.find((c) => c.kind === 'chat');
  await ana(`/api/rooms/${id}/channels/${chat.id}/posts`, 'POST', { text: 'Bom dia, pessoal! A meta da semana já está no canal de anúncios.' });
  await bruno(`/api/rooms/${id}/channels/${chat.id}/posts`, 'POST', { text: 'Combinado. Hoje eu falo com os dois clientes novos.' });
  const other = await carla('/api/rooms', 'POST', { name: 'Marketing', desc: 'Campanhas do mês', template: 'marketing', color: 'purple' });
  await carla(`/api/rooms/${other.id}/invites`, 'POST', { userId: ana.id });
  return { server, base, ana, chat: chat.id, room: id, close: () => { server.closeAllConnections(); server.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}
module.exports = { start };
