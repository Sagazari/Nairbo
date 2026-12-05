/* Cálculos das ferramentas. Funções puras, sem DOM, testadas no Node. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.NB = Object.assign(root.NB || {}, factory()); })(typeof self !== 'undefined' ? self : this, function () {
  const r2 = (n) => Math.round(n * 100) / 100;

  // Juros compostos com aporte mensal no fim de cada mês. rate = taxa mensal em decimal (0.01 = 1%).
  function compound({ principal = 0, monthly = 0, rate = 0, months = 0 }) {
    let bal = principal; const series = [{ m: 0, balance: bal, invested: principal }]; let invested = principal;
    for (let m = 1; m <= months; m++) { bal = bal * (1 + rate) + monthly; invested += monthly; series.push({ m, balance: bal, invested }); }
    return { final: bal, invested, interest: bal - invested, series };
  }
  const annualToMonthly = (a) => Math.pow(1 + a, 1 / 12) - 1;
  // Aporte mensal necessário para chegar a uma meta.
  function monthlyForGoal({ target, principal = 0, rate = 0, months }) {
    if (months <= 0) return null;
    if (rate === 0) return Math.max(0, (target - principal) / months);
    const f = Math.pow(1 + rate, months);
    return Math.max(0, (target - principal * f) * rate / (f - 1));
  }
  // Financiamento. system: 'price' (parcela fixa) ou 'sac' (amortização constante).
  function loan({ amount, rate, months, system = 'price' }) {
    const rows = []; let bal = amount; let totalInterest = 0;
    const pmt = rate === 0 ? amount / months : amount * rate / (1 - Math.pow(1 + rate, -months));
    for (let i = 1; i <= months; i++) {
      const interest = bal * rate; const amort = system === 'sac' ? amount / months : pmt - interest;
      const payment = interest + amort; bal = Math.max(0, bal - amort); totalInterest += interest;
      rows.push({ n: i, payment, interest, amort, balance: bal });
    }
    return { rows, totalInterest, total: amount + totalInterest, first: rows[0] && rows[0].payment, last: rows.at(-1) && rows.at(-1).payment };
  }
  const percentOf = (p, v) => (p / 100) * v;
  const whatPercent = (part, whole) => (whole === 0 ? null : (part / whole) * 100);
  const change = (from, to) => (from === 0 ? null : ((to - from) / Math.abs(from)) * 100);
  const discount = (price, pct) => ({ final: price * (1 - pct / 100), saved: price * pct / 100 });
  const ruleOfThree = (a, b, c) => (a === 0 ? null : (b * c) / a); // a está para b, assim como c está para x
  // Dividir a conta: gorjeta em %, pessoas inteiras. Devolve centavos por pessoa (a diferença fica na primeira).
  function split({ total, people, tipPct = 0 }) {
    const grand = Math.round(total * (1 + tipPct / 100)); const each = Math.floor(grand / people);
    return { grand, each, first: each + (grand - each * people), tip: grand - total };
  }
  // Álcool vence se preço do álcool <= 70% do preço da gasolina (relação de consumo típica).
  const fuel = (alcohol, gasoline, ratio = 0.7) => ({ ratio: alcohol / gasoline, best: alcohol / gasoline <= ratio + 1e-9 ? 'alcool' : 'gasolina', limit: gasoline * ratio });
  const hourlyRate = (monthly, hoursPerWeek) => monthly / (hoursPerWeek * (52 / 12));
  const emergencyFund = (monthlyCost, months) => monthlyCost * months;

  const UNITS = {
    comprimento: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, jarda: 0.9144, pe: 0.3048, pol: 0.0254 },
    massa: { kg: 1, g: 0.001, mg: 1e-6, t: 1000, lb: 0.45359237, oz: 0.028349523125 },
    volume: { l: 1, ml: 0.001, 'm3': 1000, 'gal (EUA)': 3.785411784, xicara: 0.24, 'colher de sopa': 0.015 },
    area: { 'm2': 1, 'km2': 1e6, ha: 1e4, 'ft2': 0.09290304, acre: 4046.8564224 },
    velocidade: { 'km/h': 1, 'm/s': 3.6, mph: 1.609344, nos: 1.852 },
    dados: { B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776 },
  };
  function convertUnit(cat, from, to, value) {
    if (cat === 'temperatura') {
      const c = from === 'C' ? value : from === 'F' ? (value - 32) * 5 / 9 : value - 273.15;
      return to === 'C' ? c : to === 'F' ? c * 9 / 5 + 32 : c + 273.15;
    }
    const t = UNITS[cat]; return t && t[from] && t[to] ? (value * t[from]) / t[to] : null;
  }

  // Datas (ISO yyyy-mm-dd, calculadas ao meio-dia para fugir de horário de verão).
  const D = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  function ymdDiff(aIso, bIso) { // anos, meses e dias entre duas datas (a <= b)
    let a = D(aIso), b = D(bIso); if (a > b) [a, b] = [b, a];
    let y = b.getFullYear() - a.getFullYear(), m = b.getMonth() - a.getMonth(), d = b.getDate() - a.getDate();
    if (d < 0) { m--; d += new Date(b.getFullYear(), b.getMonth(), 0).getDate(); }
    if (m < 0) { y--; m += 12; }
    return { years: y, months: m, days: d, total: Math.round(Math.abs(D(bIso) - D(aIso)) / 86400000) };
  }
  function businessDays(aIso, bIso) { let a = D(aIso); const b = D(bIso); let n = 0; for (; a <= b; a.setDate(a.getDate() + 1)) { const w = a.getDay(); if (w !== 0 && w !== 6) n++; } return n; }

  // CPF e CNPJ: só valida os dígitos verificadores (não consulta a Receita).
  function validCPF(v) {
    const s = String(v).replace(/\D/g, ''); if (s.length !== 11 || /^(\d)\1{10}$/.test(s)) return false;
    const dv = (len) => { let sum = 0; for (let i = 0; i < len; i++) sum += Number(s[i]) * (len + 1 - i); const r = (sum * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === Number(s[9]) && dv(10) === Number(s[10]);
  }
  function validCNPJ(v) {
    const s = String(v).replace(/\D/g, ''); if (s.length !== 14 || /^(\d)\1{13}$/.test(s)) return false;
    const dv = (len) => { const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let sum = 0; for (let i = 0; i < len; i++) sum += Number(s[i]) * w[i]; const r = sum % 11; return r < 2 ? 0 : 11 - r; };
    return dv(12) === Number(s[12]) && dv(13) === Number(s[13]);
  }

  // Senha aleatória: rng(n) devolve inteiro em [0, n).
  function genPassword({ length = 16, lower = true, upper = true, digits = true, symbols = true }, rng) {
    const sets = [lower && 'abcdefghijkmnopqrstuvwxyz', upper && 'ABCDEFGHJKLMNPQRSTUVWXYZ', digits && '23456789', symbols && '!@#$%&*?+-_=.'].filter(Boolean);
    if (!sets.length) return '';
    const all = sets.join(''); const out = sets.map((s) => s[rng(s.length)]); // ao menos um de cada tipo
    while (out.length < length) out.push(all[rng(all.length)]);
    for (let i = out.length - 1; i > 0; i--) { const j = rng(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
    return out.slice(0, length).join('');
  }
  function passwordStrength(p) {
    let score = 0; if (p.length >= 8) score++; if (p.length >= 12) score++; if (/[a-z]/.test(p) && /[A-Z]/.test(p)) score++; if (/\d/.test(p)) score++; if (/[^\w\s]/.test(p)) score++;
    return Math.min(4, Math.max(0, score - (p.length < 8 ? 1 : 0)));
  }

  // Calculadora: expressão segura, sem eval. Aceita + - * / ^ ( ) %, vírgula ou ponto decimais.
  function evaluate(input) {
    const src = String(input).replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
    let i = 0;
    const peek = () => src[i];
    function num() {
      const m = /^\d+(?:[.,]\d+)?|^[.,]\d+/.exec(src.slice(i)); if (!m) throw new Error('Expressão inválida');
      i += m[0].length; return parseFloat(m[0].replace(',', '.'));
    }
    function atom() {
      if (peek() === '(') { i++; const v = add(); if (peek() !== ')') throw new Error('Falta fechar parêntese'); i++; return post(v); }
      if (peek() === '-') { i++; return -pow(); }
      if (peek() === '+') { i++; return pow(); }
      return post(num());
    }
    function post(v) { while (peek() === '%') { i++; v /= 100; } return v; }
    function pow() { const b = atom(); if (peek() === '^') { i++; return Math.pow(b, pow()); } return b; }
    function mul() { let v = pow(); while (peek() === '*' || peek() === '/') { const op = src[i++]; const r = pow(); if (op === '/' && r === 0) throw new Error('Divisão por zero'); v = op === '*' ? v * r : v / r; } return v; }
    function add() { let v = mul(); while (peek() === '+' || peek() === '-') { const op = src[i++]; const r = mul(); v = op === '+' ? v + r : v - r; } return v; }
    if (!src) throw new Error('Vazio');
    const v = add(); if (i < src.length) throw new Error('Expressão inválida');
    if (!Number.isFinite(v)) throw new Error('Resultado inválido');
    return Math.round(v * 1e10) / 1e10;
  }

  // Valor por extenso em reais (centavos inteiros), ex.: 123456 -> "mil, duzentos e trinta e quatro reais e cinquenta e seis centavos".
  const U = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const T = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const H = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  function below1000(n) {
    if (n === 100) return 'cem'; const parts = [];
    if (n >= 100) parts.push(H[Math.floor(n / 100)]); const r = n % 100;
    if (r > 0) parts.push(r < 20 ? U[r] : T[Math.floor(r / 10)] + (r % 10 ? ' e ' + U[r % 10] : ''));
    return parts.join(' e ');
  }
  function numberToWords(n) {
    if (n === 0) return 'zero'; const scales = [['', ''], ['mil', 'mil'], ['milhão', 'milhões'], ['bilhão', 'bilhões'], ['trilhão', 'trilhões']]; const groups = [];
    for (let i = 0; n > 0; i++, n = Math.floor(n / 1000)) groups.push(n % 1000);
    const out = [];
    groups.forEach((g, i) => { if (!g) return; const w = i === 1 && g === 1 ? 'mil' : below1000(g) + (i ? ' ' + (g === 1 ? scales[i][0] : scales[i][1]) : ''); out.unshift(w); });
    return out.map((w, i) => (i === 0 ? w : (/^(mil|.* mil|.*ão|.*ões)$/.test(out[i - 1]) && !/ e /.test(w.split(' ')[0]) && i === out.length - 1 && !/(milhão|milhões|bilhão|bilhões|trilhão|trilhões)$/.test(w) && w.split(' e ').length === 1 ? ' e ' : ', ') + w)).join('');
  }
  function extenso(cents) {
    const reais = Math.floor(cents / 100), cs = cents % 100; const parts = [];
    if (reais > 0 || cs === 0) { const w = numberToWords(reais); const big = reais >= 1e6 && reais % 1e6 === 0; parts.push(w + (big ? ' de reais' : reais === 1 ? ' real' : ' reais')); }
    if (cs > 0) parts.push(numberToWords(cs) + (cs === 1 ? ' centavo' : ' centavos'));
    return parts.join(' e ');
  }
  return { extenso, r2, compound, annualToMonthly, monthlyForGoal, loan, percentOf, whatPercent, change, discount, ruleOfThree, split, fuel, hourlyRate, emergencyFund, UNITS, convertUnit, ymdDiff, businessDays, validCPF, validCNPJ, genPassword, passwordStrength, evaluate };
});
