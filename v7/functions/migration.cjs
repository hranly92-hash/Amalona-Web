'use strict';
// Staged family import with exclusive, resumable activation into an empty tenant.
const {familyPayload,helpers:H}=require('./records.cjs');
const {fail,requireIdentity,requireOrg,requireId,integer,keys,root,member}=H;
const {createHash}=require('node:crypto'),historical=require('./legacy-operational.cjs');
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(stable(x))).digest('hex');
const sha=x=>{if(typeof x!=='string'||! /^[a-f0-9]{64}$/.test(x))fail('invalid-argument','بصمة النقل غير صالحة.');return x};
const collections={area:'areas',family:'families',research:'research',cash:'legacyCashRegisters',stock:'stock',legacyCampaign:'legacyCampaigns',legacyDelivery:'legacyDistributions',legacyStaff:'legacyStaff',workTask:'workTasks'},counters={area:'areas',family:'families',research:'research',cash:'cashRegisters',stock:'stockItems',legacyCampaign:'legacyCampaigns',legacyDelivery:'legacyDistributions',legacyStaff:'legacyStaff',workTask:'workTasks'};
const countKeys=Object.values(counters),totals=x=>Object.fromEntries(countKeys.map(k=>[k,x[k]||0]));
const activated=x=>Object.fromEntries(countKeys.map(k=>[k,x['activated_'+k]??(k==='areas'?x.activatedAreas:k==='families'?x.activatedFamilies:0)??0]));
const activatedFields=x=>Object.fromEntries(countKeys.map(k=>['activated_'+k,x[k]]));
function checkCounts(current,expected,done){for(const k of countKeys)if(current[k]<0||current[k]>(expected[k]||0)||done&&current[k]!== (expected[k]||0))fail('failed-precondition','إجماليات الترحيل لا تطابق الخطة.');}
function manifestOf(raw){const v=raw?.version;keys(raw,['version','areas','families','hashes',...(v>=2?['research','cashRegisters']:[]),...(v>=3?['stockItems','legacyCampaigns','legacyDistributions']:[]),...(v===4?['legacyStaff','workTasks']:[])]);if(![1,2,3,4].includes(v)||!Array.isArray(raw.hashes)||!raw.hashes.length||raw.hashes.length>1500)fail('invalid-argument','قائمة النقل غير صالحة.');return{version:v,areas:integer(raw.areas,1,2000),families:integer(raw.families,0,10000),...(v>=2?{research:integer(raw.research,0,25000),cashRegisters:integer(raw.cashRegisters,0,10000)}:{}),...(v>=3?{stockItems:integer(raw.stockItems,0,2000),legacyCampaigns:integer(raw.legacyCampaigns,0,5000),legacyDistributions:integer(raw.legacyDistributions,0,25000)}:{}),...(v===4?{legacyStaff:integer(raw.legacyStaff,0,5000),workTasks:integer(raw.workTasks,0,25000)}:{}),hashes:raw.hashes.map(sha)}}
function historicalPayload(fn,x){try{return fn(x)}catch(e){fail('invalid-argument',e.message)}}
function createMigrationService({db,clock=()=>Date.now()}){
 const read=async(tx,p)=>{const s=await tx.get(db.doc(p));return s.exists?s.data():null},put=(tx,p,v)=>tx.set(db.doc(p),v);
 const jobPath=(o,p)=>root(o)+'/migrationJobs/'+p;
 async function owner(tx,o,u){const org=await read(tx,root(o)),m=await read(tx,member(o,u));if(!org?.active||org.ownerUid!==u||m?.role!=='owner'||m.status!=='active')fail('permission-denied','ترحيل البيانات لمالك المؤسسة فقط.');return org;}
 async function start(auth,data){const u=requireIdentity(auth);keys(data,['institutionId','manifest','planId']);const o=requireOrg(data.institutionId),manifest=manifestOf(data.manifest),plan=sha(data.planId);if(digest(manifest)!==plan)fail('invalid-argument','بصمة خطة النقل غير مطابقة.');
  return db.runTransaction(async tx=>{await owner(tx,o,u);const path=jobPath(o,plan),old=await read(tx,path),guard=await read(tx,root(o)+'/internal/migrationGuard');if(old){return{institutionId:o,planId:plan,next:old.next,status:old.status,...totals(old),people:old.people}}if((guard?.plans||[]).length>=3)fail('resource-exhausted','بلغت المؤسسة حد ثلاث خطط ترحيل مرحلية.');put(tx,path,{manifest,ownerUid:u,status:'staging',next:0,...totals({}),people:0,maxNumber:1000,createdAt:clock()});put(tx,root(o)+'/internal/migrationGuard',{plans:[...(guard?.plans||[]),plan]});return{institutionId:o,planId:plan,next:0,status:'staging',...totals({}),people:0};})
 }
 async function append(auth,data){const u=requireIdentity(auth);keys(data,['institutionId','planId','index','rows']);const o=requireOrg(data.institutionId),plan=sha(data.planId),index=integer(data.index,0,1499),rows=data.rows;if(!Array.isArray(rows)||!rows.length||rows.length>20||Buffer.byteLength(JSON.stringify(rows),'utf8')>500000)fail('invalid-argument','دفعة نقل غير صالحة.');const fingerprint=digest(rows);
  // Validate only the canonical fields and parse all family members before any transaction.
  const clean=rows.map(row=>{keys(row,['kind','id','number','record']);const id=requireId(row.id);
   if(row.kind==='research'){const record=historicalPayload(historical.research,row.record);if(row.number!==undefined||id!=='r_'+H.digest([record.familyId,record.year]).slice(0,40))fail('invalid-argument','معرف البحث غير مطابق.');return {kind:'research',id,record}}
   if(!id.startsWith('legacy_'))fail('invalid-argument','معرف سجل من خارج خطة النقل.');
   if(row.kind==='area'){keys(row.record,['name']);if(row.number!==undefined)fail('invalid-argument','رقم حارة غير مدعوم.');return{kind:'area',id,record:{name:H.text(row.record.name,120,true)}}}
   if(row.kind==='family')return{kind:'family',id,number:integer(row.number,1,Number.MAX_SAFE_INTEGER-1),record:familyPayload(row.record)};
   if(row.kind==='cash'){if(row.number!==undefined)fail('invalid-argument','رقم كشف غير مدعوم.');return{kind:'cash',id,record:historicalPayload(historical.cash,row.record)}}
   if(['stock','legacyCampaign','legacyDelivery','legacyStaff','workTask'].includes(row.kind)){if(row.number!==undefined)fail('invalid-argument','رقم سجل غير مدعوم.');const validator={stock:historical.stock,legacyCampaign:historical.campaign,legacyDelivery:historical.delivery,legacyStaff:historical.staff,workTask:historical.workTask}[row.kind];return{kind:row.kind,id,record:historicalPayload(validator,row.record)}}
   fail('invalid-argument','نوع سجل غير مدعوم.')});
  return db.runTransaction(async tx=>{await owner(tx,o,u);const path=jobPath(o,plan),job=await read(tx,path);if(!job||job.manifest.hashes[index]!==fingerprint)fail('failed-precondition','هذه الدفعة لا تطابق خطة النقل.');if(index<job.next)return{institutionId:o,planId:plan,next:job.next,status:job.status,...totals(job),people:job.people};if(job.status!=='staging'||index!==job.next)fail('failed-precondition','ترتيب دفعات النقل غير صحيح.');
   const prepared=[],receipt=[],seen=new Set(),seenNumbers=new Set(),counts=totals(job),checks=new Map();
   const pending=async p=>prepared.find(([k])=>k===p)?.[1]||await read(tx,p);
   const check=async p=>checks.has(p)?checks.get(p):await read(tx,p);
   const checkKey=(kind,id)=>path+'/'+kind+'Checks/'+id;
   let people=job.people,maxNumber=job.maxNumber,expectedReserved=job.expectedReserved||0,usedReserved=job.usedReserved||0,expectedDelivered=job.expectedDelivered||0,usedDelivered=job.usedDelivered||0;
   for(const row of clean){const dest=path+'/'+collections[row.kind]+'/'+row.id;if(seen.has(dest)||await read(tx,dest))fail('already-exists','سجل مكرر في خطة النقل.');seen.add(dest);counts[counters[row.kind]]++;
    const stamp={revision:1,createdAt:clock(),updatedAt:clock(),updatedBy:u};let value,numberPath;
    if(row.kind==='area')value={...row.record,...stamp};
    else if(row.kind==='family'){const target=path+'/areas/'+row.record.areaId;if(!seen.has(target)&&!await read(tx,target))fail('failed-precondition','حارة الأسرة غير موجودة في الخطة.');numberPath=path+'/numbers/'+row.number;value={...row.record,number:row.number,...stamp};people+=row.record.members.length;maxNumber=Math.max(maxNumber,row.number);}
    else if(row.kind==='research'){const target=path+'/families/'+row.record.familyId,f=prepared.find(([p])=>p===target)?.[1]||await read(tx,target);if(!f)fail('failed-precondition','أسرة البحث غير موجودة في الخطة.');value={...row.record,number:f.number,areaId:f.areaId,status:historical.mapState[row.record.legacyState],notes:'',...stamp}}
    else if(row.kind==='cash'){numberPath=path+'/cashNumbers/'+row.record.number;value={...row.record,...stamp}}
    else if(row.kind==='stock'){
     value={...row.record,reservedQuantity:row.record.legacyReservedQuantity,...stamp};checks.set(checkKey('stock',row.id),{used:0});expectedReserved+=row.record.legacyReservedQuantity;
    }else if(row.kind==='legacyCampaign'){
     const r=row.record,stock=await pending(path+'/stock/'+r.stockId);if(!stock)fail('failed-precondition','صنف الحملة غير موجود في الخطة.');
     if(r.areaId&&!await pending(path+'/areas/'+r.areaId))fail('failed-precondition','حارة الحملة غير موجودة.');
     // Quota map identifiers are historical, not authorizations. Only managers can read the archive.
     const k=checkKey('stock',r.stockId),old=await check(k),remaining=r.allocatedQuantity-r.distributedQuantity;
     if(!old||old.used+remaining>stock.legacyReservedQuantity)fail('failed-precondition','الحجوزات لا تطابق رصيد الصنف التاريخي.');
     checks.set(k,{used:old.used+remaining});checks.set(checkKey('legacyCampaign',row.id),{used:0});usedReserved+=remaining;expectedDelivered+=r.distributedQuantity;
     value={...r,stockName:stock.name,unit:stock.unit,remainingQuantity:remaining,reconciledAt:0,...stamp};
    }else if(row.kind==='legacyDelivery'){
     const r=row.record,camp=await pending(path+'/legacyCampaigns/'+r.campaignId),f=await pending(path+'/families/'+r.familyId);
     if(!camp||!await pending(path+'/areas/'+r.areaId))fail('failed-precondition','الحملة أو حارة التسليم غير موجودة.');
     const k=checkKey('legacyCampaign',r.campaignId),old=await check(k);if(!old||old.used+r.quantity>camp.distributedQuantity)fail('failed-precondition','التسليم يتجاوز صافي الحملة.');
     checks.set(k,{used:old.used+r.quantity});usedDelivered+=r.quantity;
     value={...r,campaignName:camp.name,stockName:camp.stockName,unit:camp.unit,familyNumber:f?.number||0,familyName:r.familyName||f?.name||'',...stamp};
    }else if(row.kind==='legacyStaff'){if(row.record.areaId&&!await pending(path+'/areas/'+row.record.areaId))fail('failed-precondition','حارة الموظف غير موجودة.');value={...row.record,...stamp};
    }else if(row.kind==='workTask'){const r=row.record;if(r.areaId&&!await pending(path+'/areas/'+r.areaId))fail('failed-precondition','حارة التكليف غير موجودة.');const staff=r.legacyStaffId?await pending(path+'/legacyStaff/'+r.legacyStaffId):null;
     value={...r,assigneeUid:'',assigneeName:'',legacyStaffName:staff?.name||'',needsReassignment:!!r.legacyStaffId,recentEvents:[],...stamp};
    }else fail('invalid-argument','نوع سجل غير معروف.');
    if(numberPath){if(seenNumbers.has(numberPath)||await read(tx,numberPath))fail('already-exists','رقم سجل مكرر في الخطة.');seenNumbers.add(numberPath);prepared.push([numberPath,row.kind==='family'?{familyId:row.id}:{recordId:row.id}]);}
    prepared.push([dest,value]);receipt.push({kind:row.kind,id:row.id,hash:digest(value),...(['family','cash'].includes(row.kind)?{number:value.number}:{})});
   }
   const next=index+1,done=next===job.manifest.hashes.length;checkCounts(counts,job.manifest,done);if(done&&(expectedReserved!==usedReserved||expectedDelivered!==usedDelivered))fail('failed-precondition','إجماليات حجوزات أو تسليمات الحملات غير متطابقة.');
   for(const [k,v] of checks)put(tx,k,v);for(const [p,v] of prepared)put(tx,p,v);put(tx,path+'/batches/'+index,{rows:receipt,fingerprint});const status=done?'staged':'staging';put(tx,path,{...job,next,status,...counts,people,maxNumber,expectedReserved,usedReserved,expectedDelivered,usedDelivered,updatedAt:clock()});return{institutionId:o,planId:plan,next,status,...counts,people};
  })
 }
 // Only the owner may see status summaries; staged/partial rows remain inaccessible to client SDKs.
 const progress=(o,plan,job)=>({institutionId:o,planId:plan,status:job.status,next:job.next,...totals(job),people:job.people,totalBatches:job.manifest.hashes.length,activationNext:job.activationNext||0,purgeRemaining:job.purgeRemaining||0});
 async function list(auth,data){const u=requireIdentity(auth);keys(data,['institutionId']);const o=requireOrg(data.institutionId);return db.runTransaction(async tx=>{const org=await owner(tx,o,u),guard=await read(tx,root(o)+'/internal/migrationGuard'),jobs=[];for(const plan of guard?.plans||[]){const j=await read(tx,jobPath(o,plan));if(j)jobs.push(progress(o,plan,j))}return{institutionId:o,lock:org.migrationLock||'',jobs};})}
 const activationInput=(auth,data,extra=[])=>{const u=requireIdentity(auth);keys(data,['institutionId','planId',...extra]);return{u,o:requireOrg(data.institutionId),plan:sha(data.planId)}};
 const operational=['areas','families','research','campaigns','distributions','stock','stockMovements','vouchers','financialBalances','legacyCashRegisters','legacyCampaigns','legacyDistributions','legacyStaff','workTasks','taskEvents','messages','notifications'];
 async function beginActivation(auth,data){
  const {u,o,plan}=activationInput(auth,data);
  return db.runTransaction(async tx=>{const org=await owner(tx,o,u),path=jobPath(o,plan),job=await read(tx,path);if(!job)fail('not-found','خطة الترحيل غير موجودة.');if(job.status==='active')return progress(o,plan,job);if(job.status==='activating'&&org.migrationLock===plan)return progress(o,plan,job);if(job.status!=='staged'||org.migrationLock||org.migrationCompletedPlan||job.next!==job.manifest.hashes.length)fail('failed-precondition','الخطة غير جاهزة للتفعيل.');if(await read(tx,root(o)+'/internal/familyCounter'))fail('failed-precondition','المؤسسة ليست فارغة.');
   for(const c of operational){const q=await tx.get(db.collection(root(o)+'/'+c).limit(1));if(!q.empty)fail('failed-precondition','التفعيل يتطلب مؤسسة جديدة فارغة دون سجلات تشغيلية.');}
   // Require all newly staged plans to provide a batch receipt format; old candidates must re-stage.
   const first=await read(tx,path+'/batches/0'),last=await read(tx,path+'/batches/'+(job.next-1));if(!first||!last)fail('failed-precondition','أعد تهيئة النسخة بخطة الترحيل الحديثة.');
   const updated={...job,status:'activating',activationNext:0,...activatedFields(totals({})),activationStartedAt:clock()};put(tx,root(o),{...org,migrationLock:plan,updatedAt:clock()});put(tx,path,updated);return progress(o,plan,updated);
  })
 }
 async function readBatch(tx,path,job,index){const receipt=await read(tx,path+'/batches/'+index);if(!receipt||receipt.fingerprint!==job.manifest.hashes[index]||!Array.isArray(receipt.rows)||!receipt.rows.length||receipt.rows.length>20)fail('failed-precondition','دفعة الترحيل غير متطابقة.');const rows=[];for(const r of receipt.rows){if(!Object.hasOwn(collections,r.kind))fail('failed-precondition','نوع سجل مرحلي غير صالح.');const id=requireId(r.id),collection=collections[r.kind],source=await read(tx,path+'/'+collection+'/'+id);if(!source||digest(source)!==r.hash||['family','cash'].includes(r.kind)&&source.number!==r.number)fail('failed-precondition','تعذر التحقق من السجل المرحلي.');rows.push({...r,collection,source});}return rows;}
 async function activateBatch(auth,data){
  const {u,o,plan}=activationInput(auth,data,['index']),index=integer(data.index,0,1499);
  return db.runTransaction(async tx=>{const org=await owner(tx,o,u),path=jobPath(o,plan),job=await read(tx,path);if(!job)fail('not-found','الخطة غير موجودة.');if(job.status==='active'||job.status==='activating'&&index<job.activationNext)return progress(o,plan,job);
   if(org.migrationLock!==plan||job.status!=='activating'||index!==job.activationNext)fail('failed-precondition','ترتيب تفعيل الدفعة غير صحيح.');const rows=await readBatch(tx,path,job,index),prepared=[];const counts=activated(job);
   for(const r of rows){const dest=root(o)+'/'+r.collection+'/'+r.id;if(await read(tx,dest))fail('already-exists','سجل موجود؛ لم تُستبدل أي بيانات.');prepared.push([dest,{...r.source,migrationPlanId:plan}]);counts[counters[r.kind]]++;}
   const next=index+1,done=next===job.manifest.hashes.length;checkCounts(counts,job,done);
   if(done&&await read(tx,root(o)+'/internal/familyCounter'))fail('failed-precondition','عداد الأسرة موجود؛ أوقف التفعيل.');
   for(const [dest,value] of prepared)put(tx,dest,value);const updated={...job,status:done?'active':'activating',activationNext:next,...activatedFields(counts),updatedAt:clock()};if(done){
    put(tx,root(o)+'/internal/familyCounter',{last:job.maxNumber});put(tx,root(o),{...org,migrationLock:'',migrationCompletedPlan:plan,updatedAt:clock()});put(tx,root(o)+'/audit/'+digest(['migration-activate',plan]),{actor:u,action:'migration-activate',target:plan,at:clock(),...counts});}
   put(tx,path,updated);return progress(o,plan,updated);
  })
 }
 async function beginRollback(auth,data){const {u,o,plan}=activationInput(auth,data);return db.runTransaction(async tx=>{const org=await owner(tx,o,u),path=jobPath(o,plan),job=await read(tx,path);if(!job||org.migrationLock!==plan||!['activating','rollingBack'].includes(job.status))fail('failed-precondition','لا يمكن التراجع بعد التفعيل الكامل.');if(job.status==='rollingBack')return progress(o,plan,job);
  const empty=job.activationNext===0,updated={...job,status:empty?'staged':'rollingBack',updatedAt:clock()};if(empty)put(tx,root(o),{...org,migrationLock:'',updatedAt:clock()});put(tx,path,updated);return progress(o,plan,updated);})}
 async function rollbackBatch(auth,data){const {u,o,plan}=activationInput(auth,data,['index']),index=integer(data.index,0,1499);return db.runTransaction(async tx=>{const org=await owner(tx,o,u),path=jobPath(o,plan),job=await read(tx,path);if(!job)fail('not-found','الخطة غير موجودة.');if(job.status==='staged'&&job.activationNext===0||job.status==='rollingBack'&&index>=job.activationNext)return progress(o,plan,job);if(org.migrationLock!==plan||job.status!=='rollingBack'||index!==job.activationNext-1)fail('failed-precondition','ترتيب التراجع غير صحيح.');
  const rows=await readBatch(tx,path,job,index),destinations=[];const counts=activated(job);for(const r of rows){const dest=root(o)+'/'+r.collection+'/'+r.id,live=await read(tx,dest);if(!live||live.migrationPlanId!==plan||digest(live)!==digest({...r.source,migrationPlanId:plan}))fail('failed-precondition','سجل تغير؛ تم إيقاف التراجع لحماية البيانات.');destinations.push(dest);counts[counters[r.kind]]--;}
  const done=index===0;checkCounts(counts,done?totals({}):job,done);for(const dest of destinations)tx.delete(db.doc(dest));const updated={...job,status:done?'staged':'rollingBack',activationNext:index,...activatedFields(counts),updatedAt:clock()};if(done){put(tx,root(o),{...org,migrationLock:'',updatedAt:clock()});put(tx,root(o)+'/audit/'+digest(['migration-rollback',plan,job.activationStartedAt]),{actor:u,action:'migration-rollback',target:plan,at:clock()});}put(tx,path,updated);return progress(o,plan,updated);})}
 // Erase only staged copies, not live data. Reverse batch order makes cleanup resumable.
 async function beginPurge(auth,data){const {u,o,plan}=activationInput(auth,data);return db.runTransaction(async tx=>{const org=await owner(tx,o,u),path=jobPath(o,plan),job=await read(tx,path),guard=await read(tx,root(o)+'/internal/migrationGuard');if(!job)return{institutionId:o,planId:plan,status:'purged',purgeRemaining:0};if(org.migrationLock===plan||!['staging','staged','active','purging'].includes(job.status))fail('failed-precondition','أكمل التفعيل أو التراجع أولًا.');if(job.status==='purging')return progress(o,plan,job);if(job.next===0){tx.delete(db.doc(path));put(tx,root(o)+'/internal/migrationGuard',{plans:(guard?.plans||[]).filter(x=>x!==plan)});return{institutionId:o,planId:plan,status:'purged',purgeRemaining:0};}const updated={...job,status:'purging',purgeRemaining:job.next,purgeStartedAt:clock()};put(tx,path,updated);return progress(o,plan,updated);})}
 async function purgeBatch(auth,data){const {u,o,plan}=activationInput(auth,data,['index']),index=integer(data.index,0,1499);return db.runTransaction(async tx=>{const org=await owner(tx,o,u),path=jobPath(o,plan),job=await read(tx,path),guard=await read(tx,root(o)+'/internal/migrationGuard');if(!job)return{institutionId:o,planId:plan,status:'purged',purgeRemaining:0};if(org.migrationLock===plan||job.status!=='purging')fail('failed-precondition','حذف النسخة المرحلية غير متاح.');if(index>=job.purgeRemaining)return progress(o,plan,job);if(index!==job.purgeRemaining-1)fail('failed-precondition','ترتيب تنظيف الدفعات غير صحيح.');const rows=await readBatch(tx,path,job,index);for(const r of rows){tx.delete(db.doc(path+'/'+r.collection+'/'+r.id));if(r.kind==='family')tx.delete(db.doc(path+'/numbers/'+r.number));if(r.kind==='cash')tx.delete(db.doc(path+'/cashNumbers/'+r.number));if(r.kind==='stock'||r.kind==='legacyCampaign')tx.delete(db.doc(path+'/'+r.kind+'Checks/'+r.id));}tx.delete(db.doc(path+'/batches/'+index));if(index===0){tx.delete(db.doc(path));put(tx,root(o)+'/internal/migrationGuard',{plans:(guard?.plans||[]).filter(x=>x!==plan)});return{institutionId:o,planId:plan,status:'purged',purgeRemaining:0};}const updated={...job,purgeRemaining:index,updatedAt:clock()};put(tx,path,updated);return progress(o,plan,updated);})}
 return Object.freeze({start,append,list,beginActivation,activateBatch,beginRollback,rollbackBatch,beginPurge,purgeBatch});

}
module.exports={createMigrationService,manifestOf};
