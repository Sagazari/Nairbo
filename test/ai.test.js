'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer, loadConfig } = require('../src/server');
const { merge } = require('../public/js/merge');

const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${s.address().port}`)));
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'nb-ai-'));

async function setup(env) {
  const server = createServer(loadConfig({ NODE_ENV: 'test', DATA_DIR: dir(), ...env }));
  const base = await listen(server);
  const account = async (name) => {
    const r = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, password: 'segredo123' }) });
    const cookie = r.headers.get('set-cookie').split(';')[0];
    return (p, method = 'GET', body) => fetch(base + p, { method, headers: { cookie, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
  };
  return { server, account };
}

test('IA sem chave avisa em vez de fingir', async (t) => {
  const { server, account } = await setup({});
  t.after(() => server.close());
  const call = await account('Sem Chave');
  const r = await call('/api/ai/chat', 'POST', { text: 'oi' });
  assert.strictEqual(r.status, 503);
});

test('IA troca de chave, executa ferramenta e não recebe dados privados', async (t) => {
  const seen = [];
  const gemini = http.createServer((req, res) => {
    let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
      const body = JSON.parse(b); seen.push({ key: req.headers['x-goog-api-key'], body });
      if (req.headers['x-goog-api-key'] === 'chave-um') { res.writeHead(429); return res.end(); }
      const done = body.contents.at(-1).parts.some((p) => p.functionResponse);
      const parts = done ? [{ text: 'Feito.' }] : [{ functionCall: { name: 'criar_sala', args: { status: 'Criando a Sala 1', nome: 'Sala 1', canais: [{ nome: 'chat', tipo: 'chat' }] } } }];
      res.writeHead(200); res.end(`data: ${JSON.stringify({ candidates: [{ content: { parts } }] })}\n\n`);
    });
  });
  const url = await listen(gemini);
  const { server, account } = await setup({ GEMINI_API_KEY: 'chave-um', GEMINI_API_KEY_2: 'chave-dois', GEMINI_BASE_URL: url });
  t.after(() => { server.close(); gemini.close(); });
  const call = await account('Pessoa IA');
  const events = (await (await call('/api/ai/chat', 'POST', { text: 'crie a Sala 1' })).text()).trim().split('\n').map(JSON.parse);
  assert.ok(events.some((e) => e.t === 'step' && e.ok && e.label === 'Criando a Sala 1'));
  assert.strictEqual(events.at(-1).changed, true);
  const { data } = await (await call('/api/data')).json();
  assert.strictEqual(data.rooms[0].name, 'Sala 1');
  assert.strictEqual(data.channels[0].room, data.rooms[0].id);
  assert.deepStrictEqual(seen.map((s) => s.key), ['chave-um', 'chave-dois', 'chave-dois']);
  assert.ok(!JSON.stringify(seen.map((s) => s.body)).includes('segredo123'));
});

test('arquivos: só o dono acessa e tipo desconhecido é recusado', async (t) => {
  const { server, account } = await setup({});
  t.after(() => server.close());
  const a = await account('Dona Um'), b = await account('Outra Dois');
  const up = await a('/api/files', 'POST', { name: 'pagina.html', data: Buffer.from('<script>1</script>').toString('base64') });
  const { file } = await up.json();
  const got = await a(`/api/files/${file.id}`);
  assert.strictEqual(got.headers.get('content-type'), 'application/octet-stream');
  assert.match(got.headers.get('content-disposition'), /^attachment/);
  assert.strictEqual((await b(`/api/files/${file.id}`)).status, 404);
  assert.strictEqual((await a('/api/files', 'POST', { name: 'x.exe', data: Buffer.from('MZ\0\0').toString('base64') })).status, 400);
});

test('mesclagem não deixa a auditoria passar do limite', () => {
  const list = (p) => Array.from({ length: 450 }, (_, i) => ({ id: p + i, text: 'x', ts: i + 1, u: i + 1 }));
  assert.strictEqual(merge({ audit: list('a') }, { audit: list('b') }).audit.length, 500);
});
