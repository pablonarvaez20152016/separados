import {Fragment, useLayoutEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';

type Row = {
  key:string; date:string; concept:string; type:string; account:string; entry:number; exit:number;
  balance:number; note:string; user:string; synthetic?:boolean; groupRows?:Row[]; groupOmitted?:boolean;
};
type Props = {rows:Row[]; labels:Record<string,string>; day:string};
declare function formatInteger(value:number):string;
declare function formatCivilDate(value:string):string;
declare function renderMovements():void;
declare function editMovement(row:Row):void;
declare function deleteMovement(row:Row):void;
declare function openMovementClosing(day:string):void;
declare function moveMovementRow(key:string,target:string,after:boolean):Promise<void>;
declare function selectMovementValue(key:string):void;
declare function clearMovementSelection():void;
declare function resetMovementForm():void;
declare function showView(id:string):void;
declare const movementOmitted:Set<string>, movementValueSelection:Map<string,number>;
declare const movementValueCells:Map<string,{value:number}>;
declare const movementDigitalExpandedDays:Set<string>;
declare function toggleMovementDigitals(day:string):void;

const byId=(id:string)=>document.getElementById(id)!;
const media=matchMedia('(max-width:767px)');
const add=byId('mvAdd'), view=byId('movementsView'), host=byId('mvCompact');
const root=createRoot(host);
const filters=['mvDay','mvSearch','mvFilterType','mvFilterAccount'].map(id=>{
  const input=byId(id);
  return {input,parent:input.parentElement!,placeholder:input.getAttribute('placeholder')};
});
function Filters({advanced}:{advanced:boolean}){
  const dock=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const items=advanced?filters.slice(2):filters.slice(0,2);
    for(const {input,parent} of items){
      input.setAttribute('aria-label',parent.querySelector('label')!.textContent!);
      if(input.id==='mvSearch') (input as HTMLInputElement).placeholder='Concepto';
      dock.current!.append(input);
    }
    return ()=>{for(const {input,parent,placeholder} of items){if(placeholder)input.setAttribute('placeholder',placeholder);parent.append(input)}};
  },[advanced]);
  return <div ref={dock} className="grid grid-cols-2 min-w-0 cash-fields"/>;
}

// The original form owns the fields, validation, formatting and encrypted save.
declare const Movements:{hasTotalSale(entries:unknown[],day:string,id:string):boolean};
declare const movements:{entries:unknown[]};
declare const visibilityPreferences:{get(name:string):boolean};
declare let movementAdditionalSale:boolean;
declare function updateMovementDate():void;
declare function updateMovementType():void;
declare function setMovementDescription(show:boolean):void;

const quickRoot=createRoot(byId('mvQuick'));
const field=(id:string)=>byId(id) as HTMLInputElement;
const quickChoices=[
  ['sale','Venta T.','Venta total del día'],
  ['extra','Venta +','Venta adicional'],
  ['income','Ingreso','Otro ingreso'],
  ['expense','Gasto','Gasto o salida']
] as const;
type Choice=typeof quickChoices[number][0];
function choose(type:Choice){
  movementAdditionalSale=type==='extra';
  field('mvType').value=movementAdditionalSale?'sale':type;
  updateMovementType();
}
function QuickTypes({selected,day,hasTotal}:{selected:string;day:string;hasTotal:boolean}){
  return <div className="quick-types flex items-center" role="group" aria-label="Tipo y fecha del movimiento">
    {quickChoices.map(([type,label,description])=>type==='sale'&&hasTotal?null:
      <button key={type} type="button" className="flex-1 min-w-0 whitespace-nowrap" title={description}
        aria-label={description} aria-pressed={selected===type} data-type={type}
        onClick={()=>{choose(type);syncQuick();field('mvAmount').focus()}}>{label}</button>)}
    <label className="quick-date" title={formatCivilDate(day)}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4m8-4v4M3 10h18"/>
      </svg>
      <span aria-hidden="true">{formatCivilDate(day).slice(0,5)}</span>
      <input type="date" aria-label="Fecha del movimiento" value={day}
        onChange={event=>{
          if(!event.currentTarget.value)return;
          field('mvDate').value=event.currentTarget.value;
          updateMovementDate();syncQuick();
        }}/>
    </label>
  </div>;
}
function quickActive(){
  return media.matches&&view.classList.contains('cash-adding')&&view.classList.contains('cash-quick');
}
function syncQuick(){
  const type=field('mvType').value, day=field('mvDate').value, id=field('mvId').value;
  const quick=media.matches&&view.classList.contains('cash-adding')&&
    quickChoices.some(([code])=>code===type)&&
    (type==='sale'||field('mvAccount').value==='cash');
  view.classList.toggle('cash-quick',quick);
  const amount=field('mvAmount'),description=field('mvDescription');
  amount.placeholder=quick?'Valor COP':'';
  description.placeholder=quick?'Descripci\u00f3n':'Ej. caf\u00e9, ventas de la ma\u00f1ana';
  if(!quick){quickRoot.render(null);return}
  const hasTotal=Movements.hasTotalSale(movements.entries,day,id);
  if(hasTotal&&type==='sale')choose('extra');
  quickRoot.render(<QuickTypes day={day} hasTotal={hasTotal} selected={movementAdditionalSale?'extra':type}/>);
}
function openForm(){
  if(!media.matches)return;
  view.classList.add('cash-adding');
  syncQuick();
  if(quickActive())setMovementDescription(visibilityPreferences.get('movementDescription')||field('mvDescription').required);
  add.setAttribute('aria-expanded','true');
  add.setAttribute('aria-label','Cerrar formulario');
  add.textContent='×';
  window.scrollTo(0,0);
}
function closeForm(){
  view.classList.remove('cash-adding','cash-quick');
  quickRoot.render(null);
  add.setAttribute('aria-expanded','false');
  add.setAttribute('aria-label','Registrar movimiento');
  add.textContent='+';
}
add.onclick=()=>{
  if(view.classList.contains('cash-adding')){resetMovementForm();closeForm();return}
  if(field('mvDay').value&&!field('mvId').value){
    field('mvDate').value=field('mvDay').value;
    updateMovementDate();
  }
  openForm();byId('mvAmount').focus();
};
byId('mvCancel').addEventListener('click',closeForm);
view.addEventListener('keydown',e=>{
  if(e.key==='Escape' && view.classList.contains('cash-adding') && !document.querySelector('dialog[open]')){
    resetMovementForm();closeForm();add.focus();
  }
});

function Detail({row,rows,labels,close}:{row:Row;rows:Row[];labels:Props['labels'];close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{const dialog=ref.current!;dialog.showModal();return ()=>dialog.close()},[]);
  const index=rows.indexOf(row);
  const omitted=row.groupRows?row.groupOmitted:movementOmitted.has(row.key);
  function act(fn:()=>void){ref.current!.close();close();fn()}
  function omit(){
    for(const item of row.groupRows||[row]){
      if(omitted)movementOmitted.delete(item.key);else movementOmitted.add(item.key);
    }
    renderMovements();
  }
  return <dialog ref={ref} aria-labelledby="cashDetailTitle" onCancel={close} className="cash-detail">
    <div className="flex items-center justify-between"><strong>{formatCivilDate(row.date)}</strong>
      <button className="secondary" onClick={close} aria-label="Cerrar detalle">×</button></div>
    <h2 id="cashDetailTitle">{row.concept}</h2>
    <p>{labels[row.type]} · {row.account==='cash'?'Efectivo':'Digital'}{row.user?' · '+row.user:''}</p>
    {row.note && <p>{row.note}</p>}
    <dl className="tabular-nums">{(['entry','exit','balance'] as const).map((field,i)=>{
      const cell=movementValueCells.get(row.key+':'+field);
      if(!cell||index<0&&field!=='entry')return null;
      return <div className="flex justify-between" key={field}><dt>{['Entrada','Salida','Saldo'][i]}</dt><dd>{formatInteger(cell.value)}</dd></div>
    })}</dl>
    <div className="flex flex-wrap cash-buttons">
      {row.groupRows&&<button onClick={()=>act(()=>toggleMovementDigitals(row.date))}>{movementDigitalExpandedDays.has(row.date)?'Ocultar pagos':'Ver pagos'}</button>}
      {!row.synthetic&&<button onClick={()=>act(()=>editMovement(row))}>Editar</button>}
      {['closingDigital','cashAdjustment','digitalGroup'].includes(row.type)&&<button className="secondary" onClick={()=>act(()=>openMovementClosing(row.date))}>Ver cierre</button>}
      {row.type==='digitalDaily'&&<button onClick={()=>act(()=>{showView('digitalPaymentsView');const date=byId('dpDate') as HTMLInputElement;date.value=row.date;date.dispatchEvent(new Event('change'))})}>Ver pagos digitales</button>}
      <button className="secondary" onClick={()=>act(omit)}>{omitted?'Restablecer':'Omitir temporalmente'}</button>
      {index>=0&&[-1,1].map(step=>rows[index+step]&&<button key={step} className="secondary" onClick={()=>act(()=>moveMovementRow(row.key,rows[index+step].key,step>0))}>{step<0?'Subir':'Bajar'}</button>)}
      {!row.synthetic&&<button className="secondary cash-out" onClick={()=>act(()=>deleteMovement(row))}>Eliminar</button>}
    </div>
  </dialog>;
}

// Fit only numbers wider than their cell, preserving every digit and the original value.
function fitAmounts(table:HTMLTableElement){
  if(!table.clientWidth)return;
  const spans=Array.from(table.querySelectorAll<HTMLElement>('.cash-number'));
  // Give an unusually wide column extra room before compressing its digits.
  const widths=[34,22,22,22];
  for(const span of spans){
    const index=span.closest('td')!.cellIndex;
    widths[index]=Math.max(widths[index],Math.min(31,100*(span.offsetWidth+6)/table.clientWidth));
  }
  const extra=widths[1]+widths[2]+widths[3]-66;
  const share=extra?Math.min(1,9/extra):0;
  widths[0]-=extra*share;
  table.querySelectorAll('col').forEach((col,i)=>{
    col.style.width=(i?22+(widths[i]-22)*share:widths[0])+'%';
  });
  const ratios=spans.map(span=>Math.min(1,(span.parentElement!.clientWidth-4)/Math.max(1,span.offsetWidth)));
  spans.forEach((span,i)=>{span.style.transform='scaleX('+ratios[i]+')'});
}
function Ledger({rows,labels,day}:Props){
  const table=useRef<HTMLTableElement>(null);
  const [current,setCurrent]=useState<Row|null>(null);
  const [summing,setSumming]=useState(false);
  const [more,setMore]=useState(()=>filters.slice(2).some(({input})=>(input as HTMLSelectElement).value));
  useLayoutEffect(()=>{
    const clear=byId('mvClearValueSelection');
    const update=()=>redraw(n=>n+1);
    clear.addEventListener('click',update);
    return ()=>clear.removeEventListener('click',update);
  },[]);
  const [,redraw]=useState(0);
  useLayoutEffect(()=>{
    const element=table.current!;
    const observer=new ResizeObserver(()=>fitAmounts(element));
    observer.observe(element);fitAmounts(element);
    return ()=>observer.disconnect();
  },[rows,summing]);
  function line(row:Row,child=false){
    const expanded=movementDigitalExpandedDays.has(row.date);
    const omitted=row.groupRows?row.groupOmitted:movementOmitted.has(row.key);
    const open=()=>setCurrent(row);
    return <tr key={(child?'part:':'row:')+row.key} className={'cash-row'+(child?' cash-child':'')+(omitted?' mv-omitted':'')} onClick={open}>
      <td><button className="cash-name text-left w-full" aria-haspopup="dialog" aria-label={'Detalle de '+row.concept}>
        <span className="line-clamp-2">{row.groupRows?(expanded?'− ':'+ '):''}{row.concept}</span></button></td>
      {(['entry','exit','balance'] as const).map(field=>{
        const id=row.key+':'+field;
        const value=child&&field!=='entry'?undefined:movementValueCells.get(id)?.value;
        const number=<span className="cash-fit"><span className="cash-number">{value==null?'—':formatInteger(value)}</span></span>;
        return <td key={field} className={'text-right whitespace-nowrap '+(value==null?'cash-dash':field==='exit'||value<0?'cash-out':field==='entry'?'cash-in':'')}>
          {summing&&value!=null?<button data-sum aria-label={['Entrada','Salida','Saldo'][['entry','exit','balance'].indexOf(field)]+' '+formatInteger(value)+' '+row.concept} className="w-full" aria-pressed={movementValueSelection.has(id)} onClick={e=>{e.stopPropagation();selectMovementValue(id);redraw(n=>n+1)}}>{number}</button>:number}
        </td>
      })}
    </tr>;
  }
  return <>
    <div className="cash-tools"><Filters advanced={false}/>
      <button className="secondary" aria-expanded={more} aria-label="Filtros de tipo y cuenta" onClick={()=>setMore(!more)}>
        <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" aria-hidden="true"><path d="M3 7h18M3 17h18M8 3v8m8 2v8"/></svg>
      </button></div>
    {more&&<Filters advanced/>}
    <div className="cash-caption flex items-center justify-between"><span>Valores en COP</span>
      <button data-sum aria-pressed={summing} className="secondary" onClick={()=>{clearMovementSelection();setSumming(!summing)}}>{summing?'Finalizar suma':'Σ Sumar'}</button></div>
    <table ref={table} className="table-fixed w-full tabular-nums" aria-label="Movimientos en pesos colombianos">
      <colgroup>{[34,22,22,22].map((width,i)=><col key={i} style={{width:width+'%'}}/>)}</colgroup>
      <thead><tr>{['Concepto','Entrada','Salida','Saldo'].map((name,i)=><th className={i?'text-right':'text-left'} scope="col" key={name}>{name}</th>)}</tr></thead>
      <tbody>{!rows.length&&<tr><td colSpan={4} className="dp-empty">{byId('mvList').textContent}</td></tr>}
      {rows.map((row,i)=><Fragment key={row.key}>
        {!day&&(!i||rows[i-1].date!==row.date)&&<tr className="cash-day"><th colSpan={4} className="text-left"><time dateTime={row.date}>{formatCivilDate(row.date)}</time></th></tr>}
        {line(row)}
        {movementDigitalExpandedDays.has(row.date)&&row.groupRows?.map(part=>line(part,true))}
      </Fragment>)}</tbody>
    </table>
    {current&&<Detail row={current} rows={rows} labels={labels} close={()=>setCurrent(null)}/>}
  </>;
}
const header=document.querySelector<HTMLElement>('.topbar')!;
new ResizeObserver(()=>host.style.setProperty('--cash-top',header.offsetHeight+'px')).observe(header);
function navigate(id:string){
  add.hidden=!media.matches||id!=='movementsView';
  if(add.hidden)root.render(null);
}
function reset(){closeForm();add.hidden=true;root.render(null)}
function render(rows:Row[],labels:Props['labels'],day:string){
  syncQuick();
  if(media.matches&&!add.hidden)root.render(<Ledger rows={rows} labels={labels} day={day}/>);
}
Object.assign(globalThis,{cashMobile:{navigate,render,openForm,closeForm,reset,quickActive,syncQuick}});
function adapt(){
  view.classList.toggle('cash-ready',media.matches);
  if(!media.matches)closeForm();
  navigate(view.hidden?'':'movementsView');
  if(!view.hidden)renderMovements();
}
media.addEventListener('change',adapt);
adapt();
