'use strict';
const assert=require('node:assert/strict'),{randomBytes}=require('node:crypto');
const requireFunctions=require('node:module').createRequire(require('node:path').resolve(__dirname,'../functions/package.json'));
const {initializeApp,deleteApp}=requireFunctions('firebase-admin/app');
const {getFirestore}=requireFunctions('firebase-admin/firestore');
const {scopedFirestore}=require('../functions/scoped-firestore.cjs');
const {guardedPilotFirestore,CONTROL}=require('../functions/existing-project-release.cjs');
const {createService}=require('../functions/domain.cjs');
const {createRecordsService}=require('../functions/records.cjs');
(async()=>{
 if(!['127.0.0.1:8180','localhost:8180'].includes(process.env.FIRESTORE_EMULATOR_HOST))throw Error('Refusing non-emulator Firestore');
 const app=initializeApp({projectId:'demo-amalona-v7'},'v7-pilot-'+randomBytes(5).toString('hex')),raw=getFirestore(app);
 try{
  const uid='pilot-'+randomBytes(8).toString('hex'),auth={uid,token:{email_verified:true,firebase:{sign_in_provider:'google.com'}}};
  const legit=scopedFirestore(raw),gate=guardedPilotFirestore(legit,auth),service=createService({db:gate}),records=createRecordsService({db:gate});
  const op=()=>randomBytes(16).toString('hex'),input={name:'Synthetic pilot institution',operationId:op()};
  await raw.doc(CONTROL).delete();await assert.rejects(service.create(auth,input),{code:'permission-denied'});
  const now=Date.now(),endsAt=now+3600000,control={mode:'pilot',revision:1,startsAt:now-60000,endsAt};
  await raw.doc(CONTROL).set(control);
  await assert.rejects(service.create(auth,input),{code:'permission-denied'});
  await raw.doc(CONTROL+'/accounts/'+uid).set({active:true,revision:1,endsAt});
  const {institutionId}=await service.create(auth,input);
  assert.equal((await records.getScope(auth,{institutionId})).role,'owner');
  await raw.doc(CONTROL+'/accounts/'+uid).update({active:false});
  await assert.rejects(records.getScope(auth,{institutionId}),{code:'permission-denied'});
  await assert.rejects(service.create(auth,{...input,operationId:op()}),{code:'permission-denied'});
  assert.equal((await raw.doc('v7Institutions/'+institutionId).get()).data().name,input.name);
  console.log('Transactional shared-project pilot gate denies missing/revoked access; no production request made.');
 }finally{await deleteApp(app)}
})().catch(e=>{console.error(e);process.exitCode=1});
