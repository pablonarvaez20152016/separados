'use strict';
// All names, balances, dates and references here are synthetic fixtures.
const assert = require('node:assert/strict');
const appSource = require('node:fs').readFileSync(require('node:path').join(__dirname,'..','app.js'),'utf8');
const moduleStart = appSource.indexOf('// BEGIN DigitalPayments (isolated module)');
const moduleEnd = appSource.indexOf('// END DigitalPayments');
assert.ok(moduleStart >= 0 && moduleEnd > moduleStart);
const dp = new Function(appSource.slice(moduleStart,moduleEnd) + '\nreturn DigitalPayments;')();
const email = 'tienda@example.test';
const sender = 'notificaciones@nequi.com.co';
const day = '2026-12-25';
const before = Date.parse('2026-12-25T04:59:59Z');
const start = Date.parse('2026-12-25T05:00:00Z');
const end = Date.parse('2026-12-26T05:00:00Z');
const baseBody = [
  'Venta exitosa por $ 123.456',
  'Detalle de la venta',
  'Monto: $ 123.456',
  'Estado: Aprobada',
  'Fecha: 25/12/2026 00:00:00',
  'Pagador: CLIENTE FICTICIO',
  'Banco: BANCO DE PRUEBA',
  'Referencia: MPRUEBA123',
  'Número de transacción: abc123def456',
  'Método de pago: QR Negocios Bre-B',
].join('\n');
function fake({id='msg1', subject='Detalle de tu venta por Bre-B', from='Nequi <'+sender+'>', body=baseBody, mime='text/plain', receivedAt=start}={}) {
  return {id,internalDate:String(receivedAt),payload:{mimeType:mime,headers:[{name:'From',value:from},{name:'Subject',value:subject}],body:{data:Buffer.from(body).toString('base64url')}}};
}
assert.equal(dp.SCOPE,'https://www.googleapis.com/auth/gmail.readonly');
assert.deepEqual(dp.dayBounds(day),{start,end});
assert.equal(dp.civilDate(new Date(before)),'2026-12-24');
assert.equal(dp.civilDate(new Date(start)),day);
assert.equal(dp.civilDate(new Date(end)),'2026-12-26');
assert.throws(()=>dp.dayBounds('2026-02-30'));
assert.match(dp.gmailQuery(day),new RegExp('after:'+((start/1000)-1)));
assert.match(dp.gmailQuery(day),new RegExp('before:'+((end+30*86400000)/1000)));
for(const [amount,expected] of [['$ 123.456',123456],['COP 1.234,00',1234],['1000',1000],['0',null],['1.234,50',null],['1,234',null],['-100',null],['$ 1.2',null]])assert.equal(dp.parseCOP(amount),expected,amount);
const received=dp.parseMessage(fake(),[sender]);
assert.equal(received.kind,'received');
assert.equal(received.amount,123456);
assert.equal(received.transactionAt,start);
assert.equal(received.payer,'CLIENTE FICTICIO');
assert.equal(received.entity,'BANCO DE PRUEBA');
assert.equal(received.reference,'MPRUEBA123');
assert.equal(received.transactionId,'abc123def456');
assert.equal(dp.parseMessage(fake({from:'spoof@example.test',body:baseBody+'\nNequi'}),[sender]).kind,'ambiguous');
assert.equal(dp.parseMessage(fake({subject:'¡Enviaste plata por Bre-B!',body:'Enviaste por Nequi $12.000'}),[sender]),null);
assert.equal(dp.parseMessage(fake({subject:'¡Tu QR ha llegado! Bienvenido a QR Negocios'}),[sender]),null);
assert.equal(dp.parseMessage(fake({subject:'Devolución de pago Nequi'}),[sender]),null);
assert.equal(dp.parseMessage(fake({body:baseBody.replace('Estado: Aprobada','Estado: Rechazada')}),[sender]),null);
assert.equal(dp.parseMessage(fake({body:baseBody.replace('Monto: $ 123.456','Monto: $ 10.000')}),[sender]).kind,'ambiguous');
assert.equal(dp.parseMessage(fake({body:baseBody.replace('Fecha: 25/12/2026 00:00:00','Fecha: desconocida')}),[sender]).kind,'ambiguous');
assert.equal(dp.parseMessage(fake({body:baseBody.replace('Pagador: CLIENTE FICTICIO\n','').replace('Banco: BANCO DE PRUEBA\n','')}),[sender]).payer,'');
assert.equal(dp.parseMessage(fake({subject:'Fwd: Detalle de tu venta por Bre-B'}),[sender]).kind,'ambiguous');
assert.equal(dp.parseTransactionDate('31/02/2026 15:22:23'),null);
assert.equal(dp.parseTransactionDate('25/12/2026 24:00:00'),null);
const html='<html><body><h1>Venta exitosa por $ 123.456</h1><p>Detalle de la venta</p><table>'+baseBody.split('\n').slice(2).map(line=>{const idx=line.indexOf(':');return '<tr><td>'+line.slice(0,idx+1)+'</td><td>'+line.slice(idx+1)+'</td></tr>';}).join('')+'</table><img src="https://example.test/do-not-load"><script>throw Error("no")</script></body></html>';
const htmlRow=dp.parseMessage(fake({body:html,mime:'text/html'}),[sender]);
assert.equal(htmlRow.kind,'received',JSON.stringify(htmlRow));
assert.equal(htmlRow.amount,received.amount);
const sameRef={...received,id:'msg2',receivedAt:start+1000};
const second={...received,id:'msg3',amount:10000,reference:'MPRUEBA999',referenceKey:'nequi:MPRUEBA999'};
const ambiguous={...received,id:'msg4',kind:'ambiguous',referenceKey:'',reference:'',transactionId:'',amount:99};
const rows=dp.deduplicate([received,sameRef,received,second,ambiguous]);
assert.equal(rows.length,3);
assert.deepEqual(dp.deduplicate([received,{...sameRef,amount:9}])[0].kind,'ambiguous');
assert.equal(dp.deduplicate([received,{...sameRef,kind:'ambiguous'}]).length,1);
const unresolved=dp.deduplicate([received,{...sameRef,kind:'ambiguous',amount:9}]);
assert.equal(dp.summarise(unresolved,dp.normalizeState()).detected,0);
let state=dp.normalizeState({config:{account:email,senders:[sender]},decisions:[]});
assert.deepEqual(dp.summarise(rows,state),{detected:133555,verified:0,count:3,pending:3,ambiguous:1,excluded:0});
state=dp.normalizeState({...state,decisions:[{account:email,id:'msg2',referenceKey:received.referenceKey,state:'verified'},{account:email,id:'msg3',state:'excluded'}]});
assert.deepEqual(dp.summarise(rows,state),{detected:123555,verified:123456,count:2,pending:1,ambiguous:1,excluded:1});
assert.deepEqual(dp.normalizeState(JSON.parse(JSON.stringify(state))),state);
assert.equal(dp.decisionFor(received,{...state,config:{...state.config,account:'other@example.test'}}),'pending');
assert.equal('accessToken' in dp.normalizeState({...state,token:'fake',accessToken:'fake'}),false);
async function run() {
  const calls=[];
  const requests=async path=>{
    calls.push(path);
    if(path.startsWith('/messages?'))return path.includes('pageToken=next')?{messages:[{id:'msg2'},{id:'msg3'}]}:{messages:[{id:'msg1'}],nextPageToken:'next'};
    if(path.includes('/msg1?'))return fake();
    if(path.includes('/msg2?'))return fake({id:'msg2',receivedAt:end+2000});
    if(path.includes('/msg3?'))return fake({id:'msg3',receivedAt:end,body:baseBody.replace('25/12/2026','26/12/2026')});
    throw Error('Unexpected test request');
  };
  requests.parseMessage=msg=>dp.parseMessage(msg,[sender]);
  const cache=await dp.listMessages(day,requests);
  assert.equal(cache.size,3); assert.equal(cache.get('msg3'),null);assert.equal(cache.get('msg2').transactionAt,start);
  assert.doesNotMatch(dp.gmailQuery(''),/after:|before:/);
  const allDays=await dp.listMessages('',requests);
  assert.equal(allDays.get('msg3').kind,'received');
  assert.equal(dp.summarise(dp.deduplicate([...allDays.values()].filter(Boolean)),dp.normalizeState()).detected,123456);
  const downloadsBefore=calls.filter(x=>x.includes('format=full')).length;
  await dp.listMessages(day,requests,cache);
  assert.equal(calls.filter(x=>x.includes('format=full')).length,downloadsBefore);
  // Expiration/error propagation: an expired authorization cannot become a zero balance.
  const expired=async()=>{const e=Error('Expired');e.status=401;throw e;};
  expired.parseMessage=requests.parseMessage;
  await assert.rejects(()=>dp.listMessages(day,expired),e=>e.status===401);
  console.log('Digital payments: real-format synthetic fixtures, date boundaries, amount, ambiguity, exclusions, verification, deduplication, pagination and incremental loading OK.');
}
run().catch(err=>{console.error(err);process.exitCode=1;});
