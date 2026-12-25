/* Vendas e divulgação: painel, catálogo, funil de clientes, propostas, textos com IA e vitrine pública. */
(function () {
  const { h, icon, toast, api, confirmBox, busy, modal, field } = UI; const F = NB; const S = window.Store; const L = window.Lib; const P = window.Pages;
  const { KITS, STAGES, ACCENTS, WRITERS, TONES, waLink, slugify, validSlug } = NB;
  const ACCENT_HEX = { orange: '#d4471a', ink: '#141413', green: '#1f7a4a', blue: '#2f5fd0', purple: '#6b4bb3', red: '#c2362f', teal: '#12827f', gold: '#a87a0a' };
  const ACCENT_NAME = { orange: 'Laranja', ink: 'Preto', green: 'Verde', blue: 'Azul', purple: 'Roxo', red: 'Vermelho', teal: 'Turquesa', gold: 'Dourado' };
  const page = (title, sub, actions, ...body) => { const n = h('div', { class: 'page sx' }, L.pageHeader(title, sub, actions), ...body); n.dataset.title = title; return n; };
  const kitOf = () => KITS[S.data.setup.kit] || null;
  const setup = (patch) => { S.data.setup = { ...S.data.setup, ...patch, u: Date.now() }; S.touch(); };
  const money = (c) => S.money(c || 0);
  const moneyIn = (c) => (c == null || c === '' ? '' : (c / 100).toFixed(2).replace('.', ','));
  const origin = () => location.origin;
  const flag = (k, v) => { try { if (v === undefined) return localStorage.getItem('nb.vd.' + k) === '1'; localStorage.setItem('nb.vd.' + k, v ? '1' : '0'); } catch { return false; } return v; };
  const toggleBtn = (label, on, onclick) => h('button', { type: 'button', class: 'sx-chip' + (on ? ' on' : ''), 'aria-pressed': String(on), onclick, text: label });
  const stageName = (kit, st) => kit.stages[st];
  const openStages = ['novo', 'contato', 'etapa', 'proposta'];
  const itemName = (id) => { const i = S.data.catalog.find((x) => x.id === id); return i ? i.name : ''; };
  const copy = async (text, ok = 'Copiado.') => { try { await navigator.clipboard.writeText(text); toast(ok); } catch { toast('Não consegui copiar. Selecione e copie manualmente.', { error: true }); } };
  const openWa = (phone, text) => { const u = waLink(phone, text); if (!u) return toast('Este contato não tem WhatsApp.', { error: true }); window.open(u, '_blank', 'noopener'); };

  // ---------- escolha do segmento ----------
  function chooseKit(ctx) {
    const all = Object.values(KITS);
    const search = h('input',{class:'input',type:'search',placeholder:'Buscar atividade: software, MC, imobiliária, beatmaker…','aria-label':'Buscar atividade'});
    const category = h('select',{class:'select','aria-label':'Filtrar por categoria'},h('option',{value:'',text:'Todas as categorias'}),[...new Set(all.map(k=>k.category||'Outros'))].sort().map(c=>h('option',{value:c,text:c})));
    const grid = h('div',{class:'sx-kits'});
    const draw = () => {
      const q=search.value.trim().toLocaleLowerCase('pt-BR'), cat=category.value;
      const matches=all.filter(k=>(!cat||(k.category||'Outros')===cat)&&(!q||[k.name,k.tagline,k.category,...(k.cats||[]),...(k.kinds||[])].join(' ').toLocaleLowerCase('pt-BR').includes(q)));
      grid.replaceChildren(...[matches.length?matches.map(k=>h('button',{type:'button',class:'sx-kit',onclick:async()=>{
        const v=await L.formModal({title:k.name,submit:'Começar',fields:[
          {name:'org',label:'Nome do negócio, projeto ou nome artístico',required:true,max:80,value:S.data.setup.org||''},
          {name:'wa',label:'WhatsApp para receber contatos',max:30,placeholder:'(83) 99999-9999',value:S.data.setup.wa||'',half:true},
          {name:'city',label:'Cidade ou região de atuação',max:60,value:S.data.setup.city||'',half:true},
        ]});
        if(!v)return;
        setup({kit:k.id,segment:k.name,org:v.org,wa:v.wa||'',city:v.city||'',slug:S.data.setup.slug||slugify(v.org)});
        toast('Seu espaço foi configurado para '+k.name+'.');ctx.go('vendas');
      }},h('span',{class:'sx-kit-ico'},icon(k.icon)),h('b',{text:k.name}),h('small',{text:k.tagline}),h('span',{class:'sx-kit-go'},'Escolher ',icon('chevron')))):L.emptyState('search','Nenhuma atividade encontrada','Tente outro nome ou selecione uma categoria.')].flat());
    };
    search.addEventListener('input',draw);category.addEventListener('change',draw);draw();
    return page('Vendas e divulgação','Escolha sua atividade. A Nairbo adapta catálogo, funil, propostas e divulgação ao seu trabalho.',[],
      h('section',{class:'sx-hero'},h('p',{class:'sx-kicker',text:'Comece por aqui'}),h('h2',{text:'O que você faz?' }),h('p',{class:'muted',text:'De empresas e lojas a artistas, MCs, beatmakers, atores, atrizes e criadores. Você pode trocar sua atividade depois.'})),
      h('div',{class:'filters sx-kit-filters'},search,category),grid);
  }
  const gate = (ctx, build) => (kitOf() ? build(kitOf()) : chooseKit(ctx));

  // ---------- contatos que chegaram pela vitrine ----------
  async function pullLeads() {
    try {
      const { leads } = await api('GET', '/api/vitrine/inbox'); if (!leads.length) return 0;
      for (const l of leads) { if (S.data.deals.some((d) => d.id === 'v' + l.id)) continue; S.upsert('deals', { id: 'v' + l.id, name: l.name, phone: l.phone, stage: 'novo', src: 'Vitrine Nairbo', note: l.msg || '', ...(l.item && S.data.catalog.some((i) => i.id === l.item) ? { item: l.item } : {}), ts: l.ts || Date.now() }); }
      await S.flush(); await api('POST', '/api/vitrine/ack', { ids: leads.map((l) => l.id) }); return leads.length;
    } catch { return 0; }
  }
  // CRM antigo (registros "cliente") vira negócio no funil, uma vez.
  function migrateCrm() {
    const old = S.data.records.filter((r) => r.type === 'cliente'); if (!old.length) return 0;
    const map = { Lead: 'novo', Contato: 'contato', Proposta: 'proposta', Ganho: 'ganho', Perdido: 'perdido' };
    for (const r of old) { S.upsert('deals', { id: 'm' + r.id, name: r.title, stage: map[r.status] || 'novo', ...(r.cents ? { cents: r.cents } : {}), ...(r.info ? { note: r.info } : {}), ...(r.date ? { next: r.date } : {}), ts: r.u || Date.now() }); S.remove('records', r.id); }
    return old.length;
  }

  // ---------- painel ----------
  P.vendas = (ctx) => gate(ctx, async (kit) => {
    const imp = migrateCrm(); const got = await pullLeads(); if (got) toast(`${got} contato${got > 1 ? 's chegaram' : ' chegou'} pela sua vitrine.`);
    if (imp) toast(`${imp} cliente${imp > 1 ? 's' : ''} do CRM antigo foram para o funil.`);
    let vs = { published: false, views: 0, leads: 0 }; try { vs = await api('GET', '/api/vitrine/status'); } catch { /* sem vitrine */ }
    const d = S.data.deals, today = F.today(), month = today.slice(0, 7);
    const open = d.filter((x) => openStages.includes(x.stage)), won = d.filter((x) => x.stage === 'ganho'), lost = d.filter((x) => x.stage === 'perdido');
    const wonMonth = won.filter((x) => new Date(x.u || 0).toISOString().slice(0, 7) === month);
    const sum = (list) => list.reduce((s, x) => s + (x.cents || 0), 0);
    const conv = won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : null;
    const tile = (label, value, note) => h('div', { class: 'sx-tile' }, h('small', { text: label }), h('strong', { text: value }), note ? h('span', { class: 'muted', text: note }) : null);
    const steps = [
      ['Cadastrar ' + kit.plural.toLowerCase(), S.data.catalog.length >= 3, 'catalogo', `${S.data.catalog.length}/3 itens`],
      ['Publicar a vitrine online', vs.published, 'vitrine', vs.published ? 'No ar' : 'Link e QR Code'],
      ['Registrar o primeiro contato', d.length > 0, 'funil', `${d.length} no funil`],
      ['Gerar um texto de divulgação com IA', flag('ia'), 'divulgar', 'Post, anúncio ou mensagem'],
      ['Enviar sua primeira proposta', S.data.quotes.some((q) => q.status !== 'Rascunho'), 'propostas', `${S.data.quotes.length} criadas`],
    ];
    const doneN = steps.filter((s) => s[1]).length;
    const due = open.filter((x) => x.next && x.next <= today).sort((a, b) => a.next.localeCompare(b.next)).slice(0, 6);
    const maxStage = Math.max(1, ...STAGES.map((st) => d.filter((x) => x.stage === st).length));
    const dueList = due.length ? h('ul', { class: 'sx-list' }, due.map((x) => h('li', {}, h('button', { type: 'button', class: 'sx-row', onclick: () => ctx.go('funil') }, h('b', { text: x.name }), h('span', { class: 'muted', text: `${stageName(kit, x.stage)} · ${x.next < today ? 'atrasado desde ' : 'hoje, '}${F.fmtDate(x.next)}` })), x.phone ? h('button', { type: 'button', class: 'sx-mini', 'aria-label': 'Chamar no WhatsApp', onclick: () => openWa(x.phone, `Olá, ${x.name.split(' ')[0]}! Tudo bem? Passando para saber se posso te ajudar com ${kit.one === 'prato' ? 'seu pedido' : 'o que conversamos'}.`) }, icon('message-circle')) : null))) : h('p', { class: 'muted', text: 'Nenhum retorno marcado para hoje. Defina a data do próximo contato nos negócios do funil.' });
    return page('Painel de vendas', `${S.data.setup.org || kit.name} · ${kit.name}`, [L.btn('Trocar segmento', { onclick: async () => { if (await confirmBox('Trocar segmento', 'Seus itens e contatos continuam; mudam só os nomes das etapas e dos campos.', 'Trocar')) { setup({ kit: '' }); ctx.rerender(); } } }), L.btn('Novo contato', { kind: 'primary', ico: 'plus', onclick: async () => { if (await dealEditor(kit)) ctx.go('funil'); } })],
      doneN < steps.length ? h('section', { class: 'sx-start' }, h('header', {}, h('div', {}, h('p', { class: 'sx-kicker', text: 'Comece por aqui' }), h('h2', { text: 'Coloque seu negócio no ar em 5 passos' })), h('span', { class: 'sx-count', text: `${doneN} de ${steps.length}` })),
        h('ol', { class: 'sx-steps' }, steps.map(([t, ok, to, note], i) => h('li', { class: ok ? 'done' : '' }, h('a', { href: '#/' + to }, h('span', { class: 'sx-dot' }, ok ? icon('check') : String(i + 1)), h('span', { class: 'grow' }, h('b', { text: t }), h('small', { class: 'muted', text: note })), icon('chevron')))))) : null,
      h('div', { class: 'sx-tiles' }, tile('Negócios em aberto', String(open.length), money(sum(open)) + ' previstos'), tile('Fechados no mês', String(wonMonth.length), money(sum(wonMonth))), tile('Taxa de fechamento', conv === null ? '—' : conv + '%', `${won.length} ganhos · ${lost.length} perdidos`), tile('Visitas na vitrine', vs.published ? String(vs.views) : '—', vs.published ? `${vs.leads} contato${vs.leads === 1 ? '' : 's'} novo${vs.leads === 1 ? '' : 's'}` : 'Ainda não publicada')),
      h('div', { class: 'sx-cols' },
        h('section', { class: 'sx-card' }, h('header', {}, h('h2', { text: 'Funil' }), h('a', { class: 'sx-link', href: '#/funil', text: 'Abrir funil' })),
          h('div', { class: 'sx-funnel' }, STAGES.map((st) => { const n = d.filter((x) => x.stage === st).length; const bar = h('i'); bar.style.width = Math.round((n / maxStage) * 100) + '%'; return h('div', { class: 'sx-frow ' + st }, h('span', { text: stageName(kit, st) }), h('div', { class: 'sx-fbar' }, bar), h('b', { text: String(n) })); }))),
        h('section', { class: 'sx-card' }, h('header', {}, h('h2', { text: 'Para hoje' }), h('span', { class: 'muted', text: due.length ? `${due.length} retorno${due.length > 1 ? 's' : ''}` : '' })), dueList)));
  });

  // ---------- catálogo ----------
  async function uploadImage(file) {
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error('Use uma imagem PNG, JPG ou WebP.');
    let blob = file, name = file.name || 'foto.jpg';
    if (file.type !== 'image/gif') { // reduz antes de enviar: foto de celular costuma passar de 5 MB
      const bmp = await createImageBitmap(file); const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = h('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
      blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86)); name = name.replace(/\.\w+$/, '') + '.jpg';
    }
    if (blob.size > 6 * 1024 * 1024) throw new Error('A foto passa de 6 MB.');
    const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('Não consegui ler a foto.')); r.readAsDataURL(blob); });
    return (await api('POST', '/api/files', { name, data })).file.id;
  }
  const imgUrl = (id) => '/api/files/' + id;

  async function writeText(kind, brief, tone) { const r = await api('POST', '/api/ai/writer', { kind, brief, tone, kit: S.data.setup.kit }); flag('ia', true); return r.text; }

  function itemEditor(kit, rec) {
    return new Promise((resolve) => {
      let imgs = [...((rec && rec.imgs) || [])]; let close;
      const val = (k) => (rec && rec[k]) || '';
      const name = h('input', { class: 'input', maxlength: 100, value: val('name'), placeholder: kit.one === 'imóvel' ? 'Ex.: Apartamento 2 quartos no Centro' : 'Nome' });
      const kind = h('select', { class: 'select' }, h('option', { value: '', text: 'Sem tipo' }), kit.kinds.map((k) => h('option', { value: k, text: k, selected: val('kind') === k })));
      const listId = 'cats' + Math.random().toString(36).slice(2, 6);
      const cat = h('input', { class: 'input', maxlength: 40, list: listId, value: val('cat'), placeholder: 'Categoria' }); const dl = h('datalist', { id: listId }, [...new Set([...kit.cats, ...S.data.catalog.map((i) => i.cat).filter(Boolean)])].map((c) => h('option', { value: c })));
      const price = h('input', { class: 'input', inputmode: 'decimal', value: moneyIn(rec && rec.cents), placeholder: '0,00' }); const old = h('input', { class: 'input', inputmode: 'decimal', value: moneyIn(rec && rec.old), placeholder: 'Preço antigo (promoção)' });
      const f = [1, 2, 3].map((n) => h('input', { class: 'input', maxlength: 80, value: val('f' + n) }));
      const desc = h('textarea', { class: 'textarea', rows: 4, maxlength: 1500, value: val('desc'), placeholder: 'Descreva com detalhes que ajudam a vender.' });
      const pub = h('input', { type: 'checkbox' }); pub.checked = rec ? rec.pub !== false : true;
      const err = h('p', { class: 'error-text', role: 'alert' }); const strip = h('div', { class: 'sx-photos' });
      const paint = () => strip.replaceChildren(...imgs.map((id, i) => h('div', { class: 'sx-photo' }, h('img', { src: imgUrl(id), alt: 'Foto ' + (i + 1) }), h('button', { type: 'button', class: 'sx-x', 'aria-label': 'Remover foto', onclick: () => { imgs.splice(i, 1); paint(); } }, icon('x')), i === 0 ? h('span', { class: 'sx-cover', text: 'Capa' }) : null)),
        imgs.length < 6 ? h('label', { class: 'sx-photo add' }, icon('plus'), h('span', { text: 'Foto' }), h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'sr-only', onchange: async (e) => { const files = [...e.target.files].slice(0, 6 - imgs.length); e.target.value = ''; err.textContent = ''; for (const file of files) { try { imgs.push(await uploadImage(file)); paint(); } catch (x) { err.textContent = x.message; } } } })) : null);
      paint();
      const ai = h('button', { type: 'button', class: 'sx-ai', onclick: async (e) => { if (!name.value.trim()) { err.textContent = 'Escreva o nome antes de pedir a descrição.'; return; } err.textContent = ''; await busy(e.currentTarget, async () => { try { const brief = [`${kit.one}: ${name.value}`, cat.value && `Categoria: ${cat.value}`, price.value && `Preço: R$ ${price.value}`, ...f.map((x, i) => x.value && `${kit.fields[i]}: ${x.value}`), desc.value && `Rascunho: ${desc.value}`].filter(Boolean).join('\n'); desc.value = await writeText('descricao', brief, 'Profissional'); } catch (x) { err.textContent = x.message; } }); } }, window.AI ? window.AI.spark('icon') : null, 'Escrever com IA');
      const save = () => {
        const nm = name.value.trim(); if (!nm) { err.textContent = 'Informe o nome.'; return; }
        const cents = price.value.trim() ? F.parseMoney(price.value) : null, oldc = old.value.trim() ? F.parseMoney(old.value) : null;
        if ((price.value.trim() && (cents === null || cents < 0)) || (old.value.trim() && (oldc === null || oldc < 0))) { err.textContent = 'Valor inválido.'; return; }
        const base = { ...(rec || {}) }; for (const k of ['cents', 'old', 'cat', 'kind', 'desc', 'f1', 'f2', 'f3', 'imgs']) delete base[k];
        const item = { ...base, name: nm, pub: pub.checked, ...(kind.value ? { kind: kind.value } : {}), ...(cat.value.trim() ? { cat: cat.value.trim() } : {}), ...(cents ? { cents } : {}), ...(oldc ? { old: oldc } : {}), ...(desc.value.trim() ? { desc: desc.value.trim() } : {}), ...(imgs.length ? { imgs } : {}) };
        f.forEach((x, i) => { if (x.value.trim()) item['f' + (i + 1)] = x.value.trim(); });
        S.upsert('catalog', item); close(true);
      };
      const body = h('form', { class: 'form-grid sx-form', novalidate: true, onsubmit: (e) => { e.preventDefault(); save(); } },
        (() => { const x = field('Fotos', strip, 'A primeira é a capa. Até 6.'); x.classList.add('span-2'); return x; })(),
        (() => { const x = field('Nome', name); x.classList.add('span-2'); return x; })(),
        field('Tipo', kind), field('Categoria', cat), field(kit.price, price), field('Preço antigo (opcional)', old, 'Aparece riscado, como promoção.'),
        ...f.map((x, i) => field(kit.fields[i], x)), dl,
        (() => { const x = field('Descrição', desc); x.classList.add('span-2'); x.append(ai); return x; })(),
        h('label', { class: 'check span-2' }, pub, h('span', { text: 'Mostrar na vitrine pública' })), err);
      modal({ title: rec ? 'Editar ' + kit.one : kit.add, body, actions: [
        ...(rec ? [(c) => h('button', { class: 'btn btn-danger', type: 'button', text: 'Excluir', onclick: async () => { if (await confirmBox('Excluir', `Excluir "${rec.name}"?`, 'Excluir', true)) { S.remove('catalog', rec.id); c(true); } } })] : []),
        (c) => h('button', { class: 'btn btn-ghost', type: 'button', text: 'Cancelar', onclick: () => c(null) }),
        () => h('button', { class: 'btn btn-primary', type: 'button', text: 'Salvar', onclick: save })], onOpen: (dlg, c) => { close = c; } }).then((v) => resolve(Boolean(v)));
    });
  }

  P.catalogo = (ctx) => gate(ctx, (kit) => {
    const all = S.data.catalog.slice().reverse(); let cat = '', q = '';
    const cats = [...new Set(all.map((i) => i.cat).filter(Boolean))];
    const grid = h('div'), chips = h('div', { class: 'sx-chips' });
    const draw = () => {
      chips.replaceChildren(...(cats.length > 1 ? [toggleBtn('Tudo', !cat, () => { cat = ''; draw(); }), ...cats.map((c) => toggleBtn(c, cat === c, () => { cat = c; draw(); }))] : []));
      const shown = all.filter((i) => (!cat || i.cat === cat) && (!q || `${i.name} ${i.desc || ''} ${i.cat || ''}`.toLowerCase().includes(q)));
      grid.replaceChildren(shown.length ? h('div', { class: 'sx-grid' }, shown.map((i) => h('button', { type: 'button', class: 'sx-item', onclick: async () => { if (await itemEditor(kit, i)) ctx.rerender(); } },
        h('span', { class: 'sx-media' + (i.imgs && i.imgs[0] ? '' : ' empty') }, i.imgs && i.imgs[0] ? h('img', { src: imgUrl(i.imgs[0]), alt: '', loading: 'lazy' }) : icon(kit.icon), h('span', { class: 'sx-vis' + (i.pub === false ? '' : ' on'), text: i.pub === false ? 'Oculto' : 'Na vitrine' })),
        h('span', { class: 'sx-item-body' }, h('small', { class: 'muted', text: [i.kind, i.cat].filter(Boolean).join(' · ') || kit.one }), h('b', { text: i.name }), i.cents ? h('span', { class: 'sx-price' }, i.old && i.old > i.cents ? h('s', { text: money(i.old) }) : null, ' ', money(i.cents)) : h('span', { class: 'muted', text: 'Sem preço' }))))) :
        L.emptyState(kit.icon, all.length ? 'Nada encontrado' : `Cadastre ${kit.plural.toLowerCase()}`, all.length ? 'Mude a busca ou a categoria.' : 'Fotos, preço e descrição. O que estiver marcado aparece na sua vitrine online.', all.length ? null : h('div', { class: 'sx-empty-actions' }, L.btn(kit.add, { kind: 'primary', ico: 'plus', onclick: async () => { if (await itemEditor(kit)) ctx.rerender(); } }), L.btn('Adicionar exemplos', { onclick: () => { for (const ex of kit.examples) S.upsert('catalog', { id: F.uid(), pub: true, ...ex }); toast('Exemplos adicionados. Edite com os seus dados.'); ctx.rerender(); } }))));
    };
    const search = h('input', { class: 'input', type: 'search', placeholder: 'Buscar', 'aria-label': 'Buscar' }); search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); }); draw();
    return page(kit.plural, `${all.length} ${all.length === 1 ? kit.one : 'itens'} · ${all.filter((i) => i.pub !== false).length} na vitrine`, [L.btn(kit.add, { kind: 'primary', ico: 'plus', onclick: async () => { if (await itemEditor(kit)) ctx.rerender(); } })], h('div', { class: 'filters' }, search), chips, grid);
  });

  // ---------- funil ----------
  function dealEditor(kit, rec, preset = {}) {
    const f = [
      { name: 'name', label: 'Nome', required: true, max: 80, value: rec && rec.name },
      { name: 'phone', label: 'WhatsApp', max: 30, half: true, placeholder: '(85) 99999-9999', value: rec && rec.phone },
      { name: 'email', label: 'E-mail', max: 120, half: true, value: rec && rec.email },
      { name: 'stage', label: 'Etapa', type: 'select', half: true, value: (rec && rec.stage) || preset.stage || 'novo', options: STAGES.map((s) => [s, stageName(kit, s)]) },
      { name: 'cents', label: 'Valor do negócio', type: 'money', half: true, value: rec && rec.cents },
      { name: 'item', label: kit.one[0].toUpperCase() + kit.one.slice(1) + ' de interesse', type: 'select', half: true, value: (rec && rec.item) || '', options: [['', 'Nenhum'], ...S.data.catalog.map((i) => [i.id, i.name])] },
      { name: 'src', label: 'Origem', type: 'select', half: true, value: (rec && rec.src) || '', options: [['', 'Não informada'], ...kit.sources.map((s) => [s, s])] },
      { name: 'next', label: 'Próximo contato', type: 'date', half: true, value: rec && rec.next },
      { name: 'note', label: 'Observações', type: 'textarea', max: 1000, value: rec && rec.note },
    ];
    return L.formModal({ title: rec ? 'Editar contato' : 'Novo contato', fields: f, remove: rec ? { label: 'Excluir' } : null }).then((v) => {
      if (!v) return false;
      if (v.__remove) { return confirmBox('Excluir', `Excluir "${rec.name}"?`, 'Excluir', true).then((ok) => { if (ok) S.remove('deals', rec.id); return ok; }); }
      const base = { ...(rec || { ts: Date.now() }) }; for (const k of ['phone', 'email', 'cents', 'item', 'src', 'next', 'note']) delete base[k];
      const clean = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== '' && x !== null && x !== undefined));
      S.upsert('deals', { ...base, ...clean }); return true;
    });
  }

  P.funil = (ctx) => gate(ctx, async (kit) => {
    const imp = migrateCrm(); const got = await pullLeads(); if (got) toast(`${got} contato${got > 1 ? 's chegaram' : ' chegou'} pela sua vitrine.`);
    if (imp) toast(`${imp} cliente${imp > 1 ? 's' : ''} do CRM antigo foram para o funil.`);
    let q = ''; const board = h('div', { class: 'sx-board' });
    const today = F.today();
    const move = (d, dir) => { const i = STAGES.indexOf(d.stage), next = STAGES[Math.max(0, Math.min(4, i + dir))]; if (next !== d.stage) { S.upsert('deals', { ...d, stage: next }); draw(); } };
    const draw = () => {
      board.replaceChildren(...STAGES.map((st) => {
        const list = S.data.deals.filter((d) => d.stage === st && (!q || `${d.name} ${d.note || ''} ${d.phone || ''}`.toLowerCase().includes(q))).sort((a, b) => (b.u || 0) - (a.u || 0));
        const total = list.reduce((s, d) => s + (d.cents || 0), 0);
        return h('section', { class: 'sx-col ' + st, 'aria-label': stageName(kit, st) },
          h('header', {}, h('b', { text: stageName(kit, st) }), h('span', { class: 'sx-badge', text: String(list.length) })), total ? h('small', { class: 'muted', text: money(total) }) : h('small', { class: 'muted', text: ' ' }),
          h('div', { class: 'sx-cards' }, list.length ? list.map((d) => {
            const late = d.next && d.next < today && openStages.includes(d.stage);
            return h('article', { class: 'sx-deal' },
              h('button', { type: 'button', class: 'sx-deal-main', onclick: async () => { if (await dealEditor(kit, d)) draw(); } }, h('b', { text: d.name }), d.item ? h('span', { class: 'muted clip', text: itemName(d.item) }) : null,
                h('span', { class: 'sx-deal-meta' }, d.cents ? h('span', { class: 'sx-money', text: money(d.cents) }) : null, d.src ? h('span', { class: 'tag', text: d.src }) : null, d.next ? h('span', { class: 'tag' + (late ? ' neg' : ''), text: (late ? 'Atrasado · ' : '') + F.fmtDate(d.next).slice(0, 5) }) : null)),
              h('footer', {}, d.phone ? h('button', { type: 'button', class: 'sx-mini', 'aria-label': 'Chamar no WhatsApp', onclick: () => openWa(d.phone, `Olá, ${d.name.split(' ')[0]}! Tudo bem?${d.item ? ' Vi seu interesse em ' + itemName(d.item) + '.' : ''}`) }, icon('message-circle')) : null,
                h('span', { class: 'grow' }), st !== 'perdido' && st !== 'novo' ? h('button', { type: 'button', class: 'sx-mini', 'aria-label': 'Voltar etapa', onclick: () => move(d, -1) }, icon('left')) : null,
                st !== 'ganho' && st !== 'perdido' ? h('button', { type: 'button', class: 'sx-mini', 'aria-label': 'Avançar etapa', onclick: () => move(d, 1) }, icon('chevron')) : null,
                st !== 'perdido' && st !== 'ganho' ? h('button', { type: 'button', class: 'sx-mini', 'aria-label': 'Marcar como perdido', onclick: () => { S.upsert('deals', { ...d, stage: 'perdido' }); draw(); } }, icon('x')) : null));
          }) : h('p', { class: 'sx-none', text: 'Nada aqui' })));
      }));
    };
    const search = h('input', { class: 'input', type: 'search', placeholder: 'Buscar contato', 'aria-label': 'Buscar contato' }); search.addEventListener('input', () => { q = search.value.trim().toLowerCase(); draw(); }); draw();
    const csv = () => L.download('nairbo-funil.csv', '﻿' + [['Nome', 'Etapa', 'WhatsApp', 'E-mail', 'Valor', 'Origem', 'Próximo contato', 'Observações'], ...S.data.deals.map((d) => [d.name, stageName(kit, d.stage), d.phone, d.email, d.cents !== undefined ? (d.cents / 100).toFixed(2).replace('.', ',') : '', d.src, d.next, d.note])].map((l) => l.map(F.csvCell).join(';')).join('\n'), 'text/csv');
    return page('Funil de clientes', `${S.data.deals.length} contatos · do primeiro contato ao fechamento`, [L.btn('CSV', { ico: 'download', onclick: csv }), L.btn('Novo contato', { kind: 'primary', ico: 'plus', onclick: async () => { if (await dealEditor(kit)) draw(); } })], h('div', { class: 'filters' }, search), board);
  });

  // ---------- propostas ----------
  const quoteTotal = (q) => Math.max(0, q.lines.reduce((s, l) => s + l.cents * l.qty, 0) - (q.disc || 0));
  const addDays = (n) => F.addDays ? F.addDays(F.today(), n) : F.today();
  function quoteEditor(kit, rec, preset = {}) {
    return new Promise((resolve) => {
      let lines = rec ? rec.lines.map((l) => ({ ...l })) : (preset.lines || []); let close;
      const client = h('input', { class: 'input', maxlength: 80, value: (rec && rec.client) || preset.client || '', placeholder: 'Nome do cliente' });
      const phone = h('input', { class: 'input', maxlength: 30, value: (rec && rec.phone) || preset.phone || '', placeholder: 'WhatsApp' });
      const dealSel = h('select', { class: 'select' }, h('option', { value: '', text: 'Sem negócio ligado' }), S.data.deals.map((d) => h('option', { value: d.id, text: d.name, selected: (rec ? rec.deal : preset.deal) === d.id })));
      dealSel.addEventListener('change', () => { const d = S.data.deals.find((x) => x.id === dealSel.value); if (d) { if (!client.value) client.value = d.name; if (!phone.value && d.phone) phone.value = d.phone; if (!lines.length && d.item) { const it = S.data.catalog.find((i) => i.id === d.item); if (it) { lines.push({ name: it.name, cents: it.cents || 0, qty: 1 }); paint(); } } } });
      const valid = h('input', { class: 'input', type: 'date', value: (rec && rec.valid) || addDays(15) });
      const disc = h('input', { class: 'input', inputmode: 'decimal', value: moneyIn(rec && rec.disc), placeholder: '0,00' });
      const note = h('textarea', { class: 'textarea', rows: 3, maxlength: 1500, placeholder: 'Condições de pagamento, prazo de entrega, o que está incluso...' }); note.value = (rec && rec.note) || '';
      const err = h('p', { class: 'error-text', role: 'alert' }); const box = h('div', { class: 'sx-lines' }); const totalEl = h('strong');
      const calc = () => { const sub = lines.reduce((s, l) => s + l.cents * l.qty, 0), dc = disc.value.trim() ? F.parseMoney(disc.value) || 0 : 0; totalEl.textContent = money(Math.max(0, sub - dc)); };
      const paint = () => {
        box.replaceChildren(...lines.map((l, i) => {
          const nm = h('input', { class: 'input', maxlength: 100, value: l.name, 'aria-label': 'Descrição', placeholder: 'Descrição' }); nm.addEventListener('input', () => { l.name = nm.value; });
          const pr = h('input', { class: 'input', inputmode: 'decimal', value: moneyIn(l.cents), 'aria-label': 'Preço', placeholder: '0,00' }); pr.addEventListener('input', () => { l.cents = Math.max(0, F.parseMoney(pr.value) || 0); calc(); });
          const qt = h('input', { class: 'input', inputmode: 'numeric', value: String(l.qty), 'aria-label': 'Quantidade' }); qt.addEventListener('input', () => { l.qty = Math.max(1, Math.min(9999, parseInt(qt.value, 10) || 1)); calc(); });
          return h('div', { class: 'sx-line' }, nm, h('span', { class: 'sx-qty' }, qt), pr, h('button', { type: 'button', class: 'sx-mini', 'aria-label': 'Remover linha', onclick: () => { lines.splice(i, 1); paint(); } }, icon('x')));
        }), h('div', { class: 'sx-line-add' },
          h('select', { class: 'select', 'aria-label': 'Adicionar do catálogo', onchange: (e) => { const it = S.data.catalog.find((x) => x.id === e.target.value); if (it) { lines.push({ name: it.name, cents: it.cents || 0, qty: 1 }); paint(); } } }, h('option', { value: '', text: `+ Do catálogo (${kit.plural.toLowerCase()})` }), S.data.catalog.map((i) => h('option', { value: i.id, text: i.name + (i.cents ? ' · ' + F.fmtMoney(i.cents) : '') }))),
          L.btn('Linha avulsa', { ico: 'plus', small: true, onclick: () => { lines.push({ name: '', cents: 0, qty: 1 }); paint(); } })));
        calc();
      };
      disc.addEventListener('input', calc); paint();
      const save = (status) => {
        const cl = client.value.trim(); if (!cl) { err.textContent = 'Informe o nome do cliente.'; return; }
        const ok = lines.filter((l) => l.name.trim()); if (!ok.length) { err.textContent = 'Adicione ao menos um item com descrição.'; return; }
        const dc = disc.value.trim() ? F.parseMoney(disc.value) : 0; if (dc === null || dc < 0) { err.textContent = 'Desconto inválido.'; return; }
        const num = rec ? rec.num : Math.max(0, ...S.data.quotes.map((q) => q.num)) + 1;
        const q = { ...(rec || { ts: Date.now() }), id: rec ? rec.id : F.uid(), num, client: cl, status: rec ? rec.status : status, lines: ok.map((l) => ({ name: l.name.trim(), cents: l.cents, qty: l.qty })), ...(dc ? { disc: dc } : {}), ...(valid.value ? { valid: valid.value } : {}), ...(note.value.trim() ? { note: note.value.trim() } : {}), ...(phone.value.trim() ? { phone: phone.value.trim() } : {}), ...(dealSel.value ? { deal: dealSel.value } : {}) };
        if (!rec) { delete q.disc; if (dc) q.disc = dc; } else { if (!dc) delete q.disc; if (!valid.value) delete q.valid; if (!note.value.trim()) delete q.note; if (!phone.value.trim()) delete q.phone; if (!dealSel.value) delete q.deal; }
        S.upsert('quotes', q); close(q);
      };
      const body = h('form', { class: 'form-grid sx-form', novalidate: true, onsubmit: (e) => e.preventDefault() }, field('Cliente', client), field('WhatsApp', phone), (() => { const x = field('Negócio do funil', dealSel); x.classList.add('span-2'); return x; })(),
        (() => { const x = field('Itens', box); x.classList.add('span-2'); return x; })(), field('Desconto (R$)', disc), field('Válida até', valid), (() => { const x = field('Observações', note); x.classList.add('span-2'); return x; })(), h('p', { class: 'sx-total span-2' }, h('span', { text: 'Total' }), totalEl), err);
      modal({ title: rec ? `Editar proposta ${String(rec.num).padStart(4, '0')}` : 'Nova proposta', body, actions: [
        ...(rec ? [(c) => h('button', { class: 'btn btn-danger', type: 'button', text: 'Excluir', onclick: async () => { if (await confirmBox('Excluir', 'Excluir esta proposta?', 'Excluir', true)) { S.remove('quotes', rec.id); c({ removed: true }); } } })] : []),
        (c) => h('button', { class: 'btn btn-ghost', type: 'button', text: 'Cancelar', onclick: () => c(null) }),
        () => h('button', { class: 'btn btn-primary', type: 'button', text: rec ? 'Salvar' : 'Criar proposta', onclick: () => save('Rascunho') })], onOpen: (dlg, c) => { close = c; } }).then(resolve);
    });
  }
  function quoteText(kit, q) {
    const lines = q.lines.map((l) => `• ${l.qty > 1 ? l.qty + '× ' : ''}${l.name} — ${F.fmtMoney(l.cents * l.qty)}`).join('\n');
    return [`*${kit.quote} nº ${String(q.num).padStart(4, '0')}* — ${S.data.setup.org || ''}`, '', `Cliente: ${q.client}`, '', lines, q.disc ? `\nDesconto: -${F.fmtMoney(q.disc)}` : '', `*Total: ${F.fmtMoney(quoteTotal(q))}*`, q.valid ? `Válida até ${F.fmtDate(q.valid)}` : '', q.note ? `\n${q.note}` : ''].filter((x) => x !== '').join('\n');
  }
  function setQuoteStatus(q, status) {
    S.upsert('quotes', { ...q, status });
    const d = q.deal && S.data.deals.find((x) => x.id === q.deal); if (!d) return;
    if (status === 'Enviada' && ['novo', 'contato', 'etapa'].includes(d.stage)) S.upsert('deals', { ...d, stage: 'proposta', cents: d.cents || quoteTotal(q) });
    if (status === 'Aceita') S.upsert('deals', { ...d, stage: 'ganho', cents: quoteTotal(q) });
  }

  function quoteView(ctx, kit, q) {
    const set = S.data.setup; const total = quoteTotal(q);
    const tag = (st) => 'tag' + (st === 'Aceita' ? ' pos' : st === 'Recusada' ? ' neg' : st === 'Enviada' ? ' warn' : '');
    const doc = h('article', { class: 'sx-doc' },
      h('header', {}, h('div', {}, h('p', { class: 'sx-kicker', text: kit.quote }), h('h2', { text: set.org || 'Seu negócio' }), h('p', { class: 'muted', text: [set.city, set.wa].filter(Boolean).join(' · ') })), h('div', { class: 'sx-doc-num' }, h('b', { text: 'Nº ' + String(q.num).padStart(4, '0') }), h('span', { class: 'muted', text: F.fmtDate(new Date(q.ts || Date.now()).toISOString().slice(0, 10)) }))),
      h('div', { class: 'sx-doc-client' }, h('small', { class: 'muted', text: 'Para' }), h('b', { text: q.client }), q.phone ? h('span', { class: 'muted', text: q.phone }) : null),
      h('table', {}, h('thead', {}, h('tr', {}, h('th', { text: 'Descrição' }), h('th', { class: 'r', text: 'Qtd.' }), h('th', { class: 'r', text: 'Unitário' }), h('th', { class: 'r', text: 'Total' }))),
        h('tbody', {}, q.lines.map((l) => h('tr', {}, h('td', { text: l.name }), h('td', { class: 'r', text: String(l.qty) }), h('td', { class: 'r', text: F.fmtMoney(l.cents) }), h('td', { class: 'r', text: F.fmtMoney(l.cents * l.qty) })))),
        h('tfoot', {}, q.disc ? h('tr', {}, h('td', { colspan: 3, class: 'r', text: 'Desconto' }), h('td', { class: 'r', text: '-' + F.fmtMoney(q.disc) })) : null, h('tr', { class: 'sum' }, h('td', { colspan: 3, class: 'r', text: 'Total' }), h('td', { class: 'r', text: F.fmtMoney(total) })))),
      q.note ? h('p', { class: 'sx-doc-note', text: q.note }) : null, q.valid ? h('p', { class: 'muted', text: 'Proposta válida até ' + F.fmtDate(q.valid) + '.' }) : null,
      h('div', { class: 'sx-sign' }, h('span', { text: set.org || 'Responsável' }), h('span', { text: q.client })));
    const status = h('select', { class: 'select', 'aria-label': 'Situação', onchange: (e) => { setQuoteStatus(q, e.target.value); toast('Situação atualizada.'); ctx.rerender(); } }, ['Rascunho', 'Enviada', 'Aceita', 'Recusada'].map((s) => h('option', { value: s, text: s, selected: q.status === s })));
    return page(`Proposta ${String(q.num).padStart(4, '0')}`, q.client, [L.btn('Todas', { ico: 'left', onclick: () => ctx.go('propostas') }), L.btn('Editar', { ico: 'edit', onclick: async () => { const r = await quoteEditor(kit, q); if (r) ctx.rerender(); } })],
      h('div', { class: 'sx-quote-bar no-print' }, h('span', { class: tag(q.status), text: q.status }), status, h('span', { class: 'grow' }),
        L.btn('Copiar texto', { ico: 'copy', onclick: () => copy(quoteText(kit, q), 'Texto copiado.') }), L.btn('Enviar no WhatsApp', { ico: 'message-circle', onclick: () => { openWa(q.phone || '', quoteText(kit, q)); if (q.status === 'Rascunho') { setQuoteStatus(q, 'Enviada'); } } }), L.btn('Imprimir / PDF', { kind: 'primary', ico: 'download', onclick: () => window.print() })), doc);
  }

  P.propostas = (ctx) => gate(ctx, (kit) => {
    if (ctx.param) { const q = S.data.quotes.find((x) => x.id === ctx.param); if (q) return quoteView(ctx, kit, q); }
    const all = S.data.quotes.slice().sort((a, b) => b.num - a.num);
    const sent = all.filter((q) => q.status === 'Enviada'), acc = all.filter((q) => q.status === 'Aceita');
    const create = async () => { const r = await quoteEditor(kit); if (r && r.id) ctx.go('propostas/' + r.id); else if (r) ctx.rerender(); };
    const tag = (st) => h('span', { class: 'tag' + (st === 'Aceita' ? ' pos' : st === 'Recusada' ? ' neg' : st === 'Enviada' ? ' warn' : ''), text: st });
    return page(kit.quote + 's', 'Monte, envie pelo WhatsApp ou imprima em PDF.', [L.btn('Nova proposta', { kind: 'primary', ico: 'plus', onclick: create })],
      h('div', { class: 'sx-tiles three' }, h('div', { class: 'sx-tile' }, h('small', { text: 'Aguardando resposta' }), h('strong', { text: money(sent.reduce((s, q) => s + quoteTotal(q), 0)) }), h('span', { class: 'muted', text: `${sent.length} enviada${sent.length === 1 ? '' : 's'}` })), h('div', { class: 'sx-tile' }, h('small', { text: 'Aceitas' }), h('strong', { text: money(acc.reduce((s, q) => s + quoteTotal(q), 0)) }), h('span', { class: 'muted', text: `${acc.length} proposta${acc.length === 1 ? '' : 's'}` })), h('div', { class: 'sx-tile' }, h('small', { text: 'Total criado' }), h('strong', { text: String(all.length) }), h('span', { class: 'muted', text: 'propostas' }))),
      all.length ? h('section', { class: 'sx-card flush' }, h('ul', { class: 'sx-list' }, all.map((q) => h('li', {}, h('a', { class: 'sx-row', href: '#/propostas/' + q.id }, h('b', { text: `${String(q.num).padStart(4, '0')} · ${q.client}` }), h('span', { class: 'muted', text: `${q.lines.length} ite${q.lines.length === 1 ? 'm' : 'ns'}${q.valid ? ' · válida até ' + F.fmtDate(q.valid) : ''}` })), h('span', { class: 'sx-row-end' }, h('b', { text: money(quoteTotal(q)) }), tag(q.status)))))) :
        L.emptyState('receipt', 'Nenhuma proposta ainda', 'Escolha os itens do catálogo, defina o desconto e envie ao cliente em segundos.', L.btn('Criar primeira proposta', { kind: 'primary', onclick: create })));
  });

  // ---------- divulgar com IA ----------
  const IDEAS = {
    imoveis: ['Mostre os 3 detalhes que mais encantam em um imóvel à venda', 'Post: erros comuns de quem compra o primeiro imóvel', 'Roteiro de Reels: tour de 30 segundos pelo imóvel da semana', 'Mensagem para clientes antigos: "ainda procura imóvel?"'],
    restaurante: ['Promoção relâmpago para o horário de menor movimento', 'Post do prato do dia com gancho de curiosidade', 'Resposta educada para uma avaliação negativa no Google', 'Mensagem de WhatsApp para clientes que não pedem há 30 dias'],
    industria: ['E-mail de prospecção para compradores de indústria', 'Post mostrando os bastidores da fábrica', 'Follow-up para quem pediu cotação e sumiu', 'Descrição técnica e comercial do produto mais vendido'],
    empresas: ['Post com um antes e depois do seu serviço', 'E-mail de prospecção curto para novos clientes', 'Follow-up de proposta enviada há 3 dias', 'Bio do Instagram que explique o que você faz em uma frase'],
    software: ['Anúncio para teste grátis do seu produto', 'Roteiro de Reels mostrando uma função em 20 segundos', 'E-mail para quem testou e não assinou', 'Post sobre um problema que seu software resolve'],
  };
  P.divulgar = (ctx) => gate(ctx, (kit) => {
    const channels = [
      ['Instagram', 'camera', 'Posts, Stories e Reels'],
      ['TikTok', 'play', 'Vídeos curtos'],
      ['Facebook', 'users', 'Publicações e anúncios'],
      ['Google Ads', 'search', 'Pesquisa e anúncios'],
      ['LinkedIn', 'briefcase', 'Conteúdo profissional'],
      ['WhatsApp', 'message-circle', 'Mensagens e relacionamento'],
    ];
    const selected = new Set(['Instagram', 'TikTok', 'Facebook']);
    const channelBox = h('div', { class: 'nb-campaign-channels', role: 'group', 'aria-label': 'Canais da campanha' });
    const itemSel = h('select', { class: 'select', 'aria-label': kit.one }, h('option', { value: '', text: `Sem ${kit.one} específico` }), S.data.catalog.map((i) => h('option', { value: i.id, text: i.name })));
    const objective = h('select', { class: 'select', 'aria-label': 'Objetivo da campanha' },
      ['Atrair novos clientes', 'Gerar vendas', 'Divulgar um produto ou serviço', 'Fortalecer a marca', 'Receber mensagens e orçamentos', 'Divulgar uma inauguração ou evento'].map((v) => h('option', { value: v, text: v })));
    const audience = h('input', { class: 'input', maxlength: 180, placeholder: 'Ex.: pessoas da minha cidade que procuram esse serviço', 'aria-label': 'Público-alvo' });
    const offer = h('input', { class: 'input', maxlength: 180, placeholder: 'Ex.: condição especial (opcional)', 'aria-label': 'Oferta ou diferencial' });
    const brief = h('textarea', { class: 'textarea', rows: 5, maxlength: 2500, placeholder: 'Descreva o que sua empresa oferece, seus diferenciais, localização e o que o cliente deve fazer...' });
    const toneSel = h('select', { class: 'select', 'aria-label': 'Tom da campanha' }, TONES.map((t) => h('option', { value: t, text: t, selected: t === 'Profissional' })));
    const out = h('div', { class: 'sx-out' });
    const paintChannels = () => channelBox.replaceChildren(...channels.map(([name, ico, hint]) => {
      const active = selected.has(name);
      return h('button', { type: 'button', class: 'nb-campaign-channel' + (active ? ' on' : ''), 'aria-pressed': String(active), onclick: () => {
        if (selected.has(name)) { if (selected.size === 1) return toast('Selecione pelo menos um canal.', { error: true }); selected.delete(name); }
        else selected.add(name);
        paintChannels();
      } }, icon(ico), h('span', {}, h('b', { text: name }), h('small', { text: hint })), h('span', { class: 'nb-campaign-check' }, active ? icon('check') : ''));
    }));
    paintChannels();
    const fill = () => {
      const i = S.data.catalog.find((x) => x.id === itemSel.value); if (!i) return;
      brief.value = [`${kit.one[0].toUpperCase() + kit.one.slice(1)}: ${i.name}`, i.cat && `Categoria: ${i.cat}`, i.cents && `Preço: ${F.fmtMoney(i.cents)}${i.old ? ' (antes ' + F.fmtMoney(i.old) + ')' : ''}`, ...[i.f1, i.f2, i.f3].map((v, n) => v && `${kit.fields[n]}: ${v}`), i.desc && `Detalhes: ${i.desc}`, S.data.setup.org && `Negócio: ${S.data.setup.org}`].filter(Boolean).join('\n');
    };
    itemSel.addEventListener('change', fill);
    const gen = async (e) => {
      if (brief.value.trim().length < 3) { toast('Descreva o que você quer divulgar.', { error: true }); brief.focus(); return; }
      const chosen = channels.filter(([name]) => selected.has(name)).map(([name]) => name);
      const campaignBrief = [
        'PACOTE DE CAMPANHA MULTIPLATAFORMA',
        'Canais selecionados: ' + chosen.join(', '),
        'Objetivo: ' + objective.value,
        'Público-alvo: ' + (audience.value.trim() || '[não informado; não inventar]'),
        'Oferta ou diferencial: ' + (offer.value.trim() || '[não informado; não inventar]'),
        'Tom: ' + toneSel.value,
        'Informações fornecidas pelo negócio:',
        brief.value.trim(),
        'Crie conteúdo somente para os canais selecionados. Adapte linguagem, tamanho e formato a cada plataforma. Não afirme que publicou ou programou os conteúdos.'
      ].join('\n\n');
      out.replaceChildren(h('div', { class: 'sx-writing' }, h('span', { class: 'shimmer-text', text: 'Planejando sua campanha' })));
      await busy(e.currentTarget, async () => {
        try {
          const text = await writeText('campanha', campaignBrief, toneSel.value);
          const area = h('textarea', { class: 'textarea sx-result', rows: Math.min(28, Math.max(12, text.split('\n').length + 3)), 'aria-label': 'Campanha gerada' }); area.value = text;
          out.replaceChildren(h('section', { class: 'sx-card nb-campaign-result' },
            h('header', {}, h('div', {}, h('p', { class: 'sx-kicker', text: 'Sua campanha está pronta' }), h('h2', { text: 'Conteúdo por plataforma' })), h('span', { class: 'muted', text: chosen.join(' · ') })),
            area,
            h('div', { class: 'sx-result-actions' },
              L.btn('Copiar campanha', { ico: 'copy', kind: 'primary', onclick: () => copy(area.value) }),
              L.btn('Enviar pelo WhatsApp', { ico: 'message-circle', onclick: () => window.open('https://wa.me/?text=' + encodeURIComponent(area.value), '_blank', 'noopener') }),
              L.btn('Criar imagem', { ico: 'image', onclick: () => ctx.go('imagens') }),
              L.btn('Gerar outra versão', { ico: 'reset', onclick: gen }))));
          flag('ia', true);
        } catch (err) { out.replaceChildren(h('p', { class: 'error-text', text: err.message })); }
      });
    };
    return page('Divulgação com IA', 'Planeje uma campanha e gere materiais adaptados para cada rede, em um só lugar.', [],
      h('section', { class: 'nb-campaign-hero' },
        h('div', {}, h('p', { class: 'sx-kicker', text: 'NAIRBO · MARKETING INTELIGENTE' }),
          h('h2', { text: 'Sua próxima campanha começa com uma ideia.' }),
          h('p', { text: 'A IA transforma as informações do seu negócio em conteúdo pronto para revisar, adaptar e compartilhar.' })),
        h('div', { class: 'nb-campaign-orbit', 'aria-hidden': 'true' }, h('span', {}, icon('spark')), h('i'), h('i'), h('i'))),
      h('div', { class: 'nb-campaign-layout' },
        h('div', { class: 'sx-stack' },
          h('section', { class: 'sx-card' }, h('header', {}, h('h2', { text: '1. Onde você quer divulgar?' }), h('span', { class: 'muted', text: 'Escolha um ou mais canais' })), channelBox),
          h('section', { class: 'sx-card' }, h('header', {}, h('h2', { text: '2. Qual resultado você busca?' })), field('Objetivo', objective), field('Público que deseja alcançar', audience), field('Oferta ou diferencial (opcional)', offer)),
          h('section', { class: 'sx-card' }, h('header', {}, h('h2', { text: '3. Conte sobre o negócio' })), field(kit.one[0].toUpperCase() + kit.one.slice(1) + ' do catálogo', itemSel), field('Informações e briefing', brief), field('Estilo de comunicação', toneSel),
            h('div', { class: 'sx-gen' }, h('button', { type: 'button', class: 'btn btn-primary nb-campaign-generate', onclick: gen }, window.AI ? window.AI.spark('icon') : null, ' Criar campanha com IA')))),
        h('div', { class: 'sx-stack nb-campaign-side' }, out,
          h('section', { class: 'sx-card' }, h('header', {}, h('h2', { text: 'O que a Nairbo prepara' })), h('ul', { class: 'nb-campaign-benefits' },
            ['Legendas e publicações para Instagram e Facebook', 'Roteiros curtos para Reels e TikTok', 'Títulos e descrições para Google Ads', 'Conteúdo profissional para LinkedIn', 'Mensagens de relacionamento para WhatsApp', 'Ideias visuais e calendário de conteúdo'].map((v) => h('li', {}, icon('check'), h('span', { text: v }))))),
          h('p', { class: 'nb-campaign-disclaimer', text: 'A Nairbo gera os materiais para você revisar e compartilhar. A publicação automática e o gerenciamento de anúncios dependem de integrações externas e não são ativados por esta tela.' }))));
  });

  // ---------- vitrine online ----------
  function qrBlock(url) {
    const box = h('div', { class: 'sx-qr' }); box.innerHTML = QR.svg(url, { size: 188, margin: 2 }); // SVG gerado localmente, sem entrada de usuário além da URL já validada
    return box;
  }
  async function qrPng(url, name) {
    const svg = QR.svg(url, { size: 1024, margin: 4 }); const img = new Image(); img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg); await img.decode();
    const c = h('canvas', { width: 1024, height: 1024 }); c.getContext('2d').drawImage(img, 0, 0); const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function poster(kit, url) {
    const set = S.data.setup; const root = h('div', { class: 'sx-poster' }, h('p', { class: 'sx-kicker', text: kit.name }), h('h2', { text: set.org }), h('p', { class: 'sx-poster-sub', text: kit.id === 'restaurante' ? 'Aponte a câmera e veja o cardápio' : kit.id === 'imoveis' ? 'Aponte a câmera e veja o imóvel' : 'Aponte a câmera e conheça nossos produtos e serviços' }), qrBlock(url), h('p', { class: 'sx-poster-url', text: url.replace(/^https?:\/\//, '') }));
    root.querySelector('svg').setAttribute('width', '320'); root.querySelector('svg').setAttribute('height', '320'); return root;
  }

  P.vitrine = (ctx) => gate(ctx, async (kit) => {
    let vs = { published: false, leads: 0, views: 0 }; try { vs = await api('GET', '/api/vitrine/status'); } catch { /* offline */ }
    const set = S.data.setup; const url = vs.published ? `${origin()}/v/${vs.slug}` : '';
    const org = h('input', { class: 'input', maxlength: 80, value: set.org || '' }), wa = h('input', { class: 'input', maxlength: 30, value: set.wa || '', placeholder: '(85) 99999-9999', inputmode: 'tel' });
    const slug = h('input', { class: 'input', maxlength: 40, value: set.slug || slugify(set.org), autocapitalize: 'none', spellcheck: 'false' }); const slugNote = h('small', { class: 'muted', text: '' });
    const city = h('input', { class: 'input', maxlength: 60, value: set.city || '' }), ig = h('input', { class: 'input', maxlength: 40, value: set.ig || '', placeholder: 'seuinstagram' }), addr = h('input', { class: 'input', maxlength: 120, value: set.addr || '' });
    const about = h('textarea', { class: 'textarea', rows: 3, maxlength: 600, placeholder: 'Uma frase forte sobre o seu negócio. Ela vira o título da vitrine.' }); about.value = set.about || '';
    let accent = set.accent || 'orange'; const dots = h('div', { class: 'sx-accents', role: 'radiogroup', 'aria-label': 'Cor da vitrine' });
    const paintDots = () => dots.replaceChildren(...ACCENTS.map((a) => { const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(a === accent), 'aria-label': ACCENT_NAME[a], title: ACCENT_NAME[a], class: 'sx-accent' + (a === accent ? ' on' : ''), onclick: () => { accent = a; paintDots(); } }); b.style.setProperty('--c', ACCENT_HEX[a]); return b; }));
    paintDots();
    let timer; slug.addEventListener('input', () => { slug.value = slugify(slug.value); clearTimeout(timer); slugNote.className = 'muted'; timer = setTimeout(async () => { if (!validSlug(slug.value)) { slugNote.textContent = 'Use de 3 a 40 letras, números ou hífens.'; return; } try { const r = await api('GET', '/api/vitrine/slug?s=' + encodeURIComponent(slug.value)); slugNote.textContent = r.ok ? 'Disponível.' : 'Já está em uso. Tente outro.'; } catch { slugNote.textContent = ''; } }, 350); });
    const msg = h('p', { class: 'error-text', role: 'alert' });
    const saveProfile = () => { if (!validSlug(slug.value)) { msg.textContent = 'O endereço precisa ter de 3 a 40 letras, números ou hífens.'; return false; } setup({ org: org.value.trim(), wa: wa.value.trim(), slug: slug.value, city: city.value.trim(), ig: ig.value.trim().replace(/^@/, ''), addr: addr.value.trim(), about: about.value.trim(), accent }); return true; };
    const publish = async (e) => {
      msg.textContent = ''; if (!saveProfile()) return;
      await busy(e.currentTarget, async () => { try { await S.flush(); const r = await api('POST', '/api/vitrine/publish', {}); toast(`Vitrine publicada com ${r.items} ${r.items === 1 ? 'item' : 'itens'}.`); ctx.rerender(); } catch (err) { msg.textContent = err.message; } });
    };
    const hasItems = S.data.catalog.some((i) => i.pub !== false);
    const live = vs.published ? h('section', { class: 'sx-card sx-live' }, h('div', { class: 'sx-live-main' }, h('span', { class: 'sx-pill on', text: 'No ar' }), h('a', { class: 'sx-url', href: url, target: '_blank', rel: 'noopener', text: url.replace(/^https?:\/\//, '') }),
      h('div', { class: 'sx-live-actions' }, L.btn('Copiar link', { ico: 'copy', kind: 'primary', onclick: () => copy(url, 'Link copiado.') }), L.btn('Abrir', { ico: 'external-link', onclick: () => window.open(url, '_blank', 'noopener') }), L.btn('WhatsApp', { ico: 'message-circle', onclick: () => window.open('https://wa.me/?text=' + encodeURIComponent(`Conheça ${set.org}: ${url}`), '_blank', 'noopener') })),
      h('dl', { class: 'sx-stats' }, h('div', {}, h('dt', { text: 'Visitas' }), h('dd', { text: String(vs.views) })), h('div', {}, h('dt', { text: 'Itens' }), h('dd', { text: String(vs.items) })), h('div', {}, h('dt', { text: 'Contatos novos' }), h('dd', { text: String(vs.leads) })))),
      h('div', { class: 'sx-live-qr' }, qrBlock(url), h('div', { class: 'sx-qr-actions' }, L.btn('Baixar QR', { ico: 'download', small: true, onclick: () => qrPng(url, 'qrcode-' + vs.slug + '.png') }), L.btn('Cartaz', { ico: 'file', small: true, onclick: () => { modal({ title: 'Cartaz para imprimir', body: poster(kit, url), actions: [(c) => h('button', { class: 'btn btn-ghost', type: 'button', text: 'Fechar', onclick: () => c(null) }), () => h('button', { class: 'btn btn-primary', type: 'button', text: 'Imprimir', onclick: () => { document.body.classList.add('print-poster'); window.print(); setTimeout(() => document.body.classList.remove('print-poster'), 500); } })] }); } })))) : null;
    return page('Vitrine online', 'Uma página pública sua, com link, QR Code e botão de WhatsApp.', [vs.published ? L.btn('Tirar do ar', { onclick: async () => { if (await confirmBox('Tirar do ar', 'O link deixa de funcionar até você publicar de novo.', 'Tirar do ar')) { await api('POST', '/api/vitrine/unpublish', {}); toast('Vitrine fora do ar.'); ctx.rerender(); } } }) : null],
      live, !hasItems ? h('p', { class: 'callout', text: `Marque ao menos um item do catálogo para mostrar na vitrine. ` }, h('a', { class: 'link', href: '#/catalogo', text: 'Abrir catálogo' })) : null,
      h('section', { class: 'sx-card' }, h('header', {}, h('h2', { text: 'Dados da vitrine' })),
        h('div', { class: 'form-grid sx-form' }, field('Nome do negócio', org), field('WhatsApp (recebe os contatos)', wa), (() => { const x = field('Endereço da página', slug); x.append(h('small', { class: 'muted', text: origin().replace(/^https?:\/\//, '') + '/v/' }), slugNote); return x; })(), field('Cidade', city), field('Instagram', ig), field('Endereço do local', addr), (() => { const x = field('Frase de apresentação', about); x.classList.add('span-2'); return x; })(), (() => { const x = field('Cor', dots); x.classList.add('span-2'); return x; })(), msg),
        h('div', { class: 'sx-gen' }, L.btn(vs.published ? 'Salvar e atualizar vitrine' : 'Publicar vitrine', { kind: 'primary', ico: 'globe', onclick: publish }), L.btn('Só salvar dados', { onclick: () => { msg.textContent = ''; if (saveProfile()) toast('Dados salvos.'); } }))),
      h('p', { class: 'muted sx-foot-note', text: 'Os contatos enviados pelo formulário da vitrine entram sozinhos no seu funil de clientes.' }));
  });
})();
