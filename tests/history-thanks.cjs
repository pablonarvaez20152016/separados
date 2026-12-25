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
  assert.match($('reminderMessage').value, /Tu separado ha sido retirado/);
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
