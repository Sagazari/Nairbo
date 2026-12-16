/* Estrutura do app: menu, rotas, busca rápida (Ctrl+K), estado de salvamento. */
(function () {
  const { h, icon, loader, hideSplash } = UI; const F = NB; const S = window.Store; const P = window.Pages;
  const mod = (k, t, ic) => ['m/' + k, t, ic];
  const FIXED = [['ia', 'Nairbo IA', 'spark'], ['', 'Início', 'home'], ['lancamentos', 'Lançamentos', 'list'], ['carteiras', 'Carteiras', 'wallet'], ['orcamentos', 'Orçamentos', 'pie'], ['metas', 'Metas', 'target'], ['contas', 'Contas a pagar', 'calendar'], ['relatorios', 'Relatórios', 'chart'], ['tarefas', 'Tarefas', 'tasks'], ['notas', 'Notas', 'note'], ['habitos', 'Hábitos', 'habit'], ['compras', 'Compras', 'cart'], ['foco', 'Foco', 'timer'], ['ferramentas', 'Ferramentas', 'tools'], ['salas', 'Todas as salas', 'layers'], ['planos', 'Planos', 'layers'], ['setup', 'Setup', 'flag'], ['config', 'Configurações', 'settings']];
  const F_ = (...ids) => ids.map((id) => FIXED.find((x) => x[0] === id));
  const plan = () => S.data.prefs.plan || 'personal';
  // Categorias do menu. `open` = começa aberta.
  function groups() {
    const p = plan(), biz = p !== 'personal', ent = p === 'enterprise';
    return [
      { id: 'ia', title: 'IA', open: true, items: F_('ia') },
      { id: 'inicio', title: 'Início', open: true, items: F_('') },
      { id: 'salas', title: 'Organizações', open: true, items: [['organizacoes', 'Todas as organizações', 'building']] },
      { id: 'organizacao', title: 'Empresa', open: true, items: [['convites','Convites','mail'],['suporte','Suporte','life-buoy']] },
      { id: 'fin', title: 'Finanças', items: F_('lancamentos', 'carteiras', 'orcamentos', 'metas', 'contas', 'relatorios') },
      { id: 'rot', title: 'Rotina', items: F_('tarefas', 'notas', 'habitos', 'compras', 'foco') },
      biz && { id: 'equipe', title: 'Equipe', items: [mod('membros', 'Membros', 'users'), mod('departamentos', 'Departamentos', 'network'), mod('projetos', 'Projetos', 'briefcase'), mod('calendario', 'Calendário', 'calendar'), mod('aprovacoes', 'Aprovações', 'clipboard')] },
      biz && { id: 'com', title: 'Comercial', items: [mod('crm', 'CRM e clientes', 'contact'), mod('fornecedores', 'Fornecedores', 'truck'), mod('estoque', 'Estoque e produtos', 'package')] },
      biz && { id: 'auto', title: 'Automação', items: [mod('automacoes', 'Automações', 'workflow'), mod('webhooks', 'Webhooks', 'plug'), mod('integracoes', 'Integrações', 'plug')] },
      ent && { id: 'adm', title: 'Administração', items: [mod('filiais', 'Empresas e filiais', 'building'), mod('permissoes', 'Permissões', 'shield'), mod('politicas', 'Políticas', 'book'), mod('auditoria', 'Auditoria', 'search'), mod('analises', 'Análises', 'chart'), mod('seguranca', 'Segurança', 'lock'), mod('backup', 'Backup', 'cloud')] },
      { id: 'mais', title: 'Mais', open: true, items: F_('ferramentas', 'planos', 'setup', 'config') },
    ].filter(Boolean);
  }
  const allItems = () => [...groups().flatMap((g) => g.items || []), ...F_('salas')];
  const openState = (() => { try { return JSON.parse(localStorage.getItem('nb.menu')) || {}; } catch { return {}; } })();
  const saveOpen = () => { try { localStorage.setItem('nb.menu', JSON.stringify(openState)); } catch { /* sem armazenamento */ } };
  const main = document.getElementById('main'); const nav = document.getElementById('nav'); const tabbar = document.getElementById('tabbar'); const drawer = document.getElementById('drawer'); const scrim = document.getElementById('scrim');

  const route = () => { const raw = location.hash.replace(/^#\/?/, ''); const [name, ...rest] = raw.split('/'); const key = name || 'home'; return { key: P[key] ? key : 'home', param: rest.join('/') || '' }; };
  const go = (r) => { location.hash = '#/' + r; };
  let seq = 0;
  async function render() {
    const { key, param } = route(); const my = ++seq; const ctx = { go, param, rerender: render }; const full = location.hash.replace(/^#\/?/, '') || 'home';
    const scroll = window.scrollY; let node;
    try { node = P[key](ctx); if (node && node.then) node = await node; } catch (e) { console.error(e); node = h('div', { class: 'page' }, h('div', { class: 'panel' }, h('h2', { text: 'Algo deu errado' }), h('p', { class: 'muted', text: 'Não consegui abrir esta tela. Tente de novo.' }))); }
    if (my !== seq) return;
    const item = allItems().find(([r]) => (r || 'home') === full) || allItems().find(([r]) => (r || 'home') === key);
    const title = node.dataset.title || (item && item[1]) || 'Nairbo'; document.getElementById('page-title').textContent = title; document.title = title + ' | Nairbo';
    const same = document.body.dataset.last === full; main.replaceChildren(node); if (!same) node.classList.add('enter'); document.body.dataset.page = key; buildNav(); window.scrollTo(0, same ? scroll : 0); document.body.dataset.last = full; if (!same) { closeDrawer(); main.focus({ preventScroll: true }); }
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
  function roomLinks() {
    const cur = activeRoute();
    return [...S.data.rooms.map((r) => {
      const chans = window.WS.channelsOf(r.id); const here = cur.startsWith('sala/' + r.id);
      const dot = h('i', { class: 'dot' }); dot.style.background = S.COLORS[r.color] || S.COLORS.orange;
      return folder('room-' + r.id, here, h('summary', { class: 'nav-link room-head' }, dot, h('span', { text: r.name })), h('div', { class: 'nav-sub' }, chans.map((c) => link([`sala/${r.id}/${c.id}`, c.name, window.WS.KINDS[c.kind][1]])), link(['sala/' + r.id, 'Abrir sala', 'chevron'], 'subtle')));
    }), link(['salas', 'Todas as salas', 'layers']), h('button', { type: 'button', class: 'nav-link subtle', onclick: () => { closeDrawer(); window.WS.newRoom(go); } }, icon('plus'), h('span', { text: 'Nova sala' }))];
  }
  function buildNav() {
    const cur = activeRoute();
    nav.replaceChildren(...groups().map((g) => {
      const has = (g.items || []).some(([r]) => (r || 'home') === cur);
      return folder(g.id, g.open || has, h('summary', { class: 'nav-title' }, h('span', { text: g.title }), icon('chevron')), h('div', {}, g.rooms ? roomLinks() : g.items.map((i) => link(i))));
    }));
    const tabs = [['', 'Início', 'home'], ['ia', 'IA', 'spark'], ['salas', 'Salas', 'users'], ['lancamentos', 'Finanças', 'wallet']];
    tabbar.replaceChildren(...tabs.map(([r, t, ic]) => { const id = r || 'home'; const on = cur === id || cur.startsWith(id + '/') || (r === 'salas' && cur.startsWith('sala/')); return h('a', { class: 'tab rip-host' + (on ? ' active' : ''), href: '#/' + r }, ic === 'spark' ? window.AI.spark('icon') : icon(ic), h('span', { text: t })); }), h('button', { class: 'tab rip-host', type: 'button', 'aria-label': 'Abrir menu', onclick: () => openDrawer() }, icon('menu'), h('span', { text: 'Menu' })));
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
    const menu = h('div', { class: 'user-menu' }, h('button', { class: 'avatar', type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': 'Menu da conta' }, u.avatar ? h('img', { src: u.avatar, alt: '' }) : initials));
    const pop = h('div', { class: 'popover', role: 'menu', hidden: true }, h('div', { class: 'pop-head' }, h('b', { text: u.name }), h('span', { class: 'muted', text: u.email || 'Sem e-mail' })), h('a', { role: 'menuitem', href: '#/config', onclick: () => { pop.hidden = true; } }, icon('settings'), 'Configurações'), h('button', { role: 'menuitem', type: 'button', onclick: async () => { await S.flush(); await UI.api('POST', '/api/auth/logout', {}); location.href = '/'; } }, icon('logout'), 'Sair'));
    menu.append(pop); const btn = menu.querySelector('.avatar'); btn.addEventListener('click', (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', String(!pop.hidden)); }); document.addEventListener('click', () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); });
    document.addEventListener('nb:user', () => { const a=menu.querySelector('.avatar'); a.replaceChildren(S.user.avatar ? h('img', { src: S.user.avatar, alt: '' }) : document.createTextNode(S.user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase())); pop.querySelector('b').textContent = S.user.name; });
    document.getElementById('top-actions').replaceChildren(h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Busca rápida (Ctrl+K)', title: 'Busca rápida (Ctrl+K)', onclick: () => palette() }, icon('search')), hide, UI.themeButton(), menu);
  }

  // Busca rápida
  function palette() {
    const items = [...allItems().map(([r, t, ic]) => ({ t, ic: ic === 'spark' ? 'message-circle' : ic, go: r })), ...S.data.rooms.map((r) => ({ t: r.name, ic: 'users', go: 'sala/' + r.id, sub: 'Sala' })), ...window.TOOLS.map((x) => ({ t: x.title, ic: x.ic, go: 'ferramentas/' + x.id, sub: 'Ferramenta' })),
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
  document.addEventListener('nb:data', () => buildNav());
  window.addEventListener('hashchange', render);

  (async function start() {
    document.getElementById('splash-loader').replaceWith(loader('lg'));
    try { await S.load(); } catch (e) { if (e.status === 401) return; document.getElementById('splash-loader').replaceWith(h('div', { class: 'center-text' }, h('p', { text: 'Não consegui carregar seus dados.' }), UI.h('button', { class: 'btn btn-primary', type: 'button', text: 'Tentar de novo', onclick: () => location.reload() }))); return; }
    const th = S.data.prefs.theme; if (th === 'light' || th === 'dark') UI.setTheme(th);
    try { const old = localStorage.getItem('nairbo.plan'); if (old && !S.data.prefs.plan && ['personal', 'business', 'enterprise'].includes(old)) S.setPref('plan', old); } catch { /* ok */ }
    buildNav(); buildTop(); await render(); hideSplash();
    if ('serviceWorker' in navigator) { /* sem modo offline completo nesta versão */ }
  })();
})();
