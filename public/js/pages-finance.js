/* Páginas de finanças: início, lançamentos, carteiras, orçamentos, metas, contas a pagar e relatórios. */
(function () {
  const { h, icon, modal, confirmBox, toast } = UI; const F = NB; const S = window.Store; const L = window.Lib;
  const Pages = (window.Pages = window.Pages || {}); const Actions = (window.Actions = window.Actions || {});
  const money = (c) => S.money(c);
  const CAT_ICON = { Alimentação: 'cart', Moradia: 'home', Transporte: 'fuel', Saúde: 'shield', Educação: 'book', Lazer: 'habit', Compras: 'cart', 'Contas e serviços': 'receipt', Assinaturas: 'cloud', Salário: 'coin', 'Renda extra': 'coin', Investimentos: 'chart', Presentes: 'habit', Outros: 'dots', Transferência: 'swap' };
  const amountText = (t) => (t.type === 'in' ? '+' : t.type === 'out' ? '-' : '') + money(t.cents).replace(/^-/, '');

  // ---------- ações reutilizáveis ----------
  Actions.newWallet = async (existing) => {
    const kinds = Object.entries(S.WALLET_KINDS); const colors = Object.keys(S.COLORS).map((k) => [k, { orange: 'Laranja', ink: 'Grafite', green: 'Verde', blue: 'Azul', purple: 'Roxo', red: 'Vermelho', teal: 'Azul petróleo', gold: 'Dourado' }[k]]);
    const v = await L.formModal({ title: existing ? 'Editar carteira' : 'Nova carteira', submit: existing ? 'Salvar' : 'Criar carteira', remove: existing ? { label: 'Excluir' } : null, fields: [
      { name: 'name', label: 'Nome', required: true, value: existing && existing.name, placeholder: 'Ex.: Conta principal', max: 40 },
      { name: 'kind', label: 'Tipo', type: 'select', options: kinds, value: existing ? existing.kind : 'conta', half: true },
      { name: 'color', label: 'Cor', type: 'select', options: colors, value: existing ? existing.color : 'orange', half: true },
      { name: 'initial', label: 'Saldo inicial', type: 'money', positive: false, value: existing ? existing.initial : 0, hint: 'Quanto havia nela quando você começou a usar a Nairbo. Para cartão de crédito, use valor negativo se houver fatura aberta.' },
      ...(existing ? [{ name: 'archived', label: 'Arquivar (some das listas, mantém o histórico)', type: 'checkbox', value: existing.archived }] : []),
    ] });
    if (!v) return null;
    if (v.__remove) {
      if (S.data.transactions.some((t) => t.wallet === existing.id || t.to === existing.id)) { toast('Esta carteira tem lançamentos. Arquive em vez de excluir.', { error: true }); return null; }
      if (await confirmBox('Excluir carteira', `Excluir "${existing.name}"?`, 'Excluir', true)) { S.remove('wallets', existing.id); return 'removed'; } return null;
    }
    return S.upsert('wallets', { ...(existing || {}), id: existing && existing.id, name: v.name, kind: v.kind, color: v.color, initial: v.initial ?? 0, archived: Boolean(v.archived) });
  };
  Actions.ensureWallet = async () => { if (S.wallets().length) return true; toast('Crie uma carteira primeiro para registrar o dinheiro.'); return Boolean(await Actions.newWallet()); };

  Actions.newTransaction = async (arg = {}) => {
    if (!(await Actions.ensureWallet())) return null;
    const ex = arg.id ? arg : null; const wl = L.walletOptions(); const type0 = ex ? ex.type : arg.type || 'out';
    const catsFor = (type) => (type === 'in' ? S.CATS_IN : S.CATS_OUT);
    const v = await L.formModal({
      title: ex ? 'Editar lançamento' : 'Novo lançamento', remove: ex ? {} : null,
      fields: [
        { name: 'type', label: 'Tipo', type: 'select', options: [['out', 'Despesa'], ['in', 'Receita'], ['transfer', 'Transferência']], value: type0, half: true },
        { name: 'cents', label: 'Valor', type: 'money', required: true, value: ex ? ex.cents : '', half: true, placeholder: '0,00' },
        { name: 'desc', label: 'Descrição', required: true, value: ex ? ex.desc : '', placeholder: 'Ex.: Mercado', max: 80 },
        { name: 'date', label: 'Data', type: 'date', required: true, value: ex ? ex.date : F.today(), half: true },
        { name: 'cat', label: 'Categoria', type: 'select', options: catsFor(type0).map((c) => [c, c]), value: ex ? ex.cat : catsFor(type0)[0], half: true },
        { name: 'wallet', label: 'Carteira', type: 'select', options: wl, value: ex ? ex.wallet : arg.wallet || wl[0][0], half: true },
        { name: 'to', label: 'Para a carteira', type: 'select', options: wl, value: ex && ex.to ? ex.to : (wl[1] || wl[0])[0], half: true },
        { name: 'note', label: 'Observação (opcional)', value: ex ? ex.note || '' : '', max: 200 },
      ],
      onChange(inputs, fields) {
        const type = inputs.type.value; const catField = fields.find((f) => f.name === 'cat'); const toField = fields.find((f) => f.name === 'to');
        catField.el.hidden = type === 'transfer'; toField.el.hidden = type !== 'transfer';
        if (type !== 'transfer' && inputs.cat.dataset.type !== type) { const cur = inputs.cat.value; inputs.cat.replaceChildren(...catsFor(type).map((c) => h('option', { value: c, text: c }))); inputs.cat.value = catsFor(type).includes(cur) ? cur : catsFor(type)[0]; inputs.cat.dataset.type = type; }
      },
      validate: (o) => (o.cents === 0 ? 'O valor precisa ser maior que zero.' : o.type === 'transfer' && o.wallet === o.to ? 'Escolha carteiras diferentes para transferir.' : ''),
    });
    if (!v) return null;
    if (v.__remove) { S.remove('transactions', ex.id); return 'removed'; }
    const tx = { ...(ex || {}), id: ex && ex.id, type: v.type, cents: v.cents, desc: v.desc, date: v.date, wallet: v.wallet, cat: v.type === 'transfer' ? 'Transferência' : v.cat, note: v.note || '' };
    if (v.type === 'transfer') tx.to = v.to; else delete tx.to;
    return S.upsert('transactions', tx);
  };

  Actions.newGoal = async (ex) => {
    const v = await L.formModal({ title: ex ? 'Editar meta' : 'Nova meta', remove: ex ? {} : null, fields: [
      { name: 'name', label: 'Nome da meta', required: true, value: ex && ex.name, placeholder: 'Ex.: Viagem', max: 60 },
      { name: 'target', label: 'Quanto você quer juntar', type: 'money', required: true, value: ex ? ex.target : '', half: true },
      { name: 'saved', label: 'Já guardado', type: 'money', value: ex ? ex.saved : 0, half: true },
      { name: 'due', label: 'Prazo (opcional)', type: 'date', value: ex ? ex.due || '' : '' },
    ], validate: (o) => (o.target === 0 ? 'A meta precisa ser maior que zero.' : '') });
    if (!v) return null;
    if (v.__remove) { if (await confirmBox('Excluir meta', `Excluir "${ex.name}"?`, 'Excluir', true)) S.remove('goals', ex.id); return null; }
    const g = { ...(ex || {}), id: ex && ex.id, name: v.name, target: v.target, saved: v.saved ?? 0 }; if (v.due) g.due = v.due; else delete g.due;
    return S.upsert('goals', g);
  };
  Actions.newBill = async (ex) => {
    const v = await L.formModal({ title: ex ? 'Editar conta' : 'Nova conta a pagar', remove: ex ? {} : null, fields: [
      { name: 'name', label: 'Nome', required: true, value: ex && ex.name, placeholder: 'Ex.: Internet', max: 60 },
      { name: 'cents', label: 'Valor', type: 'money', required: true, value: ex ? ex.cents : '', half: true },
      { name: 'due', label: 'Vencimento', type: 'date', required: true, value: ex ? ex.due : F.today(), half: true },
      { name: 'repeat', label: 'Repetir', type: 'select', options: [['none', 'Não repete'], ['monthly', 'Todo mês'], ['yearly', 'Todo ano']], value: ex ? ex.repeat : 'monthly', half: true },
      { name: 'cat', label: 'Categoria', type: 'select', options: S.CATS_OUT.map((c) => [c, c]), value: ex && ex.cat ? ex.cat : 'Contas e serviços', half: true },
    ] });
    if (!v) return null;
    if (v.__remove) { if (await confirmBox('Excluir conta', `Excluir "${ex.name}"?`, 'Excluir', true)) S.remove('bills', ex.id); return null; }
    return S.upsert('bills', { ...(ex || {}), id: ex && ex.id, name: v.name, cents: v.cents, due: v.due, repeat: v.repeat, cat: v.cat, paid: ex ? ex.paid : false });
  };
  Actions.payBill = async (b) => {
    const wl = L.walletOptions(); const withWallet = wl.length > 0;
    const v = await L.formModal({ title: `Pagar "${b.name}"`, submit: 'Marcar como paga', fields: [
      { name: 'date', label: 'Data do pagamento', type: 'date', required: true, value: F.today() },
      ...(withWallet ? [{ name: 'wallet', label: 'Pagar com a carteira', type: 'select', options: wl, value: b.wallet || wl[0][0] }, { name: 'reg', label: 'Registrar como despesa no saldo', type: 'checkbox', value: true }] : []),
    ] });
    if (!v) return false;
    S.upsert('bills', { ...b, paid: true, wallet: v.wallet || b.wallet });
    if (b.repeat !== 'none') S.upsert('bills', { id: F.uid(), name: b.name, cents: b.cents, due: F.addMonths(b.due, b.repeat === 'monthly' ? 1 : 12), repeat: b.repeat, cat: b.cat || 'Contas e serviços', paid: false });
    if (withWallet && v.reg) S.upsert('transactions', { id: F.uid(), date: v.date, desc: b.name, cents: b.cents, type: 'out', wallet: v.wallet, cat: b.cat || 'Contas e serviços', note: 'Conta a pagar' });
    toast(b.repeat !== 'none' ? 'Paga. A próxima conta já foi criada.' : 'Conta marcada como paga.'); return true;
  };

  // ---------- Início ----------
  Pages.home = (ctx) => {
    const today = F.today(), month = today.slice(0, 7); const first = S.user.name.split(' ')[0];
    const hr = new Date().getHours(); const hi = hr < 5 ? 'Boa madrugada' : hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite';
    const root = h('div', { class: 'page' });
    root.append(L.pageHeader(`${hi}, ${first}`, `${F.weekday(today).replace(/^./, (c) => c.toUpperCase())}, ${F.fmtDate(today)}`, [L.btn('Lançamento', { kind: 'primary', ico: 'plus', onclick: async () => { if (await Actions.newTransaction()) ctx.rerender(); } })]));
    root.append(h('section', { class: 'home-command' },
      h('span', { class: 'home-command-kicker', text: 'ESPAÇO DE TRABALHO · NAIRBO' }),
      h('h2', { text: 'O que você quer organizar hoje?' }),
      h('p', { text: 'Encontre uma ferramenta ou vá direto para uma ação.' }),
      h('button', { class: 'home-command-search', type: 'button', onclick: () => document.getElementById('search-pill')?.click() },
        icon('search'), h('span', { text: 'Buscar ferramentas, carteiras, lançamentos...' }), h('kbd', { text: 'Ctrl K' })),
      h('div', { class: 'home-command-actions' },
        h('button', { class: 'home-command-action', type: 'button', onclick: () => ctx.go('relatorios') }, icon('chart'), h('span', { text: 'Ver relatórios' })),
        h('button', { class: 'home-command-action', type: 'button', onclick: () => ctx.go('tarefas') }, icon('tasks'), h('span', { text: 'Minhas tarefas' })),
        h('button', { class: 'home-command-action', type: 'button', onclick: async () => { if (await Actions.newWallet()) ctx.rerender(); } }, icon('wallet'), h('span', { text: 'Nova carteira' }))
      )
    ));

    if (!S.data.wallets.length) {
      root.append(L.card(null, h('div', { class: 'onboard' }, h('h2', { text: 'Vamos começar' }), h('p', { class: 'muted', text: 'Três passos rápidos para deixar o painel com a sua cara.' }),
        h('ol', { class: 'steps-list' },
          h('li', {}, h('b', { text: 'Crie sua primeira carteira' }), h('span', { class: 'muted', text: 'Conta, dinheiro ou cartão, com o saldo de hoje.' })),
          h('li', {}, h('b', { text: 'Registre um gasto ou ganho' }), h('span', { class: 'muted', text: 'O painel passa a mostrar o mês.' })),
          h('li', {}, h('b', { text: 'Defina um orçamento' }), h('span', { class: 'muted', text: 'Receba alertas quando uma categoria estiver acabando.' }))),
        L.btn('Criar carteira', { kind: 'primary', ico: 'wallet', onclick: async () => { if (await Actions.newWallet()) ctx.rerender(); } }))));
    }

    const t = S.monthTotals(month);
    const hide = h('button', { class: 'icon-btn', type: 'button', 'aria-label': S.data.prefs.hide ? 'Mostrar valores' : 'Ocultar valores', onclick: () => { S.setPref('hide', !S.data.prefs.hide); ctx.rerender(); } }, icon(S.data.prefs.hide ? 'eyeoff' : 'eye'));
    root.append(h('div', { class: 'stat-grid' },
      h('div', { class: 'panel hero-stat' }, h('div', { class: 'stat-top' }, h('span', { class: 'muted', text: 'Saldo total' }), hide), h('strong', { class: 'big money', text: money(S.totalBalance()) }), h('span', { class: 'muted', text: `${S.wallets().length} ${S.wallets().length === 1 ? 'carteira' : 'carteiras'}` })),
      h('div', { class: 'panel stat' }, h('span', { class: 'muted', text: 'Receitas do mês' }), h('strong', { class: 'money pos', text: money(t.inc) })),
      h('div', { class: 'panel stat' }, h('span', { class: 'muted', text: 'Despesas do mês' }), h('strong', { class: 'money neg', text: money(t.out) })),
      h('div', { class: 'panel stat' }, h('span', { class: 'muted', text: 'Resultado do mês' }), h('strong', { class: 'money ' + (t.net >= 0 ? 'pos' : 'neg'), text: money(t.net) }))));

    const months = S.lastMonths(6);
    root.append(L.card('Últimos 6 meses', h('div', {}, L.barChart(months.map((m) => { const x = S.monthTotals(m); return { label: F.monthShort(m), values: [x.inc / 100, x.out / 100], colors: ['in', 'out'] }; }), { fmt: (v) => F.fmtMoney(v * 100) }), h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'dot in' }), 'Receitas'), h('span', {}, h('i', { class: 'dot out' }), 'Despesas'))), { actions: [L.btn('Relatórios', { small: true, onclick: () => ctx.go('relatorios') })] }));

    const cols = h('div', { class: 'two-col' });
    // contas a vencer
    const bills = S.data.bills.filter((b) => !b.paid).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5);
    cols.append(L.card('Contas a pagar', bills.length ? h('ul', { class: 'rows' }, bills.map((b) => billRow(b, ctx))) : L.emptyState('calendar', 'Nenhuma conta pendente', 'Cadastre contas fixas para não esquecer vencimentos.', L.btn('Nova conta', { small: true, ico: 'plus', onclick: async () => { if (await Actions.newBill()) ctx.rerender(); } })), { actions: [L.btn('Ver todas', { small: true, onclick: () => ctx.go('contas') })] }));
    // orçamentos
    const spent = S.spentByCat(month); const budgets = S.data.budgets.map((b) => ({ ...b, spent: spent[b.cat] || 0 })).sort((a, b) => b.spent / b.limit - a.spent / a.limit).slice(0, 4);
    cols.append(L.card('Orçamentos do mês', budgets.length ? h('ul', { class: 'rows' }, budgets.map((b) => budgetRow(b))) : L.emptyState('pie', 'Sem orçamentos', 'Defina um limite por categoria e acompanhe o consumo.', L.btn('Criar orçamento', { small: true, onclick: () => ctx.go('orcamentos') })), { actions: [L.btn('Abrir', { small: true, onclick: () => ctx.go('orcamentos') })] }));
    // metas
    const goals = S.data.goals.slice(0, 3);
    cols.append(L.card('Metas', goals.length ? h('ul', { class: 'rows' }, goals.map((g) => h('li', { class: 'row-col' }, h('div', { class: 'row-line' }, h('b', { text: g.name }), h('span', { class: 'muted money', text: `${money(g.saved)} de ${money(g.target)}` })), L.progress((g.saved / g.target) * 100)))) : L.emptyState('target', 'Nenhuma meta ainda', 'Planeje uma viagem, a reserva de emergência ou uma compra.', L.btn('Nova meta', { small: true, ico: 'plus', onclick: async () => { if (await Actions.newGoal()) ctx.rerender(); } })), { actions: [L.btn('Ver', { small: true, onclick: () => ctx.go('metas') })] }));
    // tarefas
    const tasks = S.data.tasks.filter((x) => !x.done && (!x.due || x.due <= today)).slice(0, 5);
    cols.append(L.card('Tarefas de hoje', tasks.length ? h('ul', { class: 'rows' }, tasks.map((tk) => h('li', { class: 'row-line' }, h('label', { class: 'check' }, (() => { const c = h('input', { type: 'checkbox' }); c.addEventListener('change', () => { S.upsert('tasks', { ...tk, done: true }); ctx.rerender(); }); return c; })(), h('span', { text: tk.text })), tk.due && tk.due < today ? h('span', { class: 'tag neg', text: 'Atrasada' }) : null))) : L.emptyState('tasks', 'Dia livre', 'Nenhuma tarefa para hoje.', L.btn('Nova tarefa', { small: true, ico: 'plus', onclick: () => ctx.go('tarefas') })), { actions: [L.btn('Ver', { small: true, onclick: () => ctx.go('tarefas') })] }));
    root.append(cols);
    root.append(L.card('Atalhos', h('div', { class: 'shortcuts' }, [['coin', 'Receita', async () => { if (await Actions.newTransaction({ type: 'in' })) ctx.rerender(); }], ['swap', 'Transferir', async () => { if (await Actions.newTransaction({ type: 'transfer' })) ctx.rerender(); }], ['calc', 'Calculadora', () => ctx.go('ferramentas/calculadora')], ['percent', 'Desconto', () => ctx.go('ferramentas/porcentagem')], ['timer', 'Foco', () => ctx.go('foco')], ['note', 'Nova nota', () => ctx.go('notas')]].map(([ic, label, fn]) => h('button', { class: 'shortcut rip-host', type: 'button', onclick: fn }, icon(ic), h('span', { text: label }))))));
    return root;
  };

  function billRow(b, ctx) {
    const today = F.today(); const d = F.daysBetween(today, b.due);
    const tag = b.paid ? h('span', { class: 'tag pos', text: 'Paga' }) : d < 0 ? h('span', { class: 'tag neg', text: `Atrasada ${-d} d` }) : d === 0 ? h('span', { class: 'tag warn', text: 'Vence hoje' }) : h('span', { class: 'tag', text: d === 1 ? 'Amanhã' : `Em ${d} dias` });
    return h('li', { class: 'row-line' }, h('div', { class: 'row-main' }, h('b', { text: b.name }), h('span', { class: 'muted', text: `${F.fmtDate(b.due)}${b.repeat !== 'none' ? ' · ' + (b.repeat === 'monthly' ? 'mensal' : 'anual') : ''}` })), h('div', { class: 'row-end' }, tag, h('b', { class: 'money', text: money(b.cents) }), !b.paid ? L.btn('Pagar', { small: true, kind: 'primary', onclick: async () => { if (await Actions.payBill(b)) ctx.rerender(); } }) : null));
  }
  function budgetRow(b) {
    const pct = b.limit ? (b.spent / b.limit) * 100 : 0; const tone = pct >= 100 ? 'over' : pct >= 80 ? 'warn' : '';
    return h('li', { class: 'row-col' }, h('div', { class: 'row-line' }, h('b', { text: b.cat }), h('span', { class: 'muted money', text: `${money(b.spent)} de ${money(b.limit)}` })), L.progress(pct, tone), pct >= 100 ? h('span', { class: 'hint neg', text: `Passou ${money(b.spent - b.limit)} do limite` }) : pct >= 80 ? h('span', { class: 'hint', text: `Restam ${money(b.limit - b.spent)}` }) : null);
  }

  // ---------- Lançamentos ----------
  const txFilter = { month: F.today().slice(0, 7), type: '', wallet: '', cat: '', q: '' };
  Pages.lancamentos = (ctx) => {
    const root = h('div', { class: 'page' });
    const list = S.txIn(txFilter.month).filter((t) => (!txFilter.type || t.type === txFilter.type) && (!txFilter.wallet || t.wallet === txFilter.wallet || t.to === txFilter.wallet) && (!txFilter.cat || t.cat === txFilter.cat) && (!txFilter.q || (t.desc + ' ' + (t.note || '')).toLowerCase().includes(txFilter.q.toLowerCase()))).sort((a, b) => b.date.localeCompare(a.date) || b.u - a.u);
    root.append(L.pageHeader('Lançamentos', 'Tudo o que entrou e saiu.', [L.btn('Exportar CSV', { ico: 'download', onclick: () => exportCsv(list) }), L.btn('Novo', { kind: 'primary', ico: 'plus', onclick: async () => { if (await Actions.newTransaction()) ctx.rerender(); } })]));
    const f = h('div', { class: 'filters' }, L.monthPicker(txFilter.month, (m) => { txFilter.month = m; ctx.rerender(); }));
    const sel = (opts, key, label) => { const s = h('select', { class: 'select', 'aria-label': label }); for (const [v, l] of opts) { const o = h('option', { value: v, text: l }); if (v === txFilter[key]) o.selected = true; s.append(o); } s.addEventListener('change', () => { txFilter[key] = s.value; ctx.rerender(); }); return s; };
    f.append(sel([['', 'Todos os tipos'], ['out', 'Despesas'], ['in', 'Receitas'], ['transfer', 'Transferências']], 'type', 'Tipo'), sel(L.walletOptions(true), 'wallet', 'Carteira'), sel([['', 'Todas as categorias'], ...[...new Set([...S.CATS_OUT, ...S.CATS_IN])].map((c) => [c, c])], 'cat', 'Categoria'));
    const q = h('input', { class: 'input', type: 'search', placeholder: 'Buscar', 'aria-label': 'Buscar lançamentos', value: txFilter.q }); q.addEventListener('input', () => { txFilter.q = q.value; clearTimeout(q.t); q.t = setTimeout(() => { ctx.rerender(); const n = document.querySelector('input[type=search][aria-label="Buscar lançamentos"]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); }); f.append(q);
    root.append(f);
    const inc = list.filter((t) => t.type === 'in').reduce((s, t) => s + t.cents, 0), out = list.filter((t) => t.type === 'out').reduce((s, t) => s + t.cents, 0);
    root.append(h('div', { class: 'stat-grid three' }, h('div', { class: 'panel stat' }, h('span', { class: 'muted', text: 'Receitas' }), h('strong', { class: 'pos money', text: money(inc) })), h('div', { class: 'panel stat' }, h('span', { class: 'muted', text: 'Despesas' }), h('strong', { class: 'neg money', text: money(out) })), h('div', { class: 'panel stat' }, h('span', { class: 'muted', text: 'Resultado' }), h('strong', { class: 'money ' + (inc - out >= 0 ? 'pos' : 'neg'), text: money(inc - out) }))));
    if (!list.length) { root.append(L.card(null, L.emptyState('list', 'Nenhum lançamento', S.data.transactions.length ? 'Nada encontrado com esses filtros.' : 'Registre o primeiro ganho ou gasto.', L.btn('Novo lançamento', { kind: 'primary', ico: 'plus', onclick: async () => { if (await Actions.newTransaction()) ctx.rerender(); } })))); return root; }
    const byDay = new Map(); for (const t of list) { if (!byDay.has(t.date)) byDay.set(t.date, []); byDay.get(t.date).push(t); }
    const wrap = h('div', { class: 'panel flush' });
    for (const [date, items] of byDay) {
      wrap.append(h('div', { class: 'day-head', text: `${F.weekday(date).replace(/^./, (c) => c.toUpperCase())}, ${F.fmtDate(date)}` }));
      wrap.append(h('ul', { class: 'rows' }, items.map((t) => h('li', {}, h('button', { class: 'tx rip-host', type: 'button', onclick: async () => { if (await Actions.newTransaction(t)) ctx.rerender(); } },
        h('span', { class: 'tx-ico ' + t.type }, icon(CAT_ICON[t.cat] || 'dots')),
        h('span', { class: 'tx-main' }, h('b', { text: t.desc }), h('span', { class: 'muted', text: t.type === 'transfer' ? `${S.walletName(t.wallet)} para ${S.walletName(t.to)}` : `${t.cat} · ${S.walletName(t.wallet)}` })),
        h('b', { class: 'money ' + (t.type === 'in' ? 'pos' : t.type === 'out' ? 'neg' : ''), text: amountText(t) }))))));
    }
    root.append(wrap); return root;
  };
  function exportCsv(list) {
    const rows = [['Data', 'Tipo', 'Descrição', 'Categoria', 'Carteira', 'Para', 'Valor', 'Observação'], ...list.map((t) => [t.date, { in: 'Receita', out: 'Despesa', transfer: 'Transferência' }[t.type], t.desc, t.cat, S.walletName(t.wallet), t.to ? S.walletName(t.to) : '', (t.cents / 100).toFixed(2).replace('.', ','), t.note || ''])];
    L.download(`nairbo-lancamentos-${txFilter.month}.csv`, '\ufeff' + rows.map((r) => r.map(F.csvCell).join(';')).join('\r\n'), 'text/csv'); toast('Planilha baixada.');
  }

  // ---------- Carteiras ----------
  Pages.carteiras = (ctx) => {
    const root = h('div', { class: 'page' });
    root.append(L.pageHeader('Carteiras', 'Onde está o seu dinheiro.', [L.btn('Transferir', { ico: 'swap', onclick: async () => { if (S.wallets().length < 2) return toast('Você precisa de duas carteiras para transferir.', { error: true }); if (await Actions.newTransaction({ type: 'transfer' })) ctx.rerender(); } }), L.btn('Nova carteira', { kind: 'primary', ico: 'plus', onclick: async () => { if (await Actions.newWallet()) ctx.rerender(); } })]));
    const active = S.wallets(), archived = S.data.wallets.filter((w) => w.archived);
    const demoWalletId = '4dad52fc2936';
    const addDemoIncome = async () => {
      const wallet = S.data.wallets.find((item) => item.id === demoWalletId && !item.archived);
      if (!wallet) return toast('A carteira de demonstração não foi encontrada nesta conta ou está arquivada. Nenhum lançamento foi feito.', { error: true });
      if (!confirm('Adicionar uma entrada FICTÍCIA de R$ 3,00 à carteira ' + wallet.name + '? Isso altera o saldo e o histórico dessa carteira.')) return;
      try {
        const response = await fetch('/api/finance/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ walletId: demoWalletId, rows: [{ date: F.today(), description: 'Entrada fictícia — teste da API ' + Date.now(), amount: 3, category: 'Teste' }] }) });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.ok) throw new Error(result.error || 'Não foi possível registrar o lançamento.');
        toast('Entrada fictícia de R$ 3,00 registrada na carteira de demonstração.');
        ctx.rerender();
      } catch (error) { toast(error.message || 'Erro ao registrar entrada de teste.', { error: true }); }
    };
    if (!active.length) { root.append(L.card(null, L.emptyState('wallet', 'Nenhuma carteira', 'Crie uma carteira para cada conta, cartão ou o dinheiro que você guarda.', L.btn('Criar carteira', { kind: 'primary', onclick: async () => { if (await Actions.newWallet()) ctx.rerender(); } })))); }
    const grid = h('div', { class: 'card-grid' });
    const mk = (w) => { const bal = S.walletBalance(w); const copyId = async () => { try { await navigator.clipboard.writeText(String(w.id)); toast('ID da carteira copiado.'); } catch { const field = h('textarea', { value: String(w.id), 'aria-label': 'ID da carteira' }); field.style.position = 'fixed'; field.style.opacity = '0'; document.body.append(field); field.select(); const ok = document.execCommand('copy'); field.remove(); toast(ok ? 'ID da carteira copiado.' : 'Não foi possível copiar. ID: ' + w.id, { error: !ok }); } }; return h('div', { class: 'wallet-card' }, h('span', { class: 'wallet-top' }, L.colorDot(w.color), h('span', { class: 'muted', text: S.WALLET_KINDS[w.kind] })), h('b', { class: 'wallet-name', text: w.name }), h('strong', { class: 'money big-sm ' + (bal < 0 ? 'neg' : ''), text: money(bal) }), h('span', { class: 'muted wallet-id', text: 'ID: ' + w.id }), h('div', { class: 'row-line gap' }, L.btn('Copiar ID', { small: true, ico: 'copy', onclick: copyId }), L.btn('Editar', { small: true, onclick: async () => { if (await Actions.newWallet(w)) ctx.rerender(); } })), w.id === demoWalletId ? h('div', { class: 'row-line' }, L.btn('Adicionar R$ 3,00 fictícios', { small: true, kind: 'primary', onclick: addDemoIncome })) : null); };
    active.forEach((w) => grid.append(mk(w))); root.append(grid);
    if (active.length) root.append(h('p', { class: 'muted center-text', text: `Total: ${money(S.totalBalance())}` }));
    if (archived.length) root.append(L.card('Arquivadas', h('div', { class: 'card-grid' }, archived.map(mk))));
    return root;
  };

  // ---------- Orçamentos ----------
  let budMonth = F.today().slice(0, 7);
  Pages.orcamentos = (ctx) => {
    const root = h('div', { class: 'page' }); const spent = S.spentByCat(budMonth);
    const addBudget = async (cat) => {
      const ex = S.data.budgets.find((b) => b.cat === cat);
      const free = S.CATS_OUT.filter((c) => !S.data.budgets.some((b) => b.cat === c));
      if (!ex && !free.length) return toast('Todas as categorias já têm orçamento.');
      const v = await L.formModal({ title: ex ? `Orçamento de ${cat}` : 'Novo orçamento', remove: ex ? { label: 'Remover' } : null, fields: [...(ex ? [] : [{ name: 'cat', label: 'Categoria', type: 'select', options: free.map((c) => [c, c]), value: cat && free.includes(cat) ? cat : free[0] }]), { name: 'limit', label: 'Limite mensal', type: 'money', required: true, value: ex ? ex.limit : '' }], validate: (o) => (o.limit === 0 ? 'O limite precisa ser maior que zero.' : '') });
      if (!v) return; if (v.__remove) S.remove('budgets', cat); else S.upsert('budgets', { cat: ex ? ex.cat : v.cat, limit: v.limit }); ctx.rerender();
    };
    root.append(L.pageHeader('Orçamentos', 'Quanto você planeja gastar em cada categoria.', [L.monthPicker(budMonth, (m) => { budMonth = m; ctx.rerender(); }), L.btn('Novo', { kind: 'primary', ico: 'plus', onclick: () => addBudget() })]));
    const rows = S.data.budgets.map((b) => ({ ...b, spent: spent[b.cat] || 0 })).sort((a, b) => b.spent / b.limit - a.spent / a.limit);
    const totalLimit = rows.reduce((s, b) => s + b.limit, 0), totalSpent = rows.reduce((s, b) => s + b.spent, 0);
    if (rows.length) root.append(L.card(null, h('div', { class: 'row-col' }, h('div', { class: 'row-line' }, h('b', { text: 'Total orçado' }), h('span', { class: 'money', text: `${money(totalSpent)} de ${money(totalLimit)}` })), L.progress(totalLimit ? (totalSpent / totalLimit) * 100 : 0, totalSpent > totalLimit ? 'over' : ''), h('span', { class: 'hint', text: totalSpent > totalLimit ? `Passou ${money(totalSpent - totalLimit)} do total.` : `Ainda dá para gastar ${money(totalLimit - totalSpent)}.` }))));
    root.append(L.card(null, rows.length ? h('ul', { class: 'rows' }, rows.map((b) => { const li = budgetRow(b); const btn = h('button', { class: 'row-click rip-host', type: 'button', 'aria-label': `Editar orçamento de ${b.cat}`, onclick: () => addBudget(b.cat) }, ...li.childNodes); const w = h('li', {}, btn); return w; })) : L.emptyState('pie', 'Nenhum orçamento', 'Defina limites mensais e a Nairbo avisa quando estiver perto de estourar.', L.btn('Criar orçamento', { kind: 'primary', onclick: () => addBudget() }))));
    const none = Object.entries(spent).filter(([c]) => !S.data.budgets.some((b) => b.cat === c));
    if (none.length) root.append(L.card('Gastos sem orçamento', h('ul', { class: 'rows' }, none.sort((a, b) => b[1] - a[1]).map(([c, v]) => h('li', { class: 'row-line' }, h('b', { text: c }), h('span', {}, h('span', { class: 'money muted', text: money(v) + ' ' }), L.btn('Definir limite', { small: true, onclick: () => addBudget(c) })))))));
    return root;
  };

  // ---------- Metas ----------
  Pages.metas = (ctx) => {
    const root = h('div', { class: 'page' });
    root.append(L.pageHeader('Metas', 'Junte dinheiro para o que importa.', [L.btn('Nova meta', { kind: 'primary', ico: 'plus', onclick: async () => { if (await Actions.newGoal()) ctx.rerender(); } })]));
    if (!S.data.goals.length) { root.append(L.card(null, L.emptyState('target', 'Nenhuma meta', 'Escolha um objetivo, um valor e um prazo. A Nairbo calcula quanto guardar por mês.', L.btn('Criar meta', { kind: 'primary', onclick: async () => { if (await Actions.newGoal()) ctx.rerender(); } })))); return root; }
    const grid = h('div', { class: 'card-grid wide' });
    for (const g of S.data.goals) {
      const pct = (g.saved / g.target) * 100; let plan = '';
      if (g.due && g.saved < g.target) { const months = Math.max(1, Math.ceil(F.daysBetween(F.today(), g.due) / 30.44)); plan = F.daysBetween(F.today(), g.due) < 0 ? 'O prazo já passou.' : `Guarde cerca de ${money(Math.ceil((g.target - g.saved) / months))} por mês até ${F.fmtDate(g.due)}.`; }
      const move = async (sign) => { const v = await L.formModal({ title: sign > 0 ? `Guardar em "${g.name}"` : `Retirar de "${g.name}"`, submit: sign > 0 ? 'Guardar' : 'Retirar', fields: [{ name: 'amt', label: 'Valor', type: 'money', required: true }] }); if (!v) return; const nv = Math.max(0, g.saved + sign * v.amt); S.upsert('goals', { ...g, saved: nv }); if (nv >= g.target && g.saved < g.target) toast('Meta alcançada! Parabéns.'); ctx.rerender(); };
      grid.append(h('div', { class: 'panel goal' }, h('div', { class: 'row-line' }, h('b', { text: g.name }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Editar ${g.name}`, onclick: async () => { await Actions.newGoal(g); ctx.rerender(); } }, icon('edit'))), h('strong', { class: 'money big-sm', text: money(g.saved) }), h('span', { class: 'muted', text: `de ${money(g.target)} (${Math.min(100, Math.round(pct))}%)` }), L.progress(pct, pct >= 100 ? 'done' : ''), plan ? h('p', { class: 'hint', text: plan }) : null, h('div', { class: 'row-line gap' }, L.btn('Guardar', { small: true, kind: 'primary', onclick: () => move(1) }), L.btn('Retirar', { small: true, onclick: () => move(-1) }))));
    }
    root.append(grid); return root;
  };

  // ---------- Contas a pagar ----------
  let billTab = 'pending';
  Pages.contas = (ctx) => {
    const root = h('div', { class: 'page' }); const today = F.today();
    root.append(L.pageHeader('Contas a pagar', 'Vencimentos sob controle.', [L.btn('Nova conta', { kind: 'primary', ico: 'plus', onclick: async () => { if (await Actions.newBill()) ctx.rerender(); } })]));
    root.append(L.segmented([['pending', 'Pendentes'], ['paid', 'Pagas']], billTab, (v) => { billTab = v; ctx.rerender(); }));
    const list = S.data.bills.filter((b) => (billTab === 'paid') === b.paid).sort((a, b) => (billTab === 'paid' ? b.due.localeCompare(a.due) : a.due.localeCompare(b.due)));
    if (!list.length) { root.append(L.card(null, L.emptyState('calendar', billTab === 'paid' ? 'Nenhuma conta paga' : 'Nenhuma conta pendente', billTab === 'paid' ? 'As contas pagas aparecem aqui.' : 'Cadastre contas como aluguel, luz e internet. As fixas se repetem sozinhas.', billTab === 'pending' ? L.btn('Nova conta', { kind: 'primary', onclick: async () => { if (await Actions.newBill()) ctx.rerender(); } }) : null))); return root; }
    if (billTab === 'pending') {
      const over = list.filter((b) => b.due < today), nowB = list.filter((b) => b.due >= today && b.due.slice(0, 7) === today.slice(0, 7)), later = list.filter((b) => b.due.slice(0, 7) > today.slice(0, 7));
      const sum = (a) => a.reduce((s, b) => s + b.cents, 0);
      root.append(h('div', { class: 'sumbar' }, h('span', {}, 'Atrasadas ', h('b', { class: 'neg money', text: money(sum(over)) })), h('span', {}, 'Neste mês ', h('b', { class: 'money', text: money(sum(nowB)) })), h('span', {}, 'Depois ', h('b', { class: 'money', text: money(sum(later)) }))));
      for (const [title, items] of [['Atrasadas', over], ['Neste mês', nowB], ['Próximos meses', later]]) if (items.length) root.append(L.card(title, h('ul', { class: 'rows' }, items.map((b) => billRowClickable(b, ctx)))));
    } else root.append(L.card(null, h('ul', { class: 'rows' }, list.slice(0, 100).map((b) => billRowClickable(b, ctx)))));
    return root;
  };
  function billRowClickable(b, ctx) { const li = billRow(b, ctx); const main = li.querySelector('.row-main'); main.classList.add('clickable'); main.setAttribute('role', 'button'); main.tabIndex = 0; const open = async () => { await Actions.newBill(b); ctx.rerender(); }; main.addEventListener('click', open); main.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(); }); return li; }

  // ---------- Relatórios gerenciais ----------
  let repMonth = F.today().slice(0, 7);
  Pages.relatorios = (ctx) => {
    const root = h('div', { class: 'page' });
    const transactions = S.txIn(repMonth).slice().sort((a,b) => a.date.localeCompare(b.date));
    const t = S.monthTotals(repMonth), prevKey = F.addMonthsKey(repMonth, -1), prev = S.monthTotals(prevKey);
    const spent = Object.entries(S.spentByCat(repMonth)).sort((a,b) => b[1]-a[1]);
    const income = Object.entries(transactions.filter(x=>x.type==='in').reduce((o,x)=>{o[x.cat]=(o[x.cat]||0)+x.cents;return o;},{})).sort((a,b)=>b[1]-a[1]);
    const pctChange = (now,before) => before ? ((now>=before?'+':'')+Math.round((now-before)/Math.abs(before)*100)+'%') : (now?'Novo':'—');
    const exportReport = () => {
      const rows=[['Relatório gerencial Nairbo',repMonth],[],['Indicador','Valor'],['Receitas',(t.inc/100).toFixed(2)],['Despesas',(t.out/100).toFixed(2)],['Resultado',(t.net/100).toFixed(2)],['Taxa de poupança',t.inc?Math.round(t.net/t.inc*100)+'%':'—'],[],['Despesas por categoria','Valor'],...spent.map(([cat,value])=>[cat,(value/100).toFixed(2)]),[],['Receitas por categoria','Valor'],...income.map(([cat,value])=>[cat,(value/100).toFixed(2)]),[],['Data','Tipo','Descrição','Categoria','Carteira','Valor','Observação'],...transactions.map(x=>[x.date,x.type==='in'?'Receita':x.type==='out'?'Despesa':'Transferência',x.desc,x.cat,S.walletName(x.wallet),(x.cents/100).toFixed(2),x.note||''])];
      L.download('nairbo-relatorio-'+repMonth+'.csv','\ufeff'+rows.map(row=>row.map(F.csvCell).join(';')).join('\r\n'),'text/csv'); toast('Relatório CSV exportado.');
    };
    const exportPdf=()=>{
      const report=h('section',{class:'nairbo-pdf-report'},
        h('header',{class:'pdf-head'},h('div',{},h('div',{class:'pdf-brand',text:'NAIRBO'}),h('div',{class:'pdf-sub',text:'EMPRESAS · RELATÓRIO GERENCIAL'})),h('div',{class:'pdf-period',text:'Competência '+repMonth})),
        h('h1',{text:'Demonstrativo financeiro'}),h('p',{class:'pdf-muted',text:'Documento gerado a partir dos lançamentos registrados na Nairbo. Valores em reais (BRL).'}),
        h('div',{class:'pdf-kpis'},[['Receitas',money(t.inc)],['Despesas',money(t.out)],['Resultado',money(t.net)]].map(([label,value])=>h('div',{class:'pdf-kpi'},h('span',{text:label}),h('strong',{text:value})))),
        h('h2',{text:'Despesas por categoria'}),h('table',{},h('thead',{},h('tr',{},['Categoria','Valor','Participação'].map(x=>h('th',{text:x})))),h('tbody',{},spent.length?spent.map(([cat,value])=>h('tr',{},h('td',{text:cat}),h('td',{text:money(value)}),h('td',{text:t.out?Math.round(value/t.out*100)+'%':'—'}))):h('tr',{},h('td',{colSpan:3,text:'Nenhuma despesa registrada.'})))),
        h('h2',{text:'Receitas por categoria'}),h('table',{},h('thead',{},h('tr',{},['Categoria','Valor'].map(x=>h('th',{text:x})))),h('tbody',{},income.length?income.map(([cat,value])=>h('tr',{},h('td',{text:cat}),h('td',{text:money(value)}))):h('tr',{},h('td',{colSpan:2,text:'Nenhuma receita registrada.'})))),
        h('h2',{text:'Movimentações do período'}),h('table',{},h('thead',{},h('tr',{},['Data','Tipo','Descrição','Categoria','Carteira','Valor'].map(x=>h('th',{text:x})))),h('tbody',{},transactions.length?transactions.map(x=>h('tr',{},h('td',{text:x.date}),h('td',{text:x.type==='in'?'Receita':x.type==='out'?'Despesa':'Transferência'}),h('td',{text:x.desc}),h('td',{text:x.cat}),h('td',{text:S.walletName(x.wallet)}),h('td',{text:money(x.cents)}))):h('tr',{},h('td',{colSpan:6,text:'Nenhuma movimentação registrada.'})))),
        h('footer',{class:'pdf-foot'},h('span',{text:'Nairbo · Gestão empresarial'}),h('span',{text:'Gerado em '+new Date().toLocaleString('pt-BR')})));
      const style=document.createElement('style');style.dataset.nairboPdf='true';style.textContent='@page{size:A4;margin:16mm} @media print{body.nairbo-print-report>*:not(.nairbo-pdf-report){display:none!important}body.nairbo-print-report .nairbo-pdf-report{display:block!important;position:static!important;background:#fff!important;color:#171717!important;padding:0!important;font:10pt Arial,sans-serif!important}body.nairbo-print-report .nairbo-pdf-report h1{font-size:23pt;margin:24px 0 6px}body.nairbo-print-report .nairbo-pdf-report h2{font-size:13pt;margin:24px 0 8px;border-bottom:1px solid #ddd;padding-bottom:6px}body.nairbo-print-report .pdf-head{display:flex;justify-content:space-between;border-bottom:2px solid #e98a3e;padding-bottom:14px}.pdf-brand{font-weight:800;letter-spacing:3px;font-size:18pt}.pdf-sub,.pdf-muted{color:#666;font-size:8pt}.pdf-period{font-weight:700}.pdf-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:20px 0}.pdf-kpi{border:1px solid #ddd;border-radius:8px;padding:12px}.pdf-kpi span{display:block;color:#666;font-size:8pt}.pdf-kpi strong{font-size:14pt}.nairbo-pdf-report table{width:100%;border-collapse:collapse;font-size:8pt;page-break-inside:auto}.nairbo-pdf-report th,.nairbo-pdf-report td{text-align:left;padding:7px 6px;border-bottom:1px solid #e5e5e5}.nairbo-pdf-report th{background:#f4f4f4}.nairbo-pdf-report tr{page-break-inside:avoid}.pdf-foot{display:flex;justify-content:space-between;margin-top:28px;padding-top:10px;border-top:1px solid #ddd;color:#777;font-size:8pt}}';
      document.head.append(style);document.body.append(report);document.body.classList.add('nairbo-print-report');
      const cleanup=()=>{document.body.classList.remove('nairbo-print-report');report.remove();style.remove();window.removeEventListener('afterprint',cleanup);};
      window.addEventListener('afterprint',cleanup,{once:true});
      if(UI.native)UI.native.postMessage(JSON.stringify({type:'print'}));else window.print();
      setTimeout(cleanup,120000);
    };
    const sendMail=async()=>{if(!S.user.email||!S.user.emailVerified)return toast('Para receber o resumo por e-mail, adicione e confirme seu e-mail.',{action:{label:'Configurar',href:'#/config'}});try{await UI.api('POST','/api/email/summary',{month:repMonth});toast('Resumo enviado para '+S.user.email+'.');}catch(e){toast(e.message,{error:true});}};
    root.append(L.pageHeader('Relatórios','Visão gerencial, desempenho mensal e movimentações detalhadas.',[L.monthPicker(repMonth,m=>{repMonth=m;ctx.rerender();}),L.btn('Exportar PDF',{ico:'download',onclick:exportPdf}),L.btn('Exportar CSV',{ico:'download',onclick:exportReport}),L.btn('Enviar por e-mail',{ico:'mail',onclick:e=>UI.busy(e.currentTarget,sendMail)})]));
    const metric=(label,value,hint,tone)=>h('div',{class:'panel stat'},h('span',{class:'muted',text:label}),h('strong',{class:'money '+(tone||''),text:value}),hint?h('small',{class:'muted',text:hint}):null);
    root.append(h('div',{class:'stat-grid three'},metric('Receitas',money(t.inc),'Mês anterior: '+money(prev.inc)+' · '+pctChange(t.inc,prev.inc),'pos'),metric('Despesas',money(t.out),'Mês anterior: '+money(prev.out)+' · '+pctChange(t.out,prev.out),'neg'),metric('Resultado',money(t.net),'Mês anterior: '+money(prev.net)+' · '+pctChange(t.net,prev.net),t.net>=0?'pos':'neg')));
    root.append(L.card('Demonstrativo gerencial do mês',h('ul',{class:'rows'},h('li',{class:'row-line'},h('span',{text:'Receita total'}),h('b',{class:'money pos',text:money(t.inc)})),h('li',{class:'row-line'},h('span',{text:'(-) Despesas operacionais'}),h('b',{class:'money neg',text:money(t.out)})),h('li',{class:'row-line'},h('b',{text:'Resultado do período'}),h('b',{class:'money '+(t.net>=0?'pos':'neg'),text:money(t.net)})),h('li',{class:'row-line'},h('span',{text:'Taxa de poupança'}),h('b',{text:t.inc?Math.round(t.net/t.inc*100)+'%':'Sem receitas'})))));
    const cols=h('div',{class:'two-col'});
    cols.append(L.card('Despesas por categoria',spent.length?h('div',{class:'donut-wrap'},L.donut(spent.map(([label,value])=>({label,value})),{center:money(t.out)}),h('ul',{class:'legend-list'},spent.map(([cat,value])=>h('li',{},h('i',{class:'dot'}),h('span',{text:cat}),h('b',{class:'money',text:money(value)}),h('span',{class:'muted',text:Math.round(value/t.out*100)+'%'}))))):L.emptyState('pie','Sem despesas no mês','Registre despesas para ver a divisão por categoria.')));
    cols.append(L.card('Receitas por categoria',income.length?h('ul',{class:'rows'},income.map(([cat,value])=>h('li',{class:'row-line'},h('span',{text:cat}),h('b',{class:'money pos',text:money(value)})))):L.emptyState('chart','Sem receitas no mês','As entradas serão agrupadas por categoria aqui.')));
    root.append(cols); root.querySelectorAll('.legend-list .dot').forEach((d,i)=>{d.style.background=L.legendColor(i);});
    const months=S.lastMonths(12,repMonth);
    root.append(L.card('Evolução em 12 meses',h('div',{},L.barChart(months.map(m=>{const x=S.monthTotals(m);return{label:F.monthShort(m),values:[x.inc/100,x.out/100],colors:['in','out']};}),{fmt:v=>F.fmtMoney(v*100)}),h('div',{class:'legend'},h('span',{},h('i',{class:'dot in'}),'Receitas'),h('span',{},h('i',{class:'dot out'}),'Despesas')))));
    const top=transactions.filter(x=>x.type==='out').sort((a,b)=>b.cents-a.cents).slice(0,5);
    root.append(L.card('Maiores despesas',top.length?h('ul',{class:'rows'},top.map(x=>h('li',{class:'row-line'},h('div',{class:'row-main'},h('b',{text:x.desc}),h('span',{class:'muted',text:F.fmtDate(x.date)+' · '+x.cat})),h('b',{class:'money neg',text:money(x.cents)})))):L.emptyState('receipt','Nenhuma despesa registrada','As maiores movimentações aparecerão aqui.')));
    root.append(L.card('Movimentações do período',transactions.length?h('div',{},h('div',{class:'row-line muted'},h('span',{text:transactions.length+' movimentação(ões)'}),h('b',{text:money(t.inc-t.out)})),h('ul',{class:'rows'},transactions.slice().reverse().slice(0,30).map(x=>h('li',{class:'row-line'},h('div',{class:'row-main'},h('b',{text:x.desc}),h('span',{class:'muted',text:F.fmtDate(x.date)+' · '+x.cat+' · '+S.walletName(x.wallet)})),h('b',{class:'money '+(x.type==='in'?'pos':x.type==='out'?'neg':''),text:(x.type==='in'?'+':x.type==='out'?'-':'')+money(x.cents)}))))):L.emptyState('list','Sem movimentações','Não há lançamentos neste período.')));
    return root;
  };
})();
