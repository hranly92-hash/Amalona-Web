'use strict';
const assert=require('node:assert/strict'),{randomBytes}=require('node:crypto');
const requireFunctions=require('node:module').createRequire(require('node:path').resolve(__dirname,'../functions/package.json'));
const {initializeApp,deleteApp}=requireFunctions('firebase-admin/app');
const {getFirestore}=requireFunctions('firebase-admin/firestore');
const {makePlan}=require('../client/migration-plan.js'),{createMigrationService}=require('../functions/migration.cjs');
const {createService}=require('../functions/domain.cjs'),{createRecordsService}=require('../functions/records.cjs'),{createOperationsService}=require('../functions/operations.cjs'),{createMessagesService}=require('../functions/messages.cjs');
(async()=>{
 if(!process.env.FIRESTORE_EMULATOR_HOST)throw Error('Real transaction test refuses non-emulator Firestore.');
 const app=initializeApp({projectId:'demo-amalona-v7'},'v7-emulator-'+randomBytes(4).toString('hex')),db=getFirestore(app);
 try{
  const users=createService({db}),records=createRecordsService({db}),op=()=>randomBytes(16).toString('hex'),auth=uid=>({uid,token:{email_verified:true,firebase:{sign_in_provider:'google.com'}}});
  const prefix='t'+randomBytes(8).toString('hex'),owner=auth(prefix+'owner'),delegate=auth(prefix+'delegate'),other=auth(prefix+'other');
  const p={name:'Synthetic A',operationId:op()},[sameA,sameB]=await Promise.all([users.create(owner,p),users.create(owner,p)]);assert.equal(sameA.institutionId,sameB.institutionId);
  const a=sameA.institutionId,b=(await users.create(other,{name:'Synthetic B',operationId:op()})).institutionId;
  const save=(u,o,c,id,record,revision=0)=>records.save(u,{institutionId:o,collection:c,id,record,expectedRevision:revision,operationId:op()});
  await save(owner,a,'areas','a',{name:'Area A'});await save(other,b,'areas','a',{name:'Area B'});
  await users.join(delegate,{institutionId:a,name:'Delegate',operationId:op()});await users.decide(owner,{institutionId:a,uid:delegate.uid,role:'delegate',decision:'approve',operationId:op()});
  await records.assign(owner,{institutionId:a,uid:delegate.uid,areaId:'a',startsAt:Date.now()-1000,endsAt:Date.now()+86400000,operationId:op()});const f={name:'Synthetic family',areaId:'a',count:4,orphans:0,widows:0,active:true};
  const two=await Promise.all([save(delegate,a,'families','f1',f),save(owner,a,'families','f2',f)]);assert.deepEqual(two.map(r=>r.number).sort(),[1001,1002]);
  assert.equal((await save(other,b,'families','f1',f)).number,1001);
  await assert.rejects(save(delegate,b,'families','f2',f),{code:'permission-denied'});
  const operations=createOperationsService({db}),msgs=createMessagesService({db});const cmd=(u,o,action,payload,operationId=op())=>operations.command(u,{institutionId:o,action,payload,operationId});
  const research=await cmd(owner,a,'researchCreate',{familyId:'f1',year:2026});await cmd(delegate,a,'researchUpdate',{id:research.id,status:'completed',notes:'Synthetic',expectedRevision:1});
  await cmd(owner,a,'stockCreate',{id:'s',name:'Blankets',unit:'piece'});await cmd(owner,a,'stockAdjust',{id:'s',quantity:3,direction:'in',notes:'Synthetic',expectedRevision:1});await cmd(owner,a,'campaignCreate',{id:'c',name:'Winter',stockId:'s',areaId:'a'});
  const delivered=await Promise.allSettled(['f1','f2'].map(familyId=>cmd(delegate,a,'distribute',{campaignId:'c',familyId,quantity:2,notes:''})));assert.equal(delivered.filter(x=>x.status==='fulfilled').length,1);assert.equal((await db.doc(`v7Institutions/${a}/stock/s`).get()).data().quantity,1);
  const voucher={currency:'YER',kind:'receipt',amountMinor:10000,party:'Synthetic',description:'Synthetic'};await cmd(owner,a,'voucher',voucher);const out=await cmd(owner,a,'voucher',{...voucher,kind:'payment',amountMinor:5000});await cmd(owner,a,'voucherReverse',{id:out.id,reason:'Synthetic reversal'});assert.equal((await db.doc(`v7Institutions/${a}/financialBalances/YER`).get()).data().balanceMinor,10000);
  const msg=await msgs.send(delegate,{institutionId:a,recipientUid:owner.uid,text:'Synthetic message',operationId:op()});await msgs.markRead(owner,{institutionId:a,messageId:msg.id});assert.notEqual((await db.doc(`v7Institutions/${a}/notifications/${msg.id}`).get()).data().readAt,null);
  const migration=createMigrationService({db}),plan=await makePlan({version:1,areas:[{id:'x',name:'Synthetic legacy area'}],families:[{id:'y',number:2345,name:'Synthetic legacy family',area:'x',count:1,orphans:0,widows:0,active:true,members:[{name:'Synthetic person',age:'10'}]}]});const migrationArgs={institutionId:a,manifest:plan.manifest,planId:plan.planId};await assert.rejects(migration.start(delegate,migrationArgs),{code:'permission-denied'});await migration.start(owner,migrationArgs);const res=await migration.append(owner,{institutionId:a,planId:plan.planId,index:0,rows:plan.batches[0]});assert.equal(res.status,'staged');assert.equal((await db.doc(`v7Institutions/${a}/migrationJobs/${plan.planId}/families/legacy_y`).get()).data().number,2345);assert.equal((await db.doc(`v7Institutions/${a}/families/legacy_y`).get()).exists,false);
  await users.decide(owner,{institutionId:a,uid:delegate.uid,decision:'revoke',operationId:op()});await assert.rejects(records.getScope(delegate,{institutionId:a}),{code:'permission-denied'});
  assert.equal((await db.doc(`v7Institutions/${a}/families/f1`).get()).data().name,'Synthetic family');console.log('V7 actual Firestore transaction and concurrent numbering verification passed (emulator only).');
 }finally{await deleteApp(app)}
})().catch(e=>{console.error(e);process.exitCode=1});
