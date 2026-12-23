/* Modelos do Scup: escolha entre Atrium 1, Moud 1 e Fathic 0.1. */
(function () {
  const { h, icon, toast } = UI; const S = window.Store; const L = window.Lib; const P = window.Pages;
  const MODELS = [
    { id: 'atrium', name: 'Atrium 1', color: 'Azul', tag: 'Rápido', line: 'Respostas imediatas para o dia a dia.', speed: 5, depth: 2, best: 'Perguntas rápidas, resumos curtos, mensagens, contas de cabeça e ideias na hora.', cost: 'Ideal para conversar' },
    { id: 'moud', name: 'Moud 1', color: 'Roxo', tag: 'Equilibrado', line: 'Velocidade e capacidade na medida certa.', speed: 4, depth: 3, best: 'Textos de venda, análises de planilhas, planejamento, revisão de textos e tarefas com vários passos.', cost: 'Melhor custo-benefício' },
    { id: 'fathic', name: 'Fathic 0.1', color: 'Laranja', tag: 'Avançado', line: 'Raciocínio profundo para o que é difícil.', speed: 2, depth: 5, best: 'Programação, matemática, estratégia, documentos longos e problemas que exigem pensar com calma.', cost: 'Mais capaz, mais lento' },
  ];
  const dots = (n, max = 5) => h('span', { class: 'mdl-dots', role: 'img', 'aria-label': `${n} de ${max}` }, Array.from({ length: max }, (_, i) => h('i', { class: i < n ? 'on' : '' })));
  P.modelos = (ctx) => {
    const current = (S.data.prefs && S.data.prefs.aiModel) || 'atrium';
    const pick = (id) => { S.setPref('aiModel', id); toast(`${MODELS.find((m) => m.id === id).name} é o seu modelo padrão.`); ctx.rerender(); };
    const cards = MODELS.map((m) => h('article', { class: 'mdl ' + m.id + (m.id === current ? ' current' : '') },
      h('div', { class: 'mdl-art' }, h('img', { src: `/assets/modelos/${m.id}.jpg`, alt: '', loading: 'lazy', width: '1400', height: m.id === 'moud' ? '1400' : '788' }), m.id === current ? h('span', { class: 'mdl-current' }, icon('check'), 'Modelo padrão') : null),
      h('div', { class: 'mdl-body' },
        h('div', { class: 'mdl-meta' }, h('span', { class: 'mdl-pill' }, h('i', { class: 'model-dot ' + m.id, 'aria-hidden': 'true' }), m.color), h('span', { class: 'muted', text: m.tag })),
        h('h2', { text: m.name }), h('p', { class: 'mdl-line', text: m.line }),
        h('dl', { class: 'mdl-rows' }, h('div', {}, h('dt', { text: 'Velocidade' }), h('dd', {}, dots(m.speed))), h('div', {}, h('dt', { text: 'Profundidade' }), h('dd', {}, dots(m.depth))), h('div', {}, h('dt', { text: 'Ideal para' }), h('dd', { class: 'text', text: m.best }))),
        h('button', { type: 'button', class: 'mdl-btn', disabled: m.id === current ? true : null, onclick: () => pick(m.id) }, m.id === current ? 'Em uso' : 'Usar este modelo', m.id === current ? null : icon('chevron')))));
    const n = h('div', { class: 'page mdl-page' }, L.pageHeader('Modelos', 'Escolha o cérebro do Scup. Você pode trocar a qualquer momento, até no meio da conversa.', [L.btn('Conversar com o Scup', { kind: 'primary', ico: 'spark', onclick: () => ctx.go('ia') })]),
      h('div', { class: 'mdl-grid' }, cards),
      h('section', { class: 'mdl-note' }, h('h3', { text: 'Como escolher' }), h('p', { class: 'muted', text: 'Comece pelo Atrium 1. Se a resposta pedir mais cuidado, troque para o Moud 1. Para tarefas longas ou difíceis, use o Fathic 0.1, que pensa mais antes de responder e por isso demora um pouco mais.' })));
    n.dataset.title = 'Modelos'; return n;
  };
})();
