/* Central imobiliária: carteira, leads, visitas, propostas e comissões. */
(function () {
  const { h, icon, confirmBox, toast } = UI, S = window.Store, L = window.Lib, P = window.Pages;
  const kinds = {
    imovel: { label: 'Imóveis', one: 'imóvel', statuses: ['Disponível','Reservado','Vendido','Alugado','Inativo'], fields: [
      ['tipo','Tipo','select',['Casa','Apartamento','Terreno','Sala comercial','Cobertura','Chácara','Outro']],
      ['finalidade','Finalidade','select',['Venda','Aluguel','Venda e aluguel']],
      ['endereco','Endereço'],['bairro','Bairro'],['cidade','Cidade'],['quartos','Quartos','number'],['banheiros','Banheiros','number'],['vagas','Vagas','number'],['area','Área (m²)','number'],['corretor','Corretor responsável'],['descricao','Descrição','textarea'],['fotos','Links das fotos (um por linha)','textarea'],['chave','Controle de chaves'],['autorizacao','Autorização / exclusividade']
    ], money: 'Preço anunciado' },
    lead_imob: { label: 'Leads', one: 'lead', statuses: ['Novo','Em contato','Qualificado','Visita','Proposta','Ganho','Perdido'], fields: [
      ['telefone','Telefone / WhatsApp'],['email','E-mail'],['origem','Origem'],['corretor','Corretor'],['bairro','Bairro desejado'],['tipo','Tipo de imóvel'],['finalidade','Finalidade','select',['Venda','Aluguel']],['notas','Preferências e histórico','textarea']
    ], money: 'Orçamento máximo', date: 'Próximo contato' },
    visita_imob: { label: 'Visitas', one: 'visita', statuses: ['Agendada','Realizada','Cancelada'], fields: [
      ['imovel','Imóvel','imovel'],['lead','Cliente','lead'],['hora','Horário (HH:MM)'],['corretor','Corretor'],['notas','Observações','textarea']
    ], date: 'Data da visita' },
    proposta_imob: { label: 'Propostas', one: 'proposta', statuses: ['Em análise','Enviada','Contraproposta','Aceita','Recusada'], fields: [
      ['imovel','Imóvel','imovel'],['lead','Cliente','lead'],['condicoes','Condições e contrapropostas','textarea'],['corretor','Corretor']
    ], money: 'Valor da proposta', date: 'Data' },
    comissao_imob: { label: 'Comissões', one: 'comissão', statuses: ['Prevista','A receber','Recebida','Cancelada'], fields: [
      ['imovel','Imóvel','imovel'],['corretor','Corretor'],['percentual','Percentual (%)','number'],['notas','Observações','textarea']
    ], money: 'Valor da negociação', date: 'Previsão de recebimento' }
  };
  const decode = r => { try { const v = JSON.parse(r.info || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
  const rows = type => S.data.records.filter(r => r.type === type);
  const nameOf = (type,id) => (rows(type).find(r => r.id === id) || {}).title || 'Não vinculado';
  const options = type => [['','Selecione'], ...rows(type).map(r => [r.id,r.title])];
  const money = n => S.money(n || 0);
  let tab = 'imovel', query = '', status = '';
  async function edit(type, rec, ctx) {
    const k = kinds[type], d = rec ? decode(rec) : {};
    const fields = [{name:'title',label:'Nome',required:true,max:100,value:rec && rec.title},
      {name:'status',label:'Situação',type:'select',options:k.statuses.map(x=>[x,x]),value:rec ? rec.status : k.statuses[0]}];
    if(k.money) fields.push({name:'cents',label:k.money,type:'money',value:rec && rec.cents});
    if(k.date) fields.push({name:'date',label:k.date,type:'date',value:rec && rec.date});
    for(const [key,label,t,opts] of k.fields) {
      const ref = t === 'imovel' ? 'imovel' : t === 'lead' ? 'lead_imob' : null;
      fields.push({name:key,label,type:ref?'select':t,options:ref?options(ref):opts,value:d[key] || '',max:t==='textarea'?800:100,half:t!=='textarea'});
    }
    const v = await L.formModal({title:(rec?'Editar ':'Cadastrar ')+k.one,fields,remove:rec?{}:null,
      validate:o=> {
        for(const key of ['quartos','banheiros','vagas','area','percentual']) if(o[key] !== undefined && o[key] !== '' && o[key] !== null && (!Number.isFinite(o[key]) || o[key]<0)) return 'Informe um número válido em '+key;
        if(o.percentual>100) return 'O percentual deve ser de até 100%.';
        const data = Object.fromEntries(k.fields.map(([key])=>[key,o[key] ?? '']));
        return JSON.stringify(data).length>2000?'As informações excedem o limite de 2.000 caracteres.':'';
      }});
    if(!v) return;
    if(v.__remove) {
      if(await confirmBox('Excluir registro','Excluir '+rec.title+'?','Excluir',true)) { S.remove('records',rec.id); ctx.rerender(); }
      return;
    }
    const data = Object.fromEntries(k.fields.map(([key])=>[key,v[key] ?? '']));
    const item = { ...(rec || {}), type, title:v.title, status:v.status, info:JSON.stringify(data) };
    if(v.cents != null) item.cents=v.cents; else delete item.cents;
    if(v.date) item.date=v.date; else delete item.date;
    S.upsert('records',item); ctx.rerender();
  }
  function match(lead, property) {
    const a=decode(lead), b=decode(property), norm=x=>String(x||'').trim().toLowerCase();
    if(property.status!=='Disponível') return false;
    if(lead.cents && property.cents && property.cents>lead.cents) return false;
    for(const key of ['bairro','tipo','finalidade']) if(a[key] && b[key] && norm(a[key])!==norm(b[key]) && !(key==='finalidade' && b[key]==='Venda e aluguel')) return false;
    return true;
  }
  function description(r) {
    const d=decode(r);
    return [d.tipo || 'Imóvel',d.finalidade && 'para '+d.finalidade.toLowerCase(),d.bairro && 'em '+d.bairro,d.cidade && 'em '+d.cidade,d.quartos && d.quartos+' quarto(s)',d.area && d.area+' m²',r.cents && 'Valor: '+money(r.cents),d.descricao].filter(Boolean).join(' · ');
  }
  async function copy(text) { try { await navigator.clipboard.writeText(text); toast('Copiado.'); } catch { toast('Não foi possível copiar.',{error:true}); } }
  P.m = (original => function(ctx) {
    if(ctx.param!=='imobiliario') return original(ctx);
    const all=rows(tab), k=kinds[tab];
    const page=h('div',{class:'page'}); page.dataset.title='Central imobiliária';
    const btn=(label,fn,primary=false)=>L.btn(label,{kind:primary?'primary':'secondary',onclick:fn});
    page.append(L.pageHeader('Central imobiliária','Gestão de imóveis e oportunidades', [btn('Adicionar '+k.one,()=>edit(tab,null,ctx),true)]));
    const tabs=h('div',{class:'toolbar'},Object.entries(kinds).map(([key,val])=>btn(val.label,()=>{tab=key;query='';status='';ctx.rerender();},key===tab)));
    page.append(tabs);
    const metric=(label,value)=>h('div',{class:'metric-card'},h('small',{text:label}),h('strong',{text:String(value)}));
    const available=rows('imovel').filter(r=>r.status==='Disponível').length;
    const active=rows('lead_imob').filter(r=>!['Ganho','Perdido'].includes(r.status)).length;
    const total=rows('comissao_imob').filter(r=>r.status==='Recebida').reduce((s,r)=>s+Math.round((r.cents||0)*Number(decode(r).percentual||0)/100),0);
    page.append(h('div',{class:'metric-grid'},metric('Imóveis disponíveis',available),metric('Leads ativos',active),metric('Comissões recebidas',money(total))));
    const search=h('input',{class:'input',type:'search',placeholder:'Buscar',value:query,'aria-label':'Buscar registros'});
    const select=h('select',{class:'select','aria-label':'Situação'},h('option',{value:'',text:'Todas as situações'}),k.statuses.map(x=>h('option',{value:x,text:x}))); select.value=status;
    const list=h('div');
    const draw=()=>{
      const shown=all.filter(r=>(!status||r.status===status)&&(!query||JSON.stringify(r).toLowerCase().includes(query.toLowerCase())));
      list.replaceChildren(shown.length?h('ul',{class:'rows'},shown.map(r=>{
        const d=decode(r), detail=tab==='imovel'?description(r):[d.imovel && nameOf('imovel',d.imovel),d.lead && nameOf('lead_imob',d.lead),d.telefone,d.corretor,r.date,r.cents!=null && money(r.cents),d.notas].filter(Boolean).join(' · ');
        const actions=[btn('Editar',()=>edit(tab,r,ctx))];
        if(tab==='imovel') actions.push(btn('Copiar anúncio',()=>copy(description(r))));
        if(tab==='lead_imob') actions.push(btn('Encontrar imóveis',()=>{
          const matches=rows('imovel').filter(p=>match(r,p));
          UI.modal({title:'Imóveis compatíveis',body:h('div',{},matches.length?matches.map(p=>h('p',{text:description(p)})):h('p',{text:'Nenhum imóvel compatível no cadastro.'}))});
        }));
        if(tab==='comissao_imob') actions.push(h('span',{class:'tag',text:money(Math.round((r.cents||0)*Number(d.percentual||0)/100))}));
        return h('li',{class:'row-line'},h('div',{},h('b',{text:r.title}),h('p',{class:'muted',text:detail})),h('span',{class:'tag',text:r.status}),h('div',{class:'row-end'},actions));
      })):L.emptyState('home','Nenhum registro','Cadastre o primeiro item ou altere os filtros.',btn('Adicionar '+k.one,()=>edit(tab,null,ctx),true)));
    };
    search.addEventListener('input',()=>{query=search.value;draw();});select.addEventListener('change',()=>{status=select.value;draw();});
    page.append(h('div',{class:'toolbar'},search,select),list);draw();return page;
  })(P.m);
})();
