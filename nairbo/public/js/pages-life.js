/* Rotina: tarefas, notas, hábitos, lista de compras e foco (pomodoro, cronômetro, temporizador). */
(function () {
  const { h, icon, confirmBox, toast } = UI; const F = NB; const S = window.Store; const L = window.Lib;
  const Pages = (window.Pages = window.Pages || {});
  const money = (c) => S.money(c);

  // ---------- Tarefas ----------
  let taskFilter = 'open';
  const PRIO = { high: ['Alta', 'neg'], mid: ['Média', 'warn'], low: ['Baixa', ''] };
  async function editTask(t, ctx) {
    const v = await L.formModal({ title: 'Editar tarefa', remove: {}, fields: [
      { name: 'text', label: 'Tarefa', required: true, value: t.text, max: 200 },
      { name: 'prio', label: 'Prioridade', type: 'select', options: [['high', 'Alta'], ['mid', 'Média'], ['low', 'Baixa']], value: t.prio, half: true },
      { name: 'due', label: 'Prazo (opcional)', type: 'date', value: t.due || '', half: true },
    ] });
    if (!v) return; if (v.__remove) S.remove('tasks', t.id); else { const n = { ...t, text: v.text, prio: v.prio }; if (v.due) n.due = v.due; else delete n.due; S.upsert('tasks', n); } ctx.rerender();
  }
  Pages.tarefas = (ctx) => {
    const root = h('div', { class: 'page' }); const today = F.today();
    root.append(L.pageHeader('Tarefas', 'O que precisa ser feito.'));
    const text = h('input', { class: 'input', type: 'text', maxlength: 200, placeholder: 'Nova tarefa e Enter', 'aria-label': 'Nova tarefa' });
    const prio = h('select', { class: 'select', 'aria-label': 'Prioridade' }, ['mid', 'high', 'low'].map((p) => h('option', { value: p, text: PRIO[p][0] })));
    const due = h('input', { class: 'input', type: 'date', 'aria-label': 'Prazo' });
    const add = () => { const v = text.value.trim(); if (!v) return; const it = { id: F.uid(), text: v, done: false, prio: prio.value }; if (due.value) it.due = due.value; S.upsert('tasks', it); ctx.rerender(); setTimeout(() => document.querySelector('input[aria-label="Nova tarefa"]')?.focus(), 0); };
    text.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    root.append(h('div', { class: 'quick-add' }, text, prio, due, L.btn('Adicionar', { kind: 'primary', ico: 'plus', onclick: add })));
    root.append(L.segmented([['open', 'Pendentes'], ['today', 'Hoje'], ['done', 'Concluídas'], ['all', 'Todas']], taskFilter, (v) => { taskFilter = v; ctx.rerender(); }));
    const order = { high: 0, mid: 1, low: 2 };
    const list = S.data.tasks.filter((t) => taskFilter === 'all' || (taskFilter === 'done' ? t.done : taskFilter === 'today' ? !t.done && t.due && t.due <= today : !t.done)).sort((a, b) => a.done - b.done || (a.due || '9999').localeCompare(b.due || '9999') || order[a.prio] - order[b.prio]);
    if (!list.length) { root.append(L.card(null, L.emptyState('tasks', taskFilter === 'done' ? 'Nada concluído ainda' : 'Tudo em dia', taskFilter === 'done' ? 'As tarefas concluídas aparecem aqui.' : 'Adicione uma tarefa acima.'))); return root; }
    root.append(L.card(null, h('ul', { class: 'rows' }, list.map((t) => {
      const c = h('input', { type: 'checkbox', 'aria-label': `Concluir ${t.text}` }); c.checked = t.done; c.addEventListener('change', () => { S.upsert('tasks', { ...t, done: c.checked }); ctx.rerender(); });
      const over = !t.done && t.due && t.due < today;
      return h('li', { class: 'row-line task' + (t.done ? ' done' : '') }, h('label', { class: 'check' }, c, h('span', { text: t.text })), h('div', { class: 'row-end' }, t.due ? h('span', { class: 'tag ' + (over ? 'neg' : ''), text: over ? `Atrasada (${F.fmtDate(t.due)})` : F.fmtDate(t.due) }) : null, h('span', { class: 'tag ' + PRIO[t.prio][1], text: PRIO[t.prio][0] }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Editar ${t.text}`, onclick: () => editTask(t, ctx) }, icon('edit'))));
    }))));
    const doneN = S.data.tasks.filter((t) => t.done).length;
    if (doneN) root.append(h('div', { class: 'center-text' }, L.btn(`Limpar ${doneN} concluída${doneN > 1 ? 's' : ''}`, { small: true, onclick: async () => { if (await confirmBox('Limpar concluídas', 'Remover todas as tarefas concluídas?', 'Limpar')) { S.data.tasks.filter((t) => t.done).forEach((t) => S.remove('tasks', t.id)); ctx.rerender(); } } })));
    return root;
  };

  // ---------- Notas ----------
  let noteQ = '';
  async function editNote(n, ctx) {
    const v = await L.formModal({ title: n ? 'Editar nota' : 'Nova nota', remove: n ? {} : null, fields: [{ name: 'title', label: 'Título', value: n ? n.title : '', max: 80 }, { name: 'body', label: 'Texto', type: 'textarea', value: n ? n.body : '', max: 10000 }], validate: (o) => (!o.title && !o.body ? 'Escreva um título ou um texto.' : '') });
    if (!v) return; if (v.__remove) { S.remove('notes', n.id); } else S.upsert('notes', { ...(n || {}), id: n && n.id, title: v.title, body: v.body }); ctx.rerender();
  }
  Pages.notas = (ctx) => {
    const root = h('div', { class: 'page' });
    root.append(L.pageHeader('Notas', 'Ideias, listas e lembretes.', [L.btn('Nova nota', { kind: 'primary', ico: 'plus', onclick: () => editNote(null, ctx) })]));
    const q = h('input', { class: 'input', type: 'search', placeholder: 'Buscar nas notas', 'aria-label': 'Buscar nas notas', value: noteQ });
    q.addEventListener('input', () => { noteQ = q.value; clearTimeout(q.t); q.t = setTimeout(() => { ctx.rerender(); const n = document.querySelector('input[aria-label="Buscar nas notas"]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); });
    root.append(q);
    const list = S.data.notes.filter((n) => !noteQ || (n.title + ' ' + n.body).toLowerCase().includes(noteQ.toLowerCase())).sort((a, b) => b.u - a.u);
    if (!list.length) { root.append(L.card(null, L.emptyState('note', noteQ ? 'Nada encontrado' : 'Nenhuma nota', noteQ ? 'Tente outra palavra.' : 'Anote o que não pode esquecer.', noteQ ? null : L.btn('Nova nota', { kind: 'primary', onclick: () => editNote(null, ctx) })))); return root; }
    const grid = h('div', { class: 'card-grid wide' });
    for (const n of list) grid.append(h('button', { class: 'panel note-card rip-host', type: 'button', onclick: () => editNote(n, ctx) }, h('b', { text: n.title || 'Sem título' }), h('p', { class: 'muted', text: n.body.slice(0, 180) }), h('span', { class: 'hint', text: 'Editada em ' + F.fmtDate(F.toISO(new Date(n.u))) })));
    root.append(grid); return root;
  };

  // ---------- Hábitos ----------
  Pages.habitos = (ctx) => {
    const root = h('div', { class: 'page' }); const today = F.today();
    root.append(L.pageHeader('Hábitos', 'Pequenas ações, todos os dias.', [L.btn('Novo hábito', { kind: 'primary', ico: 'plus', onclick: async () => { const v = await L.formModal({ title: 'Novo hábito', fields: [{ name: 'name', label: 'Nome', required: true, placeholder: 'Ex.: Beber 2 litros de água', max: 40 }] }); if (v) { S.upsert('habits', { id: F.uid(), name: v.name, days: [] }); ctx.rerender(); } } })]));
    if (!S.data.habits.length) { root.append(L.card(null, L.emptyState('habit', 'Nenhum hábito', 'Escolha um hábito e marque todo dia em que cumpri-lo. A sequência motiva.'))); return root; }
    const days = Array.from({ length: 7 }, (_, i) => F.addDays(today, i - 6));
    const streak = (hb) => { let n = 0, d = hb.days.includes(today) ? today : F.addDays(today, -1); while (hb.days.includes(d)) { n++; d = F.addDays(d, -1); } return n; };
    for (const hb of S.data.habits) {
      const set = new Set(hb.days); const last30 = Array.from({ length: 30 }, (_, i) => F.addDays(today, -i)).filter((d) => set.has(d)).length;
      const grid = h('div', { class: 'habit-days' }, days.map((d) => { const on = set.has(d); const b = h('button', { class: 'habit-day rip-host' + (on ? ' on' : '') + (d === today ? ' today' : ''), type: 'button', 'aria-pressed': String(on), 'aria-label': `${F.weekday(d)}, ${F.fmtDate(d)}`, onclick: () => { const nd = on ? hb.days.filter((x) => x !== d) : [...hb.days, d].slice(-800); S.upsert('habits', { ...hb, days: nd }); ctx.rerender(); } }, h('small', { text: F.weekday(d).slice(0, 3) }), on ? icon('check') : h('span', { text: F.fmtDate(d).slice(0, 2) })); return b; }));
      root.append(h('div', { class: 'panel' }, h('div', { class: 'row-line' }, h('b', { text: hb.name }), h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Excluir ${hb.name}`, onclick: async () => { if (await confirmBox('Excluir hábito', `Excluir "${hb.name}" e todo o histórico?`, 'Excluir', true)) { S.remove('habits', hb.id); ctx.rerender(); } } }, icon('trash'))), grid, h('p', { class: 'muted', text: `Sequência: ${streak(hb)} ${streak(hb) === 1 ? 'dia' : 'dias'} · ${last30} de 30 dias no último mês` })));
    }
    return root;
  };

  // ---------- Compras ----------
  Pages.compras = (ctx) => {
    const root = h('div', { class: 'page' });
    root.append(L.pageHeader('Lista de compras', 'Marque no mercado e veja o total.'));
    const text = h('input', { class: 'input', type: 'text', maxlength: 80, placeholder: 'Item e Enter', 'aria-label': 'Novo item' });
    const qty = h('input', { class: 'input narrow', type: 'number', min: 1, max: 999, value: 1, 'aria-label': 'Quantidade' });
    const price = h('input', { class: 'input narrow', type: 'text', inputmode: 'decimal', placeholder: 'Preço un.', 'aria-label': 'Preço unitário' });
    const add = () => { const v = text.value.trim(); if (!v) return; const it = { id: F.uid(), text: v, done: false, qty: Math.max(1, Math.min(999, parseInt(qty.value, 10) || 1)) }; const p = F.parseMoney(price.value); if (p && p > 0) it.price = p; S.upsert('shopping', it); ctx.rerender(); setTimeout(() => document.querySelector('input[aria-label="Novo item"]')?.focus(), 0); };
    text.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    root.append(h('div', { class: 'quick-add' }, text, qty, price, L.btn('Adicionar', { kind: 'primary', ico: 'plus', onclick: add })));
    const list = S.data.shopping.slice().sort((a, b) => a.done - b.done || b.u - a.u);
    if (!list.length) { root.append(L.card(null, L.emptyState('cart', 'Lista vazia', 'Adicione os itens que você precisa comprar.'))); return root; }
    const total = (arr) => arr.reduce((s, i) => s + (i.price || 0) * (i.qty || 1), 0);
    root.append(L.card(null, h('ul', { class: 'rows' }, list.map((i) => { const c = h('input', { type: 'checkbox', 'aria-label': `Marcar ${i.text}` }); c.checked = i.done; c.addEventListener('change', () => { S.upsert('shopping', { ...i, done: c.checked }); ctx.rerender(); }); return h('li', { class: 'row-line task' + (i.done ? ' done' : '') }, h('label', { class: 'check' }, c, h('span', { text: `${i.qty > 1 ? i.qty + 'x ' : ''}${i.text}` })), h('div', { class: 'row-end' }, i.price ? h('span', { class: 'money muted', text: money(i.price * (i.qty || 1)) }) : null, h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Remover ${i.text}`, onclick: () => { S.remove('shopping', i.id); ctx.rerender(); } }, icon('x')))); }))));
    root.append(h('div', { class: 'sumbar' }, h('span', {}, 'Total estimado ', h('b', { class: 'money', text: money(total(list)) })), h('span', {}, 'Falta comprar ', h('b', { class: 'money', text: money(total(list.filter((i) => !i.done))) }))));
    const txt = () => list.filter((i) => !i.done).map((i) => `- ${i.qty > 1 ? i.qty + 'x ' : ''}${i.text}`).join('\n');
    root.append(h('div', { class: 'row-line gap center-row' }, L.btn('Copiar lista', { ico: 'copy', onclick: () => L.copy('Lista de compras\n' + txt()) }), navigator.share ? L.btn('Compartilhar', { ico: 'share', onclick: () => navigator.share({ title: 'Lista de compras', text: txt() }).catch(() => {}) }) : null, list.some((i) => i.done) ? L.btn('Limpar marcados', { onclick: () => { list.filter((i) => i.done).forEach((i) => S.remove('shopping', i.id)); ctx.rerender(); } }) : null));
    return root;
  };

  // ---------- Foco ----------
  let focusTab = 'pomodoro'; const timers = { pomodoro: { mode: 'work', left: 25 * 60, running: false, end: 0, work: 25, rest: 5, done: 0 }, countdown: { left: 5 * 60, total: 5 * 60, running: false, end: 0 }, stopwatch: { ms: 0, running: false, start: 0, laps: [] } };
  let tick = null;
  const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const hms = (ms) => { const t = Math.floor(ms / 10); const cs = t % 100, s = Math.floor(t / 100) % 60, m = Math.floor(t / 6000); return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(cs).padStart(2, '0')}`; };
  function beep() { try { const ac = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.25, 0.5].forEach((d) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(ac.destination); o.start(ac.currentTime + d); o.stop(ac.currentTime + d + 0.15); }); } catch { /* sem áudio */ } }
  Pages.foco = (ctx) => {
    const root = h('div', { class: 'page narrow-page' }); root.append(L.pageHeader('Foco', 'Pomodoro, cronômetro e temporizador.'));
    root.append(L.segmented([['pomodoro', 'Pomodoro'], ['stopwatch', 'Cronômetro'], ['countdown', 'Temporizador']], focusTab, (v) => { focusTab = v; ctx.rerender(); }));
    const display = h('div', { class: 'clock money', 'aria-live': 'off' }); const sub = h('p', { class: 'muted center-text' }); const controls = h('div', { class: 'row-line gap center-row' });
    const panel = h('div', { class: 'panel focus-panel' }, display, sub, controls); root.append(panel);
    const paint = () => {
      if (focusTab === 'pomodoro') { const p = timers.pomodoro; if (p.running) p.left = Math.max(0, Math.ceil((p.end - Date.now()) / 1000)); display.textContent = mmss(p.left); sub.textContent = (p.mode === 'work' ? 'Hora de focar' : 'Pausa') + ` · ${p.done} ciclo${p.done === 1 ? '' : 's'} concluído${p.done === 1 ? '' : 's'}`; document.title = p.running ? `${mmss(p.left)} · Nairbo` : 'Nairbo'; if (p.running && p.left === 0) { p.running = false; beep(); if (p.mode === 'work') { p.done++; p.mode = 'rest'; p.left = p.rest * 60; toast('Ciclo concluído. Hora da pausa!'); } else { p.mode = 'work'; p.left = p.work * 60; toast('Pausa terminou. Vamos focar?'); } ctx.rerender(); } }
      else if (focusTab === 'countdown') { const c = timers.countdown; if (c.running) c.left = Math.max(0, Math.ceil((c.end - Date.now()) / 1000)); display.textContent = mmss(c.left); sub.textContent = c.running ? 'Contando' : c.left === 0 ? 'Tempo esgotado' : 'Pronto'; document.title = c.running ? `${mmss(c.left)} · Nairbo` : 'Nairbo'; if (c.running && c.left === 0) { c.running = false; beep(); toast('O tempo acabou!'); ctx.rerender(); } }
      else { const w = timers.stopwatch; const ms = w.ms + (w.running ? Date.now() - w.start : 0); display.textContent = hms(ms); sub.textContent = w.laps.length ? `${w.laps.length} volta${w.laps.length > 1 ? 's' : ''}` : ''; }
    };
    const startStop = (o, onStart) => L.btn(o.running ? 'Pausar' : 'Iniciar', { kind: 'primary', ico: o.running ? 'pause' : 'play', onclick: () => { if (!o.running) onStart(); else o.running = false; ctx.rerender(); } });
    if (focusTab === 'pomodoro') {
      const p = timers.pomodoro; controls.append(startStop(p, () => { p.running = true; p.end = Date.now() + p.left * 1000; }), L.btn('Reiniciar', { ico: 'reset', onclick: () => { p.running = false; p.mode = 'work'; p.left = p.work * 60; ctx.rerender(); } }));
      root.append(h('div', { class: 'panel row-line gap' }, h('label', { class: 'field' }, h('span', { class: 'label', text: 'Foco (min)' }), (() => { const i = h('input', { class: 'input narrow', type: 'number', min: 1, max: 120, value: p.work }); i.addEventListener('change', () => { p.work = Math.max(1, Math.min(120, parseInt(i.value, 10) || 25)); if (!p.running && p.mode === 'work') p.left = p.work * 60; ctx.rerender(); }); return i; })()), h('label', { class: 'field' }, h('span', { class: 'label', text: 'Pausa (min)' }), (() => { const i = h('input', { class: 'input narrow', type: 'number', min: 1, max: 60, value: p.rest }); i.addEventListener('change', () => { p.rest = Math.max(1, Math.min(60, parseInt(i.value, 10) || 5)); if (!p.running && p.mode === 'rest') p.left = p.rest * 60; ctx.rerender(); }); return i; })())));
    } else if (focusTab === 'countdown') {
      const c = timers.countdown; controls.append(startStop(c, () => { if (c.left === 0) c.left = c.total; c.running = true; c.end = Date.now() + c.left * 1000; }), L.btn('Reiniciar', { ico: 'reset', onclick: () => { c.running = false; c.left = c.total; ctx.rerender(); } }));
      root.append(h('div', { class: 'panel row-line gap wrap' }, [1, 3, 5, 10, 15, 30].map((m) => L.btn(`${m} min`, { small: true, onclick: () => { c.running = false; c.total = c.left = m * 60; ctx.rerender(); } }))));
    } else {
      const w = timers.stopwatch; controls.append(startStop(w, () => { w.running = true; w.start = Date.now(); }), L.btn('Volta', { ico: 'flag', onclick: () => { if (w.running) { w.laps.unshift(w.ms + Date.now() - w.start); ctx.rerender(); } } }), L.btn('Zerar', { ico: 'reset', onclick: () => { w.running = false; w.ms = 0; w.laps = []; ctx.rerender(); } }));
      if (w.laps.length) root.append(L.card('Voltas', h('ol', { class: 'rows' }, w.laps.map((l, i) => h('li', { class: 'row-line' }, h('span', { text: `Volta ${w.laps.length - i}` }), h('b', { class: 'money', text: hms(l) }))))));
    }
    paint(); clearInterval(tick); tick = setInterval(() => { if (!document.body.contains(display)) { clearInterval(tick); return; } paint(); }, focusTab === 'stopwatch' ? 50 : 250);
    return root;
  };
  // Ao pausar o cronômetro, soma o tempo decorrido. Feito aqui para manter o handler simples.
  const origStart = timers.stopwatch;
  Object.defineProperty(origStart, 'running', { get() { return this._r || false; }, set(v) { if (!v && this._r) this.ms += Date.now() - this.start; this._r = v; } });
})();
