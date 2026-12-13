const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve('dist');
const server=http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/,'')||'index.html';
 const f=path.resolve(root,name);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end()}
 const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png'};
 res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
});
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true});try{
 const ctx=await browser.newContext({viewport:{width:1280,height:900}});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.waitForFunction(()=>document.querySelector('.appfoot')?.textContent.includes('V6.5.27'));
 await page.evaluate(()=>{view='settings';render()});
 assert.equal(await page.locator('#backup675local').count(),1);
 assert.equal(await page.locator('#tech671check').count(),1);
 assert.equal(await page.evaluate(()=>local677actionAllowed('resetDemo')),true);
 // Simulate a local synthetic delegate workspace. No network or actual data.
 await page.evaluate(()=>{db.exchange32={field:{id:'p1',area:'a1',base:{},created:'2026-12-13',exported:false},dispatches:[],receipts:[]};db.cloud673outbox=[{id:'r1'}];view='staff';render()});
 assert.equal(await page.evaluate(()=>view),'dashboard');
 assert.equal(await page.evaluate(()=>local677actionAllowed('resetEmpty')),false);
 assert.equal(await page.evaluate(()=>local677actionAllowed('x32install')),false);
 assert.equal(await page.evaluate(()=>local677actionAllowed('x32return')),true);
 await page.evaluate(()=>{view='settings';render()});
 assert.equal(await page.locator('[data-act="resetEmpty"]:visible').count(),0);
 await page.evaluate(()=>{db=blank();db.settings.name='Synthetic persistence test';if(!persist())throw Error('save failed')});
 await page.evaluate(()=>window.AmalonaWeb.flush());
 await page.reload();await page.waitForFunction(()=>document.querySelector('.appfoot')?.textContent.includes('V6.5.27'));
 assert.equal(await page.evaluate(()=>db.settings.name),'Synthetic persistence test');
 assert.deepEqual(errors,[]);
 console.log('AMALONA BROWSER STARTUP, WORKSPACE AND PERSISTENCE SMOKE PASSED');
 await ctx.close();
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
}
main().catch(e=>{console.error(e);server.close();process.exitCode=1});
