const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = readFileSync(join(__dirname, '..', 'app.js'), 'utf8');
const context = vm.createContext({Intl, Date});
vm.runInContext(source.slice(source.indexOf('const regionalProfile ='), source.indexOf('const balance =')), context);
vm.runInContext(source.slice(source.indexOf('const notificationDate ='), source.indexOf('function tableCell(')), context);
vm.runInContext(source.slice(source.indexOf('function validContactDate('), source.indexOf('function parseContactsCsv(')), context);
const evaluate = expression => vm.runInContext(expression, context);
for (const value of [0, 999, 1000, 1234567, -12000, 1234.5]) {
  assert.equal(evaluate('money(' + value + ')'), new Intl.NumberFormat('es-CO', {style: 'currency', currency: 'COP', maximumFractionDigits: 0}).format(value));
}
for (const invalid of ['null', 'undefined', 'NaN', 'Infinity', '"1000"']) {
  assert.equal(evaluate('money(' + invalid + ')'), '—');
}
assert.equal(evaluate('formatInteger(1234567)'), new Intl.NumberFormat('es-CO', {maximumFractionDigits: 0}).format(1234567));
assert.equal(evaluate('formatCivilDate("2026-12-03")'), '03/12/2026');
assert.equal(evaluate('formatCivilDate("2024-02-29")'), '29/02/2024');
for (const value of ['2026-02-29', '2026-13-01', 'invalid', '', null]) {
  assert.equal(evaluate('formatCivilDate(' + JSON.stringify(value) + ')'), '—');
}
const beforeMidnight = evaluate('formatTimestamp("2026-12-04T04:59:00Z")');
const afterMidnight = evaluate('formatTimestamp("2026-12-04T05:00:00Z")');
assert.match(beforeMidnight, /03\/12\/2026.*23:59/);
assert.match(afterMidnight, /04\/12\/2026.*00:00/);
for (const value of ['', null, 'invalid', '2026-12-03']) {
  assert.equal(evaluate('formatTimestamp(' + JSON.stringify(value) + ')'), '—');
}
console.log('Formatters OK: money, quantities, nulls, civil dates, Bogota midnight.');
