/* Local-only preview of a V6 JSON backup; no Firebase calls or mutation. */
(function(root){
 'use strict';
 const historical=root.AmalonaV7LegacyOperational||(typeof module!=='undefined'&&module.exports?require('../functions/legacy-operational.cjs'):null);
 const profile=['name','spouse','governorate','district','docType','doc','phone','job','housing','tenure','category','income','health','need','notes'];
 const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(x);
 const string=(x)=>x===null||x===undefined?'':typeof x==='string'||typeof x==='number'?String(x):(()=>{throw Error('قيمة نصية غير مدعومة')})();
 const integer=(x)=>typeof x==='number'&&Number.isSafeInteger(x)?x:(typeof x==='string'&&/^\d+$/.test(x)&&Number.isSafeInteger(Number(x))?Number(x):NaN);
 const stable=x=>Array.isArray(x)?x.map(stable):plain(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
 const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(stable(value))))),x=>x.toString(16).padStart(2,'0')).join('');
 const member=(m,i)=>{if(!plain(m))throw Error('سجل فرد غير صالح');if(m.id34&&!id(m.id34))throw Error('معرف فرد غير صالح');if(m.life34&&!['حي','متوفى'].includes(m.life34))throw Error('حالة فرد غير معروفة');return {id:m.id34||'legacy_person_'+i,name:string(m.name),relation:string(m.relation),gender:string(m.gender34),birthDate:string(m.birth34),approxAge:string(m.age),social:string(m.social34),education:string(m.education34),health:string(m.health34),clothingSize:string(m.size),shoeSize:string(m.shoe34),notes:string(m.note34),deathDate:string(m.death34),active:m.life34!=='متوفى',orphan:m.orphan34===true,events:(m.events34??[]).map(h=>({id:h.id,type:string(h.type),date:string(h.date),note:string(h.note),actor:string(h.actor)})),aid:(m.aid34??[]).map(h=>({id:h.id,type:string(h.type),date:string(h.date),quantity:string(h.qty),source:string(h.source),actor:string(h.actor)}))}};
 function validText(x,max,required=false){if(typeof x!=='string'||x.length>max||required&&!x.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(x))throw Error('حقل نصي غير صالح أو يتجاوز الطول المعتمد');}
 function validDate(x,required=false){if(!x&&!required)return;if(!/^\d{4}-\d{2}-\d{2}$/.test(x)||isNaN(Date.parse(x))||new Date(x).toISOString().slice(0,10)!==x||x<'1900-01-01'||x>new Date().toISOString().slice(0,10))throw Error('تاريخ فرد أو حدث غير صالح');}
 function validateMember(m){for(const k of ['name','relation','gender','birthDate','approxAge','social','education','health','clothingSize','shoeSize','notes','deathDate'])validText(m[k],['health','notes'].includes(k)?1000:240,k==='name');validDate(m.birthDate);validDate(m.deathDate);if(m.deathDate&&(m.active||m.birthDate&&m.deathDate<m.birthDate)||m.approxAge!==''&&(!/^\d{1,3}$/.test(m.approxAge)||Number(m.approxAge)>130)||m.gender&&!['ذكر','أنثى'].includes(m.gender))throw Error('حالة أو عمر الفرد غير متوافق');for(const [list,kind] of [[m.events,'event'],[m.aid,'aid']]){if(list.length>100)throw Error('سجل تاريخي يتجاوز 100 حدث');const seen=new Set();for(const h of list){if(typeof h.id!=='string'||! /^[A-Za-z0-9_-]{1,128}$/.test(h.id)||seen.has(h.id))throw Error('معرف حدث غير صالح أو مكرر');seen.add(h.id);validText(h.type,120,true);validText(h.actor,120);validDate(h.date,true);if(kind==='event')validText(h.note,1000);else{validText(h.quantity,120,true);validText(h.source,240,true)}}}}
 async function makePlan(db){
  if(!plain(db)||db.version!==1||!Array.isArray(db.areas)||!Array.isArray(db.families)||db.areas.length>2000||db.families.length>10000)throw Error('ملف نسخة آمالنا القديمة غير متوافق أو يتجاوز الحد.');
  const errors=[],rows=[],areaIds=new Set(),familyIds=new Set(),numbers=new Set(),peopleIds=new Set();let people=0,events=0,aid=0;
  for(const [i,a] of db.areas.entries()){try{if(!plain(a)||!id(a.id)||areaIds.has(a.id)||typeof a.name!=='string'||!a.name.trim()||a.name.length>120||/[\u0000-\u001f]/.test(a.name))throw Error('معرف أو اسم حارة غير صالح أو مكرر');areaIds.add(a.id);rows.push({kind:'area',id:'legacy_'+a.id,record:{name:a.name.trim()}})}catch(e){errors.push('الحارة '+(i+1)+': '+e.message)}}
  for(const [i,f] of db.families.entries()){try{
   if(!plain(f)||!id(f.id)||familyIds.has(f.id)||!areaIds.has(f.area))throw Error('معرف أسرة مكرر أو حارة غير موجودة');
   const number=integer(f.number),count=integer(f.count),orphans=integer(f.orphans??0),widows=integer(f.widows??0);
   if(!Number.isSafeInteger(number)||number<1||numbers.has(number)||!Number.isSafeInteger(count)||count<1||count>1000||!Number.isSafeInteger(orphans)||!Number.isSafeInteger(widows)||orphans<0||widows<0||orphans+widows>count||typeof f.active!=='boolean'||typeof f.name!=='string'||!f.name.trim())throw Error('رقم أو أعداد أو حالة الأسرة غير صالحة أو مكررة');
   if(f.members!==undefined&&!Array.isArray(f.members))throw Error('سجل أفراد غير صالح');const members=(f.members||[]).map(member);if(members.length>100)throw Error('عدد أفراد السجل أكثر من 100');const localIds=new Set();for(const m of members){validateMember(m);if(localIds.has(m.id)||!m.name.trim()||m.id.startsWith('legacy_person_')===false&&peopleIds.has(m.id))throw Error('فرد مكرر أو غير مسمى');localIds.add(m.id);}
   const live=members.filter(m=>m.active),o=live.filter(m=>m.orphan).length,w=live.filter(m=>m.social==='أرملة').length,complete=f.peopleComplete34===true;if(live.length>count||o>orphans||w>widows||complete&&(live.length!==count||o!==orphans||w!==widows))throw Error('سجل الأفراد لا يتوافق مع إجمالي الأسرة');
   const record={areaId:'legacy_'+f.area,active:f.active,count,orphans,widows,members,membersComplete:complete};for(const k of profile){record[k]=string(f[k]);validText(record[k],k==='notes'||k==='health'?2000:k==='doc'||k==='phone'?160:240,k==='name');if(/[\u0000-\u001f]/.test(record[k]))throw Error('حقل أسرة يحتوي محارف غير مدعومة');}
   if(new TextEncoder().encode(JSON.stringify(record)).length>450000)throw Error('ملف الأسرة يتجاوز حجم النقل الآمن');
   for(const m of members){if(!m.id.startsWith('legacy_person_'))peopleIds.add(m.id);events+=m.events.length;aid+=m.aid.length;}people+=members.length;
   familyIds.add(f.id);numbers.add(number);rows.push({kind:'family',id:'legacy_'+f.id,number,record});
  }catch(e){errors.push('الأسرة '+(i+1)+': '+e.message)}}
  let research=0,cashRegisters=0;const cashIds=new Set(),cashNumbers=new Set();
  if(db.cycles!==undefined&&!plain(db.cycles))errors.push('دورات البحث غير صالحة');
  for(const [year,cycle] of Object.entries(plain(db.cycles)?db.cycles:{})){
   try{if(!/^\d{4}$/.test(year)||!plain(cycle)||!plain(cycle.tasks)||cycle.year!==undefined&&cycle.year!==Number(year))throw Error('دورة بحث غير صالحة');
    for(const [familyId,t] of Object.entries(cycle.tasks)){if(!familyIds.has(familyId)||!plain(t))throw Error('أسرة البحث غير موجودة أو السجل غير صالح');const record=historical.research({familyId:'legacy_'+familyId,year:Number(year),legacyState:t.state,legacyDate:t.date??''});const rid='r_'+(await digest([record.familyId,record.year])).slice(0,40);rows.push({kind:'research',id:rid,record});research++;}
   }catch(e){errors.push('دورة البحث '+year+': '+e.message)}
  }
  if(db.cash61!==undefined&&!Array.isArray(db.cash61))errors.push('قائمة الكشوف المالية غير صالحة');
  for(const [i,r] of (Array.isArray(db.cash61)?db.cash61:[]).entries()){try{if(!plain(r)||!id(r.id)||cashIds.has(r.id))throw Error('معرف الكشف غير صالح أو مكرر');const record=historical.legacyCash(r);if(cashNumbers.has(record.number))throw Error('رقم كشف مكرر');cashIds.add(r.id);cashNumbers.add(record.number);rows.push({kind:'cash',id:'legacy_'+r.id,record});cashRegisters++}catch(e){errors.push('كشف الصرف '+(i+1)+': '+e.message)}}
  // The legacy physical quantity already reflects deliveries and returns. Reserve the unpaid-out allocations,
  // never deduct historic deliveries again. Preserve old quotas/plans intact for administrator reconciliation.
  let stockItems=0,legacyCampaigns=0,legacyDistributions=0;
  const stocks=new Map(),campaignRows=[],deliveryRows=[],legacyCampaignIds=new Set(),deliveryIds=new Set();
  if(db.stock!==undefined&&!Array.isArray(db.stock))errors.push('قائمة المخزون غير صالحة');
  for(const [i,s] of (Array.isArray(db.stock)?db.stock:[]).entries()){try{if(!plain(s)||!id(s.id)||stocks.has(s.id))throw Error('معرف صنف غير صالح أو مكرر');const record=historical.stock({name:s.name,unit:s.unit??'قطعة',quantity:integer(s.qty),legacyReservedQuantity:0});stocks.set(s.id,record);}catch(e){errors.push('صنف المخزون '+(i+1)+': '+e.message)}}
  if(db.campaigns!==undefined&&!Array.isArray(db.campaigns))errors.push('قائمة الحملات غير صالحة');
  for(const [i,c] of (Array.isArray(db.campaigns)?db.campaigns:[]).entries()){try{
   if(!plain(c)||!id(c.id)||legacyCampaignIds.has(c.id)||!stocks.has(c.stock)||c.area&&!areaIds.has(c.area)||!Array.isArray(c.deliveries))throw Error('حملة مكررة أو صنف أو حارة غير موجودة');
   const deliveries=[];let distributedQuantity=0;
   for(const [j,d] of c.deliveries.entries()){
    if(!plain(d)||!id(d.fid)||!areaIds.has(d.area)||d.id&&!id(d.id))throw Error('مرجع تسليم غير صالح');
    const key=d.id?'legacy_'+d.id:'legacy_d_'+(await digest([c.id,j])).slice(0,40);if(deliveryIds.has(key))throw Error('معرف تسليم مكرر');deliveryIds.add(key);
    const record=historical.delivery({campaignId:'legacy_'+c.id,familyId:'legacy_'+d.fid,areaId:'legacy_'+d.area,quantity:integer(d.qty),originalQuantity:integer(d.original33??d.qty),returnedQuantity:integer(d.returned33??0),legacyDate:d.date,legacyActor:d.actor??'',receiver:d.receiver??'',notes:d.note??'',familyName:d.familyName??'',returns:(d.returns33??[]).map(r=>({quantity:integer(r.qty),date:r.date,reason:r.reason,actor:r.actor??''}))});
    distributedQuantity+=record.quantity;deliveries.push({kind:'legacyDelivery',id:key,record});
   }
   const quota=c.aid33?.quotas??{},plans=c.aid33?.plans??{};if(!plain(quota)||!plain(plans))throw Error('حصة أو خطة غير صالحة');
   const qs=Object.fromEntries(Object.entries(quota).map(([a,q])=>{if(!areaIds.has(a))throw Error('حارة الحصة غير موجودة');return['legacy_'+a,integer(q)]}));
   const ps=Object.fromEntries(Object.entries(plans).map(([a,p])=>{if(!areaIds.has(a)||!plain(p))throw Error('خطة الحارة غير صالحة');return['legacy_'+a,Object.fromEntries(Object.entries(p).map(([f,q])=>{if(!id(f))throw Error('معرف مستفيد غير صالح');return['legacy_'+f,integer(q)]}))]}));
   const record=historical.campaign({stockId:'legacy_'+c.stock,areaId:c.area?'legacy_'+c.area:'',name:c.name,legacyDate:c.date??'',notes:c.notes??'',allocatedQuantity:integer(c.qty),distributedQuantity,quotas:qs,plans:ps,aidType:c.aid33?.type??''});
   const s=stocks.get(c.stock);s.legacyReservedQuantity+=record.allocatedQuantity-record.distributedQuantity;historical.stock(s);
   legacyCampaignIds.add(c.id);campaignRows.push({kind:'legacyCampaign',id:'legacy_'+c.id,record});deliveryRows.push(...deliveries);
  }catch(e){errors.push('حملة المساعدات '+(i+1)+': '+e.message)}}
  for(const [id,record] of stocks){rows.push({kind:'stock',id:'legacy_'+id,record});stockItems++}
  for(const item of campaignRows){rows.push(item);legacyCampaigns++}for(const item of deliveryRows){rows.push(item);legacyDistributions++}
  let legacyStaff=0,workTasks=0;const staffIds=new Set(),taskIds=new Set();
  if(db.staff!==undefined&&!Array.isArray(db.staff))errors.push('قائمة الموظفين غير صالحة');
  for(const [i,v] of (Array.isArray(db.staff)?db.staff:[]).entries()){try{if(!plain(v)||!id(v.id)||staffIds.has(v.id)||v.area&&!areaIds.has(v.area))throw Error('موظف أو حارة غير صالحة أو مكررة');const record=historical.staff({name:v.name,role:v.role,areaId:v.area?'legacy_'+v.area:'',phone:string(v.phone),email:string(v.email)});staffIds.add(v.id);rows.push({kind:'legacyStaff',id:'legacy_'+v.id,record});legacyStaff++}catch(e){errors.push('الموظف '+(i+1)+': '+e.message)}}
  if(db.work36!==undefined&&!Array.isArray(db.work36))errors.push('قائمة التكليفات غير صالحة');
  for(const [i,t] of (Array.isArray(db.work36)?db.work36:[]).entries()){try{if(!plain(t)||!id(t.id)||taskIds.has(t.id)||t.area&&!areaIds.has(t.area)||t.staff&&!id(t.staff))throw Error('تكليف أو مرجع غير صالح أو مكرر');const record={title:t.title,notes:t.note??'',due:t.due??'',priority:t.priority,legacyState:t.state,progress:t.progress??'',areaId:t.area?'legacy_'+t.area:'',legacyStaffId:t.staff?'legacy_'+t.staff:'',created:t.created??'',updated:t.updated??'',events:(t.events??[]).map(e=>({id:e.id,date:e.date,legacyState:e.state,progress:e.note??'',actor:e.actor??''}))};historical.workTask(record);taskIds.add(t.id);rows.push({kind:'workTask',id:'legacy_'+t.id,record});workTasks++}catch(e){errors.push('التكليف '+(i+1)+': '+e.message)}}
  const legacyOnly={requests:db.requests?.length||0,annualSnapshots:Object.values(db.cycles||{}).reduce((n,c)=>n+Object.values(c?.tasks||{}).filter(t=>t?.baseline||t?.approved).length,0),logs:db.logs?.length||0,history:db.families.reduce((n,f)=>n+(Array.isArray(f?.history)?f.history.length:0),0),sponsorships:db.sponsorships?.length||0};
  // Count every non-empty top-level section not part of the family import, including financial extensions.
  const excludedSections=Object.keys(db).filter(k=>!['version','areas','families','seq','year','demo','settings','cycles','cash61','stock','campaigns','staff','work36'].includes(k)&&((Array.isArray(db[k])&&db[k].length)||plain(db[k])&&Object.keys(db[k]).length)).sort();
  const counts={areas:areaIds.size,families:familyIds.size,people,events,aid,research,cashRegisters,stockItems,legacyCampaigns,legacyDistributions,legacyStaff,workTasks};
  if(errors.length)return {counts,legacyOnly,excludedSections,errors,batches:[],manifest:null};
  const batches=[];let current=[],bytes=0;for(const row of rows){const size=new TextEncoder().encode(JSON.stringify(row)).length;if(current.length&&(current.length>=20||bytes+size>480000)){batches.push(current);current=[];bytes=0}current.push(row);bytes+=size;}if(current.length)batches.push(current);
  if(batches.length>1500)throw Error('عدد دفعات النقل يتجاوز الحد.');if(!batches.length)throw Error('لا توجد حارات أو أسر لنقلها.');const hashes=[];for(const batch of batches)hashes.push(await digest(batch));
  const manifest={version:4,areas:counts.areas,families:counts.families,research,cashRegisters,stockItems,legacyCampaigns,legacyDistributions,legacyStaff,workTasks,hashes};const planId=await digest(manifest);
  return {counts,legacyOnly,excludedSections,errors,batches,manifest,planId};
 }
 root.AmalonaV7MigrationPlan=Object.freeze({makePlan,digest});if(typeof module!=='undefined'&&module.exports)module.exports=root.AmalonaV7MigrationPlan;
})(globalThis);
