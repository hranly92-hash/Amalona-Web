'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,serverTimestamp,Timestamp,collection,query,where,limit,getDocs,writeBatch}=require('firebase/firestore');
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-amalona',firestore:{rules:fs.readFileSync('firestore.fresh-start.rules','utf8')}});
 try{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore();await setDoc(doc(db,'institution/governance'),{ownerUid:'owner',pendingUid:'',revision:1});
   await setDoc(doc(db,'institution/governance/members/legacy'),{role:'delegate',areaId:'a',active:true});
   await setDoc(doc(db,'institution/governance/requests/legacy'),{name:'Previous',email:'legacy@example.com'});
  });
  const auth=uid=>env.authenticatedContext(uid,{email:uid+'@example.com',email_verified:true,firebase:{sign_in_provider:'google.com'}}).firestore();
  const owner=auth('owner'),legacy=auth('legacy'),other=auth('other'),root=db=>doc(db,'institutionFresh/governance');
  const data=uid=>({ownerUid:uid,pendingUid:'',revision:1,actorUid:uid,action:'initialize-fresh',updatedAt:serverTimestamp()});
  await assertFails(setDoc(root(legacy),data('legacy')));
  await assertFails(setDoc(root(other),data('other')));
  await assertFails(setDoc(root(owner),data('other')));
  await assertSucceeds(setDoc(root(owner),data('owner')));
  await assertSucceeds(getDoc(root(owner)));
  await assertFails(setDoc(root(owner),data('owner')));
  assert.equal((await getDoc(doc(owner,'institutionFresh/governance/members/legacy'))).exists(),false);
  assert.equal((await getDoc(doc(owner,'institutionFresh/governance/requests/legacy'))).exists(),false);
  assert.equal((await getDoc(doc(owner,'institution/governance/members/legacy'))).exists(),true);
  await assertSucceeds(setDoc(doc(legacy,'institutionFresh/governance/requests/legacy'),{name:'New application',email:'legacy@example.com',createdAt:serverTimestamp()}));
  await assertFails(getDoc(root(legacy)));
  // Exercise the actual production namespace and the exact onboarding inbox query.
  const now=Date.now();
  await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore();
   for(const [uid,area,active,exchange,end] of [['alice','a',true,true,now+86400000],['bob','a',true,true,now+86400000],['expired','a',true,true,now-1],['denied','a',true,false,now+86400000]]){
    await setDoc(doc(db,'institutionFresh/governance/members',uid),{role:'delegate',areaId:area,active,startsAt:Timestamp.fromMillis(now-86400000),endsAt:Timestamp.fromMillis(end),permissions:{exchange,progress:true,probe:true}});
   }
  });
  const inbox=(db,uid,area)=>getDocs(query(collection(root(db),'directExchange',uid,'areas',area,'operations'),where('direction','==','toMember'),limit(5000)));
  const alice=auth('alice');
  await assertSucceeds(inbox(alice,'alice','a'));
  await assertFails(inbox(alice,'alice','b'));
  await assertFails(inbox(auth('bob'),'alice','a'));
  await assertFails(inbox(auth('expired'),'expired','a'));
  await assertFails(inbox(auth('denied'),'denied','a'));
  const op=doc(root(owner),'directExchange','alice','areas','a','operations','initial');
  const batch=writeBatch(owner),digest='a'.repeat(64);
  batch.set(op,{protocol:4,direction:'toMember',sender:'owner',member:'alice',area:'a',parts:1,digest,createdAt:serverTimestamp()});
  batch.set(doc(op,'chunks','0'),{index:0,content:'synthetic'});
  await assertSucceeds(batch.commit());
  assert.equal((await assertSucceeds(inbox(alice,'alice','a'))).size,1);
  const incoming=doc(root(alice),'directExchange','alice','areas','a','operations','initial');
  await assertSucceeds(getDoc(doc(incoming,'chunks','0')));
  await assertSucceeds(setDoc(doc(incoming,'receipts','received'),{digest,actor:'alice',createdAt:serverTimestamp()}));
  await assertFails(getDoc(doc(root(auth('bob')),'directExchange','alice','areas','a','operations','initial')));

  const msg=(db,member='alice',area='a',id='message1')=>doc(root(db),'correspondence',member,'areas',area,'messages',id);
  const message=(sender,direction,member='alice',area='a')=>({member,area,sender,direction,kind:'طلب',subject:'Test',body:'Synthetic correspondence',attachment:{name:'',type:'',data:''},replyTo:'',createdAt:serverTimestamp(),readAt:null});
  await assertSucceeds(setDoc(msg(alice),message('alice','toAdmin')));
  await assertSucceeds(getDoc(msg(owner)));
  await assertFails(getDoc(msg(auth('bob'))));
  await assertFails(setDoc(msg(alice,'bob','a','forged'),message('alice','toAdmin','bob')));
  await assertFails(setDoc(msg(alice,'alice','b','wrongarea'),message('alice','toAdmin','alice','b')));
  await assertFails(setDoc(msg(alice,'alice','a','forgeadmin'),message('owner','toMember')));
  await assertFails(setDoc(msg(auth('expired'),'expired','a','expired'),message('expired','toAdmin','expired')));
  await assertSucceeds(setDoc(msg(owner,'alice','a','reply'),message('owner','toMember')));
  await assertFails(setDoc(msg(owner,'alice','a','badattachment'),{...message('owner','toMember'),attachment:{name:'bad.html',type:'text/html',data:'abc'}}));
  const {updateDoc,deleteDoc}=require('firebase/firestore');
  await assertFails(updateDoc(msg(alice),{readAt:serverTimestamp()}));
  await assertSucceeds(updateDoc(msg(owner),{readAt:serverTimestamp()}));
  await assertFails(updateDoc(msg(owner),{body:'modified'}));
  await assertSucceeds(updateDoc(msg(alice,'alice','a','reply'),{readAt:serverTimestamp()}));
  await assertFails(deleteDoc(msg(owner)));
  await assertFails(getDocs(collection(root(auth('bob')),'correspondence','alice','areas','a','messages')));
  await assertSucceeds(getDocs(collection(root(alice),'correspondence','alice','areas','a','messages')));

  // Separate authenticated clients receive server-confirmed live changes without polling.
  const {onSnapshot}=require('firebase/firestore');
  const stream=collection(root(alice),'correspondence','alice','areas','a','messages');
  const liveId='live-message';
  let stop;
  try{
   const arrived=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Live snapshot timed out')),15000);
    stop=onSnapshot(stream,s=>{if(s.docs.some(d=>d.id===liveId)){clearTimeout(timer);resolve()}},e=>{clearTimeout(timer);reject(e)});
   });
   await assertSucceeds(setDoc(msg(owner,'alice','a',liveId),message('owner','toMember')));
   await arrived;
  }finally{if(stop)stop()}
  console.log('Authenticated live correspondence passed');
  console.log('Private correspondence and recipient read receipts passed');
  console.log('Fresh institutional namespace and owner bootstrap passed');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
