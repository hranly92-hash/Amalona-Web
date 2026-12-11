const {webkit,chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
for(const engine of [webkit,chromium]){
 const browser=await engine.launch({headless:true});
 try{
  for(const legacy of [false,true]){
   const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
   if(legacy)await context.addInitScript(()=>{Object.defineProperty(navigator,'locks',{value:undefined,configurable:true})});
   const page=await context.newPage();
   page.on('pageerror',e=>console.log('page error:',e.message));
   await page.goto('http://127.0.0.1:8765/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.u6bootDone===true,{},{timeout:30000});
   assert.match(await page.locator('#main h1').innerText(),/لوحة القيادة/);
   assert.equal(await page.evaluate(()=>{const raw=window.AmalonaNative.load();return JSON.parse(raw).version}),1);
   assert.equal(await page.evaluate(()=>window.AmalonaNative.save(window.AmalonaNative.load())),true);
   await page.locator('#f31nav [data-page="reports"]').click();
   await page.locator('.u63categories').waitFor();
   assert.equal(await page.locator('.u63cat').count(),6);
   assert.equal(await page.locator('#reportPreview').count(),1);
   for(const action of ['print','z35xlsx','z35preview','z35layout','exportReport','z35share'])assert.equal(await page.locator('#main [data-act="'+action+'"]').count(),1);
   await page.locator('.u63cat[data-id="movement"]').click();
   assert.equal(await page.locator('select[data-filter="report"]').inputValue(),'move');
   await page.locator('.u63advanced summary').click();
   assert.equal(await page.locator('.u63advanced').evaluate(e=>e.open),true);
   await page.locator('[data-filter="orientation"]').selectOption('landscape');
   assert.equal(await page.locator('[data-filter="orientation"]').inputValue(),'landscape');
   await page.locator('.u63cat[data-id="cash"]').click();
   assert.match(await page.locator('#modalTitle').innerText(),/مركز الصرف المالي/);
   console.log(engine.name(),legacy?'legacy fallback':'native lock','startup, save and report UI OK');
   await context.close();
  }
 }finally{await browser.close()}
}
})().catch(e=>{console.error(e);process.exit(1)});
