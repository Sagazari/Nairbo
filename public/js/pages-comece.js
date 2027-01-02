/* Tela de entrada no formato de console. O painel antigo continua em #/resumo. */
(function () {
  const { h } = UI; const P = window.Pages;
  P.resumo = P.home;
  P.home = (ctx) => {
    const act = (name) => () => window.Actions[name]().then((r) => r && ctx.rerender());
    const bloco = (art, title, text, label, run) => h('section', { class: 'bloco' }, h('div', { class: 'bloco-arte' }, h('img', { src: '/assets/obj/' + art + '.webp', alt: '' })), h('h3', { text: title }), h('p', { text }), h('button', { type: 'button', class: 'btn btn-ghost', text: label, onclick: run }));
    return h('div', { class: 'page comece' },
      h('h1', { text: 'Anote. Planeje. Acompanhe.' }),
      h('p', { class: 'comece-sub', text: 'Registre o que entra e o que sai, crie metas e pergunte ao Scup sobre o seu dinheiro.' }),
      h('a', { class: 'btn btn-ghost', href: '/docs', text: 'Documentação' }),
      h('h2', { text: 'Comece agora' }), h('p', { class: 'comece-dica', text: 'Escolha por onde começar.' }),
      h('div', { class: 'blocos' },
        bloco('moedas', 'Registre um lançamento', 'Anote uma receita ou uma despesa.', 'Novo lançamento', act('newTransaction')),
        bloco('blocos', 'Crie uma meta', 'Defina um valor e acompanhe quanto já guardou.', 'Nova meta', act('newGoal')),
        bloco('no', 'Pergunte ao Scup', 'Tire dúvidas sobre os seus lançamentos.', 'Abrir o Scup', () => ctx.go('ia'))));
  };
})();
