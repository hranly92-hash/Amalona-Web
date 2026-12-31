'use strict';
// Candidate V7 record model: exclusively scoped by verified UID and institution.
// Never read the legacy collections or accept an institution/actor inside a payload.
const {createHash}=require('node:crypto');
const {DomainError}=require('./domain.cjs');
const {familyDetails,preserveExistingDetails}=require('./family-details.cjs');
const fail=(c,m)=>{throw new DomainError(c,m)};
const validUid=x=>typeof x==='string'&&/^[^/\u0000-\u001f]{1,128}$/.test(x);
const validOrg=x=>typeof x==='string'&&/^org_[a-f0-9]{32}$/.test(x);
const validId=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const validOp=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
const generalManager=r=>r==='owner'||r==='assistant';
const fieldRole=r=>r==='delegate'||r==='researcher';
const requireIdentity=a=>{if(!validUid(a?.uid)||a.token?.email_verified!==true||a.token?.firebase?.sign_in_provider!=='google.com')fail('unauthenticated','يلزم حساب Google مؤكد.');return a.uid};
const requireOrg=x=>{if(!validOrg(x))fail('invalid-argument','معرف المؤسسة غير صالح.');return x};
const requireId=x=>{if(!validId(x))fail('invalid-argument','معرف السجل أو الحارة غير صالح.');return x};
const requireOp=x=>{if(!validOp(x))fail('invalid-argument','معرف العملية غير صالح.');return x};
const text=(x,max,required=false)=>{if(typeof x!=='string'||x.length>max||/[\u0000-\u001f]/.test(x)||required&&!x.trim())fail('invalid-argument','بيانات النص غير صالحة.');return x.trim()};
const integer=(x,min,max)=>{if(!Number.isSafeInteger(x)||x<min||x>max)fail('invalid-argument','القيمة العددية غير صالحة.');return x};
const keys=(x,allowed)=>{if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!allowed.includes(k)))fail('invalid-argument','الحقول المرسلة غير مدعومة.');return x};
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const root=o=>`v7Institutions/${o}`;
const area=(o,id)=>`${root(o)}/areas/${id}`;
const family=(o,id)=>`${root(o)}/families/${id}`;
const member=(o,u)=>`${root(o)}/members/${u}`;
const membership=(o,u)=>`v7Users/${u}/memberships/${o}`;
const operation=(u,op)=>`v7Accounts/${u}/operations/${op}`;
const basicFields=['name','spouse','governorate','district','docType','doc','phone','job','housing','tenure','category','income','health','need','notes'];
function familyPayload(raw){
 keys(raw,[...basicFields,'count','orphans','widows','active','areaId','members','membersComplete']);
 const result={areaId:requireId(raw.areaId),active:raw.active};if(typeof result.active!=='boolean')fail('invalid-argument','حالة الأسرة غير صالحة.');
 for(const k of basicFields)result[k]=text(raw[k]??'',k==='notes'||k==='health'?2000:k==='phone'||k==='doc'?160:240,k==='name');
 result.count=integer(raw.count,1,1000);result.orphans=integer(raw.orphans??0,0,result.count);result.widows=integer(raw.widows??0,0,result.count);if(result.orphans+result.widows>result.count)fail('invalid-argument','أعداد الأفراد غير متسقة.');
 return {...result,...familyDetails(raw,result.count,result.orphans,result.widows)};
}
function createRecordsService({db,clock=()=>Date.now()}){
 const read=async(tx,path)=>{const d=await tx.get(db.doc(path));return d.exists?d.data():null};
 const put=(tx,path,value)=>tx.set(db.doc(path),value);
 const audit=(tx,o,u,op,action,at,target)=>put(tx,`${root(o)}/audit/${digest([u,op])}`,{actor:u,action,at,target});
 async function access(tx,o,u,at,allowMigration=false){
  const inst=await read(tx,root(o)),m=await read(tx,member(o,u));
  if(!inst?.active||m?.status!=='active'||!['owner','assistant','accountant','researcher','delegate'].includes(m.role)||m.role==='owner'&&inst.ownerUid!==u)fail('permission-denied','لا توجد عضوية نشطة في المؤسسة.');
  if(inst.migrationLock){if(allowMigration)return {inst,m,scope:{institutionId:o,uid:u,role:m.role,migrationOnly:true,migrationPlanId:m.role==='owner'?inst.migrationLock:'',revision:m.revision||1}};fail('failed-precondition','المؤسسة مقفلة مؤقتًا لإتمام ترحيل البيانات.');}
  const hasTime=Number.isSafeInteger(m.startsAt)&&Number.isSafeInteger(m.endsAt)&&m.startsAt<=at&&at<m.endsAt;
  const scopedArea=fieldRole(m.role)&&hasTime&&validId(m.areaId)?await read(tx,area(o,m.areaId)):null;
  const assigned=!!scopedArea;
  return {inst,m,scope:{institutionId:o,uid:u,role:m.role,areaId:assigned?m.areaId:'',canManage:generalManager(m.role),canReadFamilies:generalManager(m.role)||assigned,canWriteFamilies:generalManager(m.role)||assigned,canResearch:generalManager(m.role)||assigned,canStock:generalManager(m.role),canAid:generalManager(m.role)||assigned,canFinance:generalManager(m.role)||m.role==='accountant',canMessage:true,canWork:generalManager(m.role)||m.role==='accountant'||assigned,managementContact:inst.ownerUid,assigned,startsAt:assigned?m.startsAt:null,endsAt:assigned?m.endsAt:null,revision:m.revision||1}};
 }
 async function getScope(auth,data){const u=requireIdentity(auth);keys(data,['institutionId']);const o=requireOrg(data.institutionId);return db.runTransaction(async tx=>(await access(tx,o,u,clock(),true)).scope)}
 async function assign(auth,data){
  const u=requireIdentity(auth);keys(data,['institutionId','uid','areaId','startsAt','endsAt','operationId']);const o=requireOrg(data.institutionId),target=data.uid,op=requireOp(data.operationId),a=requireId(data.areaId),start=integer(data.startsAt,0,8640000000000000),end=integer(data.endsAt,1,8640000000000000),at=clock();
  if(!validUid(target)||u===target||end<=start||end<=at||end-start>366*86400000)fail('invalid-argument','تحقق من المستخدم ومدة التكليف (حتى سنة).');
  const hash=digest(['assign',o,target,a,start,end]);
  return db.runTransaction(async tx=>{
   const {inst,scope}=await access(tx,o,u,at);if(!scope.canManage)fail('permission-denied','التكليف للإدارة فقط.');
   const m=await read(tx,member(o,target)),currentArea=await read(tx,area(o,a)),prior=await read(tx,operation(u,op));
   if(!m||m.status!=='active'||!fieldRole(m.role)||!currentArea)fail('failed-precondition','العضوية أو الحارة غير متاحة.');
   if(prior){if(prior.hash!==hash)fail('already-exists','معرف العملية مستخدم.');return prior.result}
   const revision=(m.revision||1)+1,result={institutionId:o,uid:target,areaId:a,revision};
   put(tx,member(o,target),{...m,areaId:a,startsAt:start,endsAt:end,revision,updatedAt:at});
   put(tx,membership(o,target),{institutionId:o,name:inst.name,role:m.role,status:'active',areaId:a,startsAt:start,endsAt:end,revision,updatedAt:at});
   put(tx,operation(u,op),{action:'assign',hash,result,at});audit(tx,o,u,op,'assign',at,target);return result;
  });
 }
 async function save(auth,data){
  const u=requireIdentity(auth);keys(data,['institutionId','collection','id','expectedRevision','operationId','record']);const o=requireOrg(data.institutionId),collection=data.collection,rid=requireId(data.id),rev=integer(data.expectedRevision,0,Number.MAX_SAFE_INTEGER-1),op=requireOp(data.operationId),at=clock();
  if(!['areas','families'].includes(collection))fail('invalid-argument','القسم غير متاح في هذه المرحلة.');
  const payload=collection==='areas'?{name:text(keys(data.record,['name']).name,120,true)}:familyPayload(data.record),hash=digest(['save',o,collection,rid,rev,payload]);
  return db.runTransaction(async tx=>{
   const {scope}=await access(tx,o,u,at);const ref=collection==='areas'?area(o,rid):family(o,rid),old=await read(tx,ref),prior=await read(tx,operation(u,op));
   if(collection==='areas'){if(!scope.canManage)fail('permission-denied','إدارة الحارات للإدارة فقط.');}
   else{
    if(!scope.canWriteFamilies||!scope.canManage&&(payload.areaId!==scope.areaId||old&&old.areaId!==scope.areaId))fail('permission-denied','الأسرة خارج نطاق الحارة المكلف بها.');
    const targetArea=await read(tx,area(o,payload.areaId));if(!targetArea)fail('failed-precondition','الحارة غير موجودة في المؤسسة.');
   }
   if(prior){if(prior.hash!==hash)fail('already-exists','معرف العملية مستخدم.');return prior.result}
   if((old?.revision||0)!==rev)fail('aborted','السجل تغيّر. حدّث البيانات قبل الحفظ.');
   if(collection==='families'){preserveExistingDetails(old,payload);if(payload.members.some(m=>m.events.length||m.aid.length)&&!old)fail('invalid-argument','السجل التاريخي الجديد يتطلب مسار الترحيل المخصص.');if(old){const known=new Set((old.members||[]).map(m=>m.id));if(payload.members.some(m=>!known.has(m.id)&&(m.events.length||m.aid.length)))fail('invalid-argument','لا يمكن إدخال تاريخ سابق عبر النموذج.');}}
   // Global sequence generation uses one per-institution counter, never a local number.
   let nextNumber=old?.number||0,counter=null;
   if(collection==='families'&&!old){counter=await read(tx,`${root(o)}/internal/familyCounter`);nextNumber=integer((counter?.last||1000)+1,1001,Number.MAX_SAFE_INTEGER);}
   const result={institutionId:o,collection,id:rid,revision:rev+1,...(collection==='families'?{number:nextNumber}:{})};
   put(tx,ref,{...payload,revision:result.revision,createdAt:old?.createdAt||at,updatedAt:at,updatedBy:u,...(collection==='families'?{number:nextNumber}:{})});
   if(counter!==null||collection==='families'&&!old)put(tx,`${root(o)}/internal/familyCounter`,{last:nextNumber});
   put(tx,operation(u,op),{action:'save',hash,result,at});audit(tx,o,u,op,'save-'+collection,at,rid);return result;
  });
 }
 return Object.freeze({getScope,assign,save,authorize:access});
}
module.exports={createRecordsService,familyPayload,helpers:{fail,validUid,requireIdentity,requireOrg,requireId,requireOp,text,integer,keys,digest,root,area,family,member,operation}};
