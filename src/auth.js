'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { safeEqual, ensureDir } = require('./util');

const SESSION_DAYS = 365;
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

function scryptAsync(password, salt, params) {
  return new Promise((resolve, reject) => crypto.scrypt(password, salt, params.keylen, { N: params.N, r: params.r, p: params.p, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? reject(e) : resolve(k))));
}
async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = await scryptAsync(password.normalize('NFKC'), salt, SCRYPT);
  return { salt: salt.toString('base64'), hash: key.toString('base64'), N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, keylen: SCRYPT.keylen };
}
async function verifyPassword(password, stored) {
  if (!stored || !stored.salt) return false;
  try {
    const key = await scryptAsync(String(password).normalize('NFKC'), Buffer.from(stored.salt, 'base64'), stored);
    return safeEqual(key.toString('base64'), stored.hash);
  } catch { return false; }
}
// Regra de senha: 8 a 128 caracteres, ao menos uma letra e um número.
function passwordProblem(p) {
  if (typeof p !== 'string' || p.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (p.length > 128) return 'A senha pode ter no máximo 128 caracteres.';
  if (!/\p{L}/u.test(p) || !/\d/.test(p)) return 'Use letras e números na senha.';
  return '';
}

function loadSecret(dataDir, env) {
  if (env.SESSION_SECRET && env.SESSION_SECRET.length >= 16) return env.SESSION_SECRET;
  ensureDir(dataDir);
  const f = path.join(dataDir, '.session-secret');
  try { const s = fs.readFileSync(f, 'utf8').trim(); if (s.length >= 32) return s; } catch { /* cria */ }
  const s = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(f, s, { mode: 0o600 });
  return s;
}

function createSessions(secret) {
  const sign = (b64) => crypto.createHmac('sha256', secret).update(b64).digest('base64url');
  return {
    sign(uid, sv = 0, now = Date.now()) {
      const b64 = Buffer.from(JSON.stringify({ u: uid, sv, exp: now + SESSION_DAYS * 86_400_000 })).toString('base64url');
      return `v1.${b64}.${sign(b64)}`;
    },
    verify(token, now = Date.now()) {
      const parts = String(token || '').split('.');
      if (parts.length !== 3 || parts[0] !== 'v1' || !safeEqual(sign(parts[1]), parts[2])) return null;
      try { const p = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')); return p.exp > now && typeof p.u === 'string' ? p : null; } catch { return null; }
    },
    // Renova quando restam menos de 23 dos 30 dias: quem usa o site continua conectado.
    needsRefresh(p, now = Date.now()) { return p.exp - now < (SESSION_DAYS - 7) * 86_400_000; },
    days: SESSION_DAYS,
    // Estado do fluxo do Google (anti CSRF): assinado e com validade curta.
    signState(nonce, now = Date.now()) { const b64 = Buffer.from(JSON.stringify({ n: nonce, exp: now + 10 * 60_000 })).toString('base64url'); return `${b64}.${sign(b64)}`; },
    checkState(state, nonce, now = Date.now()) {
      const [b64, sig] = String(state || '').split('.');
      if (!b64 || !sig || !safeEqual(sign(b64), sig)) return false;
      try { const p = JSON.parse(Buffer.from(b64, 'base64url').toString('utf8')); return p.exp > now && safeEqual(p.n, nonce); } catch { return false; }
    },
  };
}

// Códigos de verificação de e-mail e recuperação de senha: 6 dígitos, guardados só como hash.
const newCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
const hashCode = (code, secret) => crypto.createHmac('sha256', secret).update(String(code)).digest('hex');

// Idade em anos completos a partir de "AAAA-MM-DD"; null se a data não for válida. A data não é guardada.
function ageFrom(text, now = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || '')); if (!m) return null;
  const y = +m[1], mo = +m[2] - 1, d = +m[3], date = new Date(Date.UTC(y, mo, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo || date.getUTCDate() !== d || y < 1900 || date > now) return null;
  const before = now.getUTCMonth() < mo || (now.getUTCMonth() === mo && now.getUTCDate() < d);
  return now.getUTCFullYear() - y - (before ? 1 : 0);
}

module.exports = { ageFrom, hashPassword, verifyPassword, passwordProblem, loadSecret, createSessions, newCode, hashCode, SESSION_DAYS };
