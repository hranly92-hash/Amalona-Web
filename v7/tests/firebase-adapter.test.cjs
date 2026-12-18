'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {isIsolatedEmulator}=require('../functions/runtime-mode.cjs');
test('automatic cloud enablement only in exact isolated demo emulator',()=>{
 const env={FUNCTIONS_EMULATOR:'true',GCLOUD_PROJECT:'demo-amalona-v7',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9199',FIRESTORE_EMULATOR_HOST:'127.0.0.1:8180'};
 assert.equal(isIsolatedEmulator(env),true);assert.equal(isIsolatedEmulator({}),false);
 for(const key of Object.keys(env)){assert.equal(isIsolatedEmulator({...env,[key]:'incorrect'}),false);assert.equal(isIsolatedEmulator({...env,[key]:undefined}),false)}
});
test('verified provider enforced and stale response rejected even for same UID',async()=>{
 const {createV7Cloud}=await import('../client/firebase-adapter.mjs');
 const user={uid:'owner',emailVerified:true,providerData:[{providerId:'google.com'}]},auth={currentUser:null};let resolve;
 const adapter=createV7Cloud({auth,db:{},functions:{},authSdk:{},firestoreSdk:{},functionsSdk:{httpsCallable:()=>()=>new Promise(r=>resolve=r)}});
 for(const u of [null,{...user,emailVerified:false},{...user,providerData:[{providerId:'password'}]}]){
  auth.currentUser=u;assert.equal(adapter.currentUser(),null);await assert.rejects(adapter.getScope('a'),/verified Google/);
 }
 auth.currentUser=user;const old=adapter.getScope('a');auth.currentUser={...user};resolve({data:{institutionId:'a'}});await assert.rejects(old,/session changed/);
 const next=adapter.getScope('b');resolve({data:{institutionId:'b'}});assert.deepEqual(await next,{institutionId:'b'});
});
test('local PIN gate blocks cloud identity and late reads when workspace is locked',async()=>{
 const {createV7Cloud}=await import('../client/firebase-adapter.mjs');const user={uid:'owner',emailVerified:true,providerData:[{providerId:'google.com'}]},auth={currentUser:user};let unlocked=false,resolve;
 const adapter=createV7Cloud({auth,db:{},functions:{},authSdk:{},firestoreSdk:{},functionsSdk:{httpsCallable:()=>()=>new Promise(r=>resolve=r)},canAccess:()=>unlocked});
 assert.equal(adapter.currentUser(),null);await assert.rejects(adapter.signIn(),/locked/);await assert.rejects(adapter.getScope('a'),/verified Google/);
 unlocked=true;assert.equal(adapter.currentUser(),user);const pending=adapter.getScope('a');unlocked=false;resolve({data:{institutionId:'a'}});await assert.rejects(pending,/session changed/);
 unlocked=true;const fresh=adapter.getScope('a');resolve({data:{institutionId:'a'}});assert.deepEqual(await fresh,{institutionId:'a'});
});
