/* Conectores manuais + Rustudio local bridge. */
(function () {
  const { h, icon, toast, confirmBox } = UI;
  const P = window.Pages;
  const S = window.Store;
  const KEY = 'manualConnectors';
  const read = () => Array.isArray(S.data.prefs?.[KEY]) ? S.data.prefs[KEY] : [];
  const save = async (items) => { S.setPref(KEY, items); await S.flush(); };
  const field = (label, input, hint) => h('label',{class:'mc-field'},h('span',{class:'mc-label',text:label}),input,hint?h('small',{class:'mc-hint',text:hint}):null);
  const input = (placeholder,value='',type='text') => { const el=h('input',{class:'input',type,placeholder});el.value=value||'';return el; };
  const card = (title,desc,...children) => h('section',{class:'mc-card'},h('div',{class:'mc-card-head'},h('div',{},h('h2',{text:title}),h('p',{text:desc}))),...children);
  const row = (...children) => h('div',{class:'mc-row'},...children);
  P.integracoes = () => {
    const root=h('div',{class:'page mc-page'}); root.dataset.title='Conectores';
    let tab='catalog';
    const content=h('div',{class:'mc-content'});
    const tabs=h('div',{class:'mc-tabs'});
    const render=()=>{
      tabs.replaceChildren(...[['catalog','Conectores prontos'],['manual','Conectores manuais']].map(([id,label])=>h('button',{type:'button',class:'mc-tab'+(tab===id?' active':''),text:label,onclick:()=>{tab=id;render();}})));
      content.replaceChildren();
      if(tab==='catalog'){
        content.append(h('div',{class:'mc-intro'},h('span',{class:'mc-eyebrow',text:'NAIRBO CONNECT'}),h('h1',{text:'Conecte suas ferramentas.'}),h('p',{text:'Explore integrações disponíveis e gerencie conexões personalizadas em um único lugar.'}),h('button',{class:'mc-primary',type:'button',text:'Adicionar conector manual',onclick:()=>{tab='manual';render();}})));
        const list=h('div',{class:'mc-catalog-list'});
        const providers=window.__NairboConnectorProviders||[];
        if(providers.length) list.append(...providers.map(p=>h('a',{class:'mc-provider',href:'#/conectar/'+p.id},h('span',{class:'mc-provider-mark',text:p.name.slice(0,1)}),h('span',{class:'mc-provider-copy'},h('b',{text:p.name}),h('small',{text:p.desc||p.group||'Integração disponível'})),icon('chevron-right'))));
        else list.append(h('p',{class:'mc-muted',text:'O catálogo de integrações está disponível na tela Explorar conectores.'}),h('a',{href:'#/integracoes',class:'mc-link',text:'Abrir catálogo'}));
        content.append(list);
      } else {
        const items=read();
        const rust=items.find(x=>x.kind==='rustudio');
        content.append(h('div',{class:'mc-intro'},h('span',{class:'mc-eyebrow',text:'CUSTOM CONNECTIONS'}),h('h1',{text:'Seus conectores.'}),h('p',{text:'Adicione serviços próprios, servidores MCP e ferramentas locais. As credenciais não são exibidas novamente depois de salvar.'})));
        const status=h('p',{class:'mc-status',role:'status',text:'Pronto para configurar.'});
        const cards=h('div',{class:'mc-saved-list'});
        if(!items.length) cards.append(h('div',{class:'mc-empty'},icon('plug'),h('b',{text:'Nenhum conector manual ainda'}),h('p',{text:'Adicione Rustudio ou qualquer endpoint HTTP/MCP que você controle.'})));
        else cards.append(...items.map(item=>h('article',{class:'mc-saved'},h('span',{class:'mc-provider-mark',text:item.kind==='rustudio'?'R':'↗'}),h('div',{class:'mc-provider-copy'},h('b',{text:item.name}),h('small',{text:item.url}),h('small',{class:'mc-muted',text:item.kind==='rustudio'?'Rustudio · MCP local':'HTTP personalizado'})),h('span',{class:'mc-state',text:item.enabled?'Configurado':'Pausado'}),h('button',{type:'button',class:'mc-icon-btn','aria-label':'Remover '+item.name,onclick:async()=>{if(await confirmBox('Remover conector','Isso remove esta configuração deste workspace.','Remover')){await save(read().filter(x=>x.id!==item.id));render();}}},icon('trash')))));
        const name=input('Nome do conector');
        const url=input('http://127.0.0.1:47831','http://127.0.0.1:47831','url');
        const token=input('Token gerado pela bridge (não será salvo)','');
        const kind=h('select',{class:'input'},h('option',{value:'rustudio',text:'Rustudio · MCP local'}),h('option',{value:'http',text:'Servidor HTTP personalizado'}));
        const add=h('button',{type:'button',class:'mc-primary',text:'Salvar conector',onclick:async()=>{
          const n=name.value.trim(),u=url.value.trim();
          if(!n||!u){status.textContent='Informe um nome e um endereço.';return;}
          try{new URL(u);}catch{status.textContent='Endereço inválido.';return;}
          const next=[...read(),{id:'mc_'+Date.now().toString(36),name:n,url:u,kind:kind.value,enabled:true,createdAt:new Date().toISOString()}];
          try{await save(next);status.textContent='Configuração salva. O token permanece somente nesta sessão.';toast('Conector salvo.');render();}catch(e){status.textContent=e.message||'Falha ao salvar.';}
        }});
        const test=h('button',{type:'button',class:'mc-secondary',text:'Testar conexão local',onclick:async()=>{
          const u=url.value.trim().replace(/\/$/,'');
          try{const headers={};if(token.value)headers.Authorization='Bearer '+token.value;
            const res=await fetch(u+'/health',{method:'GET',headers,mode:'cors',cache:'no-store'});if(!res.ok)throw new Error('Bridge respondeu HTTP '+res.status);
            const data=await res.json().catch(()=>({}));status.textContent='Bridge respondeu. '+(data.status||data.name||'Serviço acessível')+'.';
          }catch(e){status.textContent='Não conectou: '+(e.message||'verifique se a bridge está aberta e se o endereço permite CORS.');}
        }});
        content.append(card('Adicionar conector manual','Configure um servidor HTTP ou a bridge local do Rustudio.',field('Nome',name),field('Tipo de conector',kind),field('URL base',url,'Rustudio local: http://127.0.0.1:47831'),field('Token de acesso',token,'O token é usado apenas no teste desta sessão; não o envie ao Scup pelo chat.'),row(test,add),status));
        content.append(card('Conectores configurados','Configurações salvas neste workspace.',cards));
        content.append(card('Rustudio · integração MCP','O Rustudio executa o MCP localmente. Para o Scup operar o projeto, a bridge local precisa estar instalada e aberta no mesmo computador do Rustudio.',h('div',{class:'mc-steps'},h('p',{text:'1. Abra o Rustudio no computador.'}),h('p',{text:'2. Inicie a bridge local Nairbo ↔ Rustudio.'}),h('p',{text:'3. Mantenha a bridge ativa enquanto usar os comandos do Scup.'})),h('p',{class:'mc-warning',text:'A URL localhost só funciona no dispositivo onde a bridge está rodando. O Render não consegue acessar o Rustudio do seu computador diretamente. Esta tela ainda não executa comandos Luau nem altera projetos.'})));
      }
    };
    root.append(h('header',{class:'mc-header'},h('div',{},h('span',{class:'mc-eyebrow',text:'NAIRBO · CONFIGURAÇÕES'}),h('h1',{text:'Conectores'}),h('p',{text:'Integrações e ferramentas externas do Scup.'}))),tabs,content);
    render();return root;
  };
})();