/* Servidores Discord: descrever, revisar e montar. O token do "meu bot" fica só neste aparelho. */
(function () {
  const { h, icon, toast, confirmBox } = UI; const P = window.Pages; const api = (m, p, b) => UI.api(m, '/api/discord/' + p, b);
  const TOKEN_KEY = () => 'nb.discord.token.' + (window.Store.user?.id || '');
  const getToken = () => { try { return localStorage.getItem(TOKEN_KEY()) || ''; } catch { return ''; } };
  const setToken = (v) => { try { if (v) localStorage.setItem(TOKEN_KEY(), v); else localStorage.removeItem(TOKEN_KEY()); } catch { toast('Este navegador não deixou guardar o token.', { error: true }); } };
  const NOTES = { ligado: 'Servidor conectado.', falhou: 'O Discord não confirmou. Tente de novo.', indisponivel: 'O bot da Nairbo ainda não foi configurado.' };
  const state = { mode: '', guildId: '', prompt: '', structure: null, guilds: [], invite: '' };

  P.discord = async (ctx) => {
    if (NOTES[ctx.param]) { toast(NOTES[ctx.param]); history.replaceState(null, '', '#/discord'); }
    const info = await api('GET', 'status');
    if (!state.mode) state.mode = getToken() || !info.nairboBot ? 'own' : 'nairbo';
    if (state.mode === 'own' && getToken() && !state.guilds.length) await api('POST', 'guilds', { botToken: getToken() }).then((r) => { state.guilds = r.guilds; state.invite = r.invite; }).catch((e) => toast(e.message, { error: true }));
    const guilds = state.mode === 'nairbo' ? info.guilds : state.guilds;
    if (!guilds.some((g) => g.id === state.guildId)) state.guildId = guilds[0]?.id || '';
    const auth = () => ({ guildId: state.guildId, ...(state.mode === 'own' ? { botToken: getToken() } : {}) });
    const redraw = () => ctx.rerender();
    const run = async (button, fn) => { button.disabled = true; try { await fn(); } catch (e) { toast(e.message, { error: true }); } button.disabled = false; };
    const btn = (label, fn, kind) => h('button', { type: 'button', class: 'dc-btn' + (kind ? ' ' + kind : ''), onclick: (e) => run(e.currentTarget, fn) }, label);
    const card = (step, title, ...body) => h('section', { class: 'dc-card' }, h('header', {}, step ? h('span', { class: 'dc-step', text: step }) : null, h('h2', { text: title })), ...body);
    const note = (t) => h('p', { class: 'dc-note', text: t });

    const tabs = h('div', { class: 'dc-tabs', role: 'tablist' }, [['nairbo', 'Bot da Nairbo'], ['own', 'Meu bot'], ['webhook', 'Webhook']].map(([id, label]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(state.mode === id), onclick: () => { state.mode = id; redraw(); } }, label)));

    let connection;
    const select = () => { const el = h('select', { class: 'input', 'aria-label': 'Servidor' }, guilds.map((g) => h('option', { value: g.id, text: g.name }))); el.value = state.guildId; el.addEventListener('change', () => { state.guildId = el.value; }); return el; };
    if (state.mode === 'nairbo') {
      connection = card('1', 'Servidor',
        info.nairboBot ? note('Adicione o bot da Nairbo a um servidor que você administra. Crie o servidor vazio no Discord antes, se ainda não existir.') : note('O bot da Nairbo ainda não foi configurado neste site. Use a aba “Meu bot”.'),
        guilds.length ? select() : null,
        info.nairboBot ? h('a', { class: 'dc-btn', href: '/auth/discord', target: '_blank', rel: 'noopener' }, 'Conectar um servidor') : null,
        info.nairboBot ? h('details', { class: 'dc-help' }, h('summary', { text: 'O Discord deu erro?' }),
          note('No Discord Developer Portal, confira se o Application ID é ' + info.clientId + ' e se em OAuth2 › Redirects existe exatamente: ' + location.origin + '/auth/discord/callback'),
          note('Se o erro aparecer dentro do app do Discord, abra o site da Nairbo no computador ou em uma aba anônima do navegador e conecte por lá.')) : null);
    } else if (state.mode === 'own') {
      const input = h('input', { class: 'input', type: 'password', autocomplete: 'off', placeholder: 'Token do bot', 'aria-label': 'Token do bot' }); input.value = getToken();
      connection = card('1', 'Seu bot',
        note('Crie em discord.com/developers, copie o token em “Bot” e cole aqui. Ele fica salvo só neste aparelho e é usado apenas para falar com o Discord.'),
        input,
        h('div', { class: 'dc-row' },
          btn('Conectar', async () => { const v = input.value.trim(); const r = await api('POST', 'guilds', { botToken: v }); setToken(v); state.guilds = r.guilds; state.invite = r.invite; if (!r.guilds.length) toast('Bot conectado. Agora convide-o para um servidor.'); redraw(); }),
          state.invite ? h('a', { class: 'dc-btn', href: state.invite, target: '_blank', rel: 'noopener' }, 'Convidar para um servidor') : null,
          getToken() ? btn('Esquecer token', async () => { setToken(''); state.guilds = []; state.invite = ''; redraw(); }, 'quiet') : null),
        guilds.length ? select() : null);
    }

    if (state.mode === 'webhook') {
      const url = h('input', { class: 'input', type: 'password', autocomplete: 'off', placeholder: 'https://discord.com/api/webhooks/…', 'aria-label': 'Endereço do webhook' });
      const msg = h('textarea', { class: 'textarea', maxlength: 2000, placeholder: 'Escreva o comunicado', 'aria-label': 'Mensagem' });
      return shell(tabs, card('', 'Publicar um comunicado', note('O webhook só publica mensagens em um canal. Para criar cargos e canais, use um bot. No Discord: Editar canal › Integrações › Webhooks.'), url, msg,
        btn('Publicar', async () => { await api('POST', 'webhook', { url: url.value.trim(), content: msg.value }); msg.value = ''; toast('Mensagem publicada.'); }, 'solid')));
    }

    const prompt = h('textarea', { class: 'textarea', maxlength: 1500, placeholder: 'Ex.: comunidade de uma empresa de software, com suporte a clientes, avisos e uma área privada da equipe.', 'aria-label': 'Descrição do servidor' });
    prompt.value = state.prompt; prompt.addEventListener('input', () => { state.prompt = prompt.value; });
    const describe = card('2', 'Descreva o servidor', prompt, btn('Gerar estrutura', async () => { state.structure = (await api('POST', 'generate', { prompt: state.prompt })).structure; redraw(); }, 'solid'));

    const progress = h('div', { class: 'dc-progress', role: 'status' });
    const paint = (job) => {
      if (!job) return;
      const bar = h('progress', { max: job.total || 1, value: job.done });
      progress.replaceChildren(h('b', { text: job.running ? 'Montando no Discord…' : job.error ? 'Parou antes do fim' : 'Concluído' }), bar,
        h('p', { class: 'dc-note', text: job.error || job.created + ' criados, ' + job.kept + ' já existiam.' }),
        h('ul', { class: 'dc-log' }, job.log.slice(-4).map((l) => h('li', { text: l }))));
    };
    const watch = async () => {
      while (progress.isConnected) { const s = await api('GET', 'status'); paint(s.job); if (!s.job?.running) return; await new Promise((r) => setTimeout(r, 1200)); }
    };
    const build = async (structure, label) => {
      if (!state.guildId) throw new Error('Conecte um servidor primeiro.');
      const name = guilds.find((g) => g.id === state.guildId)?.name || 'o servidor';
      if (!await confirmBox('Aplicar em ' + name + '?', label + ' Só o que estiver faltando será criado. Nada é apagado nem alterado.', 'Aplicar')) return;
      paint((await api('POST', 'apply', { ...auth(), structure })).job); watch();
    };

    const s = state.structure;
    const review = s ? card('3', 'Revise',
      h('p', { class: 'dc-label', text: 'Cargos' }),
      h('ul', { class: 'dc-roles' }, s.cargos.map((r) => { const dot = h('i'); dot.style.background = r.cor; return h('li', {}, dot, h('span', { text: r.nome }), r.equipe ? h('small', { text: 'equipe' }) : null); })),
      h('p', { class: 'dc-label', text: 'Canais' }),
      s.categorias.map((c) => h('div', { class: 'dc-cat' }, h('b', { text: c.nome }), h('ul', {}, c.canais.map((ch) => h('li', {}, h('span', { class: 'dc-hash', text: ch.tipo === 'voz' ? '◖' : '#' }), h('span', { text: ch.nome }), ch.equipe ? h('small', { text: 'privado' }) : ch.somente_leitura ? h('small', { text: 'só leitura' }) : null))))),
      h('div', { class: 'dc-row' }, btn('Montar no Discord', () => build(s, 'A estrutura gerada será montada.'), 'solid'), btn('Descartar', async () => { state.structure = null; redraw(); }, 'quiet'))) : null;

    const backups = card('', 'Cópias de segurança',
      note('Guarda cargos e canais (não as mensagens). Se algo for apagado, “Recriar” traz de volta o que falta.'),
      btn('Salvar cópia do servidor selecionado', async () => { if (!state.guildId) throw new Error('Conecte um servidor primeiro.'); await api('POST', 'backup', auth()); toast('Cópia salva.'); redraw(); }),
      h('ul', { class: 'dc-backups' }, info.backups.map((b) => h('li', {}, h('span', {}, h('b', { text: b.name }), h('small', { text: new Date(b.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) })), btn('Recriar', () => build(b.structure, 'A cópia de ' + b.name + ' será recriada.'))))));

    const node = shell(tabs, connection, describe, review, progress, backups);
    if (info.job) { paint(info.job); if (info.job.running) setTimeout(watch, 100); }
    return node;
  };

  function shell(...body) {
    const node = h('div', { class: 'page dc-page' }, h('header', { class: 'dc-head' }, h('h1', { text: 'Servidores Discord' }), h('p', { text: 'Descreva o que precisa. A IA desenha a estrutura, você revisa e o bot monta.' })), ...body);
    node.dataset.title = 'Discord'; return node;
  }
})();
