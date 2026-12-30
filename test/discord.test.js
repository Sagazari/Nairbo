'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createDiscord, normalize, WEBHOOK } = require('../src/discord');

const GUILD = '123456789012345678';
const TOKEN = 'A'.repeat(24) + '.abcdef.' + 'b'.repeat(30);

function fake({ guildPerms = '32' } = {}) {
  const calls = []; let n = 0;
  const state = { roles: [{ id: GUILD, name: '@everyone', permissions: '0', position: 0 }, { id: 'old', name: 'Equipe', permissions: '0', position: 1 }], channels: [] };
  const reply = (body, status = 200) => ({ ok: status < 300, status, json: async () => body });
  const fetchImpl = async (url, o = {}) => {
    const route = url.replace('https://discord.com/api/v10', ''); const body = o.body && typeof o.body === 'string' && o.body.startsWith('{') ? JSON.parse(o.body) : null;
    calls.push({ method: o.method || 'GET', route, body });
    if (route === '/users/@me') return reply({ id: '999999999999999999' });
    if (route === `/guilds/${GUILD}` ) return reply({ id: GUILD, name: 'Teste', owner_id: '1' });
    if (route === `/guilds/${GUILD}/members/555555555555555555`) return reply({ roles: ['adm'] });
    if (route === `/guilds/${GUILD}/roles` && o.method === 'POST') { const r = { id: 'r' + ++n, ...body }; state.roles.push(r); return reply(r); }
    if (route === `/guilds/${GUILD}/roles`) return reply([...state.roles, { id: 'adm', name: 'Adm antigo', permissions: guildPerms, position: 2 }]);
    if (route === `/guilds/${GUILD}/channels` && o.method === 'POST') { const c = { id: 'c' + ++n, ...body }; state.channels.push(c); return reply(c); }
    if (route === `/guilds/${GUILD}/channels`) return reply(state.channels);
    return reply({});
  };
  return { calls, state, fetchImpl };
}
const structure = { cargos: [{ nome: 'Diretoria', equipe: true, permissoes: ['moderar', 'ADMINISTRATOR'] }, { nome: 'Equipe', equipe: true }, { nome: 'Cliente' }], categorias: [{ nome: 'Geral', canais: [{ nome: 'avisos', somente_leitura: true }, { nome: 'voz', tipo: 'voz' }] }, { nome: 'Interno', equipe: true, canais: [{ nome: 'time' }] }], boas_vindas: '@everyone bem-vindos' };

async function run(service, body, route = 'apply', uid = 'u1') {
  let status, data;
  const req = { headers: { 'content-type': 'application/json' }, on(ev, fn) { if (ev === 'data') fn(Buffer.from(JSON.stringify(body))); if (ev === 'end') fn(); return this; }, async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify(body)); } };
  const res = { setHeader() {}, writeHead(s) { status = s; }, end(v) { data = JSON.parse(v); } };
  await service.handle(req, res, '/api/discord/' + route, 'POST', { id: uid });
  return { status, data };
}
const make = (f, env = {}) => createDiscord({ env, dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'nb-dc-')), secret: 's'.repeat(32), fetchImpl: f.fetchImpl, complete: async () => '```json\n' + JSON.stringify(structure) + '\n```' });

test('Discord: monta só o que falta e não apaga nada', async () => {
  const f = fake(); const service = make(f);
  const r = await run(service, { botToken: TOKEN, guildId: GUILD, structure });
  assert.equal(r.status, 202);
  for (let i = 0; i < 100 && r.data.job.done !== undefined && f.calls.filter((c) => c.route.endsWith('/messages')).length === 0; i++) await new Promise((x) => setTimeout(x, 10));
  assert.ok(!f.calls.some((c) => c.method === 'DELETE' || c.method === 'PATCH'), 'nada de apagar ou editar');
  const roles = f.calls.filter((c) => c.method === 'POST' && c.route.endsWith('/roles'));
  assert.deepEqual(roles.map((c) => c.body.name), ['Cliente', 'Diretoria']);
  assert.equal(BigInt(roles[1].body.permissions) & 8n, 0n, 'sem Administrador');
  const secret = f.state.channels.find((c) => c.name === 'time');
  assert.ok(secret.permission_overwrites.some((o) => o.id === GUILD && BigInt(o.deny) & 1024n));
  assert.ok(!secret.permission_overwrites.some((o) => o.id === 'old'), 'cargo antigo não ganha acesso');
  assert.deepEqual(f.calls.find((c) => c.route.endsWith('/messages')).body.allowed_mentions, { parse: [] });
});

test('Discord: bot compartilhado só age em servidor ligado à conta', async () => {
  const f = fake(); const service = make(f, { DISCORD_CLIENT_ID: '222222222222222222', DISCORD_CLIENT_SECRET: 's', DISCORD_BOT_TOKEN: TOKEN });
  const r = await run(service, { guildId: GUILD, structure });
  assert.equal(r.status, 403);
  assert.ok(!f.calls.some((c) => c.method === 'POST'));
});

test('Discord: estrutura da IA é filtrada e webhook só aceita o Discord', async () => {
  const s = normalize(structure);
  assert.deepEqual(s.cargos[0].permissoes, ['moderar']);
  assert.equal(s.categorias[1].canais[0].equipe, true);
  const service = make(fake());
  const g = await run(service, { prompt: 'servidor para uma empresa de software' }, 'generate');
  assert.equal(g.status, 200); assert.equal(g.data.structure.categorias.length, 2);
  assert.ok(!WEBHOOK.test('https://evil.com/api/webhooks/123456789012345678/' + 'a'.repeat(60)));
  assert.equal((await run(service, { url: 'http://127.0.0.1/x', content: 'oi' }, 'webhook')).status, 400);
});

test('Discord: CLIENT_ID errado é trocado pelo ID que está no token', () => {
  const token = Buffer.from('111111111111111111').toString('base64') + '.abcdef.' + 'b'.repeat(30);
  const service = make(fake(), { DISCORD_CLIENT_ID: 'segredo-colado-errado', DISCORD_CLIENT_SECRET: '"s"', DISCORD_BOT_TOKEN: `Bot ${token} ` });
  const url = service.authorizeUrl('u1', 'https://x.test/auth/discord/callback');
  assert.match(url, /client_id=111111111111111111&/);
  assert.ok(!url.includes('segredo'));
});
