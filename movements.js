'use strict';
const Movements = (() => {
  const DAILY_BASE = 200000;
  const types = {digitalDetail:'Pago digital desglosado',sale:'Venta total',initial:'Saldo inicial',income:'Otro ingreso',expense:'Gasto / salida',adjustUp:'Ajuste de entrada',adjustDown:'Ajuste de salida'};
  const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value+'T00:00:00Z')) && new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
  const amount = value => Number.isSafeInteger(value) && value >= 0;
  function normalizeDigitalRows(rows) {
    const unique=new Map();
    for(const r of rows)if(r&&typeof r.id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(r.id)&&amount(r.amount)&&r.amount>0&&!unique.has(r.id))unique.set(r.id,{
      id:r.id,amount:r.amount,payer:String(r.payer||'').slice(0,160),reference:String(r.reference||'').slice(0,80),verified:r.ambiguous!==true&&r.verified===true,
      ...(r.ambiguous===true?{ambiguous:true}:{}),
      ...(['nequi','bold'].includes(r.provider)?{provider:r.provider}:{}),
      ...(typeof r.referenceKey==='string'&&/^(?:nequi|bold):[A-Z0-9._/-]{3,100}$/i.test(r.referenceKey)?{referenceKey:r.referenceKey}:{})
    });
    return [...unique.values()];
  }
  function mergeDigitalRows(previous,incoming,excluded=[]) {
    const matches=(a,b)=>{
      if(a.id===b.id)return true;
      if(a.referenceKey&&b.referenceKey)return a.referenceKey.toUpperCase()===b.referenceKey.toUpperCase();
      if(a.provider&&b.provider&&a.provider!==b.provider)return false;
      return a.reference&&b.reference&&a.reference.toUpperCase()===b.reference.toUpperCase();
    };
    const rows=[];
    for(const row of normalizeDigitalRows([...previous,...incoming])) {
      if(excluded.some(x=>matches(x,row)))continue;
      const index=rows.findIndex(x=>matches(x,row));if(index<0)rows.push(row);else rows[index]=row;
    }
    // New copies of an existing ID replace its stored metadata.
    for(const row of normalizeDigitalRows(incoming)){const index=rows.findIndex(x=>matches(x,row));if(index>=0)rows[index]=row;}
    return rows;
  }
  function normalize(value={}) {
    return {rowOrder:[...new Set((Array.isArray(value?.rowOrder)?value.rowOrder:[]).filter(key=>typeof key==='string'&&key.length>0&&key.length<=300))],digitalTotals:(Array.isArray(value?.digitalTotals)?value.digitalTotals:[]).filter(r=>r&&date(r.date)&&amount(r.amount)).map(r=>({date:r.date,amount:r.amount})),baseRules:(Array.isArray(value?.baseRules)?value.baseRules:[]).filter(r=>r&&date(r.date)&&typeof r.enabled==='boolean'&&amount(r.amount)).map(r=>({date:r.date,enabled:r.enabled,amount:r.amount})),entries:(Array.isArray(value?.entries)?value.entries:[]).filter(r=>r && typeof r.id==='string' && date(r.date) && Object.hasOwn(types,r.type) && ['cash','digital'].includes(r.account) && amount(r.amount) && r.amount>0).map(r=>({id:r.id,date:r.date,type:r.type,...(r.type==='sale'&&r.additionalSale===true?{additionalSale:true}:{}),account:r.account,amount:r.amount,description:String(r.description||'').slice(0,200),user:String(r.user||'').slice(0,80)})),
      digital:(Array.isArray(value?.digital)?value.digital:[]).filter(r=>r && date(r.date) && amount(r.amount)).map(r=>({date:r.date,amount:Array.isArray(r.rows)?normalizeDigitalRows(r.rows).reduce((n,row)=>n+row.amount,0):r.amount,account:String(r.account||''),updated:String(r.updated||''),user:String(r.user||'').slice(0,80),...(Array.isArray(r.rows)?{rows:normalizeDigitalRows(r.rows)}:{})})),
      closings:(Array.isArray(value?.closings)?value.closings:[]).filter(r=>r && date(r.date) && amount(r.counted)).map(r=>({date:r.date,counted:r.counted,...(Number.isSafeInteger(r.cashAdjustment)?{cashAdjustment:r.cashAdjustment}:{}),...(amount(r.digitalTotal)?{digitalTotal:r.digitalTotal}:{}),baseAmount:amount(r.baseAmount)?r.baseAmount:0,user:String(r.user||'').slice(0,80)}))};
  }
  function baseConfig(state,day) {
    return (state.baseRules||[]).filter(r=>r.date<=day).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)||{enabled:false,amount:DAILY_BASE};
  }
  function dailyBase(state, day) {
    const latestRule=[...(state.baseRules||[])].sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
    if(!latestRule?.enabled)return 0;
    const config=baseConfig(state,day);
    if(!config.enabled)return 0;
    if(state.entries.some(r=>r.date===day&&r.type==='initial'&&r.account==='cash'))return 0;
    const closing=state.closings.find(r=>r.date===day);
    if(amount(closing?.baseAmount))return closing.baseAmount;
    return config.amount;
  }
  function closingDigital(state, day) {
    const recorded=state.digital.filter(r=>r.date===day).reduce((n,r)=>n+r.amount,0)+state.entries.filter(r=>r.date===day&&r.type==='digitalDetail').reduce((n,r)=>n+r.amount,0);
    const closing=state.closings.find(r=>r.date===day);
    const manualTotal=(state.digitalTotals||[]).find(r=>r.date===day);
    const pending=Math.max(0,(manualTotal?.amount??closing?.digitalTotal??recorded)-recorded);
    return {recorded,pending,total:recorded+pending};
  }
  function previewClosing(state, day, digitalTotal) {
    if(!date(day)||!amount(digitalTotal))throw Error('Revisa la fecha y el total digital.');
    const recorded=closingDigital(state,day).recorded;
    if(digitalTotal<recorded)throw Error('El total digital no puede ser menor que los pagos ya registrados. Revisa esos registros.');
    const preview={...state,digitalTotals:(state.digitalTotals||[]).filter(r=>r.date!==day),closings:[...state.closings.filter(r=>r.date!==day),{date:day,counted:0,digitalTotal,baseAmount:dailyBase(state,day)}]};
    return {recorded,pending:digitalTotal-recorded,day:totals(preview,day),balance:totals(preview,day)};
  }
  function totals(state, day, cumulative=false) {
    let sales=0,cash=0,digital=0,expenses=0;
    const include=d=>cumulative?d<=day:d===day;
    for(const r of state.entries.filter(r=>include(r.date))) {
      if(r.type==='digitalDetail') continue;
      if(r.type==='sale') {sales+=r.amount;cash+=r.amount;continue;}
      const sign=['expense','adjustDown'].includes(r.type)?-1:1;
      if(r.account==='cash') cash+=sign*r.amount; else digital+=sign*r.amount;
      if(sign<0) expenses+=r.amount;
    }
    const days=new Set([...state.digital,...state.entries,...state.closings].filter(r=>include(r.date)).map(r=>r.date));
    const verified=[...days].reduce((n,d)=>n+closingDigital(state,d).total,0);
    for(const d of days) cash+=cashAdjustment(state,d);
    cash-=verified;digital+=verified;
    const firstDay=[...state.entries,...state.digital,...state.closings].map(r=>r.date).filter(d=>d<=day).sort()[0]||day;
    cash+=cumulative?(state.entries.some(r=>r.date<=day&&r.type==='initial'&&r.account==='cash')?0:dailyBase(state,firstDay)):dailyBase(state,day);
    const missing=[...new Set(state.entries.filter(r=>include(r.date)&&r.type==='sale').map(r=>r.date))].filter(d=>!state.digital.some(r=>r.date===d)&&!state.closings.some(r=>r.date===d&&amount(r.digitalTotal)));
    return {sales,verified,cash,digital,expenses,total:cash+digital,missing};
  }
  function parse(value, zero=false) {
    const raw=String(value).trim();
    if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(raw)) throw Error('Ingresa pesos enteros, sin decimales.');
    const n=Number(raw.replace(/\./g,''));if(!amount(n)||(!zero&&n===0)) throw Error('Ingresa un valor válido '+(zero?'desde cero.':'mayor que cero.'));return n;
  }
  function cashAdjustment(state,day) {
    return state.closings.find(r=>r.date===day)?.cashAdjustment ?? 0;
  }
  function ledger(state, day) {
    const snapshot=state.digital.find(r=>r.date===day);
    const reconciliation=closingDigital(state,day);
    let remaining=reconciliation.total;
    const rows=state.entries.filter(r=>r.date===day).map(r=>{
      const deduction=r.type==='sale'?Math.min(remaining,r.amount):0;
      remaining-=deduction;
      const signed=['expense','adjustDown'].includes(r.type)?-r.amount:r.amount-deduction;
      return {...r,key:'entry:'+r.id,concept:r.description||(r.additionalSale?'Venta adicional':types[r.type]),category:types[r.type],
        account:r.type==='digitalDetail'?'digital':r.type==='sale'?'cash':r.account,entry:Math.max(0,signed),exit:Math.max(0,-signed),
        note:r.type==='sale'?'Total registrado: '+r.amount+' COP · Digital descontado: '+deduction+' COP':''};
    });
    if(dailyBase(state,day)) rows.unshift({key:'base:'+day,date:day,type:'dailyBase',account:'cash',category:'Base de caja',concept:'Base diaria de caja',entry:dailyBase(state,day),exit:0,user:'',note:'',synthetic:true});
    if(snapshot?.rows) for(const payment of snapshot.rows) {
      const platform=payment.provider==='bold'?'Bold':'Nequi';
      rows.push({key:'digital:'+day+':'+payment.id,date:day,type:'digitalDaily',account:'digital',category:'Digital del día',
        concept:payment.payer||(payment.provider==='bold'?'Pago Bold':'Pago digital'),entry:payment.amount,exit:0,user:snapshot.user,
        note:(payment.ambiguous?'Pendiente \u00b7 ambiguo':payment.verified?'Verificado en '+platform+' (manual)':'Detectado por correo')+' · '+platform+(payment.reference?' · Ref.: '+payment.reference:''),synthetic:true});
    }
    else if(snapshot) rows.push({key:'digital:'+day,date:day,type:'digitalDaily',account:'digital',category:'Digital del día',concept:'Pagos digitales verificados del día',entry:snapshot.amount,exit:0,user:snapshot.user,note:'Resumen de Gmail. Actualizar desde Pagos digitales.',synthetic:true});
    if(reconciliation.pending) rows.push({key:'closing:'+day,date:day,type:'closingDigital',account:'digital',category:'Digital pendiente de desglose',concept:'Digital de cierre pendiente de desglose',entry:reconciliation.pending,exit:0,user:state.closings.find(r=>r.date===day)?.user||'',note:'Diferencia del cierre. Se reduce al registrar pagos digitales faltantes.',synthetic:true});
    if(remaining) rows.push({key:'reconcile:'+day,date:day,type:'reconcile',account:'cash',category:'Conciliación',concept:'Digital superior al total de ventas registrado',entry:0,exit:remaining,user:'',note:'Compensa la distribución; revisa las ventas registradas.',synthetic:true});
    const adjustment=cashAdjustment(state,day);
    if(adjustment) rows.push({key:'cashAdjustment:'+day,date:day,type:'cashAdjustment',account:'cash',
      concept:adjustment>0?'Sobrante de caja':'Faltante de caja',entry:Math.max(0,adjustment),
      exit:Math.max(0,-adjustment),note:'Diferencia de efectivo al terminar el cierre',synthetic:true});
    return rows;
  }
  function hasTotalSale(entries,day,editingId='') {
    return entries.some(row=>row.type==='sale'&&!row.additionalSale&&row.date===day&&row.id!==editingId);
  }
  function withMovement(entries,row) {
    if(row.type==='sale'&&!row.additionalSale&&hasTotalSale(entries,row.date,row.id)){
      throw Error('Ya hay una venta total para esa fecha. Edita la existente o registra una venta adicional.');
    }
    const next=[...entries.filter(r=>r.id!==row.id),row];
    if(!Number.isSafeInteger(next.reduce((n,r)=>n+r.amount,0)))throw Error('El acumulado supera el l\u00edmite permitido.');
    return next;
  }
  return {hasTotalSale,withMovement,types,date,normalize,totals,parse,ledger,closingDigital,previewClosing,mergeDigitalRows,dailyBase,baseConfig,DAILY_BASE};
})();
let movementBusy=false;
let movementDefaultType='sale';
let movementAdditionalSale=false;
let movementDescriptionVisible=false;
let movementDateEditing=false;
const movementOmitted=new Set();
const movementValueSelection=new Map(),movementValueCells=new Map();
let movementSelectionContext='',movementSelectionAnchor='';
let movementDrag=null;
let movementRowDrag=null,movementRowScrollFrame=null;
let movementRenderedRows=[];
const movementRowHandles=new Map();
function stopMovementRowDrag() {
  if(movementRowScrollFrame!==null)globalThis.cancelAnimationFrame?.(movementRowScrollFrame);
  movementRowScrollFrame=null;movementRowDrag=null;
  document.querySelectorAll?.('#mvList .mv-drop-before,#mvList .mv-drop-after,#mvList .mv-row-dragging').forEach(row=>row.classList?.remove('mv-drop-before','mv-drop-after','mv-row-dragging'));
}
function scrollMovementRowDrag(event) {
  if(!movementRowDrag)return;
  movementRowDrag.scroll=event.clientY<80?-10:event.clientY>window.innerHeight-80?10:0;
}
function startMovementRowDrag(row,event) {
  if(!key||movementBusy){event.preventDefault();return;}
  cancelMovementDigitalEditor();finishMovementDrag();clearMovementSelection();stopMovementRowDrag();
  movementRowDrag={key:row.key,scroll:0};
  if(event.dataTransfer){event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain',row.key);}
  const tick=()=>{if(!movementRowDrag)return;if(movementRowDrag.scroll)window.scrollBy(0,movementRowDrag.scroll);movementRowScrollFrame=globalThis.requestAnimationFrame?.(tick)??null;};
  movementRowScrollFrame=globalThis.requestAnimationFrame?.(tick)??null;
}
async function moveMovementRow(source,target,after=false) {
  if(!key||movementBusy||source===target)return;
  const visible=movementRenderedRows.map(row=>row.key);
  if(!visible.includes(source)||!visible.includes(target))return;
  const reordered=visible.filter(key=>key!==source),targetIndex=reordered.indexOf(target);
  reordered.splice(targetIndex+(after?1:0),0,source);
  if(reordered.every((key,index)=>key===visible[index]))return;
  const visibleSet=new Set(visible),base=[...(movements.rowOrder||[])];
  for(const key of visible)if(!base.includes(key))base.push(key);
  let index=0;const rowOrder=base.map(key=>visibleSet.has(key)?reordered[index++]:key);
  try{await persistMovements({...movements,rowOrder});$('mvMessage').textContent='';renderMovements();}
  catch{$('mvMessage').textContent='No se pudo guardar el orden de las filas. Inténtalo de nuevo.';}
}
const movementDigitalExpandedDays=new Set(),movementDigitalToggles=new Map();
const movementValueRowPositions=new Map();
const movementValueColumnPositions={entry:0,exit:1,balance:2};
function updateMovementSelection() {
  for(const [id,item] of movementValueCells){const selected=movementValueSelection.has(id);item.button.setAttribute('aria-pressed',String(selected));item.button.className='mv-value-select'+(selected?' is-selected':'');}
  $('mvSelectionBar').hidden=movementValueSelection.size===0;
  if(!movementValueSelection.size){$('mvSelectionSummary').textContent='';return;}
  const sum=[...movementValueSelection.values()].reduce((n,value)=>n+BigInt(value),0n);
  const formatted=Number.isSafeInteger(Number(sum))?money(Number(sum)):sum.toLocaleString('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0});
  $('mvSelectionSummary').textContent='Seleccionados: '+formatInteger(movementValueSelection.size)+' \u00b7 Suma: '+formatted;
}
function clearMovementSelection() {movementDrag=null;movementValueSelection.clear();movementSelectionAnchor='';updateMovementSelection();}
function selectMovementValue(id,event={}) {
  const item=movementValueCells.get(id);if(!item)return;
  const anchor=movementValueCells.get(movementSelectionAnchor);
  if(event.shiftKey&&anchor&&anchor.column===item.column){
    const keys=[...movementValueCells].filter(([,v])=>v.column===item.column).map(([key])=>key);
    const a=keys.indexOf(movementSelectionAnchor),b=keys.indexOf(id);
    for(const key of keys.slice(Math.min(a,b),Math.max(a,b)+1))movementValueSelection.set(key,movementValueCells.get(key).value);
  }else if(movementValueSelection.has(id))movementValueSelection.delete(id);
  else movementValueSelection.set(id,item.value);
  movementSelectionAnchor=id;updateMovementSelection();
}
function beginMovementDrag(id,event) {
  if(event.pointerType!=='mouse'||event.button!==0)return;
  const item=movementValueCells.get(id);if(!item)return;
  event.preventDefault();item.button.focus();
  if(event.shiftKey){selectMovementValue(id,event);return;}
  movementDrag={startRow:item.rowIndex,startColumn:movementValueColumnPositions[item.column],base:event.ctrlKey||event.metaKey?new Map(movementValueSelection):new Map(),before:new Map(movementValueSelection),anchor:movementSelectionAnchor};
  extendMovementDrag(item.rowIndex,item.column,event);
  movementSelectionAnchor=id;
}
function extendMovementDrag(rowIndex,column,event) {
  if(!movementDrag||event.pointerType!=='mouse')return;
  if(!(event.buttons&1)){movementDrag=null;return;}
  const colIndex=movementValueColumnPositions[column],drag=movementDrag;
  movementValueSelection.clear();for(const [key,value] of drag.base)movementValueSelection.set(key,value);
  for(const [key,item] of movementValueCells){const col=movementValueColumnPositions[item.column];if(item.rowIndex>=Math.min(drag.startRow,rowIndex)&&item.rowIndex<=Math.max(drag.startRow,rowIndex)&&col>=Math.min(drag.startColumn,colIndex)&&col<=Math.max(drag.startColumn,colIndex))movementValueSelection.set(key,item.value);}
  updateMovementSelection();
}
function finishMovementDrag(cancel=false) {
  if(cancel&&movementDrag){movementValueSelection.clear();for(const [id,value] of movementDrag.before)movementValueSelection.set(id,value);movementSelectionAnchor=movementDrag.anchor;updateMovementSelection();}
  movementDrag=null;
}
function movementValueCell(tr,row,column,value,cls,label) {
  const td=mvNode('td',undefined,'mv-money mv-value-'+column+' '+(cls||''));td.setAttribute('role','cell');td.setAttribute('data-label',column==='entry'?'Entrada':column==='exit'?'Salida':'Saldo');tr.append(td);
  td.onpointerenter=e=>extendMovementDrag(movementValueRowPositions.get(row.key),column,e);
  if(value===null){td.textContent='\u2014';return;}
  const id=row.key+':'+column,button=mvNode('button',money(value),'mv-value-select');button.type='button';
  button.setAttribute('aria-label','Seleccionar '+label+': '+money(value)+' \u00b7 '+row.concept);
  button.setAttribute('title','Arrastra con el bot\u00f3n izquierdo para sumar un rango. Ctrl: agregar otro rango.');
  button.onpointerdown=e=>beginMovementDrag(id,e);
  const editable=column!=='balance'&&(row.groupRows&&column==='entry'||!row.synthetic&& (['expense','adjustDown'].includes(row.type)?column==='exit':column==='entry')||row.synthetic&&['dailyBase','digitalDaily','closingDigital'].includes(row.type)&&column==='entry');
  if(editable){button.ondblclick=e=>{e.preventDefault();e.stopPropagation();openMovementValueEditor(id);};button.setAttribute('title',(row.type==='sale'?'Doble clic: editar venta total (incluye digital).':'Doble clic: editar valor.')+' Arrastra: seleccionar para sumar.');}
  button.ondragstart=e=>e.preventDefault();
  button.onclick=e=>{if(e.detail===0||e.pointerType==='touch'||e.pointerType==='pen')selectMovementValue(id,e);};
  td.append(button);movementValueCells.set(id,{id,row,button,value,column,rowIndex:movementValueRowPositions.get(row.key),host:td,day:row.date,digital:!!row.groupRows&&column==='entry'});
}
function mvNode(tag,text,cls) {const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function setMovementSaveLabel(label) { $('mvSave').setAttribute('aria-label',label);$('mvSave').setAttribute('title',label); }
function setMovementDescription(show) { movementDescriptionVisible=show; $('mvDescriptionDetails').hidden=!show;$('mvDescriptionToggle').setAttribute('aria-expanded',String(show)); }
function updateMovementDate() {
  const editing=movementDateEditing||!!$('mvId').value;
  $('mvDateDisplay').hidden=editing;
  $('mvDate').hidden=!editing;$('mvDate').readOnly=!editing;$('mvDate').required=editing;
  $('mvDateText').hidden=editing;$('mvDateText').textContent=formatCivilDate($('mvDate').value);
  $('mvDateText').dateTime=$('mvDate').value;
}
function resetMovementForm() {
  movementDateEditing=false;movementAdditionalSale=false;
  $('mvForm').reset();$('mvType').value=movementDefaultType;setMovementDescription(movementDescriptionVisible);$('mvId').value='';$('mvDate').value=DigitalPayments.civilDate();
  $('mvFormTitle').textContent='Registrar movimiento';setMovementSaveLabel('Agregar movimiento');$('mvCancel').hidden=true;updateMovementType();updateMovementDate();
}
function updateMovementType() {const type=$('mvType').value;$('mvAccountLabel').hidden=['sale','digitalDetail'].includes(type);}
async function persistMovements(next) {
  if(!key || movementBusy) throw Error('Espera a que termine el guardado.');
  movementBusy=true;const previous=movements;movements=Movements.normalize(next);
  for(const id of ['mvSave','mvCloseSave','mvCloseCancel','mvCloseBack','mvDigitalTotal','mvCounted','mvOpenClosing']) $(id).disabled=true;
  try {await save();}catch(e){movements=previous;throw e;}finally{movementBusy=false;for(const id of ['mvSave','mvCloseSave','mvCloseCancel','mvCloseBack','mvDigitalTotal','mvCounted','mvOpenClosing']) $(id).disabled=false;}
}
async function saveMovementDigital(day,amount,account,updated,rows,excluded=[]) {
  if(!Movements.date(day)||!Number.isSafeInteger(amount)||amount<0)throw Error('Resumen digital inválido.');
  const previous=movements.digital.find(r=>r.date===day);
  if(previous && previous.account!==account && rows!==undefined)throw Error('El d\u00eda ya tiene digitales de otra cuenta. Revisa la configuraci\u00f3n.');
  if(previous && previous.account!==account && !confirm('El resumen anterior pertenece a otra cuenta. ¿Reemplazarlo por la cuenta actual?')) return;
  if(rows!==undefined&&movements.closings.some(r=>r.date===day)) {rows=Movements.mergeDigitalRows(previous?.rows||[],rows,excluded);amount=rows.reduce((n,row)=>n+row.amount,0);}
  if(!Number.isSafeInteger(amount))throw Error('El acumulado digital supera el l\u00edmite permitido.');
  await persistMovements({...movements,digital:[...movements.digital.filter(r=>r.date!==day),{date:day,amount,account,updated,user:typeof seller==='string'?seller:'',...(rows!==undefined?{rows}:{} )}]});
}
let movementDigitalEditor=null;
function cancelMovementDigitalEditor(restore=true) {
  const editor=movementDigitalEditor;if(!editor||(editor.saving&&restore))return;
  movementDigitalEditor=null;
  if(restore)editor.cell.host.replaceChildren(editor.cell.button);
}
function openMovementDigitalEditor(day=$('mvDay').value) {
  if(!key||movementBusy||!Movements.date(day))return;
  const cell=[...movementValueCells.values()].find(item=>item.day===day&&item.digital);if(!cell)return;
  openMovementValueEditor(cell.id);
}
function openMovementValueEditor(id) {
  if(!key||movementBusy)return;
  const cell=movementValueCells.get(id);if(!cell)return;
  const day=cell.day;
  cancelMovementDigitalEditor();clearMovementSelection();
  const input=mvNode('input',undefined,'mv-inline-digital'),error=mvNode('span',undefined,'mv-inline-digital-error');
  input.type='text';input.inputMode='numeric';input.value=formatInteger(cell.digital?Movements.closingDigital(movements,day).total:cell.row.amount??cell.value);
  input.setAttribute('aria-label',(cell.row.type==='sale'?'Venta total, incluye digital':cell.row.concept)+', en pesos. Enter guarda, Escape cancela.');
  error.setAttribute('role','alert');
  const editor={day,cell,input,error,saving:false};movementDigitalEditor=editor;
  cell.host.replaceChildren();cell.host.append(input,error);
  input.onkeydown=async event=>{
    if(event.key==='Enter'){event.preventDefault();event.stopPropagation();await saveMovementDigitalEditor();}
    else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();cancelMovementDigitalEditor();cell.button.focus();}
  };
  input.onblur=()=>{if(movementDigitalEditor===editor&&!editor.saving)cancelMovementDigitalEditor();};
  input.focus();input.select?.();
}
async function saveMovementDigitalEditor() {
  const editor=movementDigitalEditor;if(!editor||editor.saving||!key||movementBusy)return;
  try {const row=editor.cell.row,amount=Movements.parse(editor.input.value,editor.cell.digital||row.type==='closingDigital');
    let next;
    if(editor.cell.digital||row.type==='closingDigital'){
      const total=row.type==='closingDigital'?Movements.closingDigital(movements,editor.day).recorded+amount:amount;
      Movements.previewClosing(movements,editor.day,total);
      next={...movements,digitalTotals:[...(movements.digitalTotals||[]).filter(r=>r.date!==editor.day),{date:editor.day,amount:total}]};
    }else if(!row.synthetic){
      if(!movements.entries.some(item=>item.id===row.id))throw Error('El movimiento ya no existe.');
      next={...movements,entries:movements.entries.map(item=>item.id===row.id?{...item,amount}:item)};
    }else if(row.type==='dailyBase'){
      next={...movements,entries:[...movements.entries,{id:crypto.randomUUID(),date:editor.day,type:'initial',account:'cash',amount,description:'Base de caja',user:typeof seller==='string'?seller:''}]};
    }else if(row.type==='digitalDaily'){
      next={...movements,digital:movements.digital.map(snapshot=>{
        if(snapshot.date!==editor.day)return snapshot;
        if(!snapshot.rows)return {...snapshot,amount};
        const rows=snapshot.rows.map(item=>row.key==='digital:'+editor.day+':'+item.id?{...item,amount}:item);
        return {...snapshot,rows,amount:rows.reduce((sum,item)=>sum+item.amount,0)};
      })};
    }else throw Error('Este valor se calcula automáticamente.');
    editor.saving=true;editor.input.disabled=true;editor.error.textContent='';editor.input.setAttribute('aria-invalid','false');
    await persistMovements(next);
    if(movementDigitalEditor===editor){movementDigitalEditor=null;renderMovements();movementValueCells.get(editor.cell.id)?.button.focus();}
  }catch(error){if(movementDigitalEditor===editor){editor.error.textContent=error.message||'No se pudo guardar.';editor.input.setAttribute('aria-invalid','true');}}
  finally{editor.saving=false;editor.input.disabled=false;}
}
let movementClosingDay='';
function movementDifference() {
  if(!movementClosingDay)return;
  try {
    const preview=Movements.previewClosing(movements,movementClosingDay,Movements.parse($('mvDigitalTotal').value,true));
    const rows=[['Base de caja',Movements.dailyBase(movements,movementClosingDay)||movements.entries.filter(r=>r.date===movementClosingDay&&r.type==='initial'&&r.account==='cash').reduce((n,r)=>n+r.amount,0)],['Ventas del d\u00eda',preview.day.sales],['Digital registrado',preview.recorded],['Digital pendiente de desglose',preview.pending],['Gastos del d\u00eda',preview.day.expenses],['Efectivo esperado al cierre',preview.balance.cash]];
    $('mvCloseSummary').replaceChildren();
    for(const [label,value] of rows){const row=mvNode('div');row.append(mvNode('span',label),mvNode('strong',money(value)));$('mvCloseSummary').append(row);}
    $('mvCloseError').textContent='';$('mvCloseSave').disabled=movementBusy;
    if($('mvCounted').value.trim()) {const diff=Movements.parse($('mvCounted').value,true)-preview.balance.cash;$('mvDifference').textContent=diff===0?'Coincide':(diff>0?'Sobrante: se suman ':'Faltante: se restan ')+money(Math.abs(diff))+' al cerrar. Neto: '+money(preview.balance.total+diff);}
    else $('mvDifference').textContent='';
    return preview;
  }catch(error){$('mvCloseError').textContent=error.message;$('mvCloseSave').disabled=true;$('mvCloseSummary').replaceChildren();$('mvDifference').textContent='';return null;}
}
function openMovementClosing(day=$('mvDay').value||DigitalPayments.civilDate()) {
  if(!key||movementBusy||!Movements.date(day))return;
  movementClosingDay=day;
  const closing=movements.closings.find(r=>r.date===day);
  $('mvCloseDate').textContent=formatCivilDate(day);
  $('mvDigitalTotal').value=formatInteger(Movements.closingDigital(movements,day).total);
  $('mvCounted').value=closing?formatInteger(closing.counted):'';
  movementDifference();$('mvClosing').showModal();
}
function renderMovements() {
  if(!$('mvDate').value) resetMovementForm();
  const day=$('mvDay').value;if(day&&!Movements.date(day))return;
  updateMovementDate();
  renderMovementTable(day);

}
// Bind after app.js has initialized its shared state.
function renderMovementSettings() {
  const config=Movements.baseConfig(movements,DigitalPayments.civilDate());
  $('mvBaseEnabled').checked=config.enabled;$('mvBaseAmount').value=formatInteger(config.amount);
  $('mvBaseAmountField').hidden=!config.enabled;$('mvBaseAmount').required=config.enabled;
  $('mvBaseMessage').textContent='';
}
function initializeMovements() {
  $('mvDay').value=DigitalPayments.civilDate();
  document.addEventListener('dragover',scrollMovementRowDrag);
  document.addEventListener('dragend',stopMovementRowDrag);
  document.addEventListener('drop',stopMovementRowDrag);
  document.addEventListener('keydown',event=>{if(event.key==='Escape')stopMovementRowDrag();});
  globalThis.addEventListener?.('blur',stopMovementRowDrag);
  $('mvEditDate').onclick=()=>{if(!key||movementBusy)return;movementDateEditing=true;updateMovementDate();$('mvDate').focus();};
  document.addEventListener('pointerdown',event=>{
    if(!movementValueSelection.size || event.button!==0)return;
    if(!event.target?.closest?.('#movementsView .mv-value-select, #mvCompact [data-sum], #mvClearValueSelection'))clearMovementSelection();
  });
  document.addEventListener('pointerup',()=>finishMovementDrag());
  document.addEventListener('pointercancel',()=>finishMovementDrag(true));
  globalThis.addEventListener?.('blur',()=>finishMovementDrag());
  $('mvClearValueSelection').onclick=clearMovementSelection;
  $('mvBaseEnabled').onchange=()=>{$('mvBaseAmountField').hidden=!$('mvBaseEnabled').checked;$('mvBaseAmount').required=$('mvBaseEnabled').checked;};
  $('mvBaseForm').onsubmit=async e=>{
    e.preventDefault();if(!key||movementBusy)return;
    $('mvBaseSave').disabled=true;
    try {const date=DigitalPayments.civilDate(),enabled=$('mvBaseEnabled').checked;
      const amount=enabled?Movements.parse($('mvBaseAmount').value):Movements.baseConfig(movements,date).amount;
      await persistMovements({...movements,baseRules:[...(movements.baseRules||[]).filter(r=>r.date!==date),{date,enabled,amount}]});
      $('mvBaseMessage').textContent='Configuraci\u00f3n guardada.';
    }catch(error){$('mvBaseMessage').textContent=error.message||'No se pudo guardar.';}
    finally{$('mvBaseSave').disabled=false;}
  };

  $('mvOpenClosing').onclick=()=>openMovementClosing();
  $('mvDigitalTotal').oninput=movementDifference;
  $('mvClosing').addEventListener('close',()=>{movementClosingDay='';$('mvCloseForm').reset();$('mvCloseSummary').replaceChildren();$('mvCloseError').textContent='';$('mvDifference').textContent='';$('mvOpenClosing').focus();});
  $('mvClosing').addEventListener('cancel',e=>{if(movementBusy)e.preventDefault();});
  $('mvDescriptionToggle').onclick=()=>{
    const show=$('mvDescriptionDetails').hidden;
    setMovementDescription(show);
    if(globalThis.cashMobile?.quickActive())visibilityPreferences.set('movementDescription',show);
    if(show)$('mvDescription').focus();
  };
  $('mvType').onchange=()=>{movementAdditionalSale=false;updateMovementType();};$('mvCancel').onclick=resetMovementForm;
  $('mvDay').onchange=()=>{if($('mvDay').value&&!Movements.date($('mvDay').value))return;renderMovements();if(!$('mvId').value){$('mvDate').value=$('mvDay').value||DigitalPayments.civilDate();updateMovementDate();globalThis.cashMobile?.syncQuick();}};
  $('mvSearch').oninput=()=>renderMovementTable($('mvDay').value);
  for(const id of ['mvFilterType','mvFilterAccount']) $(id).onchange=()=>renderMovementTable($('mvDay').value);
  $('mvClearOmitted').onclick=()=>{movementOmitted.clear();renderMovementTable($('mvDay').value);};$('mvCounted').oninput=movementDifference;
  $('mvForm').onsubmit=async e=>{e.preventDefault();if(!key||movementBusy)return;
    try {const allClosings=!$('mvDay').value,type=$('mvType').value,date=$('mvDate').value,account=type==='digitalDetail'?'digital':type==='sale'?'cash':$('mvAccount').value;
      if(!Movements.date(date)||!Object.hasOwn(Movements.types,type)||!['cash','digital'].includes(account))throw Error('Revisa fecha, tipo y medio.');
      const id=$('mvId').value||crypto.randomUUID(), row={id,date,type,account,amount:Movements.parse($('mvAmount').value),description:$('mvDescription').value.trim(),user:movements.entries.find(r=>r.id===id)?.user||(typeof seller==='string'?seller:'')};
      const quick=globalThis.cashMobile?.quickActive();
      if(type==='sale'&&movementAdditionalSale)row.additionalSale=true;
      const entries=Movements.withMovement(movements.entries,row);
      await persistMovements({...movements,entries});
      movementDefaultType='expense';
      $('mvDay').value=allClosings?'':date;
      resetMovementForm();
      $('mvDate').value=date;
      if(quick){
        $('mvType').value=type;
        movementAdditionalSale=!!row.additionalSale;
        updateMovementType();
        setMovementDescription(visibilityPreferences.get('movementDescription'));
      }else globalThis.cashMobile?.closeForm();
      renderMovements();
      $('mvMessage').textContent='';
      if(quick)$('mvAmount').focus();
    }catch(err){$('mvMessage').textContent=err.message||'No se pudo guardar.';}
  };
  $('mvCloseForm').onsubmit=async e=>{
    e.preventDefault();if(!key||movementBusy||!movementClosingDay)return;
    const preview=movementDifference();if(!preview)return;
    try {const date=movementClosingDay,digitalTotal=Movements.parse($('mvDigitalTotal').value,true);
      if(!$('mvCounted').value.trim()&&preview.balance.cash<0)throw Error('El efectivo esperado es negativo. Revisa los registros o ingresa el efectivo contado.');
      const counted=$('mvCounted').value.trim()?Movements.parse($('mvCounted').value,true):preview.balance.cash;
      const cashAdjustment=counted-preview.balance.cash;
      if(!Number.isSafeInteger(cashAdjustment))throw Error('El ajuste excede el importe permitido.');
      await persistMovements({...movements,digitalTotals:(movements.digitalTotals||[]).filter(r=>r.date!==date),closings:[...movements.closings.filter(r=>r.date!==date),{date,counted,cashAdjustment,digitalTotal,baseAmount:Movements.dailyBase(movements,date),user:typeof seller==='string'?seller:''}]});
      $('mvClosing').close();renderMovements();$('mvMessage').textContent='';
    }catch(error){$('mvCloseError').textContent=error.message||'No se pudo terminar el cierre.';}
  };
}
function editMovement(r) {
  if(movementBusy||!key)return;
  for(const [id,value] of Object.entries({Id:r.id,Date:r.date,Type:r.type,Account:r.account,Amount:formatInteger(r.amount),Description:r.description})) $('mv'+id).value=value;
  movementAdditionalSale=r.additionalSale===true;
  globalThis.cashMobile?.openForm();
  setMovementDescription(movementDescriptionVisible||!!r.description||!!$('mvDescription').required);$('mvFormTitle').textContent='Editar movimiento';setMovementSaveLabel('Guardar cambios');$('mvCancel').hidden=false;updateMovementType();updateMovementDate();$('mvAmount').focus();
}
async function deleteMovement(r) {
  if(!key||movementBusy||!confirm('¿Eliminar '+Movements.types[r.type]+' por '+money(r.amount)+'? Cambiará el saldo.'))return;
  try {await persistMovements({...movements,entries:movements.entries.filter(x=>x.id!==r.id)});if($('mvId').value===r.id)resetMovementForm();movementOmitted.delete(r.key);renderMovements();$('mvMessage').textContent='Movimiento eliminado.';}
  catch {$('mvMessage').textContent='No se pudo eliminar.';}
}
function movementActionIcon(label,kind,handler) {
  const paths={
    exclude:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M6 6l12 12',
    include:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12h8M12 8v8',
    eye:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',edit:'M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M16 3l5 5M10 14l3-1 9-9-3-3-9 9-1 4',delete:'M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6',closing:'M8 7h8M8 11h3M8 16l3 3 5-5M4 3h16v18H4z',mail:'M3 5h18v14H3zM3 5l9 7 9-7',automatic:'M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2M9 9h6v6H9z'};
  const button=mvNode(handler?'button':'span',undefined,'secondary mv-action-icon'+(kind==='delete'?' mv-delete':''));
  if(handler){button.type='button';button.onclick=handler;button.disabled=movementBusy;}
  else button.setAttribute('role','img');
  button.setAttribute('aria-label',label);button.setAttribute('title',label);
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
  for(const [name,value] of Object.entries({width:'18',height:'18',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(name,value);
  path.setAttribute('d',paths[kind]);svg.append(path);button.append(svg);return button;
}
function groupMovementDigitals(rows) {
  const dates=[...new Set(rows.map(row=>row.date))].sort();
  if(dates.length>1)return dates.flatMap(date=>groupMovementDigitals(rows.filter(row=>row.date===date)));
  const digital=rows.filter(r=>['digitalDaily','digitalDetail','closingDigital'].includes(r.type));
  if(!digital.length)return rows;
  const active=digital.filter(r=>!movementOmitted.has(r.key));
  const group={key:digital.length===1?digital[0].key:'digital-group:'+digital[0].date,date:digital[0].date,type:'digitalGroup',account:'digital',category:'Ventas digitales',concept:'Ventas digitales ('+digital.length+')',entry:active.reduce((n,r)=>n+r.entry,0),exit:active.reduce((n,r)=>n+r.exit,0),user:'',note:'',synthetic:true,groupRows:digital,groupOmitted:active.length===0};
  return [...rows.filter(r=>!digital.includes(r)),group];
}
function toggleMovementDigitals(day) {
  if(movementDigitalExpandedDays.has(day))movementDigitalExpandedDays.delete(day);else movementDigitalExpandedDays.add(day);
  renderMovementTable($('mvDay').value);movementDigitalToggles.get(day)?.focus();
}
function movementDigitalDetails(group,day) {
  const tr=mvNode('tr',undefined,'mv-digital-detail-row'),td=mvNode('td');td.colSpan=9;tr.append(td);
  const table=mvNode('table',undefined,'mv-digital-details-table');table.setAttribute('role','table');table.id=day?'mvDigitalDetails':'mvDigitalDetails-'+group.date;table.setAttribute('aria-label','Registros de ventas digitales del '+formatCivilDate(group.date));
  const head=mvNode('thead'),header=mvNode('tr');
  for(const title of ['Concepto','Tipo','Valor','Omit.','Acciones']){const th=mvNode('th',title);th.setAttribute('scope','col');header.append(th);}head.append(header);table.append(head);
  const body=mvNode('tbody');table.append(body);
  for(const r of group.groupRows){const row=mvNode('tr',undefined,movementOmitted.has(r.key)?'mv-omitted':'');
    const concept=mvNode('td',r.concept);if(r.note)concept.append(mvNode('span',r.note,'dp-meta'));row.append(concept);
    row.append(mvNode('td',r.type==='closingDigital'?'Pendiente de desglose':r.type==='digitalDetail'?'Digital desglosado':'Pago digital'));
    movementValueRowPositions.set(r.key,movementValueRowPositions.get(group.key));movementValueCell(row,r,'entry',r.entry-r.exit,'','valor digital');
    const omit=mvNode('td'),label=mvNode('label',undefined,'mv-omit-label'),check=mvNode('input');check.type='checkbox';check.checked=movementOmitted.has(r.key);check.setAttribute('aria-label','Omitir '+r.concept);check.onchange=()=>{if(check.checked)movementOmitted.add(r.key);else movementOmitted.delete(r.key);renderMovementTable(day);};label.append(check);omit.append(label);row.append(omit);
    const actions=mvNode('td'),buttons=mvNode('div',undefined,'mv-action-group');actions.append(buttons);row.append(actions);
    if(!r.synthetic)buttons.append(movementActionIcon('Editar '+r.concept,'edit',()=>editMovement(r)),movementActionIcon('Eliminar '+r.concept,'delete',()=>deleteMovement(r)));
    else if(r.type==='closingDigital')buttons.append(movementActionIcon('Ver cierre','closing',()=>openMovementClosing(r.date)));
    else buttons.append(movementActionIcon('Ver pagos digitales','mail',()=>{showView('digitalPaymentsView');$('dpDate').value=r.date;$('dpDate').dispatchEvent(new Event('change'));}));
    body.append(row);
  }
  td.append(table);return tr;
}
function renderMovementTable(day) {
  stopMovementRowDrag();
  movementRowHandles.clear();
  cancelMovementDigitalEditor(false);
  finishMovementDrag();movementValueRowPositions.clear();
  const selectionContext=JSON.stringify([day,$('mvSearch').value,$('mvFilterType').value,$('mvFilterAccount').value]);
  if(selectionContext!==movementSelectionContext){movementValueSelection.clear();movementSelectionAnchor='';movementSelectionContext=selectionContext;movementDigitalExpandedDays.clear();}
  movementValueCells.clear();
  const q=$('mvSearch').value.trim().toLocaleLowerCase('es');
  const dates=day?[day]:[...new Set(movements.closings.map(closing=>closing.date))].sort();
  $('mvRecordsTitle').textContent=day?'Registros del día':'Todos los cierres';
  const filteredRows=dates.flatMap(date=>Movements.ledger(movements,date)).filter(r=>(!q||(r.concept+' '+r.note).toLocaleLowerCase('es').includes(q))&&
    (!$('mvFilterType').value||r.type===$('mvFilterType').value)&&(!$('mvFilterAccount').value||r.account===$('mvFilterAccount').value));
  const rows=groupMovementDigitals(filteredRows);movementDigitalToggles.clear();
  let balance=0,entry=0,exit=0;
  const ordered=[...rows].reverse();
  const ranks=new Map((movements.rowOrder||[]).map((key,index)=>[key,index]));
  ordered.sort((a,b)=>(ranks.get(a.key)??-1)-(ranks.get(b.key)??-1));
  const calculated=[...ordered].reverse().map(r=>{if(!(r.groupRows?r.groupOmitted:movementOmitted.has(r.key))){entry+=r.entry;exit+=r.exit;balance+=r.entry-r.exit;}return {...r,balance};}).reverse();
  movementRenderedRows=calculated;
  calculated.forEach((row,index)=>movementValueRowPositions.set(row.key,index));
  const list=$('mvList');list.replaceChildren();
  function cell(tr,text,cls){const td=mvNode('td',text,cls);td.setAttribute('role','cell');tr.append(td);return td;}
  if(!calculated.length){const tr=mvNode('tr');const td=cell(tr,!day&&!movements.closings.length?'Aún no hay cierres guardados. Elige una fecha para ver sus movimientos.':'No hay registros para esta fecha y estos filtros.','dp-empty');td.colSpan=9;list.append(tr);}
  const typeLabels={...Movements.types,cashAdjustment:'Ajuste de cierre',dailyBase:'Base diaria',digitalGroup:'Ingreso digital',digitalDaily:'Ingreso digital',closingDigital:'Digital de cierre',reconcile:'Ajuste de conciliación'};
  for(const r of calculated){const digitalExpanded=movementDigitalExpandedDays.has(r.date);const tr=mvNode('tr',undefined,(r.groupRows?r.groupOmitted:movementOmitted.has(r.key))?'mv-omitted':'');
    tr.setAttribute('role','row');cell(tr,formatCivilDate(r.date),'mv-record-date');const concept=cell(tr,r.groupRows?undefined:r.concept,'mv-concept');
    if(r.groupRows){const toggle=mvNode('button',(digitalExpanded?'\u2212 ':'+ ')+r.concept,'mv-digital-toggle');toggle.type='button';toggle.setAttribute('aria-expanded',String(digitalExpanded));if(digitalExpanded)toggle.setAttribute('aria-controls',day?'mvDigitalDetails':'mvDigitalDetails-'+r.date);toggle.onclick=()=>toggleMovementDigitals(r.date);movementDigitalToggles.set(r.date,toggle);concept.append(toggle);tr.className+=' mv-digital-group';tr.onclick=e=>{if(!e.target?.closest?.('button,input,a,label'))toggleMovementDigitals(r.date);};}
    if(r.note)concept.append(mvNode('span',r.type==='sale'?'Total: '+money(r.amount)+' · Digital: '+money(r.amount-r.entry):r.note,'dp-meta'));
    cell(tr,typeLabels[r.type],'mv-record-type');cell(tr,r.account==='cash'?'Caja / efectivo':'Digital','mv-record-account');
    movementValueCell(tr,r,'entry',r.entry||r.type==='sale'||r.type==='digitalDaily'||r.groupRows?r.entry:null,'mv-in','entrada');
    movementValueCell(tr,r,'exit',r.exit||null,'mv-out','salida');
    movementValueCell(tr,r,'balance',r.balance,'','saldo acumulado');
    const omitCell=cell(tr,undefined,'mv-record-omit');const label=mvNode('label',undefined,'mv-omit-label');const checkbox=mvNode('input');checkbox.type='checkbox';checkbox.checked=r.groupRows?r.groupOmitted:movementOmitted.has(r.key);if(r.groupRows)checkbox.indeterminate=!r.groupOmitted&&r.groupRows.some(x=>movementOmitted.has(x.key));checkbox.setAttribute('aria-label','Omitir temporalmente '+r.concept+' del '+formatCivilDate(r.date));checkbox.onchange=()=>{for(const member of r.groupRows||[r]){if(checkbox.checked)movementOmitted.add(member.key);else movementOmitted.delete(member.key);}renderMovementTable(day);};label.append(checkbox);omitCell.append(label);
    const actions=cell(tr,undefined,'mv-actions');
    const actionGroup=mvNode('div',undefined,'mv-action-group');actions.append(actionGroup);
    const handle=mvNode('button','⠿','secondary mv-row-handle');handle.type='button';handle.draggable=true;handle.disabled=movementBusy;
    const dragLabel='Mover '+r.concept+'. Arrastra para subir o bajar; Alt y flechas para mover con teclado.';
    handle.setAttribute('aria-label',dragLabel);handle.title=dragLabel;
    handle.ondragstart=event=>{startMovementRowDrag(r,event);if(movementRowDrag)tr.classList?.add('mv-row-dragging');};handle.ondragend=stopMovementRowDrag;
    handle.onkeydown=async event=>{if(!event.altKey||!['ArrowUp','ArrowDown'].includes(event.key))return;event.preventDefault();const index=movementRenderedRows.findIndex(row=>row.key===r.key),target=movementRenderedRows[index+(event.key==='ArrowUp'?-1:1)];if(target){await moveMovementRow(r.key,target.key,event.key==='ArrowDown');movementRowHandles.get(r.key)?.focus();}};
    movementRowHandles.set(r.key,handle);actionGroup.append(handle);
    tr.ondragover=event=>{if(!movementRowDrag||movementRowDrag.key===r.key)return;event.preventDefault();event.dataTransfer&&(event.dataTransfer.dropEffect='move');scrollMovementRowDrag(event);const after=event.clientY>tr.getBoundingClientRect().top+tr.getBoundingClientRect().height/2;tr.classList?.toggle('mv-drop-before',!after);tr.classList?.toggle('mv-drop-after',after);};
    tr.ondragleave=()=>tr.classList?.remove('mv-drop-before','mv-drop-after');
    tr.ondrop=async event=>{if(!movementRowDrag)return;event.preventDefault();const source=movementRowDrag.key,after=event.clientY>tr.getBoundingClientRect().top+tr.getBoundingClientRect().height/2;stopMovementRowDrag();await moveMovementRow(source,r.key,after);};
    if(r.groupRows)actionGroup.append(movementActionIcon('Editar total digital','edit',()=>openMovementDigitalEditor(r.date)),movementActionIcon(digitalExpanded?'Ocultar registros digitales':'Mostrar registros digitales','mail',()=>toggleMovementDigitals(r.date)));
    else if(!r.synthetic) actionGroup.append(movementActionIcon('Editar '+r.concept,'edit',()=>editMovement(r)),movementActionIcon('Eliminar '+r.concept,'delete',()=>deleteMovement(r)));
    else if(r.type==='dailyBase') actionGroup.append(movementActionIcon('Base autom\u00e1tica','automatic'));
    else if(r.type==='closingDigital'||r.type==='cashAdjustment') actionGroup.append(movementActionIcon('Ver cierre','closing',()=>openMovementClosing(r.date)));
    else actionGroup.append(movementActionIcon('Ver pagos digitales','mail',()=>{showView('digitalPaymentsView');$('dpDate').value=r.date;$('dpDate').dispatchEvent(new Event('change'));}));
    list.append(tr);
    if(r.groupRows&&digitalExpanded)list.append(movementDigitalDetails(r,day));
  }
  $('mvTableTotals').textContent='Entradas: '+money(entry)+' · Salidas: '+money(exit)+' · Neto: '+money(balance)+(movementOmitted.size?' · Simulación con omisiones temporales.':'');
  globalThis.cashMobile?.render(calculated,typeLabels,day);
  $('mvClearOmitted').hidden=!movementOmitted.size;
  for(const id of movementValueSelection.keys()){if(!movementValueCells.has(id))movementValueSelection.delete(id);else movementValueSelection.set(id,movementValueCells.get(id).value);}
  updateMovementSelection();
}
