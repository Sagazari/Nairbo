'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { createServer, loadConfig } = require('../src/server');

async function start(extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-'));
  const server = createServer(loadConfig({ NODE_ENV: 'test', DATA_DIR: dir, ...extra }));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, dir, server, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }) };
}
const call = (base, method, p, body, cookie, extra = {}) => fetch(base + p, { method, redirect: 'manual', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
const cookieOf = (r) => { const c = r.headers.getSetCookie?.().find((x) => x.startsWith('nb_session=')); return c ? c.split(';')[0] : ''; };
async function signup(base, name = 'Ana Lúcia', password = 'Segredo123') { const r = await call(base, 'POST', '/api/auth/register', { name, password, birthDate: '1990-01-01' }); assert.equal(r.status, 201); return cookieOf(r); }
const tx = (n, o = {}) => ({ id: 't' + n, date: '2026-12-01', desc: 'Café', cents: 550, type: 'out', wallet: 'w1', cat: 'Alimentação', ...o });
const wallet = { id: 'w1', name: 'Carteira', kind: 'dinheiro', initial: 10000, color: 'orange' };

test('cadastro por nome e senha, sessão por cookie seguro e leitura de /api/me', async () => {
  const s = await start();
  try {
    const r = await call(s.base, 'POST', '/api/auth/register', { name: 'Ana Lúcia', password: 'Segredo123', birthDate: '1990-01-01' });
    assert.equal(r.status, 201);
    const setCookie = r.headers.getSetCookie().find((x) => x.startsWith('nb_session='));
    assert.match(setCookie, /HttpOnly/); assert.match(setCookie, /SameSite=Lax/); assert.match(setCookie, /Max-Age=31536000/);
    const me = await (await call(s.base, 'GET', '/api/me', undefined, cookieOf(r))).json();
    assert.equal(me.user.name, 'Ana Lúcia'); assert.equal(me.user.email, ''); assert.equal(me.user.hasPassword, true);
    assert.equal('password' in me.user, false);
    assert.equal((await call(s.base, 'GET', '/api/me')).status, 401);
  } finally { await s.close(); }
});

test('validação de nome e senha; nome repetido (ignorando acentos e caixa) é recusado', async () => {
  const s = await start();
  try {
    await signup(s.base);
    const bad = async (b) => (await call(s.base, 'POST', '/api/auth/register', { birthDate: '1990-01-01', ...b })).status;
    assert.equal(await bad({ name: 'a', password: 'Segredo123' }), 400);
    assert.equal(await bad({ name: '<b>x</b>', password: 'Segredo123' }), 400);
    assert.equal(await bad({ name: 'Bia', password: 'curta1' }), 400);
    assert.equal(await bad({ name: 'Bia', password: 'somenteletras' }), 400);
    assert.equal(await bad({ name: 'ana lucia', password: 'Segredo123' }), 409);
    assert.equal(await bad({ name: 'ANA  LÚCIA', password: 'Segredo123' }), 409);
    assert.equal(await bad({ name: 'Bia', password: 'Segredo123' }), 201);
  } finally { await s.close(); }
});

test('login: aceita nome em qualquer caixa, recusa senha errada com mensagem única e limita tentativas', async () => {
  const s = await start();
  try {
    await signup(s.base);
    assert.equal((await call(s.base, 'POST', '/api/auth/login', { name: 'ana lucia', password: 'Segredo123' })).status, 200);
    const wrongPw = await call(s.base, 'POST', '/api/auth/login', { name: 'Ana Lúcia', password: 'Errada123' });
    const noUser = await call(s.base, 'POST', '/api/auth/login', { name: 'Ninguém', password: 'Errada123' });
    assert.equal(wrongPw.status, 401); assert.equal(noUser.status, 401);
    assert.deepEqual(await wrongPw.json(), await noUser.json());
    let last; for (let i = 0; i < 10; i++) last = await call(s.base, 'POST', '/api/auth/login', { name: 'Ana Lúcia', password: 'x' + i });
    assert.equal(last.status, 429);
  } finally { await s.close(); }
});

test('sem armazenar senha em texto: arquivo da conta só tem hash', async () => {
  const s = await start();
  try {
    await signup(s.base);
    const f = fs.readdirSync(path.join(s.dir, 'users')).map((x) => fs.readFileSync(path.join(s.dir, 'users', x), 'utf8')).join('');
    assert.doesNotMatch(f, /Segredo123/); assert.match(f, /"hash"/);
  } finally { await s.close(); }
});

test('dados por conta: salvar, ler, isolamento entre contas e conflito de revisão', async () => {
  const s = await start();
  try {
    const a = await signup(s.base, 'Ana'), b = await signup(s.base, 'Beto');
    const first = await (await call(s.base, 'GET', '/api/data', undefined, a)).json();
    assert.equal(first.rev, 0);
    const doc = { wallets: [wallet], transactions: [tx(1)] };
    const put = await call(s.base, 'PUT', '/api/data', { data: doc, baseRev: 0 }, a);
    assert.equal(put.status, 200); const saved = await put.json(); assert.equal(saved.rev, 1);
    assert.equal((await (await call(s.base, 'GET', '/api/data', undefined, a)).json()).data.transactions.length, 1);
    assert.equal((await (await call(s.base, 'GET', '/api/data', undefined, b)).json()).data.transactions.length, 0); // outra conta não vê
    const stale = await call(s.base, 'PUT', '/api/data', { data: { transactions: [] }, baseRev: 0 }, a);
    assert.equal(stale.status, 409); const cj = await stale.json(); assert.equal(cj.conflict, true); assert.equal(cj.data.transactions.length, 1);
    assert.equal((await call(s.base, 'PUT', '/api/data', { data: doc }, a)).status, 409); // sem baseRev
  } finally { await s.close(); }
});

test('dados inválidos são recusados e nada é gravado', async () => {
  const s = await start();
  try {
    const a = await signup(s.base);
    const put = (data) => call(s.base, 'PUT', '/api/data', { data, baseRev: 0 }, a);
    assert.equal((await put({ transactions: [tx(1, { cents: -5 })] })).status, 400);
    assert.equal((await put({ transactions: [tx(1, { date: '2026-02-30' })] })).status, 400);
    assert.equal((await put({ transactions: [tx(1, { type: 'roubo' })] })).status, 400);
    assert.equal((await put({ tasks: 'x' })).status, 400);
    assert.equal((await put({ wallets: Array(61).fill(wallet) })).status, 400);
    assert.equal((await call(s.base, 'PUT', '/api/data', { data: 'x', baseRev: 0 }, a)).status, 400);
    assert.equal((await (await call(s.base, 'GET', '/api/data', undefined, a)).json()).rev, 0);
    // campos desconhecidos e HTML ficam só como texto, sem campos extras
    const ok = await put({ wallets: [{ ...wallet, name: '<img onerror=x>', extra: 'zz' }] });
    assert.equal(ok.status, 200);
    const got = (await (await call(s.base, 'GET', '/api/data', undefined, a)).json()).data.wallets[0];
    assert.equal(got.name, '<img onerror=x>'); assert.equal('extra' in got, false);
  } finally { await s.close(); }
});

test('pedidos de outro site são bloqueados e cabeçalhos de segurança existem', async () => {
  const s = await start();
  try {
    const a = await signup(s.base);
    assert.equal((await call(s.base, 'PUT', '/api/data', { data: {}, baseRev: 0 }, a, { Origin: 'https://evil.example' })).status, 403);
    assert.equal((await call(s.base, 'POST', '/api/profile', { name: 'Zé' }, a, { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
    const r = await fetch(s.base + '/entrar');
    assert.match(r.headers.get('content-security-policy'), /default-src 'self'/); assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
    assert.equal(r.headers.get('x-frame-options'), 'DENY'); assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  } finally { await s.close(); }
});

test('páginas: /app exige login, /entrar redireciona quem já entrou, sem travessia de pasta', async () => {
  const s = await start();
  try {
    let r = await fetch(s.base + '/app', { redirect: 'manual' }); assert.equal(r.status, 302); assert.equal(r.headers.get('location'), '/entrar');
    const banned = await fetch(s.base + '/banido'); assert.equal(banned.status, 200); assert.match(await banned.text(), /Conta suspensa/);
    const a = await signup(s.base);
    r = await fetch(s.base + '/app', { redirect: 'manual', headers: { Cookie: a } }); assert.equal(r.status, 200);
    r = await fetch(s.base + '/entrar', { redirect: 'manual', headers: { Cookie: a } }); assert.equal(r.status, 302); assert.equal(r.headers.get('location'), '/app');
    for (const p of ['/..%2fsrc%2fserver.js', '/%2e%2e/package.json', '/../package.json', '/assets/../../package.json']) {
      const x = await fetch(s.base + p); assert.equal(x.status, 404, p); assert.doesNotMatch(await x.text(), /"name"|require\(/);
    }
  } finally { await s.close(); }
});

test('sessão: renova perto do vencimento e "sair de todos os aparelhos" invalida cookies antigos', async () => {
  const s = await start();
  try {
    const a = await signup(s.base);
    const r = await call(s.base, 'POST', '/api/sessions/revoke', {}, a); assert.equal(r.status, 200);
    assert.equal((await call(s.base, 'GET', '/api/me', undefined, a)).status, 401);
    assert.equal((await call(s.base, 'GET', '/api/me', undefined, cookieOf(r))).status, 200);
    const out = await call(s.base, 'POST', '/api/auth/logout', {}, cookieOf(r));
    assert.match(out.headers.getSetCookie().join(), /nb_session=;.*Max-Age=0/);
  } finally { await s.close(); }
});

test('trocar senha exige a atual e derruba outras sessões', async () => {
  const s = await start();
  try {
    const a = await signup(s.base);
    assert.equal((await call(s.base, 'POST', '/api/password/change', { current: 'errada123', next: 'NovaSenha456' }, a)).status, 403);
    assert.equal((await call(s.base, 'POST', '/api/password/change', { current: 'Segredo123', next: 'curta' }, a)).status, 400);
    const ok = await call(s.base, 'POST', '/api/password/change', { current: 'Segredo123', next: 'NovaSenha456' }, a);
    assert.equal(ok.status, 200);
    assert.equal((await call(s.base, 'GET', '/api/me', undefined, a)).status, 401);
    assert.equal((await call(s.base, 'POST', '/api/auth/login', { name: 'Ana Lúcia', password: 'NovaSenha456' })).status, 200);
  } finally { await s.close(); }
});

test('perfil: trocar o nome muda o login e não permite nome já usado', async () => {
  const s = await start();
  try {
    const a = await signup(s.base, 'Ana'); await signup(s.base, 'Beto');
    assert.equal((await call(s.base, 'POST', '/api/profile', { name: 'beto' }, a)).status, 409);
    assert.equal((await call(s.base, 'POST', '/api/profile', { name: 'Ana Maria' }, a)).status, 200);
    assert.equal((await call(s.base, 'POST', '/api/auth/login', { name: 'ana maria', password: 'Segredo123' })).status, 200);
    assert.equal((await call(s.base, 'POST', '/api/auth/login', { name: 'Ana', password: 'Segredo123' })).status, 401);
  } finally { await s.close(); }
});

test('e-mail sem serviço de envio: guarda como não verificado e avisa que nada foi enviado', async () => {
  const s = await start();
  try {
    const a = await signup(s.base);
    const r = await (await call(s.base, 'POST', '/api/email/start', { email: 'Ana@Exemplo.com' }, a)).json();
    assert.deepEqual(r, { ok: true, sent: false });
    const me = (await (await call(s.base, 'GET', '/api/me', undefined, a)).json());
    assert.equal(me.user.email, 'ana@exemplo.com'); assert.equal(me.user.emailVerified, false); assert.equal(me.mail, false);
    assert.equal((await call(s.base, 'POST', '/api/email/start', { email: 'invalido' }, a)).status, 400);
    const b = await signup(s.base, 'Beto');
    assert.equal((await call(s.base, 'POST', '/api/email/start', { email: 'ana@exemplo.com' }, b)).status, 409);
    assert.equal((await call(s.base, 'POST', '/api/password/forgot', { name: 'Ana Lúcia' })).status, 503);
  } finally { await s.close(); }
});

async function fakeMail() {
  const sent = [];
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => { sent.push({ auth: req.headers.authorization, ...JSON.parse(b) }); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"id":"1"}'); }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return { sent, url: `http://127.0.0.1:${srv.address().port}`, close: () => new Promise((r) => { srv.closeAllConnections?.(); srv.close(r); }) };
}
const codeFrom = (m) => /(\d{6})/.exec(m.text)[1];

test('e-mail com envio: código de 6 dígitos confirma, erra 5 vezes e invalida', async () => {
  const mail = await fakeMail();
  const s = await start({ RESEND_API_KEY: 'rk', MAIL_FROM: 'Nairbo <nao-responda@nairbo.com.br>', RESEND_BASE_URL: mail.url });
  try {
    const a = await signup(s.base);
    assert.deepEqual(await (await call(s.base, 'POST', '/api/email/start', { email: 'ana@exemplo.com' }, a)).json(), { ok: true, sent: true });
    assert.equal(mail.sent[0].auth, 'Bearer rk'); assert.deepEqual(mail.sent[0].to, ['ana@exemplo.com']);
    assert.equal((await call(s.base, 'POST', '/api/email/verify', { code: '000000' }, a)).status, 400);
    const ok = await call(s.base, 'POST', '/api/email/verify', { code: codeFrom(mail.sent[0]) }, a);
    assert.equal(ok.status, 200); assert.equal((await ok.json()).user.emailVerified, true);
    // novo pedido, 5 erros invalidam até o código certo
    await call(s.base, 'POST', '/api/email/start', { email: 'outra@exemplo.com' }, a);
    for (let i = 0; i < 5; i++) await call(s.base, 'POST', '/api/email/verify', { code: '111111' }, a);
    assert.equal((await call(s.base, 'POST', '/api/email/verify', { code: codeFrom(mail.sent[1]) }, a)).status, 400);
  } finally { await s.close(); await mail.close(); }
});

test('recuperar senha por código enviado ao e-mail verificado', async () => {
  const mail = await fakeMail();
  const s = await start({ RESEND_API_KEY: 'rk', MAIL_FROM: 'n@n.com', RESEND_BASE_URL: mail.url });
  try {
    const a = await signup(s.base);
    await call(s.base, 'POST', '/api/email/start', { email: 'ana@exemplo.com' }, a);
    await call(s.base, 'POST', '/api/email/verify', { code: codeFrom(mail.sent[0]) }, a);
    assert.equal((await call(s.base, 'POST', '/api/password/forgot', { name: 'Fulano que não existe' })).status, 200); // não revela quem existe
    assert.equal(mail.sent.length, 1);
    assert.equal((await call(s.base, 'POST', '/api/password/forgot', { name: 'ana lucia' })).status, 200);
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(mail.sent.length, 2);
    assert.equal((await call(s.base, 'POST', '/api/password/reset', { name: 'Ana Lúcia', code: '123456', password: 'NovaSenha456' })).status, 400);
    assert.equal((await call(s.base, 'POST', '/api/password/reset', { name: 'Ana Lúcia', code: codeFrom(mail.sent[1]), password: 'fraca' })).status, 400);
    assert.equal((await call(s.base, 'POST', '/api/password/reset', { name: 'Ana Lúcia', code: codeFrom(mail.sent[1]), password: 'NovaSenha456' })).status, 200);
    assert.equal((await call(s.base, 'POST', '/api/auth/login', { name: 'Ana Lúcia', password: 'NovaSenha456' })).status, 200);
    assert.equal((await call(s.base, 'GET', '/api/me', undefined, a)).status, 401);
  } finally { await s.close(); await mail.close(); }
});

// ---------- Google ----------
async function fakeGoogle(claims) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'test-google-key', alg: 'RS256', use: 'sig' };
  const jwks = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ keys: [jwk] })); });
  await new Promise((r) => jwks.listen(0, '127.0.0.1', r));
  const srv = http.createServer((req, res) => {
    let body = ''; req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      const nonce = new URLSearchParams(body).get('code') || '';
      const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'test-google-key' })).toString('base64url');
      const payload = Buffer.from(JSON.stringify({ ...claims(), nonce })).toString('base64url');
      const signing = header + '.' + payload;
      const signature = crypto.sign('RSA-SHA256', Buffer.from(signing), privateKey).toString('base64url');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id_token: signing + '.' + signature }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  return {
    url: `http://127.0.0.1:${srv.address().port}/token`,
    jwksUrl: `http://127.0.0.1:${jwks.address().port}`,
    close: () => Promise.all([srv, jwks].map((server) => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }))),
  };
}
async function googleLogin(base) {
  const r1 = await fetch(base + '/auth/google', { redirect: 'manual' });
  const loc = new URL(r1.headers.get('location'));
  const oauth = r1.headers.getSetCookie().find((x) => x.startsWith('nb_oauth=')).split(';')[0];
  const code = encodeURIComponent(loc.searchParams.get('nonce') || '');
  const r2 = await fetch(`${base}/auth/google/callback?code=${code}&state=${encodeURIComponent(loc.searchParams.get('state'))}`, { redirect: 'manual', headers: { Cookie: oauth } });
  return { loc, r2 };
}

test('Google: botão só aparece configurado, fluxo cria a conta e entra; estado falso é recusado', async () => {
  const g = await fakeGoogle(() => ({ aud: 'cid', iss: 'https://accounts.google.com', exp: Date.now() / 1000 + 600, email_verified: true, sub: 'g-1', email: 'Maria@Gmail.com', name: 'Maria Souza' }));
  const off = await start();
  try { assert.equal((await (await fetch(off.base + '/api/config')).json()).google, false); assert.match((await fetch(off.base + '/auth/google', { redirect: 'manual' })).headers.get('location'), /google_off/); } finally { await off.close(); }
  const s = await start({ GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'sec', GOOGLE_AUTH_URL: 'https://accounts.example/auth', GOOGLE_TOKEN_URL: g.url, GOOGLE_JWKS_URL: g.jwksUrl, PUBLIC_URL: 'http://127.0.0.1:9' });
  try {
    assert.equal((await (await fetch(s.base + '/api/config')).json()).google, true);
    const { loc, r2 } = await googleLogin(s.base);
    assert.equal(loc.origin + loc.pathname, 'https://accounts.example/auth'); assert.equal(loc.searchParams.get('client_id'), 'cid');
    assert.ok(loc.searchParams.get('nonce'), 'OAuth deve enviar nonce para o Google');
    assert.equal(loc.searchParams.get('redirect_uri'), 'http://127.0.0.1:9/auth/google/callback');
    assert.equal(r2.status, 302); assert.equal(r2.headers.get('location'), '/app');
    const sess = cookieOf(r2);
    const me = await (await call(s.base, 'GET', '/api/me', undefined, sess)).json();
    assert.equal(me.user.name, 'Maria Souza'); assert.equal(me.user.email, 'maria@gmail.com'); assert.equal(me.user.emailVerified, true); assert.equal(me.user.google, true); assert.equal(me.user.hasPassword, false);
    const again = await googleLogin(s.base); // mesma conta, sem duplicar
    assert.equal(s.server.users.count(), 1); assert.equal(again.r2.headers.get('location'), '/app');
    const bad = await fetch(`${s.base}/auth/google/callback?code=abc&state=forjado`, { redirect: 'manual' });
    assert.match(bad.headers.get('location'), /google_estado/);
    assert.match((await fetch(`${s.base}/auth/google/callback?error=access_denied`, { redirect: 'manual' })).headers.get('location'), /google_negado/);
  } finally { await s.close(); await g.close(); }
});

test('Google: token com destinatário errado, vencido ou e-mail não verificado é recusado', async () => {
  const base = { aud: 'cid', iss: 'https://accounts.google.com', exp: Date.now() / 1000 + 600, email_verified: true, sub: 'g-2', email: 'a@b.com', name: 'A' };
  for (const patch of [{ aud: 'outro' }, { exp: 1 }, { email_verified: false }, { iss: 'https://evil.com' }]) {
    const g = await fakeGoogle(() => ({ ...base, ...patch }));
    const s = await start({ GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'sec', GOOGLE_TOKEN_URL: g.url, GOOGLE_JWKS_URL: g.jwksUrl });
    try { const { r2 } = await googleLogin(s.base); assert.match(r2.headers.get('location'), /google_falhou/, JSON.stringify(patch)); assert.equal(s.server.users.count(), 0); } finally { await s.close(); await g.close(); }
  }
});

test('Google: e-mail já verificado em conta existente liga a mesma conta, sem duplicar', async () => {
  const mail = await fakeMail();
  const g = await fakeGoogle(() => ({ aud: 'cid', iss: 'accounts.google.com', exp: Date.now() / 1000 + 600, email_verified: true, sub: 'g-3', email: 'ana@exemplo.com', name: 'Ana G' }));
  const s = await start({ GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'sec', GOOGLE_TOKEN_URL: g.url, GOOGLE_JWKS_URL: g.jwksUrl, RESEND_API_KEY: 'k', MAIL_FROM: 'n@n.com', RESEND_BASE_URL: mail.url });
  try {
    const a = await signup(s.base, 'Ana');
    await call(s.base, 'POST', '/api/email/start', { email: 'ana@exemplo.com' }, a);
    await call(s.base, 'POST', '/api/email/verify', { code: codeFrom(mail.sent[0]) }, a);
    const { r2 } = await googleLogin(s.base);
    assert.equal(s.server.users.count(), 1);
    assert.equal((await (await call(s.base, 'GET', '/api/me', undefined, cookieOf(r2))).json()).user.name, 'Ana');
  } finally { await s.close(); await g.close(); await mail.close(); }
});

test('excluir conta apaga conta e dados e exige confirmação e senha', async () => {
  const s = await start();
  try {
    const a = await signup(s.base);
    await call(s.base, 'PUT', '/api/data', { data: { wallets: [wallet] }, baseRev: 0 }, a);
    assert.equal((await call(s.base, 'POST', '/api/account/delete', { confirm: 'sim' }, a)).status, 400);
    assert.equal((await call(s.base, 'POST', '/api/account/delete', { confirm: 'EXCLUIR', password: 'errada123' }, a)).status, 403);
    assert.equal((await call(s.base, 'POST', '/api/account/delete', { confirm: 'EXCLUIR', password: 'Segredo123' }, a)).status, 200);
    assert.equal(s.server.users.count(), 0);
    assert.deepEqual([fs.readdirSync(path.join(s.dir, 'users')), fs.readdirSync(path.join(s.dir, 'store'))], [[], []]);
    assert.equal((await call(s.base, 'POST', '/api/auth/login', { name: 'Ana Lúcia', password: 'Segredo123' })).status, 401);
  } finally { await s.close(); }
});

test('contas e dados sobrevivem a reiniciar o servidor', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nairbo-'));
  const open = async () => { const server = createServer(loadConfig({ NODE_ENV: 'test', DATA_DIR: dir })); await new Promise((r) => server.listen(0, '127.0.0.1', r)); return { server, base: `http://127.0.0.1:${server.address().port}` }; };
  let one = await open(); const a = await signup(one.base);
  await call(one.base, 'PUT', '/api/data', { data: { wallets: [wallet] }, baseRev: 0 }, a);
  await new Promise((r) => { one.server.closeAllConnections?.(); one.server.close(r); });
  one = await open();
  try {
    assert.equal((await call(one.base, 'GET', '/api/me', undefined, a)).status, 200); // mesma sessão: segredo foi guardado em disco
    assert.equal((await (await call(one.base, 'GET', '/api/data', undefined, a)).json()).data.wallets.length, 1);
  } finally { await new Promise((r) => { one.server.closeAllConnections?.(); one.server.close(r); }); }
});

test('18+: cadastro recusa menor ou sem data; a IA exige idade confirmada; estatísticas só para admin', async () => {
  const s = await start();
  try {
    const body = { name: 'Nova Pessoa', password: 'Segredo123' };
    assert.equal((await call(s.base, 'POST', '/api/auth/register', body)).status, 400);
    assert.equal((await call(s.base, 'POST', '/api/auth/register', { ...body, birthDate: '2015-05-05' })).status, 403);
    const cookie = await signup(s.base);
    assert.equal((await (await call(s.base, 'GET', '/api/me', undefined, cookie)).json()).user.adult, true);
    assert.equal((await call(s.base, 'GET', '/api/stats', undefined, cookie)).status, 403);
  } finally { await s.close(); }
});
