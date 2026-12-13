const fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,updateDoc,deleteDoc,writeBatch,serverTimestamp,Timestamp}=require('firebase/firestore');
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-amalona',firestore:{rules:fs.readFileSync('firestore.cleanup.candidate.rules','utf8')}});
 try{
 await env.clearFirestore();const t=Date.now();
 const path='institution/governance/mailboxes/member/areas/a/parcels/p1';
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await setDoc(doc(db,'institution/governance'),{ownerUid:'owner'});await setDoc(doc(db,'institution/governance/members/member'),{role:'delegate',areaId:'a',active:true,startsAt:Timestamp.fromMillis(t-86400000),endsAt:Timestamp.fromMillis(t+86400000)});await setDoc(doc(db,path),{kind:'return',dispatch:'d1',parts:1,createdAt:Timestamp.fromMillis(t),sender:'member'});await setDoc(doc(db,path,'chunks','0'),{index:0,cipher:'synthetic'});});
 const auth=(uid,age=0)=>env.authenticatedContext(uid,{email_verified:true,firebase:{sign_in_provider:'google.com'},auth_time:Math.floor(t/1000)-age}).firestore();
 const owner=auth('owner'),member=auth('member'),stale=auth('owner',600);
 const p=db=>doc(db,path),c=db=>doc(db,path,'chunks','0');
 const purge=(db,uid,extra={})=>{const b=writeBatch(db);b.update(p(db),{purgedAt:serverTimestamp(),purgedBy:uid,...extra});b.delete(c(db));return b.commit()};
 await assertFails(deleteDoc(c(owner)));await assertFails(deleteDoc(p(owner)));
 await assertFails(purge(member,'member'));await assertFails(purge(stale,'owner'));
 await assertFails(purge(owner,'owner',{parts:0}));
 await assertSucceeds(purge(owner,'owner'));
 const meta=await assertSucceeds(getDoc(p(owner)));if(!meta.data().purgedAt||meta.data().parts!==1)throw Error('tombstone missing');
 const chunk=await assertSucceeds(getDoc(c(owner)));if(chunk.exists())throw Error('chunk still exists');
 await assertFails(setDoc(c(owner),{index:0,cipher:'replacement'}));
 await assertFails(updateDoc(p(owner),{purgedAt:serverTimestamp(),purgedBy:'owner'}));
 await assertFails(deleteDoc(p(owner)));
 console.log('AMALONA CLEANUP TESTS PASSED');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
