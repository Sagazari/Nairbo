/* NIB Studio — portal próprio de bots, comandos, permissões e mensagens. */
(function () {
  const { h, icon, toast, api, loader } = UI;
  const P = (window.Pages = window.Pages || {});
  const S = window.Store;
  const scopes = [
    ['rooms.read','Visualizar salas','Consultar as salas em que o bot foi autorizado.'],
    ['messages.read','Ler mensagens','Ler mensagens nos espaços autorizados.'],
    ['messages.send','Enviar mensagens','Publicar respostas e notificações.'],
    ['commands.use','Executar comandos','Receber e executar comandos publicados.'],
    ['members.read','Consultar membros','Ver nomes e perfis básicos dos participantes.'],
    ['members.invite','Convidar membros','Enviar convites quando permitido pela sala.'],
    ['messages.manage','Gerenciar mensagens','Fixar ou remover mensagens.'],
    ['rooms.manage','Gerenciar salas','Alterar configurações de salas autorizadas.'],
    ['dm.receive','Receber mensagens diretas','Receber mensagens privadas enviadas ao bot.'],
    ['dm.send','Responder mensagens diretas','Enviar respostas privadas aos usuários.'],
    ['finance.read','Consultar dados financeiros','Acesso sensível, sujeito a análise especial.'],
    ['business.read','Consultar dados empresariais','Acesso sensível, sujeito a análise especial.']
  ];
  const el = (tag, props, ...children) => h(tag, props || {}, ...children);
  const button = (label, action, cls='nib-btn') => h('button',{type:'button',class:cls,onclick:action},label);
  const field = (label, input, hint='') => el('label',{class:'nib-field'},el('span',{class:'nib-field-label'},label),input,hint?el('small',{class:'nib-muted'},hint):null);
  const input = (placeholder='',type='text') => h('input',{class:'nib-input',type,placeholder,autocomplete:'off'});
  const textArea = (placeholder='') => h('textarea',{class:'nib-input nib-textarea',rows:'3',placeholder});
  const section = (title,desc,content) => el('section',{class:'nib-panel'},el('div',{class:'nib-section-head'},el('div',{},el('h2',{},title),desc?el('p',{class:'nib-muted'},desc):null)),content);
  const pill = (label,kind='') => el('span',{class:'nib-pill '+kind},label);
  const iconBox = (name) => el('span',{class:'nib-icon-box'},icon(name));
  const imagePicker = (label, initial='') => {
    let value=initial||'';
    const file=h('input',{class:'nib-input',type:'file',accept:'image/png,image/jpeg,image/webp'});
    const preview=h('img',{class:'nib-image-preview',alt:label});
    if(value){preview.src=value;preview.hidden=false;}else preview.hidden=true;
    file.addEventListener('change',()=>{
      const picked=file.files&&file.files[0];if(!picked)return;
      if(!['image/png','image/jpeg','image/webp'].includes(picked.type)||picked.size>1024*1024){file.value='';toast('Escolha PNG, JPG ou WEBP de até 1 MB.',{error:true});return;}
      const reader=new FileReader();reader.onload=()=>{value=String(reader.result||'');preview.src=value;preview.hidden=false;};reader.onerror=()=>toast('Não consegui abrir essa imagem.',{error:true});reader.readAsDataURL(picked);
    });
    const remove=button('Remover imagem',()=>{value='';file.value='';preview.removeAttribute('src');preview.hidden=true;},'nib-btn nib-btn-small');
    return {node:el('div',{class:'nib-image-picker'},preview,field(label,file,'Selecione uma imagem PNG, JPG ou WEBP. Máximo de 1 MB.'),remove),value:()=>value};
  };
  const avatar = (bot) => { if(!bot.avatar)return el('span',{class:'nib-avatar nib-avatar-fallback'},icon('bot')); const img=h('img',{class:'nib-avatar',src:bot.avatar,alt:''});img.addEventListener('error',()=>img.replaceWith(el('span',{class:'nib-avatar nib-avatar-fallback'},icon('bot'))));return img; };
  const empty = (title,desc) => el('div',{class:'nib-empty'},icon('bot'),el('b',{},title),el('p',{class:'nib-muted'},desc));
  const goHome = () => { location.hash='#/'; };
  const status = (bot) => bot.online ? pill('Online','is-online') : pill('Offline','is-offline');

  P['nib-studio'] = async (ctx) => {
    const root=el('div',{class:'nib-studio-screen'});
    let bots=[],selected=null,tab='overview',busy=false,dmMessages=[],freshToken='',freshSigningSecret='';
    let botId=String(ctx.param||'').split('/')[0];
    const top=el('header',{class:'nib-topbar'},
      el('a',{class:'nib-brand',href:'#/', 'aria-label':'Voltar para Nairbo'},icon('arrow-left'),el('span',{},'NIB Studio')),
      el('div',{class:'nib-top-meta'},pill('Developer platform','nib-neutral')),
      button('Sair',goHome,'nib-exit'));
    const body=el('div',{class:'nib-studio-body'});
    root.append(top,body);
    const renderList=()=>{
      const sidebar=el('aside',{class:'nib-sidebar'},el('div',{class:'nib-sidebar-title'},'Seus aplicativos'),
        ...bots.map(b=>el('button',{type:'button',class:'nib-bot-nav'+(selected&&selected.id===b.id?' active':''),onclick:()=>{location.hash='#/nib-studio/'+b.id;}},
          avatar(b),el('span',{class:'nib-bot-nav-copy'},el('b',{},b.name),el('small',{},'@'+b.username)),status(b))),
        button('+ Criar bot',()=>{botId='';selected=null;tab='create';draw();},'nib-btn nib-btn-primary'),
        button('Analisar solicitações',()=>{selected=null;tab='reviews';draw();},'nib-btn'),
        el('div',{class:'nib-sidebar-foot'},icon('shield-check'),el('span',{},'Permissões com controle e auditoria')));
      const main=el('main',{class:'nib-main'});
      body.replaceChildren(sidebar,main);
      if(tab==='create'||(!selected&&tab!=='reviews')) return drawCreate(main);
      if(tab==='reviews') return drawReviews(main);
      drawBot(main);
    };
    const drawCreate=(main)=>{
      main.append(el('div',{class:'nib-page-head'},el('div',{},el('span',{class:'nib-eyebrow'},'NOVO APLICATIVO'),el('h1',{},'Crie seu bot'),el('p',{class:'nib-muted'},'Defina a identidade do aplicativo. Você poderá configurar comandos, permissões e infraestrutura depois.'))));
      const name=input('Ex.: Finance Assistant'),username=input('finance-assistant'),bio=textArea('O que seu bot faz?');
      const avatarPick=imagePicker('Foto de perfil'),runtime=input('https://seu-bot.onrender.com','url'),business=h('input',{type:'checkbox'});
      const form=el('form',{class:'nib-panel nib-form'},
        field('Nome do bot',name),field('Identificador',username,'Letras minúsculas, números e hífen.'),
        field('Bio',bio),avatarPick.node,field('Backend HTTPS',runtime,'Endpoint público do serviço que processará os comandos.'),S.user&&S.user.superAdmin?field('Bot Business Empresarial',business,'Disponível somente para o Super Admin.'):null,
        button('Criar aplicativo',null,'nib-btn nib-btn-primary'));
      form.querySelector('button').type='submit';
      form.addEventListener('submit',async e=>{
        e.preventDefault();const submit=form.querySelector('button');submit.disabled=true;submit.textContent='Criando…';
        try{
          const result=await api('POST','/api/bots',{name:name.value,username:username.value,bio:bio.value,avatar:avatarPick.value(),runtimeUrl:runtime.value,business:business.checked});
          bots.unshift(result.bot);selected=result.bot;botId=result.bot.id;freshToken=result.token;freshSigningSecret=result.signingSecret;tab='overview';
          toast('Bot criado com sucesso. Guarde o token exibido no painel.');draw();
        }catch(err){toast(err.message||'Não consegui criar o bot.',{error:true});submit.disabled=false;submit.textContent='Criar aplicativo';}
      });
      main.append(form);
    };
    const drawBot=(main)=>{
      if(!selected)return;
      const b=selected;
      if(freshToken){const secretPanel=el('div',{class:'nib-secret'},el('b',{},'Credenciais do bot — copie agora'),el('p',{class:'nib-muted'},'O token e o segredo de assinatura aparecem somente nesta criação. Guarde ambos no ambiente seguro do backend externo.'),el('small',{class:'nib-muted'},'Token de acesso'),el('code',{},freshToken),button('Copiar token',()=>navigator.clipboard.writeText(freshToken).then(()=>toast('Token copiado.')).catch(()=>toast('Não consegui copiar automaticamente.',{error:true})),'nib-btn nib-btn-primary'),el('small',{class:'nib-muted'},'Segredo HMAC-SHA256'),el('code',{},freshSigningSecret),button('Copiar segredo',()=>navigator.clipboard.writeText(freshSigningSecret).then(()=>toast('Segredo copiado.')).catch(()=>toast('Não consegui copiar automaticamente.',{error:true})),'nib-btn'));main.append(secretPanel);freshToken='';freshSigningSecret='';}
      const nav=el('nav',{class:'nib-tabs'},...[
        ['overview','Visão geral','activity'],['profile','Perfil','user'],['commands','Comandos','code-2'],['permissions','Permissões','shield-check'],['dms','Mensagens diretas','message-circle'],['install','Adicionar à Room','plus'],['settings','Configurações','settings']
      ].map(([id,label,ico])=>el('button',{type:'button',class:'nib-tab'+(tab===id?' active':''),onclick:()=>{tab=id;draw();}},icon(ico),label)));
      main.append(el('div',{class:'nib-page-head nib-bot-heading'},el('div',{class:'nib-bot-identity'},avatar(b),el('div',{},el('div',{class:'nib-title-line'},el('h1',{},b.name),pill('BOT','nib-bot-tag'),b.verified?el('span',{class:'nib-pill is-verified'},icon('badge-check'),' Verificado'):null,b.business?el('span',{class:'nib-pill is-business'},icon('wrench'),' Empresarial'):null),el('p',{class:'nib-muted'},'@'+b.username+' · '+(b.bio||'Sem bio cadastrada')))),el('div',{class:'nib-status-wrap'},status(b),el('small',{class:'nib-muted'},'Presença atualizada pelo backend'))),nav);
      if(tab==='overview') drawOverview(main,b);
      if(tab==='profile') drawProfile(main,b);
      if(tab==='commands') drawCommands(main,b);
      if(tab==='permissions') drawPermissions(main,b);
      if(tab==='dms') drawDms(main,b);
      if(tab==='install') drawInstall(main,b);
      if(tab==='settings') drawSettings(main,b);
    };
    const drawOverview=(main,b)=>{
      const metrics=el('div',{class:'nib-metrics'},...[
        ['Comandos',String(b.commands.length),'code-2'],['Permissões',String(b.grantedScopes.length),'shield-check'],['Estado',b.online?'Online':'Offline','activity']
      ].map(([label,value,ico])=>el('div',{class:'nib-metric'},iconBox(ico),el('small',{},label),el('b',{},value))));
      const runtime=section('Infraestrutura','O bot pode executar em um serviço separado, como Render.',el('div',{class:'nib-runtime'},el('div',{},el('b',{},b.runtimeUrl||'Backend ainda não configurado'),el('p',{class:'nib-muted'},'O NIB envia eventos assinados para /nib/events/command.')),pill(b.runtimeUrl?'Configurado':'Pendente',b.runtimeUrl?'is-online':'is-offline')));
      const actions=el('div',{class:'nib-action-grid'},button('Gerenciar comandos',()=>{tab='commands';draw();}),button('Configurar permissões',()=>{tab='permissions';draw();}),button('Adicionar a uma Room',()=>{tab='install';draw();}));
      const guide=[
        "// Render: NIB_BOT_ID, NIB_BOT_TOKEN e NAIRBO_API_URL",
        "const api = process.env.NAIRBO_API_URL || 'https://nairboo.onrender.com';",
        "async function heartbeat() {",
        "  await fetch(api + '/api/bot-runtime/' + process.env.NIB_BOT_ID + '/ping', {",
        "    method: 'POST', headers: { Authorization: 'Bearer ' + process.env.NIB_BOT_TOKEN }",
        "  });",
        "}",
        "heartbeat(); setInterval(heartbeat, 45_000);",
        "",
        "// No endpoint /nib/events/command, valide o corpo bruto:",
        "const expected = require('node:crypto').createHmac('sha256', process.env.NIB_SIGNING_SECRET).update(rawBody).digest('hex');"
      ].join('\\n');
      const guidePanel=section('Conectar backend no Render','O heartbeat mantém o bot online. Os comandos chegam em POST /nib/events/command com assinatura HMAC-SHA256.',el('pre',{class:'nib-code'},guide),button('Copiar exemplo Node.js',()=>navigator.clipboard.writeText(guide).then(()=>toast('Exemplo copiado.')).catch(()=>toast('Não consegui copiar automaticamente.',{error:true})),'nib-btn'));
      const identity=section('Identificação do bot','Este é o ID interno do aplicativo. Use-o na variável NIB_BOT_ID do backend no Render.',el('div',{class:'nib-runtime'},el('code',{},String(b.id||'')),button('Copiar ID',()=>navigator.clipboard.writeText(String(b.id||'')).then(()=>toast('ID copiado.')).catch(()=>toast('Não consegui copiar automaticamente.',{error:true})),'nib-btn nib-btn-primary')));
      main.append(metrics,identity,runtime,section('Acesso rápido','',actions),guidePanel);
    };
    const drawProfile=(main,b)=>{
      const name=input(b.name),username=input(b.username),bio=textArea(b.bio),avatarPick=imagePicker('Foto de perfil',b.avatar),bannerPick=imagePicker('Banner do perfil',b.banner),runtime=input(b.runtimeUrl,'url');
      const form=el('form',{class:'nib-panel nib-form'},field('Nome público',name),field('Identificador',username),field('Bio',bio),avatarPick.node,bannerPick.node,field('Backend HTTPS',runtime),button('Salvar alterações',null,'nib-btn nib-btn-primary'));
      form.querySelector('button').type='submit';
      form.addEventListener('submit',async e=>{e.preventDefault();try{const r=await api('PATCH','/api/bots/'+b.id,{name:name.value,username:username.value,bio:bio.value,avatar:avatarPick.value(),banner:bannerPick.value(),runtimeUrl:runtime.value});selected=r.bot;bots=bots.map(x=>x.id===b.id?r.bot:x);toast('Perfil atualizado.');draw();}catch(err){toast(err.message||'Falha ao salvar perfil.',{error:true});}});
      main.append(section('Identidade do bot','A foto aparece ao lado do nome nas mensagens e no diretório de aplicativos.',form),section('Verificação oficial','O selo é concedido após análise da Nairbo. Não é automático.',button(b.verified?'Bot verificado':'Solicitar verificação',async()=>{const reason=prompt('Explique por que este bot deve ser verificado:')||'';if(!reason.trim())return;try{await api('POST','/api/bots/'+b.id+'/verification',{reason});toast('Solicitação enviada para análise.');}catch(err){toast(err.message||'Não consegui solicitar a verificação.',{error:true});}},'nib-btn nib-btn-primary')));
    };
    const drawCommands=(main,b)=>{
      const name=input('status'),desc=input('Mostra o estado operacional do serviço');
      const form=el('form',{class:'nib-inline-form'},field('Nome do comando',name),field('Descrição',desc),button('Adicionar comando',null,'nib-btn nib-btn-primary'));
      form.querySelector('button').type='submit';
      form.addEventListener('submit',async e=>{e.preventDefault();try{const r=await api('POST','/api/bots/'+b.id+'/commands',{name:name.value,description:desc.value,responseType:'card'});selected.commands.push(r.command);toast('Comando criado.');draw();}catch(err){toast(err.message||'Falha ao criar comando.',{error:true});}});
      const rows=el('div',{class:'nib-command-list'},...b.commands.map(c=>el('article',{class:'nib-command-row'},el('div',{},el('b',{},'/'+c.name),el('p',{class:'nib-muted'},c.description||'Sem descrição')),pill(c.enabled?'Publicado':'Desativado',c.enabled?'is-online':'is-offline'),button('Testar',async()=>{if(busy)return;busy=true;const wait=el('div',{class:'nib-processing'},el('span',{class:'nib-shimmer-dot'}),el('b',{class:'nib-shimmer-text'},b.name+' está processando...'));main.append(wait);try{const r=await api('POST','/api/bots/'+b.id+'/execute',{command:c.name});wait.remove();toast('Comando processado.');if(r.result&&r.result.card){const card=r.result.card;main.append(section('Resposta do bot','',el('article',{class:'nib-card-response'},el('h3',{},String(card.title||b.name)),el('p',{},String(card.description||'')),...(Array.isArray(card.fields)?card.fields.slice(0,12).map(f=>el('div',{class:'nib-card-field'},el('b',{},String(f.name||'')),el('span',{},String(f.value||'')))):[]),card.footer?el('small',{},String(card.footer)):null)));}else if(r.result&&r.result.message)main.append(section('Resposta do bot','',el('div',{class:'nib-card-response'},String(r.result.message))));}catch(err){wait.remove();toast(err.message||'O bot não respondeu.',{error:true});}finally{busy=false;}},'nib-btn nib-btn-small'),button('Excluir',async()=>{if(!confirm('Excluir o comando /'+c.name+'?'))return;try{await api('DELETE','/api/bots/'+b.id+'/commands/'+c.id);selected.commands=selected.commands.filter(x=>x.id!==c.id);draw();}catch(err){toast(err.message||'Falha ao excluir.',{error:true});}},'nib-btn nib-btn-small nib-btn-danger'))));
      main.append(section('Criar comando','Comandos são publicados com nome, descrição e podem ser executados pelo backend do bot.',form),section('Comandos publicados',b.commands.length?'Teste o processamento no backend configurado.':'Nenhum comando criado ainda.',rows));
    };
    const drawPermissions=(main,b)=>{
      const chosen=new Set();const checks=el('div',{class:'nib-scope-list'},...scopes.map(([id,label,desc])=>{const box=h('input',{type:'checkbox',value:id});box.checked=b.grantedScopes.includes(id);box.disabled=box.checked;box.addEventListener('change',()=>box.checked?chosen.add(id):chosen.delete(id));return el('label',{class:'nib-scope'},box,el('span',{},el('b',{},label),el('small',{},desc)),pill(['members.read','members.invite','messages.manage','rooms.manage','dm.receive','dm.send','finance.read','business.read'].includes(id)?'Análise especial':'Solicitação','nib-neutral'));}));
      const send=button('Solicitar permissões selecionadas',async()=>{if(!chosen.size)return toast('Selecione ao menos uma permissão.',{error:true});try{await api('POST','/api/bots/'+b.id+'/permissions',{scopes:[...chosen]});toast('Solicitação enviada para análise.');}catch(err){toast(err.message||'Falha ao solicitar permissões.',{error:true});}},'nib-btn nib-btn-primary');
      main.append(section('Permissões concedidas e solicitadas','Permissões sensíveis exigem análise. As já concedidas ficam bloqueadas para evitar pedidos duplicados.',checks),send);
    };
    const drawInstall=(main,b)=>{
      const room=input('ID da Room'),checks=el('div',{class:'nib-scope-list'});
      const chosen=new Set(['rooms.read','messages.send','commands.use']);
      for(const [id,label,desc] of scopes.slice(0,10)){const box=h('input',{type:'checkbox',value:id});box.checked=chosen.has(id);box.addEventListener('change',()=>box.checked?chosen.add(id):chosen.delete(id));checks.append(el('label',{class:'nib-scope'},box,el('span',{},el('b',{},label),el('small',{},desc))));}
      main.append(section('Adicionar bot a uma Room','Informe o identificador da Room e selecione somente os acessos necessários.',el('div',{class:'nib-form'},field('Room ID',room),checks,button('Enviar solicitação',async()=>{if(!room.value.trim())return toast('Informe o ID da Room.',{error:true});try{await api('POST','/api/bots/'+b.id+'/install',{roomId:room.value.trim(),scopes:[...chosen]});toast('Bot adicionado à Room. Permissões sensíveis seguem para análise.');}catch(err){toast(err.message||'Falha ao solicitar acesso.',{error:true});}},'nib-btn nib-btn-primary'))));
      const installedRooms=el('div',{class:'nib-installed-list'},el('span',{class:'nib-muted'},'Carregando Rooms…'));
      main.append(section('Rooms instaladas','Você pode revogar o acesso do bot a qualquer momento.',installedRooms));
      api('GET','/api/rooms').then(result=>{
        const names=new Map((result.rooms||[]).map(item=>[item.id,item.name]));
        installedRooms.replaceChildren(...(b.rooms||[]).map(roomId=>el('div',{class:'nib-installed-room'},el('span',{},el('b',{},names.get(roomId)||'Room'),el('small',{class:'nib-muted'},roomId)),button('Remover',async()=>{try{await api('DELETE','/api/bots/'+b.id+'/rooms/'+roomId);selected.rooms=(selected.rooms||[]).filter(x=>x!==roomId);toast('Acesso revogado.');draw();}catch(err){toast(err.message||'Não consegui revogar o acesso.',{error:true});}},'nib-btn nib-btn-small nib-btn-danger'))));
        if(!(b.rooms||[]).length)installedRooms.append(el('span',{class:'nib-muted'},'Este bot ainda não está em nenhuma Room.'));
      }).catch(()=>installedRooms.replaceChildren(el('span',{class:'nib-muted'},'Não foi possível carregar as Rooms.')));
    };
    const drawDms=(main,b)=>{
      const inbox=el('div',{class:'nib-inbox'}),threads=el('aside',{class:'nib-inbox-threads'}),panel=el('div',{class:'nib-inbox-panel'});
      let all=[],selectedUserId='';
      const paint=()=>{
        const grouped=new Map();
        for(const message of all){if(!grouped.has(message.userId))grouped.set(message.userId,[]);grouped.get(message.userId).push(message);}
        const entries=[...grouped.entries()].sort((a,b)=>(b[1][b[1].length-1]?.createdAt||0)-(a[1][a[1].length-1]?.createdAt||0));
        if(!grouped.has(selectedUserId))selectedUserId=entries[0]?.[0]||'';
        threads.replaceChildren(...entries.map(([uid,messages])=>el('button',{type:'button',class:'nib-inbox-thread'+(uid===selectedUserId?' active':''),onclick:()=>{selectedUserId=uid;paint();}},el('span',{class:'nib-inbox-face'},icon('user')),el('span',{},el('b',{},messages.find(m=>m.author==='user')?.userName||'Usuário'),el('small',{},messages[messages.length-1]?.text||'')))));
        if(!selectedUserId){panel.replaceChildren(empty('Sua caixa de entrada está vazia','Quando alguém iniciar uma conversa com seu bot, ela aparecerá aqui.'));return;}
        const messages=grouped.get(selectedUserId)||[],lastUser=[...messages].reverse().find(m=>m.author==='user');
        const history=el('div',{class:'nib-chat-messages'},...messages.map(m=>el('div',{class:'nib-chat-line '+(m.author==='user'?'from-user':'from-bot')},el('div',{class:'nib-chat-bubble'},el('small',{},m.author==='user'?(m.userName||'Usuário'):b.name),el('p',{},m.text),el('time',{},new Date(m.createdAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}))))));
        const compose=input('Responder a '+(messages.find(m=>m.author==='user')?.userName||'usuário')+'…');
        const replyButton=button('Responder',null,'nib-btn nib-btn-primary');replyButton.disabled=!(b.grantedScopes||[]).includes('dm.send')||b.settings?.allowDm===false;const form=el('form',{class:'nib-chat-compose'},compose,replyButton);form.querySelector('button').type='submit';if(replyButton.disabled)compose.placeholder='Solicite dm.send para responder mensagens';
        form.addEventListener('submit',async e=>{e.preventDefault();if(!lastUser||!compose.value.trim())return;try{const r=await api('POST','/api/bots/'+b.id+'/dms/'+lastUser.id+'/reply',{text:compose.value});all.push(r.message);paint();}catch(err){toast(err.message||'Não consegui enviar a resposta.',{error:true});}});
        panel.replaceChildren(el('div',{class:'nib-inbox-chat-head'},el('span',{class:'nib-inbox-face'},icon('user')),el('div',{},el('b',{},messages.find(m=>m.author==='user')?.userName||'Usuário'),el('small',{},'Conversa privada')),status(b)),history,form);
        history.scrollTop=history.scrollHeight;
      };
      inbox.append(threads,panel);
      main.append(section('Caixa de entrada','Conversas privadas recebidas pelo seu bot, organizadas por usuário.',inbox),button('Explorar bots por nome',()=>{location.hash='#/bot-directory';},'nib-btn'));
      api('GET','/api/bots/'+b.id+'/dms').then(r=>{all=r.messages||[];paint();}).catch(err=>toast(err.message||'Não consegui carregar as mensagens.',{error:true}));
    };
    const drawSettings=(main,b)=>{
      const current=b.settings||{allowInvites:false,allowDm:true,showStatus:true,allowRoomAdd:true};
      const options=[['allowInvites','Permitir convites','Permite que o bot envie convites quando tiver a permissão necessária.'],['allowDm','Permitir mensagens diretas','Aceita novas conversas privadas com usuários.'],['showStatus','Exibir status online','Mostra a presença do bot no perfil e nos diretórios.'],['allowRoomAdd','Permitir adição a Rooms','Permite receber solicitações para entrar em salas.']];
      const checks=el('div',{class:'nib-scope-list'},...options.map(([key,label,desc])=>{const box=h('input',{type:'checkbox'});box.checked=current[key]!==false;return el('label',{class:'nib-scope'},box,el('span',{},el('b',{},label),el('small',{},desc)));}));
      main.append(section('Privacidade e convites','Essas preferências não substituem as permissões concedidas pela Nairbo ou pelos administradores das Rooms.',checks),button('Salvar configurações',async()=>{const values={};[...checks.querySelectorAll('input')].forEach((box,i)=>values[options[i][0]]=box.checked);try{const r=await api('PATCH','/api/bots/'+b.id,{settings:values});selected=r.bot;bots=bots.map(x=>x.id===b.id?r.bot:x);toast('Configurações salvas.');}catch(err){toast(err.message||'Falha ao salvar configurações.',{error:true});}},'nib-btn nib-btn-primary'),
         section('Credenciais e segurança','Redefinir as credenciais revoga imediatamente o token e o segredo anteriores. Atualize as variáveis no backend do bot.',button('Redefinir token e segredo',async()=>{if(!confirm('Redefinir as credenciais deste bot? O backend deixará de autenticar até receber os novos valores.'))return;try{const r=await api('POST','/api/bots/'+b.id+'/credentials/reset',{});freshToken=r.token;freshSigningSecret=r.signingSecret;toast('Credenciais redefinidas. Copie e atualize seu backend agora.');draw();}catch(err){toast(err.message||'Não foi possível redefinir as credenciais.',{error:true});}},'nib-btn nib-btn-primary')),
         section('Zona de perigo','Excluir remove o bot, seus comandos, solicitações e mensagens associadas. Esta ação não pode ser desfeita.',button('Excluir bot permanentemente',async()=>{if(!confirm('Excluir permanentemente o bot '+b.name+'? Essa ação não pode ser desfeita.'))return;try{await api('DELETE','/api/bots/'+b.id);bots=bots.filter(x=>x.id!==b.id);selected=null;botId='';tab='create';toast('Bot excluído.');draw();}catch(err){toast(err.message||'Não foi possível excluir o bot.',{error:true});}},'nib-btn nib-btn-danger')));
    };
    const drawReviews=async(main)=>{
      main.append(el('div',{class:'nib-page-head'},el('span',{class:'nib-eyebrow'},'CONTROLE DE CONFIANÇA'),el('h1',{},'Análise de permissões'),el('p',{class:'nib-muted'},'Solicitações sensíveis e de acesso global aguardando revisão do Super Admin.')));
      try{const [r,v]=await Promise.all([api('GET','/api/bots/reviews'),api('GET','/api/bots/verification')]);main.append(section('Permissões pendentes','',el('div',{class:'nib-review-list'},...(r.reviews||[]).filter(x=>x.status==='pending').map(x=>el('article',{class:'nib-review'},el('b',{},x.bot?x.bot.name:'Bot removido'),el('p',{class:'nib-muted'},x.scopes.join(' · ')),button('Aprovar',async()=>{await api('POST','/api/bots/reviews/'+x.id,{approved:true});toast('Permissões aprovadas.');draw();},'nib-btn nib-btn-primary'),button('Recusar',async()=>{await api('POST','/api/bots/reviews/'+x.id,{approved:false});toast('Solicitação recusada.');draw();},'nib-btn nib-btn-danger'))))),section('Verificação de bots','',el('div',{class:'nib-review-list'},...(v.requests||[]).filter(x=>x.status==='pending').map(x=>el('article',{class:'nib-review'},el('b',{},x.bot?x.bot.name:'Bot removido'),el('p',{class:'nib-muted'},x.reason||'Sem justificativa'),button('Conceder selo',async()=>{await api('POST','/api/bots/verification/'+x.id,{approved:true});toast('Bot verificado.');draw();},'nib-btn nib-btn-primary'),button('Recusar',async()=>{await api('POST','/api/bots/verification/'+x.id,{approved:false});toast('Solicitação recusada.');draw();},'nib-btn nib-btn-danger'))))));}
      catch(err){main.append(empty('Área restrita','Somente o Super Admin pode analisar estas solicitações.'));}
    };
    const draw=()=>renderList();
    try{
      const result=await api('GET','/api/bots');bots=result.bots||[];
      if(botId)selected=bots.find(b=>b.id===botId)||null;
      if(!selected&&bots.length&&tab!=='create')selected=bots[0];
      if(tab==='reviews')selected=null;
      draw();
    }catch(err){body.append(empty('Não foi possível carregar o NIB Studio',err.message||'Tente novamente.'));}
    return root;
  };

  P['bot-directory'] = async () => {
    const root=el('div',{class:'nib-studio-screen nib-directory-screen'});
    const top=el('header',{class:'nib-topbar'},el('a',{class:'nib-brand',href:'#/nib-studio', 'aria-label':'Voltar ao NIB Studio'},icon('arrow-left'),el('span',{},'Diretório de bots')),pill('NIB','nib-neutral'),button('Sair',goHome,'nib-exit'));
    const body=el('div',{class:'nib-directory-layout'}),list=el('aside',{class:'nib-directory-list'}),chat=el('main',{class:'nib-directory-chat'});
    const search=input('Pesquisar por nome ou identificador');search.addEventListener('input',()=>loadList());
    let active=null,messages=[];
    const drawChat=()=>{
      if(!active){chat.replaceChildren(empty('Escolha um bot','Pesquise pelo nome e abra uma conversa privada.'));return;}
      const history=el('div',{class:'nib-chat-messages'});
      history.replaceChildren(...messages.map(m=>el('div',{class:'nib-chat-line '+(m.author==='user'?'from-user':'from-bot')},el('div',{class:'nib-chat-bubble'},el('small',{},m.author==='user'?'Você':active.name),el('p',{},m.text),el('time',{},new Date(m.createdAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}))))));
      const compose=input('Mensagem para @'+active.username);
      const form=el('form',{class:'nib-chat-compose'},compose,button('Enviar',null,'nib-btn nib-btn-primary'));form.querySelector('button').type='submit';
      form.addEventListener('submit',async e=>{e.preventDefault();if(!compose.value.trim())return;try{const r=await api('POST','/api/bot-directory/'+active.id+'/dms',{text:compose.value});messages.push(r.message);compose.value='';drawChat();}catch(err){toast(err.message||'Este bot não aceita mensagens diretas.',{error:true});}});
      chat.replaceChildren(el('div',{class:'nib-directory-chat-head'},avatar(active),el('div',{},el('b',{},active.name),el('small',{},'@'+active.username+' · '+(active.online?'Online':'Offline'))),status(active)),history,form);
      history.scrollTop=history.scrollHeight;
    };
    const loadList=async()=>{try{const r=await api('GET','/api/bot-directory?q='+encodeURIComponent(search.value));list.replaceChildren(search,...(r.bots||[]).map(b=>el('button',{type:'button',class:'nib-directory-bot'+(active&&active.id===b.id?' active':''),onclick:async()=>{active=b;const d=await api('GET','/api/bot-directory/'+b.id+'/dms');messages=d.messages||[];loadList();drawChat();}},avatar(b),el('span',{},el('b',{},b.name),el('small',{},'@'+b.username)),status(b))));if(!(r.bots||[]).length)list.append(empty('Nenhum bot encontrado','Tente outro nome ou identificador.'));}catch(err){list.replaceChildren(empty('Diretório indisponível',err.message||'Tente novamente.'));}};
    body.append(list,chat);root.append(top,body);await loadList();drawChat();return root;
  };
  P['scup-code'] = () => {
    const root=el('div',{class:'nib-studio-screen nib-coming-soon'});
    root.append(el('header',{class:'nib-topbar'},el('a',{class:'nib-brand',href:'#/nib-studio'},icon('arrow-left'),el('span',{},'ScupCode')),pill('Em breve','nib-coming-tag'),button('Sair',goHome,'nib-exit')),
      el('main',{class:'nib-coming-content'},icon('code-2'),el('span',{class:'nib-eyebrow'},'AMBIENTE DE DESENVOLVIMENTO'),el('h1',{},'ScupCode'),el('p',{class:'nib-muted'},'Um ambiente próprio para desenvolver, testar e publicar integrações e aplicações conectadas à Nairbo e ao NIB.'),el('div',{class:'nib-coming-features'},pill('Editor de código'),pill('Ambientes de teste'),pill('Deploy e logs'))));
    return root;
  };
})();