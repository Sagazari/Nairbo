'use strict';
// Persistência durável da pasta DATA_DIR no Supabase. O servidor continua usando seus stores atuais;
// esta camada restaura os arquivos no boot e sincroniza alterações antes de concluir cada resposta.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function createCloud(cfg, log = () => {}) {
  const base = String(cfg.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = String(cfg.env.SUPABASE_SECRET_KEY || cfg.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  // As chaves sb_secret_ são opacas, não JWTs: devem ir somente no cabeçalho apikey.
  const legacyJwtKey = !key.startsWith('sb_secret_');
  const root = path.resolve(cfg.dataDir);
  const enabled = Boolean(base && key);
  const known = new Map();
  let chain = Promise.resolve();

  const digest = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
  const safePath = (p) => {
    if (typeof p !== 'string' || !p || p.includes('\\') || p.startsWith('/') || p.split('/').some(x => !x || x === '.' || x === '..')) return false;
    if (p === '.session-secret' || p.endsWith('.tmp')) return false;
    return true;
  };
  const endpoint = (suffix = '') => `${base}/rest/v1/nairbo_documents${suffix}`;
  async function request(url, options = {}) {
    const r = await fetch(url, {
      ...options,
      headers: {
        apikey: key,
        ...(legacyJwtKey ? { Authorization: `Bearer ${key}` } : {}),
        'Content-Type': 'application/json',
        ...options.headers,
      },
      signal: options.signal || AbortSignal.timeout(30000),
    });
    if (!r.ok) throw new Error(`Supabase respondeu ${r.status}: ${(await r.text()).slice(0, 500)}`);
    return r;
  }
  function encodeFile(file, buf) {
    if (file.endsWith('.json')) {
      try { return { encoding: 'json', data: JSON.parse(buf.toString('utf8')) }; } catch { /* preserva como bytes */ }
    }
    return { encoding: 'base64', data: buf.toString('base64') };
  }
  function decodeFile(content) {
    if (content?.encoding === 'json') return Buffer.from(JSON.stringify(content.data));
    if (content?.encoding === 'base64' && typeof content.data === 'string') return Buffer.from(content.data, 'base64');
    throw new Error('Documento salvo no formato desconhecido.');
  }
  function localFiles() {
    const out = new Map();
    function walk(dir, prefix = '') {
      let entries = [];
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of entries) {
        if (e.isSymbolicLink()) continue;
        const rel = prefix ? `${prefix}/${e.name}` : e.name;
        if (!safePath(rel)) continue;
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full, rel);
        else if (e.isFile()) {
          try { const buf = fs.readFileSync(full); out.set(rel, { buf, hash: digest(buf) }); } catch { /* arquivo em uso */ }
        }
      }
    }
    walk(root);
    return out;
  }
  async function restore() {
    if (!enabled) return { enabled: false, restored: 0 };
    fs.mkdirSync(root, { recursive: true });
    let offset = 0, restored = 0;
    for (;;) {
      const url = endpoint(`?select=path,content&order=path.asc&limit=500&offset=${offset}`);
      const r = await request(url, { headers: { Range: `${offset}-${offset + 499}` } });
      const rows = await r.json();
      if (!Array.isArray(rows) || !rows.length) break;
      for (const row of rows) {
        if (!safePath(row.path)) continue;
        const buf = decodeFile(row.content);
        const full = path.resolve(root, ...row.path.split('/'));
        if (!full.startsWith(root + path.sep)) continue;
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, buf, { mode: 0o600 });
        known.set(row.path, digest(buf));
        restored++;
      }
      offset += rows.length;
      if (rows.length < 500) break;
    }
    log({ event: 'supabase_restore_complete', restored });
    return { enabled: true, restored };
  }
  async function syncNow() {
    if (!enabled) return;
    const current = localFiles();
    const changed = [];
    for (const [p, item] of current) if (known.get(p) !== item.hash) {
      changed.push({ path: p, content: encodeFile(p, item.buf), updated_at: new Date().toISOString() });
    }
    // Envia em lotes pequenos para limitar memória e tamanho das requisições.
    for (let i = 0; i < changed.length; i += 1) {
      const batch = changed.slice(i, i + 1);
      await request(endpoint('?on_conflict=path'), {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(batch),
      });
      for (const row of batch) known.set(row.path, current.get(row.path).hash);
    }
    const removed = [...known.keys()].filter(p => !current.has(p));
    for (const p of removed) {
      const q = new URLSearchParams({ path: `eq.${p}` });
      await request(endpoint(`?${q.toString()}`), { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
      known.delete(p);
    }
    if (changed.length || removed.length) log({ event: 'supabase_sync_complete', saved: changed.length, removed: removed.length });
  }
  function sync() {
    if (!enabled) return Promise.resolve();
    chain = chain.then(syncNow).catch(err => {
      log({ level: 'error', event: 'supabase_sync_failed', message: String(err?.message || err) });
      throw err;
    });
    return chain;
  }
  return { enabled, restore, sync };
}

module.exports = { createCloud };
