'use strict';
// Tokens are private server-side records. Push payloads are intentionally generic.
const {helpers:H}=require('./records.cjs');
const {fail,requireIdentity,requireOrg,validUid,digest,keys,root,member}=H;
const LIMIT=5,TTL=30*86400000;
const tokenPath=h=>'v7PushDevices/'+h,indexPath=u=>'v7PushAccounts/'+u;
function parse(data){keys(data,['token']);const t=data.token;if(typeof t!=='string'||!/^[A-Za-z0-9_:\-]{20,4096}$/.test(t))fail('invalid-argument','رمز الجهاز غير صالح.');return t}
const usable=(x,at)=>x&&typeof x.hash==='string'&&/^[a-f0-9]{64}$/.test(x.hash)&&Number.isSafeInteger(x.expiresAt)&&x.expiresAt>at;
const index=(v,at)=>Array.isArray(v?.devices)?v.devices.filter(x=>usable(x,at)):[];
const generic=Object.freeze({title:'آمالنا',body:'لديك إشعار جديد. افتح التطبيق للتحقق.'});
function createPushService({db,clock=()=>Date.now(),sendMulticast=null,webLink=null}){
 const read=async(tx,p)=>{const d=await tx.get(db.doc(p));return d.exists?d.data():null};
 const put=(tx,p,d)=>tx.set(db.doc(p),d);
 async function register(auth,data){const uid=requireIdentity(auth),token=parse(data),hash=digest(['push',token]);return db.runTransaction(async tx=>{
  const at=clock(),device=await read(tx,tokenPath(hash)),own=await read(tx,indexPath(uid));
  const oldUid=device?.uid,previous=oldUid&&oldUid!==uid&&validUid(oldUid)?await read(tx,indexPath(oldUid)):null;
  const devices=index(own,at).filter(x=>x.hash!==hash);
  if(devices.length>=LIMIT)fail('resource-exhausted','الحد الأقصى خمسة أجهزة. أوقف إشعارات جهاز آخر أولًا.');
  if(previous)put(tx,indexPath(oldUid),{devices:index(previous,at).filter(x=>x.hash!==hash)});
  const expiresAt=at+TTL;devices.push({hash,expiresAt});put(tx,indexPath(uid),{devices});put(tx,tokenPath(hash),{uid,token,expiresAt});return{registered:true,expiresAt};
 })}
 async function unregister(auth,data){const uid=requireIdentity(auth),token=parse(data),hash=digest(['push',token]);return db.runTransaction(async tx=>{
  const at=clock(),device=await read(tx,tokenPath(hash)),own=await read(tx,indexPath(uid));
  if(device?.uid===uid){tx.delete(db.doc(tokenPath(hash)));put(tx,indexPath(uid),{devices:index(own,at).filter(x=>x.hash!==hash)})}
  return{registered:false};
 })}
 async function deliveryCandidates(org,recipient){
  requireOrg(org);if(!validUid(recipient))return [];
  return db.runTransaction(async tx=>{const at=clock(),inst=await read(tx,root(org)),m=await read(tx,member(org,recipient)),own=await read(tx,indexPath(recipient));
   if(!inst?.active||m?.status!=='active'||(m.role==='owner'&&inst.ownerUid!==recipient)||!['owner','assistant','accountant','researcher','delegate'].includes(m.role))return [];
   const result=[];for(const x of index(own,at).slice(0,LIMIT)){const device=await read(tx,tokenPath(x.hash));if(device?.uid===recipient&&device.expiresAt>at&&typeof device.token==='string')result.push({hash:x.hash,token:device.token,expiresAt:device.expiresAt});}return result;
  });
 }
 async function removeInvalid(recipient,candidate){await db.runTransaction(async tx=>{const at=clock(),d=await read(tx,tokenPath(candidate.hash)),own=await read(tx,indexPath(recipient));if(d?.uid===recipient&&d.token===candidate.token&&d.expiresAt===candidate.expiresAt){tx.delete(db.doc(tokenPath(candidate.hash)));put(tx,indexPath(recipient),{devices:index(own,at).filter(x=>x.hash!==candidate.hash)})}})}
 async function deliver(org,notice){
  if(!sendMulticast||!notice||notice.kind!=='message'||notice.readAt!==null||!validUid(notice.recipientUid))return {sent:0};
  const recipient=notice.recipientUid,c=await deliveryCandidates(org,recipient);if(!c.length)return {sent:0};
  // Generic text only: no user/organization/family IDs or message body, even if a token becomes stale.
  const payload={tokens:c.map(x=>x.token),notification:generic,android:{ttl:300000},webpush:{headers:{TTL:'300'},...(webLink?{fcmOptions:{link:webLink}}:{})}};
  const res=await sendMulticast(payload);for(let i=0;i<c.length;i++)if(['messaging/registration-token-not-registered','messaging/invalid-registration-token'].includes(res.responses?.[i]?.error?.code))await removeInvalid(recipient,c[i]);
  return{sent:res.successCount||0};
 }
 return Object.freeze({register,unregister,deliver,deliveryCandidates});
}
module.exports={createPushService};
