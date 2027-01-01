'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const dns = require('node:dns').promises;
const net = require('node:net');
const { MIME, sendJson, readJson, parseCookies, serializeCookie, appendCookie, newId, writeJsonAtomic, createLimiter } = require('./util');
const { cleanSpeechText, explainElevenLabs, geminiTranscribe, groqTranscribe, murfSynthesize, murfVoices } = require('./voice');
const { createPiper } = require('./piper');
const { ageFrom, hashPassword, verifyPassword, passwordProblem, loadSecret, createSessions, newCode, hashCode } = require('./auth');
const { createUsers, loginKey, cleanName, validName, cleanEmail, EMAIL_RE, publicUser } = require('./users');
const { createMailer } = require('./mailer');
const { sanitize, createDataStore } = require('./data');
const { createFileStore } = require('./files');
const { createVitrine } = require('./vitrine');
const { createAI } = require('./ai');
const { createDiscord } = require('./discord');
const { createSocial } = require('./social');
const { createGoogleVerifier } = require('./google-token');
const { createAdminStore, SUPER_ADMIN_EMAIL } = require('./admin');
const { createApiKeys } = require('./api-keys');
const { createBotsStore } = require('./bots');
const { createFinanceApi } = require('./finance-api');
const { createStats } = require('./stats');
const { verifyKiwifySignature, planFromCheckout, eventKind } = require('./kiwify');

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const PAGES = { '/financas': 'financas.html', '/gestao-empresarial': 'gestao-empresarial.html', '/inteligencia-artificial': 'inteligencia-artificial.html', '/precos': 'precos.html', '/avaliacoes': 'avaliacoes.html',  '/': 'index.html', '/sobre': 'sobre.html', '/contato': 'contato.html', '/apresentacao': 'apresentacao.html', '/produtos': 'produtos.html', '/produtos/nairbo': 'produtos/nairbo.html', '/produtos/siart-ai': 'produtos/siart-ai.html', '/entrar': 'entrar.html', '/app': 'app.html', '/termos': 'termos.html', '/privacidade': 'privacidade.html', '/cookies': 'cookies.html', '/docs': 'docs.html', '/banido': 'banido.html' };

function loadConfig(env = process.env) {
  return {
    port: Number(env.PORT) || 3000,
    dataDir: path.resolve(env.DATA_DIR || path.join(__dirname, '..', 'data')),
    publicUrl: (env.PUBLIC_URL || '').replace(/\/+$/, ''),
    trustProxy: env.TRUST_PROXY !== '0',
    google: { id: env.GOOGLE_CLIENT_ID || '', secret: env.GOOGLE_CLIENT_SECRET || '', authUrl: env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token', jwksUrl: env.GOOGLE_JWKS_URL || 'https://www.googleapis.com/oauth2/v3/certs' },
    env,
  };
}

// Aceita o JSON colado com lixo em volta (aspas, chave duplicada, texto depois): corta no primeiro objeto completo.
function firstJsonObject(text) {
  const s = String(text || ''); const start = s.indexOf('{'); if (start < 0) return s;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true; else if (c === '{') depth++; else if (c === '}' && --depth === 0) return s.slice(start, i + 1);
  }
  return s.slice(start);
}

function createFirebaseCallPush(env, users) {
  let messaging = null;
  let initialized = false;
  function getMessagingClient() {
    if (initialized) return messaging;
    initialized = true;
    try {
      let raw = String(env.FIREBASE_SERVICE_ACCOUNT || '').trim();
      if (!raw && env.FIREBASE_SERVICE_ACCOUNT_BASE64) raw = Buffer.from(String(env.FIREBASE_SERVICE_ACCOUNT_BASE64).trim(), 'base64').toString('utf8');
      if (!raw) return null;
      const credentials = JSON.parse(firstJsonObject(raw));
      if (credentials.project_id && credentials.project_id !== 'nairbo-com') throw new Error('A conta de serviço pertence a outro projeto Firebase.');
      const { getApps, initializeApp, cert } = require('firebase-admin/app');
      const { getMessaging } = require('firebase-admin/messaging');
      const app = getApps().find((item) => item.name === 'nairbo-fcm') || initializeApp({ credential: cert(credentials) }, 'nairbo-fcm');
      messaging = getMessaging(app);
    } catch (error) {
      console.warn('[Firebase] FCM não inicializado:', error.message || error);
    }
    return messaging;
  }
  const push = async (target, call) => {
    const tokens = [...new Set((Array.isArray(target.fcmTokens) ? target.fcmTokens : []).map((item) => typeof item === 'string' ? item : item && item.token).filter((token) => typeof token === 'string' && token.length >= 100 && token.length <= 4096))].slice(0, 500);
    if (!tokens.length) return;
    const client = getMessagingClient();
    if (!client) return;
    try {
      const result = await client.sendEachForMulticast({
        tokens,
        data: {
          type: 'call', key: String(call.key), title: String(call.title || 'Chamada'),
          fromName: String(call.from && call.from.name || 'Alguém'),
          fromId: String(call.from && call.from.id || ''),
        },
        android: { priority: 'high', ttl: 45 * 1000 },
      });
      const invalid = new Set();
      result.responses.forEach((response, index) => {
        const code = response.error && response.error.code;
        if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') invalid.add(tokens[index]);
      });
      if (invalid.size) {
        target.fcmTokens = (target.fcmTokens || []).filter((item) => !invalid.has(typeof item === 'string' ? item : item && item.token));
        users.save(target);
      }
    } catch (error) {
      console.warn('[Firebase] Falha ao enviar notificação de chamada:', error.message || error);
    }
  };
  push.status = () => {
    const raw = String(env.FIREBASE_SERVICE_ACCOUNT || env.FIREBASE_SERVICE_ACCOUNT_BASE64 || '').trim();
    if (!raw) return { configured: false, reason: 'A variável FIREBASE_SERVICE_ACCOUNT não está definida no servidor.' };
    return getMessagingClient() ? { configured: true } : { configured: false, reason: 'A conta de serviço do Firebase foi recusada (JSON inválido ou de outro projeto). Veja o log do servidor.' };
  };
  return push;
}

async function readRawBody(req, limit = 128 * 1024) {
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('Webhook excedeu o limite permitido.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function isPrivateAddress(address) {
  const ip = String(address || '').toLowerCase().split('%')[0];
  if (net.isIP(ip) === 4) {
    const p = ip.split('.').map(Number);
    return p[0] === 0 || p[0] === 10 || p[0] === 127 || p[0] >= 224 || (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 100 && p[1] >= 64 && p[1] <= 127);
  }
  if (net.isIP(ip) === 6) {
    if (ip === '::' || ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb') || ip.startsWith('ff')) return true;
    if (ip.startsWith('::ffff:')) return isPrivateAddress(ip.slice(7));
  }
  return net.isIP(ip) === 0;
}
async function safeBotEndpoint(raw) {
  let base; try { base = new URL(String(raw || '')); } catch { return null; }
  if (base.protocol !== 'https:' || base.username || base.password || !base.hostname || base.hostname === 'localhost' || base.hostname.endsWith('.localhost') || base.hostname.endsWith('.local') || base.hostname.endsWith('.internal')) return null;
  try { const records = await dns.lookup(base.hostname, { all:true, verbatim:true }); if (!records.length || records.some(item => isPrivateAddress(item.address))) return null; } catch { return null; }
  return new URL('/nib/events/command', base);
}
function createServer(cfg) {
  const users = createUsers(cfg.dataDir);
  const stats = createStats(cfg.dataDir);
  const admin = createAdminStore(cfg.dataDir, users);
  const store = createDataStore(cfg.dataDir);
  const secret = loadSecret(cfg.dataDir, cfg.env);
  const sessions = createSessions(secret);
  const mailer = createMailer(cfg.env);
  const files = createFileStore(cfg.dataDir);
  const vitrine = createVitrine({ dataDir: cfg.dataDir, files, store });
  const sendCallPush = createFirebaseCallPush(cfg.env, users);
  const social = createSocial({ dataDir: cfg.dataDir, users, files, store, mailer, env: cfg.env, isVerified: (u) => admin.isVerified(u), isPremium: (u) => admin.isPremium(u), sendCallPush });
  const presenceCache = new Map();
  const ai = createAI({ env: cfg.env, dataDir: cfg.dataDir, store, files, social, isAdmin: (u) => admin.isAdmin(u), isPremium: (u) => admin.isPremium(u) });
  const discord = createDiscord({ env: cfg.env, dataDir: cfg.dataDir, secret, complete: ai.complete });
  const googleOn = Boolean(cfg.google.id && cfg.google.secret);
  const verifyGoogle = createGoogleVerifier({ clientId: cfg.google.id, jwksUrl: cfg.google.jwksUrl });
  const L = { login: createLimiter({ max: 8, windowMs: 15 * 60_000 }), loginIp: createLimiter({ max: 30, windowMs: 15 * 60_000 }), register: createLimiter({ max: 8, windowMs: 3_600_000 }), forgot: createLimiter({ max: 5, windowMs: 3_600_000 }), email: createLimiter({ max: 5, windowMs: 3_600_000 }), voice: createLimiter({ max: 20, windowMs: 60_000 }), speech: createLimiter({ max: 120, windowMs: 60_000 }), image: createLimiter({ max: 4, windowMs: 10 * 60_000 }), api: createLimiter({ max: 120, windowMs: 60_000 }), apiKey: createLimiter({ max: 60, windowMs: 60_000 }) };
  const financeApi = createFinanceApi({ store });
  const apiKeys = createApiKeys({ users, store });
  const bots = createBotsStore(cfg.dataDir, { isSuperAdmin: (u) => admin.isSuper(u), users });
  const log = (o) => { if (cfg.env.NODE_ENV !== 'test') console.log(JSON.stringify({ ts: new Date().toISOString(), ...o })); };
  // Síntese de voz Murf Falcon 2.1 em português brasileiro; Piper desativado para evitar downloads no Render.
  const piper = null;
  let elevenPausedUntil = 0; // pausa apenas a transcrição ElevenLabs após erro
  let dummyHash = null; // para igualar o tempo de resposta quando o nome não existe
  hashPassword('nairbo-dummy-1').then((h) => { dummyHash = h; });

  const isHttps = (req) => (cfg.publicUrl ? cfg.publicUrl.startsWith('https') : (cfg.trustProxy && req.headers['x-forwarded-proto'] === 'https') || Boolean(req.socket.encrypted));
  const clientIp = (req) => (cfg.trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || 'ip';
  const baseUrl = (req) => cfg.publicUrl || `${isHttps(req) ? 'https' : 'http'}://${req.headers.host}`;

  function setSession(req, res, user) { appendCookie(res, serializeCookie('nb_session', sessions.sign(user.id, user.sessionVersion), { secure: isHttps(req), maxAge: sessions.days * 86400 })); }
  function clearSession(req, res) { appendCookie(res, serializeCookie('nb_session', '', { secure: isHttps(req), maxAge: 0 })); }
  function banFromSession(req) {
    const p = sessions.verify(parseCookies(req.headers.cookie).nb_session);
    const u = p && users.get(p.u);
    return u && admin.isBanned(u) ? admin.banInfo(u) : null;
  }
  function banLocation(info) {
    const q = new URLSearchParams({ motivo: info.reason || 'Sua conta está temporariamente ou permanentemente suspensa.' });
    if (info.banUntil) q.set('ate', new Date(info.banUntil).toISOString());
    if (info.permanent) q.set('permanente','1');
    return '/banido?' + q.toString();
  }
  function currentUser(req, res) {
    const p = sessions.verify(parseCookies(req.headers.cookie).nb_session);
    const u = p && users.get(p.u);
    if (!u || (u.sessionVersion || 0) !== (p.sv || 0) || admin.isBanned(u)) return null;
    if (res && sessions.needsRefresh(p)) setSession(req, res, u);
    return u;
  }

  function headers(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), display-capture=(self), geolocation=()');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https: wss: http://127.0.0.1:* http://localhost:*; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'");
    if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  // Pedidos que alteram dados só valem vindos do próprio site.
  function sameOrigin(req) {
    const site = req.headers['sec-fetch-site'];
    if (site && site !== 'same-origin' && site !== 'none') return false;
    const origin = req.headers.origin;
    if (origin) { try { return new URL(origin).host === req.headers.host; } catch { return false; } }
    return true;
  }

  const googleProfile = (c) => ({ sub: String(c.sub), email: cleanEmail(c.email), name: cleanName(c.name || String(c.email).split('@')[0]).slice(0, 40) });
  // Acha ou cria a conta de quem entrou pelo Google (site e app).
  function googleUser(g) {
    let user = users.byGoogle(g.sub);
    if (user) return user;
    const sameEmail = g.email && users.byEmail(g.email);
    if (sameEmail && sameEmail.emailVerified) { sameEmail.googleSub = g.sub; users.save(sameEmail); return sameEmail; }
    const free = Boolean(g.email && !users.emailTaken(g.email));
    return users.create({ name: g.name || 'Usuário', googleSub: g.sub, email: free ? g.email : '', emailVerified: free });
  }

  async function serveStatic(req, res, pathname) {
    let rel = PAGES[pathname] || decodeURIComponent(pathname).replace(/^\/+/, '');
    const file = path.resolve(PUBLIC_DIR, rel);
    if (!file.startsWith(PUBLIC_DIR + path.sep) || path.basename(file).startsWith('.')) return false;
    let st; try { st = fs.statSync(file); } catch { return false; }
    if (!st.isFile()) return false;
    const ext = path.extname(file).toLowerCase();
    if (req.method === 'HEAD') {
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600', 'Content-Length': st.size });
      return res.end(), true;
    }
    if (pathname === '/') {
      stats.visit();
      const html = fs.readFileSync(file, 'utf8').replaceAll('{{PUBLIC_URL}}', baseUrl(req));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'Content-Length': Buffer.byteLength(html) });
      res.end(html);
      return true;
    }
    const head = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' };
    const range = ext === '.mp4' && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && (range[1] || range[2])) {
      const start = range[1] ? Number(range[1]) : Math.max(0, st.size - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
      if (start > end || start >= st.size) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(), true; }
      res.writeHead(206, { ...head, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
      fs.createReadStream(file, { start, end }).pipe(res);
      return true;
    }
    res.writeHead(200, { ...head, ...(ext === '.mp4' ? { 'Accept-Ranges': 'bytes' } : {}), 'Content-Length': st.size });
    fs.createReadStream(file).pipe(res);
    return true;
  }

  const server = http.createServer(async (req, res) => {
    if (cfg.cloud?.enabled) {
      const originalEnd = res.end.bind(res);
      let ending = false;
      res.end = (...args) => {
        if (ending) return res;
        ending = true;
        cfg.cloud.sync().catch((err) => {
          log({ level: 'error', event: 'cloud_persist_failed', message: String(err?.message || err) });
          if (!res.headersSent) {
            res.statusCode = 503;
            res.removeHeader('Content-Length');
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            args = [JSON.stringify({ error: 'Não foi possível salvar seus dados no banco. Tente novamente.' })];
          }
        }).finally(() => originalEnd(...args));
        return res;
      };
    }
    const started = Date.now();
    try {
      headers(req, res);
      const url = new URL(req.url, 'http://x');
      const pathname = url.pathname;
      const m = req.method;

      if (pathname === '/health') return sendJson(res, 200, { status: 'ok' });

      if (pathname.startsWith('/api/') || pathname.startsWith('/auth/')) {
        if (m !== 'GET' && m !== 'HEAD' && !pathname.startsWith('/api/v1/') && !sameOrigin(req)) return sendJson(res, 403, { error: 'Origem não permitida.' });
        return await api(req, res, pathname, url, m);
      }

      if (m !== 'GET' && m !== 'HEAD') { res.writeHead(405); return res.end(); }
      const user = (pathname === '/app' || pathname === '/entrar') ? currentUser(req, res) : null;
      const ban = (pathname === '/app' || pathname === '/entrar') ? banFromSession(req) : null;
      if (ban && (pathname === '/app' || pathname === '/entrar')) { res.writeHead(302, { Location: banLocation(ban) }); return res.end(); }
      if (pathname === '/app' && !user) { res.writeHead(302, { Location: '/entrar' }); return res.end(); }
      if (pathname === '/entrar' && user) { res.writeHead(302, { Location: '/app' }); return res.end(); }
      const vp = pathname.match(/^\/v\/([a-z0-9-]{3,40})(?:\/(img)\/([a-f0-9]{24}))?\/?$/);
      if (vp) {
        if (vp[2]) {
          const f = vitrine.image(vp[1], vp[3]);
          if (!f) { res.writeHead(404); return res.end(); }
          res.writeHead(200, { 'Content-Type': f.mime, 'Content-Length': f.size, 'Cache-Control': 'public, max-age=3600' });
          return res.end(m === 'HEAD' ? undefined : f.buf);
        }
        const html = vitrine.page(vp[1], baseUrl(req));
        if (html) { if (m === 'GET') vitrine.hit(vp[1]); res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'Content-Length': Buffer.byteLength(html) }); return res.end(m === 'HEAD' ? undefined : html); }
      }
      if (await serveStatic(req, res, pathname)) return;
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.readFileSync(path.join(PUBLIC_DIR, '404.html')));
    } catch (err) {
      log({ level: 'error', event: 'unhandled', message: String(err && err.message), stack: cfg.env.NAIRBO_DEBUG ? String(err && err.stack) : undefined });
      if (!res.headersSent) sendJson(res, 500, { error: 'Algo deu errado. Tente de novo.' }); else res.end();
    } finally { if (cfg.env.NODE_ENV !== 'test' && req.url !== '/health') log({ event: 'request', method: req.method, path: req.url.split('?')[0], status: res.statusCode, ms: Date.now() - started }); }
  });

  async function api(req, res, pathname, url, m) {
    // API pública servidor-servidor: autenticação exclusiva por Bearer API Key.
    if (pathname.startsWith('/api/v1/')) {
      const route = pathname.slice(8).replace(/\/$/, '');
      if (!L.api.take(clientIp(req)).ok) return sendJson(res, 429, { error: 'Limite de requisições atingido. Tente novamente em instantes.' });
      const auth = apiKeys.authenticate(req);
      if (!auth || admin.isBanned(auth.user)) return sendJson(res, 401, { error: 'API Key inválida ou revogada.' });
      if (!L.apiKey.take(auth.user.id).ok) return sendJson(res, 429, { error: 'Limite de requisições desta chave atingido.' });
      const uid = auth.user.id; const q = Object.fromEntries(url.searchParams);
      if (m === 'GET' && route === 'me') return sendJson(res, 200, { id: uid, name: auth.user.name, key: auth.item.name });
      if (m === 'GET' && route === 'data') return sendJson(res, 200, store.read(uid));
      if (m === 'PUT' && route === 'data') {
        const body = await readJson(req, res, 4 * 1024 * 1024); if (!body) return;
        const cleanData = sanitize(body.data);
        if (!cleanData.ok) return sendJson(res, 400, { error: 'Dados inválidos para sincronização (' + cleanData.error + ').' });
        const saved = store.write(uid, cleanData.data, Number.isInteger(body.baseRev) ? body.baseRev : -1);
        return sendJson(res, saved.conflict ? 409 : 200, { data: saved.data, rev: saved.rev, conflict: saved.conflict });
      }
      if (m === 'GET' && route === 'wallets') return sendJson(res, 200, financeApi.wallets(uid));
      if (m === 'GET' && route === 'categories') return sendJson(res, 200, financeApi.categories(uid));
      if (m === 'GET' && route === 'summary') return sendJson(res, 200, financeApi.summary(uid, q));
      if (m === 'GET' && route === 'transactions') return sendJson(res, 200, financeApi.transactions(uid, q));
      if (m === 'GET' && route === 'rooms') return sendJson(res, 200, { rooms: social.ai.botRooms(uid) });
      const botMessageRoute = route.match(/^rooms\/([a-f0-9]{16})\/channels\/([a-f0-9]{12})\/messages$/);
      if (m === 'POST' && botMessageRoute) {
        const body = await readJson(req, res, 16 * 1024); if (!body) return;
        if (typeof body.text !== 'string' || !body.text.trim()) return sendJson(res, 400, { error: 'Envie o campo text.' });
        const result = social.ai.botPublish(uid, botMessageRoute[1], botMessageRoute[2], body.text, auth.item.name);
        if (result.error) return sendJson(res, result.status || 400, { error: result.error });
        return sendJson(res, 201, { ok: true, message_id: result.id, bot: auth.item.name });
      }
      if (m === 'POST' && route === 'transactions/batch') {
        const body = await readJson(req, res, 512 * 1024); if (!body) return;
        if (!Array.isArray(body.transactions) || !body.transactions.length || body.transactions.length > 2000) {
          return sendJson(res, 400, { error: 'Envie de 1 a 2.000 lançamentos em transactions.' });
        }
        if (body.transactions.some((t) => !t || typeof t !== 'object' || Array.isArray(t) || !['income', 'expense', 'in', 'out'].includes(t.type) || typeof t.amount !== 'number' || !Number.isFinite(t.amount) || t.amount <= 0)) {
          return sendJson(res, 400, { error: 'Cada lançamento precisa ter type income/expense e amount numérico positivo.' });
        }
        const r = financeApi.importRows(uid, body.wallet_id, body.transactions.map((t) => ({
          date: t.date, description: t.description,
          amount: (t.type === 'expense' || t.type === 'out' ? -1 : 1) * t.amount,
          category: t.category
        })));
        return sendJson(res, r.status, r.ok ? { ok: true, imported: r.imported, duplicates: r.duplicates, invalid: r.invalid } : { error: r.error });
      }
      if (route !== 'transactions') return sendJson(res, 404, { error: 'Endpoint não encontrado. Veja a documentação em /docs.' });
      if (m !== 'POST') return sendJson(res, 405, { error: 'Use GET para listar ou POST para criar lançamentos.' }, { Allow: 'GET, POST' });
      const body = await readJson(req, res, 16 * 1024); if (!body) return;
      const result = apiKeys.createTransaction(auth, body);
      if (!result.ok) return sendJson(res, result.status, { error: result.error });
      return sendJson(res, result.status, result.duplicate
        ? { ok: true, duplicate: true, transaction_id: result.transactionId }
        : { ok: true, duplicate: false, transaction: result.transaction });
    }

    // Runtime público dos bots: autenticação exclusiva por token individual do NIB Studio.
    const runtimeParts = pathname.split('/');
    if (runtimeParts[1] === 'api' && runtimeParts[2] === 'bot-runtime' && runtimeParts[3] && /^[a-f0-9]{16}$/.test(runtimeParts[3])) {
      const runtimeBot = bots.authenticate(req, runtimeParts[3]);
      if (!runtimeBot) return sendJson(res, 401, { error: 'Token de bot inválido ou revogado.' });
      if (!L.apiKey.take('bot:'+runtimeBot.id).ok) return sendJson(res, 429, { error:'Limite de requisições do bot atingido.' });
      if (runtimeParts[4] === 'ping' && m === 'POST') return sendJson(res, 200, bots.ping(runtimeBot));
      if (runtimeParts[4] === 'rooms' && m === 'GET') {
        if (!runtimeBot.grantedScopes.includes('rooms.read')) return sendJson(res, 403, { error:'Permissão rooms.read não concedida.' });
        const rooms = (runtimeBot.rooms || []).flatMap(roomId => { const actorId=(runtimeBot.roomOwners||{})[roomId]||runtimeBot.ownerId; return social.ai.botRooms(actorId).filter(room => room.id===roomId && ((runtimeBot.roomScopes||{})[room.id]||[]).includes('rooms.read')); });
        return sendJson(res, 200, { rooms });
      }
      if (runtimeParts[4] === 'messages' && m === 'POST') {
        if (!runtimeBot.grantedScopes.includes('messages.send')) return sendJson(res, 403, { error:'Permissão messages.send não concedida.' });
        const body = await readJson(req, res, 8192); if (!body) return;
        const roomId = String(body.roomId || ''), channelId = String(body.channelId || '');
        if (!(runtimeBot.rooms || []).includes(roomId) || !((runtimeBot.roomScopes || {})[roomId] || []).includes('messages.send')) return sendJson(res, 403, { error:'Este bot não recebeu a permissão de envio nesta Room.' });
        const actorId = (runtimeBot.roomOwners || {})[roomId] || runtimeBot.ownerId;
        const room = social.ai.botRooms(actorId).find(item => item.id === roomId);
        if (!room || !room.channels.some(channel => channel.id === channelId)) return sendJson(res, 404, { error:'Room ou canal não encontrado.' });
        const result = social.ai.botPublish(actorId, roomId, channelId, String(body.text || '').slice(0,4000), runtimeBot.name, runtimeBot.verified, runtimeBot.business);
        return sendJson(res, result.status || (result.ok ? 201 : 400), result);
      }
      if (runtimeParts[4] === 'invites' && m === 'POST') {
        if (runtimeBot.settings?.allowInvites !== true || !runtimeBot.grantedScopes.includes('members.invite')) return sendJson(res, 403, { error:'Convites desativados ou sem permissão aprovada.' });
        const body = await readJson(req, res, 4096); if (!body) return;
        const roomId = String(body.roomId || ''), targetUserId = String(body.userId || '');
        if (!(runtimeBot.rooms || []).includes(roomId) || !((runtimeBot.roomScopes || {})[roomId] || []).includes('members.invite')) return sendJson(res, 403, { error:'O bot não pode convidar membros nesta Room.' });
        const actorId = (runtimeBot.roomOwners || {})[roomId] || runtimeBot.ownerId;
        const result = social.ai.botInvite(actorId, roomId, targetUserId);
        return sendJson(res, result.error ? (result.status || 400) : 201, result);
      }      if (runtimeParts[4] === 'dms' && runtimeParts.length === 5) {
        if (!runtimeBot.grantedScopes.includes('dm.receive')) return sendJson(res, 403, { error: 'Permissão dm.receive não concedida.' });
        if (m === 'GET') return sendJson(res, 200, { messages: bots.runtimeDms(runtimeBot) });
      }
      if (runtimeParts[4] === 'dms' && runtimeParts[5] && runtimeParts[6] === 'reply' && m === 'POST') {
        if (!runtimeBot.grantedScopes.includes('dm.send')) return sendJson(res, 403, { error: 'Permissão dm.send não concedida.' });
        const body = await readJson(req, res, 8192); if (!body) return;
        const result = bots.replyDm(runtimeBot, runtimeParts[5], body.text);
        return sendJson(res, result.status, result);
      }
    }
    // Webhook Kiwify: valida a assinatura HMAC-SHA1 sobre o corpo bruto antes de confiar no JSON.
    if (pathname === '/api/webhooks/kiwify' && m === 'POST') {
      const webhookToken = String(cfg.env.KIWIFY_WEBHOOK_TOKEN || '').trim();
      if (!webhookToken) return sendJson(res, 503, { error: 'Webhook Kiwify ainda não configurado no servidor.' });
      let raw;
      try { raw = await readRawBody(req); } catch (error) { return sendJson(res, 413, { error: error.message }); }
      const signature = url.searchParams.get('signature') || '';
      if (!verifyKiwifySignature(raw, signature, webhookToken)) return sendJson(res, 401, { error: 'Assinatura Kiwify inválida.' });
      let payload;
      try { payload = JSON.parse(raw.toString('utf8')); } catch { return sendJson(res, 400, { error: 'JSON do webhook inválido.' }); }
      const kind = eventKind(payload);
      if (!kind) return sendJson(res, 200, { ok: true, ignored: true });
      const plan = planFromCheckout(payload, cfg.env);
      const result = admin.applyKiwifyEvent(payload, plan, kind);
      if (result.status !== 200) return sendJson(res, result.status, { error: result.error });
      return sendJson(res, 200, { ok: true, duplicate: Boolean(result.duplicate) });
    }

    // ---------- públicas ----------
    const vl = pathname.match(/^\/api\/vitrine\/([a-z0-9-]{3,40})\/lead$/);
    if (vl && m === 'POST') {
      const b = await readJson(req, res, 4096); if (!b) return;
      const r = vitrine.addLead(vl[1], clientIp(req), b);
      return sendJson(res, r.status, r.error ? { error: r.error } : { ok: true });
    }
    if (pathname === '/api/config' && m === 'GET') return sendJson(res, 200, { google: googleOn, googleClientId: cfg.google.id, mail: mailer.enabled });

    if (pathname === '/api/auth/register' && m === 'POST') {
      const b = await readJson(req, res); if (!b) return;
      if (!L.register.take(clientIp(req)).ok) return sendJson(res, 429, { error: 'Muitas tentativas. Aguarde um pouco.' });
      const name = cleanName(b.name);
      if (!validName(name)) return sendJson(res, 400, { error: 'Use de 2 a 40 caracteres no nome (letras, números, espaço, ponto, hífen).' });
      const pw = passwordProblem(b.password); if (pw) return sendJson(res, 400, { error: pw });
      const age = ageFrom(b.birthDate);
      if (age === null) return sendJson(res, 400, { error: 'Informe a sua data de nascimento. Se o seu aplicativo não mostra esse campo, atualize-o.' });
      if (age < 18) return sendJson(res, 403, { error: 'A Nairbo é para maiores de 18 anos.', code: 'underage' });
      if (users.loginTaken(name)) return sendJson(res, 409, { error: 'Esse nome já está em uso. Escolha outro.' });
      const user = users.create({ name, login: loginKey(name), password: await hashPassword(b.password), adultAt: Date.now() });
      setSession(req, res, user);
      return sendJson(res, 201, { user: publicUser(user) });
    }

    if (pathname === '/api/auth/login' && m === 'POST') {
      const b = await readJson(req, res); if (!b) return;
      const key = loginKey(b.name);
      const ip = clientIp(req);
      const a = L.login.take(`${ip}|${key}`), c = L.loginIp.take(ip);
      if (!a.ok || !c.ok) return sendJson(res, 429, { error: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' }, { 'Retry-After': String((a.retryAfter || c.retryAfter) | 0) });
      const user = key && typeof b.password === 'string' ? users.byLogin(key) : null;
      const okPw = await verifyPassword(typeof b.password === 'string' ? b.password : '', user ? user.password : dummyHash);
      if (!user || !user.password || !okPw) return sendJson(res, 401, { error: 'Nome ou senha incorretos.' });
      if (admin.isBanned(user)) return sendJson(res, 403, { error: 'Esta conta está suspensa.', code: 'account_banned', ban: admin.banInfo(user) });
      L.login.reset(`${ip}|${key}`);
      setSession(req, res, user);
      return sendJson(res, 200, { user: publicUser(user) });
    }

    if (pathname === '/api/auth/logout' && m === 'POST') { clearSession(req, res); return sendJson(res, 200, { ok: true }); }

    // Google: fluxo de código no servidor
    // Ligar um servidor ao bot da Nairbo: só quem está logado neste navegador conclui.
    if ((pathname === '/auth/discord' || pathname === '/auth/discord/callback') && m === 'GET') {
      const me = currentUser(req, res);
      const back = (note) => { res.writeHead(302, { Location: '/app#/discord/' + note, 'Cache-Control': 'no-store' }); res.end(); };
      if (!me) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Nairbo</title><p>Para ligar o Discord, <a href="/entrar">entre na sua conta Nairbo</a> neste navegador e depois toque em Conectar em Servidores Discord.</p>'); }
      if (!discord.ready) return back('indisponivel');
      const redirect = baseUrl(req) + '/auth/discord/callback';
      if (pathname === '/auth/discord') { res.writeHead(302, { Location: discord.authorizeUrl(me.id, redirect), 'Cache-Control': 'no-store' }); return res.end(); }
      const q = new URL(req.url, baseUrl(req)).searchParams;
      try { await discord.link(me.id, { code: q.get('code'), state: q.get('state'), redirect }); return back('ligado'); }
      catch (e) { log({ level: 'warn', event: 'discord_link_failed', message: String(e.message).slice(0, 120) }); return back('falhou'); }
    }

    if (pathname === '/auth/google' && m === 'GET') {
      if (!googleOn) { res.writeHead(302, { Location: '/entrar?erro=google_off' }); return res.end(); }
      const nonce = newId(16);
      appendCookie(res, serializeCookie('nb_oauth', nonce, { secure: isHttps(req), maxAge: 600 }));
      const q = new URLSearchParams({ client_id: cfg.google.id, redirect_uri: `${baseUrl(req)}/auth/google/callback`, response_type: 'code', scope: 'openid email profile', state: sessions.signState(nonce), nonce, prompt: 'select_account' });
      res.writeHead(302, { Location: `${cfg.google.authUrl}?${q}` }); return res.end();
    }
    if (pathname === '/auth/google/callback' && m === 'GET') {
      const fail = (code) => { res.writeHead(302, { Location: `/entrar?erro=${code}` }); res.end(); };
      const nonce = parseCookies(req.headers.cookie).nb_oauth;
      appendCookie(res, serializeCookie('nb_oauth', '', { secure: isHttps(req), maxAge: 0 }));
      if (url.searchParams.get('error')) return fail('google_negado');
      if (!nonce || !sessions.checkState(url.searchParams.get('state'), nonce)) return fail('google_estado');
      const code = url.searchParams.get('code'); if (!code) return fail('google_estado');
      let g;
      try {
        const r = await fetch(cfg.google.tokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: cfg.google.id, client_secret: cfg.google.secret, redirect_uri: `${baseUrl(req)}/auth/google/callback`, grant_type: 'authorization_code' }), signal: AbortSignal.timeout(15_000) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.id_token) throw new Error('recusado');
        g = googleProfile(await verifyGoogle(j.id_token, nonce));
      } catch { return fail('google_falhou'); }
      const user = googleUser(g);
      if (admin.isBanned(user)) { res.writeHead(302, { Location: banLocation(admin.banInfo(user)) }); return res.end(); }
      setSession(req, res, user);
      res.writeHead(302, { Location: '/app' }); return res.end();
    }

    // Google nativo (app Android): o app pede um nonce, o Google devolve um ID token com ele, o servidor confere.
    if (pathname === '/api/auth/google/nonce' && m === 'GET') {
      if (!cfg.google.id) return sendJson(res, 503, { error: 'O login com o Google ainda não foi ativado.' });
      const nonce = newId(16);
      appendCookie(res, serializeCookie('nb_gnonce', nonce, { secure: isHttps(req), maxAge: 600 }));
      return sendJson(res, 200, { nonce, clientId: cfg.google.id });
    }
    if (pathname === '/api/auth/google/native' && m === 'POST') {
      const b = await readJson(req, res, 16 * 1024); if (!b) return;
      if (!cfg.google.id) return sendJson(res, 503, { error: 'O login com o Google ainda não foi ativado.' });
      if (!L.loginIp.take(clientIp(req)).ok) return sendJson(res, 429, { error: 'Muitas tentativas. Aguarde alguns minutos.' });
      const nonce = parseCookies(req.headers.cookie).nb_gnonce;
      appendCookie(res, serializeCookie('nb_gnonce', '', { secure: isHttps(req), maxAge: 0 }));
      let g; try { g = googleProfile(await verifyGoogle(b.idToken, nonce)); } catch { return sendJson(res, 401, { error: 'O Google não confirmou o login. Tente de novo.' }); }
      const user = googleUser(g);
      if (admin.isBanned(user)) return sendJson(res, 403, { error: 'Esta conta está suspensa.', code: 'account_banned', ban: admin.banInfo(user) });
      setSession(req, res, user);
      return sendJson(res, 200, { user: publicUser(user) });
    }

    // Recuperação de senha: só para contas com e-mail verificado e envio configurado
    if (pathname === '/api/password/forgot' && m === 'POST') {
      const b = await readJson(req, res); if (!b) return;
      if (!L.forgot.take(clientIp(req)).ok) return sendJson(res, 429, { error: 'Muitas tentativas. Aguarde um pouco.' });
      if (!mailer.enabled) return sendJson(res, 503, { error: 'A recuperação por e-mail não está disponível neste momento.' });
      const user = users.byLogin(b.name);
      if (user && user.password && user.email && user.emailVerified) {
        const code = newCode();
        user.reset = { codeHash: hashCode(code, secret), exp: Date.now() + 10 * 60_000, tries: 0 }; users.save(user);
        mailer.send({ to: user.email, subject: 'Seu código da Nairbo', text: `Seu código para criar uma nova senha é ${code}. Ele vale por 10 minutos. Se você não pediu, ignore este e-mail.` }).catch(() => {});
      }
      return sendJson(res, 200, { ok: true }); // resposta igual exista ou não a conta
    }
    if (pathname === '/api/password/reset' && m === 'POST') {
      const b = await readJson(req, res); if (!b) return;
      if (!L.forgot.take(`r|${clientIp(req)}`).ok) return sendJson(res, 429, { error: 'Muitas tentativas. Aguarde um pouco.' });
      const pw = passwordProblem(b.password); if (pw) return sendJson(res, 400, { error: pw });
      const user = users.byLogin(b.name);
      const bad = () => sendJson(res, 400, { error: 'Código inválido ou expirado.' });
      if (!user || !user.reset || user.reset.exp < Date.now() || user.reset.tries >= 5) return bad();
      user.reset.tries++;
      if (hashCode(String(b.code || '').trim(), secret) !== user.reset.codeHash) { users.save(user); return bad(); }
      user.password = await hashPassword(b.password); user.sessionVersion = (user.sessionVersion || 0) + 1; delete user.reset; users.save(user);
      return sendJson(res, 200, { ok: true });
    }

    // ---------- com login ----------
    const user = currentUser(req, res);
    if (!user) { const ban = banFromSession(req); if (ban) return sendJson(res, 403, { error: 'Esta conta está suspensa.', code: 'account_banned', ban }); return sendJson(res, 401, { error: 'Entre na sua conta.', code: 'auth_required' }); }


    // Diretório público de bots e conversas privadas por conta Nairbo.
    if (pathname === '/api/bot-directory' && m === 'GET') return sendJson(res, 200, { bots:bots.directory(url.searchParams.get('q') || '') });
    const directoryParts = pathname.split('/');
    if (directoryParts[1] === 'api' && directoryParts[2] === 'bot-directory' && directoryParts[3] && directoryParts[4] === 'dms') {
      if (m === 'GET') { const messages = bots.conversation(user, directoryParts[3]); return messages ? sendJson(res, 200, { messages }) : sendJson(res, 404, { error:'Bot não encontrado.' }); }
      if (m === 'POST') { const body = await readJson(req, res, 8192); if (!body) return; const result = bots.addDm(user, directoryParts[3], body.text); return sendJson(res, result.status, result); }
    }
    const roomBotsRoute = pathname.split('/');
    if (roomBotsRoute[1] === 'api' && roomBotsRoute[2] === 'rooms' && /^[a-f0-9]{16}$/.test(roomBotsRoute[3] || '') && roomBotsRoute[4] === 'bots') {
      const roomId = roomBotsRoute[3];
      const memberRoom = social.ai.botRooms(user.id).find(item => item.id === roomId);
      if (!memberRoom) return sendJson(res, 403, { error:'Você não participa desta Room.' });
      if (roomBotsRoute[5] && roomBotsRoute[6] === 'commands' && !social.ai.canInRoom(user.id, roomId, 'send')) return sendJson(res, 403, { error:'Você não tem permissão para executar comandos nesta Room.' });
      if (roomBotsRoute.length === 5 && m === 'GET') return sendJson(res, 200, { bots:bots.installedInRoom(roomId) });
      if (roomBotsRoute.length === 6 && m === 'DELETE') { if (!['owner','admin'].includes(memberRoom.role)) return sendJson(res, 403, { error:'Somente o dono ou administrador pode remover bots.' }); const result=bots.uninstallFromRoom(roomBotsRoute[5],roomId); return sendJson(res,result.status,result); }
      if (roomBotsRoute[5] && roomBotsRoute[6] === 'commands' && roomBotsRoute[7] && m === 'POST') {
        const botId = roomBotsRoute[5], commandName = String(roomBotsRoute[7]).split('/').pop().toLowerCase();
        if (!L.apiKey.take('room-bot:'+botId).ok) return sendJson(res, 429, { error:'Limite de comandos do bot atingido.' });
        const config = bots.runtimeConfigForRoom(botId, roomId);
        if (!config) return sendJson(res, 403, { error:'Este bot não recebeu autorização para comandos nesta Room.' });
        const command = config.commands.find(item => item.name === commandName && item.enabled);
        if (!command) return sendJson(res, 404, { error:'Comando não encontrado ou desativado.' });
        const body = await readJson(req, res, 8192); if (!body) return;
        const endpoint = await safeBotEndpoint(config.runtimeUrl);
        if (!endpoint) return sendJson(res, 503, { error:'Configure um backend HTTPS público, sem redirecionamentos para endereços privados.' });
        const event = { id:crypto.randomUUID(), type:'command.execute', botId, roomId, channelId:String(body.channelId || '').slice(0,12), command:command.name, args:body.args && typeof body.args === 'object' ? body.args : {}, user:{id:user.id,name:user.name}, createdAt:Date.now() };
        const raw=JSON.stringify(event), signature=crypto.createHmac('sha256',config.signingSecret).update(raw).digest('hex');
        try { const response=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json','x-nib-event-id':event.id,'x-nib-signature':signature},body:raw,signal:AbortSignal.timeout(30000), redirect:'error'});const result=await response.json().catch(()=>({}));if(!response.ok)return sendJson(res,502,{error:'O backend do bot respondeu com erro HTTP '+response.status+'.'});return sendJson(res,200,{ok:true,bot:{id:botId,name:config.name,verified:config.verified,business:config.business},result}); }
        catch(error){return sendJson(res,504,{error:'O bot não respondeu a tempo. Verifique o serviço externo.',detail:String(error.message||'').slice(0,160)});}
      }
    }
    // NIB Studio: bots, comandos, análise de permissões e mensagens diretas.
    if (pathname === '/api/bots/catalog' && m === 'GET') return sendJson(res, 200, { bots:bots.catalog(url.searchParams.get('q') || '') });
    if (pathname === '/api/bots' && m === 'GET') return sendJson(res, 200, { bots: bots.list(user), scopes: bots.scopes });
    if (pathname === '/api/bots' && m === 'POST') {
      const body = await readJson(req, res, 3 * 1024 * 1024); if (!body) return;
      const result = bots.create(user, body); return sendJson(res, result.status, result);
    }
    if (pathname === '/api/bots/reviews' && m === 'GET') {
      const reviews = bots.reviews(user); return reviews ? sendJson(res, 200, { reviews }) : sendJson(res, 403, { error: 'Acesso restrito ao Super Admin.' });
    }
    if (pathname === '/api/bots/verification' && m === 'GET') { const requests = bots.verificationReviews(user); return requests ? sendJson(res, 200, { requests }) : sendJson(res, 403, { error:'Acesso restrito ao Super Admin.' }); }
    const verificationParts = pathname.split('/');
    if (verificationParts[1] === 'api' && verificationParts[2] === 'bots' && verificationParts[3] === 'verification' && verificationParts[4] && m === 'POST') { const body = await readJson(req, res, 2048); if (!body) return; const result = bots.reviewVerification(user, verificationParts[4], body.approved === true); return sendJson(res, result.status, result); }
    const requestVerificationParts = pathname.split('/');
    if (requestVerificationParts[1] === 'api' && requestVerificationParts[2] === 'bots' && /^[a-f0-9]{16}$/.test(requestVerificationParts[3] || '') && requestVerificationParts[4] === 'verification' && m === 'POST') { const body = await readJson(req, res, 2048); if (!body) return; const result = bots.requestVerification(user, requestVerificationParts[3], body.reason); return sendJson(res, result.status, result); }
    const reviewParts = pathname.split('/');
    if (reviewParts[1] === 'api' && reviewParts[2] === 'bots' && reviewParts[3] === 'reviews' && reviewParts[4] && m === 'POST') {
      const body = await readJson(req, res, 2048); if (!body) return;
      const result = bots.review(user, reviewParts[4], body.approved === true); return sendJson(res, result.status, result);
    }
    const botParts = pathname.split('/');
    const botId = botParts[3] || '';
    if (botParts[1] === 'api' && botParts[2] === 'bots' && /^[a-f0-9]{16}$/.test(botId)) {
      if (botParts.length === 4 && m === 'GET') { const bot = bots.get(user, botId); return bot ? sendJson(res, 200, { bot }) : sendJson(res, 404, { error: 'Bot não encontrado.' }); }
      if (botParts.length === 4 && m === 'PATCH') { const body = await readJson(req, res, 3 * 1024 * 1024); if (!body) return; const result = bots.update(user, botId, body); return sendJson(res, result.status, result); }
      if (botParts.length === 4 && m === 'DELETE') return bots.remove(user, botId) ? sendJson(res, 200, { ok:true }) : sendJson(res, 404, { error:'Bot não encontrado.' });
      if (botParts.length === 6 && botParts[4] === 'credentials' && botParts[5] === 'reset' && m === 'POST') { const result=bots.resetCredentials(user,botId); return sendJson(res,result.status,result); }
      if (botParts[4] === 'rooms' && botParts[5] && botParts.length === 6 && m === 'DELETE') { const result=bots.uninstall(user,botId,botParts[5]); return sendJson(res,result.status,result); }
      if (botParts[4] === 'commands' && botParts.length === 5 && m === 'POST') { const body = await readJson(req, res, 4096); if (!body) return; const result = bots.addCommand(user, botId, body); return sendJson(res, result.status, result); }
      if (botParts[4] === 'commands' && botParts[5] && botParts.length === 6 && m === 'DELETE') return bots.removeCommand(user, botId, botParts[5]) ? sendJson(res, 200, { ok:true }) : sendJson(res, 404, { error:'Comando não encontrado.' });
      if (botParts[4] === 'install' && m === 'POST') {
        const body = await readJson(req, res, 4096); if (!body) return;
        const roomId = String(body.roomId || '');
        const room = social.ai.botRooms(user.id).find(item => item.id === roomId);
        if (!room) return sendJson(res, 403, { error:'Você precisa fazer parte da Room para adicionar um bot.' });
        if (!['owner','admin'].includes(room.role)) return sendJson(res, 403, { error:'Somente o dono ou um administrador da Room pode autorizar bots.' });
        const result = bots.install(user, botId, roomId, body.scopes); return sendJson(res, result.status, result);
      }
      if (botParts[4] === 'permissions' && m === 'POST') { const body = await readJson(req, res, 4096); if (!body) return; const result = bots.requestScopes(user, botId, body.scopes, body.roomId || ''); return sendJson(res, result.status, result); }
      if (botParts[4] === 'dms' && botParts[5] && botParts[6] === 'reply' && m === 'POST') { const body = await readJson(req, res, 8192); if (!body) return; const result = bots.replyAsOwner(user, botId, botParts[5], body.text); return sendJson(res, result.status, result); }
      if (botParts[4] === 'dms' && botParts.length === 5 && m === 'GET') { const messages = bots.dms(user, botId); return messages ? sendJson(res, 200, { messages }) : sendJson(res, 404, { error:'Bot não encontrado.' }); }
      if (botParts[4] === 'dms' && botParts.length === 5 && m === 'POST') { const body = await readJson(req, res, 8192); if (!body) return; const result = bots.addDm(user, botId, body.text); return sendJson(res, result.status, result); }
      if (botParts[4] === 'execute' && m === 'POST') {
        const body = await readJson(req, res, 8192); if (!body) return;
        const config = bots.runtimeConfig(user, botId); if (!config) return sendJson(res, 404, { error:'Bot não encontrado.' });
        if (!config.grantedScopes.includes('commands.use')) return sendJson(res, 403, { error:'Permissão commands.use não concedida.' });
        const command = String(body.command || '').split('/').pop().toLowerCase();
        const definition = config.commands.find(item => item.name === command && item.enabled);
        if (!definition) return sendJson(res, 404, { error:'Comando não encontrado ou desativado.' });
        const endpoint = await safeBotEndpoint(config.runtimeUrl);
        if (!endpoint) return sendJson(res, 503, { error:'Configure um backend HTTPS público, sem redirecionamentos para endereços privados.' });
        const event = { id:crypto.randomUUID(), type:'command.execute', botId, command:definition.name, args:body.args && typeof body.args === 'object' ? body.args : {}, roomId:String(body.roomId || '').slice(0,40), user:{ id:user.id, name:user.name }, createdAt:Date.now() };
        const raw = JSON.stringify(event); const signature = crypto.createHmac('sha256', config.signingSecret).update(raw).digest('hex');
        try {
          const response = await fetch(endpoint, { method:'POST', headers:{ 'content-type':'application/json', 'x-nib-event-id':event.id, 'x-nib-signature':signature }, body:raw, signal:AbortSignal.timeout(30000) });
          const result = await response.json().catch(() => ({}));
          if (!response.ok) return sendJson(res, 502, { error:'O backend do bot respondeu com erro HTTP ' + response.status + '.', detail:String(result.error || '').slice(0,200) });
          return sendJson(res, 200, { ok:true, result, command:definition.name });
        } catch (error) { return sendJson(res, 504, { error:'O bot não respondeu a tempo. Verifique o serviço externo.', detail:String(error.message || '').slice(0,160) }); }
      }
    }
    // Links de checkout configurados no servidor; nunca aceitar URLs do navegador.
    if (pathname === '/api/kiwify/checkout' && m === 'GET') {
      const plan = url.searchParams.get('plan');
      const keys = { personal: 'PLANO_PERSONAL', business: 'PLANO_BUSINESS', enterprise: 'PLANO_ENTERPRISE' };
      if (!Object.hasOwn(keys, plan)) return sendJson(res, 400, { error: 'Plano inválido.' });
      let checkout;
      try { checkout = new URL(String(cfg.env[keys[plan]] || '').trim()); } catch { /* não configurado */ }
      if (!checkout || checkout.protocol !== 'https:' || checkout.username || checkout.password ||
          !(checkout.hostname === 'pay.kiwify.com.br' || checkout.hostname === 'kiwify.app')) {
        return sendJson(res, 503, { error: 'Checkout ainda não configurado para este plano.' });
      }
      return sendJson(res, 200, { url: checkout.href });
    }

    // Chamadas LiveKit. Só membros da sala entram; a chave secreta nunca sai do servidor.
    const livekitEnv = () => ({ url: String(cfg.env.LIVEKIT_URL || '').trim(), key: String(cfg.env.LIVEKIT_API_KEY || '').trim(), secret: String(cfg.env.LIVEKIT_API_SECRET || '').trim() });
    if (pathname === '/api/calls/token' && m === 'POST') {
      const b = await readJson(req, res, 2048); if (!b) return;
      const roomId = String(b.roomId || '').trim();
      if (!/^[a-zA-Z0-9_-]{1,80}$/.test(roomId)) return sendJson(res, 400, { error: 'Sala inválida.' });
      if (!social.callAccess(user.id, roomId)) return sendJson(res, 403, { error: 'Você não faz parte desta sala ou canal de voz.' });
      const lk = livekitEnv();
      if (!lk.url || !lk.key || !lk.secret) return sendJson(res, 503, { error: 'Chamadas ainda não configuradas. Adicione LIVEKIT_URL, LIVEKIT_API_KEY e LIVEKIT_API_SECRET no Render.' });
      try {
        const { AccessToken } = require('livekit-server-sdk');
        const me = social.profile(user.id) || { name: user.name, avatar: '', verified: false };
        const name = cleanName(user.name || 'Usuário');
        const token = new AccessToken(lk.key, lk.secret, { identity: String(user.id), name, ttl: '6h', metadata: JSON.stringify({ name, verified: admin.isVerified(user), avatar: me.avatar || '' }) });
        token.addGrant({ roomJoin: true, room: 'nairbo-' + roomId, canPublish: true, canSubscribe: true, canPublishData: true });
        return sendJson(res, 200, { url: lk.url, token: await token.toJwt() });
      } catch (err) {
        log({ level: 'error', event: 'livekit_token_failed', message: err.message });
        return sendJson(res, 503, { error: 'Não foi possível preparar a chamada. Confira as credenciais do LiveKit.' });
      }
    }
    // Quem está em cada canal de voz (aparece embaixo do canal, como no Discord).
    if (pathname === '/api/calls/presence' && m === 'POST') {
      const b = await readJson(req, res, 4096); if (!b) return;
      const keys = [...new Set((Array.isArray(b.rooms) ? b.rooms : []).map(String))].filter((k) => social.callAccess(user.id, k)).slice(0, 20);
      const lk = livekitEnv(); const out = {};
      if (!keys.length || !lk.url || !lk.key || !lk.secret) return sendJson(res, 200, { calls: out });
      try {
        const { RoomServiceClient } = require('livekit-server-sdk');
        const svc = new RoomServiceClient(lk.url.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:'), lk.key, lk.secret);
        await Promise.all(keys.map(async (k) => {
          const now = Date.now(), hit = presenceCache.get(k);
          if (hit && now - hit.at < 3000) { out[k] = hit.list; return; }
          let list = [];
          try { list = (await svc.listParticipants('nairbo-' + k)).map((p) => { let meta = {}; try { meta = JSON.parse(p.metadata || '{}'); } catch { /* sem metadados */ } const u = social.profile(p.identity); return { id: p.identity, name: (u && u.name) || p.name || meta.name || 'Participante', avatar: (u && u.avatar) || '', verified: Boolean(u && u.verified) }; }); } catch { list = []; }
          presenceCache.set(k, { at: now, list }); out[k] = list;
        }));
      } catch (err) { log({ level: 'warn', event: 'livekit_presence_failed', message: err.message }); }
      return sendJson(res, 200, { calls: out });
    }

    // Contas antigas e do Google confirmam a idade aqui, antes de usar o app.
    if (pathname === '/api/me/age' && m === 'POST') {
      const b = await readJson(req, res, 1024); if (!b) return;
      if (user.underage) return sendJson(res, 403, { error: 'A Nairbo é para maiores de 18 anos.', code: 'underage' });
      const age = ageFrom(b.birthDate);
      if (age === null) return sendJson(res, 400, { error: 'Informe uma data de nascimento válida.' });
      if (age < 18) { user.underage = true; users.save(user); return sendJson(res, 403, { error: 'A Nairbo é para maiores de 18 anos.', code: 'underage' }); }
      user.adultAt = Date.now(); users.save(user); return sendJson(res, 200, { ok: true });
    }
    if ((pathname.startsWith('/api/ai/') || pathname.startsWith('/api/discord/')) && m !== 'GET' && !user.adultAt) return sendJson(res, 403, { error: 'Confirme a sua idade para usar a IA. Atualize o app se o pedido não aparecer.', code: 'age_required' });
    if (pathname === '/api/stats' && m === 'GET') return admin.isAdmin(user) ? sendJson(res, 200, stats.summary(users.all())) : sendJson(res, 403, { error: 'Acesso restrito.' });
    if (pathname === '/api/me' && m === 'GET') return sendJson(res, 200, { user: { ...publicUser(user), ...admin.planInfo(user), verified: admin.isVerified(user), premium: admin.isPremium(user), admin: admin.isAdmin(user), superAdmin: admin.isSuper(user) }, mail: mailer.enabled, google: googleOn, admin: admin.isAdmin(user), superAdmin: admin.isSuper(user) });

    if (pathname === '/api/push/token' && m === 'POST') {
      const b = await readJson(req, res, 8192); if (!b) return;
      const token = typeof b.token === 'string' ? b.token.trim() : '';
      if (token.length < 100 || token.length > 4096) return sendJson(res, 400, { error: 'Token de notificação inválido.' });
      user.fcmTokens = (Array.isArray(user.fcmTokens) ? user.fcmTokens : []).filter((item) => (typeof item === 'string' ? item : item && item.token) !== token);
      user.fcmTokens.push({ token, platform: 'android', updatedAt: Date.now() });
      user.fcmTokens = user.fcmTokens.slice(-5);
      users.save(user);
      return sendJson(res, 200, { ok: true });
    }
    if (pathname === '/api/push/status' && m === 'GET') {
      const st = sendCallPush.status ? sendCallPush.status() : { configured: false, reason: 'Notificações indisponíveis.' };
      return sendJson(res, 200, { ...st, devices: (Array.isArray(user.fcmTokens) ? user.fcmTokens : []).length });
    }
    if (pathname === '/api/push/test' && m === 'POST') {
      const st = sendCallPush.status ? sendCallPush.status() : { configured: false };
      if (!st.configured) return sendJson(res, 409, { error: st.reason || 'Servidor sem Firebase configurado.' });
      if (!(Array.isArray(user.fcmTokens) ? user.fcmTokens : []).length) return sendJson(res, 409, { error: 'Este aparelho ainda não registrou notificações. Abra o app instalado (APK), entre na conta e aceite a permissão.' });
      await sendCallPush(user, { key: '0'.repeat(16), title: 'Teste de notificação', from: { id: user.id, name: 'Nairbo' } });
      return sendJson(res, 200, { ok: true });
    }
    if (pathname === '/api/push/token' && m === 'DELETE') {
      const b = await readJson(req, res, 8192); if (!b) return;
      const token = typeof b.token === 'string' ? b.token.trim() : '';
      user.fcmTokens = (Array.isArray(user.fcmTokens) ? user.fcmTokens : []).filter((item) => (typeof item === 'string' ? item : item && item.token) !== token);
      users.save(user);
      return sendJson(res, 200, { ok: true });
    }

    if (pathname === '/api/payment-proofs' && m === 'POST') {
      const body = await readJson(req, res, 3_200_000); if (!body) return;
      const result = admin.submitPaymentProof(user, body);
      return result.status === 201 ? sendJson(res, 201, { ok: true, id: result.id }) : sendJson(res, result.status, { error: result.error });
    }
    if (pathname.startsWith('/api/admin/payment-proofs/') && m === 'GET') {
      const id = pathname.slice('/api/admin/payment-proofs/'.length);
      if (!/^[a-f0-9]{16}$/.test(id)) return sendJson(res, 404, { error: 'Comprovante não encontrado.' });
      const result = admin.paymentProof(user, id);
      return result.status === 200 ? sendJson(res, 200, result) : sendJson(res, result.status, { error: result.error });
    }

    if (pathname === '/api/keys' && m === 'GET') return sendJson(res, 200, { keys: apiKeys.list(user) });
    if (pathname === '/api/keys' && m === 'POST') {
      const body = await readJson(req, res, 2048); if (!body) return;
      const created = apiKeys.create(user, body.name);
      if (!created.ok) return sendJson(res, created.status, { error: created.error });
      return sendJson(res, 201, { key: created.key, item: created.item });
    }
    if (pathname.startsWith('/api/keys/') && m === 'DELETE') {
      const keyId = pathname.slice('/api/keys/'.length);
      if (!/^[a-f0-9]{16}$/.test(keyId)) return sendJson(res, 404, { error: 'API Key não encontrada.' });
      return apiKeys.revoke(user, keyId) ? sendJson(res, 200, { ok: true }) : sendJson(res, 404, { error: 'API Key não encontrada.' });
    }

    if (pathname === '/api/admin' && m === 'GET') {
      const data = admin.snapshot(user);
      if (!data.allowed) return sendJson(res, 403, { error: 'Acesso restrito ao Setup Admin.' });
      return sendJson(res, 200, data);
    }
    if (pathname === '/api/admin/action' && m === 'POST') {
      const b = await readJson(req, res, 16 * 1024); if (!b) return;
      const result = admin.act(user, b);
      if (result.status !== 200) return sendJson(res, result.status, { error: result.error });
      return sendJson(res, 200, { ok: true, admin: admin.snapshot(user) });
    }

    if (pathname === '/api/files' && m === 'POST') {
      const b = await readJson(req, res, 9 * 1024 * 1024); if (!b) return;
      const r = files.add(user.id, b.name, Buffer.from(String(b.data || ''), 'base64'));
      return r.ok ? sendJson(res, 201, { file: r.file }) : sendJson(res, 400, { error: r.error });
    }
    if (pathname.startsWith('/api/files/') && (m === 'GET' || m === 'HEAD')) return files.serve(user.id, pathname.slice(11), res, url.searchParams.has('baixar'), url.searchParams.has('preview'));
    if (pathname.startsWith('/api/files/') && m === 'DELETE') { files.remove(user.id, pathname.slice(11)); return sendJson(res, 200, { ok: true }); }
    if (pathname === '/api/ai/image' && m === 'POST') {
      if (!L.image.take(user.id).ok) return sendJson(res, 429, { error: 'Você já gerou imagens recentemente. Aguarde alguns minutos.' });
      const b = await readJson(req, res, 12 * 1024); if (!b) return;
      const prompt = typeof b.prompt === 'string' ? b.prompt.trim().slice(0, 2500) : '';
      if (!prompt) return sendJson(res, 400, { error: 'Descreva a imagem que deseja criar.' });
      const ratio = ['1:1','16:9','9:16','3:2','2:3','4:3','3:4'].includes(b.aspectRatio) ? b.aspectRatio : '1:1';
      const dimensions = { '1:1':[1024,1024], '16:9':[1024,576], '9:16':[576,1024], '3:2':[1024,682], '2:3':[682,1024], '4:3':[1024,768], '3:4':[768,1024] };
      const geminiKeys = [cfg.env.GEMINI_API_KEY, ...Array.from({ length: 6 }, (_, i) => cfg.env[`GEMINI_API_KEY_${i + 2}`])]
        .filter((key) => typeof key === 'string' && key.trim()).map((key) => key.trim());
      const geminiModel = String(cfg.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image').trim();
      const geminiBase = String(cfg.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
      const accountId = String(cfg.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
      const token = String(cfg.env.CLOUDFLARE_API_TOKEN || '').trim();
      let geminiProblem = '';
      // 1) Gemini é o provedor principal. Alterna entre todas as chaves configuradas
      // antes de recorrer ao Cloudflare, que funciona como contingência.
      for (let i = 0; i < geminiKeys.length; i++) {
        try {
          const response = await fetch(`${geminiBase}/models/${encodeURIComponent(geminiModel)}:generateContent`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKeys[i] },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: `Gere uma imagem original. ${prompt}` }] }],
              generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: ratio } },
            }),
            signal: AbortSignal.timeout(120000),
          });
          if (!response.ok) {
            const detail = (await response.text().catch(() => '')).slice(0, 1200);
            geminiProblem = `Gemini HTTP ${response.status}: ${detail}`;
            // Cota, indisponibilidade e credenciais: tenta as outras chaves antes do fallback.
            if ([400, 401, 403, 404, 408, 429, 500, 502, 503, 504].includes(response.status)) continue;
            break;
          }
          const data = await response.json();
          const candidate = data.candidates?.[0];
          const blocked = data.promptFeedback?.blockReason || candidate?.finishReason;
          if (blocked && /SAFETY|BLOCKLIST|PROHIBITED|IMAGE_SAFETY/i.test(String(blocked))) {
            return sendJson(res, 400, { error: 'O Gemini bloqueou este pedido pelas regras de segurança. Ajuste a descrição e tente novamente.' });
          }
          const part = (candidate?.content?.parts || []).find((item) => item.inlineData?.data || item.inline_data?.data);
          const inline = part?.inlineData || part?.inline_data;
          if (inline?.data) {
            return sendJson(res, 200, {
              image: inline.data,
              mimeType: inline.mimeType || inline.mime_type || 'image/png',
              model: geminiModel,
              provider: 'Gemini',
              description: 'Imagem criada com Gemini.',
            });
          }
          geminiProblem = 'O Gemini respondeu, mas não retornou os dados da imagem.';
          break;
        } catch (error) {
          geminiProblem = error.message || 'Falha de conexão com o Gemini.';
        }
      }

      // 2) Se o Gemini não tiver cota, estiver indisponível ou não retornar imagem,
      // gera a mesma solicitação no FLUX do Cloudflare Workers AI.
      if (!accountId || !token) {
        return sendJson(res, 503, { error: geminiKeys.length
          ? 'O Gemini não conseguiu gerar a imagem e o Cloudflare não está configurado como fallback. Confira CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN no Render.'
          : 'Configure GEMINI_API_KEY e também CLOUDFLARE_ACCOUNT_ID/CLOUDFLARE_API_TOKEN no Render para habilitar a geração com fallback.' });
      }
      try {
        const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/black-forest-labs/flux-1-schnell`, {
          method: 'POST',
          headers: { 'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: `${prompt}${ratio !== '1:1' ? `, composition in ${ratio} aspect ratio` : ''}`, steps: 6 }),
          signal: AbortSignal.timeout(120000),
        });
        if (!response.ok) {
          const detail = (await response.text().catch(() => '')).slice(0, 900);
          const message = response.status === 401 || response.status === 403 ? 'Token ou permissões do Cloudflare Workers AI inválidos.' : response.status === 429 ? 'O limite do Cloudflare Workers AI também foi atingido.' : 'Cloudflare Workers AI respondeu HTTP ' + response.status + (detail ? ': ' + detail : '.');
          return sendJson(res, response.status === 429 ? 429 : 502, { error: message, geminiFallback: geminiProblem });
        }
        const data = await response.json();
        if (!data.success || typeof data.result?.image !== 'string') return sendJson(res, 502, { error: 'O Cloudflare não retornou uma imagem válida.', geminiFallback: geminiProblem });
        return sendJson(res, 200, {
          image: data.result.image,
          mimeType: 'image/png',
          model: '@cf/black-forest-labs/flux-1-schnell',
          provider: 'Cloudflare',
          description: 'Gemini indisponível; imagem criada automaticamente com Cloudflare.',
        });
      } catch (error) {
        return sendJson(res, 502, { error: error.message || 'Não consegui conectar ao Cloudflare Workers AI.', geminiFallback: geminiProblem });
      }
    }

    if (pathname === '/api/voice/warm' && m === 'POST') return sendJson(res, 200, { ok: true, state: cfg.env.MURF_API_KEY ? 'ready' : 'off', provider: 'murf' });

    if (pathname === '/api/voice/transcribe' && m === 'POST') {
      if (!L.voice.take(user.id).ok) return sendJson(res, 429, { error: 'Aguarde um pouco antes de enviar outra fala.' });
      const b = await readJson(req, res, 8 * 1024 * 1024); if (!b) return;
      const encoded = typeof b.audioBase64 === 'string' ? b.audioBase64.replace(/^data:[^,]*,/, '') : '';
      if (!encoded || encoded.length > 7_500_000) return sendJson(res, 400, { error: 'Áudio vazio ou muito grande. Tente falar novamente.' });
      const audio = Buffer.from(encoded, 'base64');
      const elevenKey = String(cfg.env.ELEVENLABS_API_KEY || '').trim();
      const geminiKeys = [cfg.env.GEMINI_API_KEY, ...Array.from({ length: 6 }, (_, i) => cfg.env[`GEMINI_API_KEY_${i + 2}`])].filter((k) => typeof k === 'string' && k.trim()).map((k) => k.trim());
      let elevenProblem = null;
      // 1) Groq Whisper (grátis, sem cartão). 2) ElevenLabs Scribe, se houver chave e crédito. 3) Gemini.
      const groqKey = String(cfg.env.GROQ_API_KEY || '').trim();
      if (groqKey) {
        try { return sendJson(res, 200, { text: await groqTranscribe({ key: groqKey, wav: audio, model: String(cfg.env.GROQ_STT_MODEL || '').trim() || undefined }), provider: 'groq' }); }
        catch (err) { log({ level: 'warn', event: 'groq_transcription_failed', status: err.status || 0, message: String(err && err.message) }); }
      }
      if (elevenKey && Date.now() >= elevenPausedUntil) {
        try {
          const form = new FormData();
          form.append('file', new Blob([audio], { type: 'audio/wav' }), 'speech.wav');
          form.append('model_id', 'scribe_v3');
          form.append('language_code', 'por');
          const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': elevenKey }, body: form, signal: AbortSignal.timeout(30000) });
          if (r.ok) { const result = await r.json().catch(() => ({})); return sendJson(res, 200, { text: String(result.text || '').trim(), provider: 'elevenlabs' }); }
          const detail = await r.text().catch(() => '');
          elevenProblem = explainElevenLabs(r.status, detail);
          if (['unusual_activity', 'auth', 'quota', 'payment', 'paid_voice'].includes(elevenProblem.code)) elevenPausedUntil = Date.now() + 10 * 60_000;
          log({ level: 'warn', event: 'elevenlabs_transcription_error', status: r.status, code: elevenProblem.code, detail: detail.slice(0, 300) });
        } catch (err) {
          elevenProblem = { code: 'network', message: 'Não consegui conectar à ElevenLabs.' };
          log({ level: 'warn', event: 'elevenlabs_transcription_failed', message: String(err && err.message) });
        }
      }
      if (geminiKeys.length) {
        try {
          const text = await geminiTranscribe({ keys: geminiKeys, wav: audio, models: [...new Set([String(cfg.env.NAIRBO_STT_MODEL || '').trim(), 'gemini-3.8-flash', 'gemini-3.5-flash-lite'].filter(Boolean))] });
          return sendJson(res, 200, { text, provider: 'gemini' });
        } catch (err) { log({ level: 'warn', event: 'gemini_transcription_failed', message: String(err && err.message) }); }
      }
      if (!groqKey && !elevenKey && !geminiKeys.length) return sendJson(res, 503, { error: 'Configure GROQ_API_KEY (grátis, sem cartão) no Render para reconhecer sua fala.' });
      return sendJson(res, 502, { error: (!groqKey ? 'Falta a chave GROQ_API_KEY (grátis) no Render para reconhecer a fala. ' : '') + 'Não consegui reconhecer sua fala agora. Tente de novo.' });
    }

    if (pathname === '/api/voice/voices' && m === 'GET') {
      try { return sendJson(res, 200, { voices: await murfVoices({ key: String(cfg.env.MURF_API_KEY || '').trim() }), default: String(cfg.env.MURF_VOICE_ID || 'pt-BR-benicio') }); }
      catch (err) { return sendJson(res, 502, { error: 'Não consegui listar as vozes agora.', voices: [] }); }
    }
    if (pathname === '/api/voice/speech' && m === 'POST') {
      if (!L.speech.take(user.id).ok) return sendJson(res, 429, { error: 'Aguarde um pouco antes de gerar outro áudio.' });
      const b = await readJson(req, res, 32 * 1024); if (!b) return;
      const text = cleanSpeechText(b.text, 3000);
      if (!text) return sendJson(res, 400, { error: 'Digite um texto para transformar em voz.' });
      try {
        const chosen = typeof b.voice === 'string' && /^[\w.\- ]{2,60}$/.test(b.voice) ? b.voice : '';
        const audio = await murfSynthesize({
          key: String(cfg.env.MURF_API_KEY || '').trim(), text,
          voiceId: chosen || (() => { const id = String(cfg.env.MURF_VOICE_ID || 'pt-BR-benicio').trim(); return id.toLowerCase() === 'benicio' ? 'pt-BR-benicio' : id; })(),
          locale: String(cfg.env.MURF_LOCALE || 'pt-BR').trim(),
        });
        res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': audio.length, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Voice-Provider': 'murf-falcon-2.1' });
        return res.end(audio);
      } catch (err) {
        log({ level: 'warn', event: 'murf_voice_failed', status: err.status || 0, message: String(err && err.message), detail: String(err && err.detail || '').slice(0, 300) });
        const status = err.status === 401 || err.status === 403 ? 502 : err.status === 429 ? 429 : 503;
        const message = err.status === 401 || err.status === 403 ? 'A chave Murf foi recusada. Confira MURF_API_KEY no Render.'
          : err.status === 429 ? 'O limite da Murf foi atingido. Aguarde e tente novamente.'
          : err.message || 'A voz não está disponível no momento.';
        return sendJson(res, status, { error: message });
      }
    }

    if (pathname.startsWith('/api/ai/')) return ai.handle(req, res, pathname, m, user);
    if (pathname.startsWith('/api/discord/')) return discord.handle(req, res, pathname, m, user);

    if (social.matches(pathname)) return social.handle(req, res, pathname, m, user, url);

    if (pathname === '/api/finance/import' && m === 'POST') {
      const b = await readJson(req, res, 1024 * 1024); if (!b) return;
      const r = financeApi.importRows(user.id, b.walletId, b.rows);
      return sendJson(res, r.status, r.ok ? { ok: true, imported: r.imported, duplicates: r.duplicates, invalid: r.invalid, wallet: r.wallet } : { error: r.error });
    }
    if (pathname === '/api/data' && m === 'GET') return sendJson(res, 200, store.read(user.id));
    if (pathname === '/api/data' && m === 'PUT') {
      const b = await readJson(req, res, 4 * 1024 * 1024); if (!b) return;
      const r = sanitize(b.data); if (!r.ok) return sendJson(res, 400, { error: `Dados inválidos (${r.error}).` });
      const w = store.write(user.id, r.data, Number.isInteger(b.baseRev) ? b.baseRev : -1);
      return sendJson(res, w.conflict ? 409 : 200, { data: w.data, rev: w.rev, conflict: w.conflict });
    }

    if (pathname === '/api/profile' && m === 'POST') {
      const b = await readJson(req, res, 2048); if (!b) return;
      const name = cleanName(b.name);
      if (!validName(name)) return sendJson(res, 400, { error: 'Use de 2 a 40 caracteres no nome.' });
      if (user.password && loginKey(name) !== user.login && users.loginTaken(name)) return sendJson(res, 409, { error: 'Esse nome já está em uso.' });
      user.name = name; if (user.password) user.login = loginKey(name);
      users.save(user); return sendJson(res, 200, { user: publicUser(user) });
    }

    if (pathname === '/api/email/start' && m === 'POST') {
      const b = await readJson(req, res, 2048); if (!b) return;
      if (!L.email.take(user.id).ok) return sendJson(res, 429, { error: 'Muitas tentativas. Aguarde um pouco.' });
      const email = cleanEmail(b.email);
      if (!EMAIL_RE.test(email) || email.length > 120) return sendJson(res, 400, { error: 'Digite um e-mail válido.' });
      if (users.emailTaken(email, user.id)) return sendJson(res, 409, { error: 'Esse e-mail já está em uso em outra conta.' });
      if (!mailer.enabled) { user.email = email; user.emailVerified = false; delete user.pending; users.save(user); return sendJson(res, 200, { ok: true, sent: false }); }
      const code = newCode();
      user.pending = { email, codeHash: hashCode(code, secret), exp: Date.now() + 10 * 60_000, tries: 0 }; users.save(user);
      const sent = await mailer.send({ to: email, subject: 'Confirme seu e-mail na Nairbo', text: `Seu código de confirmação é ${code}. Ele vale por 10 minutos.` }).catch(() => false);
      if (!sent) return sendJson(res, 502, { error: 'Não consegui enviar o e-mail agora. Tente de novo em instantes.' });
      return sendJson(res, 200, { ok: true, sent: true });
    }
    if (pathname === '/api/email/verify' && m === 'POST') {
      const b = await readJson(req, res, 2048); if (!b) return;
      const p = user.pending; const bad = () => sendJson(res, 400, { error: 'Código inválido ou expirado.' });
      if (!p || p.exp < Date.now() || p.tries >= 5) return bad();
      p.tries++;
      if (hashCode(String(b.code || '').trim(), secret) !== p.codeHash) { users.save(user); return bad(); }
      user.email = p.email; user.emailVerified = true; delete user.pending; users.save(user);
      return sendJson(res, 200, { user: publicUser(user) });
    }
    if (pathname === '/api/email/remove' && m === 'POST') {
      if (!user.password && user.googleSub) return sendJson(res, 400, { error: 'Sua conta usa o Google, o e-mail não pode ser removido.' });
      user.email = ''; user.emailVerified = false; delete user.pending; users.save(user); return sendJson(res, 200, { user: publicUser(user) });
    }

    // Resumo do mês por e-mail: só para conta com e-mail confirmado e envio ativo
    if (pathname === '/api/email/summary' && m === 'POST') {
      const b = await readJson(req, res, 2048); if (!b) return;
      if (!mailer.enabled) return sendJson(res, 503, { error: 'O envio de e-mails não está ativo neste site.' });
      if (!user.email || !user.emailVerified) return sendJson(res, 400, { error: 'Confirme seu e-mail em Configurações para receber o resumo.' });
      if (!L.email.take(user.id).ok) return sendJson(res, 429, { error: 'Muitas tentativas. Aguarde um pouco.' });
      const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(b.month)) ? b.month : new Date().toISOString().slice(0, 7);
      const { data } = store.read(user.id); let inc = 0, out = 0; const cats = {};
      for (const t of data.transactions) { if (!t.date.startsWith(month)) continue; if (t.type === 'in') inc += t.cents; else if (t.type === 'out') { out += t.cents; cats[t.cat] = (cats[t.cat] || 0) + t.cents; } }
      const brl = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
      const top = Object.entries(cats).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([c, v]) => `- ${c}: ${brl(v)}`).join('\n') || '- sem despesas';
      const text = `Resumo de ${month.split('-').reverse().join('/')} na Nairbo\n\nReceitas: ${brl(inc)}\nDespesas: ${brl(out)}\nResultado: ${brl(inc - out)}\n\nMaiores categorias de despesa:\n${top}`;
      const sent = await mailer.send({ to: user.email, subject: `Seu resumo de ${month.split('-').reverse().join('/')}`, text }).catch(() => false);
      return sent ? sendJson(res, 200, { ok: true }) : sendJson(res, 502, { error: 'Não consegui enviar o e-mail agora.' });
    }

    if (pathname === '/api/password/change' && m === 'POST') {
      const b = await readJson(req, res, 2048); if (!b) return;
      if (!user.password) return sendJson(res, 400, { error: 'Sua conta entra pelo Google e não tem senha.' });
      if (!L.login.take(`pw|${user.id}`).ok) return sendJson(res, 429, { error: 'Muitas tentativas. Aguarde alguns minutos.' });
      if (!(await verifyPassword(String(b.current || ''), user.password))) return sendJson(res, 403, { error: 'A senha atual está incorreta.' });
      const pw = passwordProblem(b.next); if (pw) return sendJson(res, 400, { error: pw });
      user.password = await hashPassword(b.next); user.sessionVersion = (user.sessionVersion || 0) + 1; users.save(user);
      setSession(req, res, user); return sendJson(res, 200, { ok: true });
    }
    if (pathname === '/api/sessions/revoke' && m === 'POST') { user.sessionVersion = (user.sessionVersion || 0) + 1; users.save(user); setSession(req, res, user); return sendJson(res, 200, { ok: true }); }

    if (pathname === '/api/vitrine/status' && m === 'GET') return sendJson(res, 200, vitrine.status(user.id));
    if (pathname === '/api/vitrine/slug' && m === 'GET') return sendJson(res, 200, vitrine.slugFree(user.id, String(url.searchParams.get('s') || '')));
    if (pathname === '/api/vitrine/publish' && m === 'POST') { const r = vitrine.publish(user.id); return sendJson(res, r.ok ? 200 : 400, r); }
    if (pathname === '/api/vitrine/unpublish' && m === 'POST') return sendJson(res, 200, vitrine.unpublish(user.id));
    if (pathname === '/api/vitrine/inbox' && m === 'GET') return sendJson(res, 200, { leads: vitrine.inbox(user.id) });
    if (pathname === '/api/vitrine/ack' && m === 'POST') { const b = await readJson(req, res, 16 * 1024); if (!b) return; return sendJson(res, 200, vitrine.ack(user.id, (Array.isArray(b.ids) ? b.ids : []).map(String).slice(0, 300))); }
    if (pathname === '/api/account/delete' && m === 'POST') {
      const b = await readJson(req, res, 2048); if (!b) return;
      if (b.confirm !== 'EXCLUIR') return sendJson(res, 400, { error: 'Digite EXCLUIR para confirmar.' });
      if (user.password && !(await verifyPassword(String(b.password || ''), user.password))) return sendJson(res, 403, { error: 'A senha está incorreta.' });
      social.removeUser(user.id); vitrine.removeUser(user.id); store.remove(user.id); files.removeAll(user.id); ai.removeAll(user.id); users.remove(user.id); clearSession(req, res);
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 404, { error: 'Não encontrado.' });
  }

  server.users = users; server.mailer = mailer;
  return server;
}

module.exports = { createServer, loadConfig };
