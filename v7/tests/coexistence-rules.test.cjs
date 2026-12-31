'use strict';
const fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDocFromServer,setDoc,getDocsFromServer,collection,serverTimestamp}=require('firebase/firestore');
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-amalona-v7',firestore:{rules:fs.readFileSync('v7/generated-coexistence/firestore.rules','utf8')}});
 try{
  await env.clearFirestore();
  const org='org_'+'a'.repeat(32),other='org_'+'b'.repeat(32),r=o=>'v7Institutions/'+o;
  await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore(),put=(p,d)=>setDoc(doc(db,p),d);
   await put('institution/governance',{ownerUid:'legacyOwner',pendingUid:'',revision:1});
   await put('institutionFresh/governance',{ownerUid:'legacyOwner',pendingUid:'',revision:1});
   for(const [o,uid] of [[org,'newOwner'],[other,'otherOwner']]){
    await put(r(o),{ownerUid:uid,active:true,name:'Synthetic organization'});
    await put(r(o)+'/members/'+uid,{role:'owner',status:'active'});
    await put(r(o)+'/families/f1',{name:'Synthetic family',areaId:'a'});
    await put('v7Users/'+uid+'/memberships/'+o,{institutionId:o,role:'owner',status:'active'});
   }
   // Even an explicitly authorized V6 user does not inherit a V7 role.
   await put(r(org)+'/members/oldMember',{role:'delegate',status:'revoked'});
  });
  const actor=uid=>env.authenticatedContext(uid,{email:uid+'@example.test',email_verified:true,auth_time:Math.floor(Date.now()/1000),firebase:{sign_in_provider:'google.com'}}).firestore();
  const old=actor('legacyOwner'),fresh=actor('newOwner'),otherOwner=actor('otherOwner'),anon=env.unauthenticatedContext().firestore();
  const get=(db,p)=>getDocFromServer(doc(db,p));
  // Missing rollout document must deny even an established V7 owner.
  await assertFails(get(fresh,r(org)));
  const now=Date.now(),endsAt=now+3600000;
  await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore(),put=(p,d)=>setDoc(doc(db,p),d);
   await put('v7Release/control',{mode:'pilot',revision:1,startsAt:now-60000,endsAt});
   for(const uid of ['newOwner','otherOwner','legacyOwner'])
    await put('v7Release/control/accounts/'+uid,{active:true,revision:1,endsAt});
  });
  await assertSucceeds(get(old,'institution/governance'));
  await assertSucceeds(get(old,'institutionFresh/governance'));
  await assertSucceeds(get(fresh,r(org)));
  await assertSucceeds(get(fresh,r(org)+'/families/f1'));
  await assertSucceeds(getDocsFromServer(collection(fresh,'v7Users/newOwner/memberships')));
  for(const o of [org,other]){
   await assertFails(get(old,r(o)));
   await assertFails(get(old,r(o)+'/families/f1'));
  }
  for(const db of [fresh,otherOwner,anon]){
   await assertFails(get(db,'institution/governance'));
   await assertFails(get(db,'institutionFresh/governance'));
  }
  await assertFails(get(fresh,r(other)+'/families/f1'));
  await assertFails(get(otherOwner,r(org)+'/families/f1'));
  await assertFails(get(old,'v7Users/newOwner/memberships/'+org));
  await assertFails(setDoc(doc(fresh,'institutionFresh/governance'),{ownerUid:'newOwner'}));
  await assertFails(setDoc(doc(old,r(org)+'/members/legacyOwner'),{role:'owner',status:'active'}));
  await assertFails(setDoc(doc(fresh,r(org)+'/families/f2'),{name:'Client write'}));
  await assertFails(setDoc(doc(anon,r(org)),{ownerUid:'anonymous'}));
  await assertSucceeds(setDoc(doc(fresh,'institutionFresh/governance/requests/newOwner'),{name:'Synthetic applicant',email:'newOwner@example.test',createdAt:serverTimestamp()}));
  await assertFails(get(fresh,'institutionFresh/governance'));
  // Only a privileged operator may change the gate; even an institution owner cannot.
  await assertFails(get(fresh,'v7Release/control'));
  await assertFails(get(fresh,'v7Release/control/accounts/newOwner'));
  await assertFails(setDoc(doc(fresh,'v7Release/control/accounts/newOwner'),{active:true,revision:1,endsAt}));
  const permit=async data=>env.withSecurityRulesDisabled(c=>setDoc(doc(c.firestore(),'v7Release/control/accounts/newOwner'),data));
  for(const invalid of [{active:false,revision:1,endsAt},{active:true,revision:2,endsAt},{active:true,revision:1,endsAt:now-1},{active:true,revision:1,endsAt:endsAt+1}]){
    await permit(invalid);const newSession=actor('newOwner');console.log('Checking invalid permit:',JSON.stringify(invalid));
    await assertFails(get(newSession,r(org)));await assertFails(getDocsFromServer(collection(newSession,'v7Users/newOwner/memberships')));
    await assertSucceeds(get(old,'institutionFresh/governance'));
  }
  await permit({active:true,revision:1,endsAt});await assertSucceeds(get(actor('newOwner'),r(org)));
  await env.withSecurityRulesDisabled(c=>setDoc(doc(c.firestore(),'v7Release/control'),{mode:'closed',revision:1,startsAt:now-60000,endsAt}));
  await assertFails(get(actor('newOwner'),r(org)));await assertSucceeds(get(old,'institutionFresh/governance'));
  console.log('V6/V7 coexistence, missing and revoked pilot access, and independent legacy operation verified.');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
