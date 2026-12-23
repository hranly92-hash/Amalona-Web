'use strict';
// Fail closed. This module cannot create or enable a Firebase project.
const {DomainError}=require('./domain.cjs');
const {isIsolatedEmulator}=require('./runtime-mode.cjs');
const EXISTING_PROJECT='amalona-3c58f';
const CONTROL='v7Release/control';
const MAX_WINDOW=7*24*60*60*1000;
function runtimeMode(env,pilotEnabled){
 if(isIsolatedEmulator(env))return 'emulator';
 const id=env.GCLOUD_PROJECT||env.GOOGLE_CLOUD_PROJECT||'';
 if(id===EXISTING_PROJECT&&pilotEnabled===true&&env.FUNCTIONS_EMULATOR!=='true'&&
     !env.FIRESTORE_EMULATOR_HOST&&!env.FIREBASE_AUTH_EMULATOR_HOST&&
     (!env.GCLOUD_PROJECT||!env.GOOGLE_CLOUD_PROJECT||env.GCLOUD_PROJECT===env.GOOGLE_CLOUD_PROJECT))return 'pilot';
 return 'closed';
}
function verifiedUid(auth){
 const uid=auth?.uid;
 if(typeof uid!=='string'||!uid||uid.length>128||/[\/\\\u0000-\u001f]/.test(uid)||uid==='.'||uid==='..'||
     auth.token?.email_verified!==true||auth.token?.firebase?.sign_in_provider!=='google.com')
  throw new DomainError('unauthenticated','يلزم حساب Google مؤكد.');
 return uid;
}
function validTime(value){return Number.isSafeInteger(value)&&value>0;}
function activePilot(control,permit,at){
 return !!(control&&permit&&Number.isSafeInteger(at)&&
   control.mode==='pilot'&&Number.isSafeInteger(control.revision)&&control.revision>0&&
   validTime(control.startsAt)&&validTime(control.endsAt)&&
   control.startsAt<=at&&at<control.endsAt&&control.endsAt-control.startsAt<=MAX_WINDOW&&
   permit.active===true&&permit.revision===control.revision&&
   validTime(permit.endsAt)&&at<permit.endsAt&&permit.endsAt<=control.endsAt);
}
function requireAction(mode,action){
 if(mode==='closed')throw new DomainError('failed-precondition','الإصدار السابع غير مفعّل بعد.');
 if(mode==='pilot'&&!['connect','institution','records','operations','messages'].includes(action))
  throw new DomainError('failed-precondition','الترحيل والإشعارات الخارجية غير متاحة أثناء التحقق.');
}
function guardedPilotFirestore(db,auth,clock=Date.now){
 const uid=verifiedUid(auth);
 // Read the rollout documents inside EVERY service transaction. Changing either
 // document conflicts with an in-flight transaction and forces a fresh check.
 return Object.freeze({
  doc:db.doc,collection:db.collection,
  runTransaction:(callback,options)=>db.runTransaction(async tx=>{
   const c=await tx.get(db.doc(CONTROL)),p=await tx.get(db.doc(CONTROL+'/accounts/'+uid));
   if(!activePilot(c.exists?c.data():null,p.exists?p.data():null,clock()))
    throw new DomainError('permission-denied','هذا الحساب غير مفعّل للتحقق من الإصدار السابع.');
   return callback(tx);
  },options)
 });
}
module.exports={EXISTING_PROJECT,CONTROL,MAX_WINDOW,runtimeMode,activePilot,requireAction,verifiedUid,guardedPilotFirestore};
