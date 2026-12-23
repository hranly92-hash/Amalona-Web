// Optional, explicitly initiated connection INSIDE the existing local workspace.
// The legacy auth app, local database, and production updater remain untouched.
import {initializeApp,deleteApp} from 'firebase/app';
import * as authSdk from 'firebase/auth';
import * as firestoreSdk from 'firebase/firestore';
import * as functionsSdk from 'firebase/functions';
import {initializeAppCheck,ReCaptchaEnterpriseProvider} from 'firebase/app-check';
import {createV7Cloud} from './firebase-adapter.mjs';
import {EXISTING_HOST,publicExistingConfig} from './existing-project-config.mjs';
const siteKey=__AMALONA_EXISTING_APPCHECK_KEY__;
const supported=()=>location.protocol==='https:'&&location.hostname===EXISTING_HOST&&!!window.AmalonaWeb&&!window.AmalonaNative&&access705local()&&/^ws-[a-f0-9]{32}$/.test(access705entry?.id||'');
if(supported()){
 const workspaceId=access705entry.id;
 const canAccess=()=>supported()&&access705entry?.id===workspaceId&&access701ready&&!access705fault&&!access705switching&&access701state()==='active';
 let pending=null;
 const publicError=message=>Object.assign(new Error(message),{publicMessage:message});
 const prepare=async()=>{
  if(!canAccess())throw publicError('افتح مساحة العمل المحمية بالرمز أولاً.');
  if(window.AmalonaV7Cloud)return window.AmalonaV7Cloud;
  if(pending)return pending;
  pending=(async()=>{
   let app;
   try{
    const response=await fetch('/__/firebase/init.json',{cache:'no-store',redirect:'error'});
    if(!response.ok)throw Error('config unavailable');
    const cfg=publicExistingConfig(await response.json(),location.hostname);
    if(!canAccess())throw Error('workspace changed');
    app=initializeApp(cfg,'amalona-v7-existing-'+workspaceId);
    const auth=authSdk.initializeAuth(app,{persistence:[authSdk.browserLocalPersistence,authSdk.inMemoryPersistence],popupRedirectResolver:authSdk.browserPopupRedirectResolver});
    initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(siteKey),isTokenAutoRefreshEnabled:true});
    const db=firestoreSdk.initializeFirestore(app,{localCache:firestoreSdk.memoryLocalCache()});
    const functions=functionsSdk.getFunctions(app,'us-central1'),cloud=createV7Cloud({auth,db,functions,authSdk,firestoreSdk,functionsSdk,canAccess});
    if(!canAccess())throw Error('workspace changed');
    const api=Object.freeze({...cloud,pilotMode:true,signIn:async()=>{
     const user=await cloud.signIn();
     try{const result=await cloud.checkConnection();if(!result.available||result.mode!=='pilot')throw Error('wrong release mode');return user;}
     catch(e){await cloud.signOut().catch(()=>{});throw publicError('خدمة V7 ليست مفعّلة لهذا الحساب بعد. يمكنك متابعة العمل الحالي دون تغيير بياناته.');}
    }});
    Object.defineProperty(window,'AmalonaV7Cloud',{value:api,writable:false,configurable:false});
    window.dispatchEvent(new Event('amalona-v7-cloud-ready'));
    return api;
   }catch(e){if(app)await deleteApp(app).catch(()=>{});throw publicError('تعذر تهيئة اتصال V7. لم تتغير بياناتك أو سحابة الإصدار الحالي.');}
  })();
  try{return await pending;}finally{pending=null;}
 };
 Object.defineProperty(window,'AmalonaV7PrepareExisting',{value:prepare,writable:false,configurable:false});
 window.dispatchEvent(new Event('amalona-v7-cloud-ready'));
}
