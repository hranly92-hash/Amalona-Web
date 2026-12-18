'use strict';
// Build the new edition separately from the previous institution.
// Use only with a clean app/browser profile. No deletion of old cloud documents.
const fs=require('node:fs');
const path='dist/index.html';
let html=fs.readFileSync(path,'utf8');
if(!html.includes('function direct64migrationPlan'))throw Error('Direct exchange candidate is not assembled');
const before=html;
html=html.replace(/(['"])institution\1\s*,\s*(['"])governance\2/g,(_m,q1,q2)=>q1+'institutionFresh'+q1+','+q2+'governance'+q2);
if(html===before)throw Error('Institution root not changed');
const marker="$('#roleBtn').onclick=null;$('#roleBtn').disabled=true;";
if(html.split(marker).length!==2)throw Error('Missing initialization marker');
const bootstrap=String.raw`
const freshOldGovernanceRefresh=gov664refresh;
gov664refresh=async function(){
 await freshOldGovernanceRefresh();
 if(!cloud663user||gov664record||access705local()||gov664busy)return;
 // Firestore permits initialization only for the verified current owner of
 // the previous institution. A delegate cannot create or claim this root.
 const who=cloud663user.uid;
 try{
  const ref=await gov664connect(),sdk=gov664sdk;
  const batch=sdk.writeBatch(gov664db);
  batch.set(ref,{ownerUid:who,pendingUid:'',revision:1,actorUid:who,action:'initialize-fresh',updatedAt:sdk.serverTimestamp()});
  await batch.commit();
  if(cloud663user?.uid===who)await freshOldGovernanceRefresh();
 }catch(e){/* Member access and joining remain governed by normal rules. */}
};
`;
html=html.replace(marker,()=>bootstrap+'\n'+marker);
// An existing installation must not accidentally load its previous local data.
for(const [oldKey,newKey] of [
 ['amalona.access701.v1','amalona.fresh.access701.v1'],
 ['amalona.notice695.seen','amalona.fresh.notice695.seen'],
 ['amalona_field_preferences_','amalona_fresh_field_preferences_'],
 ['amalona_free_preview_v5','amalona_fresh_preview_v1'],
 ['amalona-exchange-keys-v1','amalona-fresh-exchange-keys-v1']
])html=html.split(oldKey).join(newKey);
// The new edition has a different client session and visible release identifier.
html=html.replaceAll('amalona-cloud-pilot','amalona-fresh-cloud-v1').replaceAll('amalona.direct64.device','amalona.fresh.direct64.device').replaceAll('V6.5.63','V6.5.64');
if(process.env.PIN_ENTRY_CANDIDATE==='1'){
 const entry=fs.readFileSync('src/unified-pin-entry-candidate.js','utf8');
 html=html.replace(marker,()=>entry+'\n'+marker).replaceAll('V6.5.64','V6.5.65').replaceAll('6.5.63','6.5.65');
}
if(process.env.NOTIFICATIONS_CANDIDATE==='1'){
 const notice=fs.readFileSync('src/direct-notifications-candidate.js','utf8');
 html=html.replace(marker,()=>notice+'\n'+marker).replaceAll('6.5.65','6.5.67');
}
if(process.env.MESSAGES_CANDIDATE==='1'){
 if(process.env.NOTIFICATIONS_CANDIDATE!=='1'||process.env.PIN_ENTRY_CANDIDATE!=='1')throw Error('Correspondence requires notifications and PIN');
 const messages=fs.readFileSync('src/institution-messages.js','utf8');
 new (require('node:vm').Script)(messages);
 html=html.replace(marker,()=>messages+'\n'+marker).replaceAll('6.5.67','6.5.68');
}
if(process.env.REALTIME_CANDIDATE==='1'){
 if(process.env.MESSAGES_CANDIDATE!=='1')throw Error('Live messaging requires correspondence');
 const live=fs.readFileSync('src/institution-realtime.js','utf8');
 new (require('node:vm').Script)(live);
 html=html.replace(marker,()=>live+'\n'+marker).replaceAll('6.5.68','6.5.72');
}
if(process.env.REALTIME_CANDIDATE==='1'){
 const usage=fs.readFileSync('src/institution-usage.js','utf8');
 new (require('node:vm').Script)(usage);
 html=html.replace(marker,()=>usage+'\n'+marker);
}
if(process.env.REALTIME_CANDIDATE==='1'){
 const stable=fs.readFileSync('src/institution-stability.js','utf8');
 new (require('node:vm').Script)(stable);
 html=html.replace(marker,()=>stable+'\n'+marker);
 const oldPin="if(p.uid!==g.uid||await access701hash(pin,p.salt)!==p.hash){";
 if(html.split(oldPin).length!==2)throw Error('PIN validation marker missing');
 html=html.replace(oldPin,"const good=p.uid===g.uid&&await access701hash(pin,p.salt)===p.hash; if(access701state()!=='pin'||access701cache.grant?.uid!==g.uid||access701cache.pin!==p)throw Error('تغيرت الصلاحية؛ أعد المحاولة'); if(!good){");
 // Keep local lock checks; suspend redundant permission polling while hidden and use the existing automatic throttle.
 const oldPoll="if(navigator.onLine&&cloud663user&&!hub668busy&&Date.now()-access701lastCheck>=30000){access701lastCheck=Date.now();void hub668refresh().catch(()=>{})}";
 if(html.split(oldPoll).length!==2)throw Error('Permission polling marker missing');
 html=html.replace(oldPoll,"if(!document.hidden&&!access705local()&&navigator.onLine&&cloud663user&&!hub668busy&&Date.now()-access701lastCheck>=30000){access701lastCheck=Date.now();void hub668refresh(true).catch(()=>{})}");
 const startup="access701start();render();notice695start();session694start();";
 if(html.split(startup).length!==2)throw Error('Startup marker missing');
 html=html.replace(startup,'void q73begin();');
 // Independent early recovery remains available even if the primary script cannot execute.
 const body='<body class="a41waiting">';
 if(html.split(body).length!==2)throw Error('Startup body marker missing');
 const watchdog=String.raw`<script>
 (function(){
  var failed=false;
  function show(){
   if(failed||window.__amalonaBootReady)return;
   var visible=function(el){return el&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'&&el.textContent.trim()};
   if(visible(document.querySelector('#access701gate:not([hidden])'))||visible(document.querySelector('dialog[open]')))return;
   failed=true;
   var panel=document.createElement('section');
   panel.id='q73startupRecovery';panel.setAttribute('role','alert');panel.dir='rtl';
   panel.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#f6f7fa;display:grid;place-items:center;padding:20px;font:16px Tahoma,Arial,sans-serif;color:#242a36';
   var card=document.createElement('div');card.style.cssText='width:min(100%,360px);background:white;border:1px solid #e7e8ed;border-radius:18px;padding:22px;text-align:center;display:grid;gap:12px';
   card.innerHTML='<h2 style="color:#a91d63;margin:0">آمالنا</h2><h3>تعذر بدء التشغيل</h3><p>لم تُحذف بياناتك. أعد المحاولة أو تحقق من التحديثات دون حذف التطبيق.</p><button type="button">إعادة المحاولة</button><button type="button">التحقق من التحديثات</button><p role="status" aria-live="polite"></p>';
   var buttons=card.querySelectorAll('button'),status=card.lastElementChild;
   buttons[0].onclick=function(){location.reload()};
   buttons[1].onclick=async function(){try{
    if(window.AmalonaNative&&typeof window.AmalonaNative.checkAppUpdate==='function'){window.AmalonaNative.checkAppUpdate();return}
    var reg=await navigator.serviceWorker.getRegistration();if(!reg)throw Error('no worker');await reg.update();status.textContent='تم طلب التحديث. أعد فتح التطبيق.';
   }catch(e){status.textContent='تعذر التحقق من التحديث. أعد فتح رابط آمالنا الرسمي.'}};
   panel.append(card);
   for(var el of document.querySelectorAll('header,.layout,.appfoot,#f31nav')){el.inert=true;el.style.visibility='hidden'}
   document.body.append(panel)
  }
  window.__amalonaBootFailed=show;
  window.addEventListener('error',function(){if(!window.__amalonaBootReady)setTimeout(show,0)});
  window.addEventListener('unhandledrejection',function(){if(!window.__amalonaBootReady)setTimeout(show,0)});
  setTimeout(show,12000);
 })();
 </script>`;
 html=html.replace(body,()=>body+watchdog).replaceAll('6.5.72','6.5.73');
}

if(process.env.STAFF_ROLES_CANDIDATE==='1'){
 if(process.env.REALTIME_CANDIDATE!=='1')throw Error('Staff roles require the tested stability release');
 const staff=fs.readFileSync('src/institution-staff-roles.js','utf8');
 new (require('node:vm').Script)(staff);
 const swap=(from,to)=>{
  if(html.split(from).length!==2)throw Error('Staff role integration marker missing or ambiguous: '+from.slice(0,100));
  html=html.replace(from,()=>to)
 };
 // Base areaForm already uses q86areaName; no duplicate source rewrite.
 swap("name:'الحارة المسجلة — '+old.areaId","name:'الحارة السابقة (تحتاج مطابقة)'");
 swap("mem665save(uid,old,{name,role,areaId,","mem665save(uid,old,{name,role,roles:q74selected(v),areaId,");
 swap("tx.set(member,{name:v.name,role:v.role,areaId:","tx.set(member,{name:v.name,role:v.role,roles:v.roles||[v.role],areaId:");
 swap("h.textContent=d.name+' — '+(mem665roles[d.role]||d.role);","h.textContent=d.name+' — '+q74roles(d).map(r=>mem665roles[r]).join('، ');");
 swap("if(g.role==='owner')return !d.exchange32?.field;","if(g.role==='owner')return !d.exchange32?.field;\n if(q74staffOnly(g))return access701empty(d)&&d.seq===1000&&!d.requests.length&&!d.cash61?.length;");
 swap("role:owner?'owner':member?.role||'',area:","role:owner?'owner':member?.role||'',roles:owner?['owner']:q74roles(member),area:");
 swap("if(who&&g?.uid===who&&access701fresh&&access701policy(g)==='active'&&['assistant','accountant'].includes(g.role))return 'staff';","");
 swap("if(mode==='limited')return 'limited';\n return g.role!=='owner'","if(mode==='limited')return 'limited';\n if(q74staffOnly(g))return 'staff-active';\n return g.role!=='owner'");
 html=html.replace(marker,()=>staff+'\n'+marker);
 // Keep V6.5.73 in the independent recovery source history, but identify this candidate explicitly.
 const entryDesign=fs.readFileSync('src/unified-entry-design.js','utf8');
 new (require('node:vm').Script)(entryDesign);
 html=html.replace(marker,()=>entryDesign+'\n'+marker);
 const settings83=fs.readFileSync('src/settings-layout.js','utf8');
 new (require('node:vm').Script)(settings83);
 html=html.replace(marker,()=>settings83+'\n'+marker);
 const repair86=fs.readFileSync('src/area-repair.js','utf8');
 new (require('node:vm').Script)(repair86);
 html=html.replace(marker,()=>repair86+'\n'+marker);
 // Append settings to the existing navigation before role-based filtering runs.
 const navEnd='<span>التقارير</span></button></div><script src=';
 const navSettings='<button type="button" data-page="settings" aria-label="الإعدادات"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="m9 3-.8 2.5-2.4 1L3.3 6l-1 3 2.1 1.7v2.6L2.3 15l1 3 2.5-.5 2.4 1L9 21h6l.8-2.5 2.4-1 2.5.5 1-3-2.1-1.7v-2.6L21.7 9l-1-3-2.5.5-2.4-1L15 3z"/></svg><span>الإعدادات</span></button>';
 swap(navEnd,'<span>التقارير</span></button>'+navSettings+'</div><script src=');
 html=html.replace('</head>','<style>#f31nav:not([hidden]){grid-template-columns:none!important;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}#f31nav button[hidden]{display:none!important}</style></head>');
 // Scope the browser Firebase auth session to the workspace. Keep the legacy name
 // for the original database; newly isolated accounts verify Google once per device.
 const authName="const name='amalona-fresh-cloud-v1';";
 if(html.includes(authName))swap(authName,"const name=access705storageKey('amalona-fresh-cloud-v1');");
 // Preserve the verified owner during transient reads, never convert a network error into a stop.
 swap("async function gov664refresh(){","let q78govCheck={uid:'',status:'unknown'};\nasync function gov664refresh(){");
 swap("const uid=cloud663user.uid;gov664busy=true;gov664record=null;gov664message=","const uid=cloud663user.uid,prior=gov664record?.ownerUid===uid?gov664record:null;gov664busy=true;q78govCheck={uid,status:'checking'};gov664message=");
 swap("const d=snap.data();gov664record=d;if(d.ownerUid===uid","const d=snap.data();gov664record=d;q78govCheck={uid,status:d.ownerUid===uid?'owner':'nonowner'};if(d.ownerUid!==uid&&access701cache.grant?.role==='owner'&&access701cache.grant.uid===uid)access701fresh=false;if(d.ownerUid===uid");
 swap("}catch(e){gov664record=null;gov664message=e?.code==='permission-denied'?","}catch(e){if(cloud663user?.uid!==uid)return;const denied=e?.code==='permission-denied'||e?.message==='not-initialized';q78govCheck={uid,status:denied?'nonowner':'unknown'};gov664record=denied?null:prior;if(denied&&access701cache.grant?.role==='owner'&&access701cache.grant.uid===uid)access701fresh=false;gov664message=e?.code==='permission-denied'?");
 swap("if(!cloud663user||mem665busy)return;\n const uid=cloud663user.uid;mem665busy=true;","if(!cloud663user||mem665busy||gov664busy)return;\n const uid=cloud663user.uid;mem665busy=true;");
 swap("if(typeof access701record==='function')access701record(uid,snap.exists()?snap.data():null,false);","if(mem665owner()||gov664busy)return;\n    if(typeof access701record==='function'&&(access701cache.grant?.role!=='owner'||access701cache.grant.uid!==uid||(q78govCheck.uid===uid&&q78govCheck.status==='nonowner')))access701record(uid,snap.exists()?snap.data():null,false);");
 swap("if(!cloud663user||gov664record||access705local()||gov664busy)return;","if(!cloud663user||gov664record||access705local()||gov664busy||q78govCheck.status==='unknown')return;");
 // Do not clear a still-valid verified session solely because the network reconnects.
 swap("window.addEventListener('online',()=>{access701fresh=false;access701screen();access701lastCheck=0});","window.addEventListener('online',()=>{const g=access701cache.grant;if(!g||g.uid!==cloud663user?.uid||access701policy(g)!=='active')access701fresh=false;access701screen();access701lastCheck=0});");
 // Activity and idle policy remain independent of server authorization and expiry.
 swap("if(Date.now()-access701lastUse>=300000)access701unlocked='';","if(q79idleExpired())access701unlocked='';");
 swap("if(Date.now()-access701lastUse>=300000&&access701unlocked)","if(q79idleExpired())");
 swap("for(const type of ['pointerdown','keydown','touchstart'])document.addEventListener(type,()=>{access701lastUse=Date.now()},{passive:true,capture:true});","for(const type of ['pointerdown','pointermove','keydown','touchstart','touchmove','wheel','input'])document.addEventListener(type,e=>{if(e.isTrusted)access701lastUse=Date.now()},{passive:true,capture:true});");
 html=html.replaceAll('https://www.gstatic.com/firebasejs/13.4.0/','https://www.gstatic.com/firebasejs/13.5.1/');
 const verifiedBackup=fs.readFileSync('src/verified-backup.js','utf8');
 new (require('node:vm').Script)(verifiedBackup);
 html=html.replace(marker,()=>verifiedBackup+'\n'+marker);
 html=html.replaceAll('6.5.73','6.5.93').replaceAll('6.5.74','6.5.93');
}

fs.writeFileSync(path,html);
for(const [file,changes] of [
 ['workspace-registry.js',[['amalona.workspaces.directory.v1','amalona.fresh.workspaces.directory.v1']]],
 ['browser.js',[['amalona-universal-journal-v1','amalona-fresh-journal-v1'],['amalona-universal-v1','amalona-fresh-db-v1']]],
 ['sw.js',[['amalona-universal-v6563-exchange-reconciliation',(process.env.STAFF_ROLES_CANDIDATE==='1'?'amalona-universal-v6593-verified-backup':process.env.REALTIME_CANDIDATE==='1'?'amalona-universal-v6573-entry-stability':process.env.MESSAGES_CANDIDATE==='1'?'amalona-universal-v6568-messages':process.env.NOTIFICATIONS_CANDIDATE==='1'?'amalona-universal-v6567-notifications':process.env.PIN_ENTRY_CANDIDATE==='1'?'amalona-universal-v6565-pin-entry':'amalona-universal-v6564-fresh-start')]]]
]){
 const p='dist/'+file;if(!fs.existsSync(p))continue;
 let data=fs.readFileSync(p,'utf8');for(const [from,to] of changes){if(!data.includes(from))throw Error('Missing storage marker '+from);data=data.split(from).join(to)}fs.writeFileSync(p,data);
}


/* Bind the offline cache to the actual generated application bytes. A patch
 * to an existing displayed release must still install a new service worker.
 * Only CacheStorage app assets are rotated; IndexedDB and user data are untouched. */
const crypto=require('node:crypto');
const revision=crypto.createHash('sha256');
function hashAssets(dir){
 for(const name of fs.readdirSync(dir).sort()){
  const file=dir+'/'+name;
  if(fs.statSync(file).isDirectory()){hashAssets(file);continue;}
  revision.update(file+'\0');revision.update(fs.readFileSync(file));revision.update('\0');
 }
}
hashAssets('dist');
const swFile='dist/sw.js';
const worker=fs.readFileSync(swFile,'utf8');
const cachePattern=/const CACHE='(amalona-universal-[^']+)'/;
if(!cachePattern.test(worker))throw Error('Missing offline cache identifier');
const fingerprint=revision.digest('hex').slice(0,16);
fs.writeFileSync(swFile,worker.replace(cachePattern,(_m,name)=>"const CACHE='"+name+'-'+fingerprint+"'"));
console.log('Offline asset revision: '+fingerprint);

console.log('Fresh institution build assembled; separate cloud namespace, no migration of prior institution data.');
