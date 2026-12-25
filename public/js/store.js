/* Estado do app: dados da conta, cópia local, sincronização com o servidor e cálculos derivados. */
(function () {
  const { api } = UI; const F = NB;
  const COLLS = NB.COLLECTIONS;
  const CATS_OUT = ['Alimentação', 'Moradia', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Compras', 'Contas e serviços', 'Assinaturas', 'Outros'];
  const CATS_IN = ['Salário', 'Renda extra', 'Investimentos', 'Presentes', 'Outros'];
  const WALLET_KINDS = { conta: 'Conta corrente', poupanca: 'Poupança', dinheiro: 'Dinheiro', cartao: 'Cartão de crédito', investimento: 'Investimento' };
  const COLORS = { orange: '#e34400', ink: '#3a3a36', green: '#1f9d55', blue: '#2f6fed', purple: '#8a4fd6', red: '#d64545', teal: '#139a9a', gold: '#c99a14' };
  const empty = () => ({ v: 1, ...Object.fromEntries(COLLS.map((k) => [k, []])), prefs: { theme: 'system', hide: false }, setup: {}, deleted: {} });

  const S = {
    user: null, mail: false, google: false, data: empty(), rev: 0, status: 'saved', ready: false,
    listeners: new Set(), statusListeners: new Set(), dirty: false, saving: false, timer: null, retry: null,
    CATS_OUT, CATS_IN, WALLET_KINDS, COLORS,
    on(fn) { S.listeners.add(fn); return () => S.listeners.delete(fn); },
    onStatus(fn) { S.statusListeners.add(fn); fn(S.status); return () => S.statusListeners.delete(fn); },
    setStatus(s) { S.status = s; S.statusListeners.forEach((f) => f(s)); },
    emit(kind) { S.listeners.forEach((f) => f(kind)); },
    cacheKey: () => `nb.cache.${S.user.id}`,
    writeCache() { try { localStorage.setItem(S.cacheKey(), JSON.stringify({ data: S.data, rev: S.rev, dirty: S.dirty })); } catch { /* sem espaço */ } },

    async load() {
      const me = await api('GET', '/api/me'); S.user = me.user; S.mail = me.mail; S.google = me.google;
      let cached = null; try { cached = JSON.parse(localStorage.getItem(S.cacheKey())); } catch { /* ignora */ }
      if (cached && cached.data) { S.data = { ...empty(), ...cached.data }; S.rev = cached.rev || 0; S.dirty = Boolean(cached.dirty); }
      try {
        const srv = await api('GET', '/api/data');
        if (S.dirty) { S.data = NB.merge(S.data, srv.data); S.rev = srv.rev; S.queueSave(); }
        else { S.data = { ...empty(), ...srv.data }; S.rev = srv.rev; }
        S.writeCache(); S.setStatus(S.dirty ? 'saving' : 'saved');
      } catch (e) { if (e.status === 401) throw e; S.setStatus('offline'); if (!cached) throw e; }
      S.ready = true; return S;
    },

    LABELS: { wallets: 'carteira', transactions: 'lançamento', budgets: 'orçamento', goals: 'meta', bills: 'conta a pagar', tasks: 'tarefa', notes: 'nota', habits: 'hábito', shopping: 'item de compra', rooms: 'sala', channels: 'canal', posts: 'mensagem', records: 'registro', audit: 'atividade de auditoria', catalog: 'item do catálogo', deals: 'negócio', quotes: 'proposta' },
    log(text) { const t = Date.now(); const actor = S.user && S.user.name ? `${S.user.name}: ` : ''; S.data.audit.push({ id: F.uid(), text: (actor + text).replace(/\s+/g, ' ').slice(0, 160), ts: t, u: t }); if (S.data.audit.length > 500) S.data.audit = S.data.audit.slice(-500); },
    // Recarrega o que o servidor mudou (por exemplo, o que a IA criou).
    async refresh() { await S.flush(); const srv = await api('GET', '/api/data'); S.data = S.dirty ? NB.merge(S.data, srv.data) : { ...empty(), ...srv.data }; S.rev = srv.rev; S.writeCache(); },

    // ----- alterações -----
    touch() { S.dirty = true; S.writeCache(); S.queueSave(); S.emit('change'); },
    upsert(coll, item) {
      const key = coll === 'budgets' ? 'cat' : 'id';
      const it = { ...item, u: Date.now() }; if (key === 'id' && !it.id) it.id = F.uid();
      const list = S.data[coll]; const i = list.findIndex((x) => x[key] === it[key]);
      if (coll !== 'audit') S.log(`${i < 0 ? 'Criou' : 'Atualizou'} ${S.LABELS[coll] || coll}: ${it.name || it.title || it.desc || it.text || it.cat || ''}`);
      if (i >= 0) list[i] = it; else list.push(it);
      if (S.data.deleted[it[key]]) delete S.data.deleted[it[key]];
      S.touch(); return it;
    },
    remove(coll, id) {
      const key = coll === 'budgets' ? 'cat' : 'id';
      const old = S.data[coll].find((x) => x[key] === id);
      if (old && coll !== 'audit') S.log(`Excluiu ${S.LABELS[coll] || coll}: ${old.name || old.title || old.desc || old.text || old.cat || ''}`);
      S.data[coll] = S.data[coll].filter((x) => x[key] !== id); S.data.deleted[id] = Date.now(); S.touch();
    },
    setPref(k, v) { S.data.prefs[k] = v; S.touch(); },
    replaceAll(doc) { S.data = { ...empty(), ...doc }; const t = Date.now(); for (const c of COLLS) for (const it of S.data[c]) it.u = t; S.touch(); },

    queueSave() { S.setStatus('saving'); clearTimeout(S.timer); S.timer = setTimeout(S.flush, 700); },
    async flush() {
      if (S.saving || !S.dirty) return; S.saving = true; clearTimeout(S.timer); clearTimeout(S.retry);
      const snapshot = JSON.stringify(S.data);
      try {
        let r = await api('PUT', '/api/data', { data: S.data, baseRev: S.rev });
        if (r.status === 409) { S.data = NB.merge(S.data, r.data); S.rev = r.rev; r = await api('PUT', '/api/data', { data: S.data, baseRev: S.rev }); if (r.status === 409) throw new Error('conflito'); S.emit('merged'); }
        S.rev = r.rev; if (JSON.stringify(S.data) === snapshot) { S.dirty = false; S.setStatus('saved'); } else S.queueSave();
        S.writeCache();
      } catch (e) {
        if (e.status === 400) { S.setStatus('error'); UI.toast('Não consegui salvar: ' + e.message, { error: true }); }
        else { S.setStatus('offline'); S.retry = setTimeout(S.flush, 10000); }
      } finally { S.saving = false; }
    },

    // ----- cálculos -----
    wallets: () => S.data.wallets.filter((w) => !w.archived),
    walletBalance(w) {
      let b = w.initial;
      for (const t of S.data.transactions) {
        if (t.type === 'in' && t.wallet === w.id) b += t.cents; else if (t.type === 'out' && t.wallet === w.id) b -= t.cents;
        else if (t.type === 'transfer') { if (t.wallet === w.id) b -= t.cents; if (t.to === w.id) b += t.cents; }
      }
      return b;
    },
    totalBalance() { return S.wallets().reduce((s, w) => s + S.walletBalance(w), 0); },
    txIn(month) { return S.data.transactions.filter((t) => t.date.startsWith(month)); },
    monthTotals(month) { let inc = 0, out = 0; for (const t of S.txIn(month)) { if (t.type === 'in') inc += t.cents; else if (t.type === 'out') out += t.cents; } return { inc, out, net: inc - out }; },
    spentByCat(month) { const m = {}; for (const t of S.txIn(month)) if (t.type === 'out') m[t.cat] = (m[t.cat] || 0) + t.cents; return m; },
    lastMonths(n, from = F.today().slice(0, 7)) { return Array.from({ length: n }, (_, i) => F.addMonthsKey(from, i - (n - 1))); },
    walletName: (id) => (S.data.wallets.find((w) => w.id === id) || { name: 'Carteira removida' }).name,
    money(cents) { return S.data.prefs.hide ? 'R$ •••••' : F.fmtMoney(cents); },
  };
  window.Store = S;
  window.addEventListener('online', () => { if (S.dirty) S.flush(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && S.dirty) S.flush(); });
})();
