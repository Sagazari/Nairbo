'use strict';
// Dados do app por conta (finanças, tarefas, notas...). O navegador manda o documento inteiro; o servidor
// reconstrói campo a campo, com limites, e só guarda o que o esquema conhece. Valores em dinheiro são centavos inteiros.
const path = require('node:path');
const { s, ok, fail } = require('./schema');
const { writeJsonAtomic, readJsonFile, ensureDir } = require('./util');

const date = () => (v, p) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return fail(p, 'data inválida');
  const d = new Date(v + 'T12:00:00Z');
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? fail(p, 'data inexistente') : ok(v);
};
const id = () => s.string({ min: 1, max: 40, pattern: /^[\w-]+$/ });
const money = () => s.number({ integer: true, min: -1e12, max: 1e12 });
const posMoney = () => s.number({ integer: true, min: 0, max: 1e12 });
const stamp = () => s.number({ integer: true, min: 0, max: 4e12 });

const COLLECTIONS = {
  wallets: { max: 60, optional: ['archived', 'u'], shape: { id: id(), name: s.string({ min: 1, max: 40 }), kind: s.oneOf(['conta', 'poupanca', 'dinheiro', 'cartao', 'investimento']), initial: money(), color: s.oneOf(['orange', 'ink', 'green', 'blue', 'purple', 'red', 'teal', 'gold']), archived: s.boolean(), u: stamp() } },
  transactions: { max: 20000, optional: ['to', 'note', 'u'], shape: { id: id(), date: date(), desc: s.string({ min: 1, max: 80 }), cents: posMoney(), type: s.oneOf(['in', 'out', 'transfer']), wallet: id(), to: id(), cat: s.string({ min: 1, max: 30 }), note: s.string({ max: 200 }), u: stamp() } },
  budgets: { max: 60, optional: ['u'], shape: { cat: s.string({ min: 1, max: 30 }), limit: posMoney(), u: stamp() } },
  goals: { max: 200, optional: ['due', 'u'], shape: { id: id(), name: s.string({ min: 1, max: 60 }), target: posMoney(), saved: posMoney(), due: date(), u: stamp() } },
  bills: { max: 2000, optional: ['wallet', 'cat', 'u'], shape: { id: id(), name: s.string({ min: 1, max: 60 }), cents: posMoney(), due: date(), repeat: s.oneOf(['none', 'monthly', 'yearly']), paid: s.boolean(), wallet: id(), cat: s.string({ min: 1, max: 30 }), u: stamp() } },
  tasks: { max: 5000, optional: ['due', 'u'], shape: { id: id(), text: s.string({ min: 1, max: 200 }), done: s.boolean(), due: date(), prio: s.oneOf(['low', 'mid', 'high']), u: stamp() } },
  notes: { max: 1000, optional: ['u'], shape: { id: id(), title: s.string({ max: 80 }), body: s.string({ max: 10000, multiline: true, trim: false }), u: stamp() } },
  habits: { max: 60, optional: ['u'], shape: { id: id(), name: s.string({ min: 1, max: 40 }), days: s.array(date(), { max: 800 }), u: stamp() } },
  shopping: { max: 1000, optional: ['qty', 'price', 'u'], shape: { id: id(), text: s.string({ min: 1, max: 80 }), done: s.boolean(), qty: s.number({ integer: true, min: 1, max: 999 }), price: posMoney(), u: stamp() } },
};
const PREFS = s.object({ theme: s.oneOf(['system', 'light', 'dark']), hide: s.boolean() }, { optional: ['theme', 'hide'] });

const emptyData = () => ({ v: 1, ...Object.fromEntries(Object.keys(COLLECTIONS).map((k) => [k, []])), prefs: { theme: 'system', hide: false }, deleted: {} });

// Devolve { ok, data } ou { ok:false, error }. Itens inválidos invalidam o documento inteiro: melhor recusar que guardar lixo.
function sanitize(input) {
  if (!input || typeof input !== 'object') return { ok: false, error: 'documento inválido' };
  const out = emptyData();
  for (const [key, spec] of Object.entries(COLLECTIONS)) {
    const list = input[key] === undefined ? [] : input[key];
    if (!Array.isArray(list)) return { ok: false, error: `${key}: deve ser uma lista` };
    if (list.length > spec.max) return { ok: false, error: `${key}: limite de ${spec.max} itens` };
    const check = s.object(spec.shape, { optional: spec.optional });
    const seen = new Set();
    for (let i = 0; i < list.length; i++) {
      const r = check(list[i], `${key}[${i}]`);
      if (!r.ok) return { ok: false, error: r.error };
      const k = key === 'budgets' ? r.value.cat : r.value.id;
      if (seen.has(k)) continue; // duplicado: mantém o primeiro
      seen.add(k); out[key].push(r.value);
    }
  }
  const prefs = PREFS(input.prefs || {}, 'prefs');
  if (!prefs.ok) return { ok: false, error: prefs.error };
  out.prefs = { ...out.prefs, ...prefs.value };
  if (input.deleted && typeof input.deleted === 'object' && !Array.isArray(input.deleted)) {
    for (const [k, ts] of Object.entries(input.deleted).slice(0, 3000)) if (/^[\w-]{1,40}$/.test(k) && Number.isFinite(ts)) out.deleted[k] = ts;
  }
  return { ok: true, data: out };
}

function createDataStore(dataDir) {
  const dir = path.join(dataDir, 'store');
  ensureDir(dir);
  const file = (uid) => { if (!/^[a-f0-9]{16}$/.test(uid)) throw new Error('id inválido'); return path.join(dir, `${uid}.json`); };
  return {
    read(uid) { const f = readJsonFile(file(uid)); if (!f) return { data: emptyData(), rev: 0 }; const r = sanitize(f.data); return { data: r.ok ? r.data : emptyData(), rev: f.rev || 0 }; },
    // baseRev precisa ser a revisão que o navegador viu; senão devolve conflito com o estado atual do servidor.
    write(uid, data, baseRev) {
      const cur = this.read(uid);
      if (baseRev !== cur.rev) return { conflict: true, ...cur };
      const rev = cur.rev + 1;
      writeJsonAtomic(file(uid), { rev, savedAt: Date.now(), data });
      return { conflict: false, data, rev };
    },
    remove(uid) { try { require('node:fs').unlinkSync(file(uid)); } catch { /* nada a remover */ } },
  };
}

module.exports = { sanitize, emptyData, createDataStore, COLLECTIONS };
