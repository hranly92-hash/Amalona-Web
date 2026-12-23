'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const s=require('firebase/firestore');
const {combine}=require('./build-rules.cjs');
(async()=>{
 const base=fs.readFileSync('firestore.rules','utf8'),free=fs.readFileSync('v7/free/firestore.rules','utf8'),rules=combine(base,free);
 const env=await initializeTestEnvironment({projectId:'demo-amalona-v7',firestore:{rules}});
 const {createFreeInstitutionCloud}=await import('./adapter.mjs');
 const account=(name,verified=true,provider='google.com')=>{
  const db=env.authenticatedContext(name,{email_verified:verified,email:name+'@example.test',firebase:{sign_in_provider:provider}}).firestore();
  const auth={currentUser:{uid:name,emailVerified:verified,providerData:[{providerId:provider}]}};
  return {db,api:createFreeInstitutionCloud({auth,db,authSdk:{},firestoreSdk:s})};
 };
 const get=(db,p)=>s.getDoc(s.doc(db,p)),list=(db,p)=>s.getDocs(s.collection(db,p)),set=(db,p,d)=>s.setDoc(s.doc(db,p),d);
 const root=o=>'freeV7Institutions/'+o,member=(o,u)=>root(o)+'/members/'+u,req=(o,u)=>root(o)+'/requests/'+u,index=(o,u)=>'freeV7Users/'+u+'/memberships/'+o,inv=c=>'freeV7Invites/'+c;
 const make=(api,name,c)=>api.create({name,operationId:c.repeat(32)});
 try{
  await env.clearFirestore();
  const a=account('ownerA'),b=account('ownerB'),alice=account('alice'),bob=account('bob'),outsider=account('outsider'),bad=account('unverified',false);
  const first=await assertSucceeds(make(a.api,'مؤسسة أ','a'));assert.equal(first.institutionId,'ownerA_1');
  const duplicate=await assertSucceeds(make(a.api,'مؤسسة أ','a'));assert.deepEqual(duplicate,first);
  const org=first.institutionId,orgB=(await assertSucceeds(make(b.api,'مؤسسة ب','b'))).institutionId;
  assert.equal((await a.api.listMemberships()).length,1);
  assert.equal(await a.api.getInvite(org),'a'.repeat(32));
  await assertFails(get(a.db,root(orgB)));await assertFails(get(b.db,root(org)));
  await assertFails(list(outsider.db,'freeV7Institutions'));await assertFails(list(outsider.db,'freeV7Invites'));
  await assertFails(get(bad.db,inv('a'.repeat(32))));await assertFails(get(outsider.db,root(org)));
  await assertFails(set(outsider.db,root('outsider_1'),{ownerUid:'outsider',active:true}));
  await assertFails(set(outsider.db,'freeV7Accounts/outsider',{ownedCount:1,lastInstitutionId:'outsider_1',lastOperationId:'e'.repeat(32),updatedAt:s.serverTimestamp()}));
  await assertFails(set(outsider.db,index(org,'outsider'),{institutionId:org,name:'مؤسسة أ',role:'owner',status:'active',revision:1,updatedAt:s.serverTimestamp()}));
  // Requests are isolated and do not confer active access.
  await assertSucceeds(alice.api.join({institutionId:'a'.repeat(32),name:'Alice'}));
  assert.equal((await alice.api.listMemberships())[0].status,'pending');
  assert.equal((await a.api.listRequests(org))[0].uid,'alice');
  await assertFails(get(alice.db,root(org)));await assertFails(list(alice.db,root(org)+'/members'));
  await assertFails(list(b.db,root(org)+'/requests'));await assertFails(get(outsider.db,req(org,'alice')));
  await assertFails(s.updateDoc(s.doc(alice.db,req(org,'alice')),{status:'approved',role:'owner',revision:2,updatedAt:s.serverTimestamp()}));
  await assertFails(set(alice.db,member(org,'alice'),{uid:'alice',role:'owner',status:'active',revision:1,updatedAt:s.serverTimestamp()}));
  await assertFails(s.updateDoc(s.doc(a.db,req(org,'alice')),{status:'approved',role:'delegate',revision:2,updatedAt:s.serverTimestamp()}));
  await assertSucceeds(a.api.decide({institutionId:org,uid:'alice',decision:'approve',role:'delegate'}));
  assert.deepEqual((await alice.api.listMemberships()).map(x=>[x.role,x.status]),[['delegate','active']]);
  await assertSucceeds(get(alice.db,member(org,'alice')));await assertFails(get(alice.db,root(org)));await assertFails(get(alice.db,member(org,'ownerA')));
  await assertFails(s.updateDoc(s.doc(alice.db,member(org,'alice')),{role:'assistant',revision:3,updatedAt:s.serverTimestamp()}));
  await assertFails(s.updateDoc(s.doc(a.db,member(org,'alice')),{status:'revoked',revision:3,updatedAt:s.serverTimestamp()}));
  await assertSucceeds(a.api.decide({institutionId:org,uid:'alice',decision:'role',role:'accountant'}));
  assert.equal((await alice.api.listMemberships())[0].role,'accountant');
  await assertSucceeds(a.api.decide({institutionId:org,uid:'alice',decision:'revoke'}));
  assert.equal((await alice.api.listMemberships())[0].status,'revoked');await assertFails(get(alice.db,member(org,'alice')));
  await assertSucceeds(a.api.decide({institutionId:org,uid:'alice',decision:'restore'}));
  assert.equal((await alice.api.listMemberships())[0].status,'active');
  await assertSucceeds(alice.api.join({institutionId:'b'.repeat(32),name:'Alice'}));
  await assertSucceeds(b.api.decide({institutionId:orgB,uid:'alice',decision:'approve',role:'researcher'}));
  assert.equal((await alice.api.listMemberships()).length,2);
  await assert.rejects(a.api.decide({institutionId:orgB,uid:'alice',decision:'revoke'}));
  // Reject and reapply; no automatic permission or stale invitation access.
  await assertSucceeds(bob.api.join({institutionId:'a'.repeat(32),name:'Bob'}));
  await assertSucceeds(a.api.decide({institutionId:org,uid:'bob',decision:'reject'}));
  assert.equal((await bob.api.listMemberships())[0].status,'rejected');
  await assert.rejects(bob.api.join({institutionId:'a'.repeat(32),name:'Bob'}));
  await env.withSecurityRulesDisabled(async c=>{await s.updateDoc(s.doc(c.firestore(),req(org,'bob')),{updatedAt:s.Timestamp.fromMillis(Date.now()-120000)});});
  await assertSucceeds(bob.api.join({institutionId:'a'.repeat(32),name:'Bob'}));
  assert.equal((await bob.api.listMemberships())[0].status,'pending');
  const next=await assertSucceeds(a.api.rotateInvite(org));assert.notEqual(next,'a'.repeat(32));assert.equal(next,await a.api.getInvite(org));
  await assertFails(get(outsider.db,inv('a'.repeat(32))));
  await assertSucceeds(outsider.api.join({institutionId:next,name:'Other'}));
  // Bound creation counter and protect legacy/operational namespaces.
  await assertSucceeds(make(a.api,'مؤسسة ثانية','c'));await assertSucceeds(make(a.api,'مؤسسة ثالثة','d'));
  await assert.rejects(make(a.api,'الرابعة','e'));
  const forged=s.writeBatch(a.db);
  forged.set(s.doc(a.db,'freeV7Accounts/ownerA'),{ownedCount:4,lastInstitutionId:'ownerA_4',lastOperationId:'f'.repeat(32),updatedAt:s.serverTimestamp()});
  forged.set(s.doc(a.db,root('ownerA_4')),{name:'Forged',ownerUid:'ownerA',slot:4,inviteCode:'f'.repeat(32),active:true,createdAt:s.serverTimestamp(),updatedAt:s.serverTimestamp()});
  await assertFails(forged.commit());
  await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await set(db,'institutionFresh/governance',{ownerUid:'legacyOwner',pendingUid:'',revision:1});await set(db,root(org)+'/families/private',{synthetic:true});await set(db,root(org)+'/vouchers/private',{synthetic:true});});
  await assertFails(get(a.db,'institutionFresh/governance'));await assertFails(get(a.db,root(org)+'/families/private'));await assertFails(set(a.db,root(org)+'/vouchers/forged',{balance:100}));await assertFails(get(alice.db,root(org)+'/vouchers/private'));
  const legacy=account('legacyOwner');await assertSucceeds(get(legacy.db,'institutionFresh/governance'));await assertFails(get(legacy.db,root(org)));
  console.log('FREE_V7_EMULATOR=verified creation limit, isolated requests, atomic roles, revocation, invitation rotation, legacy isolation');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1});
