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
   console.log(engine.name(),legacy?'legacy fallback':'native lock','startup and save OK');
   await context.close();
  }
 }finally{await browser.close()}
}
})().catch(e=>{console.error(e);process.exit(1)});
