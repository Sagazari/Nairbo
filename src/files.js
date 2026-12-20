'use strict';
// Arquivos de cada conta (imagens importadas e arquivos criados pela IA). O tipo é decidido pelo conteúdo e pela extensão.
const fs = require('node:fs');
const path = require('node:path');
const { newId, writeJsonAtomic, readJsonFile, ensureDir, sendJson } = require('./util');

const MAX_FILE = 6 * 1024 * 1024, MAX_TOTAL = 60 * 1024 * 1024, MAX_COUNT = 300;
const TEXT = { txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', json: 'application/json', html: 'text/html', css: 'text/css', js: 'text/javascript', py: 'text/x-python', svg: 'image/svg+xml', sql: 'application/sql', xml: 'application/xml', yml: 'text/yaml' };
const INLINE = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const VIDEO = new Set(['video/mp4','video/webm']);

function detect(name, buf) {
  const h = buf.subarray(0, 12);
  if (h.length > 8 && h.readUInt32BE(0) === 0x89504e47) return 'image/png';
  if (h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff) return 'image/jpeg';
  if (h.toString('latin1', 0, 4) === 'GIF8') return 'image/gif';
  if (h.toString('latin1', 0, 4) === 'RIFF' && h.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (h.toString('latin1', 0, 5) === '%PDF-') return 'application/pdf';
  if (h.toString('latin1', 4, 8) === 'ftyp') return 'video/mp4';
  if (h.toString('hex', 0, 4) === '1a45dfa3') return 'video/webm';
  const ext = path.extname(name).slice(1).toLowerCase();
  return Object.hasOwn(TEXT, ext) && !buf.includes(0) ? TEXT[ext] : null;
}
const safeName = (n) => String(n || '').replace(/[\u0000-\u001f\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(-100) || 'arquivo';

function createFileStore(dataDir) {
  const root = path.join(dataDir, 'files'); ensureDir(root);
  const dir = (uid) => { if (!/^[a-f0-9]{16}$/.test(uid)) throw new Error('id inválido'); return path.join(root, uid); };
  const index = (uid) => readJsonFile(path.join(dir(uid), 'index.json'), {});
  const api = {
    add(uid, rawName, buf) {
      if (!buf.length) return { ok: false, error: 'Arquivo vazio.' };
      if (buf.length > MAX_FILE) return { ok: false, error: 'O arquivo passa de 6 MB.' };
      const name = safeName(rawName), mime = detect(name, buf);
      if (!mime) return { ok: false, error: 'Tipo não aceito. Use imagem, PDF ou arquivo de texto.' };
      const idx = index(uid);
      if (Object.keys(idx).length >= MAX_COUNT || Object.values(idx).reduce((s, f) => s + f.size, 0) + buf.length > MAX_TOTAL) return { ok: false, error: 'Seu espaço de arquivos está cheio.' };
      ensureDir(dir(uid));
      const file = { id: newId(12), name, mime, size: buf.length, createdAt: Date.now() };
      fs.writeFileSync(path.join(dir(uid), file.id), buf, { mode: 0o600 });
      idx[file.id] = file; writeJsonAtomic(path.join(dir(uid), 'index.json'), idx);
      return { ok: true, file };
    },
    get(uid, id) {
      if (!/^[a-f0-9]{24}$/.test(id)) return null;
      const f = index(uid)[id]; if (!f) return null;
      try { return { ...f, buf: fs.readFileSync(path.join(dir(uid), id)) }; } catch { return null; }
    },
    serve(uid, id, res, download, preview = false) {
      const f = api.get(uid, id); if (!f) return sendJson(res, 404, { error: 'Arquivo não encontrado.' });
      if (preview) {
        if (f.mime !== 'text/html') return sendJson(res, 415, { error: 'A prévia aceita somente arquivos HTML.' });
        res.removeHeader('X-Frame-Options');
        res.setHeader('Content-Security-Policy', "sandbox allow-scripts allow-forms; default-src 'none'; script-src 'unsafe-inline' https:; style-src 'unsafe-inline' https:; img-src data: blob: https:; font-src data: https:; connect-src https:; form-action 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'self'");
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': f.size, 'Cache-Control': 'private, no-store', 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(f.name)}` });
        return res.end(f.buf);
      }
      const inline = !download && INLINE.has(f.mime);
      res.writeHead(200, { 'Content-Type': inline ? f.mime : 'application/octet-stream', 'Content-Length': f.size, 'Cache-Control': 'private, max-age=3600', 'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}` });
      res.end(f.buf);
    },
    remove(uid, id) {
      const idx = index(uid); if (!/^[a-f0-9]{24}$/.test(id) || !idx[id]) return;
      delete idx[id]; fs.rmSync(path.join(dir(uid), id), { force: true }); writeJsonAtomic(path.join(dir(uid), 'index.json'), idx);
    },
    removeAll(uid) { fs.rmSync(dir(uid), { recursive: true, force: true }); },
  };
  return api;
}
module.exports = { createFileStore };
