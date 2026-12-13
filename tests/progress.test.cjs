const fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,getDocs,collection,serverTimestamp,Timestamp}=require('firebase/firestore');
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-amalona',firestore:{rules:fs.readFileSync('firestore.progress.candidate.rules','utf8')}});
 try{
 await env.clearFirestore();const now=Date.now();
 await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore();await setDoc(doc(db,'institution/governance'),{ownerUid:'owner',pendingUid:'',revision:0});
  for(const [uid,area,active,end,role] of [['delegate','a',true,now+86400000,'delegate'],['other','b',true,now+86400000,'researcher'],['expired','a',true,now-1,'delegate'],['stopped','a',false,now+86400000,'delegate'],['accountant','',true,now+86400000,'accountant']]){
   await setDoc(doc(db,'institution/governance/members',uid),{areaId:area,active,startsAt:Timestamp.fromMillis(now-86400000),endsAt:Timestamp.fromMillis(end),role});
  }
 });
 const auth=id=>env.authenticatedContext(id,{email_verified:true,firebase:{sign_in_provider:'google.com'},auth_time:Math.floor(now/1000)}).firestore();
 const owner=auth('owner'),delegate=auth('delegate'),other=auth('other');
 const ref=(db,uid='delegate',year='2026')=>doc(db,'institution/governance/progress',year,'members',uid);
 const row=(revision=1)=>({areaId:'a',total:10,done:4,pending:5,closed:1,other:0,revision,updatedAt:serverTimestamp()});
 await assertFails(setDoc(ref(other),row()));
 await assertFails(setDoc(ref(delegate,'other'),row()));
 await assertFails(setDoc(ref(delegate,'delegate','bad'),row()));
 await assertFails(setDoc(ref(delegate),{...row(),areaId:'b'}));
 await assertFails(setDoc(ref(delegate),{...row(),total:9}));
 await assertFails(setDoc(ref(delegate),{...row(),family:'invalid'}));
 for(const id of ['expired','stopped','accountant','unknown'])await assertFails(setDoc(ref(auth(id),id),row()));
 await assertSucceeds(setDoc(ref(delegate),row()));
 await assertSucceeds(getDoc(ref(delegate)));
 await assertFails(getDoc(ref(other)));
 await assertSucceeds(getDocs(collection(owner,'institution/governance/progress/2026/members')));
 await assertFails(getDocs(collection(delegate,'institution/governance/progress/2026/members')));
 await assertFails(setDoc(ref(delegate),row()));
 await assertSucceeds(setDoc(ref(delegate),row(2)));
 await assertFails(getDoc(doc(owner,'families/test')));
 await assertFails(setDoc(doc(delegate,'families/test'),{fake:true}));
 console.log('AMALONA AGGREGATE PROGRESS TESTS PASSED');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
