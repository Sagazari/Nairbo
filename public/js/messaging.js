/* Nairbo Direct — mensagens privadas e presença. */
(function () {
  const { h, icon, toast, api } = UI;
  const P = window.Pages = window.Pages || {};
  const avatar = (u, size) => window.People ? window.People.avatar(u, size || 'md') : h('span', { class: 'ava ava-md', text: (u.name || '?').slice(0,1) });
  const statusLabel = { online: 'Disponível', busy: 'Ocupado', away: 'Ausente', offline: 'Offline' };
  const statusDot = (status) => h('i', { class: 'presence-dot is-' + (status || 'offline'), title: statusLabel[status] || 'Offline', 'aria-label': statusLabel[status] || 'Offline' });
  const page = (...children) => h('div', { class: 'page direct-page' }, ...children);
  const header = (title, sub, action) => h('header', { class: 'page-head direct-head' },
    h('div', {}, h('p', { class: 'eyebrow', text: 'WORKSPACE / PESSOAS' }), h('h1', { text: title }), h('p', { class: 'muted', text: sub })),
    action || null
  );

  P.mensagens = async (ctx) => {
    const id = String(ctx.param || '').split('/')[0];
    if (id) {
      let data;
      try { data = await api('GET', '/api/dm/' + encodeURIComponent(id)); }
      catch (e) { const n = page(header('Mensagens', 'Suas conversas privadas.'), h('section', { class: 'direct-empty' }, icon('message-circle'), h('h2', { text: 'Conversa indisponível' }), h('p', { class: 'muted', text: e.message }), h('a', { class: 'btn btn-secondary', href: '#/mensagens', text: 'Voltar às mensagens' }))); n.dataset.title='Mensagens'; return n; }
      const root = page();
      const list = h('div', { class: 'direct-thread', role: 'log', 'aria-live': 'polite' });
      const input = h('textarea', { class: 'direct-compose-input', rows: 1, placeholder: 'Escreva uma mensagem…', 'aria-label': 'Escreva uma mensagem' });
      const send = async () => {
        const text = input.value.trim(); if (!text) return;
        input.disabled = true;
        try { await api('POST', '/api/dm/' + id, { text }); input.value=''; data = await api('GET', '/api/dm/' + id); draw(); }
        catch(e) { toast(e.message, { error:true }); }
        finally { input.disabled=false; input.focus(); }
      };
      const draw = () => {
        list.replaceChildren(...data.messages.map(m => h('article', { class: 'direct-message' + (m.by === (window.Store && Store.user && Store.user.id) ? ' mine' : '') },
          h('div', { class: 'direct-message-avatar' }, m.by === (window.Store && Store.user && Store.user.id) ? avatar(Store.user,'sm') : avatar(data.person,'sm')),
          h('div', { class: 'direct-message-body' }, h('div', { class: 'direct-message-meta' }, h('b', { text: m.by === (window.Store && Store.user && Store.user.id) ? 'Você' : data.person.name }), h('time', { text: new Date(m.ts).toLocaleString('pt-BR', { dateStyle:'short', timeStyle:'short' }) })), h('p', { text: m.text }))
        )));
        if (!data.messages.length) list.append(h('div', { class: 'direct-empty-inline' }, h('b', { text: 'Esta conversa começa aqui.' }), h('span', { class:'muted', text:'Envie uma mensagem para iniciar o contato.' })));
        list.scrollTop = list.scrollHeight;
      };
      root.append(h('header', { class: 'direct-conversation-head' },
        h('a', { class:'direct-back', href:'#/mensagens', 'aria-label':'Voltar às conversas' }, icon('arrow-left')),
        avatar(data.person,'lg'), h('div', { class:'grow' }, h('b', { text:data.person.name }), h('span', { class:'muted direct-status' }, statusDot(data.person.presence.status), statusLabel[data.person.presence.status] || 'Offline')),
        h('button', { class:'icon-btn', type:'button', title:'Ver perfil', 'aria-label':'Ver perfil', onclick:()=>window.Profile && window.Profile.card(data.person.id) }, icon('user-round'))
      ), list, h('form', { class:'direct-composer', onsubmit:(e)=>{ e.preventDefault(); send(); } }, input, h('button', { class:'direct-send', type:'submit', 'aria-label':'Enviar mensagem' }, icon('arrow-up'))));
      draw();
      const timer=setInterval(async()=>{ if(!root.isConnected) return clearInterval(timer); if(document.hidden) return; try { const next=await api('GET','/api/dm/'+id); if(JSON.stringify(next.messages)!==JSON.stringify(data.messages)){data=next;draw();} } catch {} },4000);
      root.dataset.title='Conversa · '+data.person.name; return root;
    }

    const root = page(header('Mensagens', 'Conversas diretas, sem misturar com os espaços de trabalho.', h('button', { class:'btn btn-primary', type:'button', onclick:()=>search.focus() }, icon('plus'), 'Nova mensagem')));
    const toolbar = h('div', { class:'direct-toolbar' });
    const search = h('input', { class:'input direct-search', type:'search', placeholder:'Encontrar uma pessoa pelo nome…', 'aria-label':'Encontrar pessoa' });
    const status = h('select', { class:'select direct-status-select', 'aria-label':'Seu status' }, [['online','Disponível'],['busy','Ocupado'],['away','Ausente'],['offline','Ficar offline']].map(([v,t])=>h('option',{value:v,text:t})));
    const results = h('div', { class:'direct-search-results' });
    const conversations = h('div', { class:'direct-list' });
    const empty = h('div', { class:'direct-empty' }, icon('messages-square'), h('h2',{text:'Seu espaço de conversas'}), h('p',{class:'muted',text:'Inicie uma conversa privada com alguém da Nairbo. Suas mensagens ficam visíveis apenas para os participantes.'}));
    const draw = async () => {
      try {
        const r=await api('GET','/api/dm');
        conversations.replaceChildren(...r.conversations.map(c=>h('a',{class:'direct-row',href:'#/mensagens/'+c.id},
          h('span',{class:'direct-avatar-wrap'},avatar(c.person,'lg'),statusDot(c.person.presence.status)),
          h('span',{class:'direct-row-copy'},h('b',{text:c.person.name}),h('span',{class:'muted',text:c.lastMessage ? (c.lastMessage.mine?'Você: ':'')+c.lastMessage.text : 'Comece uma conversa'})),
          c.unread?h('span',{class:'direct-unread',text:String(c.unread)}):null,
          h('time',{text:c.lastMessage?new Date(c.lastMessage.ts).toLocaleDateString('pt-BR'):''})
        )));
        if(!r.conversations.length) conversations.replaceChildren(empty);
      } catch(e) { toast(e.message,{error:true}); }
    };
    let timer;
    const find=async()=>{
      clearTimeout(timer); const q=search.value.trim();
      if(q.length<2){results.replaceChildren();return;}
      timer=setTimeout(async()=>{try{
        const r=await api('GET','/api/users/search?q='+encodeURIComponent(q));
        results.replaceChildren(...r.users.map(u=>h('button',{class:'direct-result',type:'button',onclick:async()=>{try{const d=await api('POST','/api/dm',{userId:u.id});ctx.go('mensagens/'+d.id);}catch(e){toast(e.message,{error:true});}}},
          avatar(u,'md'),h('span',{class:'grow'},h('b',{text:u.name}),h('small',{class:'muted',text:'Iniciar conversa'})),icon('arrow-up-right'))));
        if(!r.users.length)results.replaceChildren(h('p',{class:'muted',text:'Nenhuma pessoa encontrada.'}));
      }catch(e){toast(e.message,{error:true});}},220);
    };
    search.addEventListener('input',find);
    status.addEventListener('change',async()=>{try{await api('POST','/api/presence',{status:status.value});toast('Status atualizado.');}catch(e){toast(e.message,{error:true});}});
    root.append(toolbar.append(search,status),results,conversations);
    try { const p=await api('GET','/api/presence'); status.value=p.presence.status; } catch {}
    await draw();
    const poll=setInterval(()=>{if(!root.isConnected)return clearInterval(poll);if(!document.hidden)draw();},12000);
    root.dataset.title='Mensagens'; return root;
  };
})();
