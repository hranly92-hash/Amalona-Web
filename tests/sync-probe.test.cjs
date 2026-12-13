const fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,getDocs,collection,serverTimestamp,Timestamp}=require('firebase/firestore');
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-amalona',firestore:{rules:fs.readFileSync('firestore.sync.candidate.rules','utf8')}});
 try{
 await env.clearFirestore();
 const t=Date.now();
 await env.withSecurityRulesDisabled(async c=>{
 const db=c.firestore();
 await setDoc(doc(db,'institution/governance'),{ownerUid:'owner',pendingUid:'',revision:0});
 for(const [id,area,active,start,end,role] of [['delegate','a',true,t-86400000,t+86400000,'delegate'],['other','b',true,t-86400000,t+86400000,'delegate'],['expired','a',true,t-86400000,t-1000,'delegate'],['stopped','a',false,t-86400000,t+86400000,'delegate'],['future','a',true,t+86400000,t+172800000,'delegate'],['accountant','',true,t-86400000,t+86400000,'accountant']]){
 await setDoc(doc(db,'institution/governance/members',id),{areaId:area,active,startsAt:Timestamp.fromMillis(start),endsAt:Timestamp.fromMillis(end),role});
 }
 });
 const auth=id=>env.authenticatedContext(id,{email_verified:true,firebase:{sign_in_provider:'google.com'},auth_time:Math.floor(t/1000)}).firestore();
 const owner=auth('owner'),delegate=auth('delegate'),anon=env.unauthenticatedContext().firestore();
 const ref=(db,area='a')=>doc(db,'institution/governance/syncProbes',area);
 const val=(who,revision,counter)=>({revision,counter,updatedBy:who,updatedAt:serverTimestamp()});
 await assertFails(setDoc(ref(delegate),val('delegate',1,0)));
 await assertSucceeds(setDoc(ref(owner),val('owner',1,0)));
 await assertSucceeds(getDoc(ref(delegate)));
 for(const id of ['other','expired','stopped','future','accountant','unknown']){const db=auth(id);await assertFails(getDoc(ref(db)));await assertFails(setDoc(ref(db),val(id,2,1)));}
 await assertFails(getDoc(ref(anon)));
 await assertFails(getDocs(collection(delegate,'institution/governance/syncProbes')));
 await assertFails(setDoc(ref(delegate),{...val('delegate',2,1),family:'not permitted'}));
 await assertFails(setDoc(ref(delegate),val('delegate',3,1)));
 await assertFails(setDoc(ref(delegate),val('owner',2,1)));
 await assertSucceeds(setDoc(ref(delegate),val('delegate',2,1)));
 await assertFails(setDoc(ref(owner),val('owner',2,1)));
 await assertSucceeds(setDoc(ref(owner),val('owner',3,2)));
 await assertFails(setDoc(doc(owner,'families/test'),{fake:true}));
 await assertFails(getDoc(doc(delegate,'families/test')));
 console.log('AMALONA SYNC PROBE TESTS PASSED');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
