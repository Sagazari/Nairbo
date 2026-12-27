'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createServer, loadConfig } = require('../src/server');

const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${s.address().port}`)));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function setup(t) {
  const gemini = http.createServer((req, res) => {
    req.resume();
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const chunk = (text) => res.write(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\n\n`);
    chunk('um ');
    const timers = [setTimeout(() => chunk('dois '), 150), setTimeout(() => { chunk('três'); res.end(); }, 300)];
    res.on('close', () => timers.forEach(clearTimeout));
  });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nb-'));
  const app = createServer(loadConfig({ NODE_ENV: 'test', DATA_DIR: dataDir, GEMINI_API_KEY: 'x', GEMINI_BASE_URL: await listen(gemini) }));
  const base = await listen(app);
  t.after(() => { app.closeAllConnections(); app.close(); gemini.closeAllConnections(); gemini.close(); fs.rmSync(dataDir, { recursive: true, force: true }); });
  const reg = await fetch(`${base}/api/auth/register`, { method: 'POST', body: JSON.stringify({ name: 'Ana Teste', password: 'senha1234', birthDate: '1990-01-01' }) });
  const cookie = reg.headers.get('set-cookie').split(';')[0];
  const call = (p, opts = {}) => fetch(base + p, { ...opts, headers: { cookie } });
  // Envia e abandona a conexão logo após o primeiro aviso, como quem fecha o app.
  const sendAndLeave = async () => {
    const ctrl = new AbortController();
    const res = await call('/api/ai/chat', { method: 'POST', body: JSON.stringify({ text: 'conte até três' }), signal: ctrl.signal });
    const first = new TextDecoder().decode((await res.body.getReader().read()).value);
    ctrl.abort();
    return JSON.parse(first.split('\n')[0]).id;
  };
  const chat = async (id) => (await (await call('/api/ai/chats/' + id)).json()).chat;
  const running = async () => (await (await call('/api/ai/chats')).json()).running;
  return { call, sendAndLeave, chat, running };
}

test('a resposta termina e é salva mesmo se o app fechar', async (t) => {
  const { sendAndLeave, chat, running } = await setup(t);
  const id = await sendAndLeave();
  assert.equal(await running(), id);
  assert.equal((await chat(id)).msgs.length, 1);
  await wait(600);
  assert.equal(await running(), '');
  assert.equal((await chat(id)).msgs[1].text, 'um dois três');
});

test('quem volta no meio recebe tudo desde o começo', async (t) => {
  const { call, sendAndLeave } = await setup(t);
  const id = await sendAndLeave();
  const events = (await (await call(`/api/ai/chats/${id}/stream`)).text()).trim().split('\n').map(JSON.parse);
  assert.equal(events.filter((e) => e.t === 'text').map((e) => e.v).join(''), 'um dois três');
  assert.equal(events.at(-1).t, 'done');
});

test('parar cancela e guarda o que já saiu', async (t) => {
  const { call, sendAndLeave, chat, running } = await setup(t);
  const id = await sendAndLeave();
  await wait(50);
  await call(`/api/ai/chats/${id}/stop`, { method: 'POST' });
  await wait(100);
  assert.equal(await running(), '');
  const reply = (await chat(id)).msgs[1];
  assert.equal(reply.stopped, true);
  assert.equal(reply.text, 'um ');
});

test('conversa excluída durante a resposta não volta', async (t) => {
  const { call, sendAndLeave, running } = await setup(t);
  const id = await sendAndLeave();
  await call('/api/ai/chats/' + id, { method: 'DELETE' });
  await wait(500);
  assert.equal(await running(), '');
  assert.equal((await call('/api/ai/chats/' + id)).status, 404);
});
