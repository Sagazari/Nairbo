/* Importar extrato bancário (CSV/OFX): Nubank, Mercado Pago, Inter, C6, Itaú e qualquer banco que exporte esses formatos. */
(function () {
  const { h, icon, toast, api } = UI;
  const L = window.Lib; const P = (window.Pages = window.Pages || {});
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  function num(v) {
    let s = String(v ?? '').replace(/[R$\s]/g, '').replace(/\u2212/g, '-'); if (!s) return NaN;
    const neg = /^\(.*\)$/.test(s) || s.startsWith('-'); s = s.replace(/[()\-+]/g, '');
    if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (s.includes(',')) s = s.replace(',', '.');
    const n = parseFloat(s); return Number.isFinite(n) ? (neg ? -n : n) : NaN;
  }
  function day(v) {
    const s = String(v || '').trim(); let m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) return `${m[1]}-${m[2]}-${m[3]}`;
    if ((m = /^(\d{2})[\/.-](\d{2})[\/.-](\d{4})/.exec(s))) return `${m[3]}-${m[2]}-${m[1]}`;
    if ((m = /^(\d{4})(\d{2})(\d{2})/.exec(s))) return `${m[1]}-${m[2]}-${m[3]}`;
    return '';
  }
  function csvRows(text) {
    const first = text.split(/\r?\n/).find((l) => l.trim()) || ''; const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : (first.includes('\t') ? '\t' : ',');
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true; else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((x) => x.trim())) rows.push(row); row = []; }
      else cell += c;
    }
    row.push(cell); if (row.some((x) => x.trim())) rows.push(row); return rows;
  }
  function fromCsv(text) {
    const rows = csvRows(text); if (rows.length < 2) return [];
    const head = rows[0].map(norm); const find = (...keys) => head.findIndex((c) => keys.some((k) => c === k || c.includes(k)));
    const iDate = find('data', 'date', 'release_date'); const iAmt = find('valor', 'amount', 'net_amount', 'transaction_net_amount');
    const iDesc = find('descricao', 'description', 'title', 'historico', 'memo', 'transaction_type', 'lancamento', 'estabelecimento'); const iCat = find('categoria', 'category');
    if (iDate < 0 || iAmt < 0) return [];
    const card = head.includes('title') && head.includes('amount') && !head.some((c) => c.includes('saldo') || c.includes('balance')); // fatura do cartão Nubank: positivo = compra
    return rows.slice(1).map((r) => {
      const a = num(r[iAmt]); return { date: day(r[iDate]), description: String(r[iDesc >= 0 ? iDesc : iDate] || '').trim(), amount: card ? -a : a, category: iCat >= 0 ? String(r[iCat] || '').trim() : '' };
    }).filter((r) => r.date && Number.isFinite(r.amount) && r.amount !== 0);
  }
  function fromOfx(text) {
    const out = []; const blocks = text.split(/<STMTTRN>/i).slice(1);
    const tag = (b, t) => { const m = new RegExp('<' + t + '>([^<\\r\\n]*)', 'i').exec(b); return m ? m[1].trim() : ''; };
    for (const b of blocks) { const amount = num(tag(b, 'TRNAMT')); const date = day(tag(b, 'DTPOSTED')); const description = tag(b, 'MEMO') || tag(b, 'NAME'); if (date && Number.isFinite(amount) && amount !== 0) out.push({ date, description: description || 'Lançamento', amount, category: '' }); }
    return out;
  }
  const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  P.importar = async (ctx) => {
    const S = window.Store || {}; const wallets = ((S.data || {}).wallets || []).filter((w) => !w.archived);
    const root = h('div', { class: 'page narrow-page' });
    root.append(h('div', { class: 'page-head' }, h('div', {}, h('div', { class: 'eyebrow', text: 'FINANÇAS' }), h('h1', { text: 'Importar extrato' }), h('p', { class: 'muted', text: 'Traga os lançamentos do Nubank, Mercado Pago ou de qualquer banco. Lançamentos repetidos são ignorados automaticamente.' }))));
    const walletSel = h('select', { class: 'select' }, ...wallets.map((w) => h('option', { value: w.id, text: w.name })));
    const file = h('input', { type: 'file', accept: '.csv,.ofx,.txt,text/csv', hidden: true });
    const out = h('div', { class: 'stack' });
    const how = h('div', { class: 'panel' }, h('h2', { text: 'Como exportar' }),
      h('ul', { class: 'rows' },
        h('li', { class: 'row-col' }, h('b', { text: 'Nubank' }), h('span', { class: 'muted', text: 'App > Conta (ou Cartão) > Pedir extrato > formato CSV ou OFX.' })),
        h('li', { class: 'row-col' }, h('b', { text: 'Mercado Pago' }), h('span', { class: 'muted', text: 'App > Seu perfil > Relatórios (ou "Extrato") > exportar em CSV.' })),
        h('li', { class: 'row-col' }, h('b', { text: 'Outros bancos' }), h('span', { class: 'muted', text: 'Procure por "Exportar extrato" e escolha OFX (o mais completo) ou CSV.' }))));
    file.addEventListener('change', async () => {
      const f = file.files[0]; file.value = ''; if (!f) return;
      if (f.size > 4 * 1024 * 1024) return toast('O arquivo passa de 4 MB.', { error: true });
      const text = await f.text(); const rows = /<STMTTRN>/i.test(text) ? fromOfx(text) : fromCsv(text);
      if (!rows.length) return toast('Não reconheci esse arquivo. Use o CSV ou OFX exportado pelo banco.', { error: true });
      const inc = rows.filter((r) => r.amount > 0).reduce((s, r) => s + r.amount, 0), exp = rows.filter((r) => r.amount < 0).reduce((s, r) => s - r.amount, 0);
      const go = h('button', { class: 'btn btn-primary', type: 'button' }, 'Importar ' + rows.length + ' lançamentos');
      go.addEventListener('click', async () => {
        go.disabled = true;
        try {
          const r = await api('POST', '/api/finance/import', { walletId: walletSel.value, rows });
          toast(`${r.imported} importados${r.duplicates ? `, ${r.duplicates} já existiam` : ''}.`);
          if (window.Store && window.Store.load) await window.Store.load();
          out.replaceChildren(h('div', { class: 'callout', text: `Pronto: ${r.imported} novos lançamentos em "${r.wallet}". ${r.duplicates} repetidos e ${r.invalid} inválidos foram ignorados.` }), L.btn('Ver lançamentos', { kind: 'primary', onclick: () => { location.hash = '#/lancamentos'; } }));
        } catch (e) { toast(e.message, { error: true }); go.disabled = false; }
      });
      out.replaceChildren(h('div', { class: 'panel' }, h('h2', { text: f.name }), h('p', { class: 'muted', text: `${rows.length} linhas · entradas ${brl(inc)} · saídas ${brl(exp)}` }),
        h('ul', { class: 'rows' }, ...rows.slice(0, 6).map((r) => h('li', { class: 'row-line' }, h('div', { class: 'grow' }, h('b', { text: r.description.slice(0, 60) }), h('small', { class: 'muted', text: r.date })), h('b', { text: brl(r.amount) })))), rows.length > 6 ? h('p', { class: 'muted', text: '… e mais ' + (rows.length - 6) + '.' }) : null, go));
    });
    if (!wallets.length) { root.append(L.emptyState('wallet', 'Crie uma carteira primeiro', 'Os lançamentos importados precisam de uma carteira de destino.', L.btn('Criar carteira', { kind: 'primary', onclick: () => { location.hash = '#/carteiras'; } }))); return root; }
    root.append(h('div', { class: 'panel' }, h('div', { class: 'field' }, h('span', { class: 'label', text: 'Carteira de destino' }), walletSel), L.btn('Escolher arquivo', { kind: 'primary', ico: 'plus', onclick: () => file.click() }), file), out, how);
    return root;
  };
})();
