'use strict';
const fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,getDocs,collection,serverTimestamp}=require('firebase/firestore');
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
  const get=(db,p)=>getDoc(doc(db,p));
  await assertSucceeds(get(old,'institution/governance'));
  await assertSucceeds(get(old,'institutionFresh/governance'));
  await assertSucceeds(get(fresh,r(org)));
  await assertSucceeds(get(fresh,r(org)+'/families/f1'));
  await assertSucceeds(getDocs(collection(fresh,'v7Users/newOwner/memberships')));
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
  console.log('V6 and V7 coexist without implicit cross-namespace membership or access.');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
