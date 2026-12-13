const fs = require('node:fs');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, collection, getDoc, getDocs, setDoc, deleteDoc, Timestamp, serverTimestamp } = require('firebase/firestore');
async function main() {
 const env = await initializeTestEnvironment({projectId:'demo-amalona',firestore:{rules:fs.readFileSync('firestore.members.candidate.rules','utf8')}});
 try {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c=>setDoc(doc(c.firestore(),'institution/governance'),{ownerUid:'owner',pendingUid:'',revision:0}));
  const auth=(uid,extra={})=>env.authenticatedContext(uid,{email_verified:true,firebase:{sign_in_provider:'google.com'},auth_time:Math.floor(Date.now()/1000),...extra}).firestore();
  const owner=auth('owner'),member=auth('member'),other=auth('other'),unverified=auth('unverified',{email_verified:false}),stale=auth('owner',{auth_time:Math.floor(Date.now()/1000)-600}),anon=env.unauthenticatedContext().firestore();
  const ref=(db,uid='member')=>doc(db,'institution/governance/members',uid);
  const row=(revision=1,extra={})=>({name:'Test member',role:'delegate',areaId:'area-test',active:true,startsAt:Timestamp.fromMillis(100000),endsAt:Timestamp.fromMillis(200000),revision,updatedAt:serverTimestamp(),updatedBy:'owner',...extra});
  await assertSucceeds(getDoc(doc(owner,'institution/governance')));
  await assertFails(getDoc(doc(other,'institution/governance')));
  await assertFails(setDoc(doc(owner,'institution/governance'),{ownerUid:'other'}));
  await assertFails(setDoc(ref(anon),row()));
  await assertFails(setDoc(ref(member),row(1,{updatedBy:'member'})));
  await assertFails(setDoc(ref(stale),row()));
  await assertFails(setDoc(ref(owner,'owner'),row()));
  await assertFails(setDoc(ref(owner),row(1,{role:'owner'})));
  await assertFails(setDoc(ref(owner),row(1,{areaId:''})));
  await assertFails(setDoc(ref(owner),row(1,{endsAt:Timestamp.fromMillis(50000)})));
  await assertFails(setDoc(ref(owner),row(1,{extra:'unexpected'})));
  await assertSucceeds(setDoc(ref(owner),row()));
  await assertSucceeds(getDoc(ref(member)));
  await assertFails(getDoc(ref(other)));
  await assertFails(getDoc(ref(unverified)));
  await assertFails(getDocs(collection(member,'institution/governance/members')));
  await assertSucceeds(getDocs(collection(owner,'institution/governance/members')));
  await assertFails(setDoc(ref(member),row(2,{updatedBy:'member',role:'assistant',areaId:''})));
  await assertFails(setDoc(ref(owner),row(1)));
  await assertSucceeds(setDoc(ref(owner),row(2,{active:false})));
  await assertFails(deleteDoc(ref(owner)));
  for(const db of [owner,member,other,anon]){
   await assertFails(getDoc(doc(db,'families/test')));
   await assertFails(setDoc(doc(db,'families/test'),{fake:true}));
   await assertFails(getDoc(doc(db,'finance/test')));
  }
  console.log('AMALONA MEMBER RULES: ALL TESTS PASSED');
 } finally { await env.cleanup(); }
}
main().catch(e=>{console.error(e);process.exitCode=1});
