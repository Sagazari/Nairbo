'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webp': 'image/webp', '.gif': 'image/gif', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};

function sendJson(res, status, body, headers = {}) {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(data);
}

// Lê o corpo JSON com limite de tamanho. Devolve null (e já responde) se for inválido ou grande demais.
function readJson(req, res, limit = 64 * 1024) {
  return new Promise((resolve) => {
    let size = 0; const chunks = []; let done = false;
    const fail = (status, error) => { if (done) return; done = true; sendJson(res, status, { error }); req.destroy(); resolve(null); };
    req.on('data', (c) => { size += c.length; if (size > limit) return fail(413, 'Conteúdo grande demais.'); chunks.push(c); });
    req.on('end', () => {
      if (done) return; done = true;
      try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error(); resolve(v); }
      catch { sendJson(res, 400, { error: 'Pedido inválido.' }); resolve(null); }
    });
    req.on('error', () => resolve(null));
  });
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    const k = part.slice(0, i).trim(); if (!k) continue;
    try { out[k] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* ignora */ }
  }
  return out;
}
function serializeCookie(name, value, { maxAge, secure, httpOnly = true, sameSite = 'Lax', path: p = '/' } = {}) {
  let c = `${name}=${encodeURIComponent(value)}; Path=${p}; SameSite=${sameSite}`;
  if (httpOnly) c += '; HttpOnly';
  if (secure) c += '; Secure';
  if (maxAge !== undefined) c += `; Max-Age=${maxAge}`;
  return c;
}
function appendCookie(res, cookie) {
  const prev = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', prev ? [].concat(prev, cookie) : cookie);
}

const newId = (bytes = 8) => crypto.randomBytes(bytes).toString('hex');
const safeEqual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

function writeJsonAtomic(file, value) {
  const tmp = `${file}.${process.pid}.${newId(4)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value), { mode: 0o600 });
  fs.renameSync(tmp, file);
}
function readJsonFile(file, fallback = null) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
const ensureDir = (dir) => fs.mkdirSync(dir, { recursive: true, mode: 0o700 });

// Limitador simples em memória: no máximo `max` tentativas por `windowMs` para cada chave.
function createLimiter({ max, windowMs }) {
  const hits = new Map();
  return {
    take(key) {
      const now = Date.now(); const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
      if (arr.length >= max) { hits.set(key, arr); return { ok: false, retryAfter: Math.ceil((windowMs - (now - arr[0])) / 1000) }; }
      arr.push(now); hits.set(key, arr);
      if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
      return { ok: true };
    },
    reset(key) { hits.delete(key); },
  };
}

module.exports = { MIME, sendJson, readJson, parseCookies, serializeCookie, appendCookie, newId, safeEqual, writeJsonAtomic, readJsonFile, ensureDir, createLimiter, path };
