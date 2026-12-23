'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {runtimeMode,activePilot,requireAction,guardedPilotFirestore,verifiedUid,MAX_WINDOW,CONTROL}=require('../functions/existing-project-release.cjs');
const now=1800000000000,auth={uid:'verifiedGoogleUid',token:{email_verified:true,firebase:{sign_in_provider:'google.com'}}};
const control={mode:'pilot',revision:12,startsAt:now-60000,endsAt:now+60000},permit={active:true,revision:12,endsAt:now+60000};
test('only existing project with explicit server flag enables pilot; demo stays loopback only',()=>{
 assert.equal(runtimeMode({GCLOUD_PROJECT:'amalona-3c58f'},false),'closed');
 assert.equal(runtimeMode({GCLOUD_PROJECT:'amalona-3c58f'},true),'pilot');
 for(const env of [{GCLOUD_PROJECT:'amalona-v7-test-abc'},{GCLOUD_PROJECT:'random'},{GCLOUD_PROJECT:'amalona-3c58f',GOOGLE_CLOUD_PROJECT:'other'},{GCLOUD_PROJECT:'amalona-3c58f',FIRESTORE_EMULATOR_HOST:'127.0.0.1:8180'},{GCLOUD_PROJECT:'amalona-3c58f',FUNCTIONS_EMULATOR:'true'}])assert.equal(runtimeMode(env,true),'closed');
 assert.equal(runtimeMode({FUNCTIONS_EMULATOR:'true',GCLOUD_PROJECT:'demo-amalona-v7',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9199',FIRESTORE_EMULATOR_HOST:'127.0.0.1:8180'},false),'emulator');
 assert.equal(runtimeMode({GCLOUD_PROJECT:'demo-amalona-v7'},true),'closed');
});
test('pilot expires, matches exact permit revision, and blocks migration and outside notifications',()=>{
 assert.equal(activePilot(control,permit,now),true);
 for(const [c,p] of [[null,permit],[control,null],[{...control,mode:'closed'},permit],[{...control,startsAt:now+1},permit],[{...control,endsAt:now+MAX_WINDOW+1},permit],[control,{...permit,active:false}],[control,{...permit,revision:11}],[control,{...permit,endsAt:now}],[control,{...permit,endsAt:control.endsAt+1}]])assert.equal(activePilot(c,p,now),false);
 assert.throws(()=>requireAction('closed','connect'),{code:'failed-precondition'});
 for(const action of ['migration','push','unknown'])assert.throws(()=>requireAction('pilot',action),{code:'failed-precondition'});
 for(const action of ['connect','institution','records','operations','messages'])assert.doesNotThrow(()=>requireAction('pilot',action));
 assert.doesNotThrow(()=>requireAction('emulator','migration'));
});
test('verified Google UID is required; email or self-declared role is not authorization',()=>{
 assert.equal(verifiedUid(auth),auth.uid);
 for(const a of [null,{...auth,uid:'a/b'},{...auth,uid:'..'},{...auth,token:{email_verified:true,firebase:{sign_in_provider:'password'}}},{...auth,token:{email_verified:false,firebase:{sign_in_provider:'google.com'}}}])assert.throws(()=>verifiedUid(a),{code:'unauthenticated'});
});
test('gate is checked inside every transaction before service reads or writes',async()=>{
 const state=new Map([[CONTROL,control],[CONTROL+'/accounts/'+auth.uid,permit]]);
 const events=[],db={doc:p=>p,collection:p=>p,runTransaction:async fn=>fn({get:async p=>{events.push(p);return {exists:state.has(p),data:()=>state.get(p)}},set:(p,d)=>{events.push('write:'+p);state.set(p,d)}})};
 const guarded=guardedPilotFirestore(db,auth,()=>now);
 const write=()=>guarded.runTransaction(async tx=>{tx.set('v7Institutions/synthetic',{test:true});return 'ok'});
 assert.equal(await write(),'ok');assert.deepEqual(events,[CONTROL,CONTROL+'/accounts/'+auth.uid,'write:v7Institutions/synthetic']);
 state.set(CONTROL+'/accounts/'+auth.uid,{...permit,active:false});
 await assert.rejects(write(),{code:'permission-denied'});assert.equal(events.filter(x=>x.startsWith('write:')).length,1);
});
test('current-project web configuration accepts only the exact official host and Firebase project number',async()=>{
 const {publicExistingConfig}=await import('../client/existing-project-config.mjs');
 const projectId='amalona-3c58f',host=projectId+'.web.app',number='852339330645',cfg={projectId,messagingSenderId:number,appId:'1:'+number+':web:abcdef1234567890',apiKey:'AIza'+'a'.repeat(35),authDomain:'unchecked.example.test',extra:'ignored'};
 const checked=publicExistingConfig(cfg,host);
 assert.equal(checked.authDomain,host);assert.equal(checked.extra,undefined);
 for(const change of [{projectId:'amalona-v7-test-abc'},{messagingSenderId:'111111'},{appId:'1:111111:web:abcdef'},{apiKey:'not-a-key'}])assert.throws(()=>publicExistingConfig({...cfg,...change},host));
 assert.throws(()=>publicExistingConfig(cfg,'amalona-3c58f.firebaseapp.com'));
 assert.throws(()=>publicExistingConfig(cfg,'localhost'));
});
