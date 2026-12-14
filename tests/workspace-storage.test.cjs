const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve('dist');
const server=http.createServer((req,res)=>{
 const n=new URL(req.url,'http://localhost').pathname;
 if(n==='/workspace-test.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end('<!doctype html><meta charset="utf-8"><script src="/vendor/fflate.js"></script><script src="/browser.js"></script>')}
 const p=path.resolve(root,'.'+n);
 if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':'text/javascript'});fs.createReadStream(p).pipe(res)
});
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch({headless:true});
 try{
 const ctx=await browser.newContext({serviceWorkers:'block'}),url='http://127.0.0.1:'+server.address().port+'/workspace-test.html';
 const a='ws-'+'a'.repeat(32),b='ws-'+'b'.repeat(32),pw='synthetic-long-password';
 async function page(){const p=await ctx.newPage();await p.goto(url);return p}
 async function create(id,value){
  const p=await page();
  const before=await p.evaluate(async({id,pw,value})=>{await AmalonaWeb.init(id,pw);const before=AmalonaNative.load();if(!AmalonaWeb.encrypted()||!AmalonaNative.save(value))throw Error('save failed');await AmalonaWeb.flush();return before},{id,pw,value});
  assert.equal(before,'');await p.waitForFunction(id=>localStorage.getItem('amalona-universal-journal-v1-'+id)===null,id);
  const stored=await p.evaluate(async id=>new Promise((resolve,reject)=>{const r=indexedDB.open('amalona-universal-v1-'+id);r.onsuccess=()=>{const db=r.result,q=db.transaction('state').objectStore('state').get('database');q.onsuccess=()=>{resolve(q.result);db.close()};q.onerror=()=>reject(q.error)};r.onerror=()=>reject(r.error)}),id);
  assert.ok(stored.startsWith('AMALONA-LOCAL-V1:'));assert.ok(!stored.includes(value));await p.close();return stored
 }
 let p=await page();
 await p.evaluate(async()=>{await AmalonaWeb.init();if(!AmalonaNative.save('legacy-synthetic'))throw Error('legacy save failed');await AmalonaWeb.flush()});
 await p.waitForFunction(()=>localStorage.getItem('amalona-universal-journal-v1')===null);await p.close();
 const first=await create(a,'synthetic-account-a'),second=await create(b,'synthetic-account-b');assert.notEqual(first,second);
 async function reopen(id,value){
  const p=await page();
  const pending=p.evaluate(id=>AmalonaWeb.init(id),id);
  await p.locator('dialog input').fill(pw);await p.locator('dialog button[type=submit]').click();await pending;
  assert.equal(await p.evaluate(()=>AmalonaNative.load()),value);await p.close()
 }
 await reopen(a,'synthetic-account-a');await reopen(b,'synthetic-account-b');
 p=await page();await p.evaluate(()=>AmalonaWeb.init());assert.equal(await p.evaluate(()=>AmalonaNative.load()),'legacy-synthetic');
 assert.equal(await p.evaluate(async()=>{try{await AmalonaWeb.init('ws-'+'a'.repeat(32));return false}catch{return true}}),true);await p.close();
 // A ciphertext copied to another namespace cannot be authenticated with the same password.
 p=await page();await p.evaluate(({b,first})=>localStorage.setItem('amalona-universal-journal-v1-'+b,first),{b,first});
 const pending=p.evaluate(id=>AmalonaWeb.init(id).catch(()=>{}),b);await p.locator('dialog input').fill(pw);await p.locator('dialog button[type=submit]').click();
 await p.waitForFunction(()=>document.querySelector('dialog [role=status]')?.textContent.includes('غير صحيحة'));
 await p.locator('dialog button[type=button]').click();await pending;await p.close();
 console.log('ISOLATED ENCRYPTED WORKSPACES, LEGACY PRESERVATION, CROSS-WORKSPACE CIPHERTEXT REJECTION PASSED');
 }finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1;server.close()});
