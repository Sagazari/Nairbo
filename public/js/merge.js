/* Mescla o documento local com o do servidor quando dois aparelhos editam ao mesmo tempo. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.NB = Object.assign(root.NB || {}, factory()); })(typeof self !== 'undefined' ? self : this, function () {
  const KEYS = ['wallets', 'transactions', 'budgets', 'goals', 'bills', 'tasks', 'notes', 'habits', 'shopping', 'rooms', 'channels', 'posts', 'records', 'catalog', 'deals', 'quotes', 'audit'];
  const keyOf = (coll, it) => (coll === 'budgets' ? it.cat : it.id);
  // Por item, vence o que tem `u` (hora da última alteração) maior. Itens apagados (lápides) não voltam.
  function merge(local, remote) {
    const out = { ...remote, deleted: { ...(remote.deleted || {}) }, prefs: { ...(remote.prefs || {}), ...(local.prefs || {}) } };
    out.setup = ((local.setup && local.setup.u) || 0) >= ((remote.setup && remote.setup.u) || 0) ? local.setup || {} : remote.setup;
    for (const [id, ts] of Object.entries(local.deleted || {})) if (ts > (out.deleted[id] || 0)) out.deleted[id] = ts;
    for (const coll of KEYS) {
      const map = new Map();
      for (const it of remote[coll] || []) map.set(keyOf(coll, it), it);
      for (const it of local[coll] || []) { const k = keyOf(coll, it), o = map.get(k); if (!o || (it.u || 0) >= (o.u || 0)) map.set(k, it); }
      out[coll] = [...map.values()].filter((it) => (out.deleted[keyOf(coll, it)] || 0) < (it.u || 1));
    }
    if (out.audit.length > 500) out.audit = out.audit.sort((a, b) => a.ts - b.ts).slice(-500);
    return out;
  }
  return { merge, COLLECTIONS: KEYS };
});
