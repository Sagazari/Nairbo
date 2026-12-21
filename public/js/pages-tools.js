/* Ferramentas do dia a dia. Os cálculos ficam em calc.js; aqui só a interface. */
(function () {
  const { h, icon, toast } = UI; const F = NB; const C = NB; const S = window.Store; const L = window.Lib;
  const Pages = (window.Pages = window.Pages || {});
  const fmt = (n, d = 2) => F.fmtNum(n, d); const brl = (n) => F.fmtMoney(Math.round(n * 100));
  const num = (s) => { const v = parseFloat(String(s).replace(/\./g, (m, i, str) => (str.includes(',') ? '' : m)).replace(',', '.')); return Number.isFinite(v) ? v : null; };

  // Monta um formulário que recalcula ao digitar. compute(valores) devolve um nó, texto ou null.
  function tool(fields, compute, { note } = {}) {
    const out = h('div', { class: 'tool-out', 'aria-live': 'polite' }); const inputs = {}; const form = h('div', { class: 'form-grid' });
    for (const f of fields) {
      let el;
      if (f.type === 'select') { el = h('select', { class: 'select' }); for (const [v, l] of f.options) { const o = h('option', { value: v, text: l }); if (String(v) === String(f.value)) o.selected = true; el.append(o); } }
      else if (f.type === 'date') el = h('input', { class: 'input', type: 'date', value: f.value || '' });
      else if (f.type === 'checkbox') { el = h('input', { type: 'checkbox' }); el.checked = Boolean(f.value); const lab = h('label', { class: 'check span-2' }, el, h('span', { text: f.label })); inputs[f.name] = el; form.append(lab); continue; }
      else el = h('input', { class: 'input', type: 'text', inputmode: f.type === 'text' ? undefined : 'decimal', value: f.value ?? '', placeholder: f.placeholder, autocomplete: 'off', maxlength: f.max || 40 });
      inputs[f.name] = el; const fe = UI.field(f.label, el, f.hint); if (!f.half) fe.classList.add('span-2'); form.append(fe);
    }
    const read = () => { const v = {}; for (const f of fields) { const el = inputs[f.name]; v[f.name] = f.type === 'checkbox' ? el.checked : f.type === 'money' ? F.parseMoney(el.value) : f.type === 'number' || f.type === 'percent' ? (el.value.trim() === '' ? null : num(el.value)) : el.value; } return v; };
    const run = () => { let r = null; try { r = compute(read()); } catch (e) { r = h('p', { class: 'error-text', text: e.message || 'Confira os valores.' }); } out.replaceChildren(...(r == null ? [h('p', { class: 'muted', text: 'Preencha os campos para ver o resultado.' })] : [typeof r === 'string' ? h('p', { text: r }) : r])); };
    form.addEventListener('input', run); form.addEventListener('change', run); run();
    return h('div', { class: 'tool-wrap' }, h('div', { class: 'panel' }, form), h('div', { class: 'panel result' }, out), note ? h('p', { class: 'hint', text: note }) : null);
  }
  const results = (rows, big) => h('div', { class: 'results' }, big ? h('div', { class: 'result-big' }, h('span', { class: 'muted', text: big[0] }), h('strong', { class: 'money', text: big[1] })) : null, h('dl', {}, rows.flatMap(([k, v, cls]) => [h('dt', { text: k }), h('dd', { class: 'money ' + (cls || ''), text: v })])));
  const need = (...vals) => vals.every((v) => v != null && !Number.isNaN(v));

  const TOOLS = [];
  const add = (id, title, desc, ic, render) => TOOLS.push({ id, title, desc, ic, render });

  add('calculadora', 'Calculadora', 'Contas com parênteses, porcentagem e potência.', 'calc', () => {
    const input = h('input', { class: 'input calc-input', type: 'text', inputmode: 'none', placeholder: '0', 'aria-label': 'Expressão', autocomplete: 'off', maxlength: 120 });
    const res = h('div', { class: 'calc-result money', 'aria-live': 'polite', text: ' ' }); const hist = h('ul', { class: 'rows calc-hist' });
    const history = []; const paint = () => hist.replaceChildren(...history.map((x) => h('li', { class: 'row-line' }, h('button', { class: 'link', type: 'button', text: x.expr, onclick: () => { input.value = x.expr; live(); } }), h('b', { class: 'money', text: '= ' + x.val }))));
    const show = (v) => fmt(v, 10);
    const live = () => { try { res.textContent = input.value.trim() ? '= ' + show(C.evaluate(input.value)) : ' '; res.classList.remove('neg'); } catch { res.textContent = ' '; } };
    const equals = () => { try { const v = C.evaluate(input.value); history.unshift({ expr: input.value, val: show(v) }); history.splice(10); input.value = String(v).replace('.', ','); res.textContent = ' '; paint(); } catch (e) { res.textContent = e.message; res.classList.add('neg'); } };
    input.addEventListener('input', live); input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); equals(); } });
    const keys = [['C', 'clear'], ['(', '('], [')', ')'], ['÷', '÷'], ['7', '7'], ['8', '8'], ['9', '9'], ['×', '×'], ['4', '4'], ['5', '5'], ['6', '6'], ['-', '-'], ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+'], ['0', '0'], [',', ','], ['⌫', 'back'], ['=', '=']];
    const pad = h('div', { class: 'keypad' }, keys.map(([label, k]) => h('button', { class: 'key rip-host' + (k === '=' ? ' accent' : /[÷×\-+%^]/.test(k) ? ' op' : ''), type: 'button', 'aria-label': { clear: 'Limpar', back: 'Apagar', '=': 'Resultado', '÷': 'Dividir', '×': 'Multiplicar', '-': 'Menos', '+': 'Mais' }[k] || label, text: label, onclick: () => { if (k === 'clear') input.value = ''; else if (k === 'back') input.value = input.value.slice(0, -1); else if (k === '=') return equals(); else input.value += k; input.focus(); live(); } })));
    return h('div', { class: 'tool-wrap narrow' }, h('div', { class: 'panel' }, input, res, pad, h('div', { class: 'row-line gap center-row' }, ['%', '^'].map((s) => L.btn(s === '%' ? 'Porcentagem %' : 'Potência ^', { small: true, onclick: () => { input.value += s; input.focus(); live(); } })))), history.length ? h('div', { class: 'panel' }, hist) : hist);
  });

  add('juros', 'Juros compostos', 'Quanto seu dinheiro rende com aportes mensais.', 'chart', () => tool([
    { name: 'p', label: 'Valor inicial', type: 'money', value: '1000,00', half: true }, { name: 'm', label: 'Aporte mensal', type: 'money', value: '200,00', half: true },
    { name: 'r', label: 'Taxa de juros (%)', type: 'percent', value: '10', half: true }, { name: 'per', label: 'Taxa por', type: 'select', options: [['year', 'Ano'], ['month', 'Mês']], value: 'year', half: true },
    { name: 't', label: 'Prazo', type: 'number', value: '5', half: true }, { name: 'u', label: 'Unidade', type: 'select', options: [['year', 'Anos'], ['month', 'Meses']], value: 'year', half: true },
  ], (v) => {
    if (!need(v.r, v.t) || v.t <= 0) return null; const months = Math.round(v.u === 'year' ? v.t * 12 : v.t); if (months < 1 || months > 1200) throw new Error('Use um prazo entre 1 mês e 100 anos.');
    const rate = v.per === 'year' ? C.annualToMonthly(v.r / 100) : v.r / 100; const r = C.compound({ principal: (v.p || 0) / 100, monthly: (v.m || 0) / 100, rate, months });
    const pts = []; const step = Math.max(1, Math.ceil(months / 10)); for (let m = step; m <= months; m += step) pts.push(r.series[m]); if (pts.at(-1).m !== months) pts.push(r.series[months]);
    return h('div', {}, results([['Total investido', brl(r.invested)], ['Juros ganhos', brl(r.interest), 'pos'], ['Taxa mensal equivalente', fmt(rate * 100, 4) + '%']], ['Valor final', brl(r.final)]), L.barChart(pts.map((x) => ({ label: months > 24 ? Math.round(x.m / 12) + 'a' : x.m + 'm', values: [x.invested, x.balance], colors: ['in', 'out'] })), { fmt: brl, height: 150 }), h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'dot out' }), 'Valor acumulado'), h('span', {}, h('i', { class: 'dot in' }), 'Investido')));
  }, { note: 'Simulação com taxa fixa e aporte no fim de cada mês. Não considera impostos, taxas nem inflação, e rentabilidade passada não garante resultado futuro.' }));

  add('meta', 'Quanto guardar por mês', 'Descubra o aporte para chegar à sua meta.', 'target', () => tool([
    { name: 'goal', label: 'Meta', type: 'money', value: '10000,00', half: true }, { name: 'p', label: 'Já tenho', type: 'money', value: '0', half: true },
    { name: 't', label: 'Prazo (meses)', type: 'number', value: '24', half: true }, { name: 'r', label: 'Rendimento (% ao ano)', type: 'percent', value: '8', half: true },
  ], (v) => {
    if (!need(v.goal, v.t) || v.t < 1) return null; const rate = C.annualToMonthly((v.r || 0) / 100); const m = C.monthlyForGoal({ target: v.goal / 100, principal: (v.p || 0) / 100, rate, months: Math.round(v.t) });
    const noRate = Math.max(0, (v.goal - (v.p || 0)) / 100 / Math.round(v.t));
    return results([['Sem rendimento seria', brl(noRate)], ['Você guarda no total', brl(m * Math.round(v.t) + (v.p || 0) / 100)]], ['Guarde por mês', brl(m)]);
  }, { note: 'Estimativa com rendimento constante e sem impostos.' }));

  add('financiamento', 'Financiamento', 'Simule parcelas Price ou SAC.', 'coin', () => {
    const t = tool([
      { name: 'a', label: 'Valor financiado', type: 'money', value: '30000,00', half: true }, { name: 'r', label: 'Juros (% ao mês)', type: 'percent', value: '1,5', half: true },
      { name: 'n', label: 'Parcelas', type: 'number', value: '36', half: true }, { name: 's', label: 'Sistema', type: 'select', options: [['price', 'Price (parcela fixa)'], ['sac', 'SAC (parcela cai)']], value: 'price', half: true },
    ], (v) => {
      if (!need(v.a, v.r, v.n) || v.a <= 0 || v.n < 1 || v.n > 480) return null; const l = C.loan({ amount: v.a / 100, rate: v.r / 100, months: Math.round(v.n), system: v.s });
      const rows = l.rows.slice(0, 12); const table = h('div', { class: 'table-scroll' }, h('table', { class: 'table' }, h('thead', {}, h('tr', {}, ['Parcela', 'Valor', 'Juros', 'Amortização', 'Saldo'].map((x) => h('th', { text: x })))), h('tbody', {}, rows.map((x) => h('tr', {}, [x.n, brl(x.payment), brl(x.interest), brl(x.amort), brl(x.balance)].map((c) => h('td', { class: 'money', text: String(c) })))))));
      return h('div', {}, results([['Primeira parcela', brl(l.first)], ['Última parcela', brl(l.last)], ['Total de juros', brl(l.totalInterest), 'neg'], ['Total pago', brl(l.total)]], [v.s === 'price' ? 'Parcela mensal' : 'Primeira parcela', brl(l.first)]), h('p', { class: 'hint', text: l.rows.length > 12 ? 'Mostrando as 12 primeiras parcelas.' : '' }), table);
    }, { note: 'Não inclui tarifas, seguros nem IOF. Confira o custo efetivo total (CET) com o banco.' });
    return t;
  });

  add('porcentagem', 'Porcentagem e desconto', 'Quanto é X%, variação, desconto e regra de três.', 'percent', () => {
    const wrap = h('div', { class: 'tool-grid' });
    const mini = (title, fields, compute) => wrap.append(h('div', {}, h('h3', { class: 'tool-sub', text: title }), tool(fields, compute)));
    mini('Quanto é X% de Y', [{ name: 'p', label: 'Porcentagem (%)', type: 'percent', half: true, value: '15' }, { name: 'v', label: 'Valor', type: 'number', half: true, value: '200' }], (v) => (need(v.p, v.v) ? results([], ['Resultado', fmt(C.percentOf(v.p, v.v), 4)]) : null));
    mini('X é quantos % de Y', [{ name: 'a', label: 'Parte', type: 'number', half: true, value: '50' }, { name: 'b', label: 'Total', type: 'number', half: true, value: '200' }], (v) => { if (!need(v.a, v.b)) return null; const r = C.whatPercent(v.a, v.b); if (r == null) throw new Error('O total não pode ser zero.'); return results([], ['Porcentagem', fmt(r, 4) + '%']); });
    mini('Variação percentual', [{ name: 'a', label: 'Valor antigo', type: 'number', half: true, value: '100' }, { name: 'b', label: 'Valor novo', type: 'number', half: true, value: '130' }], (v) => { if (!need(v.a, v.b)) return null; const r = C.change(v.a, v.b); if (r == null) throw new Error('O valor antigo não pode ser zero.'); return results([], [r >= 0 ? 'Aumento de' : 'Queda de', fmt(Math.abs(r), 4) + '%']); });
    mini('Desconto', [{ name: 'p', label: 'Preço', type: 'money', half: true, value: '250,00' }, { name: 'd', label: 'Desconto (%)', type: 'percent', half: true, value: '20' }], (v) => { if (!need(v.p, v.d)) return null; const r = C.discount(v.p / 100, v.d); return results([['Você economiza', brl(r.saved), 'pos']], ['Preço final', brl(r.final)]); });
    mini('Regra de três', [{ name: 'a', label: 'A', type: 'number', half: true, value: '2' }, { name: 'b', label: 'está para B', type: 'number', half: true, value: '10' }, { name: 'c', label: 'assim como C', type: 'number', half: true, value: '6' }], (v) => { if (!need(v.a, v.b, v.c)) return null; const r = C.ruleOfThree(v.a, v.b, v.c); if (r == null) throw new Error('A não pode ser zero.'); return results([], ['Então X é', fmt(r, 4)]); });
    return wrap;
  });

  add('dividir', 'Dividir a conta', 'Divida entre amigos, com gorjeta opcional.', 'receipt', () => tool([
    { name: 't', label: 'Total da conta', type: 'money', value: '240,00', half: true }, { name: 'n', label: 'Pessoas', type: 'number', value: '4', half: true }, { name: 'g', label: 'Gorjeta (%)', type: 'percent', value: '10' },
  ], (v) => { if (!need(v.t, v.n) || v.n < 1 || !Number.isInteger(v.n)) return null; const r = C.split({ total: v.t, people: v.n, tipPct: v.g || 0 }); return results([['Gorjeta', brl(r.tip / 100)], ['Total com gorjeta', brl(r.grand / 100)], ...(r.first !== r.each ? [['A primeira pessoa paga', brl(r.first / 100)]] : [])], ['Cada pessoa paga', brl(r.each / 100)]); }));

  add('combustivel', 'Álcool ou gasolina', 'Descubra qual compensa mais.', 'fuel', () => tool([
    { name: 'a', label: 'Preço do álcool (R$/L)', type: 'number', value: '4,19', half: true }, { name: 'g', label: 'Preço da gasolina (R$/L)', type: 'number', value: '5,89', half: true }, { name: 'k', label: 'Relação de consumo (%)', type: 'percent', value: '70', hint: 'O padrão é 70%: o álcool compensa se custar até 70% do preço da gasolina. Ajuste conforme o seu carro.' },
  ], (v) => { if (!need(v.a, v.g) || v.g <= 0) return null; const r = C.fuel(v.a, v.g, (v.k || 70) / 100); return results([['Álcool custa', fmt(r.ratio * 100, 1) + '% da gasolina'], ['Limite para compensar', brl(r.limit) + '/L']], ['Compensa abastecer com', r.best === 'alcool' ? 'Álcool' : 'Gasolina']); }));

  add('unidades', 'Conversor de unidades', 'Comprimento, massa, volume, temperatura e mais.', 'ruler', () => {
    const cats = { comprimento: 'Comprimento', massa: 'Massa', volume: 'Volume', area: 'Área', velocidade: 'Velocidade', dados: 'Dados', temperatura: 'Temperatura' };
    const unitsOf = (c) => (c === 'temperatura' ? ['C', 'F', 'K'] : Object.keys(C.UNITS[c]));
    const wrap = h('div', {}); let cat = 'comprimento';
    const draw = () => wrap.replaceChildren(L.segmented(Object.entries(cats), cat, (c) => { cat = c; draw(); }), tool([{ name: 'v', label: 'Valor', type: 'number', value: '1' }, { name: 'f', label: 'De', type: 'select', options: unitsOf(cat).map((u) => [u, u]), value: unitsOf(cat)[0], half: true }, { name: 't', label: 'Para', type: 'select', options: unitsOf(cat).map((u) => [u, u]), value: unitsOf(cat)[1], half: true }], (v) => { if (!need(v.v)) return null; const r = C.convertUnit(cat, v.f, v.t, v.v); return r == null ? null : results([], [`${fmt(v.v, 6)} ${v.f} =`, `${fmt(r, 8)} ${v.t}`]); }));
    draw(); return wrap;
  });

  add('moeda', 'Conversor de moeda', 'Converta usando a cotação que você informar.', 'coin', () => tool([
    { name: 'v', label: 'Valor', type: 'number', value: '100', half: true }, { name: 'c', label: 'Cotação (R$ por 1 unidade)', type: 'number', value: '5,50', half: true, hint: 'Digite a cotação do dia. A Nairbo não busca cotações ao vivo.' },
    { name: 'd', label: 'Converter', type: 'select', options: [['toBrl', 'Moeda estrangeira para reais'], ['fromBrl', 'Reais para moeda estrangeira']], value: 'toBrl' },
  ], (v) => { if (!need(v.v, v.c) || v.c <= 0) return null; return v.d === 'toBrl' ? results([], ['Em reais', brl(v.v * v.c)]) : results([], ['Em moeda estrangeira', fmt(v.v / v.c, 4)]); }));

  add('datas', 'Datas e idade', 'Diferença entre datas, somar dias e calcular idade.', 'calendar', () => {
    const today = F.today(); const wrap = h('div', { class: 'tool-grid' });
    wrap.append(h('div', {}, h('h3', { class: 'tool-sub', text: 'Diferença entre datas' }), tool([{ name: 'a', label: 'De', type: 'date', value: today, half: true }, { name: 'b', label: 'Até', type: 'date', value: F.addDays(today, 30), half: true }], (v) => { if (!v.a || !v.b) return null; const d = C.ymdDiff(v.a, v.b); return results([['Dias corridos', String(d.total)], ['Dias úteis (seg a sex)', String(C.businessDays(v.a <= v.b ? v.a : v.b, v.a <= v.b ? v.b : v.a))]], ['Diferença', `${d.years}a ${d.months}m ${d.days}d`]); })));
    wrap.append(h('div', {}, h('h3', { class: 'tool-sub', text: 'Somar ou subtrair' }), tool([{ name: 'a', label: 'Data', type: 'date', value: today, half: true }, { name: 'n', label: 'Quantidade (negativo subtrai)', type: 'number', value: '45', half: true }, { name: 'u', label: 'Unidade', type: 'select', options: [['d', 'Dias'], ['m', 'Meses']], value: 'd' }], (v) => { if (!v.a || !need(v.n) || !Number.isInteger(v.n)) return null; const r = v.u === 'd' ? F.addDays(v.a, v.n) : F.addMonths(v.a, v.n); return results([['Dia da semana', F.weekday(r)]], ['Resultado', F.fmtDate(r)]); })));
    wrap.append(h('div', {}, h('h3', { class: 'tool-sub', text: 'Idade' }), tool([{ name: 'b', label: 'Data de nascimento', type: 'date', value: '' }], (v) => { if (!v.b || v.b > today) return null; const d = C.ymdDiff(v.b, today); return results([['Dias de vida', String(d.total)]], ['Idade', `${d.years} anos, ${d.months} meses e ${d.days} dias`]); })));
    return wrap;
  });

  add('senha', 'Gerador de senhas', 'Senhas fortes e aleatórias, geradas no seu aparelho.', 'key', () => {
    const rng = (n) => { const lim = Math.floor(0x100000000 / n) * n; const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
    const out = h('div', { class: 'pw-out money' }); const meter = h('div', { class: 'strength', 'data-level': '0', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'));
    const t = tool([{ name: 'len', label: 'Tamanho', type: 'number', value: '16', half: true }, { name: 'lower', label: 'Minúsculas', type: 'checkbox', value: true }, { name: 'upper', label: 'Maiúsculas', type: 'checkbox', value: true }, { name: 'digits', label: 'Números', type: 'checkbox', value: true }, { name: 'symbols', label: 'Símbolos', type: 'checkbox', value: true }], (v) => {
      const len = Math.max(6, Math.min(64, Math.round(v.len || 16))); const pw = C.genPassword({ length: len, lower: v.lower, upper: v.upper, digits: v.digits, symbols: v.symbols }, rng);
      if (!pw) throw new Error('Marque ao menos um tipo de caractere.'); meter.dataset.level = String(Math.max(1, C.passwordStrength(pw))); out.textContent = pw;
      return h('div', { class: 'results' }, out, meter, h('div', { class: 'row-line gap' }, L.btn('Copiar', { ico: 'copy', kind: 'primary', onclick: () => L.copy(pw) })), h('p', { class: 'hint', text: 'Para gerar outra, mude qualquer opção acima.' }));
    }); return t;
  });

  add('documentos', 'Validar CPF e CNPJ', 'Confere se os dígitos verificadores estão corretos.', 'shield', () => tool([{ name: 'd', label: 'CPF ou CNPJ', type: 'text', placeholder: '000.000.000-00', max: 20 }], (v) => {
    const s = String(v.d).replace(/\D/g, ''); if (!s) return null; if (s.length !== 11 && s.length !== 14) return results([], ['Situação', 'Digite 11 dígitos (CPF) ou 14 (CNPJ)']);
    const ok = s.length === 11 ? C.validCPF(s) : C.validCNPJ(s); const masked = s.length === 11 ? s.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : s.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
    return results([['Tipo', s.length === 11 ? 'CPF' : 'CNPJ'], ['Formatado', masked]], ['Dígitos verificadores', ok ? 'Válidos' : 'Inválidos']);
  }, { note: 'A validação é matemática. Ela não confirma se o documento existe nem a quem pertence.' }));

  add('recibo', 'Gerador de recibo', 'Monte um recibo simples e salve em PDF.', 'receipt', () => {
    const preview = h('div', { class: 'receipt', id: 'receipt-print' });
    const t = tool([
      { name: 'payer', label: 'Recebi de', type: 'text', value: '', max: 80, placeholder: 'Nome de quem pagou' }, { name: 'value', label: 'Valor', type: 'money', value: '', half: true }, { name: 'date', label: 'Data', type: 'date', value: F.today(), half: true },
      { name: 'ref', label: 'Referente a', type: 'text', value: '', max: 120, placeholder: 'Ex.: serviço de pintura' }, { name: 'who', label: 'Quem recebeu', type: 'text', value: S.user ? S.user.name : '', max: 80 }, { name: 'city', label: 'Cidade', type: 'text', value: '', max: 60, half: true },
    ], (v) => {
      if (!v.payer.trim() || !v.value || !v.who.trim()) return h('p', { class: 'muted', text: 'Preencha nome, valor e quem recebeu para gerar o recibo.' });
      preview.replaceChildren(h('h3', { text: 'RECIBO' }), h('p', { class: 'money big-sm', text: F.fmtMoney(v.value) }), h('p', { text: `Recebi de ${v.payer.trim()} a quantia de ${F.fmtMoney(v.value)} (${C.extenso(v.value)})${v.ref.trim() ? `, referente a ${v.ref.trim()}` : ''}.` }), h('p', { text: `${v.city.trim() ? v.city.trim() + ', ' : ''}${F.fmtDate(v.date)}.` }), h('div', { class: 'sign' }, h('span', { text: v.who.trim() })));
      return h('div', {}, preview, h('div', { class: 'row-line gap' }, L.btn('Imprimir ou salvar em PDF', { kind: 'primary', ico: 'download', onclick: () => { document.body.classList.add('printing-receipt'); (UI.native ? UI.native.postMessage(JSON.stringify({ type: 'print' })) : window.print()); setTimeout(() => document.body.classList.remove('printing-receipt'), UI.native ? 120000 : 500); } })), h('p', { class: 'hint', text: 'No celular, escolha "Salvar como PDF" na tela de impressão.' }));
    }); return t;
  });

  add('reserva', 'Reserva de emergência', 'Quanto você deveria ter guardado.', 'shield', () => {
    const months = S.lastMonths(3).map((m) => S.monthTotals(m).out).filter((x) => x > 0); const avg = months.length ? Math.round(months.reduce((a, b) => a + b, 0) / months.length) : 0;
    return tool([{ name: 'c', label: 'Gasto mensal essencial', type: 'money', value: avg ? (avg / 100).toFixed(2).replace('.', ',') : '', hint: avg ? 'Preenchido com a média das suas despesas dos últimos meses. Ajuste para incluir só o essencial.' : 'Some moradia, comida, transporte, saúde e contas fixas.' }, { name: 'm', label: 'Meses de proteção', type: 'select', options: [[3, '3 meses'], [6, '6 meses (recomendado)'], [12, '12 meses (autônomos)']], value: 6 }, { name: 's', label: 'Já tenho guardado', type: 'money', value: '' }], (v) => {
      if (!v.c) return null; const need = v.c * Number(v.m), have = v.s || 0; const pct = Math.min(100, Math.round((have / need) * 100));
      return h('div', { class: 'results' }, results([['Você já tem', brl(have / 100)], ['Falta', brl(Math.max(0, need - have) / 100), need > have ? 'neg' : 'pos']], ['Reserva ideal', brl(need / 100)]), L.progress(pct, pct >= 100 ? 'done' : ''), h('p', { class: 'hint', text: `${pct}% da meta.` }));
    });
  });

  add('hora', 'Valor da sua hora', 'Quanto vale uma hora do seu trabalho.', 'timer', () => tool([{ name: 'v', label: 'Ganho mensal', type: 'money', value: '4000,00', half: true }, { name: 'h', label: 'Horas por semana', type: 'number', value: '40', half: true }], (v) => { if (!v.v || !need(v.h) || v.h <= 0) return null; const r = C.hourlyRate(v.v / 100, v.h); return results([['Por dia (8h)', brl(r * 8)], ['Por minuto', brl(r / 60)]], ['Valor da hora', brl(r)]); }));

  add('texto', 'Contador de texto', 'Caracteres, palavras e tempo de leitura.', 'note', () => {
    const area = h('textarea', { class: 'textarea', rows: 7, placeholder: 'Cole ou digite seu texto', maxlength: 50000, 'aria-label': 'Texto' }); const out = h('div', { class: 'results' });
    const run = () => { const t = area.value; const words = (t.trim().match(/\S+/g) || []).length; const sentences = (t.match(/[.!?]+(\s|$)/g) || []).length; out.replaceChildren(results([['Caracteres', String(t.length)], ['Sem espaços', String(t.replace(/\s/g, '').length)], ['Palavras', String(words)], ['Frases', String(sentences)], ['Leitura', words ? Math.max(1, Math.round(words / 200)) + ' min' : '0 min']])); };
    area.addEventListener('input', run); run(); return h('div', { class: 'tool-wrap' }, h('div', { class: 'panel' }, area), h('div', { class: 'panel result' }, out));
  });

  Pages.ferramentas = (ctx) => {
    const root = h('div', { class: 'page' }); const id = ctx.param; const tl = TOOLS.find((t) => t.id === id);
    if (tl) {
      root.append(h('div', { class: 'crumbs' }, h('a', { href: '#/ferramentas', text: 'Ferramentas' }), icon('chevron'), h('span', { text: tl.title })));
      root.append(L.pageHeader(tl.title, tl.desc)); root.append(tl.render(ctx)); return root;
    }
    const CATS = [['dinheiro', 'Dinheiro', ['juros', 'meta', 'financiamento', 'reserva', 'hora', 'combustivel', 'dividir']], ['calculo', 'Cálculo e conversão', ['calculadora', 'porcentagem', 'unidades', 'moeda', 'datas']], ['docs', 'Documentos e texto', ['recibo', 'documentos', 'texto', 'senha']]];
    const catOf = (t) => (CATS.find((c) => c[2].includes(t.id)) || CATS[1])[0];
    root.append(L.pageHeader('Ferramentas', `${TOOLS.length} utilidades prontas, sem instalar nada.`));
    const q = h('input', { class: 'input', type: 'search', placeholder: 'Buscar ferramenta', 'aria-label': 'Buscar ferramenta' });
    let cat = 'todas';
    const chips = h('div', { class: 'chips', role: 'tablist', 'aria-label': 'Categorias' }, [['todas', 'Todas'], ...CATS.map((c) => [c[0], c[1]])].map(([k, l]) => h('button', { type: 'button', role: 'tab', class: 'chip' + (k === cat ? ' on' : ''), 'data-k': k, text: l, onclick: (e) => { cat = k; chips.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x.dataset.k === k)); draw(); } })));
    root.append(h('div', { class: 'tools-bar' }, q, chips));
    const out = h('div', { class: 'tools-list' });
    const draw = () => {
      const s = q.value.trim().toLowerCase(); out.replaceChildren();
      for (const [k, label] of CATS) {
        if (cat !== 'todas' && cat !== k) continue;
        const items = TOOLS.filter((t) => catOf(t) === k && (!s || (t.title + ' ' + t.desc).toLowerCase().includes(s)));
        if (!items.length) continue;
        out.append(h('section', { class: 'tools-group' }, h('h2', { class: 'group-title', text: label }), h('div', { class: 'tools-rows' }, items.map((t) => h('a', { class: 'tool-row rip-host', href: '#/ferramentas/' + t.id }, h('span', { class: 'tool-ico' }, icon(t.ic)), h('span', { class: 'tool-txt' }, h('b', { text: t.title }), h('span', { text: t.desc })), icon('chevron'))))));
      }
      if (!out.childNodes.length) out.append(L.emptyState('search', 'Nenhuma ferramenta encontrada', 'Tente outra palavra ou veja todas as categorias.'));
    };
    q.addEventListener('input', draw); draw(); root.append(out); root.classList.add('page-tools'); return root;
  };
  window.TOOLS = TOOLS;
})();
