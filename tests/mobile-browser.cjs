const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');

async function run(){
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:320,height:680},hasTouch:true});
    page.setDefaultTimeout(4000);
    const errors=[];
    page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    // Isolated synthetic session. No access to Gmail or a real browser profile.
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      const file=u.pathname.slice(1)||'index.html';
      if(u.origin!=='http://localhost:8000'||!['index.html','app.js','movements.js','style.css','cash-mobile.js','cash-mobile.css','logo-tienda.svg'].includes(file))return route.abort();
      return route.fulfill({path:path.join(__dirname,'..',file)});
    });
    await page.goto('http://localhost:8000/');
    await page.evaluate(async()=>{
      const date=DigitalPayments.civilDate();
      const entries=Array.from({length:18},(_,i)=>({id:'test'+i,date,type:i%3?'expense':'income',account:'cash',
        description:i===17?'Nombre largo '.repeat(14):'Registro '+i,amount:i===1?1234567890123:953000}));
      const digital=[{date,amount:300000,rows:[{id:'demo1',amount:100000},{id:'demo2',amount:200000}]}];
      const s=crypto.getRandomValues(new Uint8Array(16));
      useVault({result:[],activity:[],contacts:[],notifications:[],s,k:await derive('test-only',s),movements:{entries,digital}});
      $('auth').hidden=true;$('app').hidden=false;$('sessionActions').hidden=false;
      showView('movementsView');
    });
    const rows=page.locator('#mvCompact .cash-row');
    await rows.first().waitFor();
    for(const [width,height] of [[320,680],[360,740],[390,844],[412,850],[767,800]]){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(160);
      const report=await page.evaluate(()=>{
        const visible=Array.from(document.querySelectorAll('.cash-row')).filter(row=>row.getBoundingClientRect().bottom<=document.querySelector('#mainMenu').getBoundingClientRect().top);
        const clipped=Array.from(document.querySelectorAll('.cash-number')).filter(span=>{
          const a=span.getBoundingClientRect(),b=span.closest('td').getBoundingClientRect();
          return a.left<b.left-0.75||a.right>b.right+0.75||a.width<1||a.height>b.height||span.innerText.includes('$');
        });
        return {width:document.documentElement.scrollWidth,visible:visible.length,clipped:clipped.map(n=>n.textContent).slice(0,3),cols:document.querySelectorAll('#mvCompact thead th').length};
      });
      console.log(width,report);
      if(process.env.CASH_PREVIEW)await page.screenshot({path:path.join(process.env.TEMP,'cash-'+width+'.png')});

      assert.equal(report.width,width);assert.deepEqual(report.clipped,[]);assert.equal(report.cols,4);
      assert.ok(report.visible>=9);
      assert.equal(await page.locator('#mvForm').isVisible(),false);
    }
    await page.setViewportSize({width:320,height:680});
    await page.locator('.cash-tools button').click();
    await page.locator('#mvFilterType').selectOption('income');
    await page.waitForFunction(()=>document.querySelectorAll('.cash-row').length===6);
    await page.locator('#mvFilterType').selectOption('');
    await page.locator('.cash-tools button').click();
    await page.locator('.cash-caption button').click();
    const amounts=page.locator('.cash-row button[data-sum]');
    await amounts.nth(0).click();
    await amounts.nth(1).click();
    assert.equal(await page.evaluate(()=>movementValueSelection.size),2);
    await page.locator('#mvClearValueSelection').click();
    assert.equal(await page.locator('.cash-row [aria-pressed=true]').count(),0);
    await page.locator('.cash-caption button').click();
    await rows.first().click();
    await page.getByRole('button',{name:'Ver pagos',exact:true}).click();
    await page.locator('.cash-child').first().waitFor();
    assert.equal(await page.locator('.cash-child').count(),2);
    await page.locator('.cash-name').filter({hasText:'Nombre largo'}).click();
    assert.ok((await page.locator('#cashDetailTitle').innerText()).length>100);
    await page.keyboard.press('Escape');
    await page.locator('#mvAdd').click();
    const choice=type=>page.locator('#mvQuick [data-type='+type+']');
    const quickDate=page.locator('#mvQuick input[type=date]');
    const amount=page.locator('#mvAmount'),description=page.locator('#mvDescription');
    const toggle=page.locator('#mvDescriptionToggle');
    await choice('sale').waitFor();
    const today=await quickDate.inputValue();
    const other='2025-08-03';
    const full=(await amount.boundingBox()).width;
    await toggle.click();
    assert.ok((await amount.boundingBox()).width<full);
    await description.fill('Prueba venta');
    await toggle.click();
    assert.equal(await description.inputValue(),'Prueba venta');
    await toggle.click();
    for(const width of [320,360,390,412]){
      await page.setViewportSize({width,height:740});
      await page.waitForTimeout(80);
      const metrics=await page.evaluate(()=>{
        const form=document.querySelector('#mvForm');
        const active=Array.from(form.querySelectorAll('input,button')).filter(n=>n.getBoundingClientRect().width);
        return {width:document.documentElement.scrollWidth,height:form.offsetHeight,controls:active.length,
          lines:new Set(active.map(n=>Math.round(n.getBoundingClientRect().top))).size,
          overflow:active.filter(n=>n.tagName==='BUTTON'&&n.scrollWidth>n.clientWidth+1).map(n=>n.textContent)};
      });
      console.log('Quick',width,metrics);
      if(process.env.CASH_PREVIEW)await page.screenshot({path:path.join(process.env.TEMP,'quick-'+width+'.png')});
      assert.equal(metrics.width,width);assert.equal(metrics.lines,2);assert.deepEqual(metrics.overflow,[]);
      assert.ok((await description.boundingBox()).width>=96);assert.equal(metrics.controls,9);assert.ok(metrics.height<=100);
    }
    await page.setViewportSize({width:320,height:680});
    await page.locator('#mvAmount').fill('50000');
    await page.locator('#mvSave').click();
    await page.locator('#mvQuick [data-type=sale]').waitFor({state:'detached'});
    await page.locator('#mvQuick [data-type=extra][aria-pressed=true]').waitFor();
    assert.equal(await page.evaluate(()=>movements.entries.length),19);
    assert.equal(await amount.inputValue(),'');assert.equal(await description.inputValue(),'');
    assert.equal(await description.isVisible(),true);assert.equal(await quickDate.inputValue(),today);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('separados.visibility.v1')).movementDescription),true);
    await quickDate.fill(other);await choice('sale').waitFor();
    await choice('sale').click();await quickDate.fill(today);
    await choice('sale').waitFor({state:'detached'});
    assert.equal(await choice('extra').getAttribute('aria-pressed'),'true');
    await amount.fill('10000');
    await page.evaluate(()=>{document.getElementById('mvSave').click();document.getElementById('mvSave').click()});
    await page.waitForFunction(()=>!movementBusy&&movements.entries.length===20);
    assert.equal(await page.evaluate(()=>movements.entries.filter(e=>e.additionalSale).length),1);
    assert.equal(await choice('sale').count(),0);
    await page.locator('.cash-name').filter({hasText:'Prueba venta'}).click();
    await page.getByRole('button',{name:'Editar',exact:true}).click();
    await choice('sale').waitFor();
    await amount.fill('75000');await page.locator('#mvSave').click();
    await page.waitForFunction(()=>!movementBusy&&movements.entries.some(e=>e.description==='Prueba venta'&&e.amount===75000));
    assert.equal(await choice('sale').count(),0);
    await page.locator('.cash-name').filter({hasText:'Prueba venta'}).click();
    page.once('dialog',d=>d.accept());
    await page.getByRole('button',{name:'Eliminar',exact:true}).click();
    await choice('sale').waitFor();
    await choice('expense').click();await amount.fill('1234');await page.locator('#mvSave').click();
    await page.waitForFunction(()=>!movementBusy&&!document.getElementById('mvAmount').value);
    assert.equal(await choice('expense').getAttribute('aria-pressed'),'true');
    assert.equal(await description.isVisible(),true);
    await page.locator('#mvAdd').click();
    await page.locator('#mvSearch').fill('Registro 12');
    await page.waitForFunction(()=>document.querySelectorAll('.cash-row').length===1);
    await page.locator('#mvSearch').fill('');
    await page.evaluate(()=>window.scrollTo(0,340));
    await page.waitForTimeout(150);
    const top=await page.evaluate(()=>document.querySelector('#mvCompact th').getBoundingClientRect().top-document.querySelector('.topbar').getBoundingClientRect().bottom);
    assert.ok(Math.abs(top)<2,'sticky header offset '+top);
    await page.setViewportSize({width:768,height:800});
    await page.locator('.mv-table #mvDay').waitFor();
    await page.setViewportSize({width:1280,height:800});
    await page.locator('#mvForm').waitFor({state:'visible'});
    await page.locator('.mv-table #mvDay').waitFor();
    assert.equal(await page.locator('#mvCompact table').count(),0);
    await page.setViewportSize({width:390,height:740});
    await rows.first().waitFor();
    await page.evaluate(()=>{
      const date=$('mvDay').value;
      movements.closings=[{date,counted:0},{date:'2025-01-01',counted:0}];
      movements.entries.push({id:'old',type:'sale',date:'2025-01-01',amount:12345,account:'cash'});
    });
    await page.locator('#mvDay').fill('');
    await page.waitForFunction(()=>document.querySelectorAll('.cash-day').length===2);
    await page.locator('.cash-name').first().focus();
    await page.keyboard.press('Enter');
    await page.locator('#cashDetailTitle').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#mvSearch').fill('sin coincidencias');
    await page.locator('#mvCompact .dp-empty').waitFor();
    await page.locator('#mvSearch').fill('');
    await page.evaluate(()=>{
      digitalPayments.config.account='store@example.test';
      movements.digital=[{date:DigitalPayments.civilDate(),account:digitalPayments.config.account,amount:190000,
        rows:[{id:'demo123',payer:'Prueba Bold',provider:'bold',amount:190000}]}];
      showView('digitalPaymentsView');
    });
    const exclusion=page.locator('#dpList button.dp-mobile-exclusion');
    const badge=page.locator('#dpList .dp-mobile-exclusion.dp-badge');
    await exclusion.click();
    await badge.waitFor();
    assert.equal(await badge.textContent(),'Excluido');
    assert.match(await exclusion.getAttribute('aria-label'),/^Incluir de nuevo/);
    for(const width of [320,360,390,412]){
      await page.setViewportSize({width,height:720});
      assert.equal(await badge.isVisible(),true);
      assert.ok((await exclusion.boundingBox()).width>=44);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    const desktopToggle=page.locator('#dpList .dp-row-actions .dp-desktop-exclusion');
    await page.locator('#dpList .dp-details-toggle').click();
    assert.equal(await desktopToggle.isVisible(),false);
    assert.equal(await badge.isVisible(),true);
    await page.setViewportSize({width:1024,height:800});
    assert.equal(await desktopToggle.isVisible(),true);
    assert.equal(await desktopToggle.getAttribute('aria-label'),'Incluir de nuevo');
    assert.equal(await desktopToggle.locator('svg').count(),1);
    assert.equal(await page.locator('#dpList .dp-cell-status button').count(),0);
    assert.equal(await badge.isVisible(),false);
    assert.equal(await exclusion.isVisible(),false);
    assert.equal(await page.locator('#dpList .dp-cell-status .dp-excluded').isVisible(),true);
    await page.setViewportSize({width:320,height:680});
    await exclusion.click();
    await badge.waitFor({state:'detached'});
    assert.match(await exclusion.getAttribute('aria-label'),/^Excluir/);
    await page.setViewportSize({width:768,height:800});
    assert.equal(await desktopToggle.getAttribute('aria-label'),'Excluir');
    assert.equal(await desktopToggle.isVisible(),true);
    assert.equal(await exclusion.isVisible(),false);
    await page.evaluate(()=>locked());
    await page.locator('#mvCompact table').waitFor({state:'detached'});
    await page.reload();
    assert.equal(await page.evaluate(()=>visibilityPreferences.get('movementDescription')),true);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
