'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,serverTimestamp,Timestamp,collection,query,where,limit,getDocs,writeBatch}=require('firebase/firestore');
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-amalona',firestore:{rules:fs.readFileSync('firestore.fresh-start.rules','utf8')}});
 try{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore();await setDoc(doc(db,'institution/governance'),{ownerUid:'owner',pendingUid:'',revision:1});
   await setDoc(doc(db,'institution/governance/members/legacy'),{role:'delegate',areaId:'a',active:true});
   await setDoc(doc(db,'institution/governance/requests/legacy'),{name:'Previous',email:'legacy@example.com'});
  });
  const auth=uid=>env.authenticatedContext(uid,{email:uid+'@example.com',email_verified:true,firebase:{sign_in_provider:'google.com'}}).firestore();
  const owner=auth('owner'),legacy=auth('legacy'),other=auth('other'),root=db=>doc(db,'institutionFresh/governance');
  const data=uid=>({ownerUid:uid,pendingUid:'',revision:1,actorUid:uid,action:'initialize-fresh',updatedAt:serverTimestamp()});
  await assertFails(setDoc(root(legacy),data('legacy')));
  await assertFails(setDoc(root(other),data('other')));
  await assertFails(setDoc(root(owner),data('other')));
  await assertSucceeds(setDoc(root(owner),data('owner')));
  await assertSucceeds(getDoc(root(owner)));
  await assertFails(setDoc(root(owner),data('owner')));
  assert.equal((await getDoc(doc(owner,'institutionFresh/governance/members/legacy'))).exists(),false);
  assert.equal((await getDoc(doc(owner,'institutionFresh/governance/requests/legacy'))).exists(),false);
  assert.equal((await getDoc(doc(owner,'institution/governance/members/legacy'))).exists(),true);
  await assertSucceeds(setDoc(doc(legacy,'institutionFresh/governance/requests/legacy'),{name:'New application',email:'legacy@example.com',createdAt:serverTimestamp()}));
  await assertFails(getDoc(root(legacy)));
  // Exercise the actual production namespace and the exact onboarding inbox query.
  const now=Date.now();
  await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore();
   for(const [uid,area,active,exchange,end] of [['alice','a',true,true,now+86400000],['bob','a',true,true,now+86400000],['expired','a',true,true,now-1],['denied','a',true,false,now+86400000]]){
    await setDoc(doc(db,'institutionFresh/governance/members',uid),{role:'delegate',areaId:area,active,startsAt:Timestamp.fromMillis(now-86400000),endsAt:Timestamp.fromMillis(end),permissions:{exchange,progress:true,probe:true}});
   }
  });
  const inbox=(db,uid,area)=>getDocs(query(collection(root(db),'directExchange',uid,'areas',area,'operations'),where('direction','==','toMember'),limit(5000)));
  const alice=auth('alice');
  await assertSucceeds(inbox(alice,'alice','a'));
  await assertFails(inbox(alice,'alice','b'));
  await assertFails(inbox(auth('bob'),'alice','a'));
  await assertFails(inbox(auth('expired'),'expired','a'));
  await assertFails(inbox(auth('denied'),'denied','a'));
  const op=doc(root(owner),'directExchange','alice','areas','a','operations','initial');
  const batch=writeBatch(owner),digest='a'.repeat(64);
  batch.set(op,{protocol:4,direction:'toMember',sender:'owner',member:'alice',area:'a',parts:1,digest,createdAt:serverTimestamp()});
  batch.set(doc(op,'chunks','0'),{index:0,content:'synthetic'});
  await assertSucceeds(batch.commit());
  assert.equal((await assertSucceeds(inbox(alice,'alice','a'))).size,1);
  const incoming=doc(root(alice),'directExchange','alice','areas','a','operations','initial');
  await assertSucceeds(getDoc(doc(incoming,'chunks','0')));
  await assertSucceeds(setDoc(doc(incoming,'receipts','received'),{digest,actor:'alice',createdAt:serverTimestamp()}));
  await assertFails(getDoc(doc(root(auth('bob')),'directExchange','alice','areas','a','operations','initial')));
  console.log('Fresh institutional namespace and owner bootstrap passed');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
