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
 await page.waitForFunction(()=>document.querySelector('.appfoot')?.textContent.includes('V6.5.29'));
 await page.evaluate(()=>{view='settings';render()});
 assert.equal(await page.locator('#backup675local').count(),1);
 assert.equal(await page.locator('#tech671check').count(),1);
 assert.equal(await page.evaluate(()=>local677actionAllowed('resetDemo')),true);
 assert.equal(await page.locator('#v7AdminNav').count(),1);
 await page.locator('[data-v7group="protection"]').click();
 assert.equal(await page.locator('#v7BackupMake:visible').count(),1);
 assert.equal(await page.locator('#v7AuditOpen:visible').count(),0);
 await page.locator('#v7BackupDays').selectOption('14');
 assert.equal(await page.evaluate(()=>v7BackupPref().days),14);
 await page.locator('[data-v7group="audit"]').click();
 await page.evaluate(()=>{db.logs=[{id:'a',date:'2026-12-13T12:00:00Z',actor:'Synthetic',action:'Test action',detail:'Synthetic detail'}]});
 await page.locator('#v7AuditOpen').click();
 assert.equal(await page.locator('#modalBody').getByText('Test action',{exact:true}).count(),1);
 await page.evaluate(()=>close());
 await page.evaluate(()=>{view='notifications';render()});
 assert.equal(await page.locator('#v7NoticeProtection').count(),1);
 await page.locator('#v7NoticeProtection').click();
 assert.equal(await page.locator('#v7BackupMake:visible').count(),1);

 // Simulate a local synthetic delegate workspace. No network or actual data.
 await page.evaluate(()=>{db.exchange32={field:{id:'p1',area:'a1',base:{},created:'2026-12-13',exported:false},dispatches:[],receipts:[]};db.cloud673outbox=[{id:'r1'}];view='staff';render()});
 assert.equal(await page.evaluate(()=>view),'dashboard');
 assert.equal(await page.evaluate(()=>local677actionAllowed('resetEmpty')),false);
 assert.equal(await page.evaluate(()=>local677actionAllowed('x32install')),false);
 assert.equal(await page.evaluate(()=>local677actionAllowed('x32return')),true);
 await page.evaluate(()=>{view='settings';render()});
 assert.equal(await page.locator('[data-act="resetEmpty"]:visible').count(),0);
 await page.evaluate(()=>{
 const t=Date.now(),device=v7Device();
 db.exchange32.field.v7Access={uid:'synthetic-user',areaId:'a1',role:'delegate',active:true,startsAt:t-1000,endsAt:t+10000,checkedAt:t,device,revision:1};
 v7AccessWrite(db.exchange32.field,{lastSeen:t,suspended:false});
 if(!v7AccessState().ok)throw Error('active lease rejected');
 view='settings';render();
 if(!document.querySelector('#v7AdminNav'))throw Error('managed settings missing');
 if(!document.querySelector('#backup675restore').hidden)throw Error('managed restore exposed');
 db.exchange32.field.v7Access.endsAt=t-1;render();
 if(!document.querySelector('#main').textContent.includes('توقف الوصول إلى حزمة العمل'))throw Error('expired lease not locked');
 });
 await page.evaluate(()=>{db=blank();db.settings.name='Synthetic persistence test';if(!persist())throw Error('save failed')});
 await page.evaluate(()=>window.AmalonaWeb.flush());
 await page.reload();await page.waitForFunction(()=>document.querySelector('.appfoot')?.textContent.includes('V6.5.29'));
 assert.equal(await page.evaluate(()=>db.settings.name),'Synthetic persistence test');

 await page.evaluate(async()=>{
  await window.AmalonaWeb.enableEncryption('synthetic-local-password');
  const dbOpen=await new Promise((resolve,reject)=>{const r=indexedDB.open('amalona-universal-v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  try{
   const stored=await new Promise((resolve,reject)=>{const r=dbOpen.transaction('state','readonly').objectStore('state').get('database');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
   if(!stored.startsWith('AMALONA-LOCAL-V1:')||stored.includes('Synthetic persistence test'))throw Error('plaintext found in database');
  }finally{dbOpen.close()}
  db.settings.name='Synthetic encrypted update';
  if(!persist())throw Error('encrypted save failed');
  const journal=localStorage.getItem('amalona-universal-journal-v1');
  if(!journal?.startsWith('AMALONA-LOCAL-V1:')||journal.includes('Synthetic encrypted update'))throw Error('plaintext found in journal');
 });
 await page.waitForFunction(()=>localStorage.getItem('amalona-universal-journal-v1')===null);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await ctx.setOffline(true);
 await page.reload();
 const unlock=page.getByRole('textbox',{name:'كلمة مرور قاعدة البيانات'});
 const password=page.getByLabel('كلمة مرور قاعدة البيانات',{exact:true});
 await password.waitFor({state:'visible'});
 await password.fill('incorrect-password');
 await page.getByRole('button',{name:'فتح البيانات',exact:true}).click();
 await page.getByText('كلمة المرور غير صحيحة أو السجل غير قابل للفتح.',{exact:false}).waitFor();
 await password.fill('synthetic-local-password');
 await page.getByRole('button',{name:'فتح البيانات',exact:true}).click();
 await password.waitFor({state:'detached'});
 await page.waitForFunction(()=>window.AmalonaWeb.encrypted()&&db.settings.name==='Synthetic encrypted update');
 await ctx.setOffline(false);
 assert.deepEqual(errors,[]);
 console.log('AMALONA ENCRYPTED JOURNAL AND OFFLINE PASSWORD UNLOCK PASSED');
 console.log('AMALONA BROWSER STARTUP, WORKSPACE AND PERSISTENCE SMOKE PASSED');
 await ctx.close();
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
}
main().catch(e=>{console.error(e);server.close();process.exitCode=1});
