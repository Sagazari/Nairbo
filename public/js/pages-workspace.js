/* Salas, módulos de equipe e negócio, planos, setup e início. */
(function () {
  const { h, icon, toast, api, confirmBox, busy } = UI; const F = NB; const S = window.Store; const L = window.Lib; const P = window.Pages; const AI = window.AI;
  const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined));
  const page = (title, sub, actions, ...body) => { const n = h('div', { class: 'page' }, L.pageHeader(title, sub, actions), ...body); n.dataset.title = title; return n; };
  const changed = () => document.dispatchEvent(new CustomEvent('nb:data'));
  // Modelos de sala oferecidos no setup (as salas em si ficam em rooms.js).
  const TEMPLATES = { geral: 'Geral', projeto: 'Projeto', financeiro: 'Financeiro', marketing: 'Marketing', suporte: 'Atendimento' };
  const TEMPLATE_INFO = { geral: 'anúncios, conversa, imagens, arquivos', projeto: 'avisos, discussão, entregas, referências, documentos', financeiro: 'comunicados, conversa, pendências, comprovantes', marketing: 'campanhas, ideias, criativos, calendário', suporte: 'incidentes, atendimento, fila' };

  // ---------- Módulos de equipe e negócio ----------
  const MODULES = {
    cursos: { type: 'curso', title: 'Cursos e produtos digitais', icon: 'graduation-cap', sub: 'Catálogo de cursos, programas e produtos educacionais.', one: 'curso', status: ['Rascunho','Publicado','Arquivado'], info: 'Descrição, conteúdo, instrutor e materiais', money: 'Preço' },
    alunos: { type: 'aluno', title: 'Alunos e membros', icon: 'users', sub: 'Cadastro e acompanhamento administrativo de alunos.', one: 'aluno', status: ['Lead','Ativo','Inadimplente','Concluído','Cancelado'], info: 'E-mail, curso, origem e observações', date: 'Data de matrícula' },
    turmas: { type: 'turma', title: 'Turmas e trilhas', icon: 'layers', sub: 'Organize turmas, grupos, calendário e responsáveis.', one: 'turma', status: ['Planejada','Inscrições abertas','Em andamento','Concluída','Cancelada'], info: 'Curso, instrutor, alunos e calendário', date: 'Início' },
    mentorias: { type: 'mentoria', title: 'Mentorias e sessões', icon: 'calendar-check', sub: 'Acompanhamento administrativo de mentorias e encontros.', one: 'mentoria', status: ['Solicitada','Agendada','Realizada','Faltou','Cancelada'], info: 'Mentor, mentorado, pauta e link da sessão', date: 'Data da sessão' },
    eventos: { type: 'evento_educacional', title: 'Eventos e ingressos', icon: 'ticket', sub: 'Planeje eventos, lotes, capacidade e check-in administrativo.', one: 'evento', status: ['Planejado','Vendas abertas','Esgotado','Realizado','Cancelado'], info: 'Local, lote, capacidade e instruções', money: 'Preço do ingresso', date: 'Data do evento' },
    certificados: { type: 'certificado', title: 'Certificados', icon: 'award', sub: 'Controle de emissão e validação administrativa de certificados.', one: 'certificado', status: ['Preparação','Elegível','Emitido','Revogado'], info: 'Aluno, curso, carga horária e código de validação', date: 'Data de emissão' },
    membros: { type: 'membro', title: 'Equipe', icon: 'users', sub: 'Pessoas, cargos e situação.', one: 'membro', status: ['Ativo', 'Em férias', 'Inativo'], info: 'Cargo e contato', note: 'É um cadastro interno. Para convidar contas, abra uma sala e use Convidar.' },
    departamentos: { type: 'departamento', title: 'Departamentos', icon: 'network', sub: 'Áreas da organização e seus responsáveis.', one: 'departamento', info: 'Responsável e atribuições', money: 'Orçamento' },
    projetos: { type: 'projeto', title: 'Projetos', icon: 'briefcase', sub: 'Do planejamento à entrega.', one: 'projeto', status: ['Planejado', 'Em andamento', 'Pausado', 'Concluído'], info: 'Escopo', money: 'Orçamento', date: 'Prazo' },
    aprovacoes: { type: 'aprovacao', title: 'Aprovações', icon: 'clipboard', sub: 'Pedidos que precisam de decisão.', one: 'pedido', status: ['Pendente', 'Aprovado', 'Recusado'], info: 'Justificativa', money: 'Valor', date: 'Data', decide: true },
    crm: { type: 'cliente', title: 'CRM e clientes', icon: 'contact', sub: 'Funil de oportunidades.', one: 'cliente', status: ['Lead', 'Contato', 'Proposta', 'Ganho', 'Perdido'], info: 'Contato e observações', money: 'Valor da oportunidade', date: 'Próximo contato' },
    fornecedores: { type: 'fornecedor', title: 'Fornecedores', icon: 'truck', sub: 'Quem fornece o quê.', one: 'fornecedor', status: ['Ativo', 'Em análise', 'Inativo'], info: 'Contato, produtos e condições' },
    estoque: { type: 'produto', title: 'Estoque e produtos', icon: 'package', sub: 'Quantidades e preços.', one: 'produto', info: 'Código e descrição', money: 'Preço unitário', qty: 'Quantidade' },
    automacoes: { type: 'automacao', title: 'Automações', icon: 'workflow', sub: 'Desenho dos fluxos: quando acontecer X, fazer Y.', one: 'automação', status: ['Rascunho', 'Revisada'], info: 'Gatilho, condições e ação', note: 'Os fluxos ficam documentados aqui. A execução automática ainda não está ligada.' },
    webhooks: { type: 'webhook', title: 'Webhooks', icon: 'plug', sub: 'Endereços e eventos planejados.', one: 'webhook', status: ['Rascunho'], info: 'URL e eventos', note: 'Cadastro apenas. A Nairbo ainda não envia chamadas para essas URLs.' },
    filiais: { type: 'filial', title: 'Empresas e filiais', icon: 'building', sub: 'Unidades da organização.', one: 'unidade', status: ['Ativa', 'Inativa'], info: 'Endereço, identificador e responsável' },
    permissoes: { type: 'permissao', title: 'Funções e permissões', icon: 'shield', sub: 'Matriz de quem pode fazer o quê.', one: 'função', info: 'O que essa função pode ver e alterar', note: 'Documento da matriz da empresa. As permissões que valem de verdade ficam em cada sala, em Configurações > Permissões.' },
    politicas: { type: 'politica', title: 'Políticas', icon: 'book', sub: 'Regras internas e governança.', one: 'política', status: ['Rascunho', 'Vigente', 'Arquivada'], info: 'Texto da política', date: 'Vigência' },

    agenda: { type: 'agenda', title: 'Agenda e reservas', icon: 'calendar-check', sub: 'Agendamentos, horários, responsáveis e confirmações.', one: 'agendamento', status: ['Solicitado','Confirmado','Em andamento','Concluído','Cancelado'], info: 'Cliente, serviço e observações', date: 'Data e horário' },
    contratos: { type: 'contrato', title: 'Contratos e documentos', icon: 'file-signature', sub: 'Controle de contratos, versões, responsáveis e vencimentos.', one: 'contrato', status: ['Rascunho','Em revisão','Aguardando assinatura','Ativo','Vencido','Encerrado'], info: 'Partes, escopo e link do documento', date: 'Vencimento' },
    chamados: { type: 'chamado', title: 'Central de atendimento', icon: 'life-buoy', sub: 'Solicitações, suporte, prioridade e resolução.', one: 'chamado', status: ['Aberto','Em atendimento','Aguardando cliente','Resolvido','Fechado'], info: 'Solicitante, descrição e solução', date: 'Prazo' },
    compras: { type: 'compra', title: 'Compras e pedidos', icon: 'shopping-cart', sub: 'Solicitações de compra, cotações e recebimentos.', one: 'pedido de compra', status: ['Solicitado','Cotando','Aprovado','Pedido realizado','Recebido','Cancelado'], info: 'Fornecedor, itens e condições', money: 'Valor estimado', date: 'Previsão de entrega' },
    assinaturas: { type: 'assinatura', title: 'Assinaturas e recorrência', icon: 'repeat', sub: 'Planos, mensalidades, renovações e inadimplência.', one: 'assinatura', status: ['Teste','Ativa','Atrasada','Pausada','Cancelada'], info: 'Cliente, plano e ciclo de cobrança', money: 'Valor recorrente', date: 'Próxima renovação' },
    comissoes: { type: 'comissao', title: 'Comissões e repasses', icon: 'badge-dollar-sign', sub: 'Comissões por venda, profissional ou parceiro.', one: 'comissão', status: ['Calculada','Aprovada','Paga','Contestada'], info: 'Beneficiário, regra e referência', money: 'Valor da comissão', date: 'Data do repasse' },
    campanhas: { type: 'campanha', title: 'Calendário de campanhas', icon: 'megaphone', sub: 'Campanhas, canais, orçamento e entregas.', one: 'campanha', status: ['Ideia','Planejada','Em produção','Publicada','Encerrada'], info: 'Público, canais e peças', money: 'Orçamento', date: 'Data de publicação' },
    ativos: { type: 'ativo', title: 'Ativos e equipamentos', icon: 'monitor', sub: 'Equipamentos, responsáveis, manutenção e garantias.', one: 'ativo', status: ['Em uso','Disponível','Em manutenção','Baixado'], info: 'Patrimônio, responsável e localização', money: 'Valor de aquisição', date: 'Garantia até' },
    conhecimento: { type: 'artigo', title: 'Base de conhecimento', icon: 'book-open', sub: 'Procedimentos, guias e respostas para a equipe.', one: 'artigo', status: ['Rascunho','Publicado','Revisão necessária','Arquivado'], info: 'Conteúdo, tags e link', date: 'Revisar em' },
    riscos: { type: 'risco', title: 'Riscos e continuidade', icon: 'shield-alert', sub: 'Riscos operacionais, impacto, mitigação e responsáveis.', one: 'risco', status: ['Identificado','Em mitigação','Monitorado','Encerrado'], info: 'Impacto, probabilidade e plano de resposta', date: 'Revisão' },
    conformidade: { type: 'conformidade', title: 'Conformidade e controles', icon: 'clipboard-check', sub: 'Controles internos, evidências e revisões periódicas.', one: 'controle', status: ['Pendente','Em validação','Conforme','Não conforme'], info: 'Norma, evidência e responsável', date: 'Próxima revisão' },
    portfolio: { type: 'portfolio', title: 'Portfólio e metas estratégicas', icon: 'network', sub: 'Iniciativas estratégicas, indicadores e resultados.', one: 'iniciativa', status: ['Proposta','Aprovada','Em execução','Em risco','Concluída'], info: 'Objetivo, indicador e resultado esperado', money: 'Investimento', date: 'Prazo' },
    custos: { type: 'centro_custo', title: 'Centros de custo e orçamento', icon: 'calculator', sub: 'Orçamentos por unidade, projeto e centro de custo.', one: 'centro de custo', status: ['Planejado','Aprovado','Em acompanhamento','Fechado'], info: 'Área, gestor e observações', money: 'Orçamento aprovado', date: 'Período' },
    fornecedoresScore: { type: 'fornecedor_score', title: 'Avaliação de fornecedores', icon: 'clipboard-list', sub: 'Desempenho, qualidade, prazo e homologação.', one: 'avaliação', status: ['Em análise','Homologado','Atenção','Bloqueado'], info: 'Critérios, evidências e observações', date: 'Reavaliar em' },

  };
  async function recordForm(m, rec) {
    const fields = [{ name: 'title', label: 'Nome', required: true, max: 100, value: rec && rec.title }];
    if (m.status) fields.push({ name: 'status', label: 'Situação', type: 'select', value: rec ? rec.status : m.status[0], options: m.status.map((x) => [x, x]) });
    if (m.money) fields.push({ name: 'cents', label: m.money, type: 'money', value: rec && rec.cents });
    if (m.qty) fields.push({ name: 'qty', label: m.qty, type: 'number', value: rec && rec.qty });
    if (m.date) fields.push({ name: 'date', label: m.date, type: 'date', value: rec && rec.date });
    fields.push({ name: 'info', label: m.info, type: 'textarea', max: 2000, value: rec && rec.info });
    const v = await L.formModal({ title: (rec ? 'Editar ' : 'Adicionar ') + m.one, fields, remove: rec ? { label: 'Excluir' } : null, validate: (o) => (o.qty !== null && o.qty !== undefined && (!Number.isInteger(o.qty) || o.qty < 0) ? 'A quantidade precisa ser um número inteiro.' : '') });
    if (!v) return false;
    if (v.__remove) { if (!(await confirmBox('Excluir', `Excluir "${rec.title}"?`, 'Excluir', true))) return false; S.remove('records', rec.id); return true; }
    const base = { ...(rec || {}) }; for (const k of ['cents', 'qty', 'date']) delete base[k];
    S.upsert('records', clean({ ...base, type: m.type, ...v })); return true;
  }
  P.m = (ctx) => {
    const businessModules = new Set(['cursos','alunos','turmas','mentorias','eventos','certificados','predict','command','sentinel','capacity','intelligence','auditoria','membros','departamentos','projetos','aprovacoes','crm','fornecedores','estoque','automacoes','webhooks','agenda','contratos','chamados','compras','assinaturas','comissoes','campanhas','ativos','conhecimento','analises']);
    const enterpriseModules = new Set(['filiais','permissoes','politicas','seguranca','riscos','conformidade','portfolio','custos','fornecedoresScore']);
    const currentPlan = ['personal','business','enterprise'].includes(S.user?.plan) ? S.user.plan : 'personal';
    if (businessModules.has(ctx.param) && currentPlan === 'personal') return page('Recurso do Business','Este módulo faz parte do plano Business.',[],L.card('Desbloqueie a gestão empresarial',h('p',{class:'muted',text:'Tenha equipe, projetos, CRM, contratos, agenda, compras, atendimento e operação em um só lugar.'}),L.btn('Conhecer planos',{kind:'primary',onclick:()=>ctx.go('planos')})));
    if (enterpriseModules.has(ctx.param) && currentPlan !== 'enterprise') return page('Recurso do Enterprise','Este módulo é exclusivo do plano Enterprise.',[],L.card('Gestão avançada e governança',h('p',{class:'muted',text:'Desbloqueie controles corporativos, riscos, conformidade, auditoria e visão estratégica.'}),L.btn('Conhecer planos',{kind:'primary',onclick:()=>ctx.go('planos')})));
    const m = MODULES[ctx.param]; if (!m) return SPECIAL[ctx.param] ? SPECIAL[ctx.param](ctx) : P.salas(ctx);
    const all = S.data.records.filter((r) => r.type === m.type).reverse();
    const add = async () => { if (await recordForm(m)) ctx.rerender(); };
    const search = h('input', { class: 'input', type: 'search', placeholder: 'Buscar', 'aria-label': 'Buscar' }); const list = h('div');
    let filter = '';
    const draw = () => {
      const q = search.value.trim().toLowerCase(); const shown = all.filter((r) => (!filter || r.status === filter) && (!q || `${r.title} ${r.info || ''}`.toLowerCase().includes(q)));
      list.replaceChildren(shown.length ? h('ul', { class: 'rows' }, shown.map((r) => h('li', { class: 'row-line' }, h('button', { type: 'button', class: 'row-click', onclick: async () => { if (await recordForm(m, r)) ctx.rerender(); } }, h('b', { text: r.title }), h('span', { class: 'muted clip', text: [r.date && F.fmtDate(r.date), r.cents !== undefined && S.money(r.cents), r.qty !== undefined && `${r.qty} un.`, r.info].filter(Boolean).join(' · ') })),
        h('div', { class: 'row-end' }, r.status ? h('span', { class: 'tag' + (/Ganho|Aprovado|Concluído|Vigente/.test(r.status) ? ' pos' : /Recusado|Perdido/.test(r.status) ? ' neg' : /Pendente/.test(r.status) ? ' warn' : ''), text: r.status }) : null, m.qty && r.qty <= 5 ? h('span', { class: 'tag warn', text: 'Estoque baixo' }) : null,
          m.decide && r.status === 'Pendente' ? [['Aprovado', 'check'], ['Recusado', 'x']].map(([st, ic]) => h('button', { type: 'button', class: 'mini', 'aria-label': st === 'Aprovado' ? 'Aprovar' : 'Recusar', onclick: async () => { const v = await L.formModal({ title: st === 'Aprovado' ? 'Aprovar pedido' : 'Recusar pedido', submit: st, fields: [{ name: 'reason', label: 'Justificativa da decisão', type: 'textarea', required: true, max: 1000, value: '' }] }); if (!v || !v.reason.trim()) return; const actor = S.user && S.user.name || 'Usuário'; S.upsert('records', { ...r, status: st, decisionReason: v.reason.trim(), decisionBy: actor, decisionAt: new Date().toISOString() }); S.log(st+' pedido '+r.title+' por '+actor+': '+v.reason.trim()); ctx.rerender(); } }, icon(ic))) : null)))) : L.emptyState(m.icon, all.length ? 'Nada encontrado' : 'Comece o cadastro', all.length ? 'Mude a busca ou o filtro.' : `Adicione o primeiro item ou peça para a IA.`, all.length ? null : L.btn('Adicionar ' + m.one, { kind: 'primary', onclick: add })));
    };
    search.addEventListener('input', draw); draw();
    const total = all.reduce((s, r) => s + (r.cents || 0) * (m.qty ? r.qty || 0 : 1), 0);
    const stats = h('div', { class: 'metric-grid' }, h('div', { class: 'metric-card' }, h('small', { text: 'Total' }), h('strong', { text: String(all.length) })), m.money ? h('div', { class: 'metric-card' }, h('small', { text: m.qty ? 'Valor em estoque' : 'Soma dos valores' }), h('strong', { text: S.money(total) })) : null, (m.status || []).slice(0, 3).map((st) => h('div', { class: 'metric-card' }, h('small', { text: st }), h('strong', { text: String(all.filter((r) => r.status === st).length) }))));
    const sel = m.status ? h('select', { class: 'select', 'aria-label': 'Situação' }, h('option', { value: '', text: 'Todas as situações' }), m.status.map((x) => h('option', { value: x, text: x }))) : null;
    if (sel) sel.addEventListener('change', () => { filter = sel.value; draw(); });
    const exportCsv = () => L.download(`nairbo-${ctx.param}.csv`, '﻿' + [['Nome', 'Situação', 'Valor', 'Quantidade', 'Data', 'Detalhes'], ...all.map((r) => [r.title, r.status, r.cents !== undefined ? (r.cents / 100).toFixed(2).replace('.', ',') : '', r.qty, r.date, r.info])].map((l) => l.map(F.csvCell).join(';')).join('\n'), 'text/csv');
    const apiGuide = ctx.param === 'automacoes' ? h('section', { class: 'panel automation-api-guide' }, h('div', { class: 'automation-api-symbol' }, icon('code-2')), h('div', { class: 'grow' }, h('h2', { text: 'Documentação da API Nairbo' }), h('p', { class: 'muted', text: 'Aprenda a conectar plataformas, servidores e agentes de IA com a API REST. Consulte autenticação, endpoints, formatos, exemplos e erros.' }), h('a', { class: 'link', href: '/docs', target: '_blank', rel: 'noopener' }, 'Ver documentação completa ', icon('arrow-up-right')))) : null;
    return page(m.title, m.sub, [L.btn('CSV', { ico: 'download', onclick: exportCsv }), L.btn('Adicionar', { kind: 'primary', ico: 'plus', onclick: add })], apiGuide, m.note ? h('p', { class: 'callout', text: m.note }) : null, stats, h('div', { class: 'filters' }, search, sel), L.card(null, list));
  };

  const SPECIAL = {
    command: (ctx) => {
      const d=S.data, today=F.today(), month=today.slice(0,7), t=S.monthTotals(month);
      const overdue=d.bills.filter(x=>!x.paid&&x.due<today), pending=d.records.filter(x=>x.type==='aprovacao'&&x.status==='Pendente');
      const openDeals=d.deals.filter(x=>!['ganho','perdido'].includes(x.stage)), openTasks=d.tasks.filter(x=>!x.done);
      const lowStock=d.records.filter(x=>x.type==='produto'&&Number.isFinite(x.qty)&&x.qty<=5);
      const card=(label,value,note,route,tone)=>h('button',{type:'button',class:'metric-card',onclick:()=>ctx.go(route)},h('small',{text:label}),h('strong',{class:tone||'',text:value}),h('span',{class:'muted',text:note}));
      const items=[
        ...overdue.map(x=>({tone:'neg',title:'Conta vencida: '+x.name,desc:'Venceu em '+F.fmtDate(x.due),route:'contas'})),
        ...pending.map(x=>({tone:'warn',title:'Aprovação pendente: '+x.title,desc:'Aguardando decisão da equipe.',route:'m/aprovacoes'})),
        ...lowStock.map(x=>({tone:'warn',title:'Estoque baixo: '+x.title,desc:(x.qty||0)+' unidade(s) disponíveis.',route:'m/estoque'})),
        ...openTasks.filter(x=>x.due&&x.due<today).map(x=>({tone:'neg',title:'Tarefa atrasada: '+x.text,desc:'Prazo '+F.fmtDate(x.due),route:'tarefas'}))
      ];
      return page('Nairbo Command','Central de comando: pendências reais, decisões e indicadores da operação.',[L.btn('Abrir Intelligence',{ico:'brain-circuit',onclick:()=>ctx.go('m/intelligence')})],
        h('div',{class:'metric-grid'},card('Resultado do mês',S.money(t.net),'Entradas menos saídas registradas','relatorios',t.net>=0?'pos':'neg'),card('Contas vencidas',String(overdue.length),S.money(overdue.reduce((n,x)=>n+x.cents,0)),'contas',overdue.length?'neg':''),card('Decisões pendentes',String(pending.length),'Aprovações aguardando','m/aprovacoes',pending.length?'warn':''),card('Tarefas abertas',String(openTasks.length),'Atividades não concluídas','tarefas')),
        L.card('O que exige atenção',items.length?h('ul',{class:'rows'},items.slice(0,12).map(x=>h('li',{class:'row-line'},h('span',{class:'tag '+x.tone,text:x.tone==='neg'?'Atraso':'Atenção'}),h('div',{class:'row-main'},h('b',{text:x.title}),h('span',{class:'muted',text:x.desc})),L.btn('Abrir',{small:true,onclick:()=>ctx.go(x.route)})))):h('p',{class:'muted',text:'Nenhuma pendência crítica encontrada nos registros atuais.'})),
        L.card('Pipeline comercial',h('div',{class:'row-line'},h('div',{class:'row-main'},h('b',{text:String(openDeals.length)+' oportunidades abertas'}),h('span',{class:'muted',text:'Valor potencial: '+S.money(openDeals.reduce((n,x)=>n+(x.cents||0),0))})),L.btn('Ver funil',{onclick:()=>ctx.go('funil')})))
      );
    },
    predict: (ctx) => {
      const addDays = (key, n) => {
        const date = new Date(key + 'T12:00:00');
        date.setDate(date.getDate() + n);
        return date.toISOString().slice(0, 10);
      };
      const today = F.today();
      const balance = S.totalBalance();
      const months = S.lastMonths(3);
      const history = months.map((key) => S.monthTotals(key));
      const avg = history.reduce((sum, item) => sum + item.net, 0) / Math.max(1, history.length);
      const bills = S.data.bills.filter((bill) => !bill.paid && bill.due >= today);
      const projection = [30, 60, 90].map((days) => {
        const obligations = bills.filter((bill) => bill.due <= addDays(today, days)).reduce((sum, bill) => sum + bill.cents, 0);
        return { days, obligations, value: Math.round(balance + avg * (days / 30) - obligations) };
      });
      const rows = projection.map((item) => h('li', { class: 'row-line' },
        h('div', { class: 'row-main' },
          h('b', { text: 'Em ' + item.days + ' dias' }),
          h('span', { class: 'muted', text: 'Obrigações cadastradas: ' + S.money(item.obligations) })
        ),
        h('strong', { class: item.value < 0 ? 'neg' : 'pos', text: S.money(item.value) })
      ));
      return page('Nairbo Predict', 'Projeção gerencial baseada no saldo registrado, média recente e contas futuras cadastradas.', [],
        h('div', { class: 'callout', text: 'Estimativa, não é saldo bancário nem promessa de receita. Não inclui vendas ainda não recebidas, impostos não cadastrados ou sazonalidade não observada.' }),
        h('div', { class: 'metric-grid' },
          h('div', { class: 'metric-card' }, h('small', { text: 'Saldo registrado agora' }), h('strong', { text: S.money(balance) })),
          h('div', { class: 'metric-card' }, h('small', { text: 'Média líquida mensal · 3 meses' }), h('strong', { text: S.money(Math.round(avg)) })),
          h('div', { class: 'metric-card' }, h('small', { text: 'Contas futuras cadastradas' }), h('strong', { text: S.money(bills.reduce((sum, bill) => sum + bill.cents, 0)) }))
        ),
        L.card('Cenário base', h('ul', { class: 'rows' }, rows)),
        L.card('Dados usados',
          h('p', { class: 'muted', text: 'Últimos três meses de lançamentos e contas a pagar com vencimento nos próximos 90 dias. A projeção usa uma média linear simples; ainda não é um modelo preditivo com sazonalidade.' }),
          L.btn('Revisar contas a pagar', { onclick: () => ctx.go('contas') }),
          L.btn('Ver relatórios', { onclick: () => ctx.go('relatorios') })
        )
      );
    },
    sentinel: (ctx) => {
      const d=S.data,today=F.today(),alerts=[],seen=new Map();
      for(const tx of d.transactions){const key=[tx.date,tx.desc.toLowerCase(),tx.cents,tx.type,tx.wallet].join('|');if(seen.has(key))alerts.push({level:'neg',title:'Possível lançamento duplicado',desc:tx.desc+' · '+F.fmtDate(tx.date),route:'lancamentos'});else seen.set(key,tx.id);}
      for(const b of d.bills.filter(x=>!x.paid&&x.due<today))alerts.push({level:'neg',title:'Conta vencida',desc:b.name+' · '+F.fmtDate(b.due),route:'contas'});
      for(const r of d.records.filter(x=>x.type==='produto'&&Number.isFinite(x.qty)&&x.qty<=5))alerts.push({level:'warn',title:'Estoque baixo',desc:r.title+' · '+r.qty+' unidade(s)',route:'m/estoque'});
      for(const b of d.budgets){const spent=S.spentByCat(today.slice(0,7))[b.cat]||0;if(b.limit>0&&spent>=b.limit*.8)alerts.push({level:'warn',title:'Orçamento próximo do limite',desc:b.cat+' · '+Math.round(spent/b.limit*100)+'% utilizado',route:'orcamentos'});}
      for(const x of d.deals.filter(x=>!['ganho','perdido'].includes(x.stage)&&x.ts&&Date.now()-x.ts>14*86400000))alerts.push({level:'warn',title:'Oportunidade sem atualização recente',desc:x.name+' · mais de 14 dias',route:'funil'});
      return page('Nairbo Sentinel','Monitoramento explicável de anomalias e riscos encontrados nos seus próprios registros.',[],
        h('div',{class:'metric-grid'},h('div',{class:'metric-card'},h('small',{text:'Sinais encontrados'}),h('strong',{text:String(alerts.length)})),h('div',{class:'metric-card'},h('small',{text:'Alta atenção'}),h('strong',{text:String(alerts.filter(x=>x.level==='neg').length)})),h('div',{class:'metric-card'},h('small',{text:'Acompanhar'}),h('strong',{text:String(alerts.filter(x=>x.level==='warn').length)}))),
        L.card('Alertas e evidências',alerts.length?h('ul',{class:'rows'},alerts.slice(0,100).map(x=>h('li',{class:'row-line'},h('span',{class:'tag '+x.level,text:x.level==='neg'?'Revisar':'Atenção'}),h('div',{class:'row-main'},h('b',{text:x.title}),h('span',{class:'muted',text:x.desc})),L.btn('Conferir',{small:true,onclick:()=>ctx.go(x.route)})))):h('p',{class:'muted',text:'Nenhuma anomalia simples foi identificada nos dados atuais.'})),
        h('p',{class:'hint',text:'Os alertas são heurísticos e podem conter falsos positivos. Revise o lançamento original antes de tomar qualquer decisão.'})
      );
    },
    capacity: (ctx) => {
      const tasks=S.data.tasks.filter(x=>!x.done),today=F.today(),week=new Date(today+'T12:00:00');week.setDate(week.getDate()+7);const weekKey=week.toISOString().slice(0,10);
      const overdue=tasks.filter(x=>x.due&&x.due<today),soon=tasks.filter(x=>x.due&&x.due>=today&&x.due<=weekKey),high=tasks.filter(x=>x.prio==='high');
      const groups=[{label:'Atrasadas',items:overdue},{label:'Próximos 7 dias',items:soon},{label:'Alta prioridade',items:high}];
      return page('Nairbo Capacity','Visão de carga de trabalho e prazos da equipe a partir das tarefas cadastradas.',[],
        h('div',{class:'metric-grid'},h('div',{class:'metric-card'},h('small',{text:'Tarefas abertas'}),h('strong',{text:String(tasks.length)})),h('div',{class:'metric-card'},h('small',{text:'Atrasadas'}),h('strong',{class:overdue.length?'neg':'',text:String(overdue.length)})),h('div',{class:'metric-card'},h('small',{text:'Vencem em 7 dias'}),h('strong',{text:String(soon.length)})),h('div',{class:'metric-card'},h('small',{text:'Alta prioridade'}),h('strong',{text:String(high.length)}))),
        ...groups.map(g=>L.card(g.label,g.items.length?h('ul',{class:'rows'},g.items.slice(0,30).map(x=>h('li',{class:'row-line'},h('div',{class:'row-main'},h('b',{text:x.text}),h('span',{class:'muted',text:(x.due?'Prazo '+F.fmtDate(x.due):'Sem prazo')+' · '+x.prio})),L.btn('Abrir tarefas',{small:true,onclick:()=>ctx.go('tarefas')})))):h('p',{class:'muted',text:'Nenhuma tarefa nesta categoria.'}))),
        h('p',{class:'hint',text:'A distribuição por colaborador ainda não está disponível: as tarefas atuais não possuem atribuição individual estruturada. Esta visão mede volume e prazos, não produtividade pessoal.'})
      );
    },
    intelligence: (ctx) => {
      const d = S.data, month = F.today().slice(0, 7), t = S.monthTotals(month), months = S.lastMonths(6);
      const pending = d.records.filter((r) => r.type === 'aprovacao' && r.status === 'Pendente');
      const overdue = d.bills.filter((b) => !b.paid && b.due < F.today());
      const budgets = d.budgets.map((b) => ({ ...b, spent: S.spentByCat(month)[b.cat] || 0 })).filter((b) => b.limit > 0).sort((a, b) => b.spent / b.limit - a.spent / a.limit);
      const openTasks = d.tasks.filter((x) => !x.done).length;
      const metric = (label, value, hint, tone) => h('div', { class: 'metric-card' }, h('small', { text: label }), h('strong', { class: tone || '', text: value }), hint ? h('span', { class: 'muted', text: hint }) : null);
      const alerts = [];
      if (overdue.length) alerts.push({ tone: 'neg', title: `${overdue.length} conta(s) atrasada(s)`, desc: `Total em atraso: ${S.money(overdue.reduce((n,b)=>n+b.cents,0))}.`, route: 'contas' });
      if (pending.length) alerts.push({ tone: 'warn', title: `${pending.length} aprovação(ões) aguardando`, desc: 'Há decisões pendentes da equipe.', route: 'm/aprovacoes' });
      const hot = budgets.filter((b) => b.spent >= b.limit * .8);
      if (hot.length) alerts.push({ tone: 'warn', title: `${hot.length} orçamento(s) perto ou acima do limite`, desc: hot.slice(0,3).map((b)=>`${b.cat}: ${Math.round(b.spent/b.limit*100)}%`).join(' · '), route: 'orcamentos' });
      if (!alerts.length) alerts.push({ tone: 'pos', title: 'Nenhum alerta crítico identificado', desc: 'Continue registrando movimentações para manter a análise atualizada.' });
      const root = page('Nairbo Intelligence', 'Visão executiva da operação, com indicadores calculados a partir dos seus dados.', [L.btn('Relatório completo', { ico: 'chart', onclick: () => ctx.go('relatorios') })],
        h('div', { class: 'metric-grid' }, metric('Receitas do mês', S.money(t.inc), 'Entradas registradas', 'pos'), metric('Despesas do mês', S.money(t.out), 'Saídas registradas', 'neg'), metric('Resultado do mês', S.money(t.net), 'Receitas menos despesas', t.net >= 0 ? 'pos' : 'neg'), metric('Aprovações pendentes', String(pending.length), 'Aguardando decisão')),
        L.card('Sinais para acompanhar', h('ul', { class: 'rows' }, alerts.map((a) => h('li', { class: 'row-line' }, h('span', { class: 'tag ' + a.tone, text: a.tone === 'neg' ? 'Atenção' : a.tone === 'warn' ? 'Pendente' : 'Saudável' }), h('div', { class: 'row-main' }, h('b', { text: a.title }), h('span', { class: 'muted', text: a.desc })), a.route ? L.btn('Ver', { small: true, onclick: () => ctx.go(a.route) }) : null)))),
        L.card('Receitas e despesas · últimos 6 meses', h('div', {}, L.barChart(months.map((k) => { const x = S.monthTotals(k); return { label: F.monthShort(k), values: [x.inc, x.out] }; }), { fmt: S.money }), h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'dot in' }), 'Receitas'), h('span', {}, h('i', { class: 'dot out' }), 'Despesas')))),
        L.card('Controles da operação', h('div', { class: 'metric-grid' }, metric('Tarefas em aberto', String(openTasks), 'Itens não concluídos'), metric('Contas vencidas', String(overdue.length), 'Precisam de acompanhamento', overdue.length ? 'neg' : ''), metric('Projetos ativos', String(d.records.filter((r)=>r.type==='projeto' && r.status==='Em andamento').length), 'Em andamento'), metric('Orçamentos monitorados', String(budgets.length), 'Categorias com limite'))),
        L.card('Orçamentos em atenção', budgets.length ? h('ul', { class: 'rows' }, budgets.slice(0,5).map((b) => { const pct = Math.round(b.spent / b.limit * 100); return h('li', { class: 'row-col' }, h('div', { class: 'row-line' }, h('b', { text: b.cat }), h('span', { class: 'money muted', text: `${S.money(b.spent)} de ${S.money(b.limit)}` })), L.progress(pct, pct >= 100 ? 'over' : pct >= 80 ? 'warn' : ''), h('span', { class: 'hint', text: `${pct}% utilizado` })); })) : h('p', { class: 'muted', text: 'Cadastre limites em Orçamentos para acompanhar os gastos.' })));
      return root;
    },
    calendario: (ctx) => {
      const key = P._month || F.today().slice(0, 7); const [y, mo] = key.split('-').map(Number);
      const items = [...S.data.records.filter((r) => r.type === 'evento').map((r) => ({ d: r.date, t: r.title, k: 'Evento', rec: r })), ...S.data.tasks.filter((t) => t.due && !t.done).map((t) => ({ d: t.due, t: t.text, k: 'Tarefa' })), ...S.data.bills.filter((b) => !b.paid).map((b) => ({ d: b.due, t: b.name, k: 'Conta' }))].filter((i) => i.d && i.d.startsWith(key)).sort((a, b) => a.d.localeCompare(b.d));
      const ev = { type: 'evento', one: 'evento', date: 'Data', info: 'Detalhes' };
      const days = new Date(y, mo, 0).getDate(), first = new Date(y, mo - 1, 1).getDay();
      const grid = h('div', { class: 'cal' }, ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d) => h('small', { text: d })), Array.from({ length: first }, () => h('span')), Array.from({ length: days }, (_, i) => { const d = `${key}-${String(i + 1).padStart(2, '0')}`; const n = items.filter((x) => x.d === d).length; return h('span', { class: 'cal-day' + (d === F.today() ? ' today' : '') + (n ? ' has' : ''), title: n ? `${n} item(ns)` : '' }, String(i + 1)); }));
      return page('Calendário', 'Eventos, tarefas com prazo e contas em um só lugar.', [L.monthPicker(key, (k) => { P._month = k; ctx.rerender(); }), L.btn('Novo evento', { kind: 'primary', ico: 'plus', onclick: async () => { if (await recordForm(ev)) ctx.rerender(); } })], L.card(null, grid), L.card('Neste mês', items.length ? h('ul', { class: 'rows' }, items.map((i) => h('li', { class: 'row-line' }, h('button', { type: 'button', class: 'row-click', onclick: async () => { if (i.rec && (await recordForm(ev, i.rec))) ctx.rerender(); } }, h('b', { text: i.t }), h('span', { class: 'muted', text: F.fmtDate(i.d) })), h('span', { class: 'tag', text: i.k })))) : h('p', { class: 'muted', text: 'Nada marcado.' })));
    },
    auditoria: (ctx) => {
      const all=[...S.data.audit].sort((a,b)=>b.ts-a.ts);
      const search=h('input',{class:'input',type:'search',placeholder:'Buscar por ação, registro ou usuário','aria-label':'Buscar na auditoria'});
      const filter=h('select',{class:'select','aria-label':'Tipo de atividade'},h('option',{value:'',text:'Todas as atividades'}),...['Criou','Atualizou','Excluiu','Aprovado','Recusado'].map(x=>h('option',{value:x,text:x})));
      const list=h('div');
      const draw=()=>{const q=search.value.trim().toLowerCase(),kind=filter.value;const rows=all.filter(a=>(!q||a.text.toLowerCase().includes(q))&&(!kind||a.text.includes(kind)));list.replaceChildren(rows.length?h('ul',{class:'rows'},rows.slice(0,300).map(a=>h('li',{class:'row-line'},h('div',{class:'row-main'},h('b',{text:a.text}),h('time',{class:'muted',text:new Date(a.ts).toLocaleString('pt-BR',{dateStyle:'medium',timeStyle:'short'})}))))) :h('p',{class:'muted',text:all.length?'Nenhum evento corresponde aos filtros.':'Nenhuma atividade registrada ainda.'}));};
      search.addEventListener('input',draw);filter.addEventListener('change',draw);draw();
      const exportAudit=()=>L.download('nairbo-auditoria.csv','\ufeff'+all.map(a=>[new Date(a.ts).toISOString(),a.text].map(F.csvCell).join(';')).join('\r\n'),'text/csv');
      return page('Auditoria','Registro pesquisável de criações, alterações, exclusões e decisões. Os últimos 500 eventos são mantidos.',[L.btn('Exportar CSV',{ico:'download',onclick:exportAudit})],L.card('Atividades',h('div',{class:'filters'},search,filter),list));
    },
    analises: () => {
      const d = S.data, mk = F.today().slice(0, 7), t = S.monthTotals(mk); const months = S.lastMonths(6);
      const won = d.deals.filter((r) => r.stage === 'ganho').reduce((s, r) => s + (r.cents || 0), 0);
      const metric = (a, b) => h('div', { class: 'metric-card' }, h('small', { text: a }), h('strong', { text: b }));
      return page('Análises', 'Números calculados a partir dos seus dados.', [], h('div', { class: 'metric-grid' }, metric('Saldo total', S.money(S.totalBalance())), metric('Resultado do mês', S.money(t.net)), metric('Vendas ganhas', S.money(won)), metric('Tarefas abertas', String(d.tasks.filter((x) => !x.done).length)), metric('Projetos', String(d.records.filter((r) => r.type === 'projeto').length)), metric('Aprovações pendentes', String(d.records.filter((r) => r.type === 'aprovacao' && r.status === 'Pendente').length)), metric('Salas', String(window.Rooms.list.length))),
        L.card('Receitas e despesas (6 meses)', L.barChart(months.map((k) => { const x = S.monthTotals(k); return { label: F.monthShort(k), values: [x.inc, x.out] }; }), { fmt: S.money })));
    },
    integracoes: async () => {
      let ai = { ready: false, keys: 0 }; try { ai = await api('GET', '/api/ai/chats'); } catch { /* mostra como inativo */ }
      const row = (ic, name, desc, on) => h('li', { class: 'row-line' }, h('span', { class: 'tx-ico' }, icon(ic)), h('div', { class: 'row-main grow' }, h('b', { text: name }), h('span', { class: 'muted', text: desc })), h('span', { class: 'tag ' + (on ? 'pos' : ''), text: on ? 'Ativo' : 'Inativo' }));
      return page('Integrações', 'Serviços ligados a este site.', [], L.card(null, h('ul', { class: 'rows' }, row('message-circle', 'Gemini', ai.ready ? `${ai.keys} chave(s) configurada(s) no servidor` : 'Defina GEMINI_API_KEY no servidor', ai.ready), row('user', 'Login com Google', 'GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET', S.google), row('mail', 'E-mail (Resend)', 'RESEND_API_KEY e MAIL_FROM', S.mail))));
    },
    seguranca: () => page('Segurança', 'Controle de acesso da sua conta.', [], L.card('Sessões', h('div', {}, h('p', { class: 'muted', text: 'Encerra o acesso em todos os outros aparelhos.' }), L.btn('Sair dos outros aparelhos', { ico: 'logout', onclick: async (e) => busy(e.currentTarget, async () => { try { await api('POST', '/api/sessions/revoke', {}); toast('Outros aparelhos desconectados.'); } catch (err) { toast(err.message, { error: true }); } }) }))), L.card('Senha', h('a', { class: 'btn btn-ghost', href: '#/config', text: 'Alterar em Configurações' })), L.card('SSO e duas etapas', h('p', { class: 'callout', text: 'Login único (SAML), provisionamento (SCIM) e verificação em duas etapas ainda não estão disponíveis.' }))),
    backup: () => page('Backup', 'Cópia dos seus dados para guardar onde quiser.', [], L.card(null, h('div', {}, h('p', { class: 'muted', text: 'Inclui finanças, rotina e registros. Salas, imagens e conversas com a IA ficam no servidor e não entram. Para restaurar, use Configurações > Seus dados.' }), L.btn('Baixar backup', { kind: 'primary', ico: 'download', onclick: () => L.download(`nairbo-backup-${F.today()}.json`, JSON.stringify({ app: 'nairbo', exportedAt: new Date().toISOString(), data: S.data }, null, 2), 'application/json') })))),
  };

  // ---------- Planos ----------
  const PLANS = [
    ['personal', 'Personal', 'R$ 19,90', '/mês', 'Organize suas finanças e sua rotina em um só lugar.', ['Nairbo IA com Gemini', 'Importar imagens e PDFs na conversa', 'Arquivos criados pela IA', 'Carteiras, lançamentos e transferências', 'Orçamentos, metas e contas recorrentes', 'Relatórios e exportação CSV', 'Tarefas, notas, hábitos e compras', 'Modo foco com pomodoro', '16 calculadoras e ferramentas', 'Salas compartilhadas com 5 tipos de canal', 'Convites, funções e permissões', 'Foto de perfil e suporte', 'Tema claro e escuro, ocultar valores', 'Backup dos dados'], ['Resumo diário pela IA', 'Leitura automática de comprovantes', 'Importar extrato do banco']],
    ['business', 'Business', 'R$ 59,90', '/mês', 'Gerencie equipes, projetos e operações do seu negócio.', ['Tudo do Personal', 'IA que cria salas, canais, tarefas e registros', 'Cadastro de equipe e departamentos', 'Projetos com prazo e orçamento', 'Calendário unificado e agenda de reservas', 'Fluxo de aprovações', 'CRM com funil de vendas', 'Fornecedores, compras e estoque com alertas', 'Contratos e documentos com vencimentos', 'Central de atendimento e chamados', 'Assinaturas, mensalidades e renovações', 'Comissões e repasses', 'Calendário de campanhas', 'Ativos e equipamentos', 'Base de conhecimento da equipe', 'Análises e gráficos', 'Exportação CSV por módulo'], ['Automações que executam sozinhas', 'Entrega de webhooks', 'API pública com chaves para consultar e sincronizar dados', 'Integração com agenda e e-mail']],
    ['enterprise', 'Enterprise', 'R$ 199,90', '/mês', 'Governança, controle e gestão para grandes organizações.', ['Tudo do Business', 'Empresas, filiais e departamentos com visão consolidada', 'Matriz avançada de funções e permissões', 'Biblioteca de políticas e controles', 'Auditoria administrativa exportável', 'Riscos, conformidade e continuidade operacional', 'Portfólio estratégico e metas corporativas', 'Centros de custo e orçamento por unidade', 'Avaliação e homologação de fornecedores', 'Governança de dados e sincronização por API', 'Instruções próprias para a IA e limites por área'], ['SSO (SAML) e SCIM', 'Verificação em duas etapas', 'Permissões por usuário e módulo', 'Retenção e residência de dados', 'Aprovações multinível', 'Consolidação financeira multiempresa', 'Suporte com SLA e onboarding dedicado']],
  ];
  P.planos = (ctx) => {
    const cur = S.user && ['personal','business','enterprise'].includes(S.user.plan) ? S.user.plan : (S.user && S.user.plan === 'free' ? 'personal' : (S.data.prefs.plan || 'personal'));
    const join = h('section', { class: 'panel join-card', id: 'entrar-membro' }, h('div', { class: 'join-head' }, h('span', { class: 'join-ico' }, icon('user-plus')), h('div', { class: 'grow' }, h('h2', { text: 'Entrar como Membro' }), h('p', { class: 'muted', text: 'Foi chamado para uma sala? Entre sem escolher plano: basta aceitar o convite.' })),
      L.btn(P._join ? 'Esconder convites' : `Ver convites (${window.Rooms.invites.length})`, { kind: 'primary', onclick: async () => { P._join = !P._join; if (P._join) await window.Rooms.notifications(true).catch(() => {}); ctx.rerender(); } })), P._join ? window.People.inviteList(ctx.go, ctx.rerender) : null);
    const proofPlan = h('select',{class:'select'},[['personal','Personal'],['business','Business'],['enterprise','Enterprise']].map(([v,l])=>h('option',{value:v,text:l}))); proofPlan.value=cur;
    const proofFile=h('input',{class:'input',type:'file',accept:'image/jpeg,image/png,image/webp,application/pdf'});
    const proofAmount=h('input',{class:'input',type:'number',min:'0',step:'0.01',placeholder:'Valor pago em R$ (opcional)'});
    const proofId=h('input',{class:'input',type:'text',maxLength:100,placeholder:'ID da transação (opcional)'});
    const proofPayer=h('input',{class:'input',type:'text',maxLength:100,placeholder:'Nome de quem fez o Pix'});
    const proofStatus=h('p',{class:'hint',role:'status'});
    const proofCard=h('section',{class:'panel pix-proof-card'},h('div',{class:'set-head'},h('h2',{text:'Enviar comprovante Pix'}),h('p',{class:'muted',text:'Se você pagou por Pix e precisa de conferência manual, envie o comprovante. A equipe analisará no Setup Admin.'})),
      UI.field('Plano relacionado',proofPlan),UI.field('Comprovante (JPG, PNG, WEBP ou PDF)',proofFile),UI.field('Valor pago',proofAmount),UI.field('Nome do pagador',proofPayer),UI.field('ID da transação',proofId),
      L.btn('Enviar comprovante',{kind:'primary',onclick:async(e)=>{const file=proofFile.files&&proofFile.files[0];if(!file){toast('Escolha o comprovante Pix primeiro.',{error:true});return;}if(file.size>2*1024*1024){toast('O arquivo precisa ter até 2 MB.',{error:true});return;}const btn=e.currentTarget;btn.disabled=true;try{const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(new Error('Não consegui ler o comprovante.'));reader.readAsDataURL(file);});await api('POST','/api/payment-proofs',{plan:proofPlan.value,mimeType:file.type,data,filename:file.name,amount:proofAmount.value||null,transactionId:proofId.value,payerName:proofPayer.value});proofStatus.textContent='Comprovante enviado. Aguarde a análise no Setup Admin.';proofFile.value='';proofAmount.value='';proofId.value='';toast('Comprovante enviado para análise.');}catch(err){toast(err.message||'Não consegui enviar o comprovante.',{error:true});}finally{btn.disabled=false;}}}),proofStatus);
    return page('Planos', 'Conheça os planos e escolha como contratar.', [], join, h('div', { class: 'plan-grid' }, PLANS.map(([id, name, price, per, desc, now, soon]) => h('section', { class: 'panel plan-card' + (id === cur ? ' selected' : '') }, h('div', { class: 'plan-aurora', 'aria-hidden': 'true' }, h('i'), h('i')), h('div', { class: 'plan-top' }, h('h2', { text: name }), id === cur ? h('span', { class: 'tag pos', text: 'Atual' }) : null), h('p', { class: 'muted', text: desc }), h('p', { class: 'plan-price' }, price, h('small', { text: per })),
      L.btn('Assinar ' + name, { kind: 'primary', onclick: async () => {
        try {
          const result = await api('GET', '/api/kiwify/checkout?plan=' + encodeURIComponent(id));
          if (!result.url) throw new Error('Checkout indisponível.');
          window.location.assign(result.url);
        } catch (e) { toast(e.message || 'Não foi possível abrir o checkout.', { error: true }); }
      } }),
      h('ul', { class: 'plan-list' }, now.map((t) => h('li', {}, icon('check'), t))), h('p', { class: 'plan-group-title', text: 'Em breve' }), h('ul', { class: 'plan-list soon' }, soon.map((t) => h('li', {}, icon('timer'), t))))),proofCard));
  };

  // ---------- Setup ----------
  let stepNo = 0, draft = null;
  P.setup = (ctx) => {
    if (!draft) draft = { su: { country: 'BR', currency: 'BRL', timezone: 'America/Sao_Paulo', tone: 'Profissional e direto', ...S.data.setup }, ai: { aiFinance: S.data.prefs.aiFinance !== false, aiNotes: S.data.prefs.aiNotes === true, aiWrite: S.data.prefs.aiWrite !== false }, rooms: [] };
    const d = draft.su;
    const bind = (k, el) => { el.value = d[k] || ''; el.addEventListener('input', () => { d[k] = el.value; }); el.addEventListener('change', () => { d[k] = el.value; }); return el; };
    const text = (k, label, max, ph, hint) => UI.field(label, bind(k, h('input', { class: 'input', maxlength: max, placeholder: ph })), hint);
    const area = (k, label, max, ph) => UI.field(label, bind(k, h('textarea', { class: 'textarea', maxlength: max, placeholder: ph })));
    const sel = (k, label, opts) => UI.field(label, bind(k, h('select', { class: 'select' }, opts.map((o) => h('option', { value: Array.isArray(o) ? o[0] : o, text: Array.isArray(o) ? o[1] : o || 'Selecione' })))));
    const check = (obj, k, label) => { const c = h('input', { type: 'checkbox' }); c.checked = Boolean(obj[k]); c.addEventListener('change', () => { obj[k] = c.checked; }); return h('label', { class: 'check' }, c, h('span', { text: label })); };
    const STEPS = [
      ['Organização', () => [text('org', 'Nome da organização', 80, 'Ex.: Nairbo'), sel('segment', 'Segmento', ['', ...Object.values(F.KITS || {}).map((k) => k.name), 'Uso pessoal', 'Outro']), sel('size', 'Tamanho', ['', 'Só eu', '2 a 10', '11 a 50', '51 a 200', 'Mais de 200']), text('taxid', 'CNPJ ou identificador fiscal (opcional)', 30, '')]],
      ['Você e os objetivos', () => [text('role', 'Seu cargo', 60, 'Ex.: Fundador'), text('departments', 'Departamentos', 300, 'Ex.: Produto, Vendas, Financeiro'), area('goals', 'O que você quer resolver com a Nairbo?', 600, 'Ex.: controlar o caixa, organizar a equipe, acompanhar vendas')]],
      ['Região e contato', () => [sel('country', 'País', [['BR', 'Brasil'], ['PT', 'Portugal'], ['US', 'Estados Unidos'], ['ES', 'Espanha']]), sel('currency', 'Moeda de referência', [['BRL', 'Real'], ['EUR', 'Euro'], ['USD', 'Dólar']]), sel('timezone', 'Fuso horário', ['America/Sao_Paulo', 'America/Fortaleza', 'America/Manaus', 'America/New_York', 'Europe/Lisbon', 'Europe/Madrid']), text('phone', 'Telefone (opcional)', 30, '+55'), text('domains', 'Domínios da empresa (opcional)', 200, 'empresa.com')]],
      ['Inteligência artificial', () => [sel('tone', 'Tom das respostas', ['Profissional e direto', 'Amigável e didático', 'Técnico e detalhado', 'Curto e objetivo']), area('instructions', 'Instruções para a IA', 2000, 'Ex.: sempre mostre os números em tabela; nosso ano fiscal começa em março'), h('div', { class: 'settings-checks' }, check(draft.ai, 'aiFinance', 'A IA pode ver as finanças'), check(draft.ai, 'aiNotes', 'A IA pode ler as notas pessoais'), check(draft.ai, 'aiWrite', 'A IA pode criar itens')), h('p', { class: 'hint', text: 'Senha, sessão, chaves e e-mail de login nunca são enviados à IA. O que você liberar é enviado ao Google (Gemini) para gerar as respostas.' })]],
      ['Estrutura inicial', () => [h('p', { class: 'muted', text: 'Marque as salas que deseja criar agora.' }), h('div', { class: 'settings-checks' }, Object.entries(TEMPLATES).map(([k, t]) => { const c = h('input', { type: 'checkbox' }); c.checked = draft.rooms.includes(k); c.disabled = window.Rooms.list.some((r) => r.name === t); c.addEventListener('change', () => { draft.rooms = c.checked ? [...draft.rooms, k] : draft.rooms.filter((x) => x !== k); }); return h('label', { class: 'check' }, c, h('span', {}, h('b', { text: t + (c.disabled ? ' (já existe)' : '') }), h('br'), TEMPLATE_INFO[k])); }))]],
    ];
    const last = stepNo === STEPS.length - 1;
    const finish = () => {
      S.data.setup = clean({ ...d, done: true, u: Date.now() }); Object.assign(S.data.prefs, draft.ai); S.log('Setup atualizado'); S.touch();
      const chosen = draft.rooms; (async () => { for (const k of chosen) await api('POST', '/api/rooms', { name: TEMPLATES[k], template: k }); if (chosen.length) await window.Rooms.load(); })().catch((e) => toast(e.message, { error: true }));
      draft = null; stepNo = 0; changed(); toast('Setup salvo.'); ctx.go('home');
    };
    const bar = h('ol', { class: 'wizard' }, STEPS.map(([t], i) => h('li', { class: i === stepNo ? 'on' : i < stepNo ? 'done' : '' }, h('button', { type: 'button', onclick: () => { stepNo = i; ctx.rerender(); } }, h('i', { text: String(i + 1) }), h('span', { text: t })))));
    const n = page(
      'Setup',
      '',
      [],
      h('div', { class: 'setup-experience' }, bar),
      L.card(
        STEPS[stepNo][0],
        h('div', { class: 'setup-body' },
          STEPS[stepNo][1](),
          h('div', { class: 'row-line' },
            stepNo ? L.btn('Voltar', { onclick: () => { stepNo--; ctx.rerender(); } }) : h('span'),
            L.btn(last ? 'Concluir' : 'Continuar', { kind: 'primary', onclick: () => { if (last) finish(); else { stepNo++; ctx.rerender(); } } })
          )
        )
      )
    );
    n.classList.add('narrow-page'); return n;
  };

  // ---------- Início: workspace minimalista, inspirado em Anthropic / ElevenLabs ----------
  const home = P.home;
  P.home = async (ctx) => {
    const base = await home(ctx);
    base.classList.add('nairbo-home');
    const send = (text, files) => { window.__aiDraft = { text, files }; ctx.go('ia'); };
    const box = AI.composer({ placeholder: 'Mensagem para o Scup', onSend: send });
    const hero = h('section', { class: 'cs-stage' },
      h('div', { class: 'cs-mid' }, window.ChatStage.mark(), h('p', { class: 'home-greet', text: window.Welcome.greeting() }), h('h1', { text: 'Como posso ajudar hoje?' })),
      h('div', { class: 'cs-dock' }, window.ChatStage.liquid(), box.el)
    );

    const safe = (fn, fallback = '—') => {
      try { return fn(); } catch { return fallback; }
    };
    const hiddenValues = Boolean(S.data.prefs?.hide);
    const month = safe(() => S.monthTotals(F.today().slice(0, 7)), {});
    const balance = hiddenValues ? '••••••' : safe(() => S.money(S.totalBalance()));
    const income = hiddenValues ? '••••••' : safe(() => S.money(month.inc || 0));
    const pendingTasks = safe(() => String(S.data.tasks.filter((task) => !task.done).length), '0');

    const metrics = h('section', { class: 'nb-home-metrics', 'aria-label': 'Resumo rápido' },
      h('article', { class: 'nb-home-metric' },
        h('span', { class: 'nb-home-metric-icon' }, icon('wallet')),
        h('span', { class: 'nb-home-metric-copy' },
          h('small', { text: 'Saldo total' }), h('strong', { text: balance }), h('em', { text: 'Todas as carteiras' }))
      ),
      h('article', { class: 'nb-home-metric' },
        h('span', { class: 'nb-home-metric-icon' }, icon('trending-up')),
        h('span', { class: 'nb-home-metric-copy' },
          h('small', { text: 'Entradas neste mês' }), h('strong', { text: income }), h('em', { text: 'Mês atual' }))
      ),
      h('article', { class: 'nb-home-metric' },
        h('span', { class: 'nb-home-metric-icon' }, icon('list-checks')),
        h('span', { class: 'nb-home-metric-copy' },
          h('small', { text: 'Tarefas em aberto' }), h('strong', { text: pendingTasks }), h('em', { text: 'Na sua rotina' }))
      )
    );

    const R = window.Rooms;
    const recent = h('section', { class: 'studio-sec home-rooms' },
      h('div', { class: 'sec-head' },
        h('div', {}, h('span', { class: 'home-section-kicker', text: 'COLABORAÇÃO' }), h('h2', { text: 'Suas salas' })),
        h('a', { class: 'link', href: '#/salas', text: 'Ver todas' })
      ),
      h('div', { class: 'room-strip' },
        R.list.slice(0, 5).map((room) => {
          const cover = h('span', { class: 'room-cover' });
          cover.style.setProperty('--room', S.COLORS[room.color] || S.COLORS.orange);
          return h('a', { class: 'room-card rip-host', href: '#/sala/' + room.id },
            cover, window.People.roomIcon(room, 'lg'), h('b', { text: room.name }),
            h('span', { class: 'muted', text: String(room.members) + (room.members === 1 ? ' membro' : ' membros') + ' · ' + room.channels.length + ' canais' })
          );
        }),
        h('button', { type: 'button', class: 'room-card new rip-host', onclick: () => R.create(ctx.go) },
          icon('plus'), h('b', { text: 'Criar sala' }), h('span', { class: 'muted', text: 'Reunir pessoas e conversas' })
        )
      )
    );

    const invites = R.invites.length
      ? h('a', { class: 'setup-banner nb-home-banner', href: '#/config/convites' },
          icon('mail'),
          h('span', {}, h('b', { text: R.invites.length === 1 ? 'Você tem 1 convite' : 'Você tem ' + R.invites.length + ' convites' }), h('br'), 'Abra para revisar e entrar na sala.'),
          icon('chevron'))
      : null;
    const setup = !S.data.setup.done
      ? h('a', { class: 'setup-banner nb-home-banner', href: '#/boas-vindas' },
          icon('settings'),
          h('span', {}, h('b', { text: 'Personalize seu espaço' }), h('br'), 'Configure a Nairbo para a sua rotina.'),
          icon('chevron'))
      : null;

    const flag = (key) => {
      try { return localStorage.getItem('nb.start.' + key) === '1'; } catch { return false; }
    };
    const mark = (key) => {
      try { localStorage.setItem('nb.start.' + key, '1'); } catch { /* armazenamento opcional */ }
    };
    const steps = [
      ['ia', 'Converse com o Scup', 'Peça uma análise ou tire uma dúvida.', flag('ia')],
      ['importar', 'Traga seus dados', 'Importe um extrato para começar.', flag('importar')],
      ['salas', 'Monte seu espaço de equipe', 'Crie uma sala e convide pessoas.', R.list.length > 0 || flag('salas')]
    ];
    const remaining = steps.filter((step) => !step[3]).length;
    const startCard = remaining && !flag('hide')
      ? h('section', { class: 'start-card nb-home-start', 'aria-label': 'Primeiros passos' },
          h('div', { class: 'start-head' },
            h('div', {}, h('span', { class: 'home-section-kicker', text: 'PRIMEIROS PASSOS' }), h('h2', { text: 'Comece por aqui' }), h('p', { class: 'muted', text: String(steps.length - remaining) + ' de ' + steps.length + ' concluídos' })),
            h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: (event) => { mark('hide'); event.currentTarget.closest('.start-card').remove(); } }, 'Dispensar')
          ),
          h('ol', { class: 'start-steps' },
            steps.map(([route, title, description, done]) => h('li', { class: done ? 'done' : '' },
              h('a', { href: '#/' + route, onclick: () => mark(route) },
                h('span', { class: 'start-dot' }, done ? icon('check') : null),
                h('span', { class: 'start-txt' }, h('b', { text: title }), h('span', { text: description })),
                icon('chevron')
              )
            ))
          )
        )
      : null;

    const financeHeading = h('div', { class: 'sec-head nb-home-finance-heading' },
      h('div', {}, h('span', { class: 'home-section-kicker', text: 'SEU DINHEIRO' }), h('h2', { text: 'Resumo financeiro' }))
    );

    base.replaceChildren(...[hero, window.Welcome.news(), window.Welcome.tools(), invites, setup, window.Welcome.recent(), recent, startCard, financeHeading, metrics].filter(Boolean));
    base.dataset.title = 'Início';
    return base;
  };
  window.WS = { MODULES };
})();
