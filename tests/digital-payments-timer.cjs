const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'app.js'), 'utf8');
let today = '2026-12-27', callback, delay, requests = 0;
const context = vm.createContext({
  active: true, unlocked: () => true, connected: () => true,
  getState: () => ({config: {automatic: true}}), document: {hidden: false},
  dateInput: {value: today}, civilDate: () => today, timer: null,
  setInterval: (fn, ms) => {callback = fn; delay = ms; return 1;},
  clearInterval: () => {}, refresh: () => {requests++;},
});
vm.runInContext(source.slice(source.indexOf('    function stopTimer()'), source.indexOf('    function cancelRequests()')), context);
context.updateTimer(); assert.equal(delay, 30000);
callback(); assert.equal(requests, 1);
context.dateInput.value = '2026-12-26'; context.updateTimer();
assert.equal(context.timer, null);
context.dateInput.value = today; context.updateTimer();
assert.equal(context.timer, 1);
today = '2026-12-28'; callback();
assert.equal(requests, 1); assert.equal(context.timer, null);
context.dateInput.value = '2026-12-29'; context.updateTimer();
assert.equal(context.timer, null);
console.log('Digital payments timer OK: today, past, future, return to today and midnight.');
