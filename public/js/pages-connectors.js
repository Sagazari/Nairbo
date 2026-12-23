/* Central de conectores da Nairbo: catálogo visual e tela de autorização/saída. */
(function () {
  const { h, icon, toast } = UI;
  const P = (window.Pages = window.Pages || {});
  const providers = [
    { id:'instagram', name:'Instagram', group:'Redes sociais', mark:'◎', color:'#D62976', logo:'instagram', desc:'Conecte uma conta profissional para preparar integrações de conteúdo e métricas.', portal:'https://developers.facebook.com/docs/instagram-platform/', vendor:'Meta for Developers', scopes:['Perfil profissional','Publicações e mídias autorizadas','Insights disponíveis para o tipo de conta'] },
    { id:'tiktok', name:'TikTok', group:'Redes sociais', mark:'♪', color:'#111111', logo:'tiktok', desc:'Prepare a integração com TikTok para fluxos de conteúdo e publicação autorizada.', portal:'https://developers.tiktok.com/', vendor:'TikTok for Developers', scopes:['Identidade básica','Vídeos autorizados','Publicação conforme aprovação do app'] },
    { id:'facebook', name:'Facebook', group:'Redes sociais', mark:'f', color:'#0866FF', logo:'facebook', desc:'Integre páginas e ativos empresariais autorizados pela Meta.', portal:'https://developers.facebook.com/', vendor:'Meta for Developers', scopes:['Páginas que você administra','Leitura de informações autorizadas','Ações permitidas pela Meta'] },
    { id:'whatsapp', name:'WhatsApp Business', group:'Comunicação', mark:'◔', color:'#25D366', logo:'whatsapp', desc:'Prepare o canal de mensagens da empresa pela plataforma oficial WhatsApp Business.', portal:'https://developers.facebook.com/docs/whatsapp/', vendor:'Meta for Developers', scopes:['Conta WhatsApp Business','Número empresarial','Modelos e mensagens conforme aprovação'] },
    { id:'google', name:'Google', group:'Produtividade', mark:'G', color:'#4285F4', logo:'google', desc:'Conecte serviços Google com permissões OAuth específicas.', portal:'https://console.cloud.google.com/apis/credentials', vendor:'Google Cloud Console', scopes:['Conta Google','Permissões selecionadas','Acesso revogável nas configurações Google'] },
    { id:'drive', name:'Google Drive', group:'Arquivos', mark:'△', color:'#0F9D58', logo:'googledrive', desc:'Acesse arquivos do Drive com escopo mínimo e consentimento explícito.', portal:'https://console.cloud.google.com/apis/library/drive.googleapis.com', vendor:'Google Cloud Console', scopes:['Arquivos selecionados ou autorizados','Leitura e gravação conforme escopo','Revogação pela conta Google'] },
    { id:'linkedin', name:'LinkedIn', group:'Redes sociais', mark:'in', color:'#0A66C2', logo:'linkedin', desc:'Prepare integração profissional com páginas e identidade LinkedIn.', portal:'https://www.linkedin.com/developers/', vendor:'LinkedIn Developers', scopes:['Identidade básica','Organizações autorizadas','Permissões aprovadas pelo LinkedIn'] },
    { id:'youtube', name:'YouTube', group:'Vídeo', mark:'▶', color:'#FF0033', logo:'youtube', desc:'Conecte canais para recursos autorizados da YouTube Data API.', portal:'https://console.cloud.google.com/apis/library/youtube.googleapis.com', vendor:'Google Cloud Console', scopes:['Canal selecionado','Dados permitidos pela API','Ações sujeitas à auditoria Google'] },
    { id:'slack', name:'Slack', group:'Comunicação', mark:'#', color:'#611F69', logo:'slack', desc:'Conecte espaços de trabalho para notificações e automações.', portal:'https://api.slack.com/apps', vendor:'Slack API', scopes:['Workspace escolhido','Mensagens e canais autorizados','Escopos definidos pelo administrador'] },
    { id:'telegram', name:'Telegram', group:'Comunicação', mark:'➤', color:'#229ED9', logo:'telegram', desc:'Prepare bots e notificações para equipes e operações.', portal:'https://core.telegram.org/bots', vendor:'Telegram', scopes:['Bot escolhido','Mensagens recebidas e enviadas pelo bot','Permissões do grupo'] },
    { id:'shopify', name:'Shopify', group:'Comércio', mark:'S', color:'#95BF47', logo:'shopify', desc:'Conecte sua loja para fluxos de catálogo e operação comercial.', portal:'https://shopify.dev/', vendor:'Shopify Developers', scopes:['Loja selecionada','Produtos e pedidos autorizados','Escopos aprovados pela loja'] },
    { id:'zapier', name:'Zapier', group:'Automação', mark:'✳', color:'#FF4A00', logo:'zapier', desc:'Conecte automações entre serviços usando fluxos externos.', portal:'https://platform.zapier.com/', vendor:'Zapier Platform', scopes:['Conta Zapier','Fluxos selecionados','Permissões definidas na plataforma'] }
  ];
  const categories = ['Todos', ...new Set(providers.map(x => x.group))];
  const find = (id) => providers.find(x => x.id === id);
  function brand(p, cls='') {
    return h('span',{class:'connector-brand '+cls,style:'--brand:'+p.color},h('img',{src:'https://cdn.simpleicons.org/'+p.logo+'/'+p.color.slice(1),alt:p.name,loading:'lazy'}));
  }
  P.integracoes = () => {
    const root=h('div',{class:'page connectors-page'});
    const search=h('input',{class:'input connector-search',type:'search',placeholder:'Buscar conectores...','aria-label':'Buscar conectores'});
    let active='Todos';
    const tabs=h('div',{class:'connector-categories'});
    const grid=h('div',{class:'connector-grid'});
    const count=h('span',{class:'muted connector-count'});
    const draw=()=>{
      const q=search.value.trim().toLocaleLowerCase('pt-BR');
      const list=providers.filter(p=>(active==='Todos'||p.group===active)&&(!q||(p.name+' '+p.group+' '+p.desc).toLocaleLowerCase('pt-BR').includes(q)));
      count.textContent=list.length+' conectores disponíveis';
      grid.replaceChildren(...list.map(p=>h('article',{class:'connector-card'},
        h('div',{class:'connector-card-top'},brand(p),h('span',{class:'connector-tag',text:p.group})),
        h('div',{class:'connector-card-copy'},h('h3',{text:p.name}),h('p',{class:'muted',text:p.desc})),
        h('div',{class:'connector-card-foot'},h('span',{class:'connector-status'},h('i'), 'Não conectado'),h('a',{class:'btn btn-secondary btn-sm',href:'#/conectar/'+p.id},'Conectar',icon('arrow-right')))
      )));
      tabs.replaceChildren(...categories.map(c=>h('button',{type:'button',class:'connector-filter'+(active===c?' active':''),text:c,onclick:()=>{active=c;draw();}})));
    };
    root.append(h('header',{class:'connector-hero'},h('div',{class:'eyebrow',text:'NAIRBO · ECOSSISTEMA'}),h('div',{class:'connector-hero-row'},h('div',{},h('h1',{text:'Conectores'}),h('p',{class:'muted',text:'Reúna seus aplicativos e serviços em um só lugar. Escolha um conector para conhecer as permissões e iniciar a configuração.'})),h('div',{class:'connector-hero-symbol'},icon('workflow')))));
    root.append(h('section',{class:'connector-toolbar'},search,count));
    root.append(tabs,grid);
    root.append(h('p',{class:'connector-footnote'},icon('shield'),h('span',{text:'Sua segurança vem primeiro. Cada serviço exige autorização própria. Nenhum aplicativo será marcado como conectado antes da confirmação OAuth do provedor.'})));
    search.addEventListener('input',draw);draw();
    root.dataset.title='Conectores';return root;
  };
  P.conectar = (ctx) => {
    const p=find(String(ctx.param||'').split('/')[0]);
    const root=h('div',{class:'page connector-redirect-page'});
    if(!p){root.append(h('section',{class:'connector-redirect-card'},h('h1',{text:'Conector não encontrado'}),h('a',{class:'btn btn-secondary',href:'#/integracoes'},'Voltar aos conectores')));root.dataset.title='Conectar aplicativo';return root;}
    const go=h('a',{class:'btn btn-primary connector-provider-link',href:p.portal,target:'_blank',rel:'noopener noreferrer'},'Abrir portal oficial',icon('external-link'));
    root.append(h('a',{class:'connector-back',href:'#/integracoes'},icon('arrow-left'),' Voltar aos conectores'));
    root.append(h('section',{class:'connector-redirect-card'},
      h('div',{class:'connector-redirect-brand'},h('div',{class:'connector-product-mark'},h('img',{src:'/assets/scup-cat.svg',alt:'Scup'}),h('span',{text:'Nairbo'})),h('span',{class:'connector-redirect-arrow'},icon('arrow-right')),brand(p,'large')),
      h('div',{class:'eyebrow',text:'AUTORIZAÇÃO DE SERVIÇO EXTERNO'}),
      h('h1',{text:'Conectar '+p.name}),
      h('p',{class:'muted connector-redirect-intro',text:'Você está preparando uma conexão entre a Nairbo e '+p.name+'. A autorização acontece no ambiente oficial do provedor.'}),
      h('div',{class:'connector-consent'},h('h2',{text:'O que pode ser solicitado'}),h('ul',{},p.scopes.map(s=>h('li',{},icon('check'),h('span',{text:s}))))),
      h('div',{class:'connector-security-note'},icon('shield-check'),h('div',{},h('b',{text:'Você mantém o controle'}),h('p',{class:'muted',text:'Revise cada permissão na tela oficial. Você pode cancelar ou revogar o acesso no provedor.'}))),
      h('div',{class:'connector-setup-warning'},h('b',{text:'Configuração do desenvolvedor necessária'}),h('p',{class:'muted',text:'A Nairbo ainda precisa receber as credenciais OAuth e a URL de retorno aprovadas para concluir a conexão automática deste serviço. Abrir o portal oficial não conecta sua conta.'})),
      h('div',{class:'connector-redirect-actions'},go,h('a',{class:'btn btn-secondary',href:'#/integracoes'},'Agora não'))
    ));
    root.dataset.title='Conectar '+p.name;return root;
  };
})();