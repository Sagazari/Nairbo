/* Salas da Nairbo: tela cheia, canais em abas no topo, conversa ao centro, pessoas em painel lateral. */
(function () {
  const badge = () => (window.NairboCalls ? window.NairboCalls.badge() : null);
  const { h, icon, toast, api, confirmBox, modal, busy, field } = UI; const S = window.Store; const L = window.Lib; const P = window.Pages; const AI = window.AI;

  const KINDS = { chat: ['Chat', 'hash'], voz: ['Canal de voz', 'volume-2'], anuncios: ['Anúncios', 'bell'], imagens: ['Imagens', 'image'], arquivos: ['Arquivos', 'archive'], tarefas: ['Tarefas', 'tasks'] };
  const COLORS = [['orange', 'Laranja'], ['ink', 'Grafite'], ['green', 'Verde'], ['blue', 'Azul'], ['purple', 'Roxo'], ['red', 'Vermelho'], ['teal', 'Turquesa'], ['gold', 'Dourado']];
  const TEMPLATES = [['geral', 'Geral (avisos, conversa, imagens, arquivos)'], ['projeto', 'Projeto'], ['financeiro', 'Financeiro'], ['marketing', 'Marketing'], ['suporte', 'Atendimento'], ['vazia', 'Sala vazia']];
  const ROLES = { owner: 'Dono', admin: 'Admin', mod: 'Moderador', member: 'Membro' };
  const PERM_LABELS = [['manageRoom', 'Gerenciar sala', 'Mudar nome, cor e funções das pessoas'], ['manageChannels', 'Gerenciar canais', 'Criar, editar, trancar e excluir canais'], ['invite', 'Convidar pessoas', 'Procurar contas e enviar convites'], ['kick', 'Remover pessoas', 'Tirar membros com função abaixo da sua'], ['send', 'Enviar mensagens', 'Conversar, enviar arquivos e marcar tarefas'], ['announce', 'Publicar anúncios', 'Escrever nos canais de anúncios'], ['moderate', 'Moderar', 'Fixar e excluir mensagens dos outros']];

  const R = {
    list: [], invites: [], support: 0, loaded: false,
    async load() {
      const r = await api('GET', '/api/rooms'); R.list = r.rooms; R.loaded = true;
      await R.notifications(true); changed();
      return R.list;
    },
    async notifications(silent) {
      const n = await api('GET', '/api/notifications');
      const before = `${R.invites.length}|${R.support}`; R.invites = n.invites; R.support = n.support; if (window.Notifier) window.Notifier.update(n);
      if (!silent && before !== `${R.invites.length}|${R.support}`) changed();
    },
    create: newRoom, answer,
  };
  const changed = () => document.dispatchEvent(new CustomEvent('nb:data'));
  const oops = (e) => toast(e.message, { error: true });

  // Foto de perfil, ou as iniciais sobre uma cor fixa da pessoa.
  function avatar(who, size = 'md') {
    const name = (who && who.name) || '?';
    const el = h('span', { class: 'ava ava-' + size, 'aria-hidden': 'true' });
    if (who && who.avatar) el.append(h('img', { src: who.avatar, alt: '' }));
    else {
      let n = 0; for (const c of name) n = (n * 31 + c.codePointAt(0)) % 360;
      el.style.background = `hsl(${n} 55% 45%)`; el.textContent = name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
    }
    return el;
  }
  const roomIcon = (room, size = 'md') => { const el = h('span', { class: `room-ico ava-${size}`, 'aria-hidden': 'true', text: room.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase() }); el.style.background = S.COLORS[room.color] || S.COLORS.orange; if (room.image) { el.textContent = ''; el.append(h('img', { src: room.image, alt: '' })); } return el; };

  async function newRoom(go) {
    const v = await L.formModal({ title: 'Criar sala', submit: 'Criar sala', fields: [{ name: 'name', label: 'Nome da sala', required: true, max: 40, placeholder: 'Ex.: Time de vendas' }, { name: 'desc', label: 'Descrição', max: 200 }, { name: 'template', label: 'Modelo de canais', type: 'select', value: 'geral', options: TEMPLATES }, { name: 'color', label: 'Cor', type: 'select', value: 'orange', options: COLORS }] });
    if (!v) return;
    try { const r = await api('POST', '/api/rooms', v); await R.load(); go('sala/' + r.id); } catch (e) { oops(e); }
  }
  async function answer(inviteId, accept) {
    try { const r = await api('POST', '/api/invites/' + inviteId, { accept }); await R.load(); toast(accept ? 'Você entrou na sala.' : 'Convite recusado.'); return r.room; }
    catch (e) { oops(e); await R.load().catch(() => {}); return ''; }
  }
  // Lista de convites recebidos (usada em Configurações, Planos e no sino).
  function inviteList(go, after) {
    if (!R.invites.length) return h('div', { class: 'empty-state small' }, h('span', { class: 'empty-ico' }, icon('mail')), h('h3', { text: 'Nenhum convite por enquanto' }), h('p', { class: 'muted', text: 'Quando alguém chamar você para uma sala, o convite aparece aqui.' }));
    return h('ul', { class: 'invite-list' }, R.invites.map((i) => {
      const act = async (ok) => { const room = await R.answer(i.id, ok); if (room) go('sala/' + room); else if (after) after(); };
      return h('li', { class: 'invite' }, roomIcon(i.room), h('div', { class: 'grow' }, h('b', { text: i.room.name }), h('span', { class: 'muted', text: `${i.from ? i.from.name : 'Alguém'} convidou você · ${i.room.members} ${i.room.members === 1 ? 'membro' : 'membros'}` })),
        h('div', { class: 'invite-actions' }, L.btn('Recusar', { small: true, onclick: () => act(false) }), L.btn('Entrar', { small: true, kind: 'primary', onclick: () => act(true) })));
    }));
  }

  // ----- lista de salas -----
  const page = (title, ...body) => { const n = h('div', { class: 'page' }, ...body); n.dataset.title = title; return n; };
  P.salas = async (ctx) => {
    try { await R.load(); } catch (e) { oops(e); }
    return page('Salas',
      L.pageHeader('Salas', 'Espaços com canais, membros e permissões. Convide qualquer pessoa que tenha conta.', [L.btn('Criar sala', { kind: 'primary', ico: 'plus', onclick: () => newRoom(ctx.go) })]),
      h('div', { class: 'rooms-summary' }, h('span', {}, h('b', { text: String(R.list.length) }), R.list.length === 1 ? ' sala' : ' salas'), R.invites.length ? h('span', { class: 'tag warn', text: R.invites.length === 1 ? '1 convite' : R.invites.length + ' convites' }) : null),
      R.invites.length ? L.card('Convites para você', inviteList(ctx.go, ctx.rerender)) : null,
      R.list.length ? h('ul', { class: 'room-list' }, R.list.map((r) => h('li', {}, h('a', { class: 'room-row rip-host', href: '#/sala/' + r.id, onclick: (e) => { e.preventDefault(); ctx.go('sala/' + r.id); } }, roomIcon(r, 'lg'), h('span', { class: 'room-txt' }, h('b', { text: r.name }), h('span', { class: 'muted', text: r.desc || 'Sem descrição' })), h('span', { class: 'room-stats' }, h('span', { title: 'Membros' }, icon('users'), `${r.members}`), h('span', { title: 'Canais' }, icon('hash'), `${r.channels.length}`), h('span', { class: 'tag', text: ROLES[r.role] })), icon('chevron')))))
        : L.card(null, L.emptyState('users', 'Nenhuma sala ainda', 'Crie a primeira sala, aceite um convite ou peça para a IA: "crie a sala Time com chat e anúncios".', L.btn('Criar sala', { kind: 'primary', onclick: () => newRoom(ctx.go) }))));
  };

  // ----- uma sala -----
  P.sala = async (ctx) => {
    const [roomId, wanted] = ctx.param.split('/');
    if (!R.loaded) await R.load().catch(() => {});
    let room;
    try { room = await api('GET', `/api/rooms/${encodeURIComponent(roomId)}?channel=${encodeURIComponent(wanted || '')}`); }
    catch (e) { return page('Salas', L.card(null, L.emptyState('lock', 'Sala indisponível', e.message, L.btn('Ver minhas salas', { kind: 'primary', onclick: () => ctx.go('salas') })))); }
    let roomBots = [], roomBotsFetchedAt = 0;
    const mergeBotMembers = (target) => {
      target.memberList = [...(target.memberList || []).filter((m) => !m.bot), ...roomBots.map((bot) => ({
        ...bot, bot:true, role:'member', presence:{status:bot.online?'online':'offline'}
      }))];
    };
    try { roomBots = (await api('GET', `/api/rooms/${roomId}/bots`)).bots || []; roomBotsFetchedAt = Date.now(); } catch { roomBots = []; }
    mergeBotMembers(room);

    const root = h('div', { class: 'sl' }); root.dataset.title = room.name;
    const switcher = h('details', { class: 'sl-switch' });
    const tabs = h('nav', { class: 'sl-tabs', 'aria-label': 'Canais' });
    const head = h('div', { class: 'sl-actions' });
    const stream = h('div', { class: 'sl-stream', role: 'log', 'aria-live': 'polite' });
    const foot = h('div', { class: 'sl-foot' });
    const people = h('aside', { class: 'sl-people', 'aria-label': 'Membros' });
    const shade = h('button', { class: 'sl-shade', type: 'button', 'aria-label': 'Fechar painel', onclick: () => root.classList.remove('show-members') });
    const back = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Voltar para as salas', title: 'Voltar', onclick: () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); ctx.go('salas'); } }, icon('x'));
    root.append(h('header', { class: 'sl-top' }, back, switcher, head), tabs, h('section', { class: 'sl-chat' }, stream, foot), people, shade);
    const closeSwitch = (e) => { if (!root.isConnected) return document.removeEventListener('click', closeSwitch); if (!switcher.contains(e.target)) switcher.open = false; };
    document.addEventListener('click', closeSwitch);

    const channel = () => room.channels.find((c) => c.id === room.channel);
    const base = `/api/rooms/${room.id}`;
    let stamp = '';
    let voice = {}; // quem está em cada canal de voz
    async function voiceNow() {
      const keys = room.channels.filter((c) => c.kind === 'voz').map((c) => room.id + '-' + c.id); if (!keys.length) return;
      try { const r = await api('POST', '/api/calls/presence', { rooms: keys }); const before = JSON.stringify(voice); voice = r.calls || {}; if (before !== JSON.stringify(voice)) paintTabs(); } catch { /* sem LiveKit configurado */ }
    }

    async function refresh(force) {
      const q = `?channel=${encodeURIComponent(room.channel)}${force ? '' : '&rev=' + room.rev}`;
      const next = await api('GET', base + q);
      let botListChanged = false;
      if (Date.now() - roomBotsFetchedAt > 15000) {
        try {
          const latestBots = (await api('GET', base + '/bots')).bots || [];
          botListChanged = JSON.stringify(latestBots) !== JSON.stringify(roomBots);
          roomBots = latestBots; roomBotsFetchedAt = Date.now();
        } catch { /* mantém os bots já carregados */ }
      }
      if (next.unchanged) { if (botListChanged) { mergeBotMembers(room); paintMembers(); } return; }
      mergeBotMembers(next);
      const chBefore = JSON.stringify(channel()) + JSON.stringify(room.perms);
      room = next; paint(chBefore !== JSON.stringify(channel()) + JSON.stringify(room.perms));
    }
    const run = async (fn) => { try { await fn(); await refresh(true); } catch (e) { oops(e); } };

    function paintSwitcher() {
      const total = room.memberList.filter((m) => !m.bot).length;
      switcher.replaceChildren(
        h('summary', {}, roomIcon(room, 'sm'), h('span', { class: 'sl-switch-txt' }, h('b', { text: room.name }), h('small', { class: 'muted', text: total === 1 ? '1 membro' : total + ' membros' })), icon('chevron')),
        h('div', { class: 'sl-menu' },
          R.list.map((r) => h('a', { class: r.id === room.id ? 'on' : '', href: '#/sala/' + r.id, onclick: (e) => { e.preventDefault(); switcher.open = false; ctx.go('sala/' + r.id); } }, roomIcon(r, 'xs'), h('span', { text: r.name }))),
          h('button', { type: 'button', onclick: () => { switcher.open = false; newRoom(ctx.go); } }, icon('plus'), h('span', { text: 'Criar sala' })),
          h('button', { type: 'button', onclick: () => { switcher.open = false; settings('geral'); } }, icon('settings'), h('span', { text: 'Configurar esta sala' }))));
    }
    function paintTabs() {
      const scroll = tabs.scrollLeft;
      tabs.replaceChildren(
        ...room.channels.map((c) => {
          const inCall = c.kind === 'voz' ? voice[room.id + '-' + c.id] || [] : [];
          return h('a', { class: 'sl-tab' + (c.id === room.channel ? ' active' : ''), title: c.category, href: `#/sala/${room.id}/${c.id}`, 'aria-current': c.id === room.channel ? 'page' : null, onclick: (e) => { e.preventDefault(); ctx.go('sala/' + room.id + '/' + c.id); } },
            icon(c.locked ? 'lock' : KINDS[c.kind][1]), h('span', { text: c.name }),
            inCall.length ? h('span', { class: 'sl-incall', title: 'Na chamada: ' + inCall.map((v) => v.name).join(', ') }, inCall.slice(0, 3).map((v) => avatar(v, 'sm'))) : null);
        }),
        ...(room.perms.manageChannels ? [h('button', { type: 'button', class: 'sl-tab sl-tab-add', 'aria-label': 'Criar canal', title: 'Criar canal', onclick: () => channelForm(null) }, icon('plus'))] : []));
      tabs.scrollLeft = scroll;
    }
    async function botInstallSheet() {
      try {
        const [result, installedResult] = await Promise.all([api('GET', '/api/bots/catalog'),api('GET','/api/rooms/'+room.id+'/bots')]);
        const bots = result.bots || [], installedBots = installedResult.bots || [];
        if (!bots.length && !installedBots.length) { toast('Ainda não há bots disponíveis. Crie um no NIB Studio.'); return; }
        const overlay = h('div', { class:'nib-permission-backdrop' });
        const close = () => overlay.remove();
        const sheet = h('section', { class:'nib-permission-sheet', role:'dialog', 'aria-modal':'true', 'aria-label':'Autorizar bot na Room' });
        const select = h('select', { class:'input', 'aria-label':'Selecionar bot', disabled:!bots.length }, bots.map((bot) => h('option', { value:bot.id, text:bot.name+' · @'+bot.username })));
        const requested = [['rooms.read','Visualizar esta Room'],['messages.read','Ler mensagens'],['messages.send','Enviar mensagens'],['commands.use','Executar comandos'],['dm.receive','Receber mensagens diretas'],['dm.send','Responder mensagens diretas'],['members.read','Consultar membros'],['members.invite','Convidar membros'],['messages.manage','Gerenciar mensagens'],['rooms.manage','Gerenciar a Room']];
        const chosen = new Set(['rooms.read','messages.read','messages.send','commands.use']);
        const checks = h('div', { class:'nib-permission-checks' });
        for (const [scope,label] of requested) {
          const input = h('input', { type:'checkbox', value:scope }); input.checked = chosen.has(scope);
          input.addEventListener('change', () => input.checked ? chosen.add(scope) : chosen.delete(scope));
          checks.append(h('label', { class:'nib-permission-check' }, input, h('span', { text:label })));
        }
        const apply = h('button', { type:'button', class:'btn btn-primary', text:'Autorizar e adicionar bot', disabled:!bots.length, onclick:async()=>{
          apply.disabled=true;apply.textContent='Autorizando…';
          try { const response=await api('POST','/api/bots/'+select.value+'/install',{roomId:room.id,scopes:[...chosen]});toast(response.pending&&response.pending.length?'Bot adicionado. Permissões sensíveis enviadas para análise.':'Bot adicionado à Room.');close(); }
          catch(error){toast(error.message||'Não foi possível adicionar o bot.',{error:true});apply.disabled=false;apply.textContent='Autorizar e adicionar bot';}
        }});
        const installedList=h('div',{class:'nib-installed-list'});
        if(installedBots.length){for(const bot of installedBots){const row=h('div',{class:'nib-installed-room'},h('span',{},h('b',{text:bot.name}),h('small',{class:'muted',text:'@'+bot.username})),h('button',{type:'button',class:'btn btn-small',text:'Remover',onclick:async()=>{if(!confirm('Remover '+bot.name+' desta Room?'))return;try{await api('DELETE','/api/rooms/'+room.id+'/bots/'+bot.id);row.remove();toast('Acesso do bot revogado.');}catch(error){toast(error.message||'Não consegui remover o bot.',{error:true});}}}));installedList.append(row);}}else installedList.append(h('p',{class:'muted',text:'Nenhum bot instalado nesta Room.'}));
        sheet.append(h('div',{class:'nib-sheet-grabber'}),h('div',{class:'nib-sheet-head'},h('div',{},h('span',{class:'nib-eyebrow',text:'NIB · AUTORIZAÇÃO'}),h('h2',{text:'Adicionar bot à Room'}),h('p',{class:'muted',text:'Escolha o aplicativo e revise os acessos antes de autorizar.'})),h('button',{type:'button',class:'icon-btn','aria-label':'Fechar',onclick:close},icon('x'))),h('div',{class:'nib-sheet-bot'},icon('bot'),select),h('div',{class:'nib-sheet-scope-head'},h('b',{text:'Bots já instalados'}),h('span',{class:'muted',text:room.name})),installedList,h('div',{class:'nib-sheet-scope-head'},h('b',{text:'Permissões solicitadas'})),checks,h('p',{class:'nib-sheet-note'},icon('shield-check'),' Acesso a DMs, dados de membros, moderação, gestão, convites e dados empresariais exige análise adicional. Você pode revogar o acesso aqui ou nas configurações da Room.'),apply);
        overlay.append(sheet);overlay.addEventListener('click',(event)=>{if(event.target===overlay)close();});document.body.append(overlay);
      } catch (error) { oops(error); }
    }
    function paintHead() {
      const c = channel();
      head.replaceChildren(...[
        ['owner','admin'].includes(room.role) ? h('button', { class:'btn btn-small', type:'button', 'aria-label':'Adicionar bot', title:'Adicionar bot', onclick:botInstallSheet }, icon('bot'), ' Aplicar bot') : null,
        h('button', { class: 'icon-btn sl-call-start', type: 'button', 'aria-label': 'Iniciar chamada de voz', title: 'Iniciar chamada', onclick: () => window.NairboCalls ? window.NairboCalls.open(c && c.kind === 'voz' ? room.id + '-' + c.id : room.id, room.name + (c && c.kind === 'voz' ? ' · ' + c.name : '')) : toast('O sistema de chamadas ainda não carregou.', { error: true }) }, icon('phone')),
        c && room.perms.manageChannels ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Configurar canal', onclick: () => channelForm(c) }, icon('edit')) : null,
        room.perms.invite ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Convidar pessoas', title: 'Convidar pessoas', onclick: () => settings('convidar') }, icon('user-plus')) : null,
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Membros', title: 'Membros', onclick: () => root.classList.toggle('show-members') }, icon('users')),
        document.fullscreenEnabled ? h('button', { class: 'icon-btn sl-full', type: 'button', 'aria-label': 'Tela cheia', title: 'Tela cheia', onclick: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => toast('Este aparelho não permitiu a tela cheia.', { error: true })) }, icon('maximize')) : null].filter(Boolean));
    }
    function botProfileCard(bot) {
      const screen=h('div',{class:'pf-screen',role:'dialog','aria-modal':'true','aria-label':'Perfil de '+bot.name});
      const close=()=>{screen.remove();document.body.classList.remove('profile-screen-open');document.removeEventListener('keydown',onKey);};
      const onKey=(event)=>{if(event.key==='Escape')close();};
      const banner=h('div',{class:'pf-banner'});
      if(bot.banner)banner.append(h('img',{src:bot.banner,alt:''}));
      const ava=avatar(bot,'xl');ava.classList.add('pf-ava');
      const body=h('div',{class:'pf-body'},ava,
        h('div',{class:'pf-name'},h('b',{text:bot.name}),h('span',{class:'tag',text:'BOT'}),bot.verified?badge():null),
        h('div',{class:'muted pf-pron',text:'@'+bot.username}),
        bot.bio?h('p',{class:'pf-bio',text:bot.bio}):null,
        h('div',{class:'bot-profile-presence'},h('i',{class:'presence-dot is-'+(bot.online?'online':'offline')}),bot.online?'Online':'Offline'),
        bot.business?h('span',{class:'tag'},icon('wrench'),' Empresarial'):null);
      const box=h('div',{class:'pf-card pf-full-card bot-profile-card'},banner,body);
      const closeButton=h('button',{type:'button',class:'pf-screen-close','aria-label':'Fechar perfil',onclick:close},icon('x'));
      screen.append(h('header',{class:'pf-screen-head'},h('span',{text:'Perfil do bot'}),closeButton),box);
      screen.addEventListener('click',(event)=>{if(event.target===screen)close();});
      document.body.classList.add('profile-screen-open');document.body.append(screen);document.addEventListener('keydown',onKey);closeButton.focus();
    }
    function paintMembers() {
      const groups = ['owner', 'admin', 'mod', 'member'].map((role) => [role, room.memberList.filter((m) => m.role === role)]).filter(([, l]) => l.length);
      people.replaceChildren(...groups.map(([role, list]) => h('div', {}, h('div', { class: 'sl-cat-head' }, h('span', { text: `${ROLES[role]} · ${list.length}` })), list.map((m) => h('div', { class: 'sl-person role-' + role + (m.bot?' sl-person-bot':''), role: 'button', tabindex: '0', onclick: () => m.bot ? botProfileCard(m) : window.Profile && window.Profile.card(m.id) }, avatar(m, 'sm'), h('i', { class: 'presence-dot is-' + ((m.presence && m.presence.status) || 'offline'), title: ((m.presence && m.presence.status) || 'offline') }), h('span', {}, m.name, m.bot ? h('span',{class:'tag bot-member-tag',text:'BOT'}) : null, m.verified ? badge() : null, m.premium && window.Profile ? window.Profile.premiumIcon() : null), role === 'owner' ? icon('crown') : null)))),
        room.perms.invite ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => settings('convidar') }, icon('user-plus'), 'Convidar') : null);
    }

    const tool = (ico, label, onclick, on) => h('button', { type: 'button', class: 'mini' + (on ? ' on' : ''), 'aria-label': label, title: label, onclick }, icon(ico));
    const isImg = (p) => p.file && /\.(png|jpe?g|webp|gif)$/i.test(p.fileName || '');
    const when = (ts) => new Date(ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    const view = (p) => modal({ title: p.fileName, body: h('img', { class: 'lightbox', src: p.file, alt: p.fileName }), actions: [() => h('a', { class: 'btn btn-primary', href: p.file + '?baixar', download: p.fileName, text: 'Baixar' })] });
    const del = async (p) => { if (await confirmBox('Excluir', 'Excluir este item?', 'Excluir', true)) run(() => api('DELETE', `${base}/posts/${p.id}`)); };
    const tools = (p) => h('div', { class: 'sl-tools' }, room.perms.moderate ? tool('flag', p.pinned ? 'Desafixar' : 'Fixar', () => run(() => api('POST', `${base}/posts/${p.id}`, { pinned: !p.pinned })), p.pinned) : null, p.text ? tool('copy', 'Copiar', () => L.copy(p.text)) : null, p.by === S.user.id || room.perms.moderate ? tool('trash', 'Excluir', () => del(p)) : null);
    let composer = null;
    const mention = (name) => { if (!composer) return; const v = composer.value; composer.value = (v && !/\s$/.test(v) ? v + ' ' : v) + '@' + name + ' '; composer.focus(); composer.dispatchEvent(new Event('input')); };
    const message = (p) => h('article', { class: 'sl-msg' + (p.pinned ? ' pinned' : '') + (!p.bot && p.by === S.user.id ? ' mine' : ''), tabindex: '0' }, p.bot ? h('span', { class: 'ava ava-md bot-ava' }, p.botName === 'Scup' && window.AI ? AI.spark() : icon('bot')) : h('button', { type: 'button', class: 'ava-btn', 'aria-label': 'Ver perfil de ' + p.author, onclick: () => window.Profile && window.Profile.card(p.by) }, avatar({ name: p.author, avatar: p.avatar })), h('div', { class: 'grow' }, h('header', {}, h('b', { class: p.bot ? '' : 'mention-name', title: p.bot ? '' : 'Marcar ' + p.author, onclick: p.bot ? null : () => mention(p.author) }, p.author, p.verified ? badge() : null, p.premium && window.Profile ? window.Profile.premiumIcon() : null), p.pronouns ? h('span', { class: 'muted pron', text: p.pronouns }) : null, p.bot ? h('span', { class: 'tag', text: p.botName === 'Scup' ? 'IA' : 'BOT' }) : null, p.botVerified ? badge() : null, p.botBusiness ? h('span', { class: 'tag' }, icon('wrench'), ' EMPRESARIAL') : null, h('time', { class: 'muted', text: when(p.ts) }), p.pinned ? h('span', { class: 'tag warn', text: 'Fixada' }) : null), p.text ? AI.markdown(p.text) : null,
      isImg(p) ? h('button', { type: 'button', class: 'sl-img', onclick: () => view(p) }, h('img', { src: p.file, alt: p.fileName, loading: 'lazy' })) : p.file ? h('a', { class: 'sl-file', href: p.file + '?baixar', download: p.fileName }, icon('download'), p.fileName) : null), tools(p));

    function paintStream() {
      const c = channel(); const atEnd = stream.scrollHeight - stream.scrollTop - stream.clientHeight < 80;
      const key = JSON.stringify([room.channel, room.posts, c && c.kind, room.perms]); if (key === stamp) return; const first = !stamp; stamp = key;
      if (!c) return stream.replaceChildren(L.emptyState('hash', 'Sala sem canais', 'Crie um canal para começar.', room.perms.manageChannels ? L.btn('Criar canal', { kind: 'primary', onclick: () => channelForm(null) }) : null));
      const posts = room.posts;
      const welcome = h('div', { class: 'sl-welcome' }, h('span', { class: 'sl-welcome-ico' }, icon(KINDS[c.kind][1])), h('h2', { text: c.name }), h('p', { class: 'muted', text: c.topic || `Este é o começo do canal ${c.name}.` }));
      let body;
      if (c.kind === 'imagens') body = posts.some(isImg) ? h('div', { class: 'gallery' }, posts.filter(isImg).reverse().map((p) => h('figure', {}, h('button', { type: 'button', onclick: () => view(p) }, h('img', { src: p.file, alt: p.fileName, loading: 'lazy' })), h('figcaption', {}, h('span', { text: p.author }), tools(p))))) : null;
      else if (c.kind === 'arquivos') body = h('ul', { class: 'rows' }, posts.filter((p) => p.file).reverse().map((p) => h('li', { class: 'row-line' }, h('span', { class: 'tx-ico' }, icon('archive')), h('div', { class: 'row-main grow' }, h('b', { text: p.fileName }), h('span', { class: 'muted', text: `${p.author} · ${when(p.ts)}` })), h('a', { class: 'mini', href: p.file + '?baixar', download: p.fileName, 'aria-label': 'Baixar' }, icon('download')), tools(p))));
      else if (c.kind === 'tarefas') body = h('ul', { class: 'rows' }, posts.map((p) => { const box = h('input', { type: 'checkbox' }); box.checked = p.done; box.disabled = !room.perms.send; box.addEventListener('change', () => run(() => api('POST', `${base}/posts/${p.id}`, { done: box.checked }))); return h('li', { class: 'row-line task' + (p.done ? ' done' : '') }, h('label', { class: 'check grow' }, box, h('span', { text: p.text })), h('span', { class: 'muted', text: p.author }), tools(p)); }));
      else if (c.kind === 'voz') body = h('div', { class: 'nb-voice-channel' },
        h('div', { class: 'nb-voice-mark' }, icon('phone')),
        h('h3', { text: 'Canal de voz' }),
        h('p', { class: 'muted', text: 'Entre para conversar por voz com as pessoas desta sala.' }),
        h('button', { type: 'button', class: 'btn btn-primary', onclick: () => window.NairboCalls ? window.NairboCalls.open(room.id + '-' + c.id, room.name + ' · ' + c.name) : toast('O sistema de chamadas ainda não carregou.', { error: true }) }, icon('phone'), ' Entrar na chamada'));
      else body = h('div', { class: 'sl-msgs' }, (c.kind === 'anuncios' ? [...posts].sort((a, b) => Number(b.pinned) - Number(a.pinned)) : posts).map(message));
      stream.replaceChildren(welcome, body || h('p', { class: 'muted center-text', text: 'Nada aqui ainda.' }));
      if (c.kind !== 'imagens' && c.kind !== 'arquivos' && (atEnd || first)) requestAnimationFrame(() => { stream.scrollTop = stream.scrollHeight; });
    }

    function paintFoot() {
      const c = channel(); if (!c) return foot.replaceChildren();
      const why = c.locked && !room.perms.manageChannels ? 'Este canal está trancado.' : c.kind === 'anuncios' && !room.perms.announce ? 'Só quem tem permissão publica anúncios.' : c.kind !== 'anuncios' && !room.perms.send ? 'Sua função não envia mensagens nesta sala.' : '';
      if (why) return foot.replaceChildren(h('p', { class: 'sl-blocked' }, icon('lock'), why));
      const onlyFiles = c.kind === 'imagens' || c.kind === 'arquivos';
      const url = () => `${base}/channels/${c.id}/posts`;
      const picker = h('input', { type: 'file', multiple: true, hidden: true, accept: c.kind === 'imagens' ? 'image/png,image/jpeg,image/webp,image/gif' : AI.ACCEPT });
      picker.addEventListener('change', async () => { const list = [...picker.files].slice(0, 6); picker.value = ''; toast('Enviando…'); for (const f of list) await run(async () => { const up = await AI.upload(f); await api('POST', url(), { file: up.id }); }); });
      if (onlyFiles) return foot.replaceChildren(h('button', { type: 'button', class: 'dropzone', onclick: () => picker.click() }, icon('upload'), h('b', { text: c.kind === 'imagens' ? 'Enviar imagens' : 'Enviar arquivos' }), h('span', { class: 'muted', text: 'Até 6 MB cada' })), picker);
      const input = h('textarea', { class: 'sl-input', rows: 1, maxlength: 4000, 'aria-label': 'Mensagem', placeholder: c.kind === 'tarefas' ? 'Nova tarefa' : c.kind === 'anuncios' ? 'Escrever um anúncio' : `Conversar em #${c.name}` });
      composer = input;
      const submit = async () => {
        const text = input.value.trim(); if (!text) return input.focus();
        input.value = ''; input.style.height = 'auto';
        try {
          if (text.startsWith('/')) {
            const commandName = text.slice(1).split(/[ \\t]/)[0].toLowerCase();
            const installed = await api('GET', '/api/rooms/' + room.id + '/bots');
            const matches = (installed.bots || []).filter(bot => bot.commands.some(command => command.name === commandName));
            if (matches.length > 1) { input.value = text; toast('Mais de um bot oferece /' + commandName + '. Use o identificador do bot para escolher.', {error:true}); return; }
            if (matches.length === 1) {
              const bot = matches[0];
              const pending = h('div',{class:'nib-command-pending'},h('span',{class:'bot-ava'},icon('bot')),h('span',{class:'nib-shimmer-text',text:bot.name+' está processando...'}));
              stream.append(pending); stream.scrollTop = stream.scrollHeight;
              try {
                const output = await api('POST','/api/rooms/'+room.id+'/bots/'+bot.id+'/commands/'+commandName,{channelId:c.id,args:{text:text.slice(commandName.length+1).trim()}});
                pending.remove(); await refresh(true);
                const data = output.result || {}; const cardData = data.card || {};
                const card = h('article',{class:'nib-room-card'},h('header',{},h('span',{class:'bot-ava'},icon('bot')),h('b',{text:bot.name}),h('span',{class:'tag',text:'BOT'}),bot.verified?badge():null,bot.business?h('span',{class:'tag',text:'EMPRESARIAL'}):null),
                  h('h3',{text:String(cardData.title || bot.name)}),
                  cardData.description ? h('p',{text:String(cardData.description)}) : null,
                  Array.isArray(cardData.fields) ? h('div',{class:'nib-room-card-fields'},cardData.fields.slice(0,12).map(field=>h('div',{},h('b',{text:String(field.name||'')}),h('span',{text:String(field.value||'')})))) : null,
                  data.message ? h('p',{text:String(data.message)}) : null,
                  cardData.footer ? h('small',{text:String(cardData.footer)}) : null);
                stream.append(card); stream.scrollTop=stream.scrollHeight; return;
              } catch(error) { pending.remove(); throw error; }
            }
            if (!matches.length) { input.value = text; toast('Nenhum bot instalado oferece o comando /'+commandName+'.',{error:true}); return; }
          }
          await api('POST', url(), { text }); await refresh(true); stream.scrollTop = stream.scrollHeight;
        } catch (e) { input.value = text; oops(e); }
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); } });
      input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(140, input.scrollHeight) + 'px'; });
      foot.replaceChildren(h('div', { class: 'sl-composer' }, c.kind === 'tarefas' ? null : h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Anexar arquivo', onclick: () => picker.click() }, icon('plus')), input, h('button', { type: 'button', class: 'icon-btn sl-send', 'aria-label': 'Enviar', onclick: submit }, icon('send')), picker));
    }

    function paint(withFoot) { paintSwitcher(); paintTabs(); paintHead(); paintMembers(); paintStream(); if (withFoot) paintFoot(); }

    async function channelForm(c, category) {
      const v = await L.formModal({ title: c ? 'Configurar canal' : 'Novo canal', remove: c ? { label: 'Excluir canal' } : null, fields: [{ name: 'name', label: 'Nome', required: true, max: 40, value: c && c.name }, { name: 'kind', label: 'Tipo', type: 'select', value: c ? c.kind : 'chat', options: Object.entries(KINDS).map(([k, x]) => [k, x[0]]) }, { name: 'category', label: 'Categoria', max: 30, value: c ? c.category : category || 'Conversas' }, { name: 'topic', label: 'Assunto', max: 200, value: c && c.topic }, { name: 'locked', label: 'Trancar canal (só quem gerencia canais publica)', type: 'checkbox', value: c && c.locked }] });
      if (!v) return;
      if (v.__remove) { if (await confirmBox('Excluir canal', `Excluir "${c.name}" e todo o conteúdo dele?`, 'Excluir', true)) { await run(() => api('DELETE', `${base}/channels/${c.id}`)); R.load().catch(() => {}); if (c.id === wanted) ctx.go('sala/' + room.id); else stamp = ''; } return; }
      try { const r = await api('POST', c ? `${base}/channels/${c.id}` : `${base}/channels`, v); await R.load(); if (c) { await refresh(true); paintFoot(); } else ctx.go(`sala/${room.id}/${r.channel}`); } catch (e) { oops(e); }
    }

    // Janela de configurações da sala, em abas.
    function settings(start) {
      const owner = room.role === 'owner';
      const tabs = [['geral', 'Visão geral', 'info'], ['membros', 'Membros', 'users'], room.perms.invite && ['convidar', 'Convidar', 'user-plus'], ['permissoes', 'Permissões', 'shield']].filter(Boolean);
      let tab = tabs.some((t) => t[0] === start) ? start : 'geral';
      const nav = h('div', { class: 'set-tabs', role: 'tablist' }); const pane = h('div', { class: 'set-pane' });
      let close;
      const after = async (fn, ok) => { try { await fn(); await refresh(true); await R.load(); if (ok) toast(ok); draw(); } catch (e) { oops(e); } };
      const PANES = {
        geral() {
          const can = room.perms.manageRoom;
          const name = h('input', { class: 'input', maxlength: 40, value: room.name, disabled: !can }), desc = h('input', { class: 'input', maxlength: 200, value: room.desc, disabled: !can });
          let image = room.image || '';
          const preview = h('img', { alt: 'Foto da sala', class: 'room-photo-preview' });
          if (image) preview.src = image; else preview.hidden = true;
          const upload = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', disabled: !can, class: 'input' });
          upload.addEventListener('change', () => {
            const file = upload.files[0]; if (!file) return;
            if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 1024 * 1024) { upload.value = ''; toast('Use PNG, JPG ou WEBP de até 1 MB.', { error: true }); return; }
            const reader = new FileReader(); reader.onload = () => { image = String(reader.result); preview.src = image; preview.hidden = false; }; reader.readAsDataURL(file);
          });
          const remove = L.btn('Remover foto', { kind: 'ghost', onclick: () => { image = ''; preview.hidden = true; upload.value = ''; } });
          const color = h('select', { class: 'select', disabled: !can }, COLORS.map(([v, t]) => { const o = h('option', { value: v, text: t }); if (v === room.color) o.selected = true; return o; }));
          return [field('Nome da sala', name), field('Descrição', desc), field('Cor do ícone', color), can ? h('div', {}, preview, field('Foto da sala (até 1 MB)', upload), remove) : null,
            can ? L.btn('Salvar alterações', { kind: 'primary', onclick: () => after(() => api('POST', base, { name: name.value, desc: desc.value, color: color.value, image }), 'Sala atualizada.') }) : h('p', { class: 'hint', text: 'Sua função não altera os dados da sala.' }),
            h('hr'), owner
              ? L.btn('Excluir sala', { kind: 'danger', ico: 'trash', onclick: async () => { if (!(await confirmBox('Excluir sala', `Excluir "${room.name}" com todos os canais e conteúdos, para todos os membros?`, 'Excluir', true))) return; try { await api('DELETE', base); close(null); await R.load(); ctx.go('salas'); } catch (e) { oops(e); } } })
              : L.btn('Sair da sala', { kind: 'danger', ico: 'logout', onclick: async () => { if (!(await confirmBox('Sair da sala', `Sair de "${room.name}"? Para voltar você precisa de um novo convite.`, 'Sair', true))) return; try { await api('DELETE', `${base}/members/${S.user.id}`); close(null); await R.load(); ctx.go('salas'); } catch (e) { oops(e); } } })];
        },
        membros() {
          const order = ['member', 'mod', 'admin', 'owner'], mine = order.indexOf(room.role);
          return [h('ul', { class: 'rows' }, room.memberList.map((m) => {
            const below = order.indexOf(m.role) < mine && m.id !== S.user.id;
            let control = h('span', { class: 'tag', text: ROLES[m.role] });
            if (below && room.perms.manageRoom) { control = h('select', { class: 'select role-select', 'aria-label': 'Função de ' + m.name }, ['member', 'mod', 'admin'].filter((r) => order.indexOf(r) < mine).map((r) => { const o = h('option', { value: r, text: ROLES[r] }); if (r === m.role) o.selected = true; return o; })); const sel = control; sel.addEventListener('change', () => after(() => api('POST', `${base}/members/${m.id}`, { role: sel.value }), 'Função atualizada.')); }
            return h('li', { class: 'row-line person-row' }, avatar(m, 'sm'), h('b', { class: 'grow', text: m.name + (m.id === S.user.id ? ' (você)' : '') }), control,
              owner && m.id !== S.user.id ? tool('crown', 'Passar a posse', async () => { if (await confirmBox('Passar a posse', `${m.name} vira o dono da sala e você vira Admin.`, 'Passar')) after(() => api('POST', `${base}/transfer`, { userId: m.id }), 'Posse transferida.'); }) : null,
              below && room.perms.kick ? tool('x', 'Remover da sala', async () => { if (await confirmBox('Remover', `Remover ${m.name} da sala?`, 'Remover', true)) after(() => api('DELETE', `${base}/members/${m.id}`), 'Pessoa removida.'); }) : null);
          }))];
        },
        convidar() {
          const input = h('input', { class: 'input', type: 'search', placeholder: 'Digite o nome da pessoa', 'aria-label': 'Procurar conta pelo nome', autocomplete: 'off' });
          const results = h('ul', { class: 'rows' }); let timer, seq = 0;
          const inRoom = (id) => room.memberList.some((m) => m.id === id), invited = (id) => room.invites.some((i) => i.user.id === id);
          const find = async () => {
            const q = input.value.trim(); const my = ++seq;
            if (q.length < 2) return results.replaceChildren(h('li', { class: 'muted', text: 'Digite pelo menos 2 letras do nome.' }));
            try {
              const r = await api('GET', '/api/users/search?q=' + encodeURIComponent(q)); if (my !== seq) return;
              results.replaceChildren(...(r.users.length ? r.users.map((u) => h('li', { class: 'row-line person-row' }, avatar(u, 'sm'), h('b', { class: 'grow', text: u.name }),
                inRoom(u.id) ? h('span', { class: 'tag pos', text: 'Na sala' }) : invited(u.id) ? h('span', { class: 'tag warn', text: 'Convidado' }) : L.btn('Convidar', { small: true, kind: 'primary', onclick: (e) => busy(e.currentTarget, async () => { try { await api('POST', `${base}/invites`, { userId: u.id }); await refresh(true); toast(`Convite enviado para ${u.name}.`); find(); } catch (err) { oops(err); } }) }))) : [h('li', { class: 'muted', text: 'Nenhuma conta com esse nome.' })]));
            } catch (e) { oops(e); }
          };
          input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(find, 250); });
          find(); setTimeout(() => input.focus(), 0);
          return [h('p', { class: 'muted', text: 'Aparecem as contas criadas neste site. A pessoa aceita o convite em Configurações > Convites.' }), input, results,
            room.invites.length ? h('div', {}, h('p', { class: 'plan-group-title', text: 'Convites pendentes' }), h('ul', { class: 'rows' }, room.invites.map((i) => h('li', { class: 'row-line person-row' }, avatar(i.user, 'sm'), h('b', { class: 'grow', text: i.user.name }), tool('x', 'Cancelar convite', () => after(() => api('DELETE', `${base}/invites/${i.id}`))))))) : null];
        },
        permissoes() {
          const cols = ['admin', 'mod', 'member'];
          return [h('p', { class: 'muted', text: owner ? 'O dono pode tudo. Marque o que cada função pode fazer.' : 'Só o dono pode mudar. O dono sempre pode tudo.' }),
            h('div', { class: 'table-scroll' }, h('table', { class: 'table perm-table' }, h('thead', {}, h('tr', {}, h('th', { text: 'Permissão' }), cols.map((c) => h('th', { text: ROLES[c] })))), h('tbody', {}, PERM_LABELS.map(([key, label, hint]) => h('tr', {}, h('td', {}, h('b', { text: label }), h('span', { class: 'muted', text: hint })), cols.map((role) => { const box = h('input', { type: 'checkbox', class: 'switch', 'aria-label': `${label}: ${ROLES[role]}` }); box.checked = room.rolePerms[role][key]; box.disabled = !owner; box.addEventListener('change', () => after(() => api('POST', `${base}/perms`, { perms: { [role]: { [key]: box.checked } } }))); return h('td', {}, box); }))))))];
        },
      };
      function draw() {
        nav.replaceChildren(...tabs.map(([k, t, ic]) => h('button', { type: 'button', role: 'tab', class: 'set-tab', 'aria-selected': String(k === tab), onclick: () => { tab = k; draw(); } }, icon(ic), t)));
        pane.replaceChildren(...PANES[tab]().filter(Boolean));
      }
      draw();
      modal({ title: `Configurações de ${room.name}`, body: h('div', { class: 'room-settings' }, nav, pane), onOpen: (dlg, c) => { close = c; dlg.classList.add('modal-wide'); } });
    }

    paint(true); voiceNow();
    const onCall = () => setTimeout(voiceNow, 1500); document.addEventListener('nb:call', onCall);
    // Atualiza sozinho enquanto a sala está aberta.
    let voiceTick = 0;
    const timer = setInterval(async () => {
      if (!root.isConnected) { document.removeEventListener('nb:call', onCall); return clearInterval(timer); }
      if (document.hidden) return;
      voiceTick = (voiceTick + 1) % 2; if (!voiceTick) voiceNow();
      try { await refresh(false); } catch (e) { if (e.status === 404) { clearInterval(timer); toast('Você não está mais nesta sala.'); await R.load().catch(() => {}); ctx.go('salas'); } }
    }, 3500);
    return root;
  };

  // Verifica convites e respostas do suporte de tempos em tempos.
  setInterval(() => { if (R.loaded && !document.hidden) R.notifications().catch(() => {}); }, 6000);

  window.Rooms = R;
  window.People = { avatar, roomIcon, inviteList, KINDS, ROLES };
})();
