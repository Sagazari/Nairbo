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
    const r = await fetch(`${base}/api/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, password: 'segredo123', birthDate: '1990-01-01' }) });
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
  const { rooms } = await (await call('/api/rooms')).json();
  assert.strictEqual(rooms[0].name, 'Sala 1');
  assert.strictEqual(rooms[0].channels[0].name, 'chat');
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
  const preview = await a(`/api/files/${file.id}?preview`);
  assert.strictEqual(preview.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.match(preview.headers.get('content-security-policy'), /sandbox allow-scripts/);
  assert.strictEqual(preview.headers.get('x-frame-options'), null);
  assert.match(await preview.text(), /<script>/);
  assert.strictEqual((await b(`/api/files/${file.id}`)).status, 404);
  assert.strictEqual((await a('/api/files', 'POST', { name: 'x.exe', data: Buffer.from('MZ\0\0').toString('base64') })).status, 400);
});

test('mesclagem não deixa a auditoria passar do limite', () => {
  const list = (p) => Array.from({ length: 450 }, (_, i) => ({ id: p + i, text: 'x', ts: i + 1, u: i + 1 }));
  assert.strictEqual(merge({ audit: list('a') }, { audit: list('b') }).audit.length, 500);
});

test('IA limita a tentativa a uma chave de reserva antes do fallback', async (t) => {
  const seen = [];
  const gemini = http.createServer((req, res) => {
    let b = ''; req.on('data', (x) => { b += x; }); req.on('end', () => {
      seen.push(req.headers['x-goog-api-key']);
      if (req.headers['x-goog-api-key'] !== 'chave-dois') { res.writeHead(429); return res.end(); }
      res.writeHead(200); res.end(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Resposta pela chave de reserva.' }] } }] })}\n\n`);
    });
  });
  const url = await listen(gemini);
  const env = { GEMINI_BASE_URL: url };
  for (let i = 1; i <= 7; i++) env[i === 1 ? 'GEMINI_API_KEY' : `GEMINI_API_KEY_${i}`] = `chave-${['um','dois','tres','quatro','cinco','seis','sete'][i-1]}`;
  const { server, account } = await setup(env);
  t.after(() => { server.close(); gemini.close(); });
  const call = await account('Sete Chaves');
  const events = (await (await call('/api/ai/chat', 'POST', { text: 'teste' })).text()).trim().split('\n').map(JSON.parse);
  assert.ok(events.some((e) => e.t === 'text' && e.v.includes('chave de reserva')));
  assert.deepStrictEqual(seen, ['chave-um','chave-dois']);
});

test('IA aplica o modelo e o nível de raciocínio selecionados', async (t) => {
  const seen = [];
  const gemini = http.createServer((req, res) => {
    let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
      seen.push({ url: req.url, body: JSON.parse(b) });
      res.writeHead(200); res.end(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Resposta de teste.' }] } }] })}\n\n`);
    });
  });
  const url = await listen(gemini);
  const { server, account } = await setup({ GEMINI_API_KEY: 'chave-modelos', GEMINI_BASE_URL: url });
  t.after(() => { server.close(); gemini.close(); });
  const call = await account('Perfis de modelo');
  const cases = [
    { model: 'atrium', id: 'gemini-3.5-flash-lite', level: 'MINIMAL', status: 'Raciocínio rápido' },
    { model: 'moud', id: 'gemini-3.8-flash', level: 'LOW', status: 'Analisando' },
    { model: 'fathic', id: 'gemini-4-carbon', level: 'HIGH', status: 'Raciocínio profundo' },
  ];
  for (const item of cases) {
    const response = await call('/api/ai/chat', 'POST', { text: 'teste de modelo', model: item.model });
    const events = (await response.text()).trim().split('\n').map(JSON.parse);
    assert.ok(events.some((e) => e.t === 'status' && e.text === item.status));
  }
  assert.deepStrictEqual(seen.map((x) => x.url.split('/models/')[1].split(':')[0]), cases.map((x) => x.id));
  assert.deepStrictEqual(seen.map((x) => x.body.generationConfig.thinkingConfig.thinkingLevel), cases.map((x) => x.level));
  assert.ok(seen.every((x) => x.body.generationConfig.thinkingConfig.includeThoughts === false));
});

test('IA não percorre outros modelos quando a requisição está mal configurada', async (t) => {
  let calls = 0;
  const gemini = http.createServer((req, res) => {
    calls++;
    req.resume();
    req.on('end', () => { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'invalid generation config' } })); });
  });
  const url = await listen(gemini);
  const { server, account } = await setup({ GEMINI_API_KEY: 'chave-modelos', GEMINI_BASE_URL: url });
  t.after(() => { server.close(); gemini.close(); });
  const call = await account('Erro rápido');
  const events = (await (await call('/api/ai/chat', 'POST', { text: 'teste', model: 'atrium' })).text()).trim().split('\n').map(JSON.parse);
  assert.strictEqual(calls, 1);
  assert.ok(events.some((e) => e.t === 'error'));
});

test('Fathic usa o Claude quando liberado, sem temperature', async (t) => {
  const seen = [];
  const claude = http.createServer((req, res) => {
    let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => {
      seen.push(JSON.parse(b));
      res.writeHead(200); res.end(`data: ${JSON.stringify({ choices: [{ delta: { content: 'Oi do Claude.' } }] })}\n\n`);
    });
  });
  const url = await listen(claude);
  const { server, account } = await setup({ GEMINI_API_KEY: 'g', ANTHROPIC_API_KEY: 'c', ANTHROPIC_USERS: 'todos', ANTHROPIC_BASE_URL: url });
  t.after(() => { server.close(); claude.close(); });
  const call = await account('Usa Claude');
  const body = await (await call('/api/ai/chat', 'POST', { text: 'oi', model: 'fathic' })).text();
  assert.match(body, /Oi do Claude/);
  assert.equal(seen[0].model, 'claude-sonnet-5-6');
  assert.equal(seen[0].temperature, undefined);
});

test('Mistral alterna para a segunda chave quando a primeira recebe limite 429', async (t) => {
  const seen = [];
  const mistral = http.createServer((req, res) => {
    let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => {
      seen.push({ key: req.headers.authorization, path: req.url, body: JSON.parse(body) });
      if (req.headers.authorization === 'Bearer mistral-um') { res.writeHead(429); return res.end('rate limit'); }
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.end(`data: ${JSON.stringify({ choices: [{ delta: { content: 'Resposta pela segunda chave Mistral.' } }] })}\\n\\ndata: [DONE]\\n\\n`);
    });
  });
  const url = await listen(mistral);
  const { server, account } = await setup({ MISTRAL_API_KEY: 'mistral-um', MISTRAL_API_KEY_2: 'mistral-dois', MISTRAL_BASE_URL: url });
  t.after(() => { server.close(); mistral.close(); });
  const call = await account('Mistral fallback');
  const events = (await (await call('/api/ai/chat', 'POST', { text: 'teste', model: 'moud' })).text()).trim().split('\\n').map(JSON.parse);
  assert.ok(events.some((e) => e.t === 'text' && e.v.includes('segunda chave Mistral')));
  assert.deepStrictEqual(seen.map((x) => x.key), ['Bearer mistral-um', 'Bearer mistral-dois']);
  assert.ok(seen.every((x) => x.path === '/chat/completions'));
});

test('cota padrão do Scup é 500 mil tokens em uma janela de cinco horas', async (t) => {
  const { server, account } = await setup({});
  t.after(() => server.close());
  const call = await account('Cota Scup');
  const info = await (await call('/api/ai/chats')).json();
  assert.equal(info.usage.limit, 500000);
  assert.equal(info.usage.windowMs, 5 * 60 * 60 * 1000);
  assert.equal(info.usage.remaining, 500000);
});
