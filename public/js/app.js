/* Estrutura do app: menu, rotas, busca rápida (Ctrl+K), estado de salvamento. */
(function () {
  const { h, icon, loader, hideSplash } = UI; const F = NB; const S = window.Store; const P = window.Pages;
  const selectedPlan = (() => { try { return localStorage.getItem('nairbo.plan') || 'personal'; } catch { return 'personal'; } })();
  const businessMenu = [
    ['workspace/team','Equipe Team','users','workspace'], ['workspace/chats','Chats','message-circle','workspace'],
    ['workspace/rooms','Salas','messages-square','workspace'], ['workspace/channels','Categorias e canais','folder-tree','workspace'], ['workspace/departments','Departamentos','network','workspace'],
    ['workspace/projects','Projetos','briefcase-business','workspace'], ['workspace/calendar','Calendário da equipe','calendar-days','workspace'],
    ['workspace/approvals','Aprovações','clipboard-check','workspace'], ['workspace/crm','CRM e clientes','contact-round','workspace'],
    ['workspace/suppliers','Fornecedores e compras','truck','workspace'], ['workspace/inventory','Estoque e produtos','package','workspace'],
    ['workspace/automations','Automações','workflow','workspace'], ['workspace/webhooks','Webhooks e eventos','webhook','workspace'],
    ['workspace/integrations','Integrações','plug','workspace'], ['workspace/api','API e chaves','key-round','workspace']
  ];
  const enterpriseMenu = [
    ['workspace/companies','Empresas e filiais','building-2','workspace'], ['workspace/permissions','Permissões avançadas','shield-check','workspace'],
    ['workspace/audit','Auditoria e atividades','file-search','workspace'], ['workspace/security','Segurança e SSO','lock-keyhole','workspace'],
    ['workspace/policies','Políticas e governança','scale','workspace'], ['workspace/automation-center','Central de automações','workflow','workspace'],
    ['workspace/analytics','Análises executivas','chart-no-axes-combined','workspace'], ['workspace/backup','Backup e continuidade','database-backup','workspace']
  ];
  const orgItems = [['workspace','Visão geral','layout-dashboard','workspace'], ...(selectedPlan === 'business' || selectedPlan === 'enterprise' ? businessMenu : []), ...(selectedPlan === 'enterprise' ? enterpriseMenu : []), ['planos','Planos','layers','planos']];
  const NAV = [
    { group: null, items: [['', 'Início', 'home', 'home']] },
    { group: 'Finanças', items: [['lancamentos', 'Lançamentos', 'list', 'lancamentos'], ['carteiras', 'Carteiras', 'wallet', 'carteiras'], ['orcamentos', 'Orçamentos', 'pie', 'orcamentos'], ['metas', 'Metas', 'target', 'metas'], ['contas', 'Contas a pagar', 'calendar', 'contas'], ['relatorios', 'Relatórios', 'chart', 'relatorios']] },
    { group: 'Rotina', items: [['tarefas', 'Tarefas', 'tasks', 'tarefas'], ['notas', 'Notas', 'note', 'notas'], ['habitos', 'Hábitos', 'habit', 'habitos'], ['compras', 'Compras', 'cart', 'compras'], ['foco', 'Foco', 'timer', 'foco']] },
    { group: selectedPlan === 'personal' ? 'Organização pessoal' : 'Empresa e equipe', items: orgItems },
    { group: 'Mais', items: [['ferramentas', 'Ferramentas', 'tools', 'ferramentas'], ['config', 'Configurações', 'settings', 'config']] },
  ];
  const ALL = NAV.flatMap((g) => g.items); const TITLES = Object.fromEntries(ALL.map(([r, t]) => [String(r).split('/')[0] || 'home', t]));
  const main = document.getElementById('main'); const nav = document.getElementById('nav'); const tabbar = document.getElementById('tabbar'); const drawer = document.getElementById('drawer'); const scrim = document.getElementById('scrim');

  const route = () => { const raw = location.hash.replace(/^#\/?/, ''); const [name, ...rest] = raw.split('/'); const key = name || 'home'; return { key: P[key] ? key : 'home', param: rest.join('/') || '' }; };
  const go = (r) => { location.hash = '#/' + r; };
  let seq = 0;
  async function render() {
    const { key, param } = route(); const my = ++seq; const ctx = { go, param, rerender: render }; const routeId = key === 'workspace' && param ? key + '/' + param : key;
    document.querySelectorAll('[data-route]').forEach((a) => { const on = a.dataset.route === routeId || (key === 'home' && a.dataset.route === 'home');  a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const navTitle = ALL.find(([r]) => (r || 'home') === routeId)?.[1]; const pageTitle = navTitle || TITLES[key] || 'Nairbo'; document.getElementById('page-title').textContent = pageTitle; document.title = pageTitle + ' | Nairbo';
    const scroll = window.scrollY; let node;
    try { node = P[key](ctx); if (node && node.then) node = await node; } catch (e) { console.error(e); node = h('div', { class: 'page' }, h('div', { class: 'panel' }, h('h2', { text: 'Algo deu errado' }), h('p', { class: 'muted', text: 'Não consegui abrir esta tela. Tente de novo.' }))); }
    if (my !== seq) return; main.replaceChildren(node); node.classList.add('enter'); if (route().key === key && scroll && document.body.dataset.last === key) window.scrollTo(0, scroll); else window.scrollTo(0, 0); document.body.dataset.last = key; closeDrawer(); main.focus({ preventScroll: true });
  }

  function buildNav() {
    nav.replaceChildren(...NAV.map((g) => h('div', { class: 'nav-group' }, g.group ? h('p', { class: 'nav-title', text: g.group }) : null, ...g.items.map(([r, t, ic, d]) => h('a', { class: 'nav-link rip-host', href: '#/' + r, 'data-route': (r || 'home'), title: t }, icon(ic), h('span', { text: t }))))));
    const tabs = [['', 'Início', 'home', 'home'], ['lancamentos', 'Finanças', 'wallet', 'lancamentos'], ['tarefas', 'Rotina', 'tasks', 'tarefas'], ['ferramentas', 'Ferramentas', 'tools', 'ferramentas']];
    tabbar.replaceChildren(...tabs.map(([r, t, ic, d]) => h('a', { class: 'tab rip-host', href: '#/' + r, 'data-route': (r || 'home') }, icon(ic), h('span', { text: t }))), h('button', { class: 'tab rip-host', type: 'button', 'aria-label': 'Abrir menu', onclick: () => openDrawer() }, icon('menu'), h('span', { text: 'Menu' })));
  }
  function openDrawer() { document.body.classList.add('drawer-open'); }
  function closeDrawer() { document.body.classList.remove('drawer-open'); }
  scrim.addEventListener('click', closeDrawer); document.getElementById('menu-btn').addEventListener('click', openDrawer);

  // Estado de salvamento
  const saveEl = document.getElementById('save-state');
  S.onStatus((s) => { const m = { saved: ['Salvo', 'cloud'], saving: ['Salvando', 'cloud'], offline: ['Sem conexão. Vai salvar quando voltar.', 'alert'], error: ['Erro ao salvar', 'alert'] }[s]; saveEl.dataset.state = s; saveEl.replaceChildren(s === 'saving' ? loader('sm') : icon(m[1]), h('span', { text: m[0] })); saveEl.title = m[0]; });

  // Cabeçalho
  function buildTop() {
    const u = S.user; const initials = u.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
    const hide = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Ocultar ou mostrar valores', onclick: () => { S.setPref('hide', !S.data.prefs.hide); paintHide(); render(); } }); const paintHide = () => hide.replaceChildren(icon(S.data.prefs.hide ? 'eyeoff' : 'eye')); paintHide();
    const menu = h('div', { class: 'user-menu' }, h('button', { class: 'avatar', type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': 'Menu da conta' }, initials));
    const pop = h('div', { class: 'popover', role: 'menu', hidden: true }, h('div', { class: 'pop-head' }, h('b', { text: u.name }), h('span', { class: 'muted', text: u.email || 'Sem e-mail' })), h('a', { role: 'menuitem', href: '#/config', onclick: () => { pop.hidden = true; } }, icon('settings'), 'Configurações'), h('button', { role: 'menuitem', type: 'button', onclick: async () => { await S.flush(); await UI.api('POST', '/api/auth/logout', {}); location.href = '/'; } }, icon('logout'), 'Sair'));
    menu.append(pop); const btn = menu.querySelector('.avatar'); btn.addEventListener('click', (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', String(!pop.hidden)); }); document.addEventListener('click', () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); });
    document.addEventListener('nb:user', () => { menu.querySelector('.avatar').textContent = S.user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase(); pop.querySelector('b').textContent = S.user.name; });
    document.getElementById('top-actions').replaceChildren(h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Busca rápida (Ctrl+K)', title: 'Busca rápida (Ctrl+K)', onclick: () => palette() }, icon('search')), hide, UI.themeButton(), menu);
  }

  // Busca rápida
  function palette() {
    const items = [...ALL.map(([r, t, ic]) => ({ t, ic, go: r })), ...window.TOOLS.map((x) => ({ t: x.title, ic: x.ic, go: 'ferramentas/' + x.id, sub: 'Ferramenta' })),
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
  S.on((k) => { if (k === 'merged' && !document.querySelector('.modal-back')) render(); });
  window.addEventListener('hashchange', render);

  (async function start() {
    document.getElementById('splash-loader').replaceWith(loader('lg'));
    try { await S.load(); } catch (e) { if (e.status === 401) return; document.getElementById('splash-loader').replaceWith(h('div', { class: 'center-text' }, h('p', { text: 'Não consegui carregar seus dados.' }), UI.h('button', { class: 'btn btn-primary', type: 'button', text: 'Tentar de novo', onclick: () => location.reload() }))); return; }
    const th = S.data.prefs.theme; if (th === 'light' || th === 'dark') UI.setTheme(th);
    buildNav(); buildTop(); await render(); hideSplash();
    if ('serviceWorker' in navigator) { /* sem modo offline completo nesta versão */ }
  })();
})();
