'use strict';
// Synthetic receipts only. No customer data, account numbers or real transaction IDs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const dp = new Function(source.slice(source.indexOf('// BEGIN DigitalPayments'), source.indexOf('// END DigitalPayments')) + '\nreturn DigitalPayments;')();
const movementSource = fs.readFileSync(path.join(__dirname, '..', 'movements.js'), 'utf8');
const movements = new Function(movementSource.slice(0, movementSource.indexOf('let movementBusy=')) + '\nreturn Movements;')();
const boldSender = 'no-responder@bold.co';
const forwarder = 'forwarder@example.test';
const allowed = ['notificaciones@nequi.com.co', boldSender, forwarder];
const day = '2026-12-24';
const receivedAt = Date.parse('2026-12-27T17:24:00Z');
const operationAt = Date.parse('2026-12-24T21:29:02Z');
const subject = 'Compra por $126.000 en Tienda Ficticia';
const body = [
  'Bold', 'Pagos', 'Transacción aprobada', '$ 126.000', 'Tienda Ficticia', '2026/12/24 16:29:02',
  'Código único', 'CODETEST001', 'Terminal', 'TERMTEST01', 'ID de transacción Bold', 'TXTEST001',
  'Código de autorización', 'AUTHTEST', 'Método de pago', 'Visa ***0000', 'Tipo de cuenta', 'Ahorros',
  'Cuotas', '1', 'Método de captura', 'Chip', 'Subtotal', '$ 120.000', 'Propina', '$ 6.000',
  'Total', '$ 126.000', 'Transacción autenticada con PIN',
].join('\n');
const header = [
  '---------- Forwarded message ---------', 'De: Bold <'+boldSender+'>',
  'Date: Thu, 24 Dec 2026 16:32:00 -0500', 'Subject: '+subject,
  'To: <merchant@example.test>', '',
].join('\n');
function fake({id='bold1', from=boldSender, title=subject, text=body, mime='text/plain', received=receivedAt}={}) {
  return {id, internalDate:String(received), payload:{mimeType:mime,
    headers:[{name:'From',value:from},{name:'Subject',value:title}],
    body:{data:Buffer.from(text).toString('base64url')}}};
}
function forward(options={}) {
  return fake({id:'forward1', from:forwarder, title:'Fwd: '+subject, text:header+'\n'+body, ...options});
}
const direct = dp.parseMessage(fake(), allowed);
assert.equal(direct.kind, 'received');
assert.equal(direct.provider, 'bold');
assert.equal(direct.entity, 'Bold');
assert.equal(direct.amount, 126000);
assert.equal(direct.transactionAt, operationAt);
assert.equal(direct.transactionId, 'TXTEST001');
assert.equal(direct.reference, 'CODETEST001');
assert.equal(direct.referenceKey, 'bold:TXTEST001');
assert.equal(direct.payer, '');
assert.equal(dp.parseCOP('$ 0'), null);
assert.equal(dp.parseCOP('$ 0', true), 0);
assert.equal(dp.parseMessage(forward(), allowed).kind, 'received');
assert.equal(dp.parseMessage(forward(), allowed).payer, '');
assert.equal(dp.parseMessage(forward(), [boldSender]).kind, 'ambiguous');
assert.equal(dp.parseMessage(forward(), [forwarder]).kind, 'ambiguous');
assert.equal(dp.parseMessage(fake(), ['notificaciones@nequi.com.co']).kind, 'ambiguous');
assert.equal(dp.parseMessage(fake({from:'stranger@example.test'}), allowed).kind, 'ambiguous');
assert.equal(dp.parseMessage(forward({text:header.replace(boldSender,'other@example.test')+'\n'+body}), allowed).kind, 'ambiguous');
assert.equal(dp.parseMessage(forward({text:header+'\n'+header+'\n'+body}), allowed).kind, 'ambiguous');
assert.equal(dp.parseMessage(forward({title:'Fwd: Compra por $127.000 en Tienda Ficticia'}), allowed).kind, 'ambiguous');
assert.equal(dp.parseMessage(fake({text:body.replace('Total\n$ 126.000','Total\n$ 127.000')}), allowed).kind, 'ambiguous');
assert.equal(dp.parseMessage(fake({text:body.replace('Subtotal\n$ 120.000','Subtotal\n$ 121.000')}), allowed).kind, 'ambiguous');
assert.equal(dp.parseMessage(fake({text:body.replace('Propina\n$ 6.000','Propina\n$ 6.001')}), allowed).kind, 'ambiguous');
assert.equal(dp.parseMessage(fake({text:body+'\nTotal\n$ 128.000'}), allowed).kind, 'ambiguous');
assert.equal(dp.parseMessage(fake({text:body.replace('Tienda Ficticia','Otro Comercio')}), allowed).kind, 'ambiguous');
assert.equal(dp.parseMessage(fake({text:body.replace('2026/12/24 16:29:02','2026/02/30 16:29:02')}), allowed).kind, 'ambiguous');
assert.equal(dp.parseMessage(fake({text:body.replace('ID de transacción Bold\nTXTEST001','')}), allowed).kind, 'ambiguous');
assert.equal(dp.parseMessage(fake({text:body+'\nID de transacción Bold\nTXTEST002'}), allowed).kind, 'ambiguous');
assert.equal(dp.parseMessage(fake({text:body.replace('Transacción aprobada','Transacción rechazada')}), allowed), null);
assert.equal(dp.parseMessage(fake({title:'Reembolso de compra Bold'}), allowed), null);
const zeroTip = body.replaceAll('126.000','120.000').replace('Propina\n$ 6.000','Propina\n$ 0');
assert.equal(dp.parseMessage(fake({title:subject.replace('126.000','120.000'),text:zeroTip}),allowed).amount,120000);

const htmlReceipt = '<html><head><style>.hidden{display:none}</style></head><body><h2>Transacción aprobada</h2><h1>$ 126.000</h1><p>Tienda Ficticia</p><p>2026/12/24 16:29:02</p><table>'+[
  ['Código único','CODETEST001'],['Terminal','TERMTEST01'],['ID de transacción Bold','TXTEST001'],
  ['Método de pago','Visa ***0000'],['Subtotal','$ 120.000'],['Propina','$ 6.000'],['Total','$ 126.000'],
].map(([label,value])=>'<tr><td>'+label+'</td><td>'+value+'</td></tr>').join('')+'</table><img src="https://example.test/never-load"><script>throw Error("never execute")</script></body></html>';
assert.equal(dp.parseMessage(fake({text:htmlReceipt,mime:'text/html'}),allowed).kind,'received');
const htmlForward='<div>---------- Forwarded message ---------</div><div><b>De:</b> Bold &lt;'+boldSender+'&gt;</div><div><b>Subject:</b> '+subject+'</div>'+htmlReceipt;
assert.equal(dp.parseMessage(forward({text:htmlForward,mime:'text/html'}),allowed).kind,'received');
const quotedForward=(header+'\n'+body).split('\n').map(line=>'> '+line).join('\n');
assert.equal(dp.parseMessage(forward({text:quotedForward}),allowed).kind,'received');

// Synthetic direct receipt with the full table in the HTML alternative.
const cardTitle = 'Compra por $190.000 en Tienda Ficticia';
const cardHtml = htmlReceipt.replaceAll('126.000','190.000').replace('120.000','190.000')
  .replace('$ 6.000','$ 0').replaceAll('transacci\u00f3n','transacci&oacute;n')
  .replace('2026/12/24 16:29:02','2026/12/30 13:22:26')
  .replace('TXTEST001','TXFAKE190').replace('ID de transacci&oacute;n Bold','ID de <span>transacci&oacute;n</span> Bold');
function alternatives(plain) {
  const mail=fake({title:cardTitle,from:'Bold <'+boldSender+'>'});
  mail.payload={headers:mail.payload.headers,mimeType:'multipart/alternative',parts:[
    fake({text:plain}).payload, fake({text:cardHtml,mime:'text/html'}).payload
  ]};
  return dp.parseMessage(mail,allowed);
}
const card=alternatives('Bold Pagos');
assert.equal(card.kind,'received',card.reason);
assert.equal(card.amount,190000);
assert.equal(card.transactionAt,Date.parse('2026-12-30T13:22:26-05:00'));
assert.equal(card.transactionId,'TXFAKE190');
assert.equal(alternatives('Total: $ 191.000').kind,'ambiguous');
assert.equal(alternatives('Transacci\u00f3n rechazada'),null);
const tableText=zeroTip.replaceAll('120.000','190.000').replace('TXTEST001','TXFAKE190')
  .replace('2026/12/24 16:29:02','2026/12/30 13:22:26').split('\n').map(x=>'| **'+x+'** |').join('\n');
const tableRow=dp.parseMessage(fake({id:'table190',title:cardTitle,text:tableText}),allowed);
assert.equal(tableRow.kind,'received',tableRow.reason);
assert.equal(dp.summarise(dp.deduplicate([card,tableRow]),dp.normalizeState()).detected,190000);

const duplicate = dp.parseMessage(forward(), allowed);
assert.equal(dp.deduplicate([direct,duplicate]).length,1);
const conflict = dp.parseMessage(fake({id:'conflict',title:subject.replace('126.000','127.000'),text:body.replaceAll('126.000','127.000').replace('120.000','121.000')}),allowed);
assert.equal(conflict.kind,'received');
assert.equal(dp.deduplicate([direct,conflict])[0].kind,'ambiguous');
const state=dp.normalizeState({config:{account:'store@example.test',senders:allowed}});
assert.equal(dp.summarise(dp.deduplicate([direct,duplicate]),state).detected,126000);
state.decisions=[{account:'store@example.test',id:duplicate.id,referenceKey:duplicate.referenceKey,state:'excluded'}];
assert.equal(dp.summarise([direct],state).detected,0);
const kept=movements.normalize({digital:[{date:day,amount:126000,account:'store@example.test',rows:[direct]}]});
assert.equal(kept.digital[0].rows[0].provider,'bold');
assert.equal(kept.digital[0].rows[0].referenceKey,'bold:TXTEST001');
assert.match(movements.ledger(kept,day).find(row=>row.type==='digitalDaily').concept,/Bold/);
const otherProvider={...direct,id:'nequi1',provider:'nequi',referenceKey:'nequi:TXTEST001'};
assert.equal(movements.mergeDigitalRows([direct],[otherProvider]).length,2);
assert.equal(movements.mergeDigitalRows([direct],[duplicate]).length,1);
assert.equal(movements.mergeDigitalRows([direct],[],[{id:'another',provider:'bold',referenceKey:direct.referenceKey}]).length,0);

async function run() {
  const paths=[];
  const request=async url=>{
    paths.push(url);
    if(url.startsWith('/messages?')){
      const query=new URLSearchParams(url.split('?')[1]).get('q');
      assert.match(query,/from:no-responder@bold\.co/);
      assert.match(query,/from:forwarder@example\.test/);
      assert.ok(Number(query.match(/before:(\d+)/)[1])*1000>receivedAt);
      return {messages:[{id:'forward1'}]};
    }
    return forward();
  };
  request.parseMessage=message=>dp.parseMessage(message,allowed);
  const cache=await dp.listMessages(day,request,new Map(),undefined,allowed);
  assert.equal(cache.get('forward1').transactionAt,operationAt);
  assert.equal(cache.get('forward1').amount,126000);
  await dp.listMessages(day,request,cache,undefined,allowed);
  assert.equal(paths.filter(url=>url.includes('format=full')).length,1);
  const receivedDayCache=await dp.listMessages('2026-12-27',request,new Map(),undefined,allowed);
  assert.equal(receivedDayCache.get('forward1'),null);
  console.log('Bold OK: direct and authorized forwarded text/HTML, total and tip, transaction date, ambiguity, deduplication, provider persistence, late arrival and incremental loading.');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
