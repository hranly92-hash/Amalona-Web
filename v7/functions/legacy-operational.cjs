/* Shared browser/server validation of V6 annual results and historical cash registers.
 * Historical cash is deliberately not posted to vouchers or financial balances. */
(function(root){
 'use strict';
 const plain=x=>x&&typeof x==='object'&&!Array.isArray(x),fail=m=>{throw Error(m)};
 const exact=(x,k)=>{if(!plain(x)||Object.keys(x).some(p=>!k.includes(p)))fail('حقول تاريخية غير مدعومة');return x};
 const text=(x,max,required=false)=>{if(typeof x!=='string'||x.length>max||required&&!x.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(x))fail('نص تاريخي غير صالح');return x};
 const integer=(x,min,max)=>{if(!Number.isSafeInteger(x)||x<min||x>max)fail('رقم تاريخي غير صالح');return x};
 const recordId=x=>{if(typeof x!=='string'||!/^legacy_[A-Za-z0-9_-]{1,120}$/.test(x))fail('معرف تاريخي غير صالح');return x};
 function date(x,required=false,dayOnly=false){if(x===''&&!required)return x;if(typeof x!=='string'||!(dayOnly?/^\d{4}-\d{2}-\d{2}$/:/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z)?$/).test(x)||isNaN(Date.parse(x))||new Date(x).toISOString().slice(0,10)!==x.slice(0,10))fail('تاريخ تاريخي غير صالح');return x}
 const mapState={pending:'pending',review:'pending',returned:'pending',approved:'completed',closed:'closed'};
 function research(raw){exact(raw,['familyId','year','legacyState','legacyDate']);if(!Object.hasOwn(mapState,raw.legacyState))fail('حالة البحث القديم غير معروفة');return {familyId:recordId(raw.familyId),year:integer(raw.year,2000,2100),legacyState:raw.legacyState,legacyDate:date(raw.legacyDate??'')}}
 function cash(raw){
  exact(raw,['number','title','type','currency','date','state','created','updated','paidAt','signers','rows','totalMinor']);
  if(!['draft','approved','paid'].includes(raw.state)||!Array.isArray(raw.rows)||raw.rows.length<1||raw.rows.length>2000)fail('حالة الكشف أو عدد المستفيدين غير صالح');
  const signers=exact(raw.signers??{},['director','accountant','researcher']),rows=raw.rows.map(r=>{exact(r,['name','phone','note','ref','cents']);return {name:text(r.name,180,true),phone:text(r.phone??'',40),note:text(r.note??'',300),ref:text(r.ref??'',250),cents:integer(r.cents,1,999999999999)}});
  const total=rows.reduce((n,r)=>integer(n+r.cents,1,999999999999),0);if(total!==raw.totalMinor)fail('إجمالي الكشف لا يطابق بنود الصرف');
  const result={number:integer(raw.number,1,Number.MAX_SAFE_INTEGER-1),title:text(raw.title,160,true),type:text(raw.type,100,true),currency:text(raw.currency,40,true),date:date(raw.date,true,true),state:raw.state,created:date(raw.created??''),updated:date(raw.updated??''),paidAt:date(raw.paidAt??''),signers:Object.fromEntries(['director','accountant','researcher'].map(k=>[k,text(signers[k]??'',120)])),rows,totalMinor:total};
  if(new TextEncoder().encode(JSON.stringify(result)).length>440000)fail('الكشف أكبر من حد الترحيل الآمن؛ احتفظ بالنسخة الأصلية');return result;
 }
 function legacyCash(r){if(!plain(r)||!Array.isArray(r.rows))fail('كشف مالي غير صالح');const rows=r.rows.map(x=>{if(!plain(x))fail('بند مالي غير صالح');return {name:x.name,phone:x.phone??'',note:x.note??'',ref:x.ref??'',cents:x.cents}});const total=rows.reduce((n,x)=>integer(n+integer(x.cents,1,999999999999),1,999999999999),0);const sign=r.sign662??{};if(!plain(sign))fail('توقيعات غير صالحة');return cash({number:r.number,title:r.title,type:r.type,currency:r.currency,date:r.date,state:r.state,created:r.created??'',updated:r.updated??'',paidAt:r.paidAt??'',signers:{director:sign.director??'',accountant:sign.accountant??'',researcher:sign.researcher??''},rows,totalMinor:total});}
 const maxQty=10000000;
 const qty=(x,min=0)=>integer(x,min,maxQty);
 function stock(raw){exact(raw,['name','unit','quantity','legacyReservedQuantity']);const quantity=qty(raw.quantity),legacyReservedQuantity=qty(raw.legacyReservedQuantity);if(legacyReservedQuantity>quantity)fail('حجز تاريخي يتجاوز الرصيد الفعلي');return {name:text(raw.name,120,true),unit:text(raw.unit,40,true),quantity,legacyReservedQuantity}}
 function areaId(x){return x===''?'':recordId(x)}
 function campaign(raw){
  exact(raw,['stockId','areaId','name','legacyDate','notes','allocatedQuantity','distributedQuantity','quotas','plans','aidType']);
  const allocatedQuantity=qty(raw.allocatedQuantity,1),distributedQuantity=qty(raw.distributedQuantity);
  if(distributedQuantity>allocatedQuantity)fail('تسليم الحملة يتجاوز المخصص');
  const quotas=raw.quotas??{},plans=raw.plans??{};if(!plain(quotas)||!plain(plans)||Object.keys(quotas).length>2000||Object.keys(plans).length>2000)fail('حصص تاريخية غير صالحة');
  let qsum=0;const qs=Object.fromEntries(Object.entries(quotas).map(([a,q])=>{recordId(a);q=qty(q,1);qsum+=q;return[a,q]}));if(qsum>allocatedQuantity)fail('حصص الحارات تتجاوز المخصص');
  const ps=Object.fromEntries(Object.entries(plans).map(([a,p])=>{recordId(a);if(!plain(p)||Object.keys(p).length>10000||!qs[a])fail('قائمة مستفيدين تاريخية غير صالحة');let n=0;const members=Object.fromEntries(Object.entries(p).map(([f,v])=>{recordId(f);v=qty(v,1);n+=v;return[f,v]}));if(n>qs[a])fail('خطة المستفيدين تتجاوز حصة الحارة');return[a,members]}));
  const out={stockId:recordId(raw.stockId),areaId:areaId(raw.areaId),name:text(raw.name,120,true),legacyDate:date(raw.legacyDate??'',false,true),notes:text(raw.notes??'',2000),allocatedQuantity,distributedQuantity,quotas:qs,plans:ps,aidType:text(raw.aidType??'',120)};
  if(new TextEncoder().encode(JSON.stringify(out)).length>440000)fail('خطة الحملة أكبر من حد البيانات الآمن');return out;
 }
 function delivery(raw){
  exact(raw,['campaignId','familyId','areaId','quantity','originalQuantity','returnedQuantity','legacyDate','legacyActor','receiver','notes','familyName','returns']);
  const quantity=qty(raw.quantity),originalQuantity=qty(raw.originalQuantity,1),returnedQuantity=qty(raw.returnedQuantity);if(quantity+returnedQuantity!==originalQuantity||!Array.isArray(raw.returns)||raw.returns.length>500)fail('سجل المرتجعات غير متوازن');
  const returns=raw.returns.map(x=>{exact(x,['quantity','date','reason','actor']);return{quantity:qty(x.quantity,1),date:date(x.date,true,true),reason:text(x.reason,300,true),actor:text(x.actor??'',120)}});if(returns.reduce((n,x)=>n+x.quantity,0)!==returnedQuantity)fail('مجموع المرتجعات لا يطابق السجل');
  const out={campaignId:recordId(raw.campaignId),familyId:recordId(raw.familyId),areaId:recordId(raw.areaId),quantity,originalQuantity,returnedQuantity,legacyDate:date(raw.legacyDate,true,true),legacyActor:text(raw.legacyActor??'',120),receiver:text(raw.receiver??'',180),notes:text(raw.notes??'',2000),familyName:text(raw.familyName??'',240),returns};if(new TextEncoder().encode(JSON.stringify(out)).length>440000)fail('سجل التسليم أكبر من حد النقل');return out;
 }
 const taskStates={'جديدة':'new','قيد التنفيذ':'in_progress','مكتملة':'completed','ملغاة':'cancelled'},taskPriorities={'عادية':'normal','عالية':'high','عاجلة':'urgent'};
 function staff(raw){exact(raw,['name','role','areaId','phone','email']);return{name:text(raw.name,180,true),role:text(raw.role,120,true),areaId:areaId(raw.areaId),phone:text(raw.phone??'',80),email:text(raw.email??'',254)}}
 function workTask(raw){
  exact(raw,['title','notes','due','priority','legacyState','progress','areaId','legacyStaffId','created','updated','events']);if(!Object.hasOwn(taskStates,raw.legacyState)||!Object.hasOwn(taskPriorities,raw.priority)||!Array.isArray(raw.events)||raw.events.length>1000)fail('حالة أو سجل تكليف غير صالح');
  const seen=new Set(),events=raw.events.map(e=>{exact(e,['id','date','legacyState','progress','actor']);if(typeof e.id!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(e.id)||seen.has(e.id)||!Object.hasOwn(taskStates,e.legacyState))fail('حدث تكليف غير صالح أو مكرر');seen.add(e.id);return{id:e.id,legacyDate:date(e.date,true),status:taskStates[e.legacyState],legacyState:e.legacyState,progress:text(e.progress??'',4000),actor:text(e.actor??'',120)}});
  const out={title:text(raw.title,160,true),notes:text(raw.notes??'',4000),due:date(raw.due??'',false,true),priority:taskPriorities[raw.priority],status:taskStates[raw.legacyState],legacyState:raw.legacyState,progress:text(raw.progress??'',4000),areaId:areaId(raw.areaId),legacyStaffId:areaId(raw.legacyStaffId),legacyCreated:date(raw.created??''),legacyUpdated:date(raw.updated??''),legacyEvents:events};
  if(out.areaId&&out.legacyStaffId||new TextEncoder().encode(JSON.stringify(out)).length>390000)fail('نطاق أو حجم سجل تكليف غير صالح');return out;
 }
 root.AmalonaV7LegacyOperational=Object.freeze({research,cash,legacyCash,stock,campaign,delivery,staff,workTask,mapState:Object.freeze(mapState)});
 if(typeof module!=='undefined'&&module.exports)module.exports=root.AmalonaV7LegacyOperational;
})(globalThis);
