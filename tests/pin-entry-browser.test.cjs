const chromium=require('playwright')[process.env.AMALONA_BROWSER==='webkit'?'webkit':'chromium'],assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve('dist');
const server=http.createServer((req,res)=>{
 const p=path.resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/,'')||'index.html');
 if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'application/javascript':p.endsWith('.mjs')?'application/javascript':'application/octet-stream'});
 if(p.endsWith('/index.html')){
  let s=fs.readFileSync(p,'utf8');
  const gate="if(!cloud663supported)return; // localhost smoke tests and standalone unsupported hosts remain separate from institutional deployment";
  const enabled="const access705enabled=!!window.AmalonaNative?.workspaceId||";
  assert.ok(s.includes(gate)&&s.includes(enabled));
  s=s.replace(gate,'/* local test gate */').replace(enabled,'const access705enabled=true||');
  if(new URL(req.url,'http://localhost').searchParams.has('startupFault'))s=s.replace("const access705enabled=", "throw Error('synthetic startup failure');const access705enabled=");
  return res.end(s)
 }fs.createReadStream(p).pipe(res)
});
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true});
 try{
 // Fresh installation: no Google or account-selection step before local access.
 const freshCtx=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});
 const fp=await freshCtx.newPage(),freshErrors=[];fp.on('pageerror',e=>freshErrors.push(e.message));
 const freshUrl='http://127.0.0.1:'+server.address().port;
 await fp.goto(freshUrl);await fp.waitForFunction(()=>access705local()&&access701state()==='setup');
 if(process.env.STAFF_ROLES_CANDIDATE==='1'){
 assert.equal(await fp.locator('#access701gate.q75entry .q75slots').count(),2);
 assert.equal(await fp.locator('#access701gate.q75entry .q75slots span').count(),12);
 assert.ok(!(await fp.locator('#access701gate').innerText()).includes('إعداد وبرمجة'));
 assert.equal(await fp.locator('#q75update').count(),1);
 assert.equal(await fp.locator('#q92support').count(),1);
 }
 assert.equal(await fp.locator('#access701gate input[name=repeat]').count(),1);
 assert.ok(!(await fp.locator('#access701controls').innerText()).includes('Google'));
 await fp.locator('[name=pin]').fill('482716');await fp.locator('[name=repeat]').fill('482716');await fp.locator('#access701gate button[type=submit]').click();
 await fp.waitForFunction(()=>access701state()==='active');
 assert.ok(await fp.evaluate(()=>AmalonaWeb.encrypted()));
 await fp.evaluate(()=>{db.settings.name='Synthetic fresh local';if(!persist())throw Error('save failed')});
 await fp.evaluate(()=>AmalonaWeb.finishWrites());
 await fp.reload();await fp.waitForFunction(()=>access701state()==='pin');
 if(process.env.STAFF_ROLES_CANDIDATE==='1'){
 assert.equal(await fp.locator('#access701gate.q75entry .q75slots span').count(),6);
 assert.equal(await fp.locator('#access701controls .access707picker').count(),0);
 assert.ok(!(await fp.locator('#access701gate').innerText()).includes('إعداد وبرمجة'));
 assert.equal(await fp.locator('#access701gate [data-q89-users] summary').count(),1);
 assert.ok(await fp.evaluate(()=>{const g=document.querySelector('#access701gate'),d=g.querySelector('.q92-account'),f=g.querySelector('form'),b=d.getBoundingClientRect(),c=f.getBoundingClientRect();return b.bottom<=c.top&&g.scrollWidth<=g.clientWidth+1}));
 }
 await fp.locator('[name=pin]').fill('482716');
 if(process.env.STAFF_ROLES_CANDIDATE!=='1')await fp.locator('#access701gate button[type=submit]').click();
 await fp.waitForFunction(()=>access701state()==='active');
 assert.equal(await fp.evaluate(()=>db.settings.name),'Synthetic fresh local');
 await fp.evaluate(()=>{view='settings';simple686group='';render()});
 if(process.env.STAFF_ROLES_CANDIDATE==='1'){
  const snapshot=await fp.evaluate(()=>JSON.stringify(db)),pw='synthetic-verified-backup-test';
  const file=await fp.evaluate(p=>backup675seal(JSON.stringify({format:'amalona-database-backup-v1',created:'2026-12-19',database:access705exportDB()}),p),pw);
  await fp.locator('[data-simple686="group:backup"]').click();
  await fp.locator('#q93backupinspect').click();
  await fp.locator('#q93backupfile').setInputFiles({name:'synthetic.amalonabackup',mimeType:'application/octet-stream',buffer:Buffer.from(file)});
  await fp.locator('#modalForm input[name=password]').fill(pw);
  await fp.locator('#modalSave').click();
  await fp.getByText('تم فحص النسخة بنجاح',{exact:true}).waitFor();
  assert.equal(await fp.evaluate(()=>JSON.stringify(db)),snapshot);
  await fp.locator('#closeDlg').click();
  await fp.evaluate(()=>{view='settings';simple686group='';render()});
  console.log('V6.5.93 encrypted backup inspection does not modify active data');
 }
 await fp.locator('[data-simple686="group:account"]').click();
 await fp.waitForSelector('#pin65account');
 if(process.env.STAFF_ROLES_CANDIDATE==='1'){
  assert.equal(await fp.locator('#q79idleLock').inputValue(),'5');
  await fp.locator('#q79idleLock').selectOption('15');
  assert.deepEqual(await fp.evaluate(()=>{const t=Date.now();access701lastUse=t;return [q79lockMinutes(),q79idleExpired(t+14*60000),q79idleExpired(t+15*60000)]}),[15,false,true]);
  await fp.locator('#q79idleLock').selectOption('0');
  assert.equal(await fp.evaluate(()=>q79idleExpired(Date.now()+86400000)),false);
  await fp.evaluate(()=>AmalonaWeb.finishWrites());await fp.reload();await fp.waitForFunction(()=>access701state()==='pin');
  await fp.locator('[name=pin]').fill('482716');await fp.locator('#access701gate button[type=submit]').click();await fp.waitForFunction(()=>access701state()==='active');
  await fp.evaluate(()=>{view='settings';simple686group='';render()});await fp.locator('[data-simple686="group:account"]').click();await fp.waitForSelector('#q79idleLock');
  assert.equal(await fp.locator('#q79idleLock').inputValue(),'0');
  await fp.locator('#q79idleLock').selectOption('5');
  console.log('ACCOUNT IDLE LOCK CHOICES AND REOPEN PIN PASSED');
 }
 assert.ok(await fp.locator('#pin65account').isEnabled());

 // Shared phone: from the locked first profile, open a separate enrollment.
 if(process.env.STAFF_ROLES_CANDIDATE==='1'){
  await fp.evaluate(()=>{access701unlocked='';access701screen(true)});
  await fp.waitForFunction(()=>access701state()==='pin');
  const original=await fp.evaluate(()=>access705entry.id);
  await fp.locator('#access701gate [data-q89-users] summary').click();
  assert.equal(await fp.locator('#access701gate [data-q89-workspace]:disabled').count(),1);
  fp.once('dialog',d=>d.accept());
  await fp.locator('#access701gate [data-q89-add]').click();
  await fp.waitForFunction(id=>access705entry?.id!==id&&access705entry?.kind==='enrollment'&&document.querySelector('#access701gate input[name=repeat]'),original);
  assert.equal(await fp.evaluate(()=>db.families.length),0);
  assert.equal(await fp.evaluate(()=>!!access701cache.pin),false);
  assert.equal(await fp.evaluate(()=>q89shared()),true);
  assert.equal(await fp.evaluate(()=>access701bioAvailable()),false);
  await fp.locator('[name=pin]').fill('731829');
  await fp.locator('[name=repeat]').fill('731829');
  await fp.locator('#access701gate button[type=submit]').click();
  await fp.waitForFunction(()=>pin65stageOpen);
  // Simulate the verified Google result and server grant without live personal data.
  await fp.evaluate(()=>{
   const uid='shared-device-delegate',email='second@example.test',t=Date.now();
   cloud663user={uid,email,emailVerified:true};access705entry=access705dir.claim(access705entry.id,uid,email);
   hub668refresh=async()=>{};access701lastCheck=t;
   access701record(uid,{name:'مندوب اختبار',role:'delegate',areaId:'second-area',active:true,operationMode:'active',startsAt:{toMillis:()=>t-1000},endsAt:{toMillis:()=>t+86400000}});
   access701screen(true);
  });
  await fp.waitForFunction(()=>access701state()==='pin');
  assert.ok((await fp.locator('#access701gate [data-q89-users] summary').innerText()).includes('مندوب اختبار'));
  await fp.locator('[name=pin]').fill('482716');
  await fp.waitForFunction(()=>document.querySelector('#access701message')?.textContent.includes('غير صحيح'));
  assert.equal(await fp.evaluate(()=>access701cache.attempts),1);
  await fp.locator('[name=pin]').fill('731829');
  await fp.locator('#access701gate button[type=submit]').click();
  await fp.waitForFunction(()=>access701state()==='onboard');
  assert.equal(await fp.evaluate(()=>access701cache.bound),'shared-device-delegate');
  assert.equal(await fp.evaluate(()=>db.families.length),0);
  await fp.locator('#access701gate [data-q89-users] summary').click();
  await fp.locator('#access701gate [data-q89-workspace="'+original+'"]').click();
  await fp.waitForFunction(id=>access705entry?.id===id&&access701state()==='pin',original);
  await fp.locator('[name=pin]').fill('482716');
  await fp.locator('#access701gate button[type=submit]').click();
  await fp.waitForFunction(()=>access701state()==='active');
  assert.equal(await fp.evaluate(()=>db.settings.name),'Synthetic fresh local');
  await fp.evaluate(()=>{view='settings';simple686group='';render()});await fp.locator('[data-simple686="group:account"]').click();
  await fp.waitForFunction(()=>document.querySelector('[data-q92-manage]'));
  const other=await fp.evaluate(()=>q89entries().find(e=>e.id!==access705entry.id&&e.kind==='institutional').id);
  fp.once('dialog',d=>d.accept());await fp.getByText('إدارة الحسابات المحفوظة على الجهاز',{exact:true}).click();await fp.locator('[data-q92-manage="'+other+'"]').click();
  assert.ok(await fp.evaluate(id=>q92hidden().has(id)&&q89shared()&&q89entries().some(e=>e.id===id),other));
  await fp.evaluate(()=>{access701unlocked='';access701screen(true)});
  assert.equal(await fp.locator('#access701gate [data-q89-workspace="'+other+'"]').count(),0);
  await fp.locator('[name=pin]').fill('482716');await fp.waitForFunction(()=>access701state()==='active');
  await fp.evaluate(()=>{view='settings';simple686group='';render()});await fp.locator('[data-simple686="group:account"]').click();
  await fp.waitForFunction(()=>document.querySelector('[data-q92-manage]'));
  await fp.getByText('إدارة الحسابات المحفوظة على الجهاز',{exact:true}).click();await fp.locator('[data-q92-manage="'+other+'"]').click();
  assert.ok(await fp.evaluate(id=>!q92hidden().has(id)&&q89shared()&&q89entries().some(e=>e.id===id),other));
 }
 assert.deepEqual(freshErrors,[]);
 await freshCtx.close();
 const faultCtx=await browser.newContext({serviceWorkers:'block'}),faultPage=await faultCtx.newPage();
 await faultPage.goto(freshUrl+'/?startupFault=1');await faultPage.waitForSelector('#q73startupRecovery');
 assert.ok(await faultPage.evaluate(()=>document.querySelector('.layout').inert));
 assert.ok(await faultPage.getByRole('button',{name:'إعادة المحاولة',exact:true}).isVisible());
 assert.ok(await faultPage.getByRole('button',{name:'التحقق من التحديثات',exact:true}).isVisible());
 await faultCtx.close();
 // Existing unclaimed installations may still have earlier access metadata.
 const prior=async ctx=>ctx.addInitScript(()=>{if(location.protocol==='http:'&&!localStorage.getItem('amalona.fresh.access701.v1'))localStorage.setItem('amalona.fresh.access701.v1','{}')});
 if(process.env.STAFF_ROLES_CANDIDATE==='1'){
  const staffCtx=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});await prior(staffCtx);
  const sp=await staffCtx.newPage(),staffErrors=[];sp.on('pageerror',e=>staffErrors.push(e.message));
  await sp.goto(freshUrl);await sp.waitForSelector('#access701gate input[name=repeat]');
  await sp.locator('[name=pin]').fill('527184');await sp.locator('[name=repeat]').fill('527184');await sp.locator('#access701gate button[type=submit]').click();
  await sp.waitForFunction(()=>pin65stageOpen);
  await sp.evaluate(()=>{
   const t=Date.now(),uid='synthetic-staff';
   cloud663user={uid,email:'synthetic@example.test',emailVerified:true};hub668refresh=async()=>{};access701lastCheck=Date.now();
   access701record(uid,{role:'assistant',roles:['assistant','accountant'],areaId:'',active:true,operationMode:'active',startsAt:{toMillis:()=>t-1000},endsAt:{toMillis:()=>t+86400000}});
   access701screen(true);
  });
  await sp.waitForFunction(()=>access701state()==='pin');
  assert.equal(await sp.locator('[data-q74]').count(),0);
  await sp.locator('[name=pin]').fill('527184');await sp.locator('#access701gate button[type=submit]').click();
  await sp.waitForFunction(()=>access701state()==='staff-active');
  await sp.getByRole('button',{name:'الحسابات والطلبات والتكليفات',exact:true}).waitFor();
  await sp.getByRole('button',{name:'عرض ملخص كشوف الصرف',exact:true}).waitFor();
  await sp.getByRole('button',{name:'المالية المشتركة — القبض والصرف والموازنات',exact:true}).waitFor();
  const unit=await sp.evaluate(()=>{
   const invalid=fn=>{try{fn();return false}catch{return true}};
   const good=q74ledgerInput({kind:'receipt',date:'2026-12-16',currency:'YER',amount:'١٢٥٫٥٠',category:'اختبار'});
   const badDate=invalid(()=>q74ledgerInput({kind:'receipt',date:'2026-02-30',currency:'YER',amount:'1',category:'اختبار'}));
   const badAmount=['-1','0','1.234','1e4','10000000000'].every(x=>invalid(()=>q74ledgerAmount(x)));
   const member=q74memberInput({name:'Synthetic',role:'researcher',role_accountant:'yes',areaId:'a',start:'2026-12-16',end:'2027-01-16',mode:'active',draftLimit:'10',cap_exchange:'yes'},[{id:'a'}],null);
   const noArea=invalid(()=>q74memberInput({name:'Synthetic',role:'researcher',areaId:'bad',start:'2026-12-16',end:'2027-01-16',mode:'active'},[{id:'a'}],null));
   return {amount:good.amount,badDate,badAmount,roles:member.roles,noArea};
  });
  assert.deepEqual(unit,{amount:12550,badDate:true,badAmount:true,roles:['researcher','accountant'],noArea:true});
  const finance=await sp.evaluate(()=>{
   const rows=[{state:'posted',kind:'receipt',currency:'YER',amount:10000},{state:'posted',kind:'payment',currency:'YER',amount:2500},{state:'posted',kind:'budget',currency:'SAR',amount:1500},{state:'draft',kind:'receipt',currency:'YER',amount:99999}];
   return {ok:q80ledgerTotals(rows,true),partial:q80ledgerTotals(rows,false).complete,invalid:q80ledgerTotals([...rows,{state:'posted',kind:'receipt',currency:'YER',amount:-1}],true).complete};
  });
  assert.deepEqual(finance,{ok:{complete:true,reason:'',totals:[['YER',{receipt:10000,payment:2500,budget:0}],['SAR',{receipt:0,payment:0,budget:1500}]]},partial:false,invalid:false});
  assert.deepEqual(await sp.evaluate(()=>q80ledgerTotals(Array.from({length:3000},()=>({state:'posted',kind:'receipt',currency:'YER',amount:125})),true).totals),[['YER',{receipt:375000,payment:0,budget:0}]]);
  assert.deepEqual(await sp.evaluate(async()=>{
   const docs=Array.from({length:5001},(_,i)=>({id:'r'+String(i).padStart(5,'0'),data:()=>({state:'posted',kind:'receipt',currency:'YER',amount:100})}));
   const sdk={collection:()=>({}),documentId:()=> '__name__',orderBy:()=>({}),limit:n=>({n}),startAfter:id=>({id}),query:(_c,...o)=>({limit:o.find(x=>x.n).n,after:o.find(x=>x.id)?.id||''}),getDocsFromServer:async q=>({docs:docs.filter(d=>d.id>q.after).slice(0,q.limit)})};
   let rows=[],cursor='',complete=false,batches=0;while(!complete){const b=await q82ledgerBatch(sdk,{},cursor);rows.push(...b.rows);cursor=b.cursor;complete=b.complete;batches++;if(batches>20)throw Error('cursor loop')}
   return [rows.length,new Set(rows.map(r=>r.id)).size,batches,q80ledgerTotals(rows,complete).totals[0][1].receipt];
  }),[5001,5001,11,500100]);

  assert.ok(await sp.evaluate(()=>document.querySelector('.layout').inert&&q74auth().assistant&&!q74auth().owner));
  assert.ok(await sp.evaluate(()=>{try{doAction('addFamily');return false}catch{return true}}));
  assert.deepEqual(await sp.evaluate(()=>q74roles({role:'researcher',roles:['researcher','accountant']})),['researcher','accountant']);
  assert.deepEqual(await sp.evaluate(()=>q74roles({role:'assistant',roles:['assistant','researcher']})),[]);
  await sp.evaluate(()=>{
   const t=Date.now();access701record(cloud663user.uid,{role:'assistant',roles:['assistant','accountant'],areaId:'',active:false,operationMode:'stopped',startsAt:{toMillis:()=>t-1000},endsAt:{toMillis:()=>t+86400000}});access701screen(true);
  });
  await sp.waitForFunction(()=>access701state()==='stopped'&&q74auth()===null);
  assert.equal(await sp.locator('[data-q74]').count(),0);
  assert.deepEqual(staffErrors,[]);
  await staffCtx.close();console.log('STAFF PIN GATE AND ROLE REVOCATION PASSED');
 }
 if(process.env.STAFF_ROLES_CANDIDATE==='1'){
  const oc=await browser.newContext({serviceWorkers:'block'});await prior(oc);const op=await oc.newPage();
  await op.goto(freshUrl);await op.waitForSelector('#access701gate input[name=pin]');
  const result=await op.evaluate(async()=>{
   const who='synthetic-owner',t=Date.now();cloud663user={uid:who,email:'owner@example.test',emailVerified:true};
   gov664identity=who;gov664record={ownerUid:who};access701record(who,null,true);
   const checked=access701cache.grant.checked;let code='unavailable',memberReads=0;
   gov664connect=async()=> 'root';gov664sdk={getDocFromServer:async p=>{if(p==='root'){const e=Error(code);e.code=code;throw e}memberReads++;return {exists:()=>false}},doc:(...p)=>p.join('/'),collection:(...p)=>p.join('/'),getDocsFromServer:async()=>({docs:[]}),writeBatch:()=>({set(){},commit:async()=>{throw Error('denied')}})};
   await gov664refresh();await mem665load();
   const transient=gov664record?.ownerUid===who&&access701cache.grant.role==='owner'&&access701cache.grant.checked===checked&&access701fresh;
   code='permission-denied';await gov664refresh();await mem665load();
   const revoked=!gov664record&&access701cache.grant.mode==='stopped'&&memberReads===1;
   return {transient,revoked};
  });
  assert.deepEqual(result,{transient:true,revoked:true});
  assert.equal(await op.evaluate(()=>q86areaName('  حَارة   الوحدة ')===q86areaName('حارة الوحدة')),true);
  assert.deepEqual(await op.evaluate(()=>{
   const c={oldArea:'old',newArea:'new',name:'حارة الوحدة',count:3},fingerprint='synthetic-proof',t=Date.now();
   const r={...c,fingerprint,state:'pending'};
   const approved={...r,state:'approved',approvedAt:{toMillis:()=>t-1000}};
   return [q90repairStatus(r,c,fingerprint,t),q90repairStatus(approved,c,fingerprint,t),q90repairStatus({...approved,approvedAt:{toMillis:()=>t-86400000}},c,fingerprint,t),q90repairStatus(approved,c,'different-proof',t),q90repairStatus({...approved,newArea:'wrong'},c,fingerprint,t)]
  }),['pending','approved','none','none','none']);
  assert.deepEqual(await op.evaluate(async()=>{
   const d=blank(),g={role:'delegate',area:'new-area'};
   d.areas=[{id:'old-area',name:'Test area'}];d.exchange32={field:{id:'direct64-old-area',area:'old-area',direct64:true,base:{}},dispatches:[],receipts:[]};
   d.families=[{id:'f1',area:'old-area',name:'Original',number:1001,count:1,active:true,history:[]}];
   const old=x32bundle(d,'f1'),current=q86map(old,'old-area','new-area'),oldHash=await direct64Hash(old);
   d.directExchange64={baseline:{f1:{revision:1,hash:oldHash}},history:[],outbox:[]};d.families[0].name='Edited locally';
   const approval={state:'approved',oldArea:'old-area',newArea:'new-area',name:'Test area',count:1,fingerprint:await q86fingerprint(d),rows:[{id:'f1',revision:2,oldHash,hash:await direct64Hash(current),legacyHash:await x32hash(current)}]};
   const before=JSON.stringify(d),next=await q86plan(d,g,approval);
   const withAid=clone(d);withAid.stock=[{id:'s1',name:'Test',qty:2}];withAid.campaigns=[{id:'c1',stock:'s1',area:'old-area',qty:2,aid33:{quotas:{'old-area':2},plans:{},type:''},deliveries:[]}];
   withAid.work36=[{id:'t1',area:'old-area',staff:'',title:'Test',state:'جديدة',priority:'عادية',due:'',note:'',progress:'',events:[]}];
   const aux=q88aux(withAid,'old-area','new-area'),aidApproval={...approval,auxHash:await q88auxHash(aux)},aidBefore=JSON.stringify(withAid),aidNext=await q86plan(withAid,g,aidApproval);
   if(JSON.stringify(withAid)!==aidBefore||aidNext.campaigns[0].aid33.quotas['new-area']!==2||aidNext.work36[0].area!=='new-area'||aidNext.stock[0].qty!==2)throw Error('Ancillary repair failed');
   let badAux=false,pending=false;try{await q86plan(withAid,g,{...aidApproval,auxHash:'B'.repeat(43)+'='})}catch{badAux=true}
   withAid.directExchange64.history=[{status:'sent'}];try{await q86plan(withAid,g,aidApproval)}catch{pending=true}
   if(!badAux||!pending)throw Error('Unsafe ancillary repair was accepted');
   const rejected=async v=>{try{await q86plan(d,g,v);return false}catch{return true}};
   const fresh={...approval,mode:'refresh',nonce:'refresh-id',approvedBy:'owner',approvedAt:{toMillis:()=>Date.now()},rows:[],operations:['snapshot','aid','work'],refreshCount:1};
   const packet={protocol:4,area:'new-area',repairNonce:'refresh-id'},bundle=clone(current);bundle.family.id='f2';bundle.family.number=1002;
   const items=[{id:'snapshot',digest:'a'.repeat(64),payload:{...packet,kind:'snapshot',year:2026,years:['2026'],areaName:'Test area',areas:[{id:'new-area',name:'Test area'}],records:[{familyId:'f2',revision:1,bundle}]}},{id:'aid',digest:'b'.repeat(64),payload:{...packet,kind:'aid-allocation',aid:{campaigns:[],stock:[]}}},{id:'work',digest:'c'.repeat(64),payload:{...packet,kind:'work-allocation',work:[]}}];
   const refreshed=await q91buildRefresh(d,g,fresh,items);
   if(refreshed.families.length!==1||refreshed.families[0].id!=='f2'||JSON.stringify(d)!==before||!refreshed.q91refreshCutoff||!refreshed.directExchange64.received.snapshot)throw Error('Authoritative refresh failed');
   let incomplete=false;try{await q91buildRefresh(d,g,{...fresh,refreshCount:2},items)}catch{incomplete=true}if(!incomplete)throw Error('Incomplete snapshot accepted');
   const mismatch=await rejected({...approval,name:'Different'}),badHash=await rejected({...approval,rows:[{...approval.rows[0],oldHash:'B'.repeat(43)+'='}]});
   return [next.exchange32.field.area,next.families[0].name,next.directExchange64.baseline.f1.revision,JSON.stringify(d)===before,mismatch,badHash,q86name('  Test   area ')===q86name('test area')];
  }),['new-area','Edited locally',2,true,true,true,true]);
  assert.deepEqual(await op.evaluate(()=>{const areas=[{id:'old-id',name:'حارة'},{id:'new-id',name:'حارة'}];return [q85areaLookup(areas,'old-id'),q85areaLookup(areas,'missing')] }),[[{id:'old-id',name:'حارة'}],[]]);
  assert.deepEqual(await op.evaluate(()=>{
   const g={role:'delegate',area:'a'},d=blank();
   d.exchange32={field:{area:'a',direct64:true,base:{}}};
   d.families=[{id:'f1',area:'b'}];
   d.requests=[{id:'move1',fid:'f1',kind:'move',state:'approved',area:'a',before:{area:'a'},data:{area:'b'},reason:'approved move'}];
   d.directExchange64={baseline:{f1:{revision:1,hash:'A'.repeat(43)+'='}}};
   const allowed=access701scope(g,d),wrongArea=access701scope({...g,area:'c'},d),reason=q84scopeReason({...g,area:'c'},d);
   d.directExchange64.baseline.f1.needsRefresh=true;const unverified=access701scope(g,d);
   d.directExchange64.baseline.f1.needsRefresh=false;d.requests=[];const noMove=access701scope(g,d);
   return {allowed,wrongArea,reason,unverified,noMove};
  }),{allowed:true,wrongArea:false,reason:'different-area',unverified:false,noMove:false});await oc.close();console.log('OWNER TRANSIENT NETWORK ERROR AND CONFIRMED REVOCATION PASSED');
 }
 const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});await prior(ctx);
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const url='http://127.0.0.1:'+server.address().port;
 await page.goto(url);await page.waitForSelector('#access701gate input[name=pin]');
 assert.equal(await page.locator('#access701gate h2').textContent(),'أنشئ رمز الدخول');
 assert.ok(!(await page.locator('#access701controls').innerText()).includes('Google'));
 assert.equal(await page.evaluate(()=>document.querySelector('.layout').inert),true);
 await page.locator('[name=pin]').fill('527194');await page.locator('[name=repeat]').fill('527195');await page.locator('#access701controls button[type=submit]').click();
 await page.waitForFunction(()=>document.querySelector('#access701message')?.textContent.includes('مطابقته'));
 await page.locator('[name=repeat]').fill('527194');await page.locator('#access701controls button[type=submit]').click();
 await page.waitForFunction(()=>pin65stageOpen===true);
 assert.equal(await page.locator('#access701gate h2').textContent(),'إعدادات الحساب');
 assert.ok((await page.locator('#access701controls').innerText()).includes('Google'));
 assert.ok(await page.evaluate(()=>document.querySelector('.layout').inert));
 assert.ok(await page.evaluate(()=>{try{doAction('addFamily');return false}catch{return true}}));
 await page.reload();await page.waitForSelector('#access701gate input[name=pin]');
 assert.equal(await page.locator('#access701gate input[name=repeat]').count(),0);
 await page.locator('[name=pin]').fill('527195');await page.locator('#access701controls button[type=submit]').click();
 await page.waitForFunction(()=>document.querySelector('#access701message')?.textContent.includes('غير صحيح'));
 await page.locator('[name=pin]').fill('527194');await page.locator('#access701controls button[type=submit]').click();
 await page.waitForFunction(()=>pin65stageOpen);
 await page.evaluate(()=>{
  cloud663user={uid:'pin65-test-delegate',email:'synthetic@example.test',emailVerified:true};
  hub668refresh=async()=>{};access701lastCheck=Date.now();
  const t=Date.now();
  access701record(cloud663user.uid,{role:'delegate',areaId:'synthetic-area',active:true,operationMode:'active',startsAt:{toMillis:()=>t-1000},endsAt:{toMillis:()=>t+86400000}});
  access701screen(true)
 });
 assert.equal(await page.evaluate(()=>access701state()),'pin');
 assert.equal(await page.evaluate(()=>access701cache.pin.uid),'pin65-test-delegate');
 assert.equal(await page.evaluate(()=>pin65read()),null);
 await page.locator('#access701gate input[name=pin]').fill('527194');
 await page.locator('#access701gate button[type=submit]').click();
 await page.waitForFunction(()=>access701state()==='onboard');
 await page.evaluate(()=>{
 const t=Date.now();access701record(cloud663user.uid,{role:'delegate',areaId:'synthetic-area',active:false,operationMode:'stopped',startsAt:{toMillis:()=>t-1000},endsAt:{toMillis:()=>t+86400000}});access701screen(true)
 });
 assert.equal(await page.evaluate(()=>access701state()),'stopped');
 assert.equal(await page.evaluate(()=>pin65eligible()),false);
 assert.equal(await page.locator('#access701gate input[name=pin]').count(),0);
 assert.ok(await page.evaluate(()=>document.querySelector('.layout').inert));
 // A separate new installation can work locally without any cloud login.
 const localCtx=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});await prior(localCtx);
 const lp=await localCtx.newPage();lp.on('dialog',d=>{if(d.type()==='confirm')d.accept()});lp.on('pageerror',e=>errors.push(e.message));
 await lp.goto(url);await lp.waitForSelector('#access701gate input[name=pin]');
 await lp.locator('[name=pin]').fill('482716');await lp.locator('[name=repeat]').fill('482716');await lp.locator('#access701controls button[type=submit]').click();
 await lp.waitForFunction(()=>pin65stageOpen);
 await lp.getByRole('button',{name:'بدء العمل المستقل على هذا الجهاز',exact:true}).click();

 await lp.waitForFunction(()=>access705local()&&access701state()==='pin');
 assert.equal(await lp.locator('#access701gate input[name=repeat]').count(),0);
 await lp.locator('#access701gate input[name=pin]').fill('482716');await lp.locator('#access701gate button[type=submit]').click();
 await lp.waitForFunction(()=>access701state()==='active');
 await lp.evaluate(()=>{db.settings.name='Synthetic independent workspace';if(!persist())throw Error('save failed')});
 await lp.evaluate(()=>AmalonaWeb.finishWrites());
 await lp.reload();

 await lp.waitForFunction(()=>access701state()==='pin');
 await lp.locator('#access701gate input[name=pin]').fill('482716');await lp.locator('#access701gate button[type=submit]').click();
 await lp.waitForFunction(()=>access701state()==='active');
 assert.equal(await lp.evaluate(()=>db.settings.name),'Synthetic independent workspace');
 assert.equal(await lp.evaluate(()=>AmalonaWeb.encrypted()),true);
 assert.equal(await lp.locator('dialog[open]').count(),0);

 // Verify biometric cancellation, stale callback rejection and PIN fallback using a simulated native bridge.
 await lp.evaluate(()=>{access701saveCache({...access701cache,bio:{kind:'native',uid:access701cache.bound}});window.AmalonaNative.verifyLocalBiometric=token=>{window.testBioToken=token};access701unlocked='';access703autoOff=true;access701screen(true)});
 await lp.evaluate(()=>{window.bioOutcome='pending';void access701bioLogin().then(()=>window.bioOutcome='opened',()=>window.bioOutcome='rejected')});
 await lp.waitForFunction(()=>!!window.testBioToken);
 await lp.evaluate(()=>window.access701BiometricResult('wrong-token',true));
 assert.equal(await lp.evaluate(()=>access701state()),'pin');
 await lp.evaluate(()=>window.access701BiometricResult(window.testBioToken,false));
 await lp.waitForFunction(()=>window.bioOutcome==='rejected');
 assert.equal(await lp.evaluate(()=>access701state()),'pin');
 await lp.locator('#access701gate input[name=pin]').fill('482716');await lp.locator('#access701gate button[type=submit]').click();
 await lp.waitForFunction(()=>access701state()==='active');
 await lp.evaluate(()=>AmalonaWeb.finishWrites());
 // A damaged first-entry configuration must remain locked and offer a safe empty-workspace reset.
 const badCtx=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}});await prior(badCtx);
 const bp=await badCtx.newPage();bp.on('pageerror',e=>errors.push(e.message));bp.on('dialog',d=>d.accept());
 await bp.goto(url);await bp.waitForSelector('#access701gate input[name=pin]');
 await bp.evaluate(()=>localStorage.setItem(pin65key(),'{broken'));
 await bp.reload();await bp.waitForSelector('#q72recovery');
 assert.ok(await bp.evaluate(()=>document.querySelector('.layout').inert));
 assert.equal(await bp.evaluate(()=>localStorage.getItem(pin65key())),'{broken');
 await bp.getByRole('button',{name:'إعادة إنشاء رمز المساحة الفارغة'}).click();
 await bp.waitForSelector('#access701gate input[name=repeat]');
 assert.equal(await bp.evaluate(()=>localStorage.getItem(pin65key())),null);
 await bp.locator('[name=pin]').fill('381729');await bp.locator('[name=repeat]').fill('381729');await bp.locator('#access701controls button[type=submit]').click();
 await bp.waitForFunction(()=>pin65stageOpen);
 await bp.reload();await bp.waitForSelector('#access701gate input[name=pin]');
 for(let i=0;i<5;i++){
  await bp.locator('[name=pin]').fill('381728');await bp.locator('#access701controls button[type=submit]').click();
  await bp.waitForFunction(i=>{const v=pin65read();return !pin65busy&&(i===4?v.retryAt>Date.now():v.attempts===i+1)},i)
 }
 await bp.reload();await bp.waitForSelector('#access701gate input[name=pin]');
 await bp.locator('[name=pin]').fill('381729');await bp.locator('#access701controls button[type=submit]').click();
 await bp.waitForFunction(()=>document.querySelector('#access701message')?.textContent.includes('خمس دقائق'));
 assert.equal(await bp.evaluate(()=>pin65stageOpen),false);
 console.log('PIN retry cooldown persists across reload');
 await badCtx.close();
 console.log('Safe damaged entry recovery and simulated biometric cancellation passed');
 await localCtx.close();
 assert.deepEqual(errors,[]);
 console.log('PIN FIRST: SETUP, RELOAD, WRONG PIN, VERIFIED BINDING, REVOKED ACCESS PASSED');
 }finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1;server.close()});
