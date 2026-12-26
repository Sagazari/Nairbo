/* Conectores manuais: mesma cara dos prontos (ícone, nome, seta) e edição ao tocar. */
(function () {
  const { h, icon, toast, confirmBox } = UI;
  const P = window.Pages, S = window.Store;
  const KEY = 'manualConnectors';
  // Programas que já vêm prontos para adicionar. "rustudio" é o app de Android; "roblox" usa a ponte local.
  const PRESETS = {
    rustudio: { name: 'Rustudio', url: 'http://127.0.0.1:44755/mcp', icon: 'rustudio.png', desc: 'Ligue o app Rustudio do seu celular.' },
    roblox: { name: 'Roblox Studio', url: 'http://127.0.0.1:47831', icon: 'robloxstudio', desc: 'Ligue o Roblox Studio do seu computador.' },
  };
  // Itens salvos antes usavam "rustudio" para a ponte do Roblox Studio.
  const kindOf = (c) => (c.kind === 'rustudio' && /:47831/.test(c.url) ? 'roblox' : c.kind);
  const read = () => (Array.isArray(S.data.prefs?.[KEY]) ? S.data.prefs[KEY] : []);
  const save = async (items) => { S.setPref(KEY, items); await S.flush(); };
  const ICONS = [['rustudio.png', 'Rustudio'], ['robloxstudio', 'Roblox Studio'], ['', 'Iniciais'], ['notion', 'Notion'], ['slack', 'Slack'], ['shopify', 'Shopify'], ['telegram', 'Telegram'], ['zapier', 'Zapier'], ['whatsapp', 'WhatsApp'], ['youtube', 'YouTube']];
  const logoOf = (c) => c.icon ?? PRESETS[kindOf(c)]?.icon ?? '';
  // O token nunca vai para a conta: fica só nesta aba, até fechar.
  const tokenKey = (id) => 'nb.mc.' + id;
  const getToken = (id) => { try { return sessionStorage.getItem(tokenKey(id)) || ''; } catch { return ''; } };
  const setToken = (id, v) => { try { sessionStorage.setItem(tokenKey(id), v); } catch { /* sem armazenamento */ } };

  function list(brand) {
    const items = read();
    const row = (href, c, desc) => h('a', { class: 'cn-item', href },
      brand({ name: c.name, logo: logoOf(c), color: '#00A2FF' }),
      h('span', { class: 'cn-item-main' }, h('span', { class: 'cn-item-title' }, h('b', { text: c.name })), h('span', { class: 'cn-item-desc', text: desc })),
      icon('chevron-right', 'cn-chevron'));
    const rows = items.map((c) => row('#/conectar/manual-' + c.id, c, (c.enabled === false ? 'Pausado · ' : '') + c.url));
    rows.unshift(...Object.entries(PRESETS).filter(([kind]) => !items.some((c) => kindOf(c) === kind))
      .map(([kind, p]) => row('#/conectar/manual-' + kind, { ...p, kind }, p.desc)));
    rows.push(h('a', { class: 'cn-item mc-add', href: '#/conectar/manual-novo' },
      h('span', { class: 'cn-brand' }, icon('plus')),
      h('span', { class: 'cn-item-main' }, h('span', { class: 'cn-item-title' }, h('b', { text: 'Adicionar conector' })), h('span', { class: 'cn-item-desc', text: 'Qualquer servidor HTTP ou MCP que você controle.' })),
      icon('chevron-right', 'cn-chevron')));
    return rows;
  }

  // O Rustudio fala MCP direto. O token vai no endereço porque é o que ele aceita na checagem do navegador.
  async function testRustudio(address, token) {
    if (!token) return 'Cole o token do painel MCP do Rustudio.';
    const call = (method, params) => fetch(address + '/' + encodeURIComponent(token), {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(15000),
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: method, method, params }),
    });
    const res = await call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'nairbo', version: '1.0.0' } });
    if (res.status === 401 || res.status === 403) return 'O Rustudio recusou o token. Copie de novo.';
    if (!res.ok || !(await res.json()).result) return 'O Rustudio respondeu com erro (' + res.status + ').';
    return 'Conectou. O Rustudio respondeu.';
  }

  function detail(param, brand, header) {
    const saved = read().find((c) => 'manual-' + c.id === param);
    const preset = saved ? kindOf(saved) : param.slice('manual-'.length);
    const base = PRESETS[preset];
    const c = saved ? { ...saved, kind: preset } : { id: 'mc_' + Date.now().toString(36), name: base?.name || '', url: base?.url || '', kind: base ? preset : 'http', icon: base?.icon || '', enabled: true };
    const field = (label, el, hint) => h('label', { class: 'mc-field' }, h('span', { class: 'mc-label', text: label }), el, hint ? h('small', { class: 'mc-hint', text: hint }) : null);
    const input = (placeholder, value, type = 'text') => { const el = h('input', { class: 'input', type, placeholder, autocomplete: 'off' }); el.value = value; return el; };
    const select = (options, value) => { const el = h('select', { class: 'input' }, options.map(([v, t]) => h('option', { value: v, text: t }))); el.value = value; return el; };
    const name = input('Nome do conector', c.name), url = input('http://127.0.0.1:porta', c.url, 'url'), token = input('Cole o token', getToken(c.id), 'password');
    const kind = select([['rustudio', 'Rustudio (app)'], ['roblox', 'Roblox Studio (ponte local)'], ['http', 'Servidor HTTP personalizado']], c.kind);
    const pic = select(ICONS, logoOf(c));
    const on = h('input', { type: 'checkbox' }); on.checked = c.enabled !== false;
    const head = h('div', { class: 'cn-provider-head' });
    const paint = () => head.replaceChildren(brand({ name: name.value || 'Novo conector', logo: pic.value, color: '#00A2FF' }, true), h('div', { class: 'cn-provider-title' }, h('h2', { text: name.value || 'Novo conector' })));
    name.addEventListener('input', paint); pic.addEventListener('change', paint); paint();
    const status = h('p', { class: 'mc-status', role: 'status' });
    const test = h('button', { type: 'button', class: 'mc-secondary', text: 'Testar conexão', onclick: async () => {
      status.textContent = 'Testando…';
      const address = url.value.trim().replace(/\/$/, '');
      try {
        if (kind.value === 'rustudio') { status.textContent = await testRustudio(address, token.value.trim()); return; }
        const res = await fetch(address + '/health', { cache: 'no-store' }); if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json().catch(() => ({}));
        status.textContent = data.rustudio === false ? 'A ponte respondeu, mas não conseguiu abrir o Roblox Studio.' : 'Conectou. A ponte respondeu.';
      } catch { status.textContent = 'Não conectou. Confira se o programa está aberto neste mesmo aparelho e se o endereço está certo.'; }
    } });
    const store = h('button', { type: 'button', class: 'mc-primary', text: 'Salvar', onclick: async () => {
      const n = name.value.trim(), u = url.value.trim();
      if (!n || !u) { status.textContent = 'Informe um nome e um endereço.'; return; }
      try { if (!/^https?:$/.test(new URL(u).protocol)) throw new Error(); } catch { status.textContent = 'Endereço inválido.'; return; }
      const next = { ...c, name: n, url: u, kind: kind.value, icon: pic.value, enabled: on.checked };
      try {
        await save(saved ? read().map((x) => (x.id === c.id ? next : x)) : [...read(), next]);
        setToken(c.id, token.value); toast('Conector salvo.'); location.hash = '#/integracoes/manual';
      } catch (e) { status.textContent = e.message || 'Falha ao salvar.'; }
    } });
    const remove = saved ? h('button', { type: 'button', class: 'mc-secondary mc-remove', text: 'Remover conector', onclick: async () => {
      if (!(await confirmBox('Remover conector', 'Isso apaga esta configuração.', 'Remover', true))) return;
      await save(read().filter((x) => x.id !== c.id)); location.hash = '#/integracoes/manual';
    } }) : null;
    const code = (t) => h('code', { class: 'mc-code', text: t });
    const GUIDES = {
      rustudio: [['Abra o Rustudio e toque em MCP, na barra de cima.', 'Deixe o servidor ligado e copie o token.', 'Confira a porta no painel. Se não for 44755, troque no Endereço acima.', 'Abra a Nairbo no Chrome do mesmo celular, de preferência em tela dividida com o Rustudio, cole o token e toque em Testar conexão.'],
        'Por enquanto o conector só testa a conexão: o Scup ainda não mexe no seu jogo.'],
      roblox: [['No Roblox Studio, abra o Assistant, toque em … › Manage MCP Servers e ligue “Enable Studio as MCP server”.', 'Instale o Node.js 22 e baixe o projeto da Nairbo.', ['Na pasta do projeto, rode: ', code('node tools/roblox-bridge.cjs')], 'Copie o token que aparecer, cole no campo acima e teste.'],
        'Por enquanto o conector só testa a conexão: o Scup ainda não mexe no seu jogo. Só funciona no computador onde o Roblox Studio está aberto.'],
    };
    const [steps, warning] = GUIDES[c.kind] || [];
    const guide = steps ? h('section', { class: 'mc-guide' },
      h('h3', { class: 'cn-section-title', text: 'Como configurar' }),
      h('ol', {}, steps.map((t) => h('li', {}, t))),
      h('p', { class: 'mc-warning', text: warning })) : null;
    const root = h('div', { class: 'page cn-detail-page' }, header('Editar conector', '#/integracoes/manual'),
      h('section', { class: 'cn-detail-content' }, head,
        h('div', { class: 'mc-form' }, field('Nome', name), field('Ícone', pic), field('Tipo', kind), field('Endereço', url, base ? 'Deixe como está se não mudou a porta.' : ''), field('Token de acesso', token, 'Fica só nesta aba. Não é salvo na conta.'),
          h('label', { class: 'mc-check' }, on, h('span', { text: 'Conector ativo' })), h('div', { class: 'mc-row' }, test, store), status, remove),
        guide));
    root.dataset.title = c.name || 'Novo conector';
    return root;
  }
  window.ManualConnectors = { list, detail };
})();
