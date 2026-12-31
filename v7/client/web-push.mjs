// Explicit opt-in only. Server push payloads never include personal or institution data.
export function createWebPush({cloud,app,messagingSdk,vapidKey,platform=globalThis}){
 let token='',uid='',busy=false;
 const supported=async()=>!!platform.Notification&&!!platform.navigator?.serviceWorker&&await messagingSdk.isSupported();
 async function enable(){
  if(busy)throw Error('push busy');busy=true;
  let currentToken='',registered=false;const identity=cloud.currentUser();
  try{
   if(!identity?.uid||!await supported())throw Error('push unsupported');
   if(await platform.Notification.requestPermission()!=='granted')throw Error('notification permission denied');
   if(cloud.currentUser()!==identity)throw Error('account changed');
   const registration=await platform.navigator.serviceWorker.register('/v7-messaging-sw.js',{scope:'/v7-push/'});
   const messaging=messagingSdk.getMessaging(app);
   currentToken=await messagingSdk.getToken(messaging,{vapidKey,serviceWorkerRegistration:registration});
   if(!currentToken||cloud.currentUser()!==identity)throw Error('push token or account invalid');
   await cloud.registerPush({token:currentToken});registered=true;
   if(cloud.currentUser()!==identity)throw Error('account changed');
   token=currentToken;uid=identity.uid;return true;
  }catch(e){if(currentToken){if(registered&&cloud.currentUser()===identity)await cloud.unregisterPush({token:currentToken}).catch(()=>{});await messagingSdk.deleteToken(messagingSdk.getMessaging(app)).catch(()=>{})}throw e}
  finally{busy=false}
 }
 async function disable(){
  if(busy)throw Error('push busy');busy=true;
  try{
   const identity=cloud.currentUser();if(!await supported())return;
   const messaging=messagingSdk.getMessaging(app);
   if(token&&uid===identity?.uid)await cloud.unregisterPush({token}).catch(()=>{});
   // Deleting the SDK token stops delivery even after a browser reload.
   await messagingSdk.deleteToken(messaging);token='';uid='';
  }finally{busy=false}
 }
 return Object.freeze({enable,disable});
}
