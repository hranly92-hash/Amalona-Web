// Only bundled by build-staging-candidate with separately supplied public config.
import {initializeApp} from 'firebase/app';
import * as authSdk from 'firebase/auth';
import * as firestoreSdk from 'firebase/firestore';
import * as functionsSdk from 'firebase/functions';
import {initializeAppCheck,ReCaptchaEnterpriseProvider} from 'firebase/app-check';
import * as messagingSdk from 'firebase/messaging';
import {createV7Cloud} from './firebase-adapter.mjs';
import {createWebPush} from './web-push.mjs';
const cfg=__AMALONA_V7_STAGE_CONFIG__;
if(location.protocol!=='https:'||location.hostname!==cfg.hostname||!window.AmalonaWeb||typeof window.AmalonaNative?.workspaceId==='function'||typeof window.AmalonaNative?.checkAppUpdate==='function')throw Error('Isolated HTTPS staging only');
// The local workspace is selected before this deferred module runs. A switch reloads
// the page and selects a different named Firebase Auth persistence namespace.
const workspaceId=access705entry?.id;
if(!access705local()||!/^ws-[a-f0-9]{32}$/.test(workspaceId||''))throw Error('Select a protected local workspace before connecting');
const canAccess=()=>access701ready&&!access705fault&&!access705switching&&access705entry?.id===workspaceId&&access705local()&&access701state()==='active';
const app=initializeApp({apiKey:cfg.apiKey,authDomain:cfg.authDomain,projectId:cfg.projectId,appId:cfg.appId,messagingSenderId:cfg.messagingSenderId},'amalona-v7-stage-'+workspaceId);
// Firebase persists only the Google authentication session in this workspace's named
// app. Cloud records use an in-memory cache, and all adapter data access is PIN-gated.
const auth=authSdk.initializeAuth(app,{persistence:[authSdk.browserLocalPersistence,authSdk.inMemoryPersistence],popupRedirectResolver:authSdk.browserPopupRedirectResolver});
initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(cfg.recaptchaSiteKey),isTokenAutoRefreshEnabled:true});
const db=firestoreSdk.initializeFirestore(app,{localCache:firestoreSdk.memoryLocalCache()});
const functions=functionsSdk.getFunctions(app,'us-central1');
const cloud=createV7Cloud({auth,db,functions,authSdk,firestoreSdk,functionsSdk,canAccess});
const push=createWebPush({cloud,app,messagingSdk,vapidKey:cfg.vapidKey});
const adapter=Object.freeze({...cloud,enablePush:push.enable,disablePush:push.disable,signOut:async()=>{await push.disable().catch(()=>{});await cloud.signOut()}});
Object.defineProperty(window,'AmalonaV7Cloud',{value:adapter,writable:false,configurable:false});
const banner=document.createElement('div');banner.dataset.v7StagingBanner='1';banner.textContent='آمالنا V7 — بيئة اختبار مستقلة. لا تستخدم بيانات أسر حقيقية.';banner.setAttribute('role','status');banner.style.cssText='position:fixed;z-index:100000;inset:auto 0 0;text-align:center;padding:4px;background:#fef3c7;color:#713f12;pointer-events:none;font-size:12px';document.body.append(banner);
window.dispatchEvent(new Event('amalona-v7-cloud-ready'));
