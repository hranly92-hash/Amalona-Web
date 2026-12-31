// This entry point is bundled ONLY for the loopback emulator build, never for Android/official hosting.
import {initializeApp} from 'firebase/app';
import * as authSdk from 'firebase/auth';
import * as firestoreSdk from 'firebase/firestore';
import * as functionsSdk from 'firebase/functions';
import {initializeAppCheck,CustomProvider} from 'firebase/app-check';
import {createV7Cloud} from './firebase-adapter.mjs';

const LOOPBACK=new Set(['127.0.0.1','localhost']);
if(location.protocol!=='http:'||!LOOPBACK.has(location.hostname)||!window.AmalonaWeb||typeof window.AmalonaNative?.workspaceId==='function'||typeof window.AmalonaNative?.checkAppUpdate==='function')throw Error('V7 emulator bundle can only run on a loopback browser');
const PROJECT='demo-amalona-v7',APP_ID='1:1234567890:web:0000000000000000000000';
const app=initializeApp({apiKey:'fake-api-key',authDomain:PROJECT+'.firebaseapp.com',projectId:PROJECT,appId:APP_ID},'amalona-v7-emulator');
const auth=authSdk.initializeAuth(app,{persistence:authSdk.inMemoryPersistence,popupRedirectResolver:authSdk.browserPopupRedirectResolver});
authSdk.connectAuthEmulator(auth,'http://127.0.0.1:9199',{disableWarnings:true});
const db=firestoreSdk.initializeFirestore(app,{localCache:firestoreSdk.memoryLocalCache()});
firestoreSdk.connectFirestoreEmulator(db,'127.0.0.1',8180);
const functions=functionsSdk.getFunctions(app,'us-central1');
functionsSdk.connectFunctionsEmulator(functions,'127.0.0.1',5101);
// The Functions emulator itself decodes unsigned App Check tokens in its debugging runtime.
// Enforcement in index.js remains on; this intentionally fake credential cannot attest a real device.
function emulatorAppCheckToken(){const now=Math.floor(Date.now()/1000),exp=now+3600,encode=x=>btoa(JSON.stringify(x)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');return {token:`${encode({alg:'none',typ:'JWT'})}.${encode({sub:APP_ID,aud:['projects/'+PROJECT],iss:'https://firebaseappcheck.googleapis.com/'+PROJECT,iat:now,exp})}.emulator`,expireTimeMillis:exp*1000}}
initializeAppCheck(app,{provider:new CustomProvider({getToken:async()=>emulatorAppCheckToken()}),isTokenAutoRefreshEnabled:false});
const adapter=createV7Cloud({auth,db,functions,authSdk,firestoreSdk,functionsSdk});
Object.defineProperty(window,'AmalonaV7TestCloud',{value:adapter,writable:false,configurable:false});
// These deliberately synthetic credentials are available solely within the local QA build.
Object.defineProperty(window,'AmalonaV7EmulatorTest',{value:Object.freeze({
 async signInSynthetic(id){if(typeof id!=='string'||!/^[a-z0-9_-]{1,60}$/.test(id))throw Error('Synthetic account ID invalid');await authSdk.signOut(auth);const result=await authSdk.signInWithCredential(auth,authSdk.GoogleAuthProvider.credential(JSON.stringify({sub:id,email:id+'@example.test',email_verified:true,name:'Synthetic '+id})));return {uid:result.user.uid,emailVerified:result.user.emailVerified,provider:(await result.user.getIdTokenResult()).signInProvider};},
 async signInAnonymous(){await authSdk.signOut(auth);const result=await authSdk.signInAnonymously(auth);return {uid:result.user.uid};},
 async token(){return auth.currentUser?.getIdToken()||'';},
 signOut:()=>authSdk.signOut(auth)
}),writable:false,configurable:false});
const banner=document.createElement('div');banner.dataset.v7EmulatorBanner='1';banner.setAttribute('role','status');banner.textContent='بيئة محاكاة منفصلة — بيانات اصطناعية فقط.';banner.style.cssText='position:fixed;z-index:100000;inset:auto 0 0;padding:4px;text-align:center;background:#fef3c7;color:#713f12;pointer-events:none;font-size:12px';document.body.append(banner);
window.dispatchEvent(new Event('amalona-v7-cloud-ready'));
