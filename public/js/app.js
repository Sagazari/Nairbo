/* Estrutura do app: menu, rotas, busca rápida (Ctrl+K), estado de salvamento. */
(function () {
  const { h, icon, loader, hideSplash } = UI; const F = NB; const S = window.Store; const P = window.Pages;
  const mod = (k, t, ic) => ['m/' + k, t, ic];
  const FIXED = [['ia', 'Scup', 'spark'], ['growth', 'Marketing e presença', 'megaphone'], ['modelos', 'Modelos', 'layers'], ['imagens', 'Criar imagem', 'camera'], ['discord', 'Servidores Discord', 'network'], ['', 'Comece agora', 'home'], ['resumo', 'Resumo do mês', 'chart'], ['lancamentos', 'Lançamentos', 'list'], ['importar', 'Importar extrato', 'file'], ['carteiras', 'Carteiras', 'wallet'], ['orcamentos', 'Orçamentos', 'pie'], ['metas', 'Metas', 'target'], ['contas', 'Contas a pagar', 'calendar'], ['relatorios', 'Relatórios', 'chart'], ['tarefas', 'Tarefas', 'tasks'], ['notas', 'Notas', 'note'], ['habitos', 'Hábitos', 'habit'], ['compras', 'Compras', 'cart'], ['foco', 'Foco', 'timer'], ['ferramentas', 'Ferramentas', 'tools'], ['salas', 'Salas', 'users'], ['mensagens', 'Mensagens', 'messages'], ['bots', 'Bots externos', 'bot'], ['suporte', 'Suporte', 'help'], ['planos', 'Planos', 'layers'], ['setup', 'Setup', 'flag'], ['config', 'Configurações', 'settings'], ['integracoes', 'Conectores', 'plug']];
  const F_ = (...ids) => ids.map((id) => FIXED.find((x) => x[0] === id));
  const plan = () => S.user && ['personal','business','enterprise'].includes(S.user.plan) ? S.user.plan : (S.user && S.user.plan === 'free' ? 'personal' : (S.data.prefs.plan || 'personal'));
  // Menu: atalhos principais sempre à vista, salas com ícone próprio e o resto em áreas recolhíveis.
  const MAIN = () => F_('', 'resumo', 'ia', 'salas', 'mensagens', 'integracoes');
  const MORE = () => [...F_('planos', 'suporte', 'setup'), ...(S.user && S.user.admin ? [['admin', 'Setup Admin', 'shield']] : [])];
  const END = () => [...F_('config')];
  function groups() {
    const p = plan(), biz = p !== 'personal', ent = p === 'enterprise';
    return [
      { id: 'fin', title: 'Finanças', ico: 'wallet', items: F_('lancamentos', 'importar', 'carteiras', 'orcamentos', 'metas', 'contas', 'relatorios') },
      { id: 'criar', title: 'Criar e explorar', ico: 'sparkles', items: F_('discord', 'modelos', 'imagens', 'growth', 'ferramentas', 'bots') },
      { id: 'rot', title: 'Rotina', ico: 'tasks', items: F_('tarefas', 'notas', 'habitos', 'compras', 'foco') },
      biz && { id: 'educacao', title: 'Educação e membros', ico: 'graduation-cap', items: [mod('cursos', 'Cursos e produtos digitais', 'graduation-cap'), mod('alunos', 'Alunos e membros', 'users'), mod('turmas', 'Turmas e trilhas', 'layers'), mod('mentorias', 'Mentorias e sessões', 'calendar-check'), mod('eventos', 'Eventos e ingressos', 'ticket'), mod('certificados', 'Certificados', 'award')] },
      biz && { id: 'equipe', title: 'Equipe', ico: 'users', items: [mod('command', 'Nairbo Command', 'layout-dashboard'), mod('predict', 'Nairbo Predict', 'trending-up'), mod('sentinel', 'Nairbo Sentinel', 'shield-alert'), mod('capacity', 'Nairbo Capacity', 'gauge'), mod('intelligence', 'Nairbo Intelligence', 'brain-circuit'), mod('membros', 'Membros', 'users'), mod('departamentos', 'Departamentos', 'network'), mod('projetos', 'Projetos', 'briefcase'), mod('calendario', 'Calendário', 'calendar'), mod('aprovacoes', 'Aprovações', 'clipboard'), mod('auditoria', 'Auditoria', 'history')] },
      { id: 'vendas', title: 'Vendas e divulgação', ico: 'target', items: [['vendas', 'Painel de vendas', 'chart'], ['catalogo', (S.data.setup && NB.KITS[S.data.setup.kit] ? NB.KITS[S.data.setup.kit].plural : 'Catálogo'), 'package'], ['funil', 'Funil de clientes', 'contact'], ['propostas', 'Propostas', 'receipt'], ['divulgar', 'Divulgar com IA', 'spark'], ['vitrine', 'Vitrine online', 'globe']] },
      biz && { id: 'com', title: 'Operação', ico: 'truck', items: [mod('fornecedores', 'Fornecedores', 'truck'), mod('estoque', 'Estoque e produtos', 'package'), mod('compras', 'Compras e pedidos', 'shopping-cart'), mod('ativos', 'Ativos e equipamentos', 'monitor'), ] },
      biz && { id: 'relacionamento', title: 'Clientes e serviços', ico: 'contact', items: [mod('agenda', 'Agenda e reservas', 'calendar-check'), mod('contratos', 'Contratos e documentos', 'file-signature'), mod('chamados', 'Central de atendimento', 'life-buoy'), mod('assinaturas', 'Assinaturas e recorrência', 'repeat'), mod('comissoes', 'Comissões e repasses', 'badge-dollar-sign'), mod('campanhas', 'Calendário de campanhas', 'megaphone'), mod('conhecimento', 'Base de conhecimento', 'book-open'), mod('analises', 'Análises e gráficos', 'chart')] },
      { id: 'imob', title: 'Imobiliário', ico: 'home', items: [mod('imobiliario', 'Central imobiliária', 'home')] },
      biz && { id: 'auto', title: 'Automação', ico: 'workflow', items: [mod('automacoes', 'Automações', 'workflow'), ['nib-studio', 'NIB Studio', 'bot'], mod('webhooks', 'Webhooks', 'plug'), mod('integracoes', 'Integrações', 'plug'), ['api-keys', 'Chaves API', 'key']] },
      ent && { id: 'adm', title: 'Administração', ico: 'shield', items: [mod('filiais', 'Empresas e filiais', 'building'), mod('permissoes', 'Permissões', 'shield'), mod('politicas', 'Políticas', 'book'), mod('auditoria', 'Auditoria', 'search'), mod('riscos', 'Riscos e continuidade', 'shield-alert'), mod('conformidade', 'Conformidade e controles', 'clipboard-check'), mod('portfolio', 'Portfólio estratégico', 'network'), mod('custos', 'Centros de custo', 'calculator'), mod('fornecedoresScore', 'Avaliação de fornecedores', 'clipboard-list'), mod('seguranca', 'Segurança', 'lock'), mod('backup', 'Backup', 'cloud')] },
    ].filter(Boolean);
  }
  const allItems = () => [...MAIN(), ...groups().flatMap((g) => g.items), ...MORE(), ...END()];
  const openState = (() => { try { return JSON.parse(localStorage.getItem('nb.menu')) || {}; } catch { return {}; } })();
  const saveOpen = () => { try { localStorage.setItem('nb.menu', JSON.stringify(openState)); } catch { /* sem armazenamento */ } };
  const main = document.getElementById('main'); const nav = document.getElementById('nav'); const tabbar = document.getElementById('tabbar'); const drawer = document.getElementById('drawer'); const scrim = document.getElementById('scrim');

  // App só do Scup (APK próprio): a mesma conta, só com a IA e o que ela usa.
  const SCUP = /\bScupApp\b/.test(navigator.userAgent);
  const SCUP_PAGES = ['ia', 'discord', 'integracoes', 'conectar', 'modelos', 'imagens', 'config', 'suporte', 'planos'];
  if (SCUP) document.body.classList.add('scup-app');
  const route = () => { const raw = location.hash.replace(/^#\/?/, ''); const parts = raw.split('/'); let name = parts.shift() || 'home'; if (SCUP && !SCUP_PAGES.includes(name)) { name = 'ia'; parts.length = 0; } if (name === 'm' && parts[0] === 'api-keys') { name = 'api-keys'; parts.shift(); } const key = P[name] ? name : 'home'; return { key, param: parts.join('/') || '' }; };
  const go = (r) => { location.hash = '#/' + r; };
  let seq = 0;
  async function render() {
    const { key, param } = route(); const my = ++seq; const ctx = { go, param, rerender: render }; const full = location.hash.replace(/^#\/?/, '') || 'home';
    const scroll = window.scrollY; let node;
    try { node = P[key](ctx); if (node && node.then) node = await node; } catch (e) { console.error(e); node = h('div', { class: 'page' }, h('div', { class: 'panel' }, h('h2', { text: 'Algo deu errado' }), h('p', { class: 'muted', text: 'Não consegui abrir esta tela. Tente de novo.' }))); }
    if (my !== seq) return;
    const item = allItems().find(([r]) => (r || 'home') === full) || allItems().find(([r]) => (r || 'home') === key);
    const title = node.dataset.title || (item && item[1]) || 'Nairbo'; document.getElementById('page-title').textContent = title;
    const area = (groups().find((x) => x.items.some(([r]) => r === key)) || {}).title; document.getElementById('trilha').replaceChildren(...(key === 'home' ? [] : [h('span', { text: area || 'Nairbo' }), h('b', { text: title })])); document.title = (window.I18n ? window.I18n.t(title) : title) + ' | Nairbo';
    try { const g = groups().find((x) => (x.id === 'fin' || x.id === 'rot' || x.id === 'vendas') && x.items.some(([r]) => r === key)); if (g && node.classList && node.classList.contains('page') && !node.querySelector(':scope > .subnav')) node.prepend(h('nav', { class: 'subnav', 'aria-label': g.title }, g.items.map(([r, t]) => h('a', { class: 'subnav-link' + (r === key ? ' on' : ''), href: '#/' + r, 'aria-current': r === key ? 'page' : null, text: t })))); } catch { /* sem subnav */ }
    const same = document.body.dataset.last === full; main.replaceChildren(node); if (!same) node.classList.add('enter'); document.body.dataset.page = key; document.body.classList.remove('pop-open'); buildNav(); window.scrollTo(0, same ? scroll : 0); document.body.dataset.last = full; if (!same) { closeDrawer(); main.focus({ preventScroll: true }); }
  }

  const activeRoute = () => location.hash.replace(/^#\/?/, '') || 'home';
  function link([r, t, ic], cls) {
    const id = r || 'home', cur = activeRoute(), on = cur === id || cur.startsWith(id + '/');
    return h('a', { class: 'nav-link rip-host' + (cls ? ' ' + cls : '') + (on ? ' active' : ''), href: '#/' + r, 'aria-current': on ? 'page' : null, onclick: closeDrawer }, ic === 'spark' ? window.AI.spark('nav-spark') : icon(ic), h('span', { text: t }));
  }
  function folder(id, open, head, body) {
    const d = h('details', { class: 'nav-group' }, head, body); d.open = openState[id] ?? Boolean(open);
    head.addEventListener('click', () => setTimeout(() => { openState[id] = d.open; saveOpen(); }));
    return d;
  }
  const R = window.Rooms; const { avatar, roomIcon } = window.People;
  const badge = (n) => (n ? h('span', { class: 'badge', text: String(n) }) : null);
  // "Criar": o botão de ação principal, no menu e nas telas pequenas.
  function createMenu() {
    const done = (r) => r && render();
    const items = [['users', 'Nova sala', () => R.create(go)], ['spark', 'Conversa com a IA', () => go('ia')], ['list', 'Lançamento', () => window.Actions.newTransaction().then(done)], ['calendar', 'Conta a pagar', () => window.Actions.newBill().then(done)], ['target', 'Meta', () => window.Actions.newGoal().then(done)], ['help', 'Chamado de suporte', () => go('suporte')]];
    let close;
    UI.modal({ title: 'Criar', onOpen: (d, c) => { close = c; }, body: h('div', { class: 'create-grid' }, items.map(([ic, t, run]) => h('button', { type: 'button', class: 'create-item rip-host', onclick: () => { close(null); closeDrawer(); run(); } }, ic === 'spark' ? window.AI.spark('icon') : icon(ic), h('span', { text: t })))) });
  }
  // Conversas recentes com o Scup, no meio do menu.
  const history = h('div', { class: 'nav-hist' });
  let chats = [];
  const paintHistory = () => history.replaceChildren(...(chats.length
    ? [h('h4', { text: 'Conversas' }), ...chats.slice(0, 12).map((c) => h('a', { href: '#/ia/' + c.id, onclick: closeDrawer, text: c.title || 'Conversa' }))]
    : [h('p', { text: 'Suas conversas aparecem aqui' })]));
  const loadHistory = () => UI.api('GET', '/api/ai/chats').then((r) => { chats = r.chats || []; paintHistory(); }).catch(() => {});
  function newChat() {
    try { localStorage.removeItem('nb.ai.pending.' + S.user.id); } catch { /* sem armazenamento */ }
    closeDrawer();
    if (location.hash === '#/ia') render(); else go('ia');
  }
  document.getElementById('side-bell').addEventListener('click', (e) => { e.stopPropagation(); closeDrawer(); setTimeout(() => document.querySelector('.top-actions [aria-label="Avisos"]')?.click(), 450); });
  function buildNav() {
    const cur = activeRoute();
    const counts = { salas: R.invites.length, suporte: R.support };
    const main = (i) => { const a = link(i, 'main'); const b = badge(counts[i[0]]); if (b) a.append(b); return a; };
    const rooms = R.list.slice(0, 8).map((r) => h('a', { class: 'nav-link nav-room rip-host' + (cur.startsWith('sala/' + r.id) ? ' active' : ''), href: '#/sala/' + r.id, onclick: closeDrawer }, roomIcon(r, 'xs'), h('span', { text: r.name })));
    const themeItem = h('button', { type: 'button', class: 'nav-link', onclick: () => UI.setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark') }, icon('moon'), h('span', { text: 'Trocar tema' }));
    const more = folder('tudo', false, h('summary', { class: 'nav-link' }, icon('grid'), h('span', { class: 'grow', text: 'Mais' }), icon('chevron', 'turn')), h('div', { class: 'nav-sub' },
      MAIN().filter(([r]) => r === '' || r === 'ia').map((i) => link(i)),
      h('button', { type: 'button', class: 'nav-link', onclick: createMenu }, icon('plus'), h('span', { text: 'Criar' })),
      h('div', { class: 'nav-block' }, h('p', { class: 'nav-title', text: 'Suas salas' }), rooms, h('button', { type: 'button', class: 'nav-link subtle', onclick: () => { closeDrawer(); R.create(go); } }, icon('plus'), h('span', { text: 'Nova sala' }))),
      groups().map((g) => {
        const has = g.items.some(([r]) => r === cur);
        return folder(g.id, has, h('summary', { class: 'nav-link' }, icon(g.ico), h('span', { class: 'grow', text: g.title }), icon('chevron', 'turn')), h('div', { class: 'nav-sub' }, g.items.map((i) => link(i))));
      }),
      folder('mais', MORE().some(([r]) => r === cur), h('summary', { class: 'nav-link' }, icon('layers'), h('span', { class: 'grow', text: 'Conta e ajuda' }), icon('chevron', 'turn')), h('div', { class: 'nav-sub' }, MORE().map((i) => link(i)))),
      END().map(main), themeItem));
    if (!SCUP) { paintConsole(cur, main, rooms); paintTabs(cur); return; }
    nav.replaceChildren(
      h('div', { class: 'nav-block' }, SCUP ? [main(['integracoes', 'Conectores', 'plug']), main(['modelos', 'Modelos', 'layers']), main(['imagens', 'Criar imagem', 'camera']), main(['discord', 'Discord', 'network']), main(['config', 'Configurações', 'settings']), themeItem] : [MAIN().filter(([r]) => r === 'salas' || r === 'mensagens').map(main), main(['lancamentos', 'Finanças', 'wallet']), main(['integracoes', 'Conectores', 'plug']), more]),
      history,
      h('button', { type: 'button', class: 'side-pill', onclick: newChat }, 'Nova conversa'),
      S.user ? h('a', { class: 'nav-profile', href: '#/config/perfil', onclick: closeDrawer }, avatar(S.user, 'sm'), h('span', { class: 'grow' }, h('b', { text: S.user.name }), h('small', { class: 'muted', text: 'Ver perfil' }))) : '');
    paintHistory();
    paintTabs(cur);
  }
  // Menu no formato de console: seções com título, itens que abrem e rodapé com plano e conta.
  function paintConsole(cur, main, rooms) {
    const all = groups(), by = (id) => all.find((g) => g.id === id);
    const item = (r, t, ic) => main(F_(r)[0] || [r, t, ic]);
    const sub = (id, title, ico, items) => folder('c-' + id, items.some(([r]) => r === cur), h('summary', { class: 'nav-link' }, icon(ico), h('span', { class: 'grow', text: title }), icon('chevron', 'turn')), h('div', { class: 'nav-sub' }, items.map((i) => link(i))));
    const sec = (title, ...kids) => h('div', { class: 'nav-block' }, title ? h('p', { class: 'nav-title', text: title }) : null, ...kids);
    const sales = by('vendas'), extra = all.filter((g) => !['fin', 'criar', 'rot', 'vendas'].includes(g.id));
    nav.replaceChildren(
      sec('', item(''), item('resumo')),
      sec('Dinheiro', item('lancamentos'), item('importar'), item('carteiras'), sub('plan', 'Planejamento', 'target', F_('orcamentos', 'metas', 'contas')), item('relatorios')),
      sec('Criar', item('ia'), sub('estudio', 'Estúdio', 'camera', F_('imagens', 'modelos', 'growth')), sub('rotina', 'Rotina', 'tasks', by('rot').items), item('ferramentas'), sales ? sub('vendas', sales.title, sales.ico, sales.items) : null),
      sec('Pessoas', folder('c-salas', cur.startsWith('sala'), h('summary', { class: 'nav-link' }, icon('users'), h('span', { class: 'grow', text: 'Salas' }), badge(R.invites.length), icon('chevron', 'turn')), h('div', { class: 'nav-sub' }, link(['salas', 'Todas as salas', 'users']), rooms, h('button', { type: 'button', class: 'nav-link', onclick: () => { closeDrawer(); R.create(go); } }, icon('plus'), h('span', { text: 'Nova sala' })))), item('mensagens')),
      sec('Contexto', item('integracoes'), item('discord'), item('bots')),
      extra.length ? sec('Empresa', extra.map((g) => sub(g.id, g.title, g.ico, g.items))) : '',
      sec('', history),
      h('div', { class: 'cons-pe' },
        h('a', { class: 'cons-plano', href: '#/planos', onclick: closeDrawer }, icon('layers'), h('span', { class: 'grow', text: 'Ver planos' }), h('i', { 'aria-hidden': 'true' }, h('b'), h('b'), h('b'))),
        S.user ? h('a', { class: 'nav-profile', href: '#/config/perfil', onclick: closeDrawer }, avatar(S.user, 'sm'), h('span', { class: 'grow' }, h('b', { text: S.user.name }), h('small', { class: 'muted', text: 'Minha conta' }))) : ''));
    paintHistory();
  }
  // Seletor no topo do menu.
  const troca = document.getElementById('troca'), trocaMenu = document.getElementById('troca-menu');
  const setTroca = (open) => { trocaMenu.hidden = !open; troca.setAttribute('aria-expanded', String(open)); };
  troca.addEventListener('click', (e) => {
    e.stopPropagation(); if (!trocaMenu.hidden) { setTroca(false); return; }
    const row = (t, ic, href, extraClass) => h('a', { class: extraClass || '', href, onclick: () => { setTroca(false); closeDrawer(); } }, icon(ic), h('span', { text: t }));
    trocaMenu.replaceChildren(row('Nairbo', 'home', '#/', 'on'), row('Scup', 'spark', '#/ia'), row('Documentação e API', 'file', '/docs'), row('Configurações', 'settings', '#/config'), row('Suporte', 'help', '#/suporte'), row('Setup', 'flag', '#/setup'), S.user && S.user.admin ? row('Setup Admin', 'shield', '#/admin') : '',
      h('button', { type: 'button', onclick: () => { setTroca(false); UI.setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); } }, icon('moon'), h('span', { text: 'Trocar tema' })));
    setTroca(true);
  });
  document.addEventListener('click', () => setTroca(false));
  document.getElementById('side-search').addEventListener('click', () => { closeDrawer(); palette(); });
  function paintTabs(cur) {
    const tabs = [['', 'Início', 'home'], ['ia', 'IA', 'spark'], ['salas', 'Salas', 'users'], ['mensagens', 'Mensagens', 'messages'], ['lancamentos', 'Finanças', 'wallet']];
    tabbar.replaceChildren(...tabs.map(([r, t, ic]) => { const id = r || 'home'; const on = cur === id || cur.startsWith(id + '/') || (r === 'salas' && cur.startsWith('sala/')); return h('a', { class: 'tab rip-host', href: '#/' + r, 'aria-current': on ? 'page' : null }, h('span', { class: 'tab-ico' }, ic === 'spark' ? window.AI.spark('icon') : icon(ic), r === 'salas' ? badge(R.invites.length) : null), h('span', { text: t })); }));
  }
  function openDrawer() { loadHistory(); document.body.classList.add('drawer-open'); document.getElementById('menu-btn')?.setAttribute('aria-expanded', 'true'); }
  function closeDrawer() { document.body.classList.remove('drawer-open'); document.getElementById('menu-btn')?.setAttribute('aria-expanded', 'false'); }
  scrim.addEventListener('click', closeDrawer); document.getElementById('menu-btn').addEventListener('click', openDrawer);

  // Estado de salvamento
  const saveEl = document.getElementById('save-state');
  S.onStatus((s) => { const m = { saved: ['Salvo', 'cloud'], saving: ['Salvando', 'cloud'], offline: ['Sem conexão. Vai salvar quando voltar.', 'alert'], error: ['Erro ao salvar', 'alert'] }[s]; saveEl.dataset.state = s; saveEl.replaceChildren(s === 'saving' ? loader('sm') : icon(m[1]), h('span', { text: m[0] })); saveEl.title = m[0]; });

  // Cabeçalho: busca, todos os apps, avisos, tema e conta.
  function popButton(label, ico, fill) {
    const btn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': label, title: label, 'aria-haspopup': 'true' }, icon(ico));
    const pop = h('div', { class: 'popover', hidden: true });
    const wrap = h('div', { class: 'user-menu' }, btn, pop);
    btn.addEventListener('click', (e) => { e.stopPropagation(); const open = pop.hidden; closePops(); if (open) { pop.hidden = false; fill(pop); } });
    pop.addEventListener('click', (e) => { e.stopPropagation(); if (e.target.closest('a')) closePops(); });
    return { wrap, btn, pop };
  }
  const closePops = () => document.querySelectorAll('.top-actions .popover').forEach((p) => { p.hidden = true; });
  document.addEventListener('click', closePops);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePops(); });
  let bell;
  function paintBell() {
    if (!bell) return;
    bell.btn.querySelector('.badge')?.remove();
    const n = R.invites.length + R.support; if (n) bell.btn.append(badge(n));
  }
  function buildTop() {
    const apps = popButton('Todos os apps', 'grid', (pop) => { pop.className = 'popover apps-pop'; pop.replaceChildren(...[['', 'Início', 'home'], ['ia', 'Scup', 'spark'], ['salas', 'Salas', 'users'], ['lancamentos', 'Lançamentos', 'list'], ['carteiras', 'Carteiras', 'wallet'], ['metas', 'Metas', 'target'], ['tarefas', 'Tarefas', 'tasks'], ['notas', 'Notas', 'note'], ['ferramentas', 'Ferramentas', 'tools'], ['relatorios', 'Relatórios', 'chart'], ['planos', 'Planos', 'layers'], ['suporte', 'Suporte', 'help']].map(([r, t, ic]) => h('a', { class: 'app-tile', href: '#/' + r }, ic === 'spark' ? window.AI.spark('icon') : icon(ic), h('span', { text: t })))); });
    bell = popButton('Avisos', 'bell', (pop) => { pop.className = 'popover notify-pop'; const draw = () => pop.replaceChildren(h('b', { class: 'pop-title', text: 'Avisos' }), R.support ? h('a', { class: 'setup-banner', href: '#/suporte' }, icon('help'), h('span', { text: 'O suporte respondeu seu chamado.' })) : '', window.People.inviteList(go, () => { draw(); paintBell(); })); draw(); R.notifications().then(draw).catch(() => {}); });
    const account = popButton('Menu da conta', 'user', (pop) => pop.replaceChildren(h('div', { class: 'pop-head' }, avatar(S.user, 'lg'), h('b', { class: 'account-name' }, S.user.name, S.user.verified ? h('span', { class: 'verified-mark', title: 'Conta verificada', 'aria-label': 'Conta verificada' }, icon('badge-check')) : null), h('span', { class: 'muted', text: S.user.email || 'Sem e-mail' })),
      h('a', { href: '#/config/perfil' }, icon('camera'), 'Foto e perfil'), h('a', { href: '#/config' }, icon('settings'), 'Configurações'),
      h('button', { type: 'button', onclick: () => { closePops(); S.setPref('hide', !S.data.prefs.hide); render(); } }, icon(S.data.prefs.hide ? 'eyeoff' : 'eye'), S.data.prefs.hide ? 'Mostrar valores' : 'Ocultar valores'),
      h('button', { type: 'button', onclick: async () => { await S.flush(); await UI.api('POST', '/api/auth/logout', {}); location.href = '/'; } }, icon('logout'), 'Sair')));
    const face = () => { account.btn.className = 'ava-btn'; account.btn.replaceChildren(avatar(S.user, 'md')); }; face();
    document.addEventListener('nb:user', () => { face(); buildNav(); });
    document.getElementById('search-pill').addEventListener('click', () => palette());
    document.getElementById('top-actions').replaceChildren(apps.wrap, bell.wrap, UI.themeButton(), account.wrap);
    paintBell();
  }

  // Busca rápida
  function palette() {
    const items = [...allItems().map(([r, t, ic]) => ({ t, ic: ic === 'spark' ? 'message-circle' : ic, go: r })), ...R.list.map((r) => ({ t: r.name, ic: 'users', go: 'sala/' + r.id, sub: 'Sala' })), ...window.TOOLS.map((x) => ({ t: x.title, ic: x.ic, go: 'ferramentas/' + x.id, sub: 'Ferramenta' })),
      { t: 'Novo lançamento', ic: 'plus', run: () => window.Actions.newTransaction().then((r) => r && render()), sub: 'Ação' }, { t: 'Nova carteira', ic: 'wallet', run: () => window.Actions.newWallet().then((r) => r && render()), sub: 'Ação' }, { t: 'Nova conta a pagar', ic: 'calendar', run: () => window.Actions.newBill().then((r) => r && render()), sub: 'Ação' }, { t: 'Nova meta', ic: 'target', run: () => window.Actions.newGoal().then((r) => r && render()), sub: 'Ação' }];
    const input = h('input', { class: 'input', type: 'search', placeholder: 'Ir para uma tela, ferramenta ou ação', 'aria-label': 'Busca rápida' }); const list = h('ul', { class: 'rows palette-list', role: 'listbox' }); let sel = 0; let shown = [];
    let closeFn;
    const draw = () => { const q = input.value.trim().toLowerCase(); shown = items.filter((i) => !q || i.t.toLowerCase().includes(q)).slice(0, 9); sel = Math.min(sel, Math.max(0, shown.length - 1)); list.replaceChildren(...shown.map((i, n) => h('li', { role: 'option', 'aria-selected': String(n === sel) }, h('button', { class: 'tx rip-host' + (n === sel ? ' sel' : ''), type: 'button', onclick: () => pick(i) }, h('span', { class: 'tx-ico' }, icon(i.ic)), h('span', { class: 'tx-main' }, h('b', { text: i.t }), i.sub ? h('span', { class: 'muted', text: i.sub }) : null))))); if (!shown.length) list.append(h('li', { class: 'muted', text: 'Nada encontrado.' })); };
    const pick = (i) => { closeFn(null); if (i.go !== undefined) go(i.go); else i.run(); };
    input.addEventListener('input', () => { sel = 0; draw(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(shown.length - 1, sel + 1); draw(); } else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); } else if (e.key === 'Enter' && shown[sel]) { e.preventDefault(); pick(shown[sel]); } });
    draw(); UI.modal({ title: 'Busca rápida', body: [input, list], onOpen: (d, c) => { closeFn = c; input.focus(); } });
  }
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!document.querySelector('.modal-back')) palette(); } });

  // Ao sincronizar mudanças de outro aparelho, redesenha se não houver janela aberta
  S.on((k) => { if (k === 'merged' && !document.querySelector('.modal-back') && !document.body.dataset.streaming) render(); });
  document.addEventListener('nb:data', () => { buildNav(); paintBell(); });
  window.addEventListener('hashchange', render);

  // Tela que não fecha: confirma a idade antes de abrir o app.
  function ageGate() {
    return new Promise((done) => {
      const note = h('p', { class: 'hint', role: 'alert' }), date = h('input', { class: 'input', type: 'date', 'aria-label': 'Data de nascimento', autocomplete: 'bday' });
      const leave = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Sair', onclick: async () => { await UI.api('POST', '/api/auth/logout').catch(() => {}); location.href = '/entrar'; } });
      const ok = h('button', { class: 'btn btn-primary', type: 'button', text: 'Confirmar', onclick: async () => {
        if (!date.value) { note.textContent = 'Informe a sua data de nascimento.'; return; }
        try { await UI.api('POST', '/api/me/age', { birthDate: date.value }); S.user.adult = true; back.remove(); done(); }
        catch (e) { note.textContent = e.message; if (e.status === 403) { date.remove(); ok.remove(); } }
      } });
      const back = h('div', { class: 'modal-back' }, h('div', { class: 'modal age-gate', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Confirme a sua idade' },
        h('h2', { text: 'Confirme a sua idade' }), h('p', { class: 'muted', text: S.user.underage ? 'A Nairbo é para maiores de 18 anos.' : 'A Nairbo é para maiores de 18 anos. Informe a sua data de nascimento. Ela não fica guardada.' }),
        S.user.underage ? '' : date, note, h('div', { class: 'row-between' }, leave, S.user.underage ? '' : ok)));
      document.body.append(back);
    });
  }

  (async function start() {
    document.getElementById('splash-loader').replaceWith(loader('lg'));
    try { await S.load(); } catch (e) { if (e.status === 401) return; document.getElementById('splash-loader').replaceWith(h('div', { class: 'center-text' }, h('p', { text: 'Não consegui carregar seus dados.' }), UI.h('button', { class: 'btn btn-primary', type: 'button', text: 'Tentar de novo', onclick: () => location.reload() }))); return; }
    if (!S.user.adult) { hideSplash(); await ageGate(); }
    const th = S.data.prefs.theme; if (th === 'light' || th === 'dark') UI.setTheme(th);
    if (window.I18n) window.I18n.setLanguage(S.data.prefs.language || 'pt-BR');
    try { const old = localStorage.getItem('nairbo.plan'); if (old && !S.data.prefs.plan && ['personal', 'business', 'enterprise'].includes(old)) S.setPref('plan', old); } catch { /* ok */ }
    await R.load().catch(() => {});
    try {
      const savedStatus = localStorage.getItem('nb.presence') || 'online';
      await UI.api('POST', '/api/presence', { status: savedStatus });
      setInterval(() => { if (!document.hidden) UI.api('POST', '/api/presence', { status: localStorage.getItem('nb.presence') || 'online' }).catch(() => {}); }, 45000);
    } catch { /* presença é opcional; o app continua funcionando */ }
    buildNav(); buildTop(); await render(); hideSplash();
    if (SCUP) { const brand = document.querySelector('.side-brand span'); if (brand) brand.textContent = 'Scup'; }
    if ('serviceWorker' in navigator) { /* sem modo offline completo nesta versão */ }
  })();
})();
