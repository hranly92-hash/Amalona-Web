const fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,writeBatch,serverTimestamp,Timestamp}=require('firebase/firestore');
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-amalona',firestore:{rules:fs.readFileSync('firestore.mailbox.candidate.rules','utf8')}});
 try{
 await env.clearFirestore();const t=Date.now();
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await setDoc(doc(db,'institution/governance'),{ownerUid:'owner'});for(const [id,area,active,end] of [['alice','a',true,t+86400000],['bob','a',true,t+86400000],['expired','a',true,t-1],['other','b',true,t+86400000]])await setDoc(doc(db,'institution/governance/members',id),{role:'delegate',areaId:area,active,startsAt:Timestamp.fromMillis(t-86400000),endsAt:Timestamp.fromMillis(end)})});
 const auth=id=>env.authenticatedContext(id,{email_verified:true,firebase:{sign_in_provider:'google.com'}}).firestore();
 const owner=auth('owner'),alice=auth('alice'),bob=auth('bob'),other=auth('other');
 const ref=(db,uid='alice',area='a',id='p1')=>doc(db,'institution/governance/mailboxes',uid,'areas',area,'parcels',id);
 const send=(db,who,uid,area,id,kind,dispatch,extra={})=>{const b=writeBatch(db),p=ref(db,uid,area,id);b.set(p,{kind,dispatch,parts:1,createdAt:serverTimestamp(),sender:who,...extra});b.set(doc(p,'chunks','0'),{index:0,cipher:'synthetic-cipher'});return b.commit()};
 await assertFails(send(owner,'owner','expired','a','p1','handover','p1'));
 await assertFails(send(owner,'owner','alice','b','p1','handover','p1'));
 await assertFails(send(alice,'alice','alice','a','p1','handover','p1'));
 await assertFails(send(owner,'owner','alice','a','p1','handover','p1',{name:'forbidden'}));
 await assertSucceeds(send(owner,'owner','alice','a','p1','handover','p1',{protocol:4}));
 await assertFails(send(owner,'owner','alice','a','badprotocol','handover','badprotocol',{protocol:3}));
 await assertSucceeds(getDoc(ref(alice)));await assertSucceeds(getDoc(doc(ref(alice),'chunks','0')));
 await assertFails(getDoc(ref(bob)));await assertFails(getDoc(doc(ref(bob),'chunks','0')));
 await assertFails(getDocs(collection(ref(other),'chunks')));
 await assertFails(setDoc(doc(ref(alice),'chunks','0'),{index:0,cipher:'changed'}));
 await assertFails(setDoc(doc(ref(owner),'chunks','1'),{index:1,cipher:'late'}));
 await assertFails(send(bob,'bob','alice','a','r1','return','p1'));
 await assertFails(send(alice,'alice','alice','a','bad-return','return','missing',{protocol:4}));
 await assertFails(send(owner,'owner','alice','a','old-no-protocol','handover','old-no-protocol'));
 await assertSucceeds(send(alice,'alice','alice','a','r1','return','p1',{protocol:4}));
 await assertSucceeds(getDoc(ref(owner,'alice','a','r1')));
 await assertFails(send(alice,'alice','alice','a','r1','return','p1'));
 await assertFails(getDoc(doc(owner,'families/test')));
 console.log('AMALONA MAILBOX RULES PASSED');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
