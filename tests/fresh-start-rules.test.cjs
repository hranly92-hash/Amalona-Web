'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,serverTimestamp}=require('firebase/firestore');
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
  console.log('Fresh institutional namespace and owner bootstrap passed');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
