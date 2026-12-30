/* Central de conectores Nairbo — catálogo e detalhes com navegação inspirada em diretórios de integrações. */
(function () {
  const { h, icon } = UI;
  const P = (window.Pages = window.Pages || {});
  const providers = [
    { id:'gmail', name:'Gmail', group:'Comunicação', logo:'gmail', color:'#EA4335', desc:'Pesquise mensagens, organize conversas e prepare respostas com contexto.', vendor:'Google', portal:'https://console.cloud.google.com/apis/credentials', docs:'https://developers.google.com/gmail/api', scopes:['Conta Google selecionada','Leitura de mensagens conforme escopos aprovados','Acesso revogável nas configurações da Conta Google'], url:'https://gmail.googleapis.com/', added:'Google Workspace' },
    { id:'calendar', name:'Google Calendar', group:'Produtividade', logo:'googlecalendar', color:'#4285F4', desc:'Organize sua agenda, consulte eventos e coordene reuniões.', vendor:'Google', portal:'https://console.cloud.google.com/apis/credentials', docs:'https://developers.google.com/calendar/api', scopes:['Calendários selecionados','Leitura e edição conforme escopos aprovados','Acesso revogável pela Conta Google'], url:'https://www.googleapis.com/calendar/v3/', added:'Google Workspace' },
    { id:'drive', name:'Google Drive', group:'Arquivos', logo:'googledrive', color:'#0F9D58', desc:'Encontre, leia e organize arquivos do seu espaço de trabalho.', vendor:'Google', portal:'https://console.cloud.google.com/apis/credentials', docs:'https://developers.google.com/drive/api', scopes:['Arquivos selecionados ou autorizados','Leitura e gravação conforme escopos','Acesso revogável pela Conta Google'], url:'https://www.googleapis.com/drive/v3/', added:'Google Workspace' },
    { id:'sheets', name:'Google Sheets', group:'Produtividade', logo:'googlesheets', color:'#0F9D58', desc:'Leia, analise e atualize planilhas com autorização da sua conta.', vendor:'Google', portal:'https://console.cloud.google.com/apis/credentials', docs:'https://developers.google.com/sheets/api', scopes:['Planilhas selecionadas','Leitura e edição conforme escopos','Acesso revogável pela Conta Google'], url:'https://sheets.googleapis.com/', added:'Google Workspace' },
    { id:'notion', name:'Notion', group:'Produtividade', logo:'notion', color:'#888888', desc:'Pesquise páginas, consulte informações e organize seu workspace.', vendor:'Notion', portal:'https://www.notion.so/profile/integrations', docs:'https://developers.notion.com/', scopes:['Workspace selecionado','Páginas e bancos de dados compartilhados','Permissões definidas na autorização'], url:'https://api.notion.com/v1/', added:'Notion API' },
    { id:'slack', name:'Slack', group:'Comunicação', logo:'slack', color:'#611F69', desc:'Envie mensagens, consulte canais e conecte fluxos de trabalho da equipe.', vendor:'Slack', portal:'https://api.slack.com/apps', docs:'https://api.slack.com/docs', scopes:['Workspace escolhido','Canais e mensagens autorizados','Escopos definidos pelo administrador'], url:'https://slack.com/api/', added:'Slack API' },
    { id:'canva', name:'Canva', group:'Design e criação', logo:'canva', color:'#7D2AE8', desc:'Pesquise, crie e exporte designs para seus materiais e campanhas.', vendor:'Canva', portal:'https://www.canva.com/developers/', docs:'https://www.canva.dev/docs/', scopes:['Conta Canva selecionada','Designs autorizados','Permissões aprovadas pelo Canva'], url:'https://api.canva.com/rest/v1/', added:'Canva Connect API' },
    { id:'docs', name:'Google Docs', group:'Produtividade', logo:'googledocs', color:'#4285F4', desc:'Crie, edite e consulte documentos do Google Docs.', vendor:'Google', portal:'https://console.cloud.google.com/apis/credentials', docs:'https://developers.google.com/docs/api', scopes:['Documentos selecionados','Leitura e edição conforme escopos','Acesso revogável pela Conta Google'], url:'https://docs.googleapis.com/', added:'Google Workspace' },
    { id:'microsoft365', name:'Microsoft 365', group:'Produtividade', logo:'microsoft', color:'#D83B01', desc:'Acesse arquivos, e-mails, calendários e documentos Microsoft 365.', vendor:'Microsoft', portal:'https://entra.microsoft.com/', docs:'https://learn.microsoft.com/graph/', scopes:['Conta Microsoft selecionada','Serviços escolhidos no consentimento','Permissões administráveis no Microsoft Entra'], url:'https://graph.microsoft.com/v1.0/', added:'Microsoft Graph' },
    { id:'instagram', name:'Instagram', group:'Redes sociais', logo:'instagram', color:'#D62976', desc:'Prepare integrações de conteúdo e métricas para contas profissionais.', vendor:'Meta', portal:'https://developers.facebook.com/', docs:'https://developers.facebook.com/docs/instagram-platform/', scopes:['Conta profissional elegível','Mídias e insights autorizados','Permissões sujeitas à análise da Meta'], url:'https://graph.facebook.com/', added:'Meta for Developers' },
    { id:'tiktok', name:'TikTok', group:'Redes sociais', logo:'tiktok', color:'#25F4EE', desc:'Conecte fluxos de conteúdo e publicação conforme as permissões aprovadas.', vendor:'TikTok', portal:'https://developers.tiktok.com/', docs:'https://developers.tiktok.com/doc/', scopes:['Identidade básica','Conteúdo autorizado','Publicação sujeita à aprovação do aplicativo'], url:'https://open.tiktokapis.com/', added:'TikTok for Developers' },
    { id:'facebook', name:'Facebook', group:'Redes sociais', logo:'facebook', color:'#0866FF', desc:'Integre páginas e ativos empresariais autorizados pela Meta.', vendor:'Meta', portal:'https://developers.facebook.com/', docs:'https://developers.facebook.com/docs/', scopes:['Páginas administradas','Informações autorizadas','Ações permitidas pela Meta'], url:'https://graph.facebook.com/', added:'Meta for Developers' },
    { id:'whatsapp', name:'WhatsApp Business', group:'Comunicação', logo:'whatsapp', color:'#25D366', desc:'Prepare o canal de mensagens da empresa pela plataforma oficial.', vendor:'Meta', portal:'https://developers.facebook.com/docs/whatsapp/', docs:'https://developers.facebook.com/docs/whatsapp/cloud-api/', scopes:['Conta WhatsApp Business','Número empresarial','Modelos e mensagens conforme aprovação'], url:'https://graph.facebook.com/', added:'Meta for Developers' },
    { id:'linkedin', name:'LinkedIn', group:'Redes sociais', logo:'linkedin', color:'#0A66C2', desc:'Conecte sua identidade profissional e páginas autorizadas.', vendor:'LinkedIn', portal:'https://www.linkedin.com/developers/', docs:'https://learn.microsoft.com/linkedin/', scopes:['Identidade básica','Organizações autorizadas','Permissões aprovadas pelo LinkedIn'], url:'https://api.linkedin.com/v2/', added:'LinkedIn Developers' },
    { id:'youtube', name:'YouTube', group:'Vídeo', logo:'youtube', color:'#FF0033', desc:'Conecte canais para consultar dados e gerenciar conteúdo autorizado.', vendor:'Google', portal:'https://console.cloud.google.com/apis/credentials', docs:'https://developers.google.com/youtube/v3', scopes:['Canal selecionado','Dados permitidos pela API','Ações sujeitas às políticas Google'], url:'https://youtube.googleapis.com/youtube/v3/', added:'YouTube Data API' },
    { id:'telegram', name:'Telegram', group:'Comunicação', logo:'telegram', color:'#229ED9', desc:'Configure bots e notificações para equipes e operações.', vendor:'Telegram', portal:'https://core.telegram.org/bots', docs:'https://core.telegram.org/bots/api', scopes:['Bot escolhido','Mensagens recebidas e enviadas pelo bot','Permissões do grupo'], url:'https://api.telegram.org/', added:'Telegram Bot API' },
    { id:'shopify', name:'Shopify', group:'Comércio e compras', logo:'shopify', color:'#95BF47', desc:'Conecte sua loja para fluxos de catálogo e operação comercial.', vendor:'Shopify', portal:'https://shopify.dev/', docs:'https://shopify.dev/docs/api', scopes:['Loja selecionada','Produtos e pedidos autorizados','Escopos aprovados pela loja'], url:'https://shopify.dev/', added:'Shopify API' },
    { id:'zapier', name:'Zapier', group:'Automação', logo:'zapier', color:'#FF4A00', desc:'Conecte automações entre serviços e fluxos externos.', vendor:'Zapier', portal:'https://platform.zapier.com/', docs:'https://docs.zapier.com/', scopes:['Conta Zapier','Fluxos selecionados','Permissões definidas na plataforma'], url:'https://platform.zapier.com/', added:'Zapier Platform' },
    { id:'elevenlabs', name:'ElevenLabs', group:'Design e criação', logo:'elevenlabs', color:'#111111', desc:'Integre recursos de voz e áudio para experiências da sua empresa.', vendor:'ElevenLabs', portal:'https://elevenlabs.io/app/settings/api-keys', docs:'https://elevenlabs.io/docs', scopes:['Conta ElevenLabs','Recursos habilitados na conta','Uso conforme plano e permissões'], url:'https://api.elevenlabs.io/', added:'ElevenLabs API' }
  ];
  providers.push(
    {id:'claude',name:'Claude',group:'Inteligência artificial',logo:null,color:'#d97757',vendor:'Anthropic',portal:'https://console.anthropic.com/',docs:'https://docs.anthropic.com/',scopes:['Conta Anthropic selecionada','Uso de API conforme credenciais e limites','Permissões e custos administrados na Anthropic'],url:'https://api.anthropic.com/',status:'queued',desc:'Integração planejada para modelos Claude e fluxos de trabalho assistidos.'},
    {id:'lovable',name:'Lovable',group:'Desenvolvimento',logo:null,color:'#e86b55',vendor:'Lovable',portal:'https://lovable.dev/',docs:'https://docs.lovable.dev/',scopes:['Workspace selecionado','Projetos e repositórios autorizados quando suportados','Acesso sujeito aos recursos oficiais disponíveis'],url:'https://lovable.dev/',status:'queued',desc:'Integração planejada para conectar projetos e fluxos de criação de aplicações.'},
    {id:'cursor',name:'Cursor',group:'Desenvolvimento',logo:null,color:'#64748b',vendor:'Anysphere',portal:'https://www.cursor.com/',docs:'https://docs.cursor.com/',scopes:['Workspace selecionado','Acesso futuro a projetos e contexto autorizado','Recursos sujeitos à disponibilidade oficial'],url:'https://www.cursor.com/',status:'queued',desc:'Integração planejada para fluxos de desenvolvimento assistido.'},
    {id:'github',name:'GitHub',group:'Desenvolvimento',logo:null,color:'#24292f',vendor:'GitHub',portal:'https://github.com/apps',docs:'https://docs.github.com/',scopes:['Organizações e repositórios escolhidos','Permissões granulares por repositório','Acesso revogável nas configurações do GitHub'],url:'https://api.github.com/',status:'queued',desc:'Integração planejada para repositórios, tarefas de desenvolvimento e revisão de alterações.'},
    {id:'figma',name:'Figma',group:'Design e criação',logo:null,color:'#a259ff',vendor:'Figma',portal:'https://www.figma.com/developers/',docs:'https://developers.figma.com/docs/',scopes:['Workspace e arquivos selecionados','Leitura conforme escopos aprovados','Acesso revogável pela conta Figma'],url:'https://api.figma.com/',status:'queued',desc:'Integração planejada para conectar arquivos de design e processos de produto.'},
    {id:'linear',name:'Linear',group:'Produtividade',logo:null,color:'#5e6ad2',vendor:'Linear',portal:'https://linear.app/settings/api',docs:'https://developers.linear.app/',scopes:['Workspace selecionado','Issues e projetos autorizados','Permissões definidas pelo administrador'],url:'https://api.linear.app/',status:'queued',desc:'Integração planejada para projetos, tarefas, bugs e acompanhamento de entregas.'},
    {id:'hubspot',name:'HubSpot',group:'CRM e vendas',logo:null,color:'#ff7a59',vendor:'HubSpot',portal:'https://app.hubspot.com/',docs:'https://developers.hubspot.com/',scopes:['Conta HubSpot selecionada','Contatos e negócios autorizados','Escopos definidos no consentimento'],url:'https://api.hubapi.com/',status:'queued',desc:'Integração planejada para sincronizar contatos, empresas e oportunidades comerciais.'},
    {id:'salesforce',name:'Salesforce',group:'CRM e vendas',logo:null,color:'#00a1e0',vendor:'Salesforce',portal:'https://developer.salesforce.com/',docs:'https://developer.salesforce.com/docs/',scopes:['Organização Salesforce selecionada','Objetos e registros autorizados','Permissões definidas pelo administrador'],url:'https://www.salesforce.com/',status:'queued',desc:'Integração planejada para dados de clientes, pipeline e operação comercial.'}
  );
  const categories=['Todos','Comércio e compras','Comunicação','Produtividade','Arquivos','Redes sociais','Design e criação','Vídeo','Automação','Inteligência artificial','Desenvolvimento','CRM e vendas'];
  const groupOf=(p)=>p.group==='Comércio'?'Comércio e compras':p.group;
  const find=(id)=>providers.find(p=>p.id===id);
  function brand(p,large=false){
    const initials=p.name.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase();
    if(!p.logo) return h('span',{class:'cn-brand is-fallback'+(large?' is-large':''),'aria-label':p.name},h('span',{class:'cn-brand-fallback',text:initials}));
    const img=h('img',{src:'/assets/brands/'+(p.logo.includes('.')?p.logo:p.logo+'.svg'),alt:'',loading:'eager',decoding:'async',draggable:'false'});
    const fallback=h('span',{class:'cn-brand-fallback',text:p.name.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase(),'aria-hidden':'true'});
    img.addEventListener('error',()=>{img.remove();fallback.parentElement?.classList.add('is-fallback');});
    return h('span',{class:'cn-brand'+(large?' is-large':''),'aria-label':p.name,},img,fallback);
  }
  function shellHeader(title,back){
    return h('header',{class:'cn-header'},
      h('a',{class:'cn-round-btn',href:back||'#/integracoes','aria-label':'Voltar'},icon('arrow-left')),
      h('h1',{text:title}),
      h('button',{class:'cn-round-btn',type:'button','aria-label':'Menu de conectores',onclick:()=>{location.hash='#/integracoes';}},icon('menu'))
    );
  }
  P.integracoes=(ctx)=>{
    const root=h('div',{class:'page cn-page'});
    let active='Todos',mode=ctx?.param==='manual'?'manual':'explore';
    const search=h('input',{class:'cn-search',type:'search',placeholder:'Pesquisar conectores','aria-label':'Pesquisar conectores'});
    const tabs=h('div',{class:'cn-categories'});
    const list=h('div',{class:'cn-list'});
    const modeTabs=h('div',{class:'cn-mode-tabs'});
    const draw=()=>{
      const q=search.value.trim().toLocaleLowerCase('pt-BR');
      const matches=providers.filter(p=>(mode==='queue'?p.status==='queued':(active==='Todos'||groupOf(p)===active))&&(!q||(p.name+' '+p.group+' '+p.desc+' '+p.vendor).toLocaleLowerCase('pt-BR').includes(q)));
      modeTabs.replaceChildren(...[['explore','Explorar conectores'],['queue','Fila de integrações'],['manual','Conectores manuais']].map(([id,label])=>h('button',{type:'button',class:'cn-mode'+(mode===id?' active':''),text:label,onclick:()=>{mode=id;draw();}})));
      tabs.replaceChildren(...categories.map(c=>h('button',{type:'button',class:'cn-filter'+(active===c?' active':''),text:c,onclick:()=>{active=c;draw();}})));
      tabs.hidden=mode!=='explore';searchWrap.hidden=mode==='manual';
      if(mode==='manual'){ list.replaceChildren(...window.ManualConnectors.list(brand)); return; }
      list.replaceChildren(
        h('aside',{class:'cn-setup-warning',role:'status'},
          h('span',{class:'cn-setup-warning-icon'},icon('alert-triangle')),
          h('div',{},h('b',{text:mode==='queue'?'Integrações planejadas para a Nairbo':'Catálogo de integrações e fila de desenvolvimento'}),h('p',{text:mode==='queue'?'Estas integrações estão em fila de implementação. Ainda não é possível autenticar os serviços ou executar ações por meio do Scup.':'Os conectores exibidos ainda não estão conectados à sua conta. Os itens marcados “Em fila” são integrações planejadas; abrir o portal oficial não autentica sua conta nem libera ações para o Scup.'}))
        ),
        ...matches.map(p=>h('a',{class:'cn-item',href:'#/conectar/'+p.id},
        brand(p),h('span',{class:'cn-item-main'},h('span',{class:'cn-item-title'},h('b',{text:p.name}),h('span',{class:'cn-status '+(p.status==='queued'?'queued':'catalog'),text:p.status==='queued'?'Em fila':'Catálogo'})),h('span',{class:'cn-item-desc',text:p.desc})),
        icon('chevron-right','cn-chevron')
      )));
      if(!matches.length)list.append(h('div',{class:'cn-empty cn-no-results'},h('h2',{text:'Nenhum conector encontrado'}),h('p',{text:'Tente pesquisar por outro nome ou categoria.'})));
    };
    root.append(shellHeader(mode==='queue'?'Fila de integrações':mode==='manual'?'Conectores manuais':'Explorar conectores'));
    const searchWrap=h('div',{class:'cn-search-wrap'},icon('search'),search);
    root.append(searchWrap);
    root.append(modeTabs,tabs,list);
    search.addEventListener('input',draw);draw();
    root.dataset.title=mode==='queue'?'Fila de integrações':'Conectores';return root;
  };
  P.conectar=(ctx)=>{
    const id=String(ctx.param||'').split('/')[0];
    if(id.startsWith('manual-')) return window.ManualConnectors.detail(id,brand,shellHeader);
    const p=find(id);
    const root=h('div',{class:'page cn-detail-page'});
    if(!p){root.append(shellHeader('Detalhes do conector'),h('section',{class:'cn-empty'},h('h2',{text:'Conector não encontrado'}),h('a',{href:'#/integracoes',text:'Voltar aos conectores'})));root.dataset.title='Conector';return root;}
    const row=(label,value,link)=>h('div',{class:'cn-detail-row'},h('span',{class:'cn-row-label',text:label}),link?h('a',{href:link,target:'_blank',rel:'noopener noreferrer',class:'cn-row-value'},value,icon('external-link')):h('span',{class:'cn-row-value',text:value}));
    root.append(shellHeader('Detalhes do conector'));
    root.append(h('section',{class:'cn-detail-content'},
      h('div',{class:'cn-provider-head'},brand(p,true),h('div',{class:'cn-provider-title'},h('h2',{text:p.name})),h('p',{class:'cn-provider-desc',text:p.desc})),
      h('div',{class:'cn-detail-description'},p.status==='queued'?'Esta integração está na fila de desenvolvimento da Nairbo. Ainda não é possível autenticar '+p.name+' nem executar ações por meio do Scup. A página oficial e a documentação ficam disponíveis para consulta.':'Este item está no catálogo informativo da Nairbo. A conexão automática ainda não está disponível; consultar o portal externo não conecta sua conta nem habilita ações no Scup.'),
      h('h3',{class:'cn-section-title',text:'Detalhes'}),
      h('div',{class:'cn-detail-table'},row('Autor',p.vendor,p.portal),row('Categorias',p.group),row('Login','Obrigatório'),row('URL do conector',p.url),row('Documentação','Abrir documentação',p.docs),row('Portal de desenvolvedor','Abrir portal oficial',p.portal)),
      h('section',{class:'cn-permissions'},h('h3',{text:'Permissões que podem ser solicitadas'}),h('ul',{},p.scopes.map(s=>h('li',{},icon('check'),h('span',{text:s}))))),
      h('p',{class:'cn-honesty-note cn-setup-warning-detail',role:'status'},icon('clock'),p.status==='queued'?' Status: em fila. A equipe ainda precisa implementar a autenticação, o armazenamento seguro de credenciais, as permissões e as ações suportadas antes de liberar esta conexão.':' Status: catálogo informativo. A conexão com este serviço ainda precisa ser implementada e testada no servidor.')
    ));
    root.append(h('div',{class:'cn-bottom-bar'},h('a',{class:'cn-connect-btn',href:p.portal,target:'_blank',rel:'noopener noreferrer'},p.status==='queued'?'Consultar serviço oficial':'Abrir portal oficial',icon('external-link'))));
    root.dataset.title='Detalhes · '+p.name;return root;
  };
})();