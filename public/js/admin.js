/* Setup Admin: gestão global com autorização validada no servidor. */
(function () {
  const { h, icon, api, toast, confirmBox } = UI;
  const L = window.Lib, P = window.Pages, S = window.Store;
  const PERMS = [
    ['users.read','Consultar usuários'],['users.ban','Banir e desbloquear contas'],
    ['users.verify','Conceder ou remover selo verificado'],['plans.manage','Aplicar planos Personal, Business e Enterprise'],['admins.manage','Gerenciar administradores'],
    ['servers.manage','Gerenciar servidores'],['settings.manage','Configurações globais'],['audit.read','Consultar auditoria']
  ];
  const stamp = (v) => v ? new Date(v).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}) : '—';
  P.admin = async (ctx) => {
    let data;
    try { data = await api('GET','/api/admin'); }
    catch(e) { const n=h('div',{class:'page'},h('div',{class:'panel'},h('div',{class:'empty-state'},icon('shield'),h('h2',{text:'Setup Admin'}),h('p',{class:'muted',text:e.message||'Acesso restrito.'})))); n.dataset.title='Setup Admin'; return n; }
    const root=h('div',{class:'page admin-page'});
    const refresh=async()=>{await ctx.rerender();};
    const act=async(action,userId,permissions,extra={})=>{try{await api('POST','/api/admin/action',{action,userId,permissions,...extra});if(S.user&&userId===S.user.id){S.user=(await api('GET','/api/me')).user;document.dispatchEvent(new CustomEvent('nb:user'));}toast('Alteração salva.');await refresh();}catch(e){toast(e.message,{error:true});}};
    const header=h('div',{class:'page-head'},h('div',{},h('div',{class:'eyebrow',text:data.superAdmin?'CONTROLE TOTAL':'ADMINISTRAÇÃO'}),h('h1',{text:'Setup Admin'}),h('p',{class:'muted',text:'Central de segurança, usuários, verificações e operação global.'})),data.superAdmin?h('span',{class:'tag pos',text:'Super Admin'}):h('span',{class:'tag',text:'Administrador delegado'}));
    root.append(header);
    root.append(h('div',{class:'metric-grid'},
      ...[['Usuários',data.stats.users],['Banidos',data.stats.banned],['Verificados',data.stats.verified],['Administradores',data.stats.admins]].map(([k,v])=>h('div',{class:'metric-card'},h('small',{text:k}),h('strong',{text:String(v)})))));
    if(data.superAdmin) root.append(h('p',{class:'callout',text:'Conta principal protegida. Administradores delegados não podem remover nem rebaixar o Super Admin.'}));
    if(data.permissions.includes('users.read')){
      const search=h('input',{class:'input',type:'search',placeholder:'Buscar por nome ou e-mail'});
      const list=h('div');
      const draw=()=>{const q=search.value.trim().toLowerCase();const users=data.users.filter(u=>!q||(u.name+' '+u.email).toLowerCase().includes(q));
        const cards=users.map((u)=>{
          const identity=h('div',{class:'admin-user-main'},h('div',{class:'avatar admin-avatar',text:(u.name||'?').slice(0,1).toUpperCase()}),h('div',{class:'grow'},h('b',{text:u.name}),h('p',{class:'muted',text:u.email||'Sem e-mail'}),h('small',{class:'muted',text:'Criado em '+stamp(u.createdAt)})));
          const status=h('div',{class:'row-line gap wrap'},u.verified?h('span',{class:'tag pos'},icon('badge-check'),' Verificado'):h('span',{class:'tag',text:'Sem selo'}),u.banned?h('span',{class:'tag neg',text:'Banido'+(u.banUntil?' · até '+stamp(u.banUntil):' · permanente')}):h('span',{class:'tag pos',text:'Ativo'}),u.admin?h('span',{class:'tag',text:'Admin'}):null,h('span',{class:'tag',text:'Plano '+({free:'Gratuito',personal:'Personal',business:'Business',enterprise:'Enterprise'}[u.plan||'free'])}));
          const iconBtn=(label,ico,fn,cls='')=>h('button',{type:'button',class:'adm-ibtn '+cls,title:label,'aria-label':label,onclick:fn},icon(ico),h('span',{text:label}));
          const planSel=data.permissions.includes('plans.manage')?h('select',{class:'select adm-plan','aria-label':'Plano de '+u.name,onchange:(e)=>act('plan_set',u.id,[],{plan:e.target.value})},...[['free','Gratuito'],['personal','Personal'],['business','Business'],['enterprise','Enterprise']].map(([v,l])=>h('option',{value:v,text:l}))):null;
          if(planSel) planSel.value=u.plan||'free';
          const actions=h('div',{class:'adm-actions'},planSel,
            data.permissions.includes('users.verify')?iconBtn(u.verified?'Remover selo':'Verificar','badge-check',()=>act(u.verified?'unverify':'verify',u.id)):null,
            data.permissions.includes('users.ban')?iconBtn(u.banned?'Desbanir':'Banir',u.banned?'unlock':'ban',async()=>{if(u.banned){await act('unban',u.id);return;}const v=await L.formModal({title:'Banir '+u.name,submit:'Confirmar banimento',fields:[{name:'reason',label:'Motivo do banimento',type:'textarea',required:true,max:500,value:'Violação dos Termos de Uso ou das regras da comunidade.'},{name:'durationDays',label:'Duração',type:'select',value:'0',options:[['0','Permanente'],['1','1 dia'],['7','7 dias'],['15','15 dias'],['30','30 dias'],['90','90 dias'],['365','1 ano']]}]});if(v)await act('ban',u.id,[],{reason:v.reason,durationDays:Number(v.durationDays)});},u.banned?'':'danger'):null,
            data.superAdmin&&data.permissions.includes('admins.manage')&&!u.superAdmin?iconBtn(u.admin?'Editar admin':'Tornar admin','shield',()=>adminForm(u)):null);
          return h('article',{class:'adm-row'},identity,status,actions);
        });
        list.replaceChildren(cards.length?h('div',{class:'admin-users'},...cards):L.emptyState('users','Nenhum usuário','Não há contas para mostrar.'));
      };
      search.addEventListener('input',draw);draw();
      root.append(L.card('Usuários e verificações',h('div',{class:'form-grid'},h('div',{class:'span-2'},search),h('div',{class:'span-2'},list))));
    }
    async function adminForm(u){
      const checks=PERMS.map(([id,label])=>h('label',{class:'check'},h('input',{type:'checkbox',value:id,checked:(data.admins.find(a=>a.id===u.id)?.permissions||[]).includes(id)}),h('span',{text:label})));
      let close;
      const body=h('div',{class:'form-grid'},h('p',{class:'muted span-2',text:'As permissões são verificadas pelo servidor. Áreas sem autorização não podem ser acessadas por URL ou chamadas diretas.'}),...checks,
        h('div',{class:'span-2 row-line gap wrap'},L.btn('Salvar permissões',{kind:'primary',onclick:async()=>{const permissions=checks.filter(c=>c.querySelector('input').checked).map(c=>c.querySelector('input').value);close(null);await act('grant_admin',u.id,permissions);}}),L.btn('Remover administrador',{kind:'danger',onclick:async()=>{close(null);if(await confirmBox('Remover administrador','Essa pessoa perderá o acesso administrativo.','Remover',true))await act('revoke_admin',u.id);}})));
      UI.modal({title:'Permissões de '+u.name,body,onOpen:(d,c)=>{close=c;}});
    }
    if(data.superAdmin&&data.permissions.includes('admins.manage')) root.append(L.card('Administradores delegados',data.admins.length?h('ul',{class:'rows'},data.admins.map(a=>h('li',{class:'row-line'},h('div',{class:'grow'},h('b',{text:a.user}),h('p',{class:'muted',text:a.email||a.id}),h('small',{class:'muted',text:a.permissions.length+' permissões'})),L.btn('Gerenciar',{small:true,onclick:()=>{const u=data.users.find(x=>x.id===a.id);if(u)adminForm(u);}})))):h('p',{class:'muted',text:'Nenhum administrador delegado ainda. Use “Tornar admin” na lista de usuários.'})));
    if(data.permissions.includes('servers.manage')){
      const add=L.btn('Adicionar servidor',{kind:'primary',ico:'plus',onclick:async()=>{const v=await L.formModal({title:'Novo servidor',fields:[{name:'name',label:'Nome do servidor',required:true,max:80}]});if(v)await act('server_save','',[],{name:v.name});}});
      const servers=h('div');
      servers.replaceChildren(data.servers.length?h('ul',{class:'rows'},data.servers.map(x=>h('li',{class:'row-line'},h('div',{class:'grow'},h('b',{text:x.name}),h('small',{class:'muted',text:x.status==='paused'?'Pausado':'Ativo'})),L.btn('Excluir',{small:true,kind:'danger',onclick:async()=>{if(await confirmBox('Excluir servidor','Remover este registro administrativo?','Excluir',true))await act('server_delete',x.id);}})))):h('p',{class:'muted',text:'Nenhum servidor cadastrado nesta central.'}));
      root.append(L.card('Servidores',h('div',{},add,servers)));
    }
    if(data.permissions.includes('plans.manage')) {
      const proofs = data.paymentProofs || [];
      const rows = proofs.length ? h('ul',{class:'rows'},proofs.map((proof)=>{
        const planName={personal:'Personal',business:'Business',enterprise:'Enterprise'}[proof.plan]||proof.plan;
        const stateLabel={pending:'Aguardando análise',approved:'Aprovado',rejected:'Recusado'}[proof.status]||proof.status;
        const meta=h('div',{class:'grow'},h('b',{text:(proof.name||'Cliente')+' · '+planName}),h('p',{class:'muted',text:(proof.email||'Sem e-mail')+' · '+stamp(proof.createdAt)}),h('small',{class:'muted',text:(proof.amount?'R$ '+Number(proof.amount).toFixed(2).replace('.',',')+' · ':'')+(proof.transactionId?'ID: '+proof.transactionId+' · ':'')+stateLabel}));
        const controls=h('div',{class:'row-line gap wrap'});
        controls.append(L.btn('Ver comprovante',{small:true,onclick:async()=>{try{const file=await api('GET','/api/admin/payment-proofs/'+proof.id);const body=file.mimeType==='application/pdf'?h('a',{class:'btn btn-primary',href:file.dataUrl,target:'_blank',rel:'noopener',text:'Abrir PDF'}):h('img',{src:file.dataUrl,alt:'Comprovante Pix',style:'max-width:100%;max-height:65vh;object-fit:contain'});UI.modal({title:'Comprovante Pix · '+planName,body:h('div',{class:'stack'},h('p',{class:'muted',text:proof.filename||'Comprovante enviado'}),body)});}catch(e){toast(e.message||'Não consegui abrir o comprovante.',{error:true});}}}));
        if(proof.status==='pending'){
          controls.append(L.btn('Aprovar e ativar plano',{small:true,kind:'primary',onclick:()=>act('payment_proof_approve',proof.userId,[],{proofId:proof.id})}));
          controls.append(L.btn('Recusar',{small:true,kind:'danger',onclick:()=>act('payment_proof_reject',proof.userId,[],{proofId:proof.id,reason:'Comprovante recusado pela administração.'})}));
        }
        return h('li',{class:'row-line'},meta,controls);
      })) : h('p',{class:'muted',text:'Nenhum comprovante Pix enviado ainda.'});
      root.append(L.card('Comprovantes Pix',h('div',{class:'stack'},h('p',{class:'muted',text:'Analise o arquivo e os dados antes de aprovar. A aprovação libera 30 dias do plano selecionado.'}),rows)));
    }
    if(data.permissions.includes('audit.read')) root.append(L.card('Registro de auditoria',data.audit.length?h('ul',{class:'rows'},data.audit.slice(0,100).map(a=>h('li',{class:'row-col'},h('b',{text:a.action}),h('span',{class:'muted',text:a.actor+' · '+a.target}),h('small',{class:'muted',text:stamp(a.ts)+(a.detail?' · '+a.detail:'')})))):h('p',{class:'muted',text:'Nenhuma ação administrativa registrada.'})));
    root.append(h('p',{class:'muted',text:'As alterações administrativas são registradas no histórico. A gestão de servidores nesta versão controla registros cadastrados no painel; não pausa serviços do Render.'}));
    return root;
  };
})();
