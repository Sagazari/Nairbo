/* Formatação e datas. Dinheiro sempre em centavos inteiros. Funciona no navegador (window.NB) e no Node (testes). */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.NB = Object.assign(root.NB || {}, factory()); })(typeof self !== 'undefined' ? self : this, function () {
  const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const fmtMoney = (cents) => brl.format((Number(cents) || 0) / 100).replace(/\u00a0/g, ' ');
  const fmtNum = (n, d = 2) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: d }).format(n);
  // "1.234,56" / "12,5" / "12.50" / "R$ 3" -> centavos. Devolve null se não for número.
  function parseMoney(input) {
    let s = String(input == null ? '' : input).replace(/[^\d,.\-]/g, '');
    if (!s || !/\d/.test(s)) return null;
    const neg = s.startsWith('-'); s = s.replace(/-/g, '');
    const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
    if (lc >= 0 && ld >= 0) { const dec = lc > ld ? ',' : '.'; s = dec === ',' ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, ''); }
    else if (lc >= 0) s = s.replace(',', '.');
    else if (ld >= 0) { const parts = s.split('.'); if (parts.length > 2 || (parts[1] && parts[1].length === 3 && parts[0].length <= 3 && parts[0] !== '0')) s = s.replace(/\./g, ''); }
    const v = Number(s); if (!Number.isFinite(v)) return null;
    const c = Math.round(v * 100); return neg ? -c : c;
  }
  const pad = (n) => String(n).padStart(2, '0');
  const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => toISO(new Date());
  const parseISO = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const fmtDate = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
  const monthKey = (iso) => iso.slice(0, 7);
  const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const monthLabel = (key) => { const [y, m] = key.split('-').map(Number); return `${MONTHS[m - 1]} de ${y}`; };
  const monthShort = (key) => MONTHS[Number(key.slice(5)) - 1].slice(0, 3);
  function addMonths(iso, n) { const d = parseISO(iso); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return toISO(d); }
  const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
  const addMonthsKey = (key, n) => addMonths(key + '-01', n).slice(0, 7);
  const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
  const WEEK = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const weekday = (iso) => WEEK[parseISO(iso).getDay()];
  const uid = () => { const a = new Uint8Array(6); (typeof crypto !== 'undefined' ? crypto : require('node:crypto').webcrypto).getRandomValues(a); return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join(''); };
  const csvCell = (v) => { const s = String(v == null ? '' : v); return /[",;\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s; }; // aspas e prefixo contra fórmulas em planilhas
  return { fmtMoney, fmtNum, parseMoney, toISO, today, parseISO, fmtDate, monthKey, monthLabel, monthShort, addMonths, addDays, addMonthsKey, daysBetween, weekday, uid, csvCell, MONTHS };
});
