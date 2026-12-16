const chromium=require('playwright')[process.env.AMALONA_BROWSER==='webkit'?'webkit':'chromium'],assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve('dist');
const server=http.createServer((req,res)=>{
 const p=path.resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/,'')||'index.html');
 if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}
 const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'};
 res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'});
 if(p.endsWith('/index.html')){
  let s=fs.readFileSync(p,'utf8');
  // Only enable routing on this loopback test host and disable live Google/Firebase.
  s=s.replace(/const access705enabled=.*?;\n/,'const access705enabled=true;\n').replace(/const cloud663supported=.*?;\n/,'const cloud663supported=!access705fault&&!access705local();\n').replace('function session694start(){','function session694start(){return;');
  return res.end(s)
 }
 fs.createReadStream(p).pipe(res)
});
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch({headless:true});
 try{
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}}),page=await ctx.newPage(),errors=[];
  page.on('dialog',d=>d.accept());page.on('pageerror',e=>errors.push(e.message));
  const pw='synthetic-workspace-password';
  const makeOwner=async(uid,email)=>page.evaluate(({uid,email})=>{
   hub668refresh=async()=>{};access701lastCheck=Date.now();
   cloud663user={uid,email,emailVerified:true};access701record(uid,null,true);access701screen(true)
  },{uid,email});
  async function setPin(pin){await page.locator('#access701gate input[name=pin]').fill(pin);await page.locator('#access701gate input[name=repeat]').fill(pin);await page.locator('#access701gate button[type=submit]').click();await page.waitForFunction(()=>access701state()==='active')}
  async function openPin(pin){await page.locator('#access701gate input[name=pin]').fill(pin);await page.locator('#access701gate button[type=submit]').click();await page.waitForFunction(()=>access701state()==='active')}
  async function createPassword(){await page.locator('dialog input[name=pw]').fill(pw);await page.locator('dialog input[name=repeat]').fill(pw);await page.locator('dialog[open] button[type=submit]').click()}
  async function unlockPassword(){await page.locator('dialog input[aria-label="كلمة مرور قاعدة البيانات"]').fill(pw);await page.locator('dialog[open] button[type=submit]').click()}
  async function accountSettings(){await page.evaluate(()=>simple686open('account'));await page.locator('#access707settings').waitFor({state:'visible'})}
  async function locked(){await page.evaluate(()=>{access701unlocked='';access701screen(true)});await page.waitForFunction(()=>access701state()==='pin')}
  async function pick(label){const gate=page.locator('#access701gate');await gate.getByText('تبديل الحساب',{exact:true}).click();await gate.getByRole('button',{name:label,exact:true}).click()}
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.waitForSelector('#access701gate');assert.equal(await page.locator('#access706create').count(),1);await makeOwner('old-owner','old@example.test');await setPin('527194');
  await page.evaluate(()=>{db.settings.name='Original synthetic institution';if(!persist())throw Error('save legacy failed')});
  await locked();assert.equal(await page.locator('#access706create').count(),0);assert.equal(await page.locator('#access701gate .a702account').count(),0);assert.equal(await page.locator('#access701gate .a703role').count(),0);
  await openPin('527194');await accountSettings();
  await page.getByText('إنشاء حساب جديد',{exact:true}).click();
  await page.locator('#access706create input[name=email]').fill('local@example.test');
  await page.getByRole('button',{name:'إنشاء حساب محلي مستقل',exact:true}).click();
  await createPassword();await page.waitForFunction(()=>access701state()==='setup');
  assert.equal(await page.evaluate(()=>cloud663supported),false);
  assert.equal(await page.evaluate(()=>access705entry.kind),'local');assert.equal(await page.evaluate(()=>access705entry.email),'local@example.test');
  assert.equal(await page.evaluate(()=>AmalonaWeb.encrypted()),true);
  await setPin('482716');
  await accountSettings();await page.locator('#access706profile').click();
  const recovery=await page.locator('dialog input[readonly]').inputValue();
  await page.locator('dialog input[name=saved]').check();
  await page.locator('dialog[open] button[type=submit]').click();
  await page.waitForFunction(()=>!!access701cache.recovery706&&!document.querySelector('#dlg').open);
  await locked();await page.getByRole('button',{name:'نسيت رمز الدخول؟',exact:true}).click();
  await page.locator('#access706reset input[name=code]').fill('00000000-00000000-00000000-00000000');
  await page.locator('#access706reset input[name=pinNew]').fill('739182');await page.locator('#access706reset input[name=repeatNew]').fill('739182');
  await page.locator('#access706reset button[type=submit]').click();await page.waitForFunction(()=>document.querySelector('#access701message')?.textContent.includes('غير صحيح'));
  await page.locator('#access706reset input[name=code]').fill(recovery);
  await page.locator('#access706reset button[type=submit]').click();await page.waitForFunction(()=>!access701cache.recovery706&&access701state()==='pin');
  await openPin('739182');
  await page.evaluate(()=>{db.settings.name='Independent synthetic workspace';if(!persist())throw Error('save local failed')});
  const local=await page.evaluate(()=>access705entry.id);
  assert.equal(await page.evaluate(()=>{try{access705restoreCheck(blank());return true}catch{return false}}),false);
  assert.equal(await page.evaluate(()=>Object.hasOwn(access705exportDB(),'workspace705Access')),false);
  await locked();await pick('old@example.test');
  await page.waitForSelector('#access701gate');await makeOwner('old-owner','old@example.test');await openPin('527194');
  assert.equal(await page.evaluate(()=>db.settings.name),'Original synthetic institution');
  await locked();await pick('local@example.test — محلي');
  await unlockPassword();await page.waitForFunction(()=>access701state()==='pin');
  await page.locator('#access701gate input[name=pin]').fill('527194');await page.locator('#access701gate button[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('#access701message')?.textContent.includes('غير صحيح'));
  await openPin('739182');assert.equal(await page.evaluate(()=>db.settings.name),'Independent synthetic workspace');
  assert.equal(await page.evaluate(()=>access705entry.id),local);
  await accountSettings();await page.getByText('إنشاء حساب جديد',{exact:true}).click();await page.getByRole('button',{name:'العمل المؤسسي',exact:true}).click();await createPassword();await page.waitForFunction(()=>access701state()==='enrollment');
  assert.equal(await page.evaluate(()=>db.families.length),0);
  await page.evaluate(()=>{
   cloud663ready=true;cloud663auth={currentUser:null};window.selectedTestUid='old-owner';
   cloud663sdk={GoogleAuthProvider:class{setCustomParameters(){}},signInWithPopup:async()=>({user:{uid:window.selectedTestUid,email:window.selectedTestUid+'@example.test',emailVerified:true}}),signOut:async()=>{cloud663auth.currentUser=null}};
   hub668refresh=async()=>{if(access705entry.kind==='institutional'){access701record(cloud663user.uid,null,true);access701screen(true)}};
   access701lastCheck=Date.now();
  });
  await page.getByRole('button',{name:'متابعة باستخدام Google',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#access701message')?.textContent.includes('محفوظ بالفعل'));
  assert.equal(await page.evaluate(()=>access701state()),'enrollment');
  await page.evaluate(()=>{window.selectedTestUid='another-owner'});
  await page.getByRole('button',{name:'متابعة باستخدام Google',exact:true}).click();
  await page.waitForFunction(()=>access701state()==='setup');
  assert.equal(await page.evaluate(()=>access705entry.uid),'another-owner');
  await setPin('753918');
  assert.equal(await page.evaluate(()=>db.settings.name),'مؤسسة آمالنا الاجتماعية التنموية');
  await page.evaluate(()=>{cloud663user={uid:'old-owner'};access701screen(true)});
  assert.equal(await page.evaluate(()=>access701state()),'wrong');
  assert.equal(await page.evaluate(()=>document.querySelector('.layout').inert),true);assert.equal(await page.locator('#access701gate #access706create').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Workspace UI: independent mode, encrypted restart, distinct PINs, legacy recovery, explicit enrollment and mismatched-account denial passed.');
 }finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1;server.close()});
