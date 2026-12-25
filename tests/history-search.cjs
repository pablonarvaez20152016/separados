const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'app.js'), 'utf8');
const fields = {};
const $ = id => fields[id] ??= {value: ''};
const historyMonthField = $('historyMonth');
historyMonthField.replaceChildren = () => { historyMonthField.value = ''; };
const record = (client, date, total) => ({client, total, payments: [{amount: total, date}]});
let total;
const context = vm.createContext({
  $, historyMonthField, Option: function() {}, historyMonthLabel: {format: String},
  data: [record('Mar\u00eda Ruiz','2026-12-10',10), record('Maria Paz','2026-11-10',20),
    {...record('Maria Sol','2026-12-12',30), nonPickup: {date: '2026-12-13'}},
    {client: 'Maria', total: 100, payments: []}],
  historyMonthKey: r => r.payments[0].date.slice(0,7), formatInteger: String,
  updateSearchClear: () => {}, renderHistoryTotal: rows => { total = rows.reduce((n,r)=>n+r.total,0); },
  reservationRows: rows => rows.map(r=>r.client).join(','), emptyTableRow: (_,text)=>text,
});
for(const name of ['balance','isHistorical','historicalDate']) {
  vm.runInContext(source.split('\n').find(line=>line.startsWith('const '+name+' =')),context);
}
for(const name of ['historyState','newestHistoryFirst','historyNameKey','renderHistory']) {
  const start = source.indexOf('function '+name+'(');
  vm.runInContext(source.slice(start,source.indexOf('\n}',start)+2),context);
}
function search(value) {
  $('historySearch').value = value;
  context.renderHistory();
  return $('reservationHistory').innerHTML;
}
search(' MARIA ');
assert.equal($('historyCount').textContent,'3');
assert.equal(total,60);
historyMonthField.value = '2026-12';
assert.equal(search('ruI'),'Mar\u00eda Ruiz');
assert.equal(total,10);
$('historyState').value = 'nonPickup';
assert.match(search('ruiz'), /No hay separados/);
assert.equal(total,0);
assert.equal(search(''), 'Maria Sol');
assert.equal(historyMonthField.value,'2026-12');
assert.equal($('historyNonPickupCount').textContent,'1');
console.log('History search OK');
