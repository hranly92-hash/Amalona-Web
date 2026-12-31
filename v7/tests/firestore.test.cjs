'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,query,where,orderBy,documentId,limit}=require('firebase/firestore');
async function main(){
 const coexist=process.env.AMALONA_COEXISTENCE_TEST==='1';
 const env=await initializeTestEnvironment({projectId:'demo-amalona-v7',firestore:{rules:fs.readFileSync(path.join(__dirname,coexist?'../generated-coexistence/firestore.rules':'../firestore.rules'),'utf8')}});
 try{
  await env.clearFirestore();
  const a='org_'+'a'.repeat(32),b='org_'+'b'.repeat(32),root=o=>`v7Institutions/${o}`;
  await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore(),put=(p,d)=>setDoc(doc(db,p),d);
   if(coexist){
    const now=Date.now(),endsAt=now+3600000;
    await put('v7Release/control',{mode:'pilot',revision:1,startsAt:now-60000,endsAt});
    for(const uid of ['ownerA','ownerB','alice','pending','revoked','outsider','assigned','expired','stopped','assistant','cash'])
     await put('v7Release/control/accounts/'+uid,{active:true,revision:1,endsAt});
   }

   await put(root(a),{name:'أ',ownerUid:'ownerA',active:true});await put(root(b),{name:'ب',ownerUid:'ownerB',active:true});
   for(const [o,u,role,status] of [[a,'ownerA','owner','active'],[b,'ownerB','owner','active'],[a,'alice','delegate','active'],[a,'revoked','delegate','revoked'],[b,'alice','accountant','active']]){
    await put(`${root(o)}/members/${u}`,{role,status});await put(`v7Users/${u}/memberships/${o}`,{institutionId:o,role,status});
   }
   await put(`${root(a)}/requests/pending`,{status:'pending'});await put(`v7Users/pending/memberships/${a}`,{status:'pending'});
   await put(`${root(a)}/workTasks/area-task`,{areaId:'area-a',assigneeUid:'',title:'Area only'});await put(`${root(a)}/workTasks/staff-task`,{areaId:'',assigneeUid:'cash',title:'Personal task'});await put(`${root(a)}/workTasks/assigned-task`,{areaId:'area-other',assigneeUid:'assigned',title:'Assigned task'});await put(`${root(a)}/workTasks/expired-task`,{areaId:'area-a',assigneeUid:'expired',title:'Expired task'});await put(`${root(b)}/workTasks/other-task`,{areaId:'area-a',assigneeUid:'cash',title:'Other tenant'});
   await put(`${root(a)}/families/sensitive`,{name:'Synthetic data',areaId:'area-a'});await put(`${root(a)}/finance/sensitive`,{amount:100});await put('institutionFresh/governance',{ownerUid:coexist?'legacyOwner':'ownerA'});
   await put(`${root(a)}/audit/log`,{actor:'ownerA'});await put(`${root(a)}/migrationJobs/plan/families/staged`,{name:'Staged synthetic record'});
   await put(`${root(a)}/areas/area-a`,{name:'أ'});await put(`${root(a)}/areas/area-other`,{name:'أخرى'});
   await put(`${root(b)}/areas/area-b`,{name:'ب'});
   await put(`${root(a)}/families/other`,{name:'Synthetic other area',areaId:'area-other'});
   await put(`${root(b)}/families/sensitive`,{name:'Synthetic different institution',areaId:'area-b'});
   const now=Date.now();
   for(const [u,role,status,startsAt,endsAt] of [['assigned','delegate','active',now-60000,now+86400000],['expired','researcher','active',now-86400000,now-60000],['stopped','delegate','revoked',now-60000,now+86400000]])await put(`${root(a)}/members/${u}`,{role,status,areaId:'area-a',startsAt,endsAt});
   await put(`${root(a)}/members/assistant`,{role:'assistant',status:'active'});
   await put(`${root(a)}/members/cash`,{role:'accountant',status:'active'});
   for(const c of ['research','campaigns','distributions']){await put(`${root(a)}/${c}/one`,{areaId:'area-a'});await put(`${root(a)}/${c}/two`,{areaId:'area-other'});await put(`${root(b)}/${c}/one`,{areaId:'area-b'});}
   for(const c of ['stock','stockMovements','legacyCampaigns','legacyDistributions','legacyStaff','vouchers','financialBalances','legacyCashRegisters']){await put(`${root(a)}/${c}/one`,{synthetic:true});await put(`${root(b)}/${c}/one`,{synthetic:true});}
   await put(`${root(a)}/messages/m1`,{participants:['ownerA','assigned'],senderUid:'ownerA',recipientUid:'assigned',sentAt:now,body:'Synthetic'});
   await put(`${root(a)}/messages/m2`,{participants:['assistant','cash'],senderUid:'assistant',recipientUid:'cash',sentAt:now+1,body:'Private'});
   await put(`${root(a)}/notifications/m1`,{recipientUid:'assigned',createdAt:now,kind:'message'});
   await put(`${root(a)}/notifications/m2`,{recipientUid:'cash',createdAt:now+1,kind:'message'});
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
  const cash=auth('cash');
  const workPath=`${root(a)}/workTasks`;await assertSucceeds(list(ownerA,workPath));await assertSucceeds(get(assigned,workPath+'/area-task'));await assertFails(get(expired,workPath+'/area-task'));await assertFails(get(cash,workPath+'/area-task'));await assertSucceeds(get(cash,workPath+'/staff-task'));await assertFails(get(assigned,workPath+'/staff-task'));await assertSucceeds(get(assigned,workPath+'/assigned-task'));await assertFails(get(expired,workPath+'/expired-task'));await assertFails(get(stopped,workPath+'/area-task'));await assertFails(get(cash,`${root(b)}/workTasks/other-task`));await assertFails(list(assigned,workPath));await assertSucceeds(getDocs(query(collection(assigned,workPath),where('areaId','==','area-a'),orderBy(documentId()),limit(2))));await assertSucceeds(getDocs(query(collection(cash,workPath),where('assigneeUid','==','cash'),orderBy(documentId()),limit(2))));await assertSucceeds(getDocs(query(collection(assigned,workPath),where('assigneeUid','==','assigned'),orderBy(documentId()),limit(2))));await assertFails(setDoc(doc(cash,workPath+'/staff-task'),{title:'forged'}));

  for(const c of ['research','campaigns','distributions']){
   await assertSucceeds(get(assigned,`${root(a)}/${c}/one`));await assertFails(get(assigned,`${root(a)}/${c}/two`));await assertFails(get(assigned,`${root(b)}/${c}/one`));await assertFails(list(assigned,`${root(a)}/${c}`));
   assert.equal((await assertSucceeds(getDocs(query(collection(assigned,`${root(a)}/${c}`),where('areaId','==','area-a'),orderBy(documentId()),limit(100))))).size,1);
   await assertFails(get(expired,`${root(a)}/${c}/one`));await assertFails(get(cash,`${root(a)}/${c}/one`));await assertFails(setDoc(doc(ownerA,`${root(a)}/${c}/x`),{areaId:'area-a'}));
  }
  for(const c of ['stock','stockMovements','legacyCampaigns','legacyDistributions','legacyStaff']){await assertSucceeds(list(assistant,`${root(a)}/${c}`));await assertFails(list(assigned,`${root(a)}/${c}`));await assertFails(list(cash,`${root(a)}/${c}`));await assertFails(get(ownerB,`${root(a)}/${c}/one`));}
  for(const c of ['vouchers','financialBalances','legacyCashRegisters']){await assertSucceeds(list(cash,`${root(a)}/${c}`));await assertSucceeds(list(assistant,`${root(a)}/${c}`));await assertFails(list(assigned,`${root(a)}/${c}`));await assertFails(get(ownerB,`${root(a)}/${c}/one`));await assertFails(setDoc(doc(cash,`${root(a)}/${c}/fake`),{balanceMinor:1}));}
  await assertSucceeds(get(assigned,`${root(a)}/messages/m1`));await assertFails(get(ownerA,`${root(a)}/messages/m2`));await assertFails(get(ownerB,`${root(a)}/messages/m1`));await assertFails(list(assigned,`${root(a)}/messages`));
  const mq=query(collection(assigned,`${root(a)}/messages`),where('participants','array-contains','assigned'),orderBy('sentAt','desc'),orderBy(documentId(),'desc'),limit(101));assert.equal((await assertSucceeds(getDocs(mq))).size,1);
  const nq=query(collection(assigned,`${root(a)}/notifications`),where('recipientUid','==','assigned'),orderBy('createdAt','desc'),orderBy(documentId(),'desc'),limit(30));assert.equal((await assertSucceeds(getDocs(nq))).size,1);
  await assertFails(get(assigned,`${root(a)}/notifications/m2`));await assertFails(get(ownerA,`${root(a)}/notifications/m1`));await assertFails(updateDoc(doc(assigned,`${root(a)}/messages/m1`),{readAt:Date.now()}));await assertFails(setDoc(doc(ownerA,`${root(a)}/messages/fake`),{participants:['ownerA','assigned']}));
  for(const context of [ownerA,ownerB,assigned,cash]){await assertFails(get(context,`${root(a)}/migrationJobs/plan/families/staged`));await assertFails(setDoc(doc(context,`${root(a)}/migrationJobs/plan/families/fake`),{name:'Forged'}));}
  await env.withSecurityRulesDisabled(async c=>{await updateDoc(doc(c.firestore(),root(a)),{migrationLock:'a'.repeat(64)});});
  for(const context of [ownerA,assigned,assistant]){await assertFails(get(context,`${root(a)}/families/sensitive`));await assertFails(get(context,`${root(a)}/areas/area-a`));}
  await assertFails(list(ownerA,`${root(a)}/families`));await assertFails(getDocs(limited));await assertFails(list(cash,`${root(a)}/vouchers`));await assertFails(list(cash,`${root(a)}/legacyCashRegisters`));await assertSucceeds(get(ownerA,root(a)));await assertSucceeds(get(ownerB,`${root(b)}/families/sensitive`));await assertFails(updateDoc(doc(ownerA,root(a)),{migrationLock:''}));
  await env.withSecurityRulesDisabled(async c=>{await updateDoc(doc(c.firestore(),root(a)),{migrationLock:''});});
  await assertSucceeds(get(ownerA,`${root(a)}/families/sensitive`));await assertSucceeds(get(assigned,`${root(a)}/families/sensitive`));
  console.log('V7 tenant isolation, operational permissions and message privacy verified.');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
