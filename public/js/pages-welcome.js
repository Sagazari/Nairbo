/* Boas-vindas (uma pergunta por tela, depois de criar a conta) e os blocos do Início: ferramentas, recentes e novidades. */
(function () {
  const { h, icon } = UI; const S = window.Store; const P = window.Pages;

  const QUESTIONS = [
    { key: 'source', title: 'Como você conheceu a Nairbo?', options: [['tiktok', 'TikTok', 'spark'], ['instagram', 'Instagram', 'camera'], ['youtube', 'YouTube', 'activity'], ['amigo', 'Um amigo', 'users'], ['busca', 'Busca na internet', 'search'], ['outro', 'Outro lugar', 'more']] },
    { key: 'role', title: 'O que combina mais com você?', options: [['Negócio próprio', 'Tenho um negócio', 'briefcase'], ['Criador de jogos', 'Crio jogos no Roblox', 'sparkles'], ['Criador de conteúdo', 'Crio conteúdo', 'megaphone'], ['Estudante', 'Estudo', 'book'], ['Trabalho em equipe', 'Trabalho em equipe', 'users'], ['Uso pessoal', 'Uso pessoal', 'home']] },
    { key: 'first', title: 'O que você quer fazer primeiro?', options: [['ia', 'Conversar com o Scup', 'spark'], ['integracoes', 'Ligar o Scup ao Rustudio', 'plug'], ['salas', 'Criar uma sala', 'users'], ['lancamentos', 'Organizar o dinheiro', 'wallet']] }
  ];

  let step = 0; let answers = {};
  P['boas-vindas'] = (ctx) => {
    const q = QUESTIONS[step];
    const leave = (to) => {
      const extra = {};
      if (answers.source) extra.source = answers.source;
      if (answers.role) extra.role = answers.role;
      S.data.setup = { ...S.data.setup, ...extra, done: true, u: Date.now() }; S.touch();
      step = 0; answers = {}; ctx.go(to);
    };
    const pick = (value) => {
      answers[q.key] = value;
      if (step === QUESTIONS.length - 1) return leave(value);
      step++; ctx.rerender();
    };
    const bar = h('div', { class: 'wl-bar', role: 'progressbar', 'aria-valuemin': '1', 'aria-valuemax': String(QUESTIONS.length), 'aria-valuenow': String(step + 1) }, QUESTIONS.map((_, i) => h('i', { class: i <= step ? 'on' : '' })));
    return h('div', { class: 'welcome', 'data-title': 'Boas-vindas' },
      h('div', { class: 'wl-top' },
        step ? h('button', { type: 'button', class: 'wl-link', onclick: () => { step--; ctx.rerender(); } }, 'Voltar') : h('span'),
        h('button', { type: 'button', class: 'wl-link', onclick: () => leave('home') }, 'Pular')),
      bar,
      h('h1', { text: q.title }),
      h('div', { class: 'wl-options' }, q.options.map(([value, label, ic], i) => {
        const b = h('button', { type: 'button', class: 'wl-option rip-host', onclick: () => pick(value) }, h('span', { class: 'wl-ico' }, ic === 'spark' ? window.AI.spark() : icon(ic)), h('b', { text: label }), icon('chevron'));
        b.style.setProperty('--i', i);
        return b;
      })));
  };

  const TOOLS = [
    ['ia', 'Scup', 'Pergunte e crie', 'scup'], ['integracoes', 'Rustudio', 'Jogos com o Scup', 'rus'], ['salas', 'Salas', 'Equipe e chamadas', 'salas'],
    ['lancamentos', 'Finanças', 'Entradas e saídas', 'fin'], ['imagens', 'Criar imagem', 'A partir de um texto', 'linhas'], ['tarefas', 'Rotina', 'Tarefas do dia', 'rot']
  ];
  const tools = () => h('section', { class: 'wl-sec', 'aria-label': 'Ferramentas' },
    h('h2', { text: 'Ferramentas' }),
    h('div', { class: 'wl-tools' }, TOOLS.map(([route, title, sub, art]) => h('a', { class: 'wl-tool rip-host', href: '#/' + route },
      h('img', { src: '/assets/art/' + art + '.webp', alt: '', loading: 'lazy' }),
      h('span', {}, h('b', { text: title }), h('small', { text: sub }))))));

  function recent() {
    const list = h('div', { class: 'wl-recent' });
    const empty = () => list.replaceChildren(h('div', { class: 'wl-empty' }, window.AI.spark(), h('b', { text: 'Nada por aqui ainda' }), h('p', { text: 'Suas conversas com o Scup aparecem aqui.' }), h('a', { class: 'wl-cta rip-host', href: '#/ia', text: 'Começar' })));
    UI.api('GET', '/api/ai/chats').then((r) => {
      const chats = (r.chats || []).slice(0, 4);
      if (!chats.length) return empty();
      list.replaceChildren(...chats.map((c) => h('a', { class: 'wl-row rip-host', href: '#/ia/' + c.id }, icon('message-circle'), h('span', { text: c.title || 'Conversa' }), icon('chevron'))));
    }).catch(empty);
    return h('section', { class: 'wl-sec', 'aria-label': 'Recentes' }, h('h2', { text: 'Recentes' }), list);
  }

  const NEWS_KEY = 'nb.news.lixeira';
  function news() {
    try { if (localStorage.getItem(NEWS_KEY)) return null; } catch { /* sem armazenamento */ }
    const card = h('section', { class: 'wl-news', 'aria-label': 'Novidade' },
      h('img', { src: '/assets/art/rus.webp', alt: '' }),
      h('div', {}, h('small', { text: 'NOVIDADE' }), h('b', { text: 'Scup no Rustudio com lixeira' }), h('p', { text: 'O que ele apagar agora pode ser restaurado.' })),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Fechar novidade', onclick: () => { try { localStorage.setItem(NEWS_KEY, '1'); } catch { /* ok */ } card.remove(); } }, icon('x')));
    return card;
  }

  const greeting = () => {
    const hour = new Date().getHours(); const first = String(S.user?.name || '').trim().split(/\s+/)[0];
    return (hour < 5 ? 'Boa noite' : hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite') + (first ? ', ' + first : '');
  };
  window.Welcome = { tools, recent, news, greeting };
})();
