'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{validateStagingConfig}=require('../staging-config.cjs'),{isStagingProject}=require('../functions/runtime-mode.cjs'),{createPushService}=require('../functions/push.cjs');
const sample={projectId:'amalona-v7-test-qa123',authDomain:'amalona-v7-test-qa123.web.app',apiKey:'AIza'+'a'.repeat(35),appId:'1:1234567890:web:abcdef1234567890',messagingSenderId:'1234567890',recaptchaSiteKey:'a'.repeat(40),vapidKey:'b'.repeat(87)};
test('real staging build rejects production, emulator, mismatched host, credential-like keys and invalid public IDs',()=>{
 assert.equal(validateStagingConfig(sample).hostname,sample.authDomain);
 for(const id of ['amalona-3c58f','demo-amalona-v7','other','amalona-v7-test-ab-']){assert.equal(isStagingProject(id),false);assert.throws(()=>validateStagingConfig({...sample,projectId:id}))}
 for(const change of [{authDomain:'amalona-3c58f.web.app'},{privateKey:'secret'},{appId:'1:9999999:web:123'},{vapidKey:''},{apiKey:'fake'}])assert.throws(()=>validateStagingConfig({...sample,...change}))
});
function setup(){const state=new Map();let serial=Promise.resolve(),now=1_800_000_000_000,payloads=[],invalid='';
 const db={doc:p=>p,runTransaction(fn){const r=serial.then(async()=>{const writes=new Map(),deletes=new Set();const result=await fn({get:async p=>{assert.equal(writes.size+deletes.size,0);return{exists:state.has(p),data:()=>structuredClone(state.get(p))}},set:(p,d)=>writes.set(p,structuredClone(d)),delete:p=>deletes.add(p)});for(const p of deletes)state.delete(p);for(const [p,d] of writes)state.set(p,d);return result});serial=r.catch(()=>{});return r}};
 const org='org_'+'a'.repeat(32),other='org_'+'b'.repeat(32),member=(o,u,status='active')=>state.set('v7Institutions/'+o+'/members/'+u,{role:'delegate',status});state.set('v7Institutions/'+org,{active:true,ownerUid:'owner'});state.set('v7Institutions/'+other,{active:true,ownerUid:'other'});member(org,'staff');member(org,'other');
 const push=createPushService({db,clock:()=>now,sendMulticast:async p=>{payloads.push(p);return{successCount:p.tokens.filter(t=>t!==invalid).length,responses:p.tokens.map(t=>t===invalid?{error:{code:'messaging/registration-token-not-registered'}}:{success:true})}},webLink:'https://amalona-v7-test-qa123.web.app/'});
 const auth=uid=>({uid,token:{email_verified:true,firebase:{sign_in_provider:'google.com'}}}),token=i=>'synthetic_'+String(i).padStart(24,'0'),notice={kind:'message',recipientUid:'staff',readAt:null,body:'private contents',familyName:'private family'};
 return{push,auth,token,org,other,member,notice,payloads,advance:()=>now+=31*86400000,markInvalid:t=>invalid=t,state};
}
test('register/transfer/unregister isolates token ownership and limits active devices',async()=>{
 const {push,auth,token,org}=setup();await assert.rejects(push.register(null,{token:token(1)}),{code:'unauthenticated'});await assert.rejects(push.register(auth('staff'),{token:'bad'}),{code:'invalid-argument'});
 await Promise.all(Array.from({length:5},(_,i)=>push.register(auth('staff'),{token:token(i)})));
 await assert.rejects(push.register(auth('staff'),{token:token(5)}),{code:'resource-exhausted'});assert.equal((await push.deliveryCandidates(org,'staff')).length,5);
 await push.register(auth('other'),{token:token(0)});assert.equal((await push.deliveryCandidates(org,'staff')).length,4);assert.equal((await push.deliveryCandidates(org,'other')).length,1);
 await push.unregister(auth('staff'),{token:token(0)});assert.equal((await push.deliveryCandidates(org,'other')).length,1);
 await push.unregister(auth('other'),{token:token(0)});assert.deepEqual(await push.deliveryCandidates(org,'other'),[]);
});
test('push never exposes personal details, stops for revoked/expired/other-tenant and drops invalid tokens',async()=>{
 const s=setup();await s.push.register(s.auth('staff'),{token:s.token(1)});await s.push.register(s.auth('staff'),{token:s.token(2)});
 assert.equal((await s.push.deliver(s.other,s.notice)).sent,0);s.markInvalid(s.token(1));assert.equal((await s.push.deliver(s.org,s.notice)).sent,1);
 assert.equal(s.payloads.length,1);const p=s.payloads[0];assert.deepEqual(p.tokens,[s.token(1),s.token(2)]);assert.deepEqual(p.notification,{title:'آمالنا',body:'لديك إشعار جديد. افتح التطبيق للتحقق.'});assert.equal(p.data,undefined);assert.ok(!JSON.stringify(p).includes('private'));assert.equal((await s.push.deliveryCandidates(s.org,'staff')).length,1);
 s.member(s.org,'staff','revoked');assert.equal((await s.push.deliver(s.org,s.notice)).sent,0);
 s.member(s.org,'staff');s.advance();assert.equal((await s.push.deliver(s.org,s.notice)).sent,0);
});
test('web push requires explicit permission and binds registration to current identity',async()=>{
 const {createWebPush}=await import('../client/web-push.mjs');const user={uid:'one'},events=[];let identity=user,permission='granted';
 const platform={Notification:{requestPermission:async()=>permission},navigator:{serviceWorker:{register:async(p,o)=>{events.push([p,o.scope]);return {}}}}};
 const cloud={currentUser:()=>identity,registerPush:async d=>events.push(['register',d.token]),unregisterPush:async d=>events.push(['unregister',d.token])};
 const sdk={isSupported:async()=>true,getMessaging:()=>({}),getToken:async()=> 'token',deleteToken:async()=>events.push(['delete'])};
 const push=createWebPush({cloud,app:{},messagingSdk:sdk,vapidKey:'key',platform});
 permission='denied';await assert.rejects(push.enable(),/permission/);assert.deepEqual(events,[]);
 permission='granted';await push.enable();await push.disable();assert.deepEqual(events,[['/v7-messaging-sw.js','/v7-push/'],['register','token'],['unregister','token'],['delete']]);
 identity=null;await assert.rejects(push.enable(),/unsupported/);
});
