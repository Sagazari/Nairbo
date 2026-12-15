'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const F = require('../public/js/format');
const C = require('../public/js/calc');
const { merge } = require('../public/js/merge');
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} != ${b}`);

test('dinheiro: formatar e interpretar números brasileiros', () => {
  assert.equal(F.fmtMoney(123456), 'R$ 1.234,56'); assert.equal(F.fmtMoney(-50), '-R$ 0,50');
  for (const [s, c] of [['1.234,56', 123456], ['12,5', 1250], ['12.50', 1250], ['R$ 3', 300], ['1.234', 123400], ['0,99', 99], ['-10,00', -1000], ['1,234.56', 123456], ['1234.5', 123450]]) assert.equal(F.parseMoney(s), c, s);
  assert.equal(F.parseMoney('abc'), null); assert.equal(F.parseMoney(''), null);
});
test('datas: somar meses respeita fim de mês, diferença e rótulos', () => {
  assert.equal(F.addMonths('2026-01-31', 1), '2026-02-28'); assert.equal(F.addMonths('2026-12-15', 2), '2027-02-15'); assert.equal(F.addMonths('2024-01-31', 1), '2024-02-29');
  assert.equal(F.daysBetween('2026-12-01', '2026-12-25'), 24); assert.equal(F.monthLabel('2026-12'), 'dezembro de 2026'); assert.equal(F.weekday('2026-12-02'), 'quarta-feira');
  assert.equal(F.addMonthsKey('2026-12', 1), '2027-01'); assert.equal(F.fmtDate('2026-12-02'), '02/12/2026');
});
test('CSV protege contra fórmulas e aspas', () => {
  assert.equal(F.csvCell('=1+1'), '"\'=1+1"'); assert.equal(F.csvCell('a;b'), '"a;b"'); assert.equal(F.csvCell('diz "oi"'), '"diz ""oi"""'); assert.equal(F.csvCell('simples'), 'simples');
});
test('juros compostos e meta de aporte', () => {
  const r = C.compound({ principal: 1000, monthly: 200, rate: 0.01, months: 12 });
  near(r.final, 1000 * 1.01 ** 12 + 200 * ((1.01 ** 12 - 1) / 0.01)); near(r.invested, 3400); assert.equal(r.series.length, 13);
  near(C.annualToMonthly(0.12), 0.009489, 1e-6);
  const p = C.monthlyForGoal({ target: 10000, principal: 0, rate: 0.01, months: 24 }); near(C.compound({ principal: 0, monthly: p, rate: 0.01, months: 24 }).final, 10000, 0.5);
  near(C.monthlyForGoal({ target: 1200, rate: 0, months: 12 }), 100);
});
test('financiamento Price e SAC', () => {
  const p = C.loan({ amount: 10000, rate: 0.02, months: 12, system: 'price' }); near(p.first, 945.60, 0.01); near(p.rows.at(-1).balance, 0, 0.001); near(p.first, p.last, 0.001);
  const s = C.loan({ amount: 12000, rate: 0.01, months: 12, system: 'sac' }); near(s.first, 1120); near(s.last, 1010); near(s.rows.at(-1).balance, 0, 0.001);
  near(C.loan({ amount: 1200, rate: 0, months: 12 }).first, 100);
});
test('porcentagem, desconto, regra de três, dividir conta, combustível', () => {
  assert.equal(C.percentOf(15, 200), 30); assert.equal(C.whatPercent(50, 200), 25); assert.equal(C.whatPercent(1, 0), null); assert.equal(C.change(100, 150), 50);
  assert.deepEqual(C.discount(200, 25), { final: 150, saved: 50 }); assert.equal(C.ruleOfThree(2, 10, 6), 30);
  assert.deepEqual(C.split({ total: 10000, people: 3, tipPct: 10 }), { grand: 11000, each: 3666, first: 3668, tip: 1000 });
  assert.equal(C.fuel(4.2, 6).best, 'alcool'); assert.equal(C.fuel(4.5, 6).best, 'gasolina'); near(C.hourlyRate(4000, 40), 23.08);
});
test('conversor de unidades', () => {
  near(C.convertUnit('comprimento', 'km', 'm', 2), 2000); near(C.convertUnit('massa', 'lb', 'kg', 10), 4.5359, 0.001); near(C.convertUnit('temperatura', 'C', 'F', 100), 212); near(C.convertUnit('temperatura', 'K', 'C', 0), -273.15);
  near(C.convertUnit('dados', 'GB', 'MB', 1), 1024); assert.equal(C.convertUnit('massa', 'kg', 'xx', 1), null);
});
test('datas: diferença em anos, meses e dias e dias úteis', () => {
  assert.deepEqual(C.ymdDiff('2000-02-15', '2026-12-02'), { years: 26, months: 9, days: 17, total: 9787 });
  assert.equal(C.ymdDiff('2026-12-02', '2026-12-02').total, 0); assert.equal(C.businessDays('2026-12-01', '2026-12-07'), 5);
});
test('CPF e CNPJ: dígitos verificadores', () => {
  assert.equal(C.validCPF('529.982.247-25'), true); assert.equal(C.validCPF('529.982.247-24'), false); assert.equal(C.validCPF('111.111.111-11'), false); assert.equal(C.validCPF('123'), false);
  assert.equal(C.validCNPJ('11.222.333/0001-81'), true); assert.equal(C.validCNPJ('11.222.333/0001-80'), false); assert.equal(C.validCNPJ('00.000.000/0000-00'), false);
});
test('senha aleatória respeita tamanho e tipos; força de senha', () => {
  let n = 7; const rng = (k) => (n = (n * 1103515245 + 12345) & 0x7fffffff) % k;
  const p = C.genPassword({ length: 20 }, rng); assert.equal(p.length, 20); assert.match(p, /[a-z]/); assert.match(p, /[A-Z]/); assert.match(p, /\d/); assert.match(p, /[^\w]/);
  assert.equal(C.genPassword({ lower: false, upper: false, digits: false, symbols: false }, rng), '');
  assert.ok(C.passwordStrength('abc') < C.passwordStrength('Abc123!xyz789'));
});
test('calculadora segura: precedência, %, potência, erros e sem eval', () => {
  assert.equal(C.evaluate('2+3*4'), 14); assert.equal(C.evaluate('(2+3)*4'), 20); assert.equal(C.evaluate('2^3^2'), 512); assert.equal(C.evaluate('50%'), 0.5); assert.equal(C.evaluate('200*10%'), 20);
  assert.equal(C.evaluate('-3+5'), 2); assert.equal(C.evaluate('1,5+1,5'), 3); assert.equal(C.evaluate('0.1+0.2'), 0.3); assert.equal(C.evaluate('8÷2×3'), 12);
  for (const bad of ['', '2+', '(1', '1/0', 'alert(1)', '2**3', 'process.exit()', '1;2', '__proto__']) assert.throws(() => C.evaluate(bad), bad);
});
test('mesclar documentos: vence a alteração mais recente e apagados não voltam', () => {
  const a = { wallets: [{ id: 'w1', name: 'A', u: 10 }], tasks: [{ id: 't1', text: 'velho', u: 5 }, { id: 't2', text: 'local', u: 9 }], budgets: [{ cat: 'Lazer', limit: 1, u: 1 }], deleted: { t3: 20 }, prefs: { hide: true } };
  const b = { wallets: [{ id: 'w1', name: 'B', u: 20 }], tasks: [{ id: 't1', text: 'novo', u: 8 }, { id: 't3', text: 'apagada aqui', u: 6 }], budgets: [{ cat: 'Lazer', limit: 5, u: 2 }], deleted: {}, prefs: { hide: false, theme: 'dark' } };
  const m = merge(a, b);
  assert.equal(m.wallets[0].name, 'B'); assert.deepEqual(m.tasks.map((t) => t.id).sort(), ['t1', 't2']); assert.equal(m.tasks.find((t) => t.id === 't1').text, 'novo');
  assert.equal(m.budgets[0].limit, 5); assert.equal(m.prefs.hide, true); assert.equal(m.prefs.theme, 'dark');
});
test('valor por extenso em reais', () => {
  for (const [c, s] of [[0, 'zero reais'], [1, 'um centavo'], [100, 'um real'], [10000, 'cem reais'], [123456, 'mil, duzentos e trinta e quatro reais e cinquenta e seis centavos'], [1000100, 'dez mil e um reais'], [100000000, 'um milhão de reais'], [250000000, 'dois milhões e quinhentos mil reais']]) assert.equal(C.extenso(c), s, String(c));
});
