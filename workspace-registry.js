/* Workspace directory only: never store credentials, PINs, grants or family data here.
 * Selecting an entry is routing, not authorization. The entry's own access gate must
 * verify its identity and permissions before revealing data. Legacy data is never copied. */
(function(root){
 'use strict';
 const KEY='amalona.workspaces.directory.v1';
 const validId=id=>typeof id==='string'&&/^(legacy|ws-[a-f0-9]{32})$/.test(id);
 const cleanUid=uid=>typeof uid==='string'&&uid.length>=1&&uid.length<=128&&!/[\u0000-\u001f]/.test(uid);
 const cleanText=(s,max)=>typeof s==='string'&&s.length<=max&&!/[\u0000-\u001f]/.test(s);
 const emailKey=s=>String(s||'').trim().toLowerCase();
 const validEmail=s=>typeof s==='string'&&s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)&&!(/[\u0000-\u001f]/.test(s));
 function validate(d){
  if(!d||d.version!==1||!Array.isArray(d.entries)||d.entries.length<1||d.entries.length>100||!validId(d.last))throw Error('سجل مساحات العمل غير صالح؛ لا تحذف بيانات التطبيق.');
  const ids=new Set(),uids=new Set(),localEmails=new Set();let legacy=0;
  for(const e of d.entries){
   if(!e||!validId(e.id)||ids.has(e.id)||!['institutional','local','unclaimed','enrollment'].includes(e.kind)||!cleanText(e.label,120)||!cleanText(e.email,254)||Object.keys(e).some(k=>!['id','kind','uid','label','email'].includes(k)))throw Error('تعارض في سجل مساحات العمل.');
   ids.add(e.id);if(e.id==='legacy')legacy++;
   if(e.kind==='institutional'){if(!cleanUid(e.uid)||uids.has(e.uid))throw Error('تعارض الحسابات المؤسسية.');uids.add(e.uid)}
   else if(e.kind==='local'){if(e.uid!==''||e.email!==''&&(!validEmail(e.email)||emailKey(e.email)!==e.email||localEmails.has(e.email)))throw Error('تعارض البريد المحلي.');if(e.email)localEmails.add(e.email)}
   else if(e.uid!==''||e.email!==''||e.kind==='unclaimed'&&e.id!=='legacy')throw Error('مساحة غير مرتبطة بحساب.');
  }
  if(legacy!==1||!ids.has(d.last))throw Error('مساحة العمل الأصلية أو المختارة غير موجودة.');
  return d
 }
 function directory(storage,randomBytes){
  const read=()=>{const raw=storage.getItem(KEY);return raw===null?null:validate(JSON.parse(raw))};
  const save=d=>{validate(d);storage.setItem(KEY,JSON.stringify(d));return d};
  function initialize(legacyBinding){
   const prior=read();if(prior)return prior;
   const bound=cleanUid(legacyBinding?.uid),entry={id:'legacy',kind:bound?'institutional':'unclaimed',uid:bound?legacyBinding.uid:'',label:'مساحة البيانات السابقة',email:bound&&cleanText(legacyBinding.email,254)?legacyBinding.email:''};
   return save({version:1,last:'legacy',entries:[entry]})
  }
  function add(kind,info={}){
   const d=read();if(!d)throw Error('سجل المساحات غير مهيأ.');
   if(!['institutional','local','enrollment'].includes(kind))throw Error('نوع مساحة غير مدعوم.');
   if(kind==='institutional'&&!cleanUid(info.uid))throw Error('معرف حساب غير صالح.');
   const existing=kind==='institutional'&&d.entries.find(e=>e.kind===kind&&e.uid===info.uid);if(existing)return existing;
   const bytes=randomBytes(16);if(!bytes||bytes.length!==16)throw Error('تعذر إنشاء معرف آمن.');
   const id='ws-'+Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
   if(!validId(id)||d.entries.some(e=>e.id===id))throw Error('تعارض معرف مساحة العمل.');
   const label=String(info.label|| (kind==='local'?'مساحة العمل المحلية':kind==='enrollment'?'حساب جديد':'حساب مؤسسي')).trim().slice(0,120);
   const email=kind==='institutional'?String(info.email||'').trim().slice(0,254):kind==='local'?emailKey(info.email):'';
   if(kind==='local'&&email&&(!validEmail(email)||d.entries.some(e=>emailKey(e.email)===email)))throw Error('البريد غير صالح أو محفوظ بالفعل؛ اختر الحساب الموجود.');
   const entry={id,kind,uid:kind==='institutional'?info.uid:'',label,email};
   save({...d,entries:[...d.entries,entry]});return entry
  }
  function select(id){
   const d=read();if(!d||!d.entries.some(e=>e.id===id))throw Error('مساحة العمل غير موجودة.');
   return save({...d,last:id})
  }
  function claim(id,uid,email){
   if(!cleanUid(uid))throw Error('معرف حساب غير صالح.');
   const d=read(),entry=d?.entries.find(e=>e.id===id);
   if(!entry||!['unclaimed','enrollment','institutional'].includes(entry.kind))throw Error('لا يمكن ربط هذه المساحة.');
   if(entry.kind==='institutional'&&entry.uid!==uid)throw Error('المساحة مرتبطة بحساب آخر.');
   if(d.entries.some(e=>e.id!==id&&e.kind==='institutional'&&e.uid===uid))throw Error('هذا الحساب محفوظ بالفعل؛ اختره من قائمة الحسابات.');
   const next={...entry,kind:'institutional',uid,email:String(email||'').trim().slice(0,254)};
   save({...d,entries:d.entries.map(e=>e.id===id?next:e)});return next
  }
  function bindLocal(id,email){
   const d=read(),entry=d?.entries.find(e=>e.id===id),key=emailKey(email);
   if(!entry||entry.kind!=='local'||!validEmail(key))throw Error('أدخل بريدًا إلكترونيًا صالحًا للحساب المحلي.');
   if(entry.email&&entry.email!==key)throw Error('لا يمكن تغيير هوية مساحة قائمة.');
   if(d.entries.some(e=>e.id!==id&&emailKey(e.email)===key))throw Error('البريد محفوظ بالفعل؛ اختر الحساب الموجود.');
   const next={...entry,email:key};save({...d,entries:d.entries.map(e=>e.id===id?next:e)});return next
  }
  return Object.freeze({read,initialize,add,select,claim,bindLocal})
 }
 root.AmalonaWorkspaceDirectory=Object.freeze({directory,validate});
 if(typeof module!=='undefined'&&module.exports)module.exports=root.AmalonaWorkspaceDirectory
})(typeof globalThis!=='undefined'?globalThis:this);
