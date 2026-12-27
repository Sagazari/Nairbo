'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { newId, writeJsonAtomic, readJsonFile, ensureDir } = require('./util');

// Chave de login pelo nome: minúsculas, sem acentos, espaços simples. "Ana  Lúcia" e "ana lucia" são a mesma pessoa.
const loginKey = (name) => String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} ._'’-]{0,38}[\p{L}\p{N}.]$/u;
const cleanName = (n) => String(n || '').normalize('NFC').replace(/\s+/g, ' ').trim();
const validName = (n) => typeof n === 'string' && n.length >= 2 && n.length <= 40 && NAME_RE.test(n);
const EMAIL_RE = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,255}\.[^\s@<>"']{2,}$/;
const cleanEmail = (e) => String(e || '').trim().toLowerCase();

function createUsers(dataDir) {
  const dir = path.join(dataDir, 'users');
  ensureDir(dir);
  const byId = new Map(), byLogin = new Map(), byGoogle = new Map(), byEmail = new Map();
  const file = (id) => { if (!/^[a-f0-9]{16}$/.test(id)) throw new Error('id inválido'); return path.join(dir, `${id}.json`); };
  const keys = new Map(); // chaves usadas no índice de cada conta (o objeto pode ser alterado antes de salvar)
  function index(u) {
    byId.set(u.id, u);
    keys.set(u.id, { login: u.login, googleSub: u.googleSub, email: u.email });
    if (u.login) byLogin.set(u.login, u.id);
    if (u.googleSub) byGoogle.set(u.googleSub, u.id);
    if (u.email) byEmail.set(u.email, u.id);
  }
  function unindex(id) {
    const k = keys.get(id) || {};
    byId.delete(id); keys.delete(id);
    if (k.login && byLogin.get(k.login) === id) byLogin.delete(k.login);
    if (k.googleSub && byGoogle.get(k.googleSub) === id) byGoogle.delete(k.googleSub);
    if (k.email && byEmail.get(k.email) === id) byEmail.delete(k.email);
  }
  for (const f of fs.readdirSync(dir)) { if (!/^[a-f0-9]{16}\.json$/.test(f)) continue; const u = readJsonFile(path.join(dir, f)); if (u && u.id) index(u); }
  return {
    get: (id) => byId.get(id) || null,
    byLogin: (name) => byId.get(byLogin.get(loginKey(name))) || null,
    byGoogle: (sub) => byId.get(byGoogle.get(sub)) || null,
    byEmail: (email) => byId.get(byEmail.get(cleanEmail(email))) || null,
    loginTaken: (name) => byLogin.has(loginKey(name)),
    emailTaken: (email, exceptId) => { const id = byEmail.get(cleanEmail(email)); return Boolean(id) && id !== exceptId; },
    create(fields) {
      const u = { id: newId(8), createdAt: Date.now(), sessionVersion: 0, emailVerified: false, ...fields };
      index(u); writeJsonAtomic(file(u.id), u); return u;
    },
    save(u) { unindex(u.id); index(u); writeJsonAtomic(file(u.id), u); return u; },
    remove(id) { if (!byId.has(id)) return; unindex(id); try { fs.unlinkSync(file(id)); } catch { /* já removido */ } },
    count: () => byId.size,
    all: () => [...byId.values()],
  };
}

// Dados que o navegador pode ver sobre a própria conta (nunca hashes nem códigos).
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email || '', emailVerified: Boolean(u.emailVerified), hasPassword: Boolean(u.password), google: Boolean(u.googleSub), adult: Boolean(u.adultAt), underage: Boolean(u.underage), createdAt: u.createdAt, avatar: !u.avatar ? '' : typeof u.avatar === 'string' ? u.avatar : `/api/avatar/${u.id}?v=${u.avatar.v}`, discoverable: !u.hidden, pronouns: u.pronouns || '', bio: u.bio || '', color1: u.color1 || '', color2: u.color2 || '', banner: u.banner ? `/api/banner/${u.id}?v=${u.banner.v}` : '' });

module.exports = { createUsers, loginKey, cleanName, validName, cleanEmail, EMAIL_RE, publicUser };
