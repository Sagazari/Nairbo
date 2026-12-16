/* Peças de tela do app: cabeçalho de página, cartões, formulários em janela, gráficos. */
(function () {
  const { h, svg, icon, modal, field, busy } = UI; const F = NB;
  const S = () => window.Store;

  const pageHeader = (title, sub, actions) => h('div', { class: 'page-head' }, h('div', {}, h('h1', { text: title }), sub ? h('p', { class: 'muted', text: sub }) : null), h('div', { class: 'page-actions' }, actions));
  const card = (title, body, { actions, cls } = {}) => h('section', { class: 'panel ' + (cls || '') }, (title || actions) ? h('header', { class: 'panel-head' }, title ? h('h2', { text: title }) : h('span'), actions ? h('div', { class: 'panel-actions' }, actions) : null) : null, body);
  const emptyState = (ico, title, text, action) => h('div', { class: 'empty-state' }, h('span', { class: 'empty-ico' }, icon(ico)), h('h3', { text: title }), h('p', { class: 'muted', text }), action || null);
  const btn = (label, { kind = 'ghost', ico, onclick, small, type = 'button' } = {}) => h('button', { class: `btn btn-${kind}${small ? ' btn-sm' : ''}`, type, onclick }, ico ? icon(ico) : null, label);
  const progress = (pct, tone) => { const b = h('i'); b.style.width = Math.max(0, Math.min(100, pct)) + '%'; return h('div', { class: 'bar' + (tone ? ' ' + tone : ''), role: 'progressbar', 'aria-valuenow': String(Math.round(pct)), 'aria-valuemin': '0', 'aria-valuemax': '100' }, b); };
  function segmented(options, value, onChange) {
    const wrap = h('div', { class: 'segmented', role: 'tablist' });
    for (const [v, label] of options) wrap.append(h('button', { type: 'button', role: 'tab', 'aria-selected': String(v === value), text: label, onclick: () => onChange(v) }));
    return wrap;
  }
  function monthPicker(key, onChange) {
    const maxKey = F.addMonthsKey(F.today().slice(0, 7), 24);
    return h('div', { class: 'month-picker' },
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Mês anterior', onclick: () => onChange(F.addMonthsKey(key, -1)) }, icon('left')),
      h('strong', { text: F.monthLabel(key) }),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Próximo mês', onclick: () => key < maxKey && onChange(F.addMonthsKey(key, 1)) }, icon('chevron')));
  }

  // Formulário em janela. fields: [{name,label,type,options,value,required,hint,placeholder,half}]
  function formModal({ title, fields, submit = 'Salvar', remove, validate, onChange }) {
    const inputs = {}; const err = h('p', { class: 'error-text', role: 'alert' });
    const body = h('form', { class: 'form-grid', novalidate: true });
    for (const f of fields) {
      let el;
      if (f.type === 'select') { el = h('select', { class: 'select' }); for (const [v, l] of f.options) { const o = h('option', { value: v, text: l }); if (v === f.value) o.selected = true; el.append(o); } }
      else if (f.type === 'textarea') el = h('textarea', { class: 'textarea', maxlength: f.max || 10000, placeholder: f.placeholder, value: f.value || '' });
      else if (f.type === 'checkbox') { el = h('input', { type: 'checkbox' }); el.checked = Boolean(f.value); }
      else if (f.type === 'date') el = h('input', { class: 'input', type: 'date', value: f.value || '' });
      else el = h('input', { class: 'input', type: 'text', inputmode: f.type === 'money' || f.type === 'number' ? 'decimal' : undefined, maxlength: f.max || 80, placeholder: f.placeholder, value: f.type === 'money' && f.value != null && f.value !== '' ? (f.value / 100).toFixed(2).replace('.', ',') : (f.value ?? ''), autocomplete: 'off' });
      inputs[f.name] = el;
      if (f.type === 'checkbox') { const lab = h('label', { class: 'check' }, el, h('span', { text: f.label })); lab.className += ' span-2'; body.append(lab); continue; }
      const fe = field(f.label, el, f.hint); if (!f.half) fe.classList.add('span-2'); if (f.hidden) fe.hidden = true; body.append(fe); f.el = fe;
    }
    body.append(err);
    if (onChange) { const run = () => onChange(inputs, fields); body.addEventListener('change', run); body.addEventListener('input', run); run(); }
    function read() {
      const out = {};
      for (const f of fields) {
        const el = inputs[f.name]; let v = f.type === 'checkbox' ? el.checked : el.value.trim();
        if (f.type === 'money') { v = v === '' ? null : F.parseMoney(v); if (v !== null && f.positive !== false && v < 0) v = null; }
        else if (f.type === 'number') v = v === '' ? null : Number(String(v).replace(',', '.'));
        if (f.required && (v === '' || v === null || Number.isNaN(v))) return { error: `Preencha: ${f.label}.` };
        if (f.type === 'money' && inputs[f.name].value.trim() !== '' && v === null) return { error: `Valor inválido em ${f.label}.` };
        out[f.name] = v;
      }
      if (validate) { const e = validate(out); if (e) return { error: e }; }
      return { values: out };
    }
    return new Promise((resolve) => {
      modal({
        title, body, actions: [
          ...(remove ? [(c) => h('button', { class: 'btn btn-danger', type: 'button', text: remove.label || 'Excluir', onclick: () => c({ __remove: true }) })] : []),
          (c) => h('button', { class: 'btn btn-ghost', type: 'button', text: 'Cancelar', onclick: () => c(null) }),
          (c) => { const b = h('button', { class: 'btn btn-primary', type: 'submit', text: submit }); b.addEventListener('click', (e) => { e.preventDefault(); const r = read(); if (r.error) { err.textContent = r.error; return; } c(r.values); }); return b; },
        ], onOpen: (dlg, close) => { body.addEventListener('submit', (e) => { e.preventDefault(); const r = read(); if (r.error) { err.textContent = r.error; return; } close(r.values); }); },
      }).then(resolve);
    });
  }

  // ----- gráficos em SVG -----
  function barChart(series, { height = 160, fmt = (v) => String(v) } = {}) {
    // series: [{label, values:[a,b], colors:[...]}]. Barras agrupadas.
    const W = 560, H = height, pad = { l: 8, r: 8, t: 12, b: 26 };
    const max = Math.max(1, ...series.flatMap((s) => s.values)); const gw = (W - pad.l - pad.r) / series.length;
    const n = series[0] ? series[0].values.length : 1; const bw = Math.min(26, (gw - 10) / n);
    const root = svg('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Gráfico de barras' });
    root.append(svg('line', { x1: pad.l, x2: W - pad.r, y1: H - pad.b, y2: H - pad.b, class: 'axis' }));
    series.forEach((s, i) => {
      const cx = pad.l + gw * i + gw / 2;
      s.values.forEach((v, j) => {
        const bh = ((H - pad.t - pad.b) * v) / max; const x = cx - (n * bw + (n - 1) * 3) / 2 + j * (bw + 3);
        const r = svg('rect', { x, y: H - pad.b - bh, width: bw, height: Math.max(v > 0 ? 2 : 0, bh), rx: 4, class: 'bar-' + (s.colors ? s.colors[j] : j) });
        r.append(svg('title', {}, `${s.label}: ${fmt(v)}`)); root.append(r);
      });
      const t = svg('text', { x: cx, y: H - 8, 'text-anchor': 'middle', class: 'axis-label' }); t.textContent = s.label; root.append(t);
    });
    return root;
  }
  const PALETTE = ['#ff7416', '#2f6fed', '#1f9d55', '#8a4fd6', '#d64545', '#139a9a', '#c99a14', '#e0559c', '#6b7280', '#a16207'];
  function donut(items, { size = 180, center } = {}) {
    // items: [{label, value}]
    const total = items.reduce((s, i) => s + i.value, 0) || 1; const r = 70, c = 2 * Math.PI * r;
    const root = svg('svg', { class: 'donut', viewBox: '0 0 200 200', width: size, height: size, role: 'img', 'aria-label': 'Gráfico de pizza por categoria' });
    root.append(svg('circle', { cx: 100, cy: 100, r, fill: 'none', 'stroke-width': 28, class: 'donut-bg' }));
    let off = 0;
    items.forEach((it, i) => {
      const len = (it.value / total) * c; const seg = svg('circle', { cx: 100, cy: 100, r, fill: 'none', 'stroke-width': 28, stroke: PALETTE[i % PALETTE.length], 'stroke-dasharray': `${Math.max(0, len - 1.5)} ${c}`, 'stroke-dashoffset': -off, transform: 'rotate(-90 100 100)' });
      seg.append(svg('title', {}, `${it.label}: ${Math.round((it.value / total) * 100)}%`)); root.append(seg); off += len;
    });
    if (center) { const t = svg('text', { x: 100, y: 106, 'text-anchor': 'middle', class: 'donut-center' }); t.textContent = center; root.append(t); }
    return root;
  }
  const legendColor = (i) => PALETTE[i % PALETTE.length];

  function download(name, text, type = 'text/plain') {
    if (UI.native) { // o app Android grava direto na pasta Downloads
      const bytes = new TextEncoder().encode(text); let bin = '';
      for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
      UI.native.postMessage(JSON.stringify({ type: 'save', name, mime: type, data: btoa(bin) })); return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' })); const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function copy(text) { try { await navigator.clipboard.writeText(text); UI.toast('Copiado.'); } catch { UI.toast('Não consegui copiar. Selecione e copie manualmente.', { error: true }); } }
  const walletOptions = (includeAll) => [...(includeAll ? [['', 'Todas as carteiras']] : []), ...S().wallets().map((w) => [w.id, w.name])];
  const colorDot = (color) => { const d = h('i', { class: 'dot' }); d.style.background = S().COLORS[color] || '#888'; return d; };

  window.Lib = { pageHeader, card, emptyState, btn, progress, segmented, monthPicker, formModal, barChart, donut, legendColor, download, copy, walletOptions, colorDot };
})();
