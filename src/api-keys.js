'use strict';
const crypto = require('node:crypto');

const digest = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');
const validDate = (value) => {
  if (typeof value !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

function createApiKeys({ users, store }) {
  const index = new Map();
  for (const user of users.all()) {
    for (const item of user.apiKeys || []) if (item.hash && !item.revokedAt) index.set(item.hash, user.id);
  }

  function list(user) {
    return (user.apiKeys || []).map(({ id, name, createdAt, lastUsedAt, revokedAt }) => ({
      id, name, createdAt, lastUsedAt: lastUsedAt || null, revokedAt: revokedAt || null, active: !revokedAt, prefix: 'nb_',
    })).sort((a, b) => b.createdAt - a.createdAt);
  }

  function create(user, name) {
    const label = typeof name === 'string' ? name.trim().slice(0, 50) : '';
    if (label.length < 2) return { ok: false, status: 400, error: 'Dê um nome com pelo menos 2 caracteres.' };
    user.apiKeys ||= [];
    if (user.apiKeys.filter((item) => !item.revokedAt).length >= 10) return { ok: false, status: 400, error: 'Você atingiu o limite de 10 chaves ativas.' };
    const token = 'nb_' + crypto.randomBytes(32).toString('base64url');
    const item = { id: crypto.randomBytes(8).toString('hex'), name: label, hash: digest(token), createdAt: Date.now(), events: [] };
    user.apiKeys.push(item);
    users.save(user);
    index.set(item.hash, user.id);
    return { ok: true, key: token, item: list(user).find((entry) => entry.id === item.id) };
  }

  function revoke(user, id) {
    const item = (user.apiKeys || []).find((entry) => entry.id === id);
    if (!item) return false;
    if (!item.revokedAt) {
      item.revokedAt = Date.now();
      index.delete(item.hash);
      users.save(user);
    }
    return true;
  }

  function authenticate(req) {
    const match = /^Bearer[ ]+(nb_[A-Za-z0-9_-]{30,})$/i.exec(String(req.headers.authorization || '').trim());
    if (!match) return null;
    const hash = digest(match[1]);
    const uid = index.get(hash);
    if (!uid) return null;
    const user = users.get(uid);
    const item = user && (user.apiKeys || []).find((entry) => entry.hash === hash && !entry.revokedAt);
    if (!user || !item) return null;
    if (!item.lastUsedAt || Date.now() - item.lastUsedAt > 60_000) {
      item.lastUsedAt = Date.now();
      users.save(user);
    }
    return { user, item };
  }

  function createTransaction(auth, body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, status: 400, error: 'Envie um objeto JSON válido.' };
    const kind = body.type === 'income' || body.type === 'in' ? 'in' : body.type === 'expense' || body.type === 'out' ? 'out' : '';
    if (!kind) return { ok: false, status: 400, error: 'O campo type deve ser income ou expense.' };
    const amount = typeof body.amount === 'number' ? body.amount : NaN;
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000_000) return { ok: false, status: 400, error: 'amount deve ser um número positivo em reais, até 1 bilhão.' };
    const cents = Math.round(amount * 100);
    if (!Number.isSafeInteger(cents) || cents < 1) return { ok: false, status: 400, error: 'O valor informado é inválido.' };
    const desc = typeof body.description === 'string' ? body.description.trim().slice(0, 80) : '';
    if (!desc) return { ok: false, status: 400, error: 'Informe description para o lançamento.' };
    const category = typeof body.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 30) : (kind === 'in' ? 'Vendas' : 'Outros');
    const date = body.date === undefined ? new Date().toISOString().slice(0, 10) : body.date;
    if (!validDate(date)) return { ok: false, status: 400, error: 'date deve estar no formato YYYY-MM-DD e ser uma data válida.' };
    const externalId = body.external_id === undefined ? '' : String(body.external_id).trim();
    if (externalId.length > 120) return { ok: false, status: 400, error: 'external_id pode ter no máximo 120 caracteres.' };

    const { user, item } = auth;
    item.events ||= [];
    const eventHash = externalId ? digest(externalId) : '';
    if (eventHash) {
      const previous = item.events.find((event) => event.hash === eventHash);
      if (previous) return { ok: true, status: 200, duplicate: true, transactionId: previous.transactionId };
    }

    const current = store.read(user.id);
    if (current.data.transactions.length >= 20_000) return { ok: false, status: 409, error: 'Sua conta atingiu o limite de lançamentos.' };
    const walletId = typeof body.wallet_id === 'string' && body.wallet_id.trim()
      ? body.wallet_id.trim() : (current.data.wallets.find((wallet) => !wallet.archived) || {}).id;
    if (!walletId || !current.data.wallets.some((wallet) => wallet.id === walletId && !wallet.archived)) {
      return { ok: false, status: 400, error: 'Informe wallet_id de uma carteira ativa existente na Nairbo, ou crie uma carteira primeiro.' };
    }
    const transaction = {
      id: crypto.randomBytes(8).toString('hex'), date, desc, cents, type: kind, wallet: walletId,
      cat: category, note: typeof body.note === 'string' ? body.note.trim().slice(0, 200) : '',
    };
    const next = { ...current.data, transactions: [...current.data.transactions, transaction] };
    const saved = store.write(user.id, next, current.rev);
    if (saved.conflict) return { ok: false, status: 409, error: 'Os dados mudaram durante o lançamento. Tente novamente.' };
    if (eventHash) {
      item.events.push({ hash: eventHash, transactionId: transaction.id, createdAt: Date.now() });
      if (item.events.length > 1000) item.events.splice(0, item.events.length - 1000);
    }
    users.save(user);
    return { ok: true, status: 201, duplicate: false, transaction };
  }

  return { list, create, revoke, authenticate, createTransaction };
}

module.exports = { createApiKeys };
