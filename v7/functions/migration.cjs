'use strict';
// Staged family import. Never reads legacy paths or overwrites the active database.
const {familyPayload,helpers:H}=require('./records.cjs');
const {fail,requireIdentity,requireOrg,requireId,integer,keys,root,member}=H;
const {createHash}=require('node:crypto');
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(stable(x))).digest('hex');
const sha=x=>{if(typeof x!=='string'||! /^[a-f0-9]{64}$/.test(x))fail('invalid-argument','بصمة النقل غير صالحة.');return x};
function manifestOf(raw){keys(raw,['version','areas','families','hashes']);if(raw.version!==1||!Array.isArray(raw.hashes)||!raw.hashes.length||raw.hashes.length>1500)fail('invalid-argument','قائمة النقل غير صالحة.');return{version:1,areas:integer(raw.areas,1,2000),families:integer(raw.families,0,10000),hashes:raw.hashes.map(sha)}}
function createMigrationService({db,clock=()=>Date.now()}){
 const read=async(tx,p)=>{const s=await tx.get(db.doc(p));return s.exists?s.data():null},put=(tx,p,v)=>tx.set(db.doc(p),v);
 const jobPath=(o,p)=>root(o)+'/migrationJobs/'+p;
 async function owner(tx,o,u){const org=await read(tx,root(o)),m=await read(tx,member(o,u));if(!org?.active||org.ownerUid!==u||m?.role!=='owner'||m.status!=='active')fail('permission-denied','ترحيل البيانات لمالك المؤسسة فقط.');}
 async function start(auth,data){const u=requireIdentity(auth);keys(data,['institutionId','manifest','planId']);const o=requireOrg(data.institutionId),manifest=manifestOf(data.manifest),plan=sha(data.planId);if(digest(manifest)!==plan)fail('invalid-argument','بصمة خطة النقل غير مطابقة.');
  return db.runTransaction(async tx=>{await owner(tx,o,u);const path=jobPath(o,plan),old=await read(tx,path),guard=await read(tx,root(o)+'/internal/migrationGuard');if(old){return{institutionId:o,planId:plan,next:old.next,status:old.status,areas:old.areas,families:old.families,people:old.people}}if((guard?.plans||[]).length>=3)fail('resource-exhausted','بلغت المؤسسة حد ثلاث خطط ترحيل مرحلية.');put(tx,path,{manifest,ownerUid:u,status:'staging',next:0,areas:0,families:0,people:0,maxNumber:1000,createdAt:clock()});put(tx,root(o)+'/internal/migrationGuard',{plans:[...(guard?.plans||[]),plan]});return{institutionId:o,planId:plan,next:0,status:'staging',areas:0,families:0,people:0};})
 }
 async function append(auth,data){const u=requireIdentity(auth);keys(data,['institutionId','planId','index','rows']);const o=requireOrg(data.institutionId),plan=sha(data.planId),index=integer(data.index,0,1499),rows=data.rows;if(!Array.isArray(rows)||!rows.length||rows.length>20||Buffer.byteLength(JSON.stringify(rows),'utf8')>500000)fail('invalid-argument','دفعة نقل غير صالحة.');const fingerprint=digest(rows);
  // Validate only the canonical fields and parse all family members before any transaction.
  const clean=rows.map(row=>{keys(row,['kind','id','number','record']);const id=requireId(row.id);if(!id.startsWith('legacy_'))fail('invalid-argument','معرف سجل من خارج خطة النقل.');if(row.kind==='area'){keys(row.record,['name']);if(row.number!==undefined)fail('invalid-argument','رقم حارة غير مدعوم.');return{kind:'area',id,record:{name:H.text(row.record.name,120,true)}}}if(row.kind==='family')return{kind:'family',id,number:integer(row.number,1,Number.MAX_SAFE_INTEGER-1),record:familyPayload(row.record)};fail('invalid-argument','نوع سجل غير مدعوم.')});
  return db.runTransaction(async tx=>{await owner(tx,o,u);const path=jobPath(o,plan),job=await read(tx,path);if(!job||job.manifest.hashes[index]!==fingerprint)fail('failed-precondition','هذه الدفعة لا تطابق خطة النقل.');if(index<job.next)return{institutionId:o,planId:plan,next:job.next,status:job.status,areas:job.areas,families:job.families,people:job.people};if(job.status!=='staging'||index!==job.next)fail('failed-precondition','ترتيب دفعات النقل غير صحيح.');
   const prepared=[],seen=new Set(),seenNumbers=new Set();let areas=job.areas,families=job.families,people=job.people,maxNumber=job.maxNumber;
   for(const row of clean){const dest=path+'/'+(row.kind==='area'?'areas':'families')+'/'+row.id;if(seen.has(dest)||await read(tx,dest))fail('already-exists','سجل مكرر في خطة النقل.');seen.add(dest);
    if(row.kind==='area'){areas++;prepared.push([dest,{...row.record,revision:1,createdAt:clock(),updatedAt:clock(),updatedBy:u}]);}
    else{const target=path+'/areas/'+row.record.areaId,numberPath=path+'/numbers/'+row.number;if(!seen.has(target)&&!await read(tx,target))fail('failed-precondition','حارة الأسرة غير موجودة في الخطة.');if(seenNumbers.has(numberPath)||await read(tx,numberPath))fail('already-exists','رقم الأسرة مكرر في الخطة.');seenNumbers.add(numberPath);families++;people+=row.record.members.length;maxNumber=Math.max(maxNumber,row.number);prepared.push([dest,{...row.record,number:row.number,revision:1,createdAt:clock(),updatedAt:clock(),updatedBy:u}],[numberPath,{familyId:row.id}]);}
   }
   const next=index+1,done=next===job.manifest.hashes.length;if(areas>job.manifest.areas||families>job.manifest.families||done&&(areas!==job.manifest.areas||families!==job.manifest.families))fail('failed-precondition','إجماليات النقل لا تطابق الخطة.');
   for(const [p,v] of prepared)put(tx,p,v);const status=done?'staged':'staging';put(tx,path,{...job,next,status,areas,families,people,maxNumber,updatedAt:clock()});return{institutionId:o,planId:plan,next,status,areas,families,people};
  })
 }
 return Object.freeze({start,append});
}
module.exports={createMigrationService,manifestOf};
