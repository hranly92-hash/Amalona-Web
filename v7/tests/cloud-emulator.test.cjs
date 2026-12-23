'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{randomBytes}=require('node:crypto'),{chromium}=require('playwright');
const root=path.resolve('dist-v7-emulator');
const server=http.createServer((req,res)=>{
 const p=path.resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/,'')||'index.html');
 if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':/\.(m?js)$/.test(p)?'application/javascript':'application/octet-stream'});fs.createReadStream(p).pipe(res);
});
(async()=>{if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8180'&&process.env.FIRESTORE_EMULATOR_HOST!=='localhost:8180')throw Error('Refusing non-emulator test');await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
 await context.route('**/*',route=>{const u=new URL(route.request().url());return u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname)?route.continue():route.abort()});
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error('browser:',e.message)});
 const url='http://127.0.0.1:'+server.address().port,tag=randomBytes(6).toString('hex'),owner='owner-'+tag,staff='staff-'+tag;
 await p.goto(url);await p.waitForFunction(()=>!!window.AmalonaV7EmulatorTest);await p.locator("[data-v7-emulator-banner]").waitFor({state:"attached"});await p.getByRole('button',{name:'لدي حساب سابق',exact:true}).click();
 await p.locator('[name=pin]').fill('482716');await p.locator('[name=repeat]').fill('482716');await p.locator('#access701gate button[type=submit]').click();await p.waitForFunction(()=>access701state()==='active');
 const panel=p.locator('[data-v7-institutions]');await panel.waitFor();await panel.getByRole('button',{name:'ربط حساب Google'}).waitFor();
 const identity=await p.evaluate(id=>AmalonaV7EmulatorTest.signInSynthetic(id),owner);assert.equal(identity.emailVerified,true);assert.equal(identity.provider,'google.com');
 await panel.getByText('البريد المؤكد: '+owner+'@example.test').waitFor();
 await panel.locator('input[name=name]').first().fill('مؤسسة اختبار أ');await panel.getByRole('button',{name:'إنشاء مؤسسة',exact:true}).click();await panel.getByText('مؤسسة اختبار أ',{exact:true}).waitFor({timeout:30000});
 const connection=await p.evaluate(()=>AmalonaV7TestCloud.checkConnection());assert.deepEqual(connection,{available:true,mode:'emulator'});
 const ids=await p.evaluate(async()=>{
  const api=AmalonaV7TestCloud,op=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
  const a=(await api.listMemberships()).find(x=>x.name==='مؤسسة اختبار أ').institutionId,b=(await api.create({name:'مؤسسة اختبار ب',operationId:op()})).institutionId;
  for(const [institutionId,suffix] of [[a,'أ'],[b,'ب']]){
   await api.saveRecord({institutionId,collection:'areas',id:'a',expectedRevision:0,record:{name:'حارة '+suffix},operationId:op()});
   await api.saveRecord({institutionId,collection:'families',id:'f',expectedRevision:0,record:{name:'أسرة '+suffix,areaId:'a',active:true,count:2,orphans:0,widows:0},operationId:op()});
  }
  return {a,b,aFamilies:(await api.listRecords(await api.getScope(a),'families')).records.map(x=>x.name),bFamilies:(await api.listRecords(await api.getScope(b),'families')).records.map(x=>x.name)};
 });
 assert.deepEqual(ids.aFamilies,['أسرة أ']);assert.deepEqual(ids.bFamilies,['أسرة ب']);console.log('Two institutions created through actual SDK and callable functions; records isolated.');
 await panel.getByRole('button',{name:'تحديث القائمة',exact:true}).click();await panel.getByText('مؤسسة اختبار ب',{exact:true}).waitFor();
 const card=name=>panel.locator('section.panel').filter({has:p.getByText(name,{exact:true})});
 await card('مؤسسة اختبار أ').getByRole('button',{name:'فتح مساحة المؤسسة'}).click();await panel.getByText(/أسرة أ/).waitFor();assert.equal(await panel.getByText(/أسرة ب/).count(),0);await panel.getByRole('button',{name:'العودة إلى مؤسساتي'}).click();
 const member=await p.evaluate(id=>AmalonaV7EmulatorTest.signInSynthetic(id),staff);assert.equal(member.provider,'google.com');
 await panel.getByText('البريد المؤكد: '+staff+'@example.test').waitFor();assert.equal(await panel.getByText('مؤسسة اختبار أ',{exact:true}).count(),0);
 const rejected=await p.evaluate(async a=>{const api=AmalonaV7TestCloud;try{await api.getScope(a);return 'accepted'}catch(e){return e.code}},ids.a);assert.equal(rejected,'functions/permission-denied');
 await panel.locator('input[name=institutionId]').fill(ids.a);await panel.locator('input[name=name]').last().fill('مندوب تجريبي');await panel.getByRole('button',{name:'إرسال الطلب',exact:true}).click();await panel.getByText(/بانتظار الاعتماد/).waitFor();
 await p.evaluate(id=>AmalonaV7EmulatorTest.signInSynthetic(id),owner);await panel.getByText('البريد المؤكد: '+owner+'@example.test').waitFor();
 await card('مؤسسة اختبار أ').getByRole('button',{name:'طلبات الانضمام والأعضاء'}).click();await panel.getByText('مندوب تجريبي',{exact:true}).waitFor();await panel.getByRole('button',{name:'اعتماد',exact:true}).click();await panel.getByRole('button',{name:'إيقاف',exact:true}).waitFor();
 await p.evaluate(async ({a,uid})=>{await AmalonaV7TestCloud.assignArea({institutionId:a,uid,areaId:'a',startsAt:Date.now()-1000,endsAt:Date.now()+86400000,operationId:crypto.randomUUID().replace(/-/g,'')})},{a:ids.a,uid:member.uid});
 const result=await p.evaluate(async ({a,b,staff})=>{
  await AmalonaV7EmulatorTest.signInSynthetic(staff);const api=AmalonaV7TestCloud,scope=await api.getScope(a);let permission;try{await api.getScope(b);permission='accepted'}catch(e){permission=e.code}
  const raw=await fetch('http://127.0.0.1:5101/demo-amalona-v7/us-central1/v7GetInstitutionScope',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+await AmalonaV7EmulatorTest.token()},body:JSON.stringify({data:{institutionId:a}})});
  return {assigned:scope.assigned,role:scope.role,families:(await api.listRecords(scope,'families')).records.map(x=>x.name),permission,withoutAppCheck:raw.status};
 },{...ids,staff});assert.deepEqual(result,{assigned:true,role:'delegate',families:['أسرة أ'],permission:'functions/permission-denied',withoutAppCheck:401});console.log('Verified delegation, server-side isolation, and rejection of requests without App Check.');
 const pushResult=await p.evaluate(async()=>{const token='synthetic_device_token_abcdef1234567890';const reg=await AmalonaV7TestCloud.registerPush({token});const removed=await AmalonaV7TestCloud.unregisterPush({token});return{registered:reg.registered,removed:removed.registered}});assert.deepEqual(pushResult,{registered:true,removed:false});console.log('Real callable push device registration/unregistration passed; external delivery disabled in emulator.');
 await p.evaluate(id=>AmalonaV7EmulatorTest.signInSynthetic(id),owner);await panel.getByText('البريد المؤكد: '+owner+'@example.test').waitFor();
 await p.evaluate(async({a,uid})=>{await AmalonaV7TestCloud.decide({institutionId:a,uid,decision:'revoke',operationId:crypto.randomUUID().replace(/-/g,'')})},{a:ids.a,uid:member.uid});
 const revoked=await p.evaluate(async({a,staff})=>{await AmalonaV7EmulatorTest.signInSynthetic(staff);try{await AmalonaV7TestCloud.getScope(a);return 'accepted'}catch(e){return e.code}},{a:ids.a,staff});assert.equal(revoked,'functions/permission-denied');
 await p.evaluate(()=>AmalonaV7EmulatorTest.signInAnonymous());await panel.getByRole('button',{name:'ربط حساب Google'}).waitFor();assert.equal(await p.evaluate(()=>AmalonaV7TestCloud.currentUser()),null);assert.deepEqual(errors,[]);
 await context.close();console.log('V7 browser + Firebase Auth, Functions and Firestore emulator end-to-end passed.');
 }finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
