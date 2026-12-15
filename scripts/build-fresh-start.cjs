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
fs.writeFileSync(path,html);
console.log('Fresh institution build assembled; separate cloud namespace, no migration of prior institution data.');
