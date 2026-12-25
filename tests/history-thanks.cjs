const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'app.js'), 'utf8');
const fields = {};
const $ = id => fields[id] ??= {
  showModal() { this.open = true; },
  removeAttribute(key) { delete this[key]; },
  setAttribute(key, value) { this[key] = value; },
};
const context = vm.createContext({$, pendingReminder: null});
for (const name of ['balance', 'isHistorical', 'storeTikTok']) {
  vm.runInContext(source.split('\n').find(line => line.startsWith('const ' + name + ' =')), context);
}
for (const name of ['displayReservationPhone', 'historyState', 'reservationActionAllowed', 'phoneKey', 'whatsappLink',
  'registrationMessage', 'purchaseThankYouMessage', 'openPurchaseThankYou', 'openWhatsAppDraft', 'updateReminderLink']) {
  const start = source.indexOf('function ' + name + '(');
  vm.runInContext(source.slice(start, source.indexOf('\n}', start) + 2), context);
}
for (const phone of ['310 000 0000', '', '123', '+57 310 000 0000']) {
  const record = {client: 'Prueba', phone, total: 100, payments: [{amount: 60}]};
  const allowed = extra => context.reservationActionAllowed({...record, ...extra}, 'thanks');
  assert.equal(allowed(), false);
  record.payments.push({amount: 40});
  assert.equal(allowed(), true);
  assert.equal(allowed({deletedAt: '2026-01-01'}), false);
  assert.equal(allowed({nonPickup: {}}), false);
  assert.equal(allowed({total: 0}), false);
  context.openPurchaseThankYou(record);
  assert.equal($('reminderDialog').open, true);
  assert.equal($('reminderMessage').value,
    'Hola Prueba, ¡gracias por comprar en *Koquetas Boutique*! 💖\n\n' +
    '💕 Guarda nuestro WhatsApp y síguenos en TikTok para descubrir nuevos modelos y novedades...\n' +
    'https://www.tiktok.com/@koquetas_boutique4');
  const valid = phone.includes('310');
  assert.equal($('reminderWhatsApp').hidden, !valid);
  if (!valid) {
    assert.equal($('reminderWhatsApp').href, undefined);
    continue;
  }
  for (const copied of [false, true]) {
    context.pendingReminder.copied = copied;
    context.updateReminderLink();
    const link = new URL($('reminderWhatsApp').href);
    assert.equal(link.pathname, '/573100000000');
    const text = link.searchParams.get('text');
    assert.equal(text, $('reminderMessage').value);
    assert.ok(text.includes('https://www.tiktok.com/@koquetas_boutique4'));
  }
}
Object.assign(context, {remaining: () => 0, tableCell: () => '', money: String, notificationCell: () => ''});
vm.runInContext(source.split('\n').find(line => line.startsWith('const escapeHTML =')), context);
vm.runInContext(source.slice(source.indexOf('function reservationRows('), source.indexOf('function renderInsights(')), context);
for (const [phone, expected] of [['123', '123'], [123, '123'], ['', 'Sin definir'], [null, 'Sin definir'], ['   ', 'Sin definir'], ['310 000 0000', '310 000 0000']]) {
  const row = context.reservationRows([{client: 'Prueba', phone, total: 100, payments: [{amount: 100}]}], true);
  assert.ok(row.includes('Prueba</span><small>' + expected + '</small>'));
}

const active = {id: 'a', client: 'Ana Ruiz', description: 'Camisa', total: 100, payments: [], due: '2026-12-25'};
const retired = {...active, id: 'b', client: 'Ana Sol', payments: [{amount: 100, date: '2026-12-20'}]};
const deleted = {...active, id: 'c', deletedAt: '2026-12-23'};
const uncollected = {...active, id: 'd', nonPickup: {date: '2026-12-22'}};
const noop = () => {};
Object.assign(context, {
  data: [active, retired, deleted, uncollected], selectedReservations: new Set(),
  closeReservationMenu: noop, renderInsights: noop, renderBalance: noop, updateSearchClear: noop,
  updateReservationSelection: noop, renderHistory: noop, matchesListQuickFilter: () => true,
  status: () => ['Vigente', ''], formatInteger: String, formatCivilDate: String,
});
vm.runInContext(source.split('\n').find(line => line.startsWith('const historicalDate =')), context);
for (const name of ['newestHistoryFirst', 'render', 'emptyTableRow', 'tableCell']) {
  const start = source.indexOf('function ' + name + '(');
  vm.runInContext(source.slice(start, source.indexOf('\n}', start) + 2), context);
}
function search(value) {
  $('search').value = value;
  context.render();
  assert.equal($('activeCount').textContent, 1);
  return $('list').innerHTML;
}
const mixed = search('  ANA ');
assert.ok(mixed.indexOf('data-more="a"') < mixed.indexOf('history-results-heading'));
assert.deepEqual([...mixed.matchAll(/data-more="(.)"/g)].map(match => match[1]), ['a','c','d','b']);
assert.equal(mixed.match(/data-action="pay"/g).length, 1);
assert.equal(mixed.match(/data-select-reservation/g).length, 1);
assert.match(search('sol'), /Ana Sol/);
assert.doesNotMatch(search('sol'), /No hay separados|data-action="pay"/);
assert.doesNotMatch(search('Camisa'), /historical-row/);
assert.match(search('ninguno'), /No hay separados/);
assert.doesNotMatch(search(''), /historical-row|history-results-heading/);

const original = {...uncollected, payments: [{amount: 35}], nonPickup: {
  ...uncollected.nonPickup, comment: 'Anterior', evidence: [{note: 'Aviso'}],
}};
Object.assign(context, {
  seller: 'Prueba', data: [original], reservationLabel: r => r.client, render: noop,
  showView: noop, colombiaDate: () => '2026-12-25', historyMonthField: {},
  save: async () => { throw Error('storage'); },
});
vm.runInContext(source.slice(source.indexOf('let pickupTarget ='), source.indexOf('function openReservationDetail(')), context);
const {balance, isHistorical} = vm.runInContext('({balance, isHistorical})', context);
const change = context.changePickupState;
const reopened = change(original, 'active', '  Regresa  ', false, 65);
assert.equal(balance(reopened), 65);
assert.equal(isHistorical(reopened), false);
assert.equal(reopened.due, original.due);
assert.equal(reopened.pickupChanges[0].nonPickup, original.nonPickup);
assert.equal(reopened.pickupChanges[0].comment, 'Regresa');
assert.equal(reopened.pickupChanges[0].seller, 'Prueba');
assert.ok(Math.abs(Date.parse(reopened.pickupChanges[0].date) - Date.now()) < 5000);
assert.equal(change(original, 'withdrawn', 'Pago', false, 65), null);
assert.equal(change(original, 'withdrawn', 'Pago', true, 64), null);
assert.equal(change(original, 'active', '   ', false, 65), null);
assert.equal(change({...original, deletedAt: '2026-12-24'}, 'active', 'Nota', false, 65), null);
const paid = change({...reopened, nonPickup: original.nonPickup}, 'withdrawn', 'Pago', true, 65);
assert.equal(balance(paid), 0);
assert.equal(context.historyState(paid), 'withdrawn');
assert.equal(paid.payments.length, 2);
assert.equal(paid.payments[1].amount, 65);
assert.equal(paid.pickupChanges.length, 2);
assert.equal(change(paid, 'withdrawn', 'Pago', true, 65), null);
assert.equal(original.payments.length, 1);

async function testPickupSave() {
  $('changePickupForm').reset = noop;
  $('changePickupDialog').close = noop;
  $('changePickupMode').value = 'withdrawn';
  context.openPickupChange(original);
  $('changePickupComment').value = 'Pago';
  $('pickupPaid').checked = true;
  const submit = () => $('changePickupForm').onsubmit({preventDefault: noop});
  await submit();
  assert.equal(context.data[0], original);
  assert.ok($('changePickupError').textContent);
  assert.equal($('savePickupChange').disabled, false);
  let count = 0;
  context.save = async () => { count++; };
  await Promise.all([submit(), submit()]);
  assert.equal(count, 1);
  assert.equal(balance(context.data[0]), 0);
}
testPickupSave().catch(error => { console.error(error); process.exitCode = 1; });
