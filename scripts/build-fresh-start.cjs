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
 html=html.replace(startup,"try{access701start();render();notice695start();session694start();}catch(e){q72fault='startup';q72block();return;}");
}
fs.writeFileSync(path,html);
for(const [file,changes] of [
 ['workspace-registry.js',[['amalona.workspaces.directory.v1','amalona.fresh.workspaces.directory.v1']]],
 ['browser.js',[['amalona-universal-journal-v1','amalona-fresh-journal-v1'],['amalona-universal-v1','amalona-fresh-db-v1']]],
 ['sw.js',[['amalona-universal-v6563-exchange-reconciliation',(process.env.REALTIME_CANDIDATE==='1'?'amalona-universal-v6572-stability':process.env.MESSAGES_CANDIDATE==='1'?'amalona-universal-v6568-messages':process.env.NOTIFICATIONS_CANDIDATE==='1'?'amalona-universal-v6567-notifications':process.env.PIN_ENTRY_CANDIDATE==='1'?'amalona-universal-v6565-pin-entry':'amalona-universal-v6564-fresh-start')]]]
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
