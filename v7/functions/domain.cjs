'use strict';
// All writes are server-side and transactionally update both membership indexes.
const { randomBytes, createHash } = require('node:crypto');
class DomainError extends Error { constructor(code,message){super(message);this.code=code;} }
function fail(code,msg){throw new DomainError(code,msg)}
function identity(auth){
 if(!auth?.uid || typeof auth.uid!=='string' || !/^[^/\u0000-\u001f]{1,128}$/.test(auth.uid) || auth.token?.email_verified!==true || auth.token?.firebase?.sign_in_provider!=='google.com')fail('unauthenticated','يلزم حساب Google مؤكد.');
 return auth.uid;
}
function str(value,max,what){if(typeof value!=='string'||!value.trim()||value.trim().length>max||/[\u0000-\u001f]/.test(value))fail('invalid-argument',what);return value.trim()}
function id(value){if(typeof value!=='string'||!/^org_[a-f0-9]{32}$/.test(value))fail('invalid-argument','معرف المؤسسة غير صالح.');return value}
function userId(value){if(typeof value!=='string'||! /^[^/\u0000-\u001f]{1,128}$/.test(value))fail('invalid-argument','معرف المستخدم غير صالح.');return value}
function input(data){if(!data||typeof data!=='object'||Array.isArray(data))fail('invalid-argument','الطلب غير صالح.');return data}
function operationId(value){if(typeof value!=='string'||! /^[a-f0-9]{32}$/.test(value))fail('invalid-argument','معرف العملية غير صالح.');return value}
const roleSet=new Set(['assistant','accountant','researcher','delegate']);
function memberRole(value){if(!roleSet.has(value))fail('invalid-argument','الدور غير صالح.');return value}
function root(org){return `v7Institutions/${org}`}
function member(org,uid){return `${root(org)}/members/${uid}`}
function request(org,uid){return `${root(org)}/requests/${uid}`}
function membership(uid,org){return `v7Users/${uid}/memberships/${org}`}
function account(uid){return `v7Accounts/${uid}`}
function operation(uid,op){return `v7Accounts/${uid}/operations/${op}`}
function createService({db,clock=()=>Date.now(),random=()=>randomBytes(16).toString('hex'),maxInstitutions=3}){
 const ref=path=>db.doc(path);
 const read=async(tx,path)=>{const s=await tx.get(ref(path));return s.exists?s.data():null};
 const write=(tx,path,data)=>tx.set(ref(path),data);
 const audit=(tx,org,op,uid,action,at,target='')=>write(tx,`${root(org)}/audit/${createHash('sha256').update(uid+'\0'+op).digest('hex')}`,{actor:uid,action,at,target});
 async function requireOwner(tx,org,uid){const o=await read(tx,root(org));const m=await read(tx,member(org,uid));if(!o?.active||o.ownerUid!==uid||m?.role!=='owner'||m.status!=='active')fail('permission-denied','هذه العملية لمدير المؤسسة فقط.');return o}
 async function create(auth,data={}){
  data=input(data);const uid=identity(auth),name=str(data.name,120,'أدخل اسم المؤسسة.'),op=operationId(data.operationId),org=id('org_'+random()),at=clock();
  return db.runTransaction(async tx=>{
   const done=await read(tx,operation(uid,op));if(done){if(done.action!=='create'||done.name!==name)fail('already-exists','معرف العملية مستخدم.');return {institutionId:done.org,name:done.name,role:'owner'}};
   const a=await read(tx,account(uid)),existing=await read(tx,root(org));
   if(existing)fail('aborted','تعذر إنشاء المعرف؛ أعد المحاولة.');
   if((a?.ownedCount||0)>=maxInstitutions)fail('resource-exhausted','بلغت الحد التجريبي للمؤسسات.');
   write(tx,root(org),{name,ownerUid:uid,active:true,createdAt:at,updatedAt:at});
   write(tx,member(org,uid),{role:'owner',status:'active',createdAt:at,updatedAt:at});
   write(tx,membership(uid,org),{institutionId:org,name,role:'owner',status:'active',updatedAt:at});
   write(tx,account(uid),{...(a||{}),ownedCount:(a?.ownedCount||0)+1,updatedAt:at});
   write(tx,operation(uid,op),{action:'create',org,name,at});audit(tx,org,op,uid,'create',at);
   return {institutionId:org,name,role:'owner'};
  });
 }
 async function join(auth,data={}){
  data=input(data);const uid=identity(auth),org=id(data.institutionId),name=str(data.name,120,'أدخل اسمك.'),op=operationId(data.operationId),at=clock();
  return db.runTransaction(async tx=>{
   const done=await read(tx,operation(uid,op));if(done){if(done.action!=='join'||done.org!==org||done.name!==name)fail('already-exists','معرف العملية مستخدم.');return {institutionId:org,status:'pending'}};
   const a=await read(tx,account(uid)),o=await read(tx,root(org)),m=await read(tx,member(org,uid)),r=await read(tx,request(org,uid));
   if(!o?.active)fail('not-found','لم يمكن العثور على المؤسسة.');
   if(m?.status==='active')fail('already-exists','أنت عضو في المؤسسة بالفعل.');
   if(r?.status==='pending')return {institutionId:org,status:'pending'};
   const day=Math.floor(at/86400000),joinCount=a?.joinDay===day?(a.joinCount||0):0;
   if(joinCount>=10)fail('resource-exhausted','بلغت حد الطلبات اليومي.');
   write(tx,account(uid),{...(a||{}),joinDay:day,joinCount:joinCount+1,updatedAt:at});
   write(tx,request(org,uid),{name,status:'pending',createdAt:at,updatedAt:at});
   write(tx,membership(uid,org),{institutionId:org,name:o.name,role:'',status:'pending',updatedAt:at});
   write(tx,operation(uid,op),{action:'join',org,name,at});audit(tx,org,op,uid,'join',at,uid);
   return {institutionId:org,status:'pending'};
  });
 }
 async function decide(auth,data={}){
  data=input(data);const uid=identity(auth),org=id(data.institutionId),target=userId(data.uid),decision=data.decision,op=operationId(data.operationId),at=clock();
  if(!['approve','reject','revoke','restore'].includes(decision))fail('invalid-argument','القرار غير صالح.');
  if(target===uid)fail('permission-denied','لا يمكن تعديل عضوية المالك.');
  const newRole=decision==='approve'?memberRole(data.role):null;
  return db.runTransaction(async tx=>{
   const o=await requireOwner(tx,org,uid),done=await read(tx,operation(uid,op));
   if(done){if(done.action!==decision||done.org!==org||done.target!==target||done.inputRole!==newRole)fail('already-exists','معرف العملية مستخدم.');return {institutionId:org,uid:target,status:done.status}};
   const r=await read(tx,request(org,target)),m=await read(tx,member(org,target));
   if(m?.role==='owner')fail('permission-denied','لا يمكن تعديل عضوية المالك.');
   let status,role;
   if(decision==='approve'||decision==='reject'){
    if(r?.status!=='pending'||m?.status==='active')fail('failed-precondition','لا يوجد طلب معلق صالح.');
    status=decision==='approve'?'active':'rejected';role=newRole||'';
    write(tx,request(org,target),{...r,status,updatedAt:at,decidedBy:uid});
    if(decision==='approve')write(tx,member(org,target),{name:r.name,role,status,revision:(m?.revision||0)+1,createdAt:m?.createdAt||at,updatedAt:at});
   }else{
    if(!m||!roleSet.has(m.role)||m.status!==(decision==='revoke'?'active':'revoked'))fail('failed-precondition','حالة العضوية لا تسمح بهذا الإجراء.');
    status=decision==='revoke'?'revoked':'active';role=m.role;
    write(tx,member(org,target),{...m,status,revision:(m.revision||1)+1,updatedAt:at});
   }
   write(tx,membership(target,org),{institutionId:org,name:o.name,role,status,updatedAt:at});
   write(tx,operation(uid,op),{action:decision,org,target,inputRole:newRole,status,at});audit(tx,org,op,uid,decision,at,target);
   return {institutionId:org,uid:target,status};
  });
 }
 return Object.freeze({create,join,decide});
}
module.exports={createService,DomainError};
