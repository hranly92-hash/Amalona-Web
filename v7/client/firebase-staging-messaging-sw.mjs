import {initializeApp} from 'firebase/app';
import {getMessaging,onBackgroundMessage} from 'firebase/messaging/sw';
const cfg=__AMALONA_V7_STAGE_CONFIG__;
if(self.location.protocol!=='https:'||self.location.hostname!==cfg.hostname)throw Error('Staging worker only');
const app=initializeApp({apiKey:cfg.apiKey,authDomain:cfg.authDomain,projectId:cfg.projectId,appId:cfg.appId,messagingSenderId:cfg.messagingSenderId},'amalona-v7-staging');
// Firebase automatically displays notification payloads in the background.
// No message body, user name, family name or institution ID is in the push payload.
onBackgroundMessage(getMessaging(app),()=>{});
