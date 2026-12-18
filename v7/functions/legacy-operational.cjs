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
 root.AmalonaV7LegacyOperational=Object.freeze({research,cash,legacyCash,mapState:Object.freeze(mapState)});
 if(typeof module!=='undefined'&&module.exports)module.exports=root.AmalonaV7LegacyOperational;
})(globalThis);
