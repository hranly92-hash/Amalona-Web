'use strict';
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {defineBoolean}=require('firebase-functions/params');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {createService,DomainError}=require('./domain.cjs');
initializeApp();
const enabled=defineBoolean('AMALONA_V7_ENABLE',{default:false});
const service=createService({db:getFirestore()});
function callable(action){return onCall({region:'us-central1',maxInstances:3,timeoutSeconds:30,enforceAppCheck:true},async req=>{
 if(!enabled.value())throw new HttpsError('failed-precondition','الإصدار السابع غير مفعّل بعد.');
 try{return await action(req.auth,req.data)}catch(e){if(e instanceof DomainError)throw new HttpsError(e.code,e.message);console.error('V7 operation failed',e?.code||'unknown');throw new HttpsError('internal','تعذر تنفيذ العملية. أعد المحاولة.');}
})}
exports.v7CreateInstitution=callable(service.create);
exports.v7RequestMembership=callable(service.join);
exports.v7DecideMembership=callable(service.decide);
