'use strict';
const crypto = require('node:crypto');

// Leitura e importação de dados financeiros. Usado pela API pública (Bearer) e pelo importador de extratos (sessão).
const validDate = (v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const date = new Date(v + 'T12:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === v;
};
const reais = (c) => Math.round(c) / 100;
const publicTx = (t) => ({ id: t.id, date: t.date, description: t.desc, amount: reais(t.cents), type: t.type === 'in' ? 'income' : t.type === 'out' ? 'expense' : 'transfer', category: t.cat, wallet_id: t.wallet, note: t.note || '' });

function balances(data) {
  return data.wallets.filter((w) => !w.archived).map((w) => {
    const bal = data.transactions.reduce((s, t) => s + (t.wallet === w.id ? (t.type === 'in' ? t.cents : -t.cents) : t.type === 'transfer' && t.to === w.id ? t.cents : 0), w.initial || 0);
    return { id: w.id, name: w.name, balance: reais(bal) };
  });
}

function createFinanceApi({ store }) {
  function wallets(uid) { return { wallets: balances(store.read(uid).data) }; }

  function transactions(uid, q) {
    const { data } = store.read(uid);
    let list = data.transactions;
    if (validDate(q.from)) list = list.filter((t) => t.date >= q.from);
    if (validDate(q.to)) list = list.filter((t) => t.date <= q.to);
    if (q.type === 'income' || q.type === 'expense') list = list.filter((t) => t.type === (q.type === 'income' ? 'in' : 'out'));
    if (q.wallet_id) list = list.filter((t) => t.wallet === q.wallet_id);
    if (q.category) list = list.filter((t) => t.cat === q.category);
    list = [...list].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    const limit = Math.min(Math.max(parseInt(q.limit, 10) || 50, 1), 200); const offset = Math.max(parseInt(q.offset, 10) || 0, 0);
    return { total: list.length, limit, offset, data: list.slice(offset, offset + limit).map(publicTx) };
  }

  function summary(uid, q) {
    const month = /^\d{4}-\d{2}$/.test(q.month) ? q.month : new Date().toISOString().slice(0, 7);
    const { data } = store.read(uid); const tx = data.transactions.filter((t) => t.date.startsWith(month));
    const sum = (type) => tx.filter((t) => t.type === type).reduce((s, t) => s + t.cents, 0);
    const byCat = {}; for (const t of tx) if (t.type === 'out') byCat[t.cat] = (byCat[t.cat] || 0) + t.cents;
    return { month, income: reais(sum('in')), expenses: reais(sum('out')), net: reais(sum('in') - sum('out')), expenses_by_category: Object.fromEntries(Object.entries(byCat).map(([k, v]) => [k, reais(v)])), wallets: balances(data) };
  }

  function categories(uid) {
    const { data } = store.read(uid); const set = new Set(data.transactions.map((t) => t.cat)); return { categories: [...set].sort() };
  }

  const sig = (t) => crypto.createHash('sha1').update(`${t.date}|${t.cents}|${t.type}|${String(t.desc).toLowerCase()}`).digest('hex');

  // rows: [{ date:'YYYY-MM-DD', description, amount: número em reais (positivo = entrada, negativo = saída), category? }]
  function importRows(uid, walletId, rows) {
    if (!Array.isArray(rows) || !rows.length) return { ok: false, status: 400, error: 'Nenhum lançamento para importar.' };
    if (rows.length > 2000) return { ok: false, status: 400, error: 'Importe no máximo 2.000 linhas por vez.' };
    const cur = store.read(uid);
    const activeWallets = cur.data.wallets.filter((w) => !w.archived);
    const wallet = walletId ? activeWallets.find((w) => w.id === walletId) : activeWallets[0];
    if (!wallet) return { ok: false, status: 400, error: walletId
      ? 'A carteira informada não existe ou está arquivada.'
      : 'Crie uma carteira antes de importar.' };
    const seen = new Set(cur.data.transactions.filter((t) => t.wallet === wallet.id).map(sig));
    const add = []; let duplicates = 0, invalid = 0;
    for (const r of rows) {
      const amount = Number(r && r.amount); const desc = String((r && r.description) || '').trim().slice(0, 80);
      if (!validDate(r && r.date) || !Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 1e9 || !desc) { invalid++; continue; }
      const t = { id: crypto.randomBytes(8).toString('hex'), date: r.date, desc, cents: Math.round(Math.abs(amount) * 100), type: amount > 0 ? 'in' : 'out', wallet: wallet.id, cat: String(r.category || (amount > 0 ? 'Entradas' : 'Outros')).trim().slice(0, 30) || 'Outros', note: 'Importado' };
      const s = sig(t); if (seen.has(s)) { duplicates++; continue; } seen.add(s); add.push(t);
    }
    if (!add.length) return { ok: true, status: 200, imported: 0, duplicates, invalid };
    if (cur.data.transactions.length + add.length > 20000) return { ok: false, status: 409, error: 'Isso passaria do limite de lançamentos da conta.' };
    const saved = store.write(uid, { ...cur.data, transactions: [...cur.data.transactions, ...add] }, cur.rev);
    if (saved.conflict) return { ok: false, status: 409, error: 'Os dados mudaram durante a importação. Tente de novo.' };
    return { ok: true, status: 201, imported: add.length, duplicates, invalid, wallet: wallet.name };
  }

  return { wallets, transactions, summary, categories, importRows };
}

module.exports = { createFinanceApi };
