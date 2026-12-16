'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,getDocs,collection,serverTimestamp,Timestamp,writeBatch}=require('firebase/firestore');
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-amalona',firestore:{rules:fs.readFileSync('firestore.rules','utf8')}});
 try{
  await env.clearFirestore();
  const now=Date.now(),root=db=>doc(db,'institutionFresh/governance'),member=(db,id)=>doc(root(db),'members',id);
  const auth=uid=>env.authenticatedContext(uid,{email:uid+'@example.test',email_verified:true,auth_time:Math.floor(Date.now()/1000),firebase:{sign_in_provider:'google.com'}}).firestore();
  const data=(role,roles,areaId='',active=true)=>({name:'Synthetic staff',role,...(roles?{roles}:{}),areaId,active,operationMode:active?'active':'stopped',startsAt:Timestamp.fromMillis(now-86400000),endsAt:Timestamp.fromMillis(now+86400000),revision:1,updatedAt:serverTimestamp(),updatedBy:'owner',permissions:{exchange:!!areaId,progress:!!areaId,probe:!!areaId},draftLimit:0,pinResetRevision:0});
  await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore();await setDoc(root(db),{ownerUid:'owner',pendingUid:'',revision:1});
   for(const uid of ['a1','a2','acc','field','mixed','stopped','bad','duplicate','escalate'])await setDoc(doc(root(db),'requests',uid),{name:'Synthetic',email:uid+'@example.test',createdAt:serverTimestamp()});
  });
  const owner=auth('owner'),a1=auth('a1'),a2=auth('a2'),acc=auth('acc'),field=auth('field'),mixed=auth('mixed'),stopped=auth('stopped');
  await assertSucceeds(setDoc(member(owner,'a1'),data('assistant',['assistant','accountant'])));
  await assertSucceeds(setDoc(member(owner,'a2'),data('assistant')));
  await assertSucceeds(setDoc(member(owner,'acc'),data('accountant',['accountant'])));
  await assertSucceeds(setDoc(member(owner,'field'),data('researcher',['researcher','delegate'],'a')));
  await assertSucceeds(setDoc(member(owner,'mixed'),data('researcher',['researcher','assistant','accountant'],'b')));
  await assertSucceeds(setDoc(member(owner,'stopped'),data('assistant',['assistant'],'',false)));
  await assertFails(setDoc(member(owner,'bad'),data('assistant',['assistant','researcher'])));
  await assertFails(setDoc(member(owner,'duplicate'),data('assistant',['assistant','assistant'])));
  await assertFails(setDoc(member(a1,'escalate'),{...data('assistant',['assistant']),updatedBy:'a1'}));
  await assertSucceeds(getDocs(collection(root(a1),'members')));
  await assertSucceeds(getDocs(collection(root(a2),'requests')));
  await assertSucceeds(getDocs(collection(root(mixed),'members')));
  await assertFails(getDocs(collection(root(acc),'members')));
  await assertFails(getDocs(collection(root(stopped),'members')));
  await assertFails(setDoc(root(a1),{ownerUid:'a1',pendingUid:'',revision:2,actorUid:'a1',action:'accept',updatedAt:serverTimestamp()}));
  const update=async(db,actor,id,patch)=>{
   const old=(await getDoc(member(db,id))).data(),revision=old.revision+1,b=writeBatch(db);
   b.set(member(db,id),{...old,...patch,revision,updatedBy:actor,updatedAt:serverTimestamp()});
   b.set(doc(root(db),'accountAudit',id+'_'+revision),{memberUid:id,revision,action:'update',actor,at:serverTimestamp()});
   return b.commit();
  };
  await assertFails(update(a1,'a1','a1',{active:false,operationMode:'stopped'}));
  await assertFails(update(a1,'a1','a2',{active:false,operationMode:'stopped'}));
  await assertFails(update(a1,'a1','acc',{role:'assistant',roles:['assistant']}));
  const before=(await getDoc(member(a1,'acc'))).data();
  await assertFails(setDoc(member(a1,'acc'),{...before,active:false,operationMode:'stopped',revision:before.revision+1,updatedBy:'a1',updatedAt:serverTimestamp()}));
  await assertSucceeds(update(a1,'a1','acc',{active:false,operationMode:'stopped'}));
  await assertSucceeds(getDocs(collection(root(a1),'accountAudit')));
  const fin=db=>doc(root(db),'staffFinance','current');
  await assertSucceeds(setDoc(fin(owner),{body:'Synthetic aggregate only',updatedAt:serverTimestamp(),updatedBy:'owner'}));
  await assertSucceeds(getDoc(fin(a1)));await assertSucceeds(getDoc(fin(mixed)));
  await assertFails(getDoc(fin(acc)));await assertFails(getDoc(fin(field)));await assertFails(getDoc(fin(stopped)));
  await assertSucceeds(update(a2,'a2','acc',{active:true,operationMode:'active'}));
  await assertSucceeds(getDoc(fin(acc)));
  await assertFails(setDoc(fin(acc),{body:'Forged',updatedAt:serverTimestamp(),updatedBy:'acc'}));
  const task=(db,id)=>doc(root(db),'assignments','field','areas','a','items',id);
  const taskData=who=>({member:'field',area:'a',title:'Synthetic',note:'Task',due:'',priority:'عادية',state:'sent',progress:'',createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:who,updatedBy:who});
  await assertSucceeds(setDoc(task(a1,'t1'),taskData('a1')));
  await assertSucceeds(getDoc(task(field,'t1')));
  await assertFails(setDoc(task(acc,'t2'),taskData('acc')));
  await assertFails(setDoc(task(stopped,'t3'),taskData('stopped')));
  const msg=(db,id)=>doc(root(db),'correspondence','field','areas','a','messages',id);
  const msgData=who=>({member:'field',area:'a',sender:who,direction:'toMember',kind:'توجيه',subject:'Synthetic',body:'Message',attachment:{name:'',type:'',data:''},replyTo:'',createdAt:serverTimestamp(),readAt:null});
  await assertSucceeds(setDoc(msg(a1,'m1'),msgData('a1')));await assertSucceeds(getDoc(msg(field,'m1')));
  await assertFails(setDoc(msg(acc,'m2'),msgData('acc')));
  await assertFails(getDoc(doc(root(a1),'backups','latest')));
  await assertFails(getDoc(doc(root(a1),'directExchange','field','areas','a','operations','secret')));
  await assertFails(getDoc(doc(root(acc),'families','f1')));
  assert.equal((await getDoc(root(owner))).data().ownerUid,'owner');
  console.log('MULTIPLE STAFF ROLES, ASSISTANT DELEGATION, REVOCATION, AUDIT, FINANCE SUMMARY AND OWNER ISOLATION PASSED');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
