'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('app.js','utf8');
const moduleSource=source.slice(source.indexOf('// BEGIN DigitalPayments'),source.indexOf('// END DigitalPayments'));
function fixture({configured=true,ready=true,messages=[]}={}) {
  const transfers=[];let failTransfer=false;
  const nodes=new Map(),scripts=[];let authOptions,requests=0,mailQueries=0,isUnlocked=true,wrongProfile=false;
  const element=()=>({value:'',hidden:false,disabled:false,open:false,textContent:'',children:[],append(...items){this.children.push(...items)},replaceChildren(){this.children=[]},remove(){},attributes:{},setAttribute(name,value){this.attributes[name]=value}});
  const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id)};
  const google={accounts:{oauth2:{initTokenClient(options){authOptions=options;return {requestAccessToken(options){assert.equal(options.prompt,'');assert.equal(authOptions.login_hint,'store@example.test');requests++}}},revoke(t,cb){cb()}}}};
  const context=vm.createContext({document:{hidden:false,getElementById:get,createElement:element,head:{append:s=>scripts.push(s)},addEventListener(){}},console,Intl,Date,URLSearchParams,AbortController,DOMException,TextDecoder,Uint8Array,atob,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},fetch:async url=>({ok:true,json:async()=>url.endsWith('/profile')?{emailAddress:wrongProfile?'wrong@example.test':'store@example.test'}:(url.includes('/messages?')?(mailQueries++,{messages:messages.map(m=>({id:m.id}))}):messages.find(m=>url.includes('/messages/'+m.id+'?')))})});
  if(ready)context.google=google;
  vm.runInContext(moduleSource+'\nthis.dp=DigitalPayments;',context);
  const state=context.dp.normalizeState({config:{account:configured?'store@example.test':'',clientId:configured?'test.apps.googleusercontent.com':''}});
  const controller=context.dp.createController({getState:()=>state,persist:async next=>Object.assign(state,next),unlocked:()=>isUnlocked,money:String,formatInteger:String,formatTimestamp:String,formatCivilDate:String,syncMovements:async payload=>{if(failTransfer)throw Error('Disk full');transfers.push(JSON.parse(JSON.stringify(payload)));}});
  return {controller,get,transfers,setFailTransfer:value=>failTransfer=value,context,scripts,google,state,requests:()=>requests,mailQueries:()=>mailQueries,setUnlocked:v=>isUnlocked=v,setWrong:v=>wrongProfile=v,authorize:()=>authOptions.callback({access_token:'synthetic-token',scope:context.dp.SCOPE,expires_in:3600})};
}
async function run(){
  let f=fixture();assert.equal(f.controller.requiresConnection(),true);f.controller.setActive(true);assert.equal(f.requests(),1);
  f.controller.setActive(true);assert.equal(f.requests(),1);
  f.setWrong(true);await f.authorize();assert.equal(f.controller.requiresConnection(),true);assert.equal(f.mailQueries(),0);
  f.setWrong(false);f.get('dpConnect').onclick();assert.equal(f.requests(),2);await f.authorize();assert.equal(f.controller.requiresConnection(),false);
  f.controller.reset();assert.equal(f.controller.requiresConnection(),true);f.setUnlocked(false);assert.equal(f.controller.requiresConnection(),false);
  f=fixture({configured:false});f.controller.setActive(true);assert.equal(f.requests(),0);assert.equal(f.get('dpSettings').open,true);assert.equal(f.controller.requiresConnection(),false);
  f=fixture({ready:false});f.controller.setActive(true);assert.equal(f.requests(),0);f.context.google=f.google;f.scripts[0].onload();assert.equal(f.requests(),1);
  f=fixture({ready:false});f.controller.setActive(true);f.controller.reset();f.context.google=f.google;f.scripts[0].onload();assert.equal(f.requests(),0);
  f=fixture({configured:false});f.controller.setActive(true);f.get('dpClientId').value='test.apps.googleusercontent.com';f.get('dpAccount').value='store@example.test';f.get('dpSenders').value='notificaciones@nequi.com.co';await f.get('dpForm').onsubmit({preventDefault(){}});assert.equal(f.requests(),1);
  f=fixture();f.controller.connectAfterLogin();assert.equal(f.requests(),1);
  f.controller.setActive(false);await f.authorize();assert.equal(f.controller.requiresConnection(),false);assert.equal(f.mailQueries(),0);
  f.controller.setActive(true);await new Promise(setImmediate);assert.equal(f.requests(),1);assert.equal(f.mailQueries(),1);
  f=fixture({configured:false});f.controller.connectAfterLogin();assert.equal(f.requests(),0);assert.equal(f.scripts.length,0);
  f=fixture({ready:false});f.controller.connectAfterLogin();assert.equal(f.scripts.length,1);f.controller.setActive(false);
  f.context.google=f.google;f.scripts[0].onload();assert.equal(f.requests(),1);await f.authorize();assert.equal(f.controller.requiresConnection(),false);
  f=fixture({ready:false});f.controller.connectAfterLogin();f.controller.reset();f.context.google=f.google;f.scripts[0].onload();assert.equal(f.requests(),0);
  const body=['Venta exitosa por $ 300.000','Monto: $ 300.000','Estado: Aprobada','Fecha: 27/12/2026 12:00:00','Pagador: CLIENTE DE PRUEBA','Referencia: TEST123','Método de pago: QR Negocios Bre-B'].join('\n');
  const message=id=>({id,internalDate:String(Date.parse('2026-12-27T17:00:00Z')),payload:{mimeType:'text/plain',headers:[{name:'From',value:'notificaciones@nequi.com.co'},{name:'Subject',value:'Detalle de tu venta por Bre-B'}],body:{data:Buffer.from(body).toString('base64url')}}});
  f=fixture({messages:[message('msg1'),message('msg2')]});f.controller.setActive(true);f.get('dpDate').value='2026-12-27';await f.authorize();await new Promise(setImmediate);
  assert.equal(f.transfers.length,1);assert.equal(f.transfers[0].rows.length,1);assert.equal(f.transfers[0].rows[0].amount,300000);assert.equal(f.transfers[0].rows[0].verified,false);
  assert.equal(f.get('dpDetected').textContent,'****');assert.equal(f.get('dpToggleDetected').attributes['aria-pressed'],'false');
  f.get('dpToggleDetected').onclick();assert.equal(f.get('dpDetected').textContent,'300000');assert.equal(f.get('dpToggleDetected').attributes['aria-pressed'],'true');
  f.get('dpToggleDetected').onclick();assert.equal(f.get('dpDetected').textContent,'****');
  await f.get('dpRefresh').onclick();assert.equal(f.transfers.at(-1).rows.length,1);
  f.state.decisions=[{account:'store@example.test',id:'msg1',state:'excluded'}];await f.get('dpRefresh').onclick();assert.equal(f.transfers.at(-1).rows.length,0);
  f.setFailTransfer(true);await f.get('dpRefresh').onclick();assert.match(f.get('dpMessage').textContent,/Movimientos/);
  const boldSubject='Compra por $125.000 en Tienda Ficticia';
  const boldBody=['---------- Forwarded message ---------','De: Bold <no-responder@bold.co>','Subject: '+boldSubject,
    'Transacción aprobada','$ 125.000','Tienda Ficticia','2026/12/24 16:29:02',
    'ID de transacción Bold','BOLDTEST001','Código único','BOLDCODE001','Subtotal','$ 125.000','Propina','$ 0','Total','$ 125.000'].join('\n');
  const boldMessage={id:'boldForward1',internalDate:String(Date.parse('2026-12-27T17:00:00Z')),payload:{mimeType:'text/plain',
    headers:[{name:'From',value:'forwarder@example.test'},{name:'Subject',value:'Fwd: '+boldSubject}],body:{data:Buffer.from(boldBody).toString('base64url')}}};
  f=fixture({messages:[boldMessage]});f.state.config.senders.push('no-responder@bold.co','forwarder@example.test');
  f.controller.setActive(true);f.get('dpDate').value='2026-12-24';await f.authorize();await new Promise(setImmediate);
  assert.equal(f.transfers[0].day,'2026-12-24');assert.equal(f.transfers[0].rows[0].amount,125000);
  assert.equal(f.transfers[0].rows[0].provider,'bold');assert.equal(f.transfers[0].rows[0].referenceKey,'bold:BOLDTEST001');
  const find=(node,label)=>node.textContent===label?node:node.children.map(child=>find(child,label)).find(Boolean);
  const verifyBold=find(f.get('dpList'),'Verifiqué en Bold');assert.ok(verifyBold);assert.equal(find(f.get('dpList'),'Verifiqué en Nequi'),undefined);
  f.context.confirm=()=>true;await verifyBold.onclick();assert.equal(f.transfers.at(-1).rows[0].verified,true);
  assert.equal(f.state.config.account,'store@example.test');
  console.log('Gmail connection OK: configured login requirement, automatic request, no duplicate popup, missing configuration, save settings, delayed GIS, lock cancellation, profile validation and successful connection.');
}
run().catch(e=>{console.error(e);process.exitCode=1});
