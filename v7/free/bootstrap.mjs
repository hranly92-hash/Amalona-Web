// Existing web host only. Never initialize the new Firebase instance before an explicit Settings action.
import {initializeApp,deleteApp} from 'firebase/app';
import * as authSdk from 'firebase/auth';
import * as firestoreSdk from 'firebase/firestore';
import {createFreeInstitutionCloud} from './adapter.mjs';
import {EXISTING_HOST,publicExistingConfig} from '../client/existing-project-config.mjs';
const supportedHost=()=>location.protocol==='https:'&&location.hostname===EXISTING_HOST&&!!window.AmalonaWeb&&!window.AmalonaNative;
const currentWorkspace=()=>supportedHost()&&access705local()&&/^ws-[a-f0-9]{32}$/.test(access705entry?.id||'')&&access701ready&&!access705fault&&!access705switching&&access701state()==='active'?access705entry.id:'';
if(supportedHost()){
 let session=null,pending=null;
 const publicError=message=>Object.assign(new Error(message),{publicMessage:message});
 Object.defineProperty(window,'AmalonaV7Cloud',{get:()=>session&&session.workspace===currentWorkspace()?session.api:null,configurable:false});
 const prepare=async()=>{
  const workspace=currentWorkspace();if(!workspace)throw publicError('افتح مساحة العمل المحمية بالرمز أولاً.');
  if(session?.workspace===workspace)return session.api;
  if(pending){if(pending.workspace===workspace)return pending.promise;throw publicError('انتظر اكتمال الاتصال السابق.');}
  const canAccess=()=>currentWorkspace()===workspace;
  const promise=(async()=>{
   let app,auth;
   try{
    if(session){const old=session;session=null;await authSdk.signOut(old.auth);await deleteApp(old.app);}
    const response=await fetch('/__/firebase/init.json',{cache:'no-store',redirect:'error'});if(!response.ok)throw Error('config unavailable');
    const cfg=publicExistingConfig(await response.json(),location.hostname);if(!canAccess())throw Error('workspace changed');
    app=initializeApp(cfg,'amalona-v7-free-'+workspace);
    auth=authSdk.initializeAuth(app,{persistence:[authSdk.browserLocalPersistence,authSdk.inMemoryPersistence],popupRedirectResolver:authSdk.browserPopupRedirectResolver});
    const db=firestoreSdk.initializeFirestore(app,{localCache:firestoreSdk.memoryLocalCache()});
    const api=createFreeInstitutionCloud({auth,db,authSdk,firestoreSdk,canAccess});
    if(!canAccess())throw Error('workspace changed');
    session={workspace,app,auth,api};window.dispatchEvent(new Event('amalona-v7-cloud-ready'));return api;
   }catch(e){if(auth)await authSdk.signOut(auth).catch(()=>{});if(app)await deleteApp(app).catch(()=>{});throw publicError('تعذر تهيئة الربط السحابي. لم تتغير بيانات العمل الحالية.');}
  })();pending={workspace,promise};try{return await promise}finally{pending=null;}
 };
 Object.defineProperty(window,'AmalonaV7PrepareExisting',{value:prepare,writable:false,configurable:false});
 window.dispatchEvent(new Event('amalona-v7-cloud-ready'));
}
