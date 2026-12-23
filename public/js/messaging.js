/* Nairbo Direct — mensagens privadas e presença. */
(function () {
  const { h, icon, toast, api } = UI;
  const P = window.Pages = window.Pages || {};
  const avatar = (u, size) => window.People ? window.People.avatar(u, size || 'md') : h('span', { class: 'ava ava-md', text: (u.name || '?').slice(0,1) });
  const labels = { online:'Disponível', busy:'Ocupado', away:'Ausente', offline:'Offline' };
  const dot = (s) => h('i', { class:'presence-dot is-'+(s||'offline'), title:labels[s]||'Offline' });
  const page = (...children) => h('div', { class:'page direct-page' }, ...children);
  const header = (title, sub, action) => h('header',{class:'page-head direct-head'},
    h('div',{},h('p',{class:'eyebrow',text:'WORKSPACE / PESSOAS'}),h('h1',{text:title}),h('p',{class:'muted',text:sub})),action||null);
  P.bots = () => {
    const root=page(header('Bots externos','Conecte agentes e automações de outros serviços à Nairbo usando credenciais próprias e a API pública.'));
    root.append(
      h('section',{class:'direct-empty'},icon('bot'),h('h2',{text:'Um ponto de entrada para seus bots'}),h('p',{class:'muted',text:'Bots externos podem autenticar com uma chave nb_ e consumir os endpoints documentados da Nairbo. Nunca coloque a chave no navegador ou em código público.'})),
      h('div',{class:'direct-list'},
        h('a',{class:'direct-row',href:'#/api-keys'},icon('key-round'),h('span',{class:'direct-row-copy'},h('b',{text:'Criar chave de integração'}),h('span',{class:'muted',text:'Crie uma chave exclusiva para cada bot ou serviço.'})),icon('arrow-up-right')),
        h('a',{class:'direct-row',href:'/docs',target:'_blank',rel:'noopener'},icon('book-open'),h('span',{class:'direct-row-copy'},h('b',{text:'Documentação da API'}),h('span',{class:'muted',text:'Autenticação Bearer, endpoints, exemplos e limites.'})),icon('arrow-up-right')),
        h('a',{class:'direct-row',href:'#/integracoes'},icon('plug'),h('span',{class:'direct-row-copy'},h('b',{text:'Catálogo de conectores'}),h('span',{class:'muted',text:'Explore serviços que podem ser integrados.'})),icon('arrow-up-right'))
      ),
      h('p',{class:'muted',text:'Disponibilidade atual: a API pública permite integrações financeiras autorizadas. Bots externos já podem listar os espaços autorizados e publicar mensagens em canais onde a conta dona da chave tem permissão. A chave API, porém, possui as permissões gerais da conta; use uma chave dedicada e revogue-a se necessário. Webhooks de saída e permissões independentes por bot ainda não estão disponíveis.'})
    );
    root.dataset.title='Bots externos';return root;
  };
  P.mensagens = async (ctx) => {
    const id=String(ctx.param||'').split('/')[0];
    if(id){
      let data;
      try{data=await api('GET','/api/dm/'+encodeURIComponent(id));}
      catch(e){const n=page(header('Mensagens','Suas conversas privadas.'),h('section',{class:'direct-empty'},icon('message-circle'),h('h2',{text:'Conversa indisponível'}),h('p',{class:'muted',text:e.message}),h('a',{class:'btn btn-secondary',href:'#/mensagens',text:'Voltar às mensagens'})));n.dataset.title='Mensagens';return n;}
      const root=page(),list=h('div',{class:'direct-thread',role:'log','aria-live':'polite'});
      const input=h('textarea',{class:'direct-compose-input',rows:1,placeholder:'Escreva uma mensagem…','aria-label':'Escreva uma mensagem'});
      const draw=()=>{list.replaceChildren(...data.messages.map(m=>h('article',{class:'direct-message'+(m.by===Store.user.id?' mine':'')},
        h('div',{class:'direct-message-avatar'},avatar(m.by===Store.user.id?Store.user:data.person,'sm')),
        h('div',{class:'direct-message-body'},h('div',{class:'direct-message-meta'},h('b',{text:m.by===Store.user.id?'Você':data.person.name}),h('time',{text:new Date(m.ts).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})})),h('p',{text:m.text})))));
        if(!data.messages.length)list.append(h('div',{class:'direct-empty-inline'},h('b',{text:'Esta conversa começa aqui.'}),h('span',{class:'muted',text:'Envie uma mensagem para iniciar o contato.'})));
        list.scrollTop=list.scrollHeight;};
      const send=async()=>{const text=input.value.trim();if(!text)return;input.disabled=true;try{await api('POST','/api/dm/'+id,{text});input.value='';data=await api('GET','/api/dm/'+id);draw();}catch(e){toast(e.message,{error:true});}finally{input.disabled=false;input.focus();}};
      root.append(h('header',{class:'direct-conversation-head'},h('a',{class:'direct-back',href:'#/mensagens','aria-label':'Voltar às conversas'},icon('arrow-left')),avatar(data.person,'lg'),
        h('div',{class:'grow'},h('b',{text:data.person.name}),h('span',{class:'muted direct-status'},dot(data.person.presence.status),labels[data.person.presence.status]||'Offline')),
        h('button',{class:'icon-btn',type:'button','aria-label':'Ver perfil',onclick:()=>window.Profile&&window.Profile.card(data.person.id)},icon('user-round'))),
        list,h('form',{class:'direct-composer',onsubmit:e=>{e.preventDefault();send();}},input,h('button',{class:'direct-send',type:'submit','aria-label':'Enviar mensagem'},icon('arrow-up'))));
      draw();const timer=setInterval(async()=>{if(!root.isConnected)return clearInterval(timer);if(document.hidden)return;try{const n=await api('GET','/api/dm/'+id);if(JSON.stringify(n.messages)!==JSON.stringify(data.messages)){data=n;draw();}}catch{}},4000);
      root.dataset.title='Conversa · '+data.person.name;return root;
    }
    const search=h('input',{class:'input direct-search',type:'search',placeholder:'Encontrar uma pessoa pelo nome…','aria-label':'Encontrar pessoa'});
    const status=h('select',{class:'select direct-status-select','aria-label':'Seu status'},[['online','Disponível'],['busy','Ocupado'],['away','Ausente'],['offline','Ficar offline']].map(([v,t])=>h('option',{value:v,text:t})));
    const results=h('div',{class:'direct-search-results'}),conversations=h('div',{class:'direct-list'});
    const empty=h('div',{class:'direct-empty'},icon('messages-square'),h('h2',{text:'Seu espaço de conversas'}),h('p',{class:'muted',text:'Inicie uma conversa privada. Suas mensagens ficam visíveis apenas para os participantes.'}));
    const root=page(header('Mensagens','Conversas diretas, sem misturar com os espaços de trabalho.',h('button',{class:'btn btn-primary',type:'button',onclick:()=>search.focus()},icon('plus'),'Nova mensagem')));
    const toolbar=h('div',{class:'direct-toolbar'});toolbar.append(search,status);
    const draw=async()=>{try{const r=await api('GET','/api/dm');conversations.replaceChildren(...r.conversations.map(c=>h('a',{class:'direct-row',href:'#/mensagens/'+c.id},
      h('span',{class:'direct-avatar-wrap'},avatar(c.person,'lg'),dot(c.person.presence.status)),
      h('span',{class:'direct-row-copy'},h('b',{text:c.person.name}),h('span',{class:'muted',text:c.lastMessage?(c.lastMessage.mine?'Você: ':'')+c.lastMessage.text:'Comece uma conversa'})),
      c.unread?h('span',{class:'direct-unread',text:String(c.unread)}):null,h('time',{text:c.lastMessage?new Date(c.lastMessage.ts).toLocaleDateString('pt-BR'):''}))));
      if(!r.conversations.length)conversations.replaceChildren(empty);}catch(e){toast(e.message,{error:true});}};
    let debounce;search.addEventListener('input',()=>{clearTimeout(debounce);const q=search.value.trim();if(q.length<2){results.replaceChildren();return;}debounce=setTimeout(async()=>{try{const r=await api('GET','/api/users/search?q='+encodeURIComponent(q));
      results.replaceChildren(...r.users.map(u=>h('button',{class:'direct-result',type:'button',onclick:async()=>{try{const d=await api('POST','/api/dm',{userId:u.id});ctx.go('mensagens/'+d.id);}catch(e){toast(e.message,{error:true});}}},avatar(u,'md'),h('span',{class:'grow'},h('b',{text:u.name}),h('small',{class:'muted',text:'Iniciar conversa'})),icon('arrow-up-right'))));
      if(!r.users.length)results.replaceChildren(h('p',{class:'muted',text:'Nenhuma pessoa encontrada.'}));}catch(e){toast(e.message,{error:true});}},220);});
    status.addEventListener('change',async()=>{try{await api('POST','/api/presence',{status:status.value});try{localStorage.setItem('nb.presence',status.value);}catch{}toast('Status atualizado.');}catch(e){toast(e.message,{error:true});}});
    root.append(toolbar,results,conversations);
    try{const p=await api('GET','/api/presence');status.value=p.presence.status;}catch{}
    await draw();const poll=setInterval(()=>{if(!root.isConnected)return clearInterval(poll);if(!document.hidden)draw();},12000);
    root.dataset.title='Mensagens';return root;
  };
})();
