'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,query,where,orderBy,documentId,limit}=require('firebase/firestore');
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-amalona-v7',firestore:{rules:fs.readFileSync(path.join(__dirname,'../firestore.rules'),'utf8')}});
 try{
  await env.clearFirestore();
  const a='org_'+'a'.repeat(32),b='org_'+'b'.repeat(32),root=o=>`v7Institutions/${o}`;
  await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore(),put=(p,d)=>setDoc(doc(db,p),d);
   await put(root(a),{name:'أ',ownerUid:'ownerA',active:true});await put(root(b),{name:'ب',ownerUid:'ownerB',active:true});
   for(const [o,u,role,status] of [[a,'ownerA','owner','active'],[b,'ownerB','owner','active'],[a,'alice','delegate','active'],[a,'revoked','delegate','revoked'],[b,'alice','accountant','active']]){
    await put(`${root(o)}/members/${u}`,{role,status});await put(`v7Users/${u}/memberships/${o}`,{institutionId:o,role,status});
   }
   await put(`${root(a)}/requests/pending`,{status:'pending'});await put(`v7Users/pending/memberships/${a}`,{status:'pending'});
   await put(`${root(a)}/families/sensitive`,{name:'Synthetic data',areaId:'area-a'});await put(`${root(a)}/finance/sensitive`,{amount:100});await put('institutionFresh/governance',{ownerUid:'ownerA'});
   await put(`${root(a)}/audit/log`,{actor:'ownerA'});
   await put(`${root(a)}/areas/area-a`,{name:'أ'});await put(`${root(a)}/areas/area-other`,{name:'أخرى'});
   await put(`${root(b)}/areas/area-b`,{name:'ب'});
   await put(`${root(a)}/families/other`,{name:'Synthetic other area',areaId:'area-other'});
   await put(`${root(b)}/families/sensitive`,{name:'Synthetic different institution',areaId:'area-b'});
   const now=Date.now();
   for(const [u,role,status,startsAt,endsAt] of [['assigned','delegate','active',now-60000,now+86400000],['expired','researcher','active',now-86400000,now-60000],['stopped','delegate','revoked',now-60000,now+86400000]])await put(`${root(a)}/members/${u}`,{role,status,areaId:'area-a',startsAt,endsAt});
   await put(`${root(a)}/members/assistant`,{role:'assistant',status:'active'});
  });
  const auth=(uid,verified=true,provider='google.com')=>env.authenticatedContext(uid,{email_verified:verified,firebase:{sign_in_provider:provider}}).firestore();
  const ownerA=auth('ownerA'),ownerB=auth('ownerB'),alice=auth('alice'),pending=auth('pending'),revoked=auth('revoked'),outsider=auth('outsider');
  const get=(db,p)=>getDoc(doc(db,p)),list=(db,p)=>getDocs(collection(db,p));
  await assertSucceeds(get(ownerA,root(a)));await assertFails(get(ownerA,root(b)));await assertFails(get(ownerB,root(a)));
  await assertSucceeds(get(alice,root(a)));await assertSucceeds(get(alice,root(b)));await assertFails(get(pending,root(a)));await assertFails(get(revoked,root(a)));await assertFails(get(outsider,root(a)));
  assert.equal((await assertSucceeds(list(alice,'v7Users/alice/memberships'))).size,2);
  await assertFails(list(ownerA,'v7Users/alice/memberships'));await assertFails(list(outsider,'v7Institutions'));
  await assertSucceeds(get(pending,`${root(a)}/requests/pending`));await assertFails(get(pending,`${root(a)}/requests/other`));
  await assertSucceeds(list(ownerA,`${root(a)}/requests`));await assertFails(list(ownerB,`${root(a)}/requests`));await assertFails(list(alice,`${root(a)}/members`));
  await assertSucceeds(get(alice,`${root(a)}/members/alice`));await assertFails(get(alice,`${root(a)}/members/ownerA`));
  await assertFails(setDoc(doc(outsider,root('org_'+'f'.repeat(32))),{ownerUid:'outsider',active:true}));
  await assertFails(setDoc(doc(alice,`${root(a)}/members/alice`),{role:'owner',status:'active'}));
  await assertFails(updateDoc(doc(ownerA,root(a)),{ownerUid:'ownerB'}));await assertFails(deleteDoc(doc(ownerA,`${root(a)}/members/alice`)));
  await assertFails(setDoc(doc(alice,'v7Users/alice/memberships/'+a),{role:'owner',status:'active'}));
  await assertFails(setDoc(doc(pending,`${root(a)}/requests/pending`),{status:'active'}));
  await assertFails(get(auth('ownerA',false),root(a)));await assertFails(get(auth('ownerA',true,'password'),root(a)));await assertFails(get(env.unauthenticatedContext().firestore(),root(a)));
  await assertSucceeds(get(ownerA,`${root(a)}/audit/log`));await assertFails(get(ownerB,`${root(a)}/audit/log`));
  // Phase 2 permits family records for managers, while unimplemented domains remain blocked.
  await assertSucceeds(get(ownerA,`${root(a)}/families/sensitive`));await assertFails(get(ownerB,`${root(a)}/families/sensitive`));await assertFails(get(alice,`${root(a)}/families/sensitive`));await assertFails(get(ownerA,`${root(a)}/finance/sensitive`));await assertFails(get(ownerA,'institutionFresh/governance'));
  const assigned=auth('assigned'),expired=auth('expired'),stopped=auth('stopped'),assistant=auth('assistant');
  await assertSucceeds(get(assigned,`${root(a)}/areas/area-a`));await assertFails(get(assigned,`${root(a)}/areas/area-other`));await assertFails(list(assigned,`${root(a)}/areas`));
  await assertSucceeds(get(assigned,`${root(a)}/families/sensitive`));await assertFails(get(assigned,`${root(a)}/families/other`));await assertFails(get(assigned,`${root(b)}/families/sensitive`));
  const limited=query(collection(assigned,`${root(a)}/families`),where('areaId','==','area-a'),orderBy(documentId()),limit(100));assert.equal((await assertSucceeds(getDocs(limited))).size,1);
  await assertFails(list(assigned,`${root(a)}/families`));await assertFails(getDocs(query(collection(assigned,`${root(a)}/families`),where('areaId','==','area-other'))));
  await assertFails(get(expired,`${root(a)}/families/sensitive`));await assertFails(get(stopped,`${root(a)}/families/sensitive`));await assertFails(get(alice,`${root(b)}/families/sensitive`));
  await assertSucceeds(list(assistant,`${root(a)}/families`));await assertSucceeds(list(assistant,`${root(a)}/members`));await assertFails(get(assistant,`${root(b)}/families/sensitive`));
  for(const d of [assigned,ownerA,assistant])await assertFails(setDoc(doc(d,`${root(a)}/families/f`),{areaId:'area-a',name:'forged write'}));
  console.log('V7 tenant isolation and direct-write denial verified.');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
