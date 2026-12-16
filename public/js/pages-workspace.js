/* Salas, módulos de equipe e negócio, planos, setup e início. */
(function () {
  const { h, icon, toast, api, confirmBox, busy } = UI; const F = NB; const S = window.Store; const L = window.Lib; const P = window.Pages; const AI = window.AI;
  const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined));
  const page = (title, sub, actions, ...body) => { const n = h('div', { class: 'page' }, L.pageHeader(title, sub, actions), ...body); n.dataset.title = title; return n; };
  const KINDS = { chat: ['Chat', 'message-circle'], anuncios: ['Anúncios', 'bell'], imagens: ['Imagens', 'image'], arquivos: ['Arquivos', 'archive'], tarefas: ['Tarefas', 'tasks'] };
  const COLORS = [['orange', 'Laranja'], ['ink', 'Grafite'], ['green', 'Verde'], ['blue', 'Azul'], ['purple', 'Roxo'], ['red', 'Vermelho'], ['teal', 'Turquesa'], ['gold', 'Dourado']];
  const TEMPLATES = {
    geral: ['Geral', [['anuncios', 'anuncios'], ['conversa', 'chat'], ['imagens', 'imagens'], ['arquivos', 'arquivos']]],
    projeto: ['Projeto', [['avisos', 'anuncios'], ['discussão', 'chat'], ['entregas', 'tarefas'], ['referências', 'imagens'], ['documentos', 'arquivos']]],
    financeiro: ['Financeiro', [['comunicados', 'anuncios'], ['conversa', 'chat'], ['pendências', 'tarefas'], ['comprovantes', 'arquivos']]],
    marketing: ['Marketing', [['campanhas', 'anuncios'], ['ideias', 'chat'], ['criativos', 'imagens'], ['calendário', 'tarefas']]],
    suporte: ['Suporte', [['incidentes', 'anuncios'], ['atendimento', 'chat'], ['fila', 'tarefas']]],
  };
  const changed = () => document.dispatchEvent(new CustomEvent('nb:data'));
  const dropPost = (p) => { S.remove('posts', p.id); if (p.file) api('DELETE', '/api/files/' + p.file).catch(() => {}); };
  const channelsOf = (roomId) => S.data.channels.filter((c) => c.room === roomId);

  function makeRoom(name, desc, template, color = 'orange') {
    const room = S.upsert('rooms', { name, desc, color });
    for (const [n, kind] of (TEMPLATES[template] || [null, []])[1]) S.upsert('channels', { room: room.id, name: n, kind });
    return room;
  }
  async function newRoom(go) {
    const v = await L.formModal({ title: 'Nova sala', submit: 'Criar sala', fields: [{ name: 'name', label: 'Nome', required: true, max: 40, placeholder: `Sala ${S.data.rooms.length + 1}` }, { name: 'desc', label: 'Descrição', max: 200 }, { name: 'tpl', label: 'Modelo de canais', type: 'select', value: 'geral', options: [...Object.entries(TEMPLATES).map(([k, t]) => [k, `${t[0]} (${t[1].map((c) => c[0]).join(', ')})`]), ['vazia', 'Sala vazia']] }, { name: 'color', label: 'Cor', type: 'select', value: 'orange', options: COLORS }] });
    if (!v) return; const r = makeRoom(v.name, v.desc, v.tpl, v.color); changed(); go('sala/' + r.id);
  }
  async function channelForm(room, ch) {
    const v = await L.formModal({ title: ch ? 'Configurar canal' : 'Novo canal', remove: ch ? { label: 'Excluir canal' } : null, fields: [{ name: 'name', label: 'Nome', required: true, max: 40, value: ch && ch.name }, { name: 'kind', label: 'Tipo', type: 'select', value: ch ? ch.kind : 'chat', options: Object.entries(KINDS).map(([k, x]) => [k, x[0]]) }, { name: 'topic', label: 'Assunto', max: 200, value: ch && ch.topic }, { name: 'locked', label: 'Trancar canal (ninguém publica até destrancar)', type: 'checkbox', value: ch && ch.locked }] });
    if (!v) return null;
    if (v.__remove) { if (!(await confirmBox('Excluir canal', `Excluir "${ch.name}" e todo o conteúdo dele?`, 'Excluir', true))) return null; S.data.posts.filter((p) => p.channel === ch.id).forEach(dropPost); S.remove('channels', ch.id); changed(); return { removed: true }; }
    const saved = S.upsert('channels', { ...(ch || {}), room: room.id, ...v }); changed(); return saved;
  }

  P.salas = (ctx) => page('Salas', 'Espaços por equipe ou assunto, cada um com seus canais.', [L.btn('Nova sala', { kind: 'primary', ico: 'plus', onclick: () => newRoom(ctx.go) })],
    S.data.rooms.length ? h('div', { class: 'card-grid wide' }, S.data.rooms.map((r) => { const bar = h('i', { class: 'room-color' }); bar.style.background = S.COLORS[r.color] || S.COLORS.orange; return h('a', { class: 'tool-card rip-host', href: '#/sala/' + r.id }, bar, h('b', { class: 'wallet-name', text: r.name }), h('span', { class: 'muted', text: r.desc || 'Sem descrição' }), h('div', { class: 'tags' }, channelsOf(r.id).slice(0, 6).map((c) => h('span', { class: 'tag', text: c.name })))); }))
      : L.card(null, L.emptyState('users', 'Nenhuma sala ainda', 'Crie a primeira sala ou peça para a IA: "crie a Sala 1 com chat, anúncios e imagens".', L.btn('Criar sala', { kind: 'primary', onclick: () => newRoom(ctx.go) }))),
    h('p', { class: 'hint', text: 'As salas são da sua conta. Conversa entre contas diferentes e convites ainda não estão disponíveis.' }));

  P.sala = (ctx) => {
    const [roomId, chId] = ctx.param.split('/'); const room = S.data.rooms.find((r) => r.id === roomId);
    if (!room) return P.salas(ctx);
    const chans = channelsOf(room.id); const ch = chans.find((c) => c.id === chId) || chans[0];
    const settings = async () => {
      const v = await L.formModal({ title: 'Configurar sala', remove: { label: 'Excluir sala' }, fields: [{ name: 'name', label: 'Nome', required: true, max: 40, value: room.name }, { name: 'desc', label: 'Descrição', max: 200, value: room.desc }, { name: 'color', label: 'Cor', type: 'select', value: room.color, options: COLORS }] });
      if (!v) return;
      if (v.__remove) { if (!(await confirmBox('Excluir sala', `Excluir "${room.name}" com todos os canais e conteúdos?`, 'Excluir', true))) return; for (const c of chans) { S.data.posts.filter((p) => p.channel === c.id).forEach(dropPost); S.remove('channels', c.id); } S.remove('rooms', room.id); changed(); return ctx.go('salas'); }
      S.upsert('rooms', { ...room, ...v }); changed(); ctx.rerender();
    };
    const addChannel = async () => { const c = await channelForm(room); if (c) ctx.go(`sala/${room.id}/${c.id}`); };
    const tabs = h('nav', { class: 'workspace-tabs', 'aria-label': 'Canais' }, chans.map((c) => h('a', { class: 'workspace-tab' + (ch && c.id === ch.id ? ' active' : ''), href: `#/sala/${room.id}/${c.id}` }, icon(KINDS[c.kind][1]), c.name)), h('button', { type: 'button', class: 'workspace-tab', onclick: addChannel }, icon('plus'), 'Canal'));
    const body = ch ? channelView(ctx, room, ch) : L.card(null, L.emptyState('plus', 'Sala sem canais', 'Adicione um canal para começar.', L.btn('Novo canal', { kind: 'primary', onclick: addChannel })));
    return page(room.name, room.desc || 'Sala', [L.btn('Configurar sala', { ico: 'settings', onclick: settings })], tabs, body);
  };

  function channelView(ctx, room, ch) {
    const posts = S.data.posts.filter((p) => p.channel === ch.id).sort((a, b) => a.ts - b.ts);
    const publish = (o) => { S.upsert('posts', { channel: ch.id, text: '', ts: Date.now(), by: S.user.name.slice(0, 40), ...o }); ctx.rerender(); };
    const del = async (p) => { if (await confirmBox('Excluir', 'Excluir este item?', 'Excluir', true)) { dropPost(p); ctx.rerender(); } };
    const tool = (ico, label, onclick, on) => h('button', { type: 'button', class: 'mini' + (on ? ' on' : ''), 'aria-label': label, title: label, onclick }, icon(ico));
    const picker = (accept) => { const i = h('input', { type: 'file', accept, multiple: true, hidden: true }); i.addEventListener('change', async () => { const list = [...i.files].slice(0, 10); toast('Importando…'); for (const f of list) { try { const up = await AI.upload(f); S.upsert('posts', { channel: ch.id, text: '', ts: Date.now(), file: up.id, fileName: up.name.slice(0, 120), by: S.user.name.slice(0, 40) }); } catch (e) { toast(e.message, { error: true }); } } ctx.rerender(); }); return i; };
    const gear = L.btn('Configurar canal', { small: true, ico: 'settings', onclick: async () => { const r = await channelForm(room, ch); if (!r) return; if (r.removed) ctx.go('sala/' + room.id); else ctx.rerender(); } });
    const locked = ch.locked ? h('p', { class: 'callout', text: 'Canal trancado. Destranque em Configurar canal para publicar.' }) : null;
    const card = (...body) => L.card(`${KINDS[ch.kind][0]}: ${ch.name}`, h('div', { class: 'channel' }, ch.topic ? h('p', { class: 'muted', text: ch.topic }) : null, ...body), { actions: [gear] });
    const isImg = (p) => p.file && /\.(png|jpe?g|webp|gif)$/i.test(p.fileName || '');

    if (ch.kind === 'imagens' || ch.kind === 'arquivos') {
      const img = ch.kind === 'imagens'; const pk = picker(img ? 'image/png,image/jpeg,image/webp,image/gif' : AI.ACCEPT);
      const list = posts.filter((p) => p.file).reverse();
      return card(locked || h('button', { type: 'button', class: 'dropzone', onclick: () => pk.click() }, icon('upload'), h('b', { text: img ? 'Importar imagens' : 'Importar arquivos' }), h('span', { class: 'muted', text: 'Até 6 MB cada' })), pk,
        !list.length ? h('p', { class: 'muted center-text', text: 'Nada aqui ainda.' }) : img
          ? h('div', { class: 'gallery' }, list.map((p) => h('figure', {}, h('button', { type: 'button', onclick: () => AI.viewImage(p.file, p.fileName) }, h('img', { src: '/api/files/' + p.file, alt: p.fileName, loading: 'lazy' })), h('figcaption', {}, h('span', { text: p.fileName }), tool('trash', 'Excluir', () => del(p))))))
          : h('ul', { class: 'rows' }, list.map((p) => h('li', { class: 'row-line' }, h('div', { class: 'row-main' }, h('b', { text: p.fileName }), h('span', { class: 'muted', text: new Date(p.ts).toLocaleString('pt-BR') })), h('div', { class: 'row-end' }, h('a', { class: 'mini', href: `/api/files/${p.file}?baixar`, download: p.fileName, 'aria-label': 'Baixar' }, icon('download')), tool('trash', 'Excluir', () => del(p)))))));
    }
    if (ch.kind === 'tarefas') {
      const input = h('input', { class: 'input', maxlength: 200, placeholder: 'Nova tarefa' });
      const form = h('form', { class: 'inline-form' }, input, h('button', { class: 'btn btn-primary', type: 'submit', text: 'Adicionar' })); form.addEventListener('submit', (e) => { e.preventDefault(); if (input.value.trim()) publish({ text: input.value.trim(), done: false }); });
      return card(locked || form, posts.length ? h('ul', { class: 'rows' }, posts.map((p) => { const c = h('input', { type: 'checkbox' }); c.checked = Boolean(p.done); c.addEventListener('change', () => { S.upsert('posts', { ...p, done: c.checked }); ctx.rerender(); }); return h('li', { class: 'row-line task' + (p.done ? ' done' : '') }, h('label', { class: 'check' }, c, h('span', { text: p.text })), tool('trash', 'Excluir', () => del(p))); })) : h('p', { class: 'muted center-text', text: 'Nenhuma tarefa.' }));
    }
    const ann = ch.kind === 'anuncios';
    const ordered = ann ? [...posts].reverse().sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))) : posts;
    const input = h('textarea', { class: 'textarea compact', maxlength: 4000, placeholder: ann ? 'Escreva um anúncio' : 'Escreva uma mensagem', 'aria-label': 'Mensagem' });
    const pk = picker('image/png,image/jpeg,image/webp,image/gif');
    const form = h('div', { class: 'post-form' }, input, h('div', { class: 'row-line' }, L.btn('Imagem', { small: true, ico: 'image', onclick: () => pk.click() }), L.btn(ann ? 'Publicar' : 'Enviar', { small: true, kind: 'primary', onclick: () => { if (input.value.trim()) publish({ text: input.value.trim() }); } })), pk);
    const list = h('div', { class: 'posts' }, ordered.length ? ordered.map((p) => h('article', { class: 'post' + (p.pinned ? ' pinned' : '') }, h('header', {}, h('b', { text: p.by || 'Você' }), h('time', { class: 'muted', text: new Date(p.ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) }), tool('flag', p.pinned ? 'Desafixar' : 'Fixar', () => { S.upsert('posts', { ...p, pinned: !p.pinned }); ctx.rerender(); }, p.pinned), tool('copy', 'Copiar', () => L.copy(p.text)), tool('trash', 'Excluir', () => del(p))),
      p.text ? AI.markdown(p.text) : null, isImg(p) ? h('button', { type: 'button', class: 'thumb big', onclick: () => AI.viewImage(p.file, p.fileName) }, h('img', { src: '/api/files/' + p.file, alt: p.fileName })) : null)) : h('p', { class: 'muted center-text', text: ann ? 'Nenhum anúncio.' : 'Nenhuma mensagem.' }));
    return card(ann ? (locked || form) : list, ann ? list : (locked || form));
  }

  // ---------- Módulos de equipe e negócio ----------
  const MODULES = {
    membros: { type: 'membro', title: 'Equipe', icon: 'users', sub: 'Pessoas, cargos e situação.', one: 'membro', status: ['Ativo', 'Em férias', 'Inativo'], info: 'Cargo e contato', note: 'É um cadastro. O envio de convites ainda não está disponível.' },
    departamentos: { type: 'departamento', title: 'Departamentos', icon: 'network', sub: 'Áreas da organização e seus responsáveis.', one: 'departamento', info: 'Responsável e atribuições', money: 'Orçamento' },
    projetos: { type: 'projeto', title: 'Projetos', icon: 'briefcase', sub: 'Do planejamento à entrega.', one: 'projeto', status: ['Planejado', 'Em andamento', 'Pausado', 'Concluído'], info: 'Escopo', money: 'Orçamento', date: 'Prazo' },
    aprovacoes: { type: 'aprovacao', title: 'Aprovações', icon: 'clipboard', sub: 'Pedidos que precisam de decisão.', one: 'pedido', status: ['Pendente', 'Aprovado', 'Recusado'], info: 'Justificativa', money: 'Valor', date: 'Data', decide: true },
    crm: { type: 'cliente', title: 'CRM e clientes', icon: 'contact', sub: 'Funil de oportunidades.', one: 'cliente', status: ['Lead', 'Contato', 'Proposta', 'Ganho', 'Perdido'], info: 'Contato e observações', money: 'Valor da oportunidade', date: 'Próximo contato' },
    fornecedores: { type: 'fornecedor', title: 'Fornecedores', icon: 'truck', sub: 'Quem fornece o quê.', one: 'fornecedor', status: ['Ativo', 'Em análise', 'Inativo'], info: 'Contato, produtos e condições' },
    estoque: { type: 'produto', title: 'Estoque e produtos', icon: 'package', sub: 'Quantidades e preços.', one: 'produto', info: 'Código e descrição', money: 'Preço unitário', qty: 'Quantidade' },
    automacoes: { type: 'automacao', title: 'Automações', icon: 'workflow', sub: 'Desenho dos fluxos: quando acontecer X, fazer Y.', one: 'automação', status: ['Rascunho', 'Revisada'], info: 'Gatilho, condições e ação', note: 'Os fluxos ficam documentados aqui. A execução automática ainda não está ligada.' },
    webhooks: { type: 'webhook', title: 'Webhooks', icon: 'plug', sub: 'Endereços e eventos planejados.', one: 'webhook', status: ['Rascunho'], info: 'URL e eventos', note: 'Cadastro apenas. A Nairbo ainda não envia chamadas para essas URLs.' },
    filiais: { type: 'filial', title: 'Empresas e filiais', icon: 'building', sub: 'Unidades da organização.', one: 'unidade', status: ['Ativa', 'Inativa'], info: 'Endereço, identificador e responsável' },
    permissoes: { type: 'permissao', title: 'Funções e permissões', icon: 'shield', sub: 'Matriz de quem pode fazer o quê.', one: 'função', info: 'O que essa função pode ver e alterar', note: 'Documento da matriz. O bloqueio por função depende do acesso com várias pessoas, ainda indisponível.' },
    politicas: { type: 'politica', title: 'Políticas', icon: 'book', sub: 'Regras internas e governança.', one: 'política', status: ['Rascunho', 'Vigente', 'Arquivada'], info: 'Texto da política', date: 'Vigência' },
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
    const m = MODULES[ctx.param]; if (!m) return SPECIAL[ctx.param] ? SPECIAL[ctx.param](ctx) : P.salas(ctx);
    const all = S.data.records.filter((r) => r.type === m.type).reverse();
    const add = async () => { if (await recordForm(m)) ctx.rerender(); };
    const search = h('input', { class: 'input', type: 'search', placeholder: 'Buscar', 'aria-label': 'Buscar' }); const list = h('div');
    let filter = '';
    const draw = () => {
      const q = search.value.trim().toLowerCase(); const shown = all.filter((r) => (!filter || r.status === filter) && (!q || `${r.title} ${r.info || ''}`.toLowerCase().includes(q)));
      list.replaceChildren(shown.length ? h('ul', { class: 'rows' }, shown.map((r) => h('li', { class: 'row-line' }, h('button', { type: 'button', class: 'row-click', onclick: async () => { if (await recordForm(m, r)) ctx.rerender(); } }, h('b', { text: r.title }), h('span', { class: 'muted clip', text: [r.date && F.fmtDate(r.date), r.cents !== undefined && S.money(r.cents), r.qty !== undefined && `${r.qty} un.`, r.info].filter(Boolean).join(' · ') })),
        h('div', { class: 'row-end' }, r.status ? h('span', { class: 'tag' + (/Ganho|Aprovado|Concluído|Vigente/.test(r.status) ? ' pos' : /Recusado|Perdido/.test(r.status) ? ' neg' : /Pendente/.test(r.status) ? ' warn' : ''), text: r.status }) : null, m.qty && r.qty <= 5 ? h('span', { class: 'tag warn', text: 'Estoque baixo' }) : null,
          m.decide && r.status === 'Pendente' ? [['Aprovado', 'check'], ['Recusado', 'x']].map(([st, ic]) => h('button', { type: 'button', class: 'mini', 'aria-label': st === 'Aprovado' ? 'Aprovar' : 'Recusar', onclick: () => { S.upsert('records', { ...r, status: st }); ctx.rerender(); } }, icon(ic))) : null)))) : L.emptyState(m.icon, all.length ? 'Nada encontrado' : 'Comece o cadastro', all.length ? 'Mude a busca ou o filtro.' : `Adicione o primeiro item ou peça para a IA.`, all.length ? null : L.btn('Adicionar ' + m.one, { kind: 'primary', onclick: add })));
    };
    search.addEventListener('input', draw); draw();
    const total = all.reduce((s, r) => s + (r.cents || 0) * (m.qty ? r.qty || 0 : 1), 0);
    const stats = h('div', { class: 'metric-grid' }, h('div', { class: 'metric-card' }, h('small', { text: 'Total' }), h('strong', { text: String(all.length) })), m.money ? h('div', { class: 'metric-card' }, h('small', { text: m.qty ? 'Valor em estoque' : 'Soma dos valores' }), h('strong', { text: S.money(total) })) : null, (m.status || []).slice(0, 3).map((st) => h('div', { class: 'metric-card' }, h('small', { text: st }), h('strong', { text: String(all.filter((r) => r.status === st).length) }))));
    const sel = m.status ? h('select', { class: 'select', 'aria-label': 'Situação' }, h('option', { value: '', text: 'Todas as situações' }), m.status.map((x) => h('option', { value: x, text: x }))) : null;
    if (sel) sel.addEventListener('change', () => { filter = sel.value; draw(); });
    const exportCsv = () => L.download(`nairbo-${ctx.param}.csv`, '﻿' + [['Nome', 'Situação', 'Valor', 'Quantidade', 'Data', 'Detalhes'], ...all.map((r) => [r.title, r.status, r.cents !== undefined ? (r.cents / 100).toFixed(2).replace('.', ',') : '', r.qty, r.date, r.info])].map((l) => l.map(F.csvCell).join(';')).join('\n'), 'text/csv');
    return page(m.title, m.sub, [L.btn('CSV', { ico: 'download', onclick: exportCsv }), L.btn('Adicionar', { kind: 'primary', ico: 'plus', onclick: add })], m.note ? h('p', { class: 'callout', text: m.note }) : null, stats, h('div', { class: 'filters' }, search, sel), L.card(null, list));
  };

  const SPECIAL = {
    calendario: (ctx) => {
      const key = P._month || F.today().slice(0, 7); const [y, mo] = key.split('-').map(Number);
      const items = [...S.data.records.filter((r) => r.type === 'evento').map((r) => ({ d: r.date, t: r.title, k: 'Evento', rec: r })), ...S.data.tasks.filter((t) => t.due && !t.done).map((t) => ({ d: t.due, t: t.text, k: 'Tarefa' })), ...S.data.bills.filter((b) => !b.paid).map((b) => ({ d: b.due, t: b.name, k: 'Conta' }))].filter((i) => i.d && i.d.startsWith(key)).sort((a, b) => a.d.localeCompare(b.d));
      const ev = { type: 'evento', one: 'evento', date: 'Data', info: 'Detalhes' };
      const days = new Date(y, mo, 0).getDate(), first = new Date(y, mo - 1, 1).getDay();
      const grid = h('div', { class: 'cal' }, ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d) => h('small', { text: d })), Array.from({ length: first }, () => h('span')), Array.from({ length: days }, (_, i) => { const d = `${key}-${String(i + 1).padStart(2, '0')}`; const n = items.filter((x) => x.d === d).length; return h('span', { class: 'cal-day' + (d === F.today() ? ' today' : '') + (n ? ' has' : ''), title: n ? `${n} item(ns)` : '' }, String(i + 1)); }));
      return page('Calendário', 'Eventos, tarefas com prazo e contas em um só lugar.', [L.monthPicker(key, (k) => { P._month = k; ctx.rerender(); }), L.btn('Novo evento', { kind: 'primary', ico: 'plus', onclick: async () => { if (await recordForm(ev)) ctx.rerender(); } })], L.card(null, grid), L.card('Neste mês', items.length ? h('ul', { class: 'rows' }, items.map((i) => h('li', { class: 'row-line' }, h('button', { type: 'button', class: 'row-click', onclick: async () => { if (i.rec && (await recordForm(ev, i.rec))) ctx.rerender(); } }, h('b', { text: i.t }), h('span', { class: 'muted', text: F.fmtDate(i.d) })), h('span', { class: 'tag', text: i.k })))) : h('p', { class: 'muted', text: 'Nada marcado.' })));
    },
    auditoria: () => { const list = [...S.data.audit].sort((a, b) => b.ts - a.ts); return page('Auditoria', 'Histórico do que foi criado e excluído (últimos 500).', [L.btn('Exportar CSV', { ico: 'download', onclick: () => L.download('nairbo-auditoria.csv', '﻿' + list.map((a) => [new Date(a.ts).toLocaleString('pt-BR'), a.text].map(F.csvCell).join(';')).join('\n'), 'text/csv') })], L.card(null, list.length ? h('ul', { class: 'rows' }, list.slice(0, 200).map((a) => h('li', { class: 'row-line' }, h('span', { text: a.text }), h('time', { class: 'muted', text: new Date(a.ts).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) })))) : h('p', { class: 'muted', text: 'Nenhuma atividade ainda.' }))); },
    analises: () => {
      const d = S.data, mk = F.today().slice(0, 7), t = S.monthTotals(mk); const months = S.lastMonths(6);
      const won = d.records.filter((r) => r.type === 'cliente' && r.status === 'Ganho').reduce((s, r) => s + (r.cents || 0), 0);
      const metric = (a, b) => h('div', { class: 'metric-card' }, h('small', { text: a }), h('strong', { text: b }));
      return page('Análises', 'Números calculados a partir dos seus dados.', [], h('div', { class: 'metric-grid' }, metric('Saldo total', S.money(S.totalBalance())), metric('Resultado do mês', S.money(t.net)), metric('Vendas ganhas', S.money(won)), metric('Tarefas abertas', String(d.tasks.filter((x) => !x.done).length)), metric('Projetos', String(d.records.filter((r) => r.type === 'projeto').length)), metric('Aprovações pendentes', String(d.records.filter((r) => r.type === 'aprovacao' && r.status === 'Pendente').length)), metric('Salas', String(d.rooms.length)), metric('Mensagens', String(d.posts.length))),
        L.card('Receitas e despesas (6 meses)', L.barChart(months.map((k) => { const x = S.monthTotals(k); return { label: F.monthShort(k), values: [x.inc, x.out] }; }), { fmt: S.money })));
    },
    integracoes: async () => {
      let ai = { ready: false, keys: 0 }; try { ai = await api('GET', '/api/ai/chats'); } catch { /* mostra como inativo */ }
      const row = (ic, name, desc, on) => h('li', { class: 'row-line' }, h('span', { class: 'tx-ico' }, icon(ic)), h('div', { class: 'row-main grow' }, h('b', { text: name }), h('span', { class: 'muted', text: desc })), h('span', { class: 'tag ' + (on ? 'pos' : ''), text: on ? 'Ativo' : 'Inativo' }));
      return page('Integrações', 'Serviços ligados a este site.', [], L.card(null, h('ul', { class: 'rows' }, row('message-circle', 'Gemini', ai.ready ? `${ai.keys} chave(s) configurada(s) no servidor` : 'Defina GEMINI_API_KEY no servidor', ai.ready), row('user', 'Login com Google', 'GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET', S.google), row('mail', 'E-mail (Resend)', 'RESEND_API_KEY e MAIL_FROM', S.mail))));
    },
    seguranca: () => page('Segurança', 'Controle de acesso da sua conta.', [], L.card('Sessões', h('div', {}, h('p', { class: 'muted', text: 'Encerra o acesso em todos os outros aparelhos.' }), L.btn('Sair dos outros aparelhos', { ico: 'logout', onclick: async (e) => busy(e.currentTarget, async () => { try { await api('POST', '/api/sessions/revoke', {}); toast('Outros aparelhos desconectados.'); } catch (err) { toast(err.message, { error: true }); } }) }))), L.card('Senha', h('a', { class: 'btn btn-ghost', href: '#/config', text: 'Alterar em Configurações' })), L.card('SSO e duas etapas', h('p', { class: 'callout', text: 'Login único (SAML), provisionamento (SCIM) e verificação em duas etapas ainda não estão disponíveis.' }))),
    backup: () => page('Backup', 'Cópia dos seus dados para guardar onde quiser.', [], L.card(null, h('div', {}, h('p', { class: 'muted', text: 'Inclui finanças, rotina, salas e registros. Imagens e conversas com a IA não entram. Para restaurar, use Configurações > Seus dados.' }), L.btn('Baixar backup', { kind: 'primary', ico: 'download', onclick: () => L.download(`nairbo-backup-${F.today()}.json`, JSON.stringify({ app: 'nairbo', exportedAt: new Date().toISOString(), data: S.data }, null, 2), 'application/json') })))),
  };

  // ---------- Planos ----------
  const PLANS = [
    ['personal', 'Personal', 'R$ 19,90', '/mês', 'Para organizar a própria vida.', ['Nairbo IA com Gemini', 'Importar imagens e PDFs na conversa', 'Arquivos criados pela IA', 'Carteiras, lançamentos e transferências', 'Orçamentos, metas e contas recorrentes', 'Relatórios e exportação CSV', 'Tarefas, notas, hábitos e compras', 'Modo foco com pomodoro', '16 calculadoras e ferramentas', 'Salas com 5 tipos de canal', 'Tema claro e escuro, ocultar valores', 'Backup dos dados'], ['Resumo diário pela IA', 'Leitura automática de comprovantes', 'Importar extrato do banco']],
    ['business', 'Business', 'R$ 59,90', '/mês', 'Para operar um negócio.', ['Tudo do Personal', 'IA que cria salas, canais, tarefas e registros', 'Cadastro de equipe e departamentos', 'Projetos com prazo e orçamento', 'Calendário unificado', 'Fluxo de aprovações', 'CRM com funil de vendas', 'Fornecedores e estoque com alerta', 'Análises e gráficos', 'Exportação CSV por módulo'], ['Convites e conversa entre contas', 'Automações que executam sozinhas', 'Entrega de webhooks', 'API pública com chaves', 'Integração com agenda e e-mail']],
    ['enterprise', 'Enterprise', 'Sob consulta', '', 'Para governança em escala.', ['Tudo do Business', 'Empresas e filiais', 'Matriz de funções e permissões', 'Biblioteca de políticas', 'Auditoria exportável', 'Setup organizacional detalhado', 'Instruções próprias para a IA', 'Controle do que a IA pode ver e fazer'], ['SSO (SAML) e SCIM', 'Verificação em duas etapas', 'Permissões aplicadas por usuário', 'Retenção e residência de dados', 'Suporte com SLA']],
  ];
  P.planos = (ctx) => {
    const cur = S.data.prefs.plan || 'personal';
    return page('Planos', 'Escolher um plano muda os módulos do menu. Não há cobrança nesta versão.', [L.btn('Entrar como Membro', { ico: 'users', onclick: () => ctx.go('convites') })], h('div', { class: 'plan-grid' }, PLANS.map(([id, name, price, per, desc, now, soon]) => h('section', { class: 'panel plan-card' + (id === cur ? ' selected' : '') }, h('div', { class: 'plan-top' }, h('h2', { text: name }), id === cur ? h('span', { class: 'tag pos', text: 'Atual' }) : null), h('p', { class: 'muted', text: desc }), h('p', { class: 'plan-price' }, price, h('small', { text: per })),
      L.btn(id === cur ? 'Plano selecionado' : 'Usar ' + name, { kind: id === cur ? 'ghost' : 'primary', onclick: () => { S.setPref('plan', id); changed(); ctx.rerender(); } }),
      h('ul', { class: 'plan-list' }, now.map((t) => h('li', {}, icon('check'), t))), h('p', { class: 'plan-group-title', text: 'Em breve' }), h('ul', { class: 'plan-list soon' }, soon.map((t) => h('li', {}, icon('timer'), t)))))));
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
      ['Organização', () => [text('org', 'Nome da organização', 80, 'Ex.: Nairbo'), sel('segment', 'Segmento', ['', 'Tecnologia', 'Comércio', 'Serviços', 'Indústria', 'Saúde', 'Educação', 'Alimentação', 'Uso pessoal', 'Outro']), sel('size', 'Tamanho', ['', 'Só eu', '2 a 10', '11 a 50', '51 a 200', 'Mais de 200']), text('taxid', 'CNPJ ou identificador fiscal (opcional)', 30, '')]],
      ['Você e os objetivos', () => [text('role', 'Seu cargo', 60, 'Ex.: Fundador'), text('departments', 'Departamentos', 300, 'Ex.: Produto, Vendas, Financeiro'), area('goals', 'O que você quer resolver com a Nairbo?', 600, 'Ex.: controlar o caixa, organizar a equipe, acompanhar vendas')]],
      ['Região e contato', () => [sel('country', 'País', [['BR', 'Brasil'], ['PT', 'Portugal'], ['US', 'Estados Unidos'], ['ES', 'Espanha']]), sel('currency', 'Moeda de referência', [['BRL', 'Real'], ['EUR', 'Euro'], ['USD', 'Dólar']]), sel('timezone', 'Fuso horário', ['America/Sao_Paulo', 'America/Fortaleza', 'America/Manaus', 'America/New_York', 'Europe/Lisbon', 'Europe/Madrid']), text('phone', 'Telefone (opcional)', 30, '+55'), text('domains', 'Domínios da empresa (opcional)', 200, 'empresa.com')]],
      ['Inteligência artificial', () => [sel('tone', 'Tom das respostas', ['Profissional e direto', 'Amigável e didático', 'Técnico e detalhado', 'Curto e objetivo']), area('instructions', 'Instruções para a IA', 2000, 'Ex.: sempre mostre os números em tabela; nosso ano fiscal começa em março'), h('div', { class: 'settings-checks' }, check(draft.ai, 'aiFinance', 'A IA pode ver as finanças'), check(draft.ai, 'aiNotes', 'A IA pode ler as notas pessoais'), check(draft.ai, 'aiWrite', 'A IA pode criar itens')), h('p', { class: 'hint', text: 'Senha, sessão, chaves e e-mail de login nunca são enviados à IA. O que você liberar é enviado ao Google (Gemini) para gerar as respostas.' })]],
      ['Estrutura inicial', () => [h('p', { class: 'muted', text: 'Marque as salas que deseja criar agora.' }), h('div', { class: 'settings-checks' }, Object.entries(TEMPLATES).map(([k, t]) => { const c = h('input', { type: 'checkbox' }); c.checked = draft.rooms.includes(k); c.disabled = S.data.rooms.some((r) => r.name === t[0]); c.addEventListener('change', () => { draft.rooms = c.checked ? [...draft.rooms, k] : draft.rooms.filter((x) => x !== k); }); return h('label', { class: 'check' }, c, h('span', {}, h('b', { text: t[0] + (c.disabled ? ' (já existe)' : '') }), h('br'), t[1].map((x) => x[0]).join(', '))); }))]],
    ];
    const last = stepNo === STEPS.length - 1;
    const finish = () => {
      S.data.setup = clean({ ...d, done: true, u: Date.now() }); Object.assign(S.data.prefs, draft.ai); S.log('Setup atualizado'); S.touch();
      for (const k of draft.rooms) makeRoom(TEMPLATES[k][0], '', k);
      draft = null; stepNo = 0; changed(); toast('Setup salvo.'); ctx.go('home');
    };
    const bar = h('ol', { class: 'wizard' }, STEPS.map(([t], i) => h('li', { class: i === stepNo ? 'on' : i < stepNo ? 'done' : '' }, h('button', { type: 'button', onclick: () => { stepNo = i; ctx.rerender(); } }, h('i', { text: String(i + 1) }), h('span', { text: t })))));
    const n = page('Setup da organização', 'Cinco passos. A IA usa essas informações para responder no seu contexto.', [], bar, L.card(STEPS[stepNo][0], h('div', { class: 'setup-body' }, STEPS[stepNo][1](), h('div', { class: 'row-line' }, stepNo ? L.btn('Voltar', { onclick: () => { stepNo--; ctx.rerender(); } }) : h('span'), L.btn(last ? 'Concluir setup' : 'Continuar', { kind: 'primary', onclick: () => { if (last) finish(); else { stepNo++; ctx.rerender(); } } })))));
    n.classList.add('narrow-page'); return n;
  };

  // ---------- Início: caixa da IA acima do painel ----------
  const home = P.home;
  P.home = async (ctx) => {
    const base = await home(ctx);
    const box = AI.composer({ placeholder: 'Pergunte ou peça algo', onSend: (text, files) => { window.__aiDraft = { text, files }; ctx.go('ia'); } });
    const hero = h('section', { class: 'home-ai' }, h('h1', { text: 'O que vamos resolver hoje?' }), box.el);
    base.prepend(hero);
    if (!S.data.setup.done) hero.after(h('a', { class: 'setup-banner', href: '#/setup' }, icon('settings'), h('span', {}, h('b', { text: 'Termine o setup' }), h('br'), 'Deixe a IA e os módulos com a cara da sua organização.'), icon('chevron')));
    if (S.data.rooms.length) base.append(L.card('Suas salas', h('div', { class: 'tags' }, S.data.rooms.slice(0, 12).map((r) => h('a', { class: 'workspace-tab', href: '#/sala/' + r.id, text: r.name })))));
    base.dataset.title = 'Início';
    return base;
  };
  window.WS = { MODULES, KINDS, newRoom, channelsOf };
})();
