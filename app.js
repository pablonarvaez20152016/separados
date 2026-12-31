'use strict';

const $ = id => document.getElementById(id), storageKey = 'separados.v1', enc = new TextEncoder(), dec = new TextDecoder();
// BEGIN VisibilityPreferences
function createVisibilityPreferences(storage) {
  const preferenceKey='separados.visibility.v1';
  const names=['balance','historyTotal','digitalDetected','movementDescription'];
  const values={};
  let stored;
  try {stored=JSON.parse(storage.getItem(preferenceKey)||'{}');} catch {}
  for(const name of names)values[name]=stored?.[name]===true;
  return {
    get(name){return names.includes(name)&&values[name]===true;},
    set(name,value){
      if(!names.includes(name)||typeof value!=='boolean')return;
      values[name]=value;
      try {storage.setItem(preferenceKey,JSON.stringify(values));} catch {}
    }
  };
}
// END VisibilityPreferences
const visibilityPreferences=createVisibilityPreferences({getItem:name=>localStorage.getItem(name),setItem:(name,value)=>localStorage.setItem(name,value)});
let data = [], contacts = [], notifications = [], activity = [], storeLogo = '', seller = '', key = null, salt = null, recoveryKey = null, paymentId = null, extensionId = null;
let digitalPayments = null, digitalController = null;
let movements = Movements.normalize();
function b64(value) {
  let binary = '';
  for (let offset = 0; offset < value.length; offset += 16384) {
    binary += String.fromCharCode(...value.subarray(offset, offset + 16384));
  }
  return btoa(binary);
}
const bytes = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
async function derive(password, s) { const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({name:'PBKDF2', salt:s, iterations:600000, hash:'SHA-256'}, base, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']); }
async function seal(value, k, s, rk=null) { const iv=crypto.getRandomValues(new Uint8Array(12)); const recoveryBytes=rk?new Uint8Array(await crypto.subtle.exportKey('raw',rk)):null;const inner={...value,...(recoveryBytes?{recoverySecret:b64(recoveryBytes)}:{})};const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc.encode(JSON.stringify(inner)));const result={version:1,salt:b64(s),iv:b64(iv),ciphertext:b64(new Uint8Array(ciphertext))};if(rk){const recoveryIv=crypto.getRandomValues(new Uint8Array(12));const recoveryCiphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv:recoveryIv},rk,enc.encode(JSON.stringify(value)));result.recovery={iv:b64(recoveryIv),ciphertext:b64(new Uint8Array(recoveryCiphertext))};}return JSON.stringify(result); }
async function openVault(raw, password) { const v=JSON.parse(raw); if(v.version!==1) throw Error('Formato desconocido'); const s=bytes(v.salt), k=await derive(password,s); const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(v.iv)},k,bytes(v.ciphertext)); const result=JSON.parse(dec.decode(plaintext)); if(Array.isArray(result)) return {result,contacts:[],notifications:[],activity:[],digitalPayments:DigitalPayments.normalizeState(),k,s,recoveryKey:null}; if(!result||!Array.isArray(result.records)||!Array.isArray(result.contacts)) throw Error('Datos inválidos'); return {result:result.records,contacts:result.contacts,notifications:Array.isArray(result.notifications)?result.notifications:[],activity:Array.isArray(result.activity)?result.activity:[],storeLogo:safeStoreLogo(result.storeLogo),digitalPayments:DigitalPayments.normalizeState(result.digitalPayments),movements:Movements.normalize(result.movements),k,s,recoveryKey:result.recoverySecret?await crypto.subtle.importKey('raw',bytes(result.recoverySecret),'AES-GCM',true,['encrypt','decrypt']):null}; }
let saveQueue = Promise.resolve();
function updateSessionSeller() {
  const visible=!!key&&!!seller;
  $('sessionActions').hidden=!visible;
  $('sessionSeller').textContent=visible?seller:'';
  $('sessionSeller').title=visible?seller:'';
}
function activityItem(action, detail = '', actor = seller) {
  return {action, detail, seller: actor, date: new Date().toISOString()};
}

function save(action, detail) {
  const event = action ? activityItem(action, detail) : null;
  const snapshot = {records: data, contacts, notifications, storeLogo, digitalPayments, movements};
  const credentials = [key, salt, recoveryKey];
  const operation = saveQueue.then(async () => {
    const nextActivity = event ? [...activity, event] : activity;
    const raw = await seal({...snapshot, activity: nextActivity}, ...credentials);
    localStorage.setItem(storageKey, raw);
    activity = nextActivity;
  });
  saveQueue = operation.catch(() => {});
  return operation;
}
// Presentation only: stored values and financial/date calculations stay unchanged.
const regionalProfile = Object.freeze({locale: 'es-CO', currency: 'COP', timeZone: 'America/Bogota'});
const moneyFormatter = new Intl.NumberFormat(regionalProfile.locale, {
  style: 'currency', currency: regionalProfile.currency, maximumFractionDigits: 0,
});
const integerFormatter = new Intl.NumberFormat(regionalProfile.locale, {maximumFractionDigits: 0});
const money = value => typeof value === 'number' && Number.isFinite(value) ? moneyFormatter.format(value) : '—';
const formatInteger = value => typeof value === 'number' && Number.isFinite(value) ? integerFormatter.format(value) : '—';
function formatCivilDate(value) {
  if (typeof value !== 'string' || !validContactDate(value)) return '—';
  const [year, month, day] = value.split('-');
  return day + '/' + month + '/' + year;
}
function formatTimestamp(value) {
  if (!value || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value))) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : notificationDate.format(date);
}
const balance = r => Math.max(0,r.total-r.payments.reduce((a,p)=>a+p.amount,0));
const escapeHTML = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dayNumber = d => Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);
function dateString(d) { return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); }
function addMonth(date) { const [y,m,d]=date.split('-').map(Number); const last=new Date(y,m+1,0).getDate(); return dateString(new Date(y,m,Math.min(d,last))); }
function addDays(date, days) { const [y,m,d]=date.split('-').map(Number); return dateString(new Date(y,m-1,d+days)); }
function remaining(date) { const [y,m,d]=date.split('-').map(Number); return Math.floor(Date.UTC(y,m-1,d)/86400000)-dayNumber(new Date()); }
function status(r){ if(balance(r)===0)return [r.total === 0 ? 'Sin saldo' : 'Pagado','']; const n=remaining(r.due); return n<0?[`Vencido hace ${-n} día(s)`,'late']:n===0?['Vence hoy','late']:n<=Number($('days').value)?[`Vence en ${n} día(s)`,'warn']:[`Vence en ${n} días`,'']; }
function formatPesos(digits) {
  return digits.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function pesoDigits(value) {
  const match = value.trim().match(/^(?:COP\s*)?\$?\s*(\d+|\d{1,3}(?:\.\d{3})+)(?:,00)?(?:\s*COP)?$/i);
  return match ? match[1].replaceAll('.', '') : null;
}

function readPesos(id) {
  const digits = pesoDigits($(id).value);
  return digits === null ? NaN : Number(digits);
}

document.querySelectorAll('[data-money]').forEach(input => {
  input.addEventListener('input', event => {
    const value = input.value;
    let digits = pesoDigits(value);
    if (digits === null) {
      if (/^insertFrom/.test(event.inputType || '') || !/^[\d.]*$/.test(value)) return;
      digits = value.replaceAll('.', '');
    }
    const digitsAfterCaret = value.slice(input.selectionStart).replace(/\D/g, '').length;
    input.value = formatPesos(digits);
    let caret = input.value.length;
    let remaining = digitsAfterCaret;
    while (caret > 0 && remaining > 0) {
      if (/\d/.test(input.value[--caret])) remaining--;
    }
    input.setSelectionRange(caret, caret);
  });
});

const notificationDate = new Intl.DateTimeFormat(regionalProfile.locale, {
  timeZone: regionalProfile.timeZone, day: '2-digit', month: '2-digit', year: 'numeric',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function tableCell(label, value, className = '') {
  return '<td role="cell" data-label="' + label + '" class="' + className + '">' + value + '</td>';
}

function emptyTableRow(columns, message) {
  return '<tr role="row"><td role="cell" class="empty" colspan="' + columns + '">' + message + '</td></tr>';
}

function renderActivity() {
  $('activityList').innerHTML = [...activity].reverse().map(entry =>
    '<tr role="row">' + tableCell('Fecha', escapeHTML(formatTimestamp(entry.date))) +
    tableCell('Vendedor/a', escapeHTML(entry.seller)) + tableCell('Acción', escapeHTML(entry.action)) +
    tableCell('Detalle', escapeHTML(entry.detail || '—')) + '</tr>'
  ).join('') || emptyTableRow(4, 'Aún no hay actividad registrada.');
}

function reservationLabel(record) {
  return record.client + ' · ' + record.description;
}

let pendingReminder = null;

function reminderMessage(record, daysUntilDue) {
  const status = daysUntilDue < 0 ? 'Tu separado ya venció.' :
    daysUntilDue === 0 ? 'Tu separado vence hoy.' : 'Tu separado está próximo a vencer.';
  const action = daysUntilDue < 0 ? 'Escríbenos hoy para consultar si aún puedes retirar tus prendas.' :
    '¡Completa tu pago y no pierdas tus prendas!';
  return [
    'Hola ' + record.client + ', somos *Koquetas Boutique*. \u{1F496}',
    '⏰ ' + status + '\n▪ Fecha límite: ' + formatCivilDate(record.due) +
      '\n▪ Saldo pendiente: ' + money(balance(record)).replace(/\s/g, ''),
    action,
    '\u{1F495} Guarda nuestro WhatsApp y síguenos en TikTok para conocer nuestras novedades.',
  ].join('\n\n');
}

function openReservationNotification(record) {
  const drafts = {
    reminder: {
      message: reminderMessage(record, remaining(record.due)),
      onConfirm: () => saveReminder(record, 'reminder', 'WhatsApp'),
    },
    thanks: {
      message: purchaseThankYouMessage(record.client),
      onConfirm: () => saveSocialNotification(record, 'thanks'),
    },
    social: {
      message: socialInvitationMessage(record.client),
      onConfirm: () => saveSocialNotification(record),
    },
  };
  const type = $('reservationNotificationType');
  type.value = 'reminder';
  openWhatsAppDraft({name: record.client, phone: record.phone, title: 'Notificar',
    ...drafts.reminder, pasteOnly: true});
  $('reservationNotificationChoice').hidden = false;

  let current = type.value;
  type.onchange = () => {
    if (!pendingReminder) return;
    drafts[current].message = $('reminderMessage').value;
    current = type.value;
    const draft = drafts[current];
    $('reminderMessage').value = draft.message;
    pendingReminder.onConfirm = draft.onConfirm;
    pendingReminder.prefill = current === 'thanks';
    pendingReminder.copied = false;
    $('reminderStatus').textContent = pendingReminder.prefill ? '' : 'Copia el mensaje y pégalo en WhatsApp.';
    updateReminderLink();
  };
}

function openWhatsAppDraft({name, phone, title, message, onConfirm, pasteOnly = false, prefill = false, allowCopyWithoutPhone = false}) {
  const normalizedPhone = phoneKey(phone);
  const canOpenChat = Boolean(whatsappLink(normalizedPhone, message));
  if (!canOpenChat && !allowCopyWithoutPhone) {
    alert('Revisa el teléfono de WhatsApp e incluye el indicativo del país.');
    return;
  }
  pendingReminder = {name, phone: normalizedPhone, onConfirm, pasteOnly, prefill: prefill && canOpenChat, copied: false};
  $('reservationNotificationChoice').hidden = true;
  $('reservationNotificationType').onchange = null;
  $('reminderTitle').textContent = title;
  $('reminderTo').textContent = canOpenChat ? name + ' · ' + normalizedPhone : name + ' · Sin número válido para WhatsApp';
  $('reminderWhatsApp').hidden = !canOpenChat;
  $('reminderMessage').value = message;
  $('reminderStatus').textContent = (pasteOnly || !canOpenChat) ? 'Copia el mensaje y pégalo en WhatsApp.' : '';
  updateReminderLink();
  $('reminderDialog').showModal();
}

const whatsappConfirmation = $('whatsappConfirmation');
const confirmWhatsApp = $('confirmWhatsApp');
let pendingNotificationConfirmation = null;
function confirmNotification(name, onConfirm) {
  pendingNotificationConfirmation = onConfirm;
  $('whatsappConfirmationClient').textContent = name;
  $('whatsappConfirmationError').textContent = '';
  confirmWhatsApp.textContent = 'Marcar como notificado';
  if (!whatsappConfirmation.open) whatsappConfirmation.showModal();
}
whatsappConfirmation.addEventListener('close', () => { pendingNotificationConfirmation = null; });
function updateReminderLink() {
  const message = $('reminderMessage').value.trim();
  const link = pendingReminder && message
    ? whatsappLink(pendingReminder.phone, pendingReminder.prefill || (!pendingReminder.pasteOnly && !pendingReminder.copied) ? message : '')
    : '';
  if (link) $('reminderWhatsApp').href = link;
  else $('reminderWhatsApp').removeAttribute('href');
  $('reminderWhatsApp').setAttribute('aria-disabled', String(!link));
  return Boolean(link);
}
$('reminderMessage').addEventListener('input', () => {
  if (pendingReminder) pendingReminder.copied = false;
  updateReminderLink();
  $('reminderStatus').textContent = '';
});
$('copyReminderMessage').onclick = async () => {
  const draft = pendingReminder;
  const input = $('reminderMessage');
  const message = input.value.trim();
  const status = $('reminderStatus');
  if (!draft || !message) {
    status.textContent = 'Escribe un mensaje antes de copiarlo.';
    input.focus();
    return;
  }
  try {
    await navigator.clipboard.writeText(message);
    if (pendingReminder !== draft || input.value.trim() !== message) return;
    draft.copied = true;
    updateReminderLink();
    status.textContent = draft.prefill ? 'Mensaje copiado. Al abrir WhatsApp aparecerá listo para enviar.' : 'Mensaje copiado. Abre WhatsApp y pégalo en el chat.';
  } catch {
    input.focus();
    input.select();
    status.textContent = 'Copia el texto seleccionado y pégalo en WhatsApp.';
  }
};
$('reminderWhatsApp').addEventListener('click', event => {
  if (!updateReminderLink()) {
    event.preventDefault();
    $('reminderStatus').textContent = 'Escribe un mensaje antes de abrir WhatsApp.';
    $('reminderMessage').focus();
    return;
  }
  const {name, onConfirm} = pendingReminder;
  pendingReminder = null;
  $('reminderDialog').close();
  confirmNotification(name, onConfirm);
});

async function saveReminder(record, purpose, channel) {
  const entry = {
    reservationId: record.id,
    client: record.client, phone: record.phone, description: record.description,
    due: record.due, channel, purpose, seller, sentAt: new Date().toISOString(),
  };
  notifications.push(entry);
  try {
    await save('Notificación confirmada', reservationLabel(record) + ' · ' + channel);
  } catch (error) {
    notifications = notifications.filter(item => item !== entry);
    throw error;
  }
  render();
  $('reminderStatus').textContent = 'Envío registrado por ' + channel + '.';
}

confirmWhatsApp.onclick = async () => {
  if (!pendingNotificationConfirmation || confirmWhatsApp.disabled) return;
  confirmWhatsApp.disabled = true;
  try {
    await pendingNotificationConfirmation();
    whatsappConfirmation.close();
  } catch {
    $('whatsappConfirmationError').textContent = 'No se pudo guardar el envío. Inténtalo de nuevo.';
  } finally {
    confirmWhatsApp.disabled = false;
  }
};

const isHistorical = record => Boolean(record.deletedAt || record.nonPickup) || balance(record) === 0;
const historicalDate = record => record.deletedAt || record.nonPickup?.date || record.payments.at(-1)?.date || record.createdDate || record.due;
const canMarkNonPickup = record => !record.deletedAt && !record.nonPickup && remaining(record.due) < 0;
let balanceVisible = visibilityPreferences.get('balance');
const balanceToggle = $('toggleBalance');

function renderBalance(active) {
  $('balance').textContent = balanceVisible ? money(active.reduce((sum, record) => sum + balance(record), 0)) : '****';
  const label = balanceVisible ? 'Ocultar saldo acumulado' : 'Mostrar saldo acumulado';
  balanceToggle.setAttribute('aria-pressed', String(balanceVisible));
  balanceToggle.setAttribute('aria-label', label);
  balanceToggle.title = label;
}

balanceToggle.addEventListener('click', () => {
  balanceVisible = !balanceVisible;
  visibilityPreferences.set('balance',balanceVisible);
  renderBalance(data.filter(record => !isHistorical(record)));
});

function historyState(record) {
  if (record.deletedAt) return 'deleted';
  if (record.nonPickup) return 'nonPickup';
  return record.total > 0 ? 'withdrawn' : 'zero';
}

const historyMonthField = $('historyMonth');
const historyTotalToggle = $('toggleHistoryTotal');
const historyMonthParts = new Intl.DateTimeFormat(regionalProfile.locale, {
  year: 'numeric', month: '2-digit', timeZone: regionalProfile.timeZone,
});
const historyMonthLabel = new Intl.DateTimeFormat(regionalProfile.locale, {
  year: 'numeric', month: 'long', timeZone: 'UTC',
});
let historyTotalVisible = visibilityPreferences.get('historyTotal');

function historyMonthKey(record) {
  const date = historicalDate(record);
  if (validContactDate(date)) return date.slice(0, 7);
  const timestamp = new Date(date);
  if (!date || Number.isNaN(timestamp.getTime())) return '';
  const parts = historyMonthParts.formatToParts(timestamp);
  return parts.find(part => part.type === 'year').value + '-' + parts.find(part => part.type === 'month').value;
}

function renderHistoryTotal(records) {
  $('historyTotal').textContent = historyTotalVisible ? money(records.reduce((sum, record) => sum + record.total, 0)) : '****';
  const label = historyTotalVisible ? 'Ocultar total del histórico' : 'Mostrar total del histórico';
  historyTotalToggle.setAttribute('aria-pressed', String(historyTotalVisible));
  historyTotalToggle.setAttribute('aria-label', label);
  historyTotalToggle.title = label;
}

function newestHistoryFirst(a, b) {
  return historicalDate(b).localeCompare(historicalDate(a));
}

function historyNameKey(value) {
  return String(value ?? '').trim().toLocaleLowerCase('es-CO').normalize('NFD')
    .replace(/[\u0300\u0301\u0308]/g, '').replace(/\s+/g, ' ');
}

function renderHistory() {
  const records = data.filter(isHistorical);
  const months = [...new Set(records.map(historyMonthKey).filter(Boolean))].sort().reverse();
  const previousMonth = historyMonthField.value;
  historyMonthField.replaceChildren(new Option('Todos los meses', ''), ...months.map(month =>
    new Option(historyMonthLabel.format(new Date(month + '-01T00:00:00Z')), month)));
  if (months.includes(previousMonth)) historyMonthField.value = previousMonth;
  const month = historyMonthField.value;
  const state = $('historyState').value;
  const query = historyNameKey($('historySearch').value);
  updateSearchClear('historySearch');
  const history = records.filter(record => (!query || historyNameKey(record.client).includes(query)) &&
    (!state || historyState(record) === state) &&
    (!month || historyMonthKey(record) === month))
    .sort(newestHistoryFirst);
  renderHistoryTotal(history);
  $('historyCount').textContent = formatInteger(history.length);
  $('historyWithdrawnCount').textContent = formatInteger(history.filter(record => historyState(record) === 'withdrawn').length);
  $('historyNonPickupCount').textContent = formatInteger(history.filter(record => historyState(record) === 'nonPickup').length);
  $('reservationHistory').innerHTML = reservationRows(history, true) ||
    emptyTableRow(9, (query || state || month) ? 'No hay separados con estos filtros.' : 'Aún no hay separados en Histórico.');
}

historyMonthField.onchange = renderHistory;
$('historySearch').oninput = renderHistory;
$('historyState').onchange = renderHistory;
historyTotalToggle.onclick = () => {
  historyTotalVisible = !historyTotalVisible;
  visibilityPreferences.set('historyTotal',historyTotalVisible);
  renderHistory();
};

let listQuickFilter = 'all';
const listMobileViewport = matchMedia('(max-width: 767px)');
function matchesListQuickFilter(record) {
  if (!listMobileViewport.matches || listQuickFilter === 'all') return true;
  const days = remaining(record.due), anticipation = Number($('days').value);
  if (listQuickFilter === 'overdue') return days < 0;
  if (listQuickFilter === 'upcoming') return days >= 0 && days <= anticipation;
  return days > anticipation;
}
function setListQuickFilter(filter) {
  listQuickFilter = filter;
  document.querySelectorAll('[data-list-filter]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.listFilter === filter)));
}
$('reservationsView').addEventListener('click', event => {
  const button = event.target.closest('[data-list-filter]');
  if (!button) return;
  setListQuickFilter(button.dataset.listFilter);
  render();
});
listMobileViewport.addEventListener('change', () => { if (!$('app').hidden) render(); });

const selectedReservations = new Set();

function updateReservationSelection() {
  const visible = [...$('list').querySelectorAll('[data-select-reservation]')];
  for (const button of visible) {
    const selected = selectedReservations.has(button.dataset.selectReservation);
    button.setAttribute('aria-pressed', String(selected));
    button.closest('tr').classList.toggle('reservation-selected', selected);
  }
}

const searchClearButtons = new Map([...document.querySelectorAll('[data-clear-search]')].map(button => [button.dataset.clearSearch, button]));
function updateSearchClear(id) {
  searchClearButtons.get(id).hidden = !$(id).value;
}
for (const [id, button] of searchClearButtons) {
  button.onclick = () => {
    const input = $(id);
    input.value = '';
    input.dispatchEvent(new Event('input', {bubbles: true}));
    input.focus();
  };
}

function render() {
  closeReservationMenu();
  const active = data.filter(record => !isHistorical(record));
  renderInsights(active);
  const alertDays = Number($('days').value);
  $('activeCount').textContent = active.length;
  $('dueCount').textContent = active.filter(record => remaining(record.due) <= alertDays).length;
  renderBalance(active);
  const query = $('search').value.trim().toLocaleLowerCase();
  const rows = active.filter(record => (
    [record.client, record.phone, record.description, record.brand].join(' ').toLocaleLowerCase().includes(query)
  ) && matchesListQuickFilter(record)).sort((a, b) => a.due.localeCompare(b.due));
  const activeIds = new Set(active.map(record => String(record.id)));
  for (const id of selectedReservations) if (!activeIds.has(id)) selectedReservations.delete(id);
  const historyMatches = query ? data.filter(record =>
    isHistorical(record) && record.client.toLocaleLowerCase().includes(query)
  ).sort(newestHistoryFirst) : [];
  const historyResults = historyMatches.length
    ? '<tr role="row" class="history-results-heading"><td role="cell" colspan="9">Histórico (' +
      formatInteger(historyMatches.length) + ')</td></tr>' + reservationRows(historyMatches, true)
    : '';
  $('list').innerHTML = (reservationRows(rows) + historyResults) || emptyTableRow(9, 'No hay separados que coincidan.');
  updateSearchClear('search');
  updateReservationSelection();
  renderHistory();
}

function displayReservationPhone(phone) {
  return String(phone ?? '').trim() || 'Sin definir';
}

function reservationRows(records, historical = false) {
  return records.map(record => {
    const [label, cls] = record.deletedAt ? ['Eliminado', 'late'] : record.nonPickup ? ['No retirado', 'warn'] :
      historical && record.total > 0 ? ['Retirado', ''] : status(record);
    const daysUntilDue = remaining(record.due);
    const mobileState = daysUntilDue < 0 ? 'overdue' : daysUntilDue <= Number($('days').value) ? 'upcoming' : 'current';
    const mobileLabel = daysUntilDue < 0 ? 'Vencido hace ' + (-daysUntilDue) + ' días' : daysUntilDue === 0 ? 'Vence hoy' : daysUntilDue <= Number($('days').value) ? 'Vence en ' + daysUntilDue + ' días' : 'Vence el ' + formatCivilDate(record.due);
    const pending = balance(record);
    const id = escapeHTML(record.id);
    const name = escapeHTML(record.client);
    const clientName = historical ? name : '<button type="button" class="reservation-pick" data-select-reservation="' + id +
      '" aria-label="Seleccionar separado de ' + name + '" aria-pressed="false">' + name + '</button>';
    const pay = historical ? '' : '<button type="button" data-action="pay" data-id="' + id + '">Abonar</button>';
    const details = '<button type="button" class="secondary" data-action="details" data-id="' + id +
      '" aria-label="Ver abonos" title="Ver abonos"><svg aria-hidden="true" width="18" height="18" ' +
      'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button>';
    return '<tr role="row"' + (historical ? ' class="historical-row"' : '') + '><th role="rowheader" scope="row"><span class="reservation-client-name">' + clientName + '</span>' + '<small>' +
      escapeHTML(historical ? displayReservationPhone(record.phone) : record.phone) + '</small>' + '</th><td role="cell" class="reservation-actions"><div class="quick-actions">' + pay + details + '<button type="button" class="secondary more-actions" data-more="' + id + '" aria-haspopup="dialog" aria-expanded="false" aria-controls="reservationMenu" aria-label="Abrir acciones del separado" title="Acciones"><span aria-hidden="true">⋮</span></button></div></td><td role="cell" class="reservation-reference">' + escapeHTML(record.description) +
      (record.brand ? '<small>' + escapeHTML(record.brand) + '</small>' : '') +
      '</td>' + tableCell('Inicio', escapeHTML(record.createdDate || '—'), 'date') +
      tableCell('Vencimiento', '<span class="reservation-due-desktop">' + escapeHTML(record.due) + '<small class="tag ' + cls + '">' + label + '</small></span>' + (!historical ? '<span class="list-mobile-only list-due-row"><span class="list-state ' + mobileState + '">' + escapeHTML(mobileLabel) + '</span><time datetime="' + escapeHTML(record.due) + '">' + escapeHTML(formatCivilDate(record.due)) + '</time></span>' : ''), 'date') +
      tableCell('Total', money(record.total), 'amount') + tableCell('Abonado', money(record.total - pending), 'amount') +
      tableCell('Saldo', money(pending), 'amount pending-amount') + notificationCell(record) + '</tr>';
  }).join('');
}

function renderInsights(active) {
  const expirationRows = records => records.map(record =>
    '<li><span><strong>' + escapeHTML(record.client) + '</strong><small>' +
    escapeHTML(record.description) + '</small></span><time datetime="' +
    escapeHTML(record.due) + '">' + escapeHTML(record.due) + '</time></li>'
  ).join('');
  const byDueDate = [...active].sort((a, b) => a.due.localeCompare(b.due));
  const overdue = byDueDate.filter(record => remaining(record.due) < 0);
  const upcoming = byDueDate.filter(record => remaining(record.due) >= 0).slice(0, 5);
  $('overdueCount').textContent = overdue.length;
  $('overdueCount').hidden = overdue.length === 0;
  $('overdueList').innerHTML = expirationRows(overdue) || '<li class="insight-empty">Sin separados vencidos</li>';
  $('upcomingList').innerHTML = expirationRows(upcoming) || '<li class="insight-empty">Sin vencimientos próximos</li>';

  const references = new Map();
  for (const record of data) {
    if (record.deletedAt || record.nonPickup) continue;
    const counted = new Set();
    for (const item of recordGarments(record)) {
      const name = item.description?.trim().replace(/\s+/g, ' ');
      if (!name) continue;
      const normalized = name.toLocaleLowerCase();
      if (counted.has(normalized)) continue;
      counted.add(normalized);
      if (!references.has(normalized)) references.set(normalized, {name, count: 0});
      references.get(normalized).count++;
    }
  }
  const ranking = [...references.values()].sort((a, b) =>
    b.count - a.count || a.name.localeCompare(b.name, 'es')
  ).slice(0, 5);
  $('popularList').innerHTML = ranking.map(({name, count}) =>
    '<li><strong>' + escapeHTML(name) + '</strong><span class="tag">' + count + '</span></li>'
  ).join('') || '<li class="insight-empty">Sin referencias registradas</li>';
}

const viewButtons = document.querySelectorAll('[data-view]');
const mobileNavigation = window.matchMedia('(max-width: 767px)');
const menuToggle = $('menuToggle');
menuToggle.onclick = () => {
  const collapsed = $('app').classList.toggle('sidebar-collapsed');
  menuToggle.setAttribute('aria-expanded', String(!collapsed));
  menuToggle.setAttribute('aria-label', collapsed ? 'Expandir menú' : 'Comprimir menú');
};

const settingsToggle = $('settingsToggle');
function setSettingsOpen(open) {
  $('settingsItems').hidden = !open;
  settingsToggle.setAttribute('aria-expanded', String(open));
}
settingsToggle.onclick = () => setSettingsOpen($('settingsItems').hidden);
document.addEventListener('click', event => {
  if (mobileNavigation.matches && !$('mainMenu').contains(event.target)) setSettingsOpen(false);
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !mobileNavigation.matches || $('settingsItems').hidden || document.querySelector('dialog[open]')) return;
  setSettingsOpen(false);
  settingsToggle.focus();
});
$('sidebarCreate').onclick = () => {
  showView('reservationsView');
  $('newBtn').click();
};

function startApplicationView() {
  showView('reservationsView');
  digitalController?.connectAfterLogin();
}
function showView(id) {
  const currentButton=Array.from(viewButtons).find(button=>button.dataset.view===id);
  $('mobileViewTitle').textContent=currentButton?.getAttribute?.('aria-label')||'Lista Separados';
  if (mobileNavigation.matches) setSettingsOpen(false);
  $('newBtn').hidden = id !== 'reservationsView';
  if (id === 'contactsView') {
    $('contactSearch').value = '';
    renderContacts();
  }
  if (id === 'activityView') renderActivity();
  globalThis.cashMobile?.navigate(id);
  if (id === 'movementsView') renderMovements();
  if (id === 'movementSettingsView') renderMovementSettings();
  window.scrollTo(0, 0);
  document.querySelectorAll('.app-view').forEach(view => { view.hidden = view.id !== id; });
  digitalController?.setActive(id === 'digitalPaymentsView');
  viewButtons.forEach(button => {
    if (button.dataset.view === id) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
}
viewButtons.forEach(button => { button.onclick = () => showView(button.dataset.view); });
$('sidebarImport').onclick = () => {
  showView('contactsView');
  $('contactsImport').click();
};
document.querySelectorAll('[data-file]').forEach(button => {
  button.onclick = () => $(button.dataset.file).click();
});
$('sidebarExport').onclick = () => {
  showView('contactsView');
  $('contactFrom').focus();
};

function phoneKey(value) {
  const phone = String(value ?? '').trim().replace(/[\s().-]/g, '');
  if (/^(?:(?:\+|00)?57)?3\d{9}$/.test(phone)) return '+57' + phone.slice(-10);
  if (!/^\+?\d{7,15}$/.test(phone)) return '';
  return phone.startsWith('00') ? '+' + phone.slice(2) : phone;
}

function whatsappLink(phone, message) {
  if (!/^\+[1-9]\d{6,14}$/.test(phone) && !/^57\d{10}$/.test(phone)) return '';
  const chat = 'https://wa.me/' + phone.replace(/^\+/, '');
  return message ? chat + '?text=' + encodeURIComponent(message) : chat;
}

const storeTikTok = 'https://www.tiktok.com/@koquetas_boutique4';

function whatsappMessageLink(phone, message, label, attributes = '') {
  const link = whatsappLink(phoneKey(phone), message);
  if (!link) return '<span class="field-help">Revisa el indicativo de WhatsApp</span>';
  return '<a class="secondary social-link" href="' + escapeHTML(link) +
    '" target="_blank" rel="noopener noreferrer" ' + attributes + '>' + label + '</a>';
}


function registrationMessage(name) {
  return [
    'Hola ' + name + ', ¡gracias por elegir *Koquetas Boutique*! \u{1F496}',
    '¡Tus prendas favoritas te esperan!',
    '\u{1F495} Guarda nuestro WhatsApp y síguenos en TikTok para descubrir nuevos modelos y novedades.',
    storeTikTok,
  ].join('\n\n');
}

function socialInvitationMessage(name) {
  return 'Hola ' + name + ', somos *Koquetas Boutique*. \u{1F496}\n\n' +
    '\u{1F495} Guarda nuestro WhatsApp y síguenos en TikTok para descubrir nuevos modelos y novedades.\n\n' + storeTikTok;
}

function openSocialInvitation(name, phone, onConfirm) {
  openWhatsAppDraft({name, phone, title: 'Invitar a redes', message: socialInvitationMessage(name), onConfirm});
}

function socialInvitationLink(name, phone, index) {
  return whatsappMessageLink(phone, socialInvitationMessage(name), 'Invitar a redes', index === undefined ? '' : 'data-notify-contact="' + index + '"');
}

function purchaseThankYouMessage(name) {
  return 'Hola ' + name + ', ¡gracias por comprar en *Koquetas Boutique*! 💖\n\n' +
    '💕 Guarda nuestro WhatsApp y síguenos en TikTok para descubrir nuevos modelos y novedades...\n' +
    storeTikTok;
}

function openPurchaseThankYou(record) {
  openWhatsAppDraft({name: record.client, phone: record.phone, title: 'Agradecer compra',
    allowCopyWithoutPhone: true,
    message: purchaseThankYouMessage(record.client),
    prefill: true, onConfirm: () => saveSocialNotification(record, 'thanks')});
}

function contactKey(name, phone) {
  const normalizedName = name.trim().replace(/\s+/g, ' ').normalize('NFC').toLocaleLowerCase('es-CO');
  return JSON.stringify([normalizedName, phoneKey(phone) || phone.trim()]);
}

function contactsWithReservations(existing, records, createdOn) {
  const positions = new Map(existing.map((contact, index) => [contactKey(contact.name, contact.phone), index]));
  let updated = existing;
  for (const record of records) {
    const name = record.client?.trim();
    const phone = record.phone?.trim();
    if (!name || !phone) continue;
    const identity = contactKey(name, phone);
    const index = positions.get(identity);
    if (index !== undefined && updated[index].isClient) continue;
    if (updated === existing) updated = [...existing];
    if (index !== undefined) {
      updated[index] = {...updated[index], isClient: true};
    } else {
      positions.set(identity, updated.length);
      updated.push({name, phone, isClient: true, origin: "reservation", createdBy: record.createdBy, createdOn});
    }
  }
  return updated;
}

let filledClient = '';
function resetClientMatch() {
  filledClient = '';
  $('clientMatch').textContent = '';

}
$('client').oninput = resetClientMatch;
$('phone').oninput = () => {
  if ($('editId').value) return;
  const client = $('client');
  if (filledClient && client.value === filledClient) client.value = '';
  resetClientMatch();
  if (client.value.trim()) return;

  const phone = phoneKey($('phone').value);
  if (!phone) return;
  const names = new Map();
  for (const {name, phone: savedPhone} of contacts) {
    if (phoneKey(savedPhone) === phone && name?.trim()) names.set(name.trim().toLocaleLowerCase(), name.trim());
  }
  for (const record of data) {
    if (phoneKey(record.phone) !== phone || !record.client?.trim()) continue;
    const name = record.client.trim();
    if (!names.has(name.toLocaleLowerCase())) names.set(name.toLocaleLowerCase(), name);
  }
  if (names.size === 1) {
    client.value = filledClient = names.values().next().value;
    $('clientMatch').textContent = 'Nombre completado con el teléfono guardado.';
  } else if (names.size > 1) {
    $('clientMatch').textContent = 'Este teléfono coincide con varios nombres. Escribe el nombre de la clienta.';
  }
};

function downloadFile(content, type, filename) {
  const url = URL.createObjectURL(new Blob([content], {type}));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value, isPhone = false) {
  const text = String(value);
  const formula = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text);
  const safeValue = formula && !(isPhone && phoneKey(text)) ? "'" + text : text;
  return '"' + safeValue.replace(/"/g, '""') + '"';
}
const selectedContacts = new Set();
let visibleContactIndices = [];
let exportingContacts = false;

$('contactsExport').onclick = async () => {
  if (!selectedContacts.size || exportingContacts) return;
  const rows = contacts.filter((_, index) => selectedContacts.has(index)).map(contact =>
    [csvCell(contact.name), csvCell(contact.phone, true), csvCell(contact.createdOn || '')].join(',')
  );
  exportingContacts = true;
  updateContactSelection();
  try {
    await save('Contactos exportados', String(rows.length));
    downloadFile('\uFEFF' + ['Name,Phone 1 - Value,Fecha de creación', ...rows].join('\r\n'), 'text/csv;charset=utf-8', 'separados-contactos.csv');
  } catch {
    $('contactsStatus').textContent = 'No se pudo registrar la exportación.';
  } finally {
    exportingContacts = false;
    updateContactSelection();
  }
};

function updateAuthMode() {
  const file = $('loginBackup').files[0];
  const creating = !file && !localStorage.getItem(storageKey);
  $('authTitle').textContent = creating ? 'Crea tu contraseña' : 'Abrir tu información';
  $('authHelp').textContent = file ? 'Usa la contraseña con la que guardaste la copia.' :
    creating ? 'Usa al menos 12 caracteres y un correo donde puedas guardar tu código.' : 'Ingresa la contraseña de este dispositivo.';
  $('confirmLabel').hidden = !creating;
  for (const id of ['passwordConfirm', 'recoveryEmail']) {
    $(id).required = creating;
    $(id).disabled = !creating;
  }
  $('authSubmit').textContent = file ? 'Importar y abrir' : 'Continuar';
  $('clearLoginBackup').hidden = !file;
  $('loginBackupStatus').hidden = !file;
  $('loginBackupStatus').textContent = file ? file.name : '';
}

$('loginBackup').onchange = () => {
  $('authError').textContent = '';
  updateAuthMode();
};
$('clearLoginBackup').onclick = () => {
  $('loginBackup').value = '';
  updateAuthMode();
};

const standardLogo = 'logo-tienda.svg';
const maxLogoData = 300000;

function safeStoreLogo(value) {
  return typeof value === 'string' && value.length <= maxLogoData &&
    /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : '';
}

function applyStoreLogo() {
  const src = storeLogo || standardLogo;
  $('storeLogo').src = src;
  $('storeLogo').classList.toggle('generic-logo', !storeLogo);
  $('storeLogoPreview').src = src;
  $('storeFavicon').href = src;
  $('storeFavicon').type = storeLogo ? 'image/png' : 'image/svg+xml';
  $('resetStoreLogo').disabled = !storeLogo;
}

async function resizeStoreLogo(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 4000000) {
    throw Error('Selecciona una imagen PNG, JPG o WebP de hasta 4 MB.');
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 320 / image.naturalWidth, 160 / image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const result = safeStoreLogo(canvas.toDataURL('image/png'));
    if (!result) throw Error('No se pudo preparar el logo. Prueba con una imagen más pequeña.');
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}

let updatingStoreLogo = false;
async function changeStoreLogo(file = null) {
  if (updatingStoreLogo || !key) return;
  updatingStoreLogo = true;
  const currentKey = key;
  const previous = storeLogo;
  const status = $('storeLogoStatus');
  status.textContent = '';
  try {
    const next = file ? await resizeStoreLogo(file) : '';
    if (key !== currentKey || $('lock').disabled) return;
    storeLogo = next;
    await save(file ? 'Logo de la tienda actualizado' : 'Logo estándar restaurado');
    if (key !== currentKey) return;
    applyStoreLogo();
    status.textContent = file ? 'Logo guardado en la copia cifrada.' : 'Logo estándar activado.';
  } catch (error) {
    if (key === currentKey) {
      storeLogo = previous;
      status.textContent = error.message || 'No se pudo guardar el logo.';
    }
  } finally {
    updatingStoreLogo = false;
  }
}

$('storeLogoFile').onchange = async event => {
  const input = event.target;
  if (input.files[0]) await changeStoreLogo(input.files[0]);
  input.value = '';
};
$('resetStoreLogo').onclick = () => changeStoreLogo();

function locked() {
  cancelMovementDigitalEditor(false);
  if($('mvClosing').open) $('mvClosing').close();
  movementClosingDay='';
  $('mvBaseForm').reset();$('mvBaseMessage').textContent='';
  $('mvCloseForm').reset();$('mvCloseSummary').replaceChildren();$('mvCloseError').textContent='';$('mvCloseDate').textContent='';
  selectedReservations.clear();
  $('search').value = '';
  $('historySearch').value = '';
  updateSearchClear('historySearch');
  updateSearchClear('search');
  closeReservationMenu();
  balanceVisible = false;
  renderBalance([]);
  historyTotalVisible = false;
  renderHistoryTotal([]);
  setSettingsOpen(false);
  key = null;
  showView('reservationsView');
  $('authForm').reset();
  $('authForm').querySelectorAll('[data-password][aria-pressed="true"]').forEach(button => button.click());
  key = null;
  digitalPayments = DigitalPayments.normalizeState();
  movements = Movements.normalize();
  movementOmitted.clear();
  clearMovementSelection();movementValueCells.clear();movementSelectionContext='';
  for(const id of ['mvFilterType','mvFilterAccount','mvTableTotals']) $(id).value='';
  $('mvTableTotals').textContent=''; $('mvClearOmitted').hidden=true;
  movementDefaultType='sale';
  stopMovementRowDrag();movementRenderedRows=[];movementRowHandles.clear();
  resetMovementForm();
  globalThis.cashMobile?.reset();
  $('mvList').replaceChildren();
  for(const id of ['mvDifference','mvMessage']) $(id).textContent='';
  $('mvCounted').value=''; $('mvSearch').value=''; $('mvDay').value=DigitalPayments.civilDate();
  digitalController?.reset();
  salt = null;
  recoveryKey = null;
  data = [];
  contacts = [];
  selectedContacts.clear();
  $('contactSearch').value = '';
  $('contactFrom').value = '';
  $('contactTo').value = '';
  notifications = [];
  activity = [];
  storeLogo = '';
  applyStoreLogo();
  $('storeLogoStatus').textContent = '';
  seller = '';
  updateSessionSeller();
  $('activityList').textContent = '';
  $('loginBackup').value = '';
  $('authError').textContent = '';
  $('app').hidden = true;
  $('auth').hidden = false;
  $('lock').hidden = true;
  updateAuthMode();
}

function generateRecoveryCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}
const formatRecoveryCode = code => code.match(/.{1,8}/g).join('-');

function showSignupRecovery(email, code) {
  const formatted = formatRecoveryCode(code);
  const recipient = encodeURIComponent(email).replace('%40', '@');
  const subject = encodeURIComponent('Código de recuperación de Lista Separados');
  const body = encodeURIComponent('Código de recuperación de Lista Separados:\n\n' + formatted);
  $('signupRecoveryCode').textContent = formatted;
  $('signupRecoveryMail').href = 'mailto:' + recipient + '?subject=' + subject + '&body=' + body;
  $('signupRecoveryDialog').showModal();
}

$('signupRecoveryDialog').addEventListener('close', () => {
  $('signupRecoveryCode').textContent = '';
  $('signupRecoveryMail').removeAttribute('href');
});

function useVault(vault) {
  movementDefaultType='sale';
  movementOmitted.clear();
  digitalController?.reset();
  digitalPayments = DigitalPayments.normalizeState(vault.digitalPayments);
  movements = Movements.normalize(vault.movements);
  selectedReservations.clear();
  data = vault.result;
  contacts = vault.contacts;
  selectedContacts.clear();
  notifications = vault.notifications;
  activity = vault.activity;
  key = vault.k;
  balanceVisible=visibilityPreferences.get('balance');historyTotalVisible=visibilityPreferences.get('historyTotal');
  salt = vault.s;
  recoveryKey = vault.recoveryKey;
  storeLogo = safeStoreLogo(vault.storeLogo);
  applyStoreLogo();
}

async function restoreBackup(vault, actor) {
  await saveQueue;
  const restored = {
    ...vault,
    contacts: contactsWithReservations(vault.contacts, vault.result),
    activity: [...vault.activity, activityItem('Copia de seguridad importada', '', actor)],
  };
  const raw = await seal({
    records: restored.result, contacts: restored.contacts, notifications: restored.notifications, activity: restored.activity, storeLogo: restored.storeLogo, digitalPayments: DigitalPayments.normalizeState(restored.digitalPayments), movements: Movements.normalize(restored.movements),
  }, restored.k, restored.s, restored.recoveryKey);
  localStorage.setItem(storageKey, raw);
  useVault(restored);
}

$('authForm').onsubmit = async event => {
  event.preventDefault();
  const submit = $('authSubmit');
  const error = $('authError');
  if (submit.disabled) return;
  submit.disabled = true;
  error.textContent = '';
  try {
    const name = normalizeInitialCapital($('sellerName').value);
    if (!name) throw Error('Escribe el nombre del vendedor o vendedora.');
    if (!window.isSecureContext || !crypto.subtle) throw Error('Abre la aplicación en HTTPS o localhost.');
    const password = $('password').value;
    const file = $('loginBackup').files[0];
    const local = localStorage.getItem(storageKey);
    let signupCode, email;
    if (file) {
      if (file.size > 5000000) throw Error('La copia es demasiado grande.');
      const backup = await openVault(await file.text(), password);
      if (local && !confirm('La copia reemplazará todos los datos de este navegador. ¿Continuar?')) return;
      await restoreBackup(backup, name);
    } else if (local) {
      const vault = await openVault(local, password);
      useVault(vault);
      contacts = contactsWithReservations(vault.contacts, data);
      if (contacts !== vault.contacts) await save();
    } else {
      if (password !== $('passwordConfirm').value) throw Error('Las contraseñas no coinciden.');
      email = $('recoveryEmail').value.trim();
      if (!email || !$('recoveryEmail').checkValidity()) throw Error('Ingresa un correo de recuperación válido.');
      const nextSalt = crypto.getRandomValues(new Uint8Array(16));
      const nextKey = await derive(password, nextSalt);
      signupCode = generateRecoveryCode();
      const nextRecovery = await crypto.subtle.importKey(
        'raw', Uint8Array.from(signupCode.match(/../g), hex => parseInt(hex, 16)), 'AES-GCM', true, ['encrypt', 'decrypt'],
      );
      const empty = {records: [], contacts: [], notifications: [], activity: []};
      localStorage.setItem(storageKey, await seal(empty, nextKey, nextSalt, nextRecovery));
      useVault({...empty, result: empty.records, k: nextKey, s: nextSalt, recoveryKey: nextRecovery});
    }
    seller = name;
    updateSessionSeller();
    $('authForm').reset();
    $('loginBackup').value = '';
    $('auth').hidden = true;
    $('app').hidden = false;
    $('lock').hidden = false;
    render();
    renderContacts();
    startApplicationView();
    if (signupCode) showSignupRecovery(email, signupCode);
  } catch (err) {
    error.textContent = err.name === 'OperationError' ? 'Contraseña incorrecta o copia dañada.' : err.message;
  } finally {
    submit.disabled = false;
  }
};

const colombiaDateFormat = new Intl.DateTimeFormat(regionalProfile.locale, {
  timeZone: regionalProfile.timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
});
function colombiaDate(date = new Date()) {
  const parts = Object.fromEntries(colombiaDateFormat.formatToParts(date).map(({type, value}) => [type, value]));
  return parts.year + '-' + parts.month + '-' + parts.day;
}
function backupFilename() {
  return colombiaDate() + '-separados-copia-cifrada.json';
}
$('lock').onclick = async () => {
  const button = $('lock');
  if (button.disabled) return;
  if (!localStorage.getItem(storageKey)) { locked(); return; }
  button.disabled = true;
  try {
    const filename = backupFilename();
    const handle = window.showSaveFilePicker ? await window.showSaveFilePicker({
      suggestedName: filename, types: [{description: 'Copia cifrada', accept: {'application/json': ['.json']}}],
    }) : null;
    await saveQueue;
    const raw = localStorage.getItem(storageKey);
    if (handle) {
      const writer = await handle.createWritable();
      await writer.write(raw);
      await writer.close();
    } else {
      downloadFile(raw, 'application/json', filename);
    }
    locked();
  } catch (err) {
    if (err.name !== 'AbortError') alert('No se pudo guardar la copia. La aplicación permanece abierta: ' + err.message);
  } finally {
    button.disabled = false;
  }
};
$('search').oninput = render;
$('days').onchange = render;

let garments = [];
let editingGarment = null;
const defaultGarmentColor = 'Sin definir';
const garmentFields = ['description', 'brand', 'garmentColor', 'quantity', 'unitPrice'];

function recordGarments(record) {
  return record.garments || [{
    description: record.description, brand: record.brand || '', quantity: 1, unitPrice: record.total,
  }];
}

function normalizeInitialCapital(value) {
  const text = value.trim().toLocaleLowerCase('es-CO');
  return text.charAt(0).toLocaleUpperCase('es-CO') + text.slice(1);
}
function garmentDraft() {
  const value = $('quantity').value.trim();
  return {
    description: $('description').value.trim(),
    brand: normalizeInitialCapital($('brand').value),
    color: normalizeInitialCapital($('garmentColor').value) || defaultGarmentColor,
    quantity: /^\d+$/.test(value) ? Number(value) : NaN,
    unitPrice: readPesos('unitPrice'),
  };
}

const garmentValue = item => item.quantity * item.unitPrice;
const garmentTotal = () => garments.reduce((sum, item) => sum + garmentValue(item), 0);

function refreshGarmentSubtotal() {
  const item = garmentDraft();
  const subtotal = $('garmentSubtotal');
  subtotal.hidden = !(item.quantity > 1 && item.unitPrice >= 0 && Number.isSafeInteger(garmentValue(item)));
  subtotal.textContent = subtotal.hidden ? '' : 'Subtotal de esta prenda: ' + money(garmentValue(item));
  $('garmentError').textContent = '';
}

function loadGarmentDraft(item = null) {
  editingGarment = item;
  $('description').value = item?.description || '';
  $('brand').value = item?.brand || '';
  $('garmentColor').value = item?.color || defaultGarmentColor;
  $('quantity').value = item?.quantity ?? 1;
  $('unitPrice').value = item ? formatPesos(String(item.unitPrice)) : '';
  const add = $('addGarment');
  const label = item ? 'Actualizar prenda' : 'Agregar prenda';
  add.textContent = item ? '✓' : '+';
  add.title = label;
  add.setAttribute('aria-label', label);
  refreshGarmentSubtotal();
}

function renderGarments() {
  $('garmentList').innerHTML = garments.map((item, index) =>
    '<tr role="row"><th role="rowheader" scope="row">' + escapeHTML(item.description) + '</th>' +
    tableCell('Marca', escapeHTML(item.brand || '—')) + tableCell('Color', escapeHTML(item.color || defaultGarmentColor)) +
    tableCell('Cantidad', item.quantity, 'amount') + tableCell('Valor unitario', money(item.unitPrice), 'amount') +
    tableCell('Subtotal', money(garmentValue(item)), 'amount') + '<td role="cell" class="garment-controls"><div class="garment-actions">' +
    '<button type="button" class="secondary" data-edit-garment="' + index + '">Editar</button>' +
    '<button type="button" class="secondary" data-remove-garment="' + index + '">Quitar</button>' +
    '</div></td></tr>'
  ).join('') || emptyTableRow(7, 'Agrega una prenda para comenzar.');
  $('total').value = money(garmentTotal());
}

function addGarment() {
  const item = garmentDraft();
  const subtotal = garmentValue(item);
  const previous = editingGarment ? garmentValue(editingGarment) : 0;
  if (!item.description || item.quantity < 1 || item.unitPrice < 0 ||
      !Number.isSafeInteger(item.quantity) || !Number.isSafeInteger(item.unitPrice) ||
      !Number.isSafeInteger(subtotal) || !Number.isSafeInteger(garmentTotal() - previous + subtotal)) {
    $('garmentError').textContent = 'Ingresa la prenda, una cantidad entera mayor que cero y un valor unitario de $0 o más.';
    return false;
  }
  if (editingGarment) garments = garments.map(current => current === editingGarment ? item : current);
  else garments.push(item);
  loadGarmentDraft();
  renderGarments();
  return true;
}

function addGarmentAndFocus() {
  if (addGarment()) $('description').focus();
}

for (const id of garmentFields) {
  const field = $(id);
  field.addEventListener('input', refreshGarmentSubtotal);
  field.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    addGarmentAndFocus();
  });
}
$('addGarment').onclick = addGarmentAndFocus;
$('garmentList').onclick = event => {
  const edit = event.target.closest('[data-edit-garment]');
  const remove = event.target.closest('[data-remove-garment]');
  if (edit) {
    loadGarmentDraft(garments[Number(edit.dataset.editGarment)]);
    $('description').focus();
  } else if (remove) {
    const [item] = garments.splice(Number(remove.dataset.removeGarment), 1);
    if (editingGarment === item) loadGarmentDraft();
    renderGarments();
    $('description').focus();
  }
};

function clearInitialError() {
  $('initialError').textContent = '';
  $('initial').removeAttribute('aria-invalid');
}
function markInitialError(message) {
  $('initialError').textContent = message;
  $('initial').setAttribute('aria-invalid', 'true');
}
$('initial').addEventListener('input', clearInitialError);
$('initial').addEventListener('invalid', () => markInitialError('Ingresa un valor mayor que $0.'));
$('initial').addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  if (!event.repeat) $('editForm').requestSubmit();
});

$('noPhone').onchange = () => {
  const phone = $('phone');
  phone.disabled = $('noPhone').checked;
  if (phone.disabled) phone.value = '';
  else phone.focus();
};

function openEditor(record = null) {
  $('editForm').reset();
  resetClientMatch();
  clearInitialError();
  $('editId').value = record?.id || '';
  $('client').value = record?.client || '';
  $('phone').value = record?.phone || '';
  $('phoneOptional').hidden = !record;
  $('noPhone').checked = Boolean(record && !record.phone);
  $('phone').disabled = $('noPhone').checked;
  const dateLocked = Boolean(record?.extensions?.length);
  $('startDate').value = record ? record.createdDate || '' : dateString(new Date());
  $('startDate').disabled = dateLocked;
  $('startDate').required = !dateLocked && (!record || Boolean(record.createdDate));
  $('startDateHelp').textContent = dateLocked ? 'La fecha de inicio no se puede cambiar porque este separado tiene una excepción de plazo registrada.' : '';
  $('due').value = record?.due || '';
  if ($('startDate').value) updateDueFromStart();
  $('initial').disabled = Boolean(record);
  $('editTitle').textContent = record ? 'Editar separado' : 'Nuevo separado';
  $('editError').textContent = '';
  garments = record ? [...recordGarments(record)] : [];
  loadGarmentDraft();
  renderGarments();
  $('editor').showModal();
}
$('newBtn').onclick = () => openEditor();
const suggestedPaymentExtensionDays = 5;

function dueFromStart(startDate, record) {
  if (record && (!startDate || record.createdDate === startDate)) return record.due;
  if (!startDate) return '';
  const extraDays = record?.payments.reduce((sum, payment) => sum + (payment.extensionDays || 0), 0) || 0;
  const initialDue = addMonth(startDate);
  return extraDays ? addDays(initialDue, extraDays) : initialDue;
}

function updateDueFromStart() {
  if ($('startDate').disabled) return;
  const record = data.find(item => item.id === $('editId').value);
  $('due').value = dueFromStart($('startDate').value, record);
}
$('startDate').addEventListener('input',updateDueFromStart);
$('startDate').addEventListener('change',updateDueFromStart);
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('editForm').onsubmit = async event => {
  event.preventDefault();
  const error = $('editError');
  error.textContent = '';
  clearInitialError();
  const old = data.find(record => record.id === $('editId').value);
  const initial = readPesos('initial');
  if (!old && (!Number.isSafeInteger(initial) || initial <= 0)) {
    markInitialError('Ingresa un valor mayor que $0.');
    $('initial').focus();
    return;
  }
  const draft = garmentDraft();
  const hasDraft = editingGarment || draft.description || draft.brand || draft.color !== defaultGarmentColor ||
    $('unitPrice').value.trim() || $('quantity').value.trim() !== '1';
  if (hasDraft && !addGarment()) return;
  if (!garments.length) {
    $('garmentError').textContent = 'Agrega al menos una prenda.';
    $('description').focus();
    return;
  }

  const total = garmentTotal();
  const paid = old ? old.payments.reduce((sum, payment) => sum + payment.amount, 0) : initial;
  if (!old && initial > total) {
    markInitialError('El abono inicial no puede superar el total del separado.');
    $('initial').focus();
    return;
  }
  if (!Number.isSafeInteger(total) || total < 0 || !Number.isSafeInteger(paid) || paid < 0 || paid > total) {
    error.textContent = 'El total debe ser de $0 o más y cubrir los abonos.';
    return;
  }

  const startDate = $('startDate').value;
  const startDateLocked = $('startDate').disabled;
  const row = {
    id: old?.id || crypto.randomUUID(),
    client: $('client').value.trim(),
    phone: $('noPhone').checked ? '' : $('phone').value.trim(),
    description: [...new Set(garments.map(item => item.description))].join(', '),
    brand: [...new Set(garments.map(item => item.brand).filter(Boolean))].join(', '),
    garments: [...garments],
    createdBy: old ? old.createdBy : seller,
    updatedBy: seller,
    due: startDateLocked ? old.due : dueFromStart(startDate, old),
    createdDate: startDateLocked ? old.createdDate : startDate,
    extensions: old?.extensions || [],
    pickupChanges: old?.pickupChanges || [],
    total,
    payments: old ? old.payments : paid ? [{amount: paid, note: 'Abono inicial', seller, date: new Date().toISOString()}] : [],
  };
  if (!row.client) {
    error.textContent = 'Completa el nombre de la clienta.';
    return;
  }

  const previous = data;
  const previousContacts = contacts;
  contacts = contactsWithReservations(contacts, [row], colombiaDate());
  data = old ? data.map(record => record === old ? row : record) : [...data, row];
  const submit = event.currentTarget.querySelector('button[type="submit"], .actions button:not([type])');
  submit.disabled = true;
  try {
    await save(old ? 'Separado editado' : 'Separado creado', reservationLabel(row));
  } catch {
    data = previous;
    contacts = previousContacts;
    error.textContent = 'No se pudo guardar el separado. Inténtalo de nuevo.';
    return;
  } finally {
    submit.disabled = false;
  }
  $('editor').close();
  render();
  if (contacts !== previousContacts) renderContacts();
};
let nonPickupId = null;
let recordedEvidence = [];
let manualEvidence = [];

function notificationsForReservation(record) {
  return notifications.filter(entry => {
    if (entry.reservationId) return entry.reservationId === record.id;
    return Boolean(record.phone && entry.phone) && entry.description === record.description && entry.due === record.due &&
      contactKey(entry.client, entry.phone) === contactKey(record.client, record.phone);
  });
}

function notificationType(entry) {
  switch (entry.purpose) {
    case 'registration': return 'Registro';
    case 'thanks': return 'Agradecimiento';
    case 'social': return 'Redes';
    default: return 'Recordatorio';
  }
}

function notificationCell(record) {
  const counts = new Map();
  for (const entry of notificationsForReservation(record)) {
    const type = notificationType(entry);
    counts.set(type, (counts.get(type) || 0) + 1);
  }
  const labels = [...counts].map(([type, count]) => '<span class="tag">' + type + (count > 1 ? ' ×' + count : '') + '</span>').join('');
  const missingPhone = !record.phone?.trim() ? '<span class="tag reservation-no-phone"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg>Sin número</span>' : '';
  const content = missingPhone + labels;
  return tableCell('Notificaciones', content || '—', 'reservation-notifications' + (content ? '' : ' no-notifications'));
}

function reservationNotifications(record) {
  return notificationsForReservation(record).map(entry => ({date: entry.sentAt, channel: entry.channel, seller: entry.seller, note: notificationType(entry)}));
}

function evidenceHTML(items) {
  if (!items.length) return '<p class="detail-empty">Sin notificaciones registradas.</p>';
  return '<ul class="detail-history">' + [...items].sort((a, b) => a.date.localeCompare(b.date)).map(item => {
    const date = item.date.includes('T') ? notificationDate.format(new Date(item.date)) : item.date.split('-').reverse().join('/');
    return '<li><div><strong>' + escapeHTML(item.channel) + '</strong><time>' + escapeHTML(date) +
      '</time></div><small>' + escapeHTML([item.note, item.seller].filter(Boolean).join(' · ')) + '</small></li>';
  }).join('') + '</ul>';
}

function openNonPickup(record) {
  if (!canMarkNonPickup(record)) return;
  nonPickupId = record.id;
  recordedEvidence = reservationNotifications(record);
  manualEvidence = [];
  $('nonPickupForm').reset();
  $('nonPickupCustomer').textContent = reservationLabel(record);
  $('nonPickupDate').max = colombiaDate();
  $('nonPickupError').textContent = '';
  $('nonPickupNotifications').innerHTML = evidenceHTML(recordedEvidence);
  $('nonPickupDialog').showModal();
}

function addNonPickupEvidence(required) {
  const date = $('nonPickupDate').value;
  const note = $('nonPickupNote').value.trim();
  if (!required && !date && !note) return true;
  if (!date || date > colombiaDate() || !note) {
    $('nonPickupError').textContent = 'Ingresa la fecha y el detalle de la evidencia. Usa una fecha de hoy o anterior.';
    return false;
  }
  manualEvidence.push({date, note, channel: $('nonPickupChannel').value, seller});
  $('nonPickupDate').value = '';
  $('nonPickupNote').value = '';
  $('nonPickupNotifications').innerHTML = evidenceHTML([...recordedEvidence, ...manualEvidence]);
  return true;
}

$('addNonPickupEvidence').onclick = () => {
  $('nonPickupError').textContent = '';
  addNonPickupEvidence(true);
};

$('nonPickupForm').onsubmit = async event => {
  event.preventDefault();
  const button = $('saveNonPickup');
  if (button.disabled) return;
  const record = data.find(item => item.id === nonPickupId);
  const comment = $('nonPickupComment').value.trim();
  if (!record || !canMarkNonPickup(record) || !comment) {
    $('nonPickupError').textContent = 'El separado debe estar vencido y tener un comentario.';
    return;
  }
  $('nonPickupError').textContent = '';
  if (!addNonPickupEvidence(false)) return;

  const previous = data;
  const nonPickup = {
    date: new Date().toISOString(), seller, comment,
    evidence: [...reservationNotifications(record), ...manualEvidence],
  };
  data = data.map(item => item === record ? {...item, nonPickup} : item);
  button.disabled = true;
  try {
    await save('Separado anulado por falta de retiro', reservationLabel(record));
  } catch {
    data = previous;
    $('nonPickupError').textContent = 'No se pudo anular el separado. Inténtalo de nuevo.';
    return;
  } finally {
    button.disabled = false;
  }
  $('nonPickupDialog').close();
  $('historyState').value = 'nonPickup';
  render();
  showView('historyView');
};

let pickupTarget = null;
function openPickupChange(record) {
  pickupTarget = {record, amount: balance(record)};
  $('changePickupForm').reset();
  $('changePickupInfo').textContent = [reservationLabel(record), formatCivilDate(colombiaDate()),
    'Saldo ' + money(pickupTarget.amount)].join(' · ');
  $('pickupPaidLabel').textContent = 'Confirmo que recibí ' + money(pickupTarget.amount) + ' y entregué las prendas.';
  $('changePickupMode').onchange();
  $('changePickupDialog').showModal();
}
$('changePickupMode').onchange = () => {
  const paid = $('changePickupMode').value === 'withdrawn';
  $('pickupReceipt').hidden = !paid;
  $('pickupPaid').checked = false;
  $('pickupPaid').required = paid;
  $('changePickupError').textContent = '';
  $('changePickupHint').textContent = paid
    ? 'Se registrará el saldo completo como abono y quedará en Histórico como retirado.'
    : 'Volverá a Separados con el mismo saldo y vencimiento.';
  $('savePickupChange').textContent = paid ? 'Registrar pago y retiro' : 'Reactivar';
};

function changePickupState(record, mode, comment, confirmed, expectedAmount) {
  if (!record || !reservationActionAllowed(record, 'changePickup') || balance(record) !== expectedAmount ||
      !['active', 'withdrawn'].includes(mode) || !comment.trim() || comment.length > 600 ||
      (mode === 'withdrawn' && !confirmed)) return null;
  const date = new Date().toISOString();
  const {nonPickup, ...next} = record;
  const change = {nonPickup, date, seller, mode, comment: comment.trim()};
  next.pickupChanges = [...(record.pickupChanges || []), change];
  if (mode === 'withdrawn') {
    next.payments = [...record.payments, {amount: expectedAmount, date, seller, extensionDays: 0,
      note: 'Pago final al retirar'}];
  }
  return next;
}

$('changePickupForm').onsubmit = async event => {
  event.preventDefault();
  const button = $('savePickupChange');
  if (button.disabled || !pickupTarget) return;
  const {record, amount} = pickupTarget;
  const mode = $('changePickupMode').value;
  const error = $('changePickupError');
  const next = changePickupState(record, mode, $('changePickupComment').value, $('pickupPaid').checked, amount);
  if (!next || !data.includes(record)) {
    error.textContent = 'Revisa el comentario y la confirmación. Si cambió el saldo, vuelve a abrir el separado.';
    return;
  }
  const previous = data;
  data = data.map(item => item === record ? next : item);
  button.disabled = true;
  try {
    await save(mode === 'active' ? 'Separado reactivado' : 'Pago final y retiro registrados',
      reservationLabel(record) + ' · ' + money(amount));
  } catch {
    data = previous;
    error.textContent = 'No se guardó el cambio. Inténtalo de nuevo.';
    return;
  } finally {
    button.disabled = false;
  }
  $('changePickupDialog').close();
  pickupTarget = null;
  if (mode === 'active') {
    if (!matchesListQuickFilter(next)) setListQuickFilter('all');
    if ($('reservationsView').hidden) $('search').value = '';
    showView('reservationsView');
  } else if (!$('historyView').hidden) {
    $('historyState').value = 'withdrawn';
    historyMonthField.value = '';
  }
  render();
};

function pickupChangesHTML(record) {
  return (record.pickupChanges || []).map(change => {
    const original = change.nonPickup;
    const title = change.mode === 'active' ? 'Reactivado' : 'Pago final y retiro';
    return '<section class="non-pickup-detail"><h3>' + title + '</h3><p>' + escapeHTML(change.comment) +
      '</p><p class="field-help">' + escapeHTML(formatTimestamp(change.date) + ' · ' + change.seller) +
      '</p><details><summary>Anulación anterior y evidencias</summary><p>' + escapeHTML(original.comment) +
      '</p><p class="field-help">' + escapeHTML([formatTimestamp(original.date), original.seller].filter(Boolean).join(' · ')) +
      '</p>' + evidenceHTML(original.evidence || []) + '</details></section>';
  }).join('');
}

function openReservationDetail(record) {
  const pending = balance(record);
  const payments = record.payments;
  const extensions = record.extensions || [];
  const garments = recordGarments(record);
  $('detailTitle').textContent = 'Detalle del separado';
  $('detailMetadata').textContent = [record.client, record.createdDate, 'Vence ' + record.due].filter(Boolean).join(' · ');
  $('detailEmployee').textContent = record.createdBy || 'Sin registrar';

  const historyDate = value => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : notificationDate.format(date);
  };
  const metric = (label, amount, cls = '') =>
    '<div class="detail-metric ' + cls + '"><span>' + label + '</span><strong>' + money(amount) + '</strong></div>';
  const itemRows = garments.map(item =>
    '<tr role="row"><th role="rowheader" scope="row">' + escapeHTML(item.description) + '<small>' +
    escapeHTML([item.brand, item.color].filter(Boolean).join(' · ')) +
    '</small></th>' + tableCell('Cantidad', item.quantity, 'amount') +
    tableCell('Valor unitario', money(item.unitPrice), 'amount') +
    tableCell('Subtotal', money(garmentValue(item)), 'amount') + '</tr>'
  ).join('');
  const paymentItems = payments.map(payment =>
    '<li><div><strong>' + money(payment.amount) + '</strong><time>' +
    escapeHTML(historyDate(payment.date)) + '</time></div><small>' +
    escapeHTML([payment.note || 'Abono', payment.seller].filter(Boolean).join(' · ')) + '</small></li>'
  ).join('');
  const extensionItems = extensions.map(extension =>
    '<li><div><strong>' + escapeHTML(extension.previousDue) + ' → ' + escapeHTML(extension.newDue) +
    '</strong><time>' + escapeHTML(historyDate(extension.date)) + '</time></div><small>' +
    escapeHTML([extension.reason, extension.seller].filter(Boolean).join(' · ')) +
    '</small></li>'
  ).join('');
  $('detailContent').innerHTML =
    '<div class="detail-summary">' + metric('Total separado', record.total) +
    metric('Total abonado (' + payments.length + ')', record.total - pending) +
    metric(record.nonPickup ? 'Saldo al anular' : 'Saldo pendiente', pending, 'detail-pending') + '</div>' +
    '<div class="detail-grid"><section><h3>Prendas separadas</h3>' +
    '<div class="table-scroll" tabindex="0" role="region" aria-label="Prendas separadas"><table class="detail-table mobile-table" role="table">' +
    '<thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Prenda</th><th role="columnheader" scope="col" class="amount">Cantidad</th>' +
    '<th role="columnheader" scope="col" class="amount">Valor unitario</th><th role="columnheader" scope="col" class="amount">Subtotal</th></tr></thead><tbody role="rowgroup">' +
    itemRows + '</tbody></table></div></section><div><section><h3>Abonos registrados</h3>' +
    (paymentItems ? '<ul class="detail-history">' + paymentItems + '</ul>' :
      '<p class="detail-empty">Aún no hay abonos registrados.</p>') +
    '</section><section><h3>Historial de excepciones</h3>' +
    (extensionItems ? '<ul class="detail-history">' + extensionItems + '</ul>' :
      '<p class="detail-empty">Sin excepciones registradas.</p>') +
    '</section></div></div>' + pickupChangesHTML(record) + (record.nonPickup ?
      '<section class="non-pickup-detail"><h3>No retirado</h3><p>' + escapeHTML(record.nonPickup.comment) +
      '</p><p class="field-help">' + escapeHTML([historyDate(record.nonPickup.date), record.nonPickup.seller].filter(Boolean).join(' · ')) +
      '</p><h3>Evidencias de notificación</h3>' + evidenceHTML(record.nonPickup.evidence || []) + '</section>' : '<section class="non-pickup-detail"><h3>Notificaciones</h3>' + evidenceHTML(reservationNotifications(record)) + '</section>');
  $('detailDialog').showModal();
}

let pendingReservationDeletion = null;
function removeReservation(record, permanent) {
  if (!reservationActionAllowed(record, permanent ? 'purge' : 'delete')) return;
  pendingReservationDeletion = {id: record.id, permanent};
  $('deleteReservationTitle').textContent = permanent ? 'Eliminar definitivamente' : 'Eliminar separado';
  $('deleteReservationClient').textContent = record.client;
  $('deleteReservationMessage').textContent = permanent
    ? 'Se borrarán este separado y sus abonos de forma permanente. Esta acción no se puede deshacer.'
    : 'El separado se moverá al Histórico como eliminado. Sus datos y abonos se conservarán allí.';
  $('confirmDeleteReservation').textContent = permanent ? 'Eliminar definitivamente' : 'Eliminar separado';
  $('deleteReservationError').textContent = '';
  $('deleteReservationDialog').showModal();
}
$('deleteReservationDialog').addEventListener('close', () => { pendingReservationDeletion = null; });
$('deleteReservationForm').onsubmit = async event => {
  event.preventDefault();
  const button = $('confirmDeleteReservation');
  if (!pendingReservationDeletion || button.disabled) return;
  const {id, permanent} = pendingReservationDeletion;
  const record = data.find(item => item.id === id);
  if (!record || !reservationActionAllowed(record, permanent ? 'purge' : 'delete')) {
    $('deleteReservationError').textContent = 'Esta acción ya no está disponible para el separado.';
    return;
  }
  button.disabled = true;
  $('deleteReservationError').textContent = '';
  const previous = data;
  data = permanent ? data.filter(item => item !== record) : data.map(item =>
    item === record ? {...record, deletedAt: new Date().toISOString(), deletedBy: seller} : item
  );
  try {
    const pending = balance(record);
    const detail = reservationLabel(record) + ' | Total: ' + money(record.total) +
      ' | Abonado: ' + money(record.total - pending) + ' | Saldo: ' + money(pending);
    await save(permanent ? 'Separado borrado definitivamente' : 'Separado eliminado', detail);
    $('deleteReservationDialog').close();
    render();
  } catch {
    data = previous;
    $('deleteReservationError').textContent = 'No se pudo eliminar el separado. Intenta de nuevo.';
  } finally {
    button.disabled = false;
  }
};

function inviteReservationToSocial(record) {
  openSocialInvitation(record.client, record.phone, () => saveSocialNotification(record));
}

async function saveSocialNotification(record, purpose = 'social') {
  const entry = {
    reservationId: record.id, client: record.client, phone: record.phone,
    description: record.description, due: record.due, channel: 'WhatsApp',
    purpose, seller, sentAt: new Date().toISOString(),
  };
  notifications.push(entry);
  try {
    await save(purpose === 'thanks' ? 'Agradecimiento registrado' : 'Invitación a redes registrada', reservationLabel(record));
  } catch {
    notifications = notifications.filter(item => item !== entry);
    throw Error('No se pudo guardar la marca de notificado.');
  }
  render();
  render();
}


document.addEventListener('click', event => {
  const link = event.target.closest('a[data-notify-contact]');
  if (!link) return;
  const contact = contacts[Number(link.dataset.notifyContact)];
  if (!contact) return;
  event.preventDefault();
  openSocialInvitation(contact.name, contact.phone, async () => {
    const previous = {socialSentAt: contact.socialSentAt, socialSentBy: contact.socialSentBy};
    contact.socialSentAt = new Date().toISOString();
    contact.socialSentBy = seller;
    try { await save('Invitacion a redes confirmada', contact.name); }
    catch (error) { Object.assign(contact, previous); throw error; }
    renderContacts();
  });
});

async function handleReservationAction(e){const b=e.target.closest('button[data-action]');if(!b)return;const r=data.find(x=>x.id===b.dataset.id);if(!r)return;const action=b.dataset.action;if(b.disabled || !reservationActionAllowed(r, action))return;if(action==='nonPickup'){openNonPickup(r);return;}switch(action){case 'changePickup':openPickupChange(r);break;case 'thanks':openPurchaseThankYou(r);break;case 'social':await inviteReservationToSocial(r);break;case 'pay':openPayment(r);break;case 'extend':extensionId=r.id;$('extensionDate').value=addDays(r.due,15);$('extensionDate').min=addDays(r.due,1);$('extensionReason').value='';$('extensionInfo').textContent=`${r.client} · Vencimiento actual: ${r.due}. Se sugieren 15 días más.`;$('extensionError').textContent='';$('extensionDialog').showModal();break;case 'details':openReservationDetail(r);break;case 'notify':openReservationNotification(r);break;case 'edit':openEditor(r);break;case 'delete':await removeReservation(r,false);break;case 'purge':await removeReservation(r,true);break;} }
// One policy shared by rendering and delegated action dispatch.
function reservationActionAllowed(record, action) {
  const active = !isHistorical(record);
  switch (action) {
    case 'details': return true;
    case 'social': return !active && Boolean(whatsappLink(phoneKey(record.phone), ''));
    case 'thanks': return !active && historyState(record) === 'withdrawn';
    case 'notify': return active && Boolean(whatsappLink(phoneKey(record.phone), ''));
    case 'pay': case 'edit': case 'delete': case 'extend': return active;
    case 'nonPickup': return active && canMarkNonPickup(record);
    case 'changePickup': return historyState(record) === 'nonPickup' &&
      Number.isSafeInteger(balance(record)) && balance(record) > 0;
    case 'purge': return isHistorical(record);
    default: return false;
  }
}
const reservationMenu = document.createElement('div');
reservationMenu.id = 'reservationMenu';
reservationMenu.className = 'reservation-menu';
reservationMenu.setAttribute('role', 'dialog');
reservationMenu.setAttribute('aria-label', 'Acciones del separado');
reservationMenu.hidden = true;
document.body.append(reservationMenu);
let reservationMenuTrigger = null;
const reservationMenuOptions = [
  ['changePickup', 'Cambiar estado', '<path d="M3 12a9 9 0 1 0 3-6L3 9m0-6v6h6M12 7v5l3 2"/>'],
  ['notify', 'Notificar', '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/>'],
  ['extend', 'Extender', '<path d="M8 2v4m8-4v4M3 10h18M16 16v6m-3-3h6"/><path d="M10 22H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6"/>'],
  ['edit', 'Editar', '<path d="m16 3 5 5M4 16 17 3a2.1 2.1 0 0 1 3 3L7 19l-4 1z"/>'],
  ['social', 'Redes', '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4m-6.8 7 6.8 4"/>'],
  ['nonPickup', 'No retirado', '<path d="m3 7 9 5 9-5M12 12v10M3 7l9-5 9 5v10l-9 5-9-5zM8 4.2l9 5M9 15l6 4m0-4-6 4"/>'],
  ['delete', 'Eliminar', '<path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6m4-6v6"/>'],
];
function closeReservationMenu(restoreFocus = false) {
  if (!reservationMenuTrigger) return;
  const trigger = reservationMenuTrigger;
  reservationMenuTrigger = null;
  reservationMenu.hidden = true;
  trigger.setAttribute('aria-expanded', 'false');
  if (restoreFocus && trigger.isConnected) trigger.focus();
}
function positionReservationMenu() {
  if (!reservationMenuTrigger) return;
  if (!reservationMenuTrigger.isConnected) return closeReservationMenu();
  const viewport = window.visualViewport;
  const leftEdge = viewport?.offsetLeft || 0, topEdge = viewport?.offsetTop || 0;
  const width = viewport?.width || innerWidth, height = viewport?.height || innerHeight;
  const rect = reservationMenuTrigger.getBoundingClientRect();
  const menu = reservationMenu.getBoundingClientRect();
  reservationMenu.style.left = Math.max(leftEdge + 8, Math.min(rect.right - menu.width, leftEdge + width - menu.width - 8)) + 'px';
  const below = rect.bottom + 8;
  const top = below + menu.height <= topEdge + height - 8 ? below : rect.top - menu.height - 8;
  reservationMenu.style.top = Math.max(topEdge + 8, Math.min(top, topEdge + height - menu.height - 8)) + 'px';
}
document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-more]');
  if (trigger) {
    const same = trigger === reservationMenuTrigger;
    closeReservationMenu();
    if (same) return;
    const record = data.find(item => item.id === trigger.dataset.more);
    if (!record) return;
    reservationMenuTrigger = trigger;
    const availableOptions = reservationMenuOptions.filter(([action]) => reservationActionAllowed(record, action));
    reservationMenu.style.setProperty('--menu-columns', Math.max(1, Math.min(4, availableOptions.length)));
    reservationMenu.innerHTML = '<div class="reservation-menu-grid">' + availableOptions.map(([action, label, paths]) => {
      return '<span class="reservation-menu-option"><button type="button" data-action="' + action + '" data-id="' + escapeHTML(record.id) + '"' + ' class="' + (['nonPickup','delete'].includes(action) ? 'destructive' : '') + '"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + paths + '</svg><span>' + label + '</span></button></span>';
    }).join('') + '</div>' + (reservationActionAllowed(record, 'thanks') ? '<div class="reservation-menu-footer"><button type="button" class="secondary" data-action="thanks" data-id="' + escapeHTML(record.id) + '">Agradecer compra</button></div>' : '') + (reservationActionAllowed(record, 'purge') ? '<div class="reservation-menu-footer"><button type="button" class="secondary" data-action="purge" data-id="' + escapeHTML(record.id) + '">Eliminar definitivamente</button></div>' : '');
    reservationMenu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    positionReservationMenu();
    reservationMenu.querySelector('button:not(:disabled)')?.focus();
  } else if (!reservationMenu.contains(event.target)) closeReservationMenu();
});
reservationMenu.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) {
    if (event.target.closest('a')) closeReservationMenu();
    return;
  }
  closeReservationMenu(true);
  handleReservationAction(event);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && reservationMenuTrigger) { event.preventDefault(); closeReservationMenu(true); }
  if (event.key === 'Tab' && reservationMenuTrigger) setTimeout(() => {
    if (!reservationMenu.contains(document.activeElement)) closeReservationMenu();
  }, 0);
});
window.addEventListener('resize', positionReservationMenu);
document.addEventListener('scroll', positionReservationMenu, true);
window.visualViewport?.addEventListener('resize', positionReservationMenu);
window.visualViewport?.addEventListener('scroll', positionReservationMenu);
$('list').onclick = event => {
  const target = event.target;
  const button = target.closest('[data-select-reservation]') || (!target.closest('button, a, input, label') &&
    target.closest('tr')?.querySelector('[data-select-reservation]'));
  if (!button) return handleReservationAction(event);
  const id = button.dataset.selectReservation;
  selectTableRow(selectedReservations,id,event);
  updateReservationSelection();
};
$('reservationHistory').onclick = handleReservationAction;
$('extensionForm').onsubmit = async event => {
  event.preventDefault();
  const record = data.find(item => item.id === extensionId);
  const nextDue = $('extensionDate').value;
  const reason = $('extensionReason').value.trim();
  const error = $('extensionError');
  if (!record || !reservationActionAllowed(record, 'extend') || !reason || !nextDue || nextDue <= record.due) {
    error.textContent = 'Indica un motivo y una fecha posterior al vencimiento actual.';
    return;
  }
  const previousDue = record.due;
  const previousExtensions = record.extensions;
  record.extensions = [...(previousExtensions || []), {
    previousDue, newDue: nextDue, reason, seller, date: new Date().toISOString(),
  }];
  record.due = nextDue;
  try {
    await save('Plazo extendido', reservationLabel(record) + ' · ' + nextDue);
  } catch {
    record.due = previousDue;
    record.extensions = previousExtensions;
    error.textContent = 'No se pudo guardar la extensión.';
    return;
  }
  $('extensionDialog').close();
  render();
};

function openPayment(record) {
  paymentId = record.id;
  $('paymentForm').reset();
  $('paymentAmount').value = formatPesos(String(balance(record)));
  $('paymentInfo').textContent = `${record.client} · Saldo: ${money(balance(record))} · Vence: ${formatCivilDate(record.due)}`;
  $('paymentDue').value = addDays(record.due, suggestedPaymentExtensionDays);
  $('paymentError').textContent = '';
  $('paymentDialog').showModal();
}
$('paymentForm').onsubmit = async event => {
  event.preventDefault();
  const button = $('paymentForm').querySelector('button[type="submit"], .actions button:not([type])');
  if (button.disabled) return;
  const record = data.find(item => item.id === paymentId);
  const amount = readPesos('paymentAmount');
  const error = $('paymentError');
  if (!record || !reservationActionAllowed(record, 'pay') || !Number.isSafeInteger(amount) || amount <= 0 || amount > balance(record)) {
    error.textContent = 'Ingresa un valor positivo que no supere el saldo.';
    return;
  }
  const previousPayments = record.payments;
  const previousDue = record.due;
  const nextDue = $('paymentDue').value || previousDue;
  if (!validContactDate(nextDue)) {
    error.textContent = 'Ingresa una fecha de vencimiento válida.';
    $('paymentDue').focus();
    return;
  }
  record.payments = [...previousPayments, {
    amount, note: $('paymentNote').value.trim(), seller, date: new Date().toISOString(),
    extensionDays: remaining(nextDue) - remaining(previousDue),
  }];
  record.due = nextDue;
  button.disabled = true;
  try {
    const dueChange = nextDue === previousDue ? '' : ' · Nuevo vencimiento ' + formatCivilDate(nextDue);
    await save('Abono registrado', reservationLabel(record) + ' · ' + money(amount) + dueChange);
  } catch {
    record.payments = previousPayments;
    record.due = previousDue;
    error.textContent = 'No se pudo guardar el abono.';
    return;
  } finally {
    button.disabled = false;
  }
  $('paymentDialog').close();
  render();
};
$('export').onclick = async () => {
  try {
    await save('Copia de seguridad exportada');
    downloadFile(localStorage.getItem(storageKey), 'application/json', backupFilename());
  } catch {
    alert('No se pudo preparar la copia de seguridad.');
  }
};
$('import').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>5000000)throw Error('La copia es demasiado grande.');const raw=await file.text(),pass=prompt('Contraseña con la que se cifró la copia:');if(pass===null)return;const v=await openVault(raw,pass);if(!confirm('La copia reemplazará todos los datos de este navegador. ¿Continuar?'))return;await restoreBackup(v,seller);render();renderContacts();alert('Copia importada. Se usará la contraseña de la copia.');}catch(err){alert('No se pudo importar. Verifica el archivo y su contraseña.');}finally{e.target.value='';}};

function validContactDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : '';
}

function parseContactsCsv(text){const rows=[];let row=[],field='',quoted=false;text=text.replace(/^\uFEFF/,'');for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){field+='"';i++;}else if(c==='"')quoted=false;else field+=c;}else if(c==='"')quoted=true;else if(c===','){row.push(field);field='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);rows.push(row);row=[];field='';}else field+=c;}if(quoted)throw Error('El CSV tiene comillas sin cerrar.');if(field||row.length){row.push(field);rows.push(row);}if(rows.length<2)throw Error('El archivo no contiene contactos.');const headers=rows.shift().map(x=>x.trim().toLowerCase());const dateIndex=headers.indexOf('fecha de creación');const find=(r,names)=>{for(const name of names){const i=headers.indexOf(name);if(i>=0&&r[i]?.trim())return r[i].trim();}return '';};const cols=headers.map((h,i)=>/^(phone|teléfono|telefono)\s*\d*\s*-\s*(value|valor)$/.test(h)||/^(phone|teléfono|telefono)\s*\d*$/.test(h)?i:-1).filter(i=>i>=0);if(!cols.length)throw Error('No se encontraron teléfonos. Exporta en formato CSV de Google.');return rows.map(r=>({name:find(r,['name','nombre'])||[find(r,['first name','given name','nombre de pila']),find(r,['last name','family name','apellidos'])].filter(Boolean).join(' '),phone:cols.map(i=>(r[i]||'').trim()).find(Boolean)||'',createdOn:dateIndex<0?undefined:validContactDate((r[dateIndex]||'').trim())})).filter(c=>c.name&&c.phone);}
const contactDisplayName = contact => contact.isClient ? 'Clienta ' + contact.name : contact.name;
function updateContactSelection() {
  const visibleSelected = visibleContactIndices.filter(index => selectedContacts.has(index)).length;
  const selectVisible = $('selectVisibleContacts');
  selectVisible.disabled = visibleContactIndices.length === 0;
  selectVisible.checked = visibleSelected > 0 && visibleSelected === visibleContactIndices.length;
  selectVisible.indeterminate = visibleSelected > 0 && visibleSelected < visibleContactIndices.length;
  $('contactsExport').disabled = selectedContacts.size === 0 || exportingContacts;
  $('clearContactSelection').disabled = selectedContacts.size === 0;
  $('contactsView').classList.toggle('has-contact-selection', selectedContacts.size > 0);
  const outside = selectedContacts.size - visibleSelected;
  $('contactSelectionCount').textContent = selectedContacts.size + ' seleccionados' +
    (outside ? ' · ' + outside + ' fuera del filtro' : '');
}

function contactOrigin(contact) {
  switch (contact.origin) {
    case 'csv': return 'Importado por CSV';
    case 'reservation': return 'Creado desde un separado';
    case 'manual': return 'Agregado manualmente';
    default: return 'Sin registro';
  }
}

function renderContacts() {
  updateSearchClear('contactSearch');
  closeContactMenu();
  const mobile = matchMedia('(max-width: 767px)').matches;
  const query = $('contactSearch').value.trim().toLocaleLowerCase();
  let from = $('contactFrom').value;
  let to = $('contactTo').value;
  if (mobile && $('contactDatePreset').value !== 'custom') {
    const preset = $('contactDatePreset').value;
    to = preset === 'all' ? '' : colombiaDate();
    from = preset === 'all' ? '' : addDays(to, -(Number(preset) - 1));
  }
  const invalidRange = from && to && from > to;
  const visible = invalidRange ? [] : contacts.map((contact, index) => ({contact, index}))
    .filter(({contact}) => {
      const matchesSearch = (contactDisplayName(contact) + ' ' + contact.phone).toLocaleLowerCase().includes(query);
      const state = mobile ? $('contactInvitationState').value : 'all';
      const matchesState = state === 'all' || (state === 'sent' ? Boolean(contact.socialSentAt) : !contact.socialSentAt);
      return matchesSearch && matchesState && (!from || (contact.createdOn && contact.createdOn >= from)) &&
        (!to || (contact.createdOn && contact.createdOn <= to));
    }).sort((a, b) => (b.contact.createdOn || '').localeCompare(a.contact.createdOn || '') || b.index - a.index);
  visibleContactIndices = visible.map(({index}) => index);
  $('contactsList').innerHTML = visible.map(({contact, index}) => {
    const name = escapeHTML(contactDisplayName(contact));
    const compactName = escapeHTML(contact.name);
    const phone = escapeHTML(contact.phone);
    const date = contact.createdOn
      ? '<time datetime="' + escapeHTML(contact.createdOn) + '">' + escapeHTML(formatCivilDate(contact.createdOn)) + '</time>'
      : 'Sin fecha de creación';
    const sent = Boolean(contact.socialSentAt);
    return '<tr role="row"><th scope="row" role="rowheader"><label class="contact-choice"><input type="checkbox" data-select-contact="' + index +
      '" aria-label="Seleccionar a ' + name + '"' + (selectedContacts.has(index) ? ' checked' : '') + '>' +
      '<span class="contact-desktop-identity"><b>' + name + '</b> · ' + phone + '</span><span class="contact-mobile-identity contacts-mobile-only"><b>' + compactName + '</b><small>' + phone + '</small></span></label></th>' +
      tableCell('Fecha de creación', date, 'contact-created-cell') + tableCell('Origen', contactOrigin(contact), 'contact-origin-cell') + tableCell('Invitación a redes',
        '<span class="contact-desktop-status tag ' + (sent ? 'social-sent">Enviada' : 'social-pending">Sin confirmar') + '</span><span class="contacts-mobile-only contact-status-icon" role="img" aria-label="' + (sent ? 'Enviada' : 'Sin confirmar') + '" title="' + (sent ? 'Enviada' : 'Sin confirmar') + '">' + (sent ? '&#10003;' : '&#9719;') + '</span>', 'contact-status-cell') +
      tableCell('Acciones', '<button type="button" class="secondary contacts-mobile-only contact-more" data-contact-more="' + index + '" aria-label="Acciones del contacto" aria-haspopup="dialog" aria-expanded="false">&#8942;</button><div class="buttons contact-desktop-actions">' + socialInvitationLink(contact.name, contact.phone, index) +
      '<button class="secondary" data-social-status="' + index + '" type="button">' +
      (sent ? 'Desmarcar enviado' : 'Marcar como enviada') + '</button></div>', 'contact-actions') + '</tr>';
  }).join('') || emptyTableRow(5, 'No hay contactos que mostrar.');
  $('contactsStatus').textContent = invalidRange ? 'La fecha Desde debe ser anterior o igual a Hasta.' :
    visible.length + ' de ' + contacts.length + ' contactos';
  $('mobileContactCount').textContent = formatInteger(visible.length) + '/' + formatInteger(contacts.length);
  updateContactSelection();
}

const contactMenu = document.createElement('div');
contactMenu.className = 'contact-context-menu';
contactMenu.hidden = true;
contactMenu.setAttribute('role', 'dialog');
contactMenu.setAttribute('aria-label', 'Acciones del contacto');
document.body.append(contactMenu);
let contactMenuTrigger = null;
function closeContactMenu(restore = false) {
  contactMenu.hidden = true;
  if (contactMenuTrigger) {
    contactMenuTrigger.setAttribute('aria-expanded', 'false');
    if (restore && contactMenuTrigger.isConnected) contactMenuTrigger.focus();
  }
  contactMenuTrigger = null;
}
document.addEventListener('click', event => {
  const trigger = event.target.closest('[data-contact-more]');
  if (trigger) {
    const same = contactMenuTrigger === trigger;
    closeContactMenu();
    if (same) return;
    const index = Number(trigger.dataset.contactMore), contact = contacts[index];
    if (!contact) return;
    closeReservationMenu();
    contactMenuTrigger = trigger;
    contactMenu.innerHTML = socialInvitationLink(contact.name, contact.phone, index) + '<button type="button" class="secondary" data-contact-mark="' + index + '">' + (contact.socialSentAt ? 'Desmarcar enviado' : 'Marcar como enviada') + '</button><small>' + escapeHTML(contact.createdOn ? formatCivilDate(contact.createdOn) : 'Sin fecha de creación') + '</small><small>Origen: ' + contactOrigin(contact) + '</small>';
    contactMenu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    const rect = trigger.getBoundingClientRect(), box = contactMenu.getBoundingClientRect();
    contactMenu.style.left = Math.max(8, Math.min(rect.right - box.width, innerWidth - box.width - 8)) + 'px';
    contactMenu.style.top = Math.max(8, rect.bottom + box.height + 8 < innerHeight ? rect.bottom + 4 : rect.top - box.height - 4) + 'px';
    contactMenu.querySelector('a,button')?.focus();
  } else if (!contactMenu.contains(event.target)) closeContactMenu();
});
contactMenu.addEventListener('click', event => {
  const button = event.target.closest('[data-contact-mark]');
  if (button) $('contactsList').querySelector('[data-social-status="' + button.dataset.contactMark + '"]')?.click();
  if (button || event.target.closest('a')) closeContactMenu(true);
});
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeContactMenu(true); });
window.addEventListener('resize', () => { closeContactMenu(); renderContacts(); });
document.addEventListener('scroll', () => closeContactMenu(), true);
$('contactFilterToggle').onclick = () => {
  const panel = $('mobileContactFilters');
  panel.hidden = !panel.hidden;
  $('contactFilterToggle').setAttribute('aria-expanded', String(!panel.hidden));
  $('contactsView').classList.toggle('contact-filters-open', !panel.hidden);
};
$('contactDatePreset').onchange = () => {
  $('contactsView').classList.toggle('contact-custom-dates', $('contactDatePreset').value === 'custom');
  renderContacts();
};
$('contactInvitationState').onchange = renderContacts;
for (const id of ['contactSearch', 'contactFrom', 'contactTo']) $(id).oninput = renderContacts;
$('newContact').onclick = () => {
  $('newContactForm').reset();
  $('newContactError').textContent = '';
  $('newContactDialog').showModal();
};
$('newContactForm').onsubmit = async event => {
  event.preventDefault();
  const button = $('saveContact');
  if (button.disabled) return;
  const error = $('newContactError');
  const name = $('newContactName').value.trim();
  const phone = phoneKey($('newContactPhone').value);
  if (!name || !whatsappLink(phone, '')) {
    error.textContent = 'Ingresa un nombre y un teléfono válido para WhatsApp.';
    $(name ? 'newContactPhone' : 'newContactName').focus();
    return;
  }
  const identity = contactKey(name, phone);
  if (contacts.some(contact => contactKey(contact.name, contact.phone) === identity)) {
    error.textContent = 'Este contacto ya existe.';
    return;
  }
  const previous = contacts;
  contacts = [...contacts, {name, phone, origin: "manual", createdOn: colombiaDate(), createdBy: seller}];
  button.disabled = true;
  try {
    await save('Contacto agregado', name);
  } catch {
    contacts = previous;
    error.textContent = 'No se pudo guardar el contacto.';
    return;
  } finally {
    button.disabled = false;
  }
  $('newContactDialog').close();
  for (const id of ['contactSearch', 'contactFrom', 'contactTo']) $(id).value = '';
  renderContacts();
};
$('selectVisibleContacts').onchange = event => {
  for (const index of visibleContactIndices) {
    if (event.target.checked) selectedContacts.add(index);
    else selectedContacts.delete(index);
  }
  renderContacts();
};
$('clearContactSelection').onclick = () => {
  selectedContacts.clear();
  renderContacts();
};
$('contactsList').onchange = event => {
  if (!event.target.matches('[data-select-contact]')) return;
  const index = Number(event.target.dataset.selectContact);
  if (event.target.checked) selectedContacts.add(index);
  else selectedContacts.delete(index);
  updateContactSelection();
};

$('contactsImport').onchange = async event => {
  const input = event.target;
  const file = input.files[0];
  if (!file) return;
  let previous, updated;
  try {
    if (file.size > 5000000) throw Error('El archivo supera 5 MB.');
    const imported = parseContactsCsv(await file.text());
    const known = new Set(contacts.map(contact => contactKey(contact.name, contact.phone)));
    const today = colombiaDate();
    const added = imported.filter(contact => {
      const id = contactKey(contact.name, contact.phone);
      if (known.has(id)) return false;
      known.add(id);
      return true;
    }).map(contact => ({...contact, origin: "csv", createdOn: contact.createdOn ?? today, createdBy: seller}));
    previous = contacts;
    updated = [...contacts, ...added];
    contacts = updated;
    await save('Contactos importados', String(added.length));
    renderContacts();
    $('contactsStatus').textContent = 'Se importaron ' + added.length + ' contactos. Coincidencias omitidas: ' + (imported.length - added.length) + '.';
  } catch (err) {
    if (updated && contacts === updated) contacts = previous;
    $('contactsStatus').textContent = err.message;
  } finally {
    input.value = '';
  }
};
$('contactsList').onclick=async e=>{const statusButton=e.target.closest('[data-social-status]');if(statusButton){const c=contacts[Number(statusButton.dataset.socialStatus)];if(!c)return;if(c.socialSentAt){if(!confirm('¿Quitar la marca de mensaje enviado?'))return;delete c.socialSentAt;delete c.socialSentBy;}else{if(!confirm('¿Confirmas que ya enviaste el mensaje de redes a '+c.name+'?'))return;c.socialSentAt=new Date().toISOString();c.socialSentBy=seller;}await save(c.socialSentAt?'Invitación a redes confirmada':'Marca de invitación retirada',c.name);renderContacts();}};

document.querySelectorAll('[data-password]').forEach(button=>button.addEventListener('click',()=>{const input=$(button.dataset.password),show=input.type==='password';input.type=show?'text':'password';button.setAttribute('aria-pressed',String(show));button.setAttribute('aria-label',(show?'Ocultar':'Mostrar')+' '+(button.dataset.passwordLabel||(input.id==='passwordConfirm'?'contraseña de confirmación':'contraseña')));}));

let pendingRecoveryCode=null;
const normalizeRecoveryCode=value=>value.trim().replace(/\s|-/g,'').toUpperCase();
$('setupRecovery').onclick=()=>{pendingRecoveryCode=generateRecoveryCode();$('recoveryGenerated').textContent=formatRecoveryCode(pendingRecoveryCode);$('recoveryConfirm').value='';$('recoverySetupError').textContent='';$('recoverySetupDialog').showModal();};
$('recoverySetupDialog').addEventListener('close',()=>{pendingRecoveryCode=null;$('recoveryGenerated').textContent='';$('recoveryConfirm').value='';});
$('recoverySetupForm').onsubmit=async e=>{e.preventDefault();if(!pendingRecoveryCode||normalizeRecoveryCode($('recoveryConfirm').value)!==pendingRecoveryCode){$('recoverySetupError').textContent='El código no coincide. Compruébalo e inténtalo de nuevo.';return;}const raw=new Uint8Array(pendingRecoveryCode.match(/../g).map(x=>parseInt(x,16)));const previous=recoveryKey;try{recoveryKey=await crypto.subtle.importKey('raw',raw,'AES-GCM',true,['encrypt','decrypt']);await save('Código de recuperación actualizado');$('recoverySetupDialog').close();$('recoveryStatus').textContent='Código activado. Crea una nueva copia de seguridad para incluirlo.';}catch(err){recoveryKey=previous;$('recoverySetupError').textContent='No se pudo activar el código. Inténtalo de nuevo.';}};
function clearRecoverErrors(){for(const id of ['recoverCode','recoverPasswordConfirm'])$(id).removeAttribute('aria-invalid');$('recoverCodeError').textContent='';$('recoverPasswordError').textContent='';$('recoverError').textContent='';}
function markRecoverError(id,errorId,message){$(id).setAttribute('aria-invalid','true');$(errorId).textContent=message;$(id).focus();}
for(const id of ['recoverCode','recoverPasswordConfirm'])$(id).addEventListener('input',()=>{$(id).removeAttribute('aria-invalid');$(id==='recoverCode'?'recoverCodeError':'recoverPasswordError').textContent='';});
$('recoverOpen').onclick=()=>{$('recoverForm').reset();$('recoverSeller').value=$('sellerName').value;clearRecoverErrors();$('recoverDialog').showModal();};
$('recoverDialog').addEventListener('close',()=>{$('recoverForm').reset();clearRecoverErrors();$('recoverDialog').querySelectorAll('[data-password]').forEach(button=>{const input=$(button.dataset.password);input.type='password';button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','Mostrar '+button.dataset.passwordLabel);});});
$('recoverForm').onsubmit=async e=>{e.preventDefault();clearRecoverErrors();try{const name=normalizeInitialCapital($('recoverSeller').value);if(!name){$('recoverSeller').focus();throw Error('Escribe el nombre del vendedor o vendedora.');}const pass=$('recoverPassword').value;if(pass!==$('recoverPasswordConfirm').value){markRecoverError('recoverPasswordConfirm','recoverPasswordError','Las contraseñas no coinciden.');return;}const code=normalizeRecoveryCode($('recoverCode').value);if(!/^[0-9A-F]{64}$/.test(code)){markRecoverError('recoverCode','recoverCodeError','El código de recuperación debe tener 64 caracteres: números del 0 al 9 y letras de la A a la F.');return;}const file=$('recoverFile').files[0]||$('loginBackup').files[0];if(file&&file.size>5000000)throw Error('La copia supera 5 MB.');const raw=file?await file.text():localStorage.getItem(storageKey);if(!raw)throw Error('No hay datos en este navegador. Selecciona una copia.');const vault=JSON.parse(raw);if(!vault.recovery)throw Error('Esta copia no tiene recuperación activada. Necesitas su contraseña original.');const rk=await crypto.subtle.importKey('raw',new Uint8Array(code.match(/../g).map(x=>parseInt(x,16))),'AES-GCM',true,['encrypt','decrypt']);const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(vault.recovery.iv)},rk,bytes(vault.recovery.ciphertext));const result=JSON.parse(dec.decode(plaintext));if(!result||!Array.isArray(result.records)||!Array.isArray(result.contacts))throw Error('La copia no contiene datos válidos.');if(file&&localStorage.getItem(storageKey)&&!confirm('La copia recuperada reemplazará los datos de este navegador. ¿Continuar?'))return;const nextSalt=crypto.getRandomValues(new Uint8Array(16)),nextKey=await derive(pass,nextSalt);await saveQueue;const recoveredActivity=[...(Array.isArray(result.activity)?result.activity:[]),activityItem('Acceso recuperado','',name)];const recoveredContacts=contactsWithReservations(result.contacts,result.records);const newVault=await seal({...result,contacts:recoveredContacts,activity:recoveredActivity},nextKey,nextSalt,rk);localStorage.setItem(storageKey,newVault);digitalController?.reset();digitalPayments=DigitalPayments.normalizeState(result.digitalPayments);movements=Movements.normalize(result.movements);data=result.records;contacts=recoveredContacts;selectedContacts.clear();notifications=Array.isArray(result.notifications)?result.notifications:[];activity=recoveredActivity;storeLogo=safeStoreLogo(result.storeLogo);applyStoreLogo();seller=name;salt=nextSalt;key=nextKey;balanceVisible=visibilityPreferences.get('balance');historyTotalVisible=visibilityPreferences.get('historyTotal');recoveryKey=rk;$('loginBackup').value='';$('authForm').reset();$('recoverDialog').close();$('auth').hidden=true;$('app').hidden=false;$('lock').hidden=false;updateSessionSeller();render();renderContacts();$('recoveryStatus').textContent='Acceso recuperado. Guarda una copia actualizada al salir.';startApplicationView();}catch(err){$('recoverError').textContent=err.name==='OperationError'?'Código incorrecto o copia dañada.':err.message;}};


// BEGIN DigitalPayments (isolated module)
// Google Identity Services + Gmail REST. Raw mail and OAuth tokens stay in memory.
// Configuration, review decisions and minimal receipt data use the existing vault.
function selectTableRow(selected, id, event) {
  if (!event.ctrlKey && !event.metaKey) selected.clear();
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
}

const DigitalPayments = (() => {
  const SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';
  const API = 'https://gmail.googleapis.com/gmail/v1/users/me';
  const TZ = 'America/Bogota';
  const NEQUI_SENDER = 'notificaciones@nequi.com.co';
  const BOLD_SENDER = 'no-responder@bold.co';
  const FORWARD_LOOKAHEAD_DAYS = 30;
  const emailPattern = /^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/;
  const clientPattern = /^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/;
  const normalize = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const clean = (value, max = 160) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  function normalizeConfig(value = {}) {
    return {
      clientId: clean(value?.clientId, 250),
      account: clean(value?.account).toLowerCase(),
      senders: [...new Set((Array.isArray(value?.senders) ? value.senders : [NEQUI_SENDER]).map(x => clean(x).toLowerCase()).filter(x => emailPattern.test(x)))].slice(0, 15),
      automatic: value?.automatic !== false,
    };
  }
  function normalizeState(value) {
    const config = normalizeConfig(value?.config);
    const decisions = (Array.isArray(value?.decisions) ? value.decisions : []).filter(x =>
      x && emailPattern.test(x.account) && /^[A-Za-z0-9_-]{1,128}$/.test(x.id) &&
      ['verified', 'excluded'].includes(x.state)).map(x => ({
        account: clean(x.account).toLowerCase(), id: clean(x.id, 128),
        referenceKey: clean(x.referenceKey, 200), state: x.state,
      }));
    return {config, decisions};
  }
  function civilDate(now = new Date()) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('es-CO', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now).map(x => [x.type, x.value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
  }
  function dayBounds(day) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw Error('Selecciona una fecha válida.');
    const utc = new Date(day + 'T00:00:00Z');
    if (!Number.isFinite(+utc) || utc.toISOString().slice(0,10) !== day) throw Error('Selecciona una fecha válida.');
    // Colombia observes UTC-05:00 throughout the dates supported by Gmail.
    const start = Date.parse(day + 'T00:00:00-05:00');
    return {start, end: start + 86400000};
  }
  function gmailQuery(day, senders = [NEQUI_SENDER]) {
    const bounds = day ? dayBounds(day) : null;
    // Gmail's date strings are interpreted in PST; Unix seconds avoid that.
    // Forwarded receipts can arrive later. Filter the transaction date separately.
    const addresses = [...new Set([NEQUI_SENDER, BOLD_SENDER, ...senders])]
      .filter(address => /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(address));
    return (bounds ? 'after:' + (bounds.start/1000-1) + ' before:' + ((bounds.end+FORWARD_LOOKAHEAD_DAYS*86400000)/1000) : '') +
      ' {Nequi Bold ' + addresses.map(address => 'from:' + address).join(' ') + '}';
  }
  function decode64(value) {
    if (typeof value !== 'string' || value.length > 350000) return '';
    try {return new TextDecoder().decode(Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));} catch {return '';}
  }
  function htmlText(html) {
    const accents = {aacute:'á',eacute:'é',iacute:'í',oacute:'ó',uacute:'ú',ntilde:'ñ'};
    // No innerHTML/DOMParser of mail, no requests for HTML resources or attachments.
    return html.replace(/<(script|style|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '').replace(/<(?:br|\/p|\/div|\/tr|\/li|\/td|\/h[1-6]|\/section|\/blockquote)\b[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' ').replace(/&(?:nbsp|#160);/gi, ' ')
      .replace(/&(aacute|eacute|iacute|oacute|uacute|ntilde);/gi, (_, key) => accents[key.toLowerCase()])
      .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
      .replace(/&#(\d{1,6});/g, (_, n) => Number(n) <= 0x10ffff ? String.fromCodePoint(Number(n)) : '')
      .replace(/&#x([0-9a-f]{1,6});/gi, (_, n) => parseInt(n,16) <= 0x10ffff ? String.fromCodePoint(parseInt(n,16)) : '');
  }
  function mailText(part, htmlOnly = false) {
    const plain = [], html = [];
    function walk(node) {
      if (!node || node.filename || node.mimeType === 'message/rfc822') return;
      if (node.mimeType === 'text/plain') plain.push(decode64(node.body?.data));
      else if (node.mimeType === 'text/html') html.push(htmlText(decode64(node.body?.data)));
      if (Array.isArray(node.parts)) node.parts.forEach(walk);
    }
    walk(part);
    return (!htmlOnly && plain.some(text => text.trim()) ? plain : html).join('\n').slice(0, 100000);
  }
  function getHeader(message, name) {
    return message.payload?.headers?.find(h => String(h.name).toLowerCase() === name)?.value || '';
  }
  function senderAddress(from) {
    const value = String(from).trim();
    const match = value.match(/<([^<>]+)>$/);
    const email = (match ? match[1] : value).toLowerCase();
    return emailPattern.test(email) ? email : '';
  }
  // Strict COP integer-peso contract. Never infer cents or currency when absent.
  function parseCOP(raw, allowZero = false) {
    const input = String(raw ?? '').trim().replace(/\u00a0/g, ' ');
    const match = input.match(/^(?:COP\s*)?\$?\s*(\d+|\d{1,3}(?:\.\d{3})+)(?:,00)?\s*(?:COP)?$/i);
    if (!match) return null;
    const amount = Number(match[1].replace(/\./g, ''));
    return Number.isSafeInteger(amount) && (amount > 0 || allowZero && amount === 0) ? amount : null;
  }
  function extractAmount(text) {
    // Require an explicit currency marker or a monetary field label; reject conflicting
    // candidates. An unlabeled ID, balance, phone or date may not become a payment.
    const values = [];
    const pattern = /(?:\b(?:valor(?:\s+(?:recibido|de la transferencia|del pago))?|monto(?:\s+recibido)?|importe)\s*[:=]\s*(?:COP\s*)?\$?\s*|\bCOP\s*\$?\s*|\$\s*)([\d.,]+)(?:\s*COP\b)?/gi;
    for (const match of text.matchAll(pattern)) {
      let before = normalize(text.slice(Math.max(0, match.index - 60), match.index));
      // Exclude obvious balances, fees and taxes, which are not transfer amounts.
      if (/(?:saldo(?:\s+disponible)?|comision|impuesto|tarifa)\s*[:=]?\s*$/.test(before)) continue;
      const amount = parseCOP(match[1]);
      if (amount === null) return null;
      values.push(amount);
    }
    const unique = [...new Set(values)];
    return unique.length === 1 ? unique[0] : null;
  }
  function labeled(text, names, max = 100) {
    const matches = [...text.matchAll(new RegExp('(?:^|\\n)\\s*(?:' + names + ')\\s*:\\s*([^\\r\\n]+)', 'gi'))]
      .map(x => clean(x[1], max)).filter(Boolean);
    return [...new Set(matches)].length === 1 ? matches[0] : '';
  }
  const referenceOf = value => /^[A-Za-z0-9][A-Za-z0-9._/-]{2,79}$/.test(value) ? value : '';
  function parseTransactionDate(raw) {
    const m = String(raw||'').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
    if (!m) return null;
    const day = m[3]+'-'+m[2]+'-'+m[1];
    try {dayBounds(day);} catch {return null;}
    if (+m[4]>23 || +m[5]>59 || +m[6]>59) return null;
    const date = Date.parse(day+'T'+m[4]+':'+m[5]+':'+m[6]+'-05:00');
    return Number.isFinite(date) ? date : null;
  }
  function parseBoldMessage(message, senders, body) {
    const id = clean(message.id, 128), receivedAt = Number(message.internalDate);
    const subject = clean(getHeader(message, 'subject'), 350);
    const from = senderAddress(getHeader(message, 'from'));
    const lines = body.replace(/\r\n?/g, '\n').split('\n')
      .flatMap(line => line.trim().startsWith('|') ? line.split('|') : [line])
      .map(line => line.replace(/^\s*>+\s?/, '').replace(/[\u200b\u200c\u200d\ufeff]/g,'')
        .trim().replace(/^\*{1,2}([^*]+)\*{1,2}$/, '$1').replace(/\s+/g,' '))
      .filter(line => line && !/^:?-{3,}:?$/.test(line));
    const normalizedLines = lines.map(normalize);
    function field(label) {
      const pattern = new RegExp('^' + label + '(?=\\s|:|$)\\s*:?\\s*(.*)$', 'i');
      const values = [];
      normalizedLines.forEach((line, index) => {
        const match = line.match(pattern);
        if (match) values.push((match[1] || normalizedLines[index+1] || '').trim());
      });
      const unique = [...new Set(values)];
      return {values, value: unique.length === 1 ? unique[0] : ''};
    }
    const forwardMarkers = normalizedLines.filter(line => /\b(?:forwarded message|mensaje reenviado)\b/.test(line));
    const forwarded = forwardMarkers.length > 0 || /^(?:re|fwd|fw|rv|enc)\s*:/i.test(subject);
    const originalSenders = lines.filter(line => /^(?:de|from)\s*:/i.test(line)).map(line => {
      const addresses = line.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
      return addresses.length === 1 ? addresses[0].toLowerCase() : '';
    });
    const originalSubjects = lines.filter(line => /^(?:subject|asunto)\s*:/i.test(line))
      .map(line => line.replace(/^(?:subject|asunto)\s*:\s*/i, ''));
    const uniqueSubjects = [...new Set(originalSubjects.map(normalize))];
    const effectiveSubject = forwarded ? uniqueSubjects[0] || '' : normalize(subject);
    const subjectMatch = effectiveSubject.match(/^compra por\s+(?:cop\s*)?\$\s*([\d.,]+)\s+en\s+(.+)$/);
    const allowed = new Set(senders.map(sender => clean(sender).toLowerCase()));
    const originalBold = originalSenders.length === 1 && originalSenders[0] === BOLD_SENDER;
    const trusted = allowed.has(BOLD_SENDER) && allowed.has(from) &&
      (forwarded ? originalBold && forwardMarkers.length <= 1 && uniqueSubjects.length === 1 : from === BOLD_SENDER);
    const strippedSubject = normalize(subject).replace(/^(?:(?:re|fwd|fw|rv|enc)\s*:\s*)+/i, '');
    const subjectConflict = forwarded && /^compra por\b/.test(strippedSubject) && strippedSubject !== effectiveSubject;
    const rejected = normalizedLines.some(line => /^(?:transaccion\s+)?(?:rechazad[ao]|fallid[ao]|reversad[ao]|anulad[ao]|cancelad[ao]|devuelt[ao])\b/.test(line));
    if (rejected || /\b(?:devolucion|reembolso|reintegro)\b/.test(normalize(subject))) return null;
    const total = field('total'), subtotal = field('subtotal'), tip = field('propina');
    const amount = parseCOP(total.value);
    const approvals = normalizedLines.flatMap((line,index) => {
      const match = line.match(/^transaccion aprobada(?:\s*:?\s*(\$.+))?$/);
      return match ? [parseCOP(match[1] || lines[index+1])] : [];
    });
    const dateValues = [...new Set(lines.filter(line => /^\d{4}\/\d{2}\/\d{2}\s+\d{2}:\d{2}:\d{2}$/.test(line)))];
    const dateMatch = dateValues.length === 1 ? dateValues[0].match(/^(\d{4})\/(\d{2})\/(\d{2})\s+(.*)$/) : null;
    const transactionAt = dateMatch ? parseTransactionDate(dateMatch[3]+'/'+dateMatch[2]+'/'+dateMatch[1]+' '+dateMatch[4]) : null;
    const transactionField = field('id de transaccion bold');
    const transactionId = referenceOf(transactionField.value.toUpperCase());
    const uniqueCode = field('codigo unico');
    const reference = referenceOf(uniqueCode.value.toUpperCase()) || transactionId;
    const merchant = subjectMatch?.[2] || '';
    const subtotalAmount = subtotal.values.length ? parseCOP(subtotal.value, true) : null;
    const tipAmount = tip.values.length ? parseCOP(tip.value, true) : null;
    let kind = 'ambiguous', reason = '';
    if (!allowed.has(BOLD_SENDER)) reason = 'Agrega no-responder@bold.co a los remitentes confirmados en Configuraci\u00f3n Gmail y guarda para incluir este pago.';
    else if (!trusted) reason = 'Confirma el remitente de Bold y, si es un reenvío, también su remitente real en Configuración Gmail.';
    else if (!subjectMatch || subjectConflict) reason = 'El asunto original de Bold falta, no coincide o hay varios mensajes reenviados.';
    else if (!approvals.length) reason = 'El correo no indica una transacción aprobada de forma inequívoca.';
    else if (amount === null || approvals.some(value => value !== amount) || parseCOP(subjectMatch[1]) !== amount) reason = 'El total de Bold, el encabezado y el asunto no coinciden o faltan.';
    else if (!normalizedLines.includes(merchant)) reason = 'El comercio del asunto no coincide con el comprobante.';
    else if ((subtotal.values.length && subtotalAmount === null) || (tip.values.length && tipAmount === null) ||
      (subtotalAmount !== null && subtotalAmount + (tipAmount ?? 0) !== amount)) reason = 'Subtotal, propina y total de Bold no coinciden.';
    else if (!transactionAt) reason = 'Fecha de transacción Bold ausente, contradictoria o inválida.';
    else if (!transactionId) reason = 'ID de transacción Bold ausente o contradictorio.';
    else kind = 'received';
    return {id, receivedAt, transactionAt, payer:'', entity:'Bold', provider:'bold', amount, reference, transactionId,
      referenceKey: trusted && transactionId ? 'bold:'+transactionId : '', kind, reason};
  }
  function parseMessage(message, senders = [NEQUI_SENDER]) {
    const id = clean(message?.id, 128);
    const receivedAt = Number(message?.internalDate);
    if (!/^[A-Za-z0-9_-]+$/.test(id) || !Number.isFinite(receivedAt) || receivedAt <= 0) return null;
    const subject = clean(getHeader(message, 'subject'), 350);
    const from = senderAddress(getHeader(message, 'from'));
    const body = mailText(message.payload);
    const combined = subject + '\n' + body;
    const directionText = normalize(combined);
    if (from === BOLD_SENDER || /\bid de transaccion bold\b/.test(directionText) ||
      /\bbold\b/.test(directionText) && /\bcompra por\b/.test(directionText)) {
      const row = parseBoldMessage(message, senders, body);
      if (from !== BOLD_SENDER || row?.kind !== 'ambiguous' || !message.payload.parts) return row;
      const html = mailText(message.payload, true);
      if (!html || html === body) return row;
      const receipt = parseBoldMessage(message, senders, html);
      if (receipt?.kind !== 'received') return receipt || null;
      // Check both versions together so conflicting totals or IDs remain pending.
      return parseBoldMessage(message, senders, body + '\n' + html);
    }
    const entity = labeled(body, 'banco|entidad(?: financiera)?|banco(?: de origen)?');
    if (!/\bnequi\b/.test(directionText) && !/\bnequi\b/.test(normalize(from))) return null;
    const trusted = from === NEQUI_SENDER && senders.map(x=>clean(x).toLowerCase()).includes(from);
    const exactSubject = normalize(subject) === 'detalle de tu venta por bre-b';
    const headings = [...body.matchAll(/venta\s+exitosa\s+por\s+(?:COP\s*)?\$\s*([\d.,]+)/gi)].map(x=>parseCOP(x[1]));
    const labeledAmount = labeled(body, 'monto');
    const amount = parseCOP(labeledAmount || '') ?? extractAmount(combined);
    const status = normalize(labeled(body, 'estado'));
    const transactionAt = parseTransactionDate(labeled(body, 'fecha'));
    const reference = referenceOf(labeled(body,'referencia',80));
    const transactionId = referenceOf(labeled(body,'n[uú]mero de transacci[oó]n',80));
    const payer = labeled(body, 'pagador|nombre del pagador');
    const paymentMethod = labeled(body, 'm[eé]todo de pago');
    const forwarded = /^(?:re|fwd|fw|rv|enc)\s*:/i.test(subject) || /\b(?:mensaje reenviado|forwarded message)\b/i.test(body);
    const otherDirection = /\b(?:enviaste|transferiste|pagaste|retiraste|dinero\s+enviado|transferencia\s+enviada|pago\s+enviado|compra\s+realizada|devolucion|reintegro|reembolso|publicidad|promocion|oferta\s+especial)\b/.test(normalize(subject));
    const rejected = /\b(?:rechazad[oa]|fallid[oa]|no\s+exitos[oa]|reversad[oa]|devuelt[oa]|anulad[oa]|cancelad[oa]s?)\b/.test(status);
    if (otherDirection || rejected || /(?:tu qr ha llegado|bienvenido a qr negocios)/.test(normalize(subject))) return null;
    const approved = status === 'aprobada';
    const validHeading = headings.length > 0 && headings.every(x => x !== null && x === parseCOP(labeledAmount));
    let kind = 'ambiguous', reason = 'Formato de notificación aún no validado; revisa el correo original.';
    if (!trusted) reason = 'Remitente no confirmado para este formato.';
    else if (forwarded) reason = 'Mensaje reenviado o respuesta; verifica el original.';
    else if (exactSubject && !approved) reason = 'La venta no indica un estado Aprobada de forma inequívoca.';
    else if (exactSubject && !validHeading) reason = 'El encabezado de venta exitosa y el monto no coinciden o faltan.';
    else if (exactSubject && !transactionAt) reason = 'Fecha de la transacción ausente o inválida.';
    else if (exactSubject && !/qr\s+negocios\s+bre-b/i.test(paymentMethod)) reason = 'El método de pago no coincide con el formato validado.';
    else if (exactSubject && approved && validHeading && transactionAt) {kind='received';reason='';}
    const referenceKey = trusted && (reference || transactionId) ? 'nequi:'+(reference || transactionId).toUpperCase() : '';
    return {id,receivedAt,transactionAt,payer,entity,provider:'nequi',amount,reference,transactionId,referenceKey,kind,reason};
  }
  function hasPaymentAmount(row) {
    return (row.kind === 'received' || row.kind === 'ambiguous') &&
      Number.isSafeInteger(row.amount) && row.amount > 0;
  }
  function paymentKey(row) {
    if (row.referenceKey) return row.referenceKey;
    const ref = row.provider === 'bold' ? row.transactionId : row.reference || row.transactionId;
    return ref ? row.provider + ':' + ref.toUpperCase() : '';
  }
  function deduplicate(rows) {
    const byId = new Map();
    for (const item of rows) if (!byId.has(item.id)) byId.set(item.id, {...item});
    const groups = new Map(), result = [];
    for (const item of byId.values()) {
      const key = paymentKey(item);
      if (!key) {result.push(item); continue;}
      const group = groups.get(key) || [];
      group.push(item); groups.set(key, group);
    }
    for (const group of groups.values()) {
      group.sort((a,b) => Number(b.kind === 'received')-Number(a.kind === 'received') || a.receivedAt-b.receivedAt || a.id.localeCompare(b.id));
      const amounts = new Set(group.filter(hasPaymentAmount).map(row => row.amount));
      const preferred = group.find(hasPaymentAmount) || group[0];
      if (amounts.size > 1) {
        result.push({...group[0], amount:null, kind:'ambiguous', reason:'La misma referencia aparece con valores diferentes.', aliases:group.map(row=>row.id)});
      } else result.push({...preferred, aliases:group.map(row=>row.id)});
    }
    return result.sort((a,b) => (b.transactionAt??b.receivedAt)-(a.transactionAt??a.receivedAt) || a.id.localeCompare(b.id));
  }
  function decisionFor(row, state) {
    const ids = new Set([row.id, ...(row.aliases || [])]);
    const matches = state.decisions.filter(d => d.account === state.config.account &&
      (ids.has(d.id) || row.referenceKey && d.referenceKey === row.referenceKey));
    return matches.at(-1)?.state || 'pending';
  }
  function summarise(rows, state) {
    let detected = 0, verified = 0, count = 0, pending = 0, ambiguous = 0, excluded = 0;
    for (const row of rows) {
      const decision = decisionFor(row, state);
      if (decision === 'excluded') { excluded++; continue; }
      if (row.kind === 'ambiguous') ambiguous++;
      if (!hasPaymentAmount(row)) {pending++; continue;}
      detected += row.amount; count++;
      if (row.kind === 'received' && decision === 'verified') verified += row.amount;
      else pending++;
    }
    return {detected,verified,count,pending,ambiguous,excluded};
  }
  async function listMessages(day, request, known = new Map(), signal, senders = [NEQUI_SENDER]) {
    const query = gmailQuery(day, senders), {start,end} = day ? dayBounds(day) : {start:-Infinity,end:Infinity};
    const seenTokens = new Set();
    let pageToken = '';
    do {
      const params = new URLSearchParams({q:query, maxResults:'100'});
      if (pageToken) params.set('pageToken',pageToken);
      const page = await request('/messages?' + params, signal);
      for (const item of page.messages || []) {
        if (signal?.aborted) throw new DOMException('Aborted','AbortError');
        if (known.has(item.id) || !/^[A-Za-z0-9_-]{1,128}$/.test(item.id)) continue;
        const message = await request('/messages/' + encodeURIComponent(item.id) + '?format=full', signal);
        const time = Number(message.internalDate);
        // Keep only derived rows, never the message or body.
        const row = messageToRow(message);
        const effective = row?.transactionAt ?? time;
        known.set(item.id, row && effective >= start && effective < end ? row : null);
      }
      pageToken = page.nextPageToken || '';
      if (pageToken && seenTokens.has(pageToken)) throw Error('La consulta no pudo completar la paginación.');
      seenTokens.add(pageToken);
    } while (pageToken);
    return known;
    function messageToRow(message) {return request.parseMessage(message);}
  }
  function createController({getState, persist, unlocked, money, formatInteger, formatTimestamp, formatCivilDate, getSavedPayments = () => [], actionIcon, recordActivity = async () => {}, syncMovements = async () => {}, visibility = {get:()=>false,set:()=>{}}}) {
    const $ = id => document.getElementById(id);
    const el = id => $('dp' + id);
    let detectedVisible = visibility.get('digitalDetected');
    let token = '', expiresAt = 0, requestEpoch = 0, active = false, timer = null, expiryTimer = null;
    let abort = null, cache = new Map(), contextDay = '', lastUpdated = null, loaded = false;
    let connecting = false, refreshing = false, saving = false, client = null, notice = '', scriptRequested = false, pendingConnection = false, loginConnection = false;
    const dateInput = el('Date'), searchInput = el('Search');
    dateInput.value=civilDate();contextDay=dateInput.value;
    function savedDays() {
      const account=getState().config.account;
      return unlocked()&&account?getSavedPayments().filter(snapshot=>snapshot.account===account&&(!dateInput.value||snapshot.date===dateInput.value)):[];
    }
    function displayRows() {
      const live=[...cache.values()].filter(Boolean), saved=[];
      for(const snapshot of savedDays()){
        const dailyLive=live.filter(row=>civilDate(row.transactionAt??row.receivedAt)===snapshot.date);
        for(const row of snapshot.rows||[]){
          const referenceKey=row.referenceKey||(row.provider!=='bold'&&row.reference?'nequi:'+row.reference:'');
          if(live.some(item=>item.id===row.id||referenceKey&&item.referenceKey===referenceKey))continue;
          saved.push({...row,referenceKey,kind:row.ambiguous?'ambiguous':'received',entity:row.provider==='bold'?'Bold':'',savedDate:snapshot.date,receivedAt:Date.parse(snapshot.date+'T00:00:00-05:00')});
        }
        if(!snapshot.rows?.length&&snapshot.amount>0&&!dailyLive.some(hasPaymentAmount))saved.push({id:'saved_'+snapshot.date,amount:snapshot.amount,kind:'received',legacy:true,savedDate:snapshot.date,payer:'Total digital guardado',entity:'',reference:'',receivedAt:Date.parse(snapshot.date+'T00:00:00-05:00')});
      }
      return deduplicate([...live,...saved]);
    }
    const selectedPayments = new Set();
    const expandedPayments = new Set();
    function connected() {return !!token && Date.now() < expiresAt;}
    function stopTimer() {if (timer) clearInterval(timer); timer = null;}
    function updateTimer() {
      stopTimer();
      if (active && unlocked() && connected() && getState().config.automatic && !document.hidden && dateInput.value === civilDate()) {
        timer = setInterval(() => {
          if (dateInput.value !== civilDate()) {stopTimer(); return;}
          refresh();
        }, 30000);
      }
    }
    function cancelRequests() {pendingConnection=false;loginConnection=false;requestEpoch++; abort?.abort(); abort = null; refreshing = false; connecting = false; client = null;}
    function disconnect(revoke = false, reason = '', preserve = false) {
      const accessToken = token;
      cancelRequests(); stopTimer(); clearTimeout(expiryTimer); expiryTimer = null;
      token = ''; expiresAt = 0; detectedVisible = false;
      if (!preserve) {selectedPayments.clear();expandedPayments.clear();cache = new Map(); loaded = false; lastUpdated = null;}
      notice = reason;
      if (revoke && accessToken && globalThis.google?.accounts?.oauth2?.revoke) {
        try {google.accounts.oauth2.revoke(accessToken, () => {});} catch {}
      }
      render();
    }
    function reset() {
      active = false; disconnect(false);
      contextDay = civilDate(); dateInput.value = contextDay; searchInput.value = '';
      for (const name of ['ClientId','Account','Senders']) el(name).value = '';
      el('Settings').open = false;
    }
    function prepareSettings() {
      const config = getState().config;
      el('ClientId').value = config.clientId;
      el('Account').value = config.account;
      el('Senders').value = config.senders.join(', ');
      el('Automatic').checked = config.automatic;
      el('Settings').open = !config.clientId || !config.account;
    }
    function setActive(show) {
      const wasActive = active;
      active = show && unlocked();
      if (active) {
        detectedVisible=visibility.get('digitalDetected');
        contextDay = dateInput.value;
        prepareSettings(); loadGIS(); render(); updateTimer();
        if (connected() && !loaded) refresh();
        else if (!wasActive && !connected()) requestConnection();
      } else {if(!loginConnection)cancelRequests(); stopTimer(); render();}
    }
    function configured() {const config=getState().config;return clientPattern.test(config.clientId)&&emailPattern.test(config.account);}
    function requiresConnection() {return unlocked() && configured() && !connected();}
    function connectAfterLogin() {
      if(!requiresConnection())return;
      loginConnection=true;
      requestConnection();
    }
    function requestConnection() {
      if((!active&&!loginConnection)||!unlocked()||connected()||connecting)return;
      if(!configured()){el('Settings').open=true;return;}
      pendingConnection=true;
      if(globalThis.google?.accounts?.oauth2){pendingConnection=false;connect();}
      else {notice='Cargando Google para conectar Gmail...';loadGIS();render();}
    }
    function loadGIS() {
      if (globalThis.google?.accounts?.oauth2 || scriptRequested) return;
      scriptRequested = true;
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => {render();if(pendingConnection&&(active||loginConnection)&&unlocked()){pendingConnection=false;connect();}};
      script.onerror = () => {scriptRequested = false; script.remove(); notice = 'No se pudo cargar Google Identity Services. Revisa la conexión e inténtalo de nuevo.'; render();};
      document.head.append(script);
    }
    async function apiRequest(path, signal, accessToken = token) {
      if (!accessToken) throw Error('Conecta Gmail primero.');
      const response = await fetch(API+path, {headers:{Authorization:'Bearer '+accessToken},
        signal, cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer'});
      if (!response.ok) {
        const err = Error(response.status === 401 ? 'La autorización de Gmail expiró. Vuelve a conectar.' :
          response.status === 403 ? 'Gmail rechazó la consulta. Comprueba el alcance de lectura y la configuración de Google Cloud.' :
          response.status === 429 ? 'Gmail limitó temporalmente las consultas. Intenta más tarde.' : 'No fue posible completar la consulta de Gmail.');
        err.status = response.status;
        let payload;
        try {payload=await response.json();}catch {}
        const clean=value=>String(value??'').replaceAll(accessToken,'[oculto]').replace(/Bearer\s+\S+/gi,'Bearer [oculto]').slice(0,1200);
        const googleError=payload?.error;
        const reasons=[...(Array.isArray(googleError?.errors)?googleError.errors:[]),...(Array.isArray(googleError?.details)?googleError.details:[])]
          .map(item=>[item.reason,item.domain,item.metadata?.service].filter(value=>typeof value==='string').join(' / ')).filter(Boolean);
        const endpoint=path.startsWith('/messages/')?'/messages/{id}?format=full':path;
        const detail=['GET '+endpoint,'HTTP '+response.status,'Fecha: '+(dateInput.value||'todos los días'),'Alcance solicitado: '+SCOPE,
          typeof googleError?.status==='string'?'Estado Google: '+googleError.status:'',typeof googleError?.message==='string'?'Mensaje Google: '+googleError.message:'',
          reasons.length?'Motivo: '+reasons.join('; '):''].filter(Boolean).map(clean).join('\n');
        if(unlocked()&&!signal?.aborted){
          try {await recordActivity('Error de consulta Gmail',detail);}
          catch {err.message+=' No se pudo guardar el detalle en Actividad.';}
        }
        throw err;
      }
      return response.json();
    }
    function connect() {
      if ((!active && !loginConnection) || !unlocked() || connecting || connected()) return;
      const config = getState().config;
      if (!clientPattern.test(config.clientId) || !emailPattern.test(config.account)) {el('Settings').open = true;notice='Guarda el ID del cliente OAuth y la cuenta Gmail autorizada.';render();return;}
      if (!globalThis.google?.accounts?.oauth2) {loadGIS(); notice='Google Identity Services aún está cargando. Intenta conectar nuevamente.'; render(); return;}
      connecting = true; notice = 'Esperando autorización en Google…'; render();
      const epoch = ++requestEpoch;
      try {
        client = google.accounts.oauth2.initTokenClient({
          client_id:config.clientId, scope:SCOPE, include_granted_scopes:false, login_hint:config.account,
          callback: async response => {
            if (epoch !== requestEpoch || (!active && !loginConnection) || !unlocked()) return;
            let candidate = '';
            try {
              if (response.error || !response.access_token) throw Error('No se autorizó la lectura de Gmail.');
              candidate = response.access_token;
              const scopes = String(response.scope || '').split(/\s+/).filter(Boolean);
              if (scopes.length !== 1 || scopes[0] !== SCOPE) throw Error('Google no concedió exclusivamente lectura de Gmail.');
              const profileController = new AbortController(); abort = profileController;
              const profile = await apiRequest('/profile', profileController.signal, candidate);
              if (epoch !== requestEpoch || (!active && !loginConnection) || !unlocked()) return;
              if (String(profile.emailAddress || '').toLowerCase() !== config.account) throw Error('La cuenta autorizada no coincide con la cuenta configurada. No se consultaron los correos.');
              const duration = Number(response.expires_in) * 1000;
              if (!Number.isFinite(duration) || duration < 1000) throw Error('No se pudo determinar la vigencia de la autorización.');
              token = candidate; expiresAt = Date.now()+duration-500; abort = null;
              expiryTimer = setTimeout(() => disconnect(false,'La autorización de Gmail expiró. Vuelve a conectar.',true), Math.min(duration-500, 2147483647));
              notice = ''; detectedVisible=visibility.get('digitalDetected');connecting = false; loginConnection = false; client = null; render(); updateTimer(); refresh();
            } catch (error) {
              if (epoch !== requestEpoch) return;
              if (candidate) {try {google.accounts.oauth2.revoke(candidate, () => {});} catch {}}
              disconnect(false, error.message || 'No se pudo conectar Gmail.');
            }
          },
          error_callback: () => {if (epoch === requestEpoch) disconnect(false, 'No se completó la ventana de autorización de Google.');},
        });
        client.requestAccessToken({prompt:''});
      } catch {disconnect(false,'No se pudo iniciar la autorización de Google.');}
    }
    async function transferMovements() {
      if(!active||!unlocked()||!loaded&&!savedDays().length)return;
      const state=getState();
      const candidates=displayRows().filter(row=>!row.legacy);
      const days=contextDay?[contextDay]:[...new Set(candidates.map(row=>civilDate(row.transactionAt??row.receivedAt)))];
      const epoch=requestEpoch;
      for(const day of days){
        if(epoch!==requestEpoch||!active||!unlocked())return;
        const daily=candidates.filter(row=>civilDate(row.transactionAt??row.receivedAt)===day);
        if(!daily.length&&displayRows().some(row=>row.legacy&&row.savedDate===day))continue;
        const rows=daily.filter(row=>hasPaymentAmount(row)&&decisionFor(row,state)!=='excluded').map(row=>({id:row.id,amount:row.amount,payer:row.payer,reference:row.reference||row.transactionId,referenceKey:paymentKey(row),provider:row.provider,
          ...(row.kind==='ambiguous'?{ambiguous:true}:{}),verified:row.kind==='received'&&decisionFor(row,state)==='verified'}));
        const excluded=daily.filter(row=>decisionFor(row,state)==='excluded'||!hasPaymentAmount(row)).map(row=>({id:row.id,reference:row.reference||row.transactionId,referenceKey:paymentKey(row),provider:row.provider}));
        await syncMovements({day,rows,excluded,account:state.config.account,updated:lastUpdated});
      }
    }
    async function refresh() {
      if (!active || !unlocked() || refreshing) return;
      if (!connected()) {if (token) disconnect(false,'La autorización de Gmail expiró. Vuelve a conectar.',true);return;}
      const day = dateInput.value;
      try {if(day)dayBounds(day);} catch (err) {notice = err.message;render();return;}
      if (day !== contextDay) {contextDay = day; cache = new Map(); loaded = false; lastUpdated = null;}
      refreshing = true; notice='Consultando Gmail…'; abort = new AbortController();
      const epoch = requestEpoch, controller = abort;
      const draft = new Map([...cache].filter(([,row])=>!row?.savedDate)), senders = [...getState().config.senders], accessToken = token;
      render();
      const request = (path, signal) => apiRequest(path, signal,accessToken);
      request.parseMessage = message => parseMessage(message,senders);
      try {
        await listMessages(day, request, draft, controller.signal, senders);
        if (epoch !== requestEpoch || !active || !unlocked()) return;
        cache = draft; loaded = true; lastUpdated = new Date().toISOString(); notice = '';
        try {await transferMovements();}catch {notice='No se pudieron guardar los digitales en Movimientos. Pulsa Actualizar para reintentar.';}
      } catch (error) {
        if (epoch !== requestEpoch || error.name === 'AbortError') return;
        if (error.status === 401) {disconnect(false,error.message,true);return;}
        notice = error.message || 'No se pudo consultar Gmail.';
      } finally {
        if (epoch === requestEpoch) {refreshing = false; abort = null; render();}
      }
    }
    async function saveSettings(event) {
      event.preventDefault();
      if (!active || !unlocked() || saving) return;
      const config = normalizeConfig({clientId:el('ClientId').value, account:el('Account').value,
        senders: el('Senders').value.split(/[\s,;]+/).filter(Boolean), automatic:el('Automatic').checked});
      const rawSenders = el('Senders').value.split(/[\s,;]+/).filter(Boolean);
      if (!clientPattern.test(config.clientId) || !emailPattern.test(config.account) || rawSenders.some(x=>!emailPattern.test(x)) || rawSenders.length>15) {
        notice = 'Revisa el ID de cliente, la dirección Gmail y los remitentes (máximo 15 correos exactos).';render();return;
      }
      const before = getState(), changed = config.clientId !== before.config.clientId ||
        config.account !== before.config.account || JSON.stringify(config.senders) !== JSON.stringify(before.config.senders);
      saving = true; render();
      try {
        await persist({...before,config});
        if (changed) {disconnect(false,'Configuraci\u00f3n guardada. Conecta Gmail.');requestConnection();}
        else {notice='Configuración guardada.'; updateTimer();}
        el('Settings').open = false;
      } catch {notice='No se pudo guardar la configuración cifrada.';}
      finally {saving=false;render();}
    }
    async function setAutomatic() {
      if (!unlocked() || saving) return;
      const before = getState();
      saving = true;
      try {await persist({...before, config:{...before.config, automatic:el('Automatic').checked}});}
      catch {el('Automatic').checked=before.config.automatic;notice='No se pudo guardar la preferencia.';}
      finally {saving=false;updateTimer();render();}
    }
    async function decide(row, choice) {
      if (!active || !unlocked() || refreshing || saving || choice === 'verified' && row.kind !== 'received') return;
      const platform = row.provider === 'bold' ? 'Bold' : 'Nequi';
      if (choice === 'verified' && !confirm('¿Comprobaste este ingreso directamente en '+platform+'? Esta decisión no crea un abono.')) return;
      const before = getState(), ids = new Set([row.id,...(row.aliases||[])]);
      const decisions = before.decisions.filter(d => !(d.account === before.config.account &&
        (ids.has(d.id) || row.referenceKey && d.referenceKey === row.referenceKey)));
      if (choice !== 'pending') decisions.push({account:before.config.account,id:row.id,referenceKey:row.referenceKey,state:choice});
      saving = true; render();
      try {await persist({...before,decisions});notice='';
        // Keep saved payments available for undo when the cash snapshot drops excluded rows.
        if(row.savedDate&&choice==='excluded'&&active&&unlocked()&&getState().config.account===before.config.account&&(!dateInput.value||dateInput.value===row.savedDate))cache.set(row.id,row);
        try{await transferMovements();}catch{notice='Decisi\u00f3n guardada; falta actualizar Movimientos. Pulsa Actualizar.';}}
      catch {notice='No se pudo guardar la decisión.';}
      finally {saving=false;render();}
    }
    function node(tag, text, cls) {
      const e = document.createElement(tag); if (text !== undefined) e.textContent = text;if(cls)e.className=cls;return e;
    }
    function loadingDots() {
      const dots=node('span',undefined,'dp-loading-dots');
      dots.setAttribute('aria-hidden','true');
      dots.append(node('span'),node('span'),node('span'));
      return dots;
    }
    function itemButton(label, row, choice, primary = false) {
      const button = actionIcon?actionIcon(label,choice==='verified'?'closing':choice==='excluded'?'delete':'edit',()=>decide(row,choice)):node('button',label,primary?'':'secondary');button.type='button';button.disabled=saving||refreshing;
      button.onclick=()=>decide(row,choice);return button;
    }
    function render() {
      const state=getState(), online=connected(); const config=state.config;
      el('Connect').hidden=online; el('Connect').disabled=connecting||saving;
      el('Disconnect').hidden=!online&&!connecting; el('Refresh').hidden=!online; el('Refresh').disabled=refreshing||saving;
      el('SaveSettings').disabled=saving; el('Automatic').disabled=saving;
      el('Connection').textContent=online?'Gmail conectado (solo lectura)':connecting?'Conectando…':'Gmail desconectado';
      el('Updated').textContent=lastUpdated ? 'Última actualización: '+formatTimestamp(lastUpdated) : 'Sin actualización';
      el('Message').textContent=notice || (!config.senders.length ? 'Confirma los remitentes reales en la configuración. Hasta entonces los mensajes son pendientes, sin sumarlos.' : '');
      const rows=displayRows(), summary=summarise(rows,state), hasData=loaded||savedDays().length>0;
      if(!notice&&!loaded&&hasData)el('Message').textContent='Mostrando registros guardados. Actualiza Gmail para consultar los correos disponibles.';
      // A blank/no-query screen is not evidence of a zero balance.
      el('Detected').textContent=detectedVisible?(hasData?money(summary.detected):'\u2014'):'****';
      el('ToggleDetected').setAttribute('aria-pressed',String(detectedVisible));
      const visibilityLabel=(detectedVisible?'Ocultar':'Mostrar')+' total detectado por correo';el('ToggleDetected').setAttribute('aria-label',visibilityLabel);el('ToggleDetected').title=visibilityLabel;
      el('Verified').textContent=hasData?money(summary.verified):'—';
      el('Count').textContent=hasData?formatInteger(summary.count):'—';el('Pending').textContent=hasData?formatInteger(summary.pending):'—';
      el('Excluded').textContent=hasData&& (summary.excluded||summary.ambiguous)?formatInteger(summary.excluded)+' excluidos · '+formatInteger(summary.ambiguous)+' ambiguos'+(summary.ambiguous?' (se suman si tienen importe)':''):'';
      el('Excluded').hidden=!el('Excluded').textContent;
      const query=normalize(searchInput.value).trim();
      const list=el('List'); list.replaceChildren();list.setAttribute('aria-busy',String(refreshing));
      const filtered=rows.filter(row => !query || [row.payer,row.entity,row.reference,row.transactionId,row.amount,money(row.amount),String(row.amount||'').replace(/\D/g,'')].some(value=>normalize(value).includes(query)));
      if(refreshing&&filtered.length)el('Message').append(loadingDots());
      if (!filtered.length) {
        const empty=node('tr'), cell=node('td',refreshing?'Consultando los movimientos…':loaded ? (query?'No hay coincidencias con la búsqueda.':'No se encontraron movimientos candidatos.') : 'Conecta Gmail para consultar los pagos.','dp-empty');empty.setAttribute('role','row');cell.setAttribute('role','cell');cell.colSpan=7;if(refreshing)cell.append(loadingDots());empty.append(cell);list.append(empty);
      }
      const visiblePicks = new Map();
      for (const [rowIndex,row] of filtered.entries()) {
        const decision=decisionFor(row,state), li=node('tr');li.setAttribute('role','row');
        const who=node('div',undefined,'dp-identity');
        const platform = row.legacy?'—':row.provider === 'bold' ? 'Bold' : 'Nequi';
        const name = row.payer || (row.provider==='bold'?'Pago Bold':'Pagador no informado');
        const pick = node('button', name, 'reservation-pick');
        pick.type = 'button';
        pick.setAttribute('aria-label', 'Seleccionar pago de ' + name + ' ' + (row.reference || money(row.amount)));
        pick.setAttribute('aria-pressed', String(selectedPayments.has(row.id)));
        visiblePicks.set(row.id,pick);
        li.onclick = event => {
          const control = event.target.closest('button, a, input, label');
          if (control && control !== pick) return;
          selectTableRow(selectedPayments,row.id,event);
          for (const [id,button] of visiblePicks) button.setAttribute('aria-pressed',String(selectedPayments.has(id)));
        };
        const entity=node('span',row.entity||'Entidad no informada','dp-meta');entity.id='dpEntity-'+rowIndex;
        who.append(pick,entity);
        const value=node('div',undefined,'dp-value');
        value.append(node('strong',row.amount===null?'—':money(row.amount)),node('span',
          decision==='excluded'?'Excluido':row.kind==='ambiguous'?'Pendiente · ambiguo':decision==='verified'?'Verificado en '+platform+' (manual)':'Detectado por correo',
          'dp-badge '+(decision==='excluded'?'dp-excluded':decision==='verified'&&row.kind==='received'?'dp-verified':'dp-pending')));
        const actions=node('div',undefined,'dp-row-actions');
        const link=node('a',actionIcon?undefined:'Correo original','secondary dp-link');link.href='https://mail.google.com/mail/u/'+encodeURIComponent(config.account)+'/#all/'+encodeURIComponent(row.id);
        if(actionIcon){link.append(actionIcon('Correo original','mail'));link.setAttribute('aria-label','Correo original');link.title='Correo original';}
        link.target='_blank';link.rel='noopener noreferrer'; actions.append(link);
        if (decision!=='excluded') {
          if(row.kind==='received'&&decision!=='verified') actions.append(itemButton('Verifiqué en '+platform,row,'verified',true));
          if(decision==='verified') actions.append(itemButton('Volver a pendiente',row,'pending'));
        }
        if(row.legacy)actions.replaceChildren();
        else {
          const desktopToggle=decision==='excluded'?itemButton('Incluir de nuevo',row,'pending'):itemButton('Excluir',row,'excluded');
          desktopToggle.className+=' dp-desktop-exclusion';
          actions.append(desktopToggle);
        }
        const date=node('td',row.savedDate?formatCivilDate(row.savedDate):formatTimestamp(row.transactionAt??row.receivedAt),'dp-cell-date');
        date.title=row.transactionAt?'Fecha de la transacción':'Fecha de recepción del correo';
        const payer=node('td',undefined,'dp-cell-payer');payer.append(who);
        const reason=row.reason?node('p',row.reason,'dp-reason'):null;if(reason){reason.id='dpReason-'+rowIndex;payer.append(reason);}
        const reference=node('td',row.reference||'—','dp-cell-reference');
        if(row.transactionId&&row.transactionId!==row.reference)reference.append(node('div',row.transactionId,'dp-meta'));
        const amount=node('td',undefined,'amount dp-cell-amount');amount.append(node('span',row.amount===null?'—':money(row.amount)));
        const status=node('td',undefined,'dp-cell-status');status.append(value.children[1]);
        const actionCell=node('td',undefined,'dp-cell-actions');actionCell.append(actions);
        const platformCell=node('td',platform,'dp-cell-platform');
        const detailCells=[date,platformCell,reference,status,actionCell];
        detailCells.forEach((cell,index)=>{cell.id='dpDetail-'+rowIndex+'-'+index;});
        const detailToggle=actionIcon?actionIcon('Mostrar detalles de '+name,'eye',()=>{}):node('button','Ver');
        detailToggle.type='button';detailToggle.className+=' dp-details-toggle';
        detailToggle.setAttribute('aria-controls',[...detailCells.map(cell=>cell.id),entity.id,...(reason?[reason.id]:[])].join(' '));
        const updateDetails=()=>{const open=expandedPayments.has(row.id);li.className=open?'dp-details-open':'';detailToggle.setAttribute('aria-expanded',String(open));const label=(open?'Ocultar':'Mostrar')+' detalles de '+name;detailToggle.setAttribute('aria-label',label);detailToggle.title=label;};
        detailToggle.onclick=event=>{event?.stopPropagation?.();if(expandedPayments.has(row.id))expandedPayments.delete(row.id);else expandedPayments.add(row.id);updateDetails();};
        updateDetails();
        const excluded=decision==='excluded';
        if(excluded) amount.children[0].append(node('span','Excluido','dp-badge dp-excluded dp-mobile-exclusion'));
        if(!row.legacy&&actionIcon){
          const label=(excluded?'Incluir de nuevo':'Excluir')+' pago de '+name+(row.amount===null?'':' ('+money(row.amount)+')');
          const toggle=actionIcon(label,excluded?'include':'exclude',()=>decide(row,excluded?'pending':'excluded'));
          toggle.className+=' dp-mobile-exclusion';
          toggle.disabled=saving||refreshing;
          amount.append(toggle);
        }
        amount.append(detailToggle);
        for(const cell of [date,platformCell,payer,reference,amount,status,actionCell])cell.setAttribute('role','cell');
        li.append(date,platformCell,payer,reference,amount,status,actionCell);list.append(li);
      }
      const visibleSummary=summarise(filtered,state);
      el('TotalLabel').textContent=(contextDay?'Total del '+formatCivilDate(contextDay):'Total de todos los días')+(query?' · filtrado':'');
      el('TableTotal').textContent=detectedVisible?(hasData?money(visibleSummary.detected):'—'):'****';
      el('TableCount').textContent=hasData?formatInteger(visibleSummary.count)+' pagos':'';
    }
    el('ToggleDetected').onclick=()=>{detectedVisible=!detectedVisible;visibility.set('digitalDetected',detectedVisible);render();};
    el('Connect').onclick=connect;
    el('Disconnect').onclick=()=>disconnect(true,'Gmail desconectado. Las decisiones cifradas se conservaron.');
    el('Refresh').onclick=refresh;
    el('Form').onsubmit=saveSettings;
    el('Automatic').onchange=setAutomatic;
    dateInput.onchange=()=>{selectedPayments.clear();expandedPayments.clear();cancelRequests();cache=new Map();lastUpdated=null;loaded=false;contextDay=dateInput.value;notice='';render();updateTimer();if(connected())refresh();};
    searchInput.oninput=render;
    document.addEventListener('visibilitychange',updateTimer);
    return {setActive, reset, render, requiresConnection, connectAfterLogin};
  }
  return {SCOPE, normalizeState, civilDate, dayBounds, gmailQuery, parseCOP, extractAmount, parseTransactionDate, parseMessage, deduplicate, decisionFor, summarise, listMessages, createController};
})();
// END DigitalPayments
digitalPayments = DigitalPayments.normalizeState();
async function persistDigitalPayments(nextState) {
  if (!key || !salt) throw Error('Abre la bóveda primero.');
  const previous = digitalPayments, next = DigitalPayments.normalizeState(nextState);
  digitalPayments = next;
  try { await save(); } catch (error) { if (digitalPayments === next) digitalPayments = previous; throw error; }
}
digitalController = DigitalPayments.createController({getState: () => digitalPayments, getSavedPayments:()=>movements.digital, actionIcon:movementActionIcon, recordActivity:async(action,detail)=>{if(!key||!salt)return;await save(action,detail);if(key)renderActivity();}, persist: persistDigitalPayments, unlocked: () => !!key, money, formatInteger, formatTimestamp, formatCivilDate, visibility:visibilityPreferences, syncMovements: async ({day,rows,excluded,account,updated}) => {
  await saveMovementDigital(day,rows.reduce((n,row)=>n+row.amount,0),account,updated,rows,excluded);
}});
initializeMovements();
locked();
