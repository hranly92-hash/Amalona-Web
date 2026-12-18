/* V6.5 encrypted-backup compatibility. All plaintext and keys remain in this local session. */
(function(root){
 'use strict';
 const MAX=50*1024*1024, MAX_FILE=Math.ceil((MAX+32)*4/3)+4096;
 const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
 const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(s)};
 function un64(s,max){if(typeof s!=='string'||s.length>Math.ceil(max/3)*4||!/^[A-Za-z0-9+/]*={0,2}$/.test(s)||s.length%4)throw Error('بنية الملف المشفر غير صالحة.');const bytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0));if(bytes.length>max)throw Error('حجم الملف المشفر غير صالح.');return bytes}
 const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 async function key(password,salt){if(typeof password!=='string'||password.length<12||password.length>1024)throw Error('أدخل كلمة مرور النسخة (12 حرفًا على الأقل).');const base=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:250000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
 async function stream(bytes,compress){const C=compress?root.CompressionStream:root.DecompressionStream;if(typeof C!=='function')throw Error('هذا الجهاز لا يدعم ضغط النسخ؛ افتحها في متصفح حديث.');const reader=new Blob([bytes]).stream().pipeThrough(new C('gzip')).getReader(),chunks=[];let length=0;try{for(;;){const {value,done}=await reader.read();if(done)break;length+=value.byteLength;if(length>MAX){await reader.cancel();throw Error('تجاوزت النسخة الحد الآمن (50 ميغابايت).')}chunks.push(value)}}finally{reader.releaseLock()}const result=new Uint8Array(length);let offset=0;for(const c of chunks){result.set(c,offset);offset+=c.length}return result}
 function database(raw){const parsed=JSON.parse(raw),wrapped=parsed?.format==='amalona-database-backup-v1';const db=wrapped?parsed.database:parsed;if(!plain(db)||db.version!==1||!Array.isArray(db.areas)||!Array.isArray(db.families))throw Error('ملف قاعدة آمالنا غير متوافق.');if(db.exchange32?.field)throw Error('هذه نسخة مندوب محددة النطاق، وليست نسخة المؤسسة الكاملة. استخدم نسخة المدير.');return {db,wrapped}}
 async function read(text,password=''){
  if(typeof text!=='string'||encoder.encode(text).length>MAX_FILE)throw Error('حجم النسخة غير صالح.');
  const outer=JSON.parse(text);let raw=text,encrypted=false;
  if(outer?.format==='amalona-backup-v1'){
   encrypted=true;if(!['plain','gzip'].includes(outer.compression))throw Error('نوع ضغط النسخة غير مدعوم.');
   const salt=un64(outer.salt,16),iv=un64(outer.iv,12),cipher=un64(outer.cipher,MAX+16);if(salt.length!==16||iv.length!==12||cipher.length<16)throw Error('معلمات التشفير غير صالحة.');
   const k=await key(password,salt);let bytes;try{bytes=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:encoder.encode('amalona-backup-v1:'+outer.compression)},k,cipher))}catch{throw Error('كلمة مرور النسخة غير صحيحة أو الملف تالف.')}
   if(outer.compression==='gzip')bytes=await stream(bytes,false);if(bytes.length>MAX)throw Error('النسخة أكبر من 50 ميغابايت.');raw=decoder.decode(bytes);
  }
  const bytes=encoder.encode(raw);if(bytes.length>MAX)throw Error('النسخة أكبر من 50 ميغابايت.');
  const {db,wrapped}=database(raw);
  if(encrypted&&!wrapped)throw Error('محتوى النسخة المشفرة غير متوافق.');
  return {database:db,raw,wrapped,encrypted,fingerprint:await hash(bytes)};
 }
 async function archive(source,password){
  if(!source||typeof source.raw!=='string')throw Error('افحص النسخة أولًا.');
  const checked=database(source.raw);
  // Keep the entire original database JSON, even fields V7 cannot currently translate.
  const raw=checked.wrapped?source.raw:'{"format":"amalona-database-backup-v1","created":'+JSON.stringify(new Date().toISOString())+',"database":'+source.raw+'}';
  const bytes=encoder.encode(raw);if(bytes.length>MAX)throw Error('النسخة أكبر من الحد الآمن للأرشفة.');
  const compressed=typeof root.CompressionStream==='function'&&typeof root.DecompressionStream==='function';
  let data=bytes,compression='plain';if(compressed)try{const gz=await stream(bytes,true);if(gz.length<bytes.length){data=gz;compression='gzip'}}catch{ /* plain is compatible with V6 */ }
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),k=await key(password,salt),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode('amalona-backup-v1:'+compression)},k,data);
  const envelope=JSON.stringify({format:'amalona-backup-v1',compression,salt:b64(salt),iv:b64(iv),cipher:b64(new Uint8Array(cipher))});
  // Confirm byte-for-byte restoration locally before offering the encrypted copy.
  const restored=await read(envelope,password);if(restored.raw!==raw||restored.fingerprint!==await hash(bytes))throw Error('لم تتطابق النسخة بعد التشفير؛ أوقف الحفظ.');
  return {envelope,fingerprint:restored.fingerprint};
 }
 function inventory(db){return Object.keys(db).sort().map(key=>{const v=db[key];return {section:key,count:Array.isArray(v)?v.length:plain(v)?Object.keys(v).length:v===null||v===undefined?0:1}})}
 root.AmalonaV7LegacyBackup=Object.freeze({read,archive,inventory,MAX_FILE});
 if(typeof module!=='undefined'&&module.exports)module.exports=root.AmalonaV7LegacyBackup;
})(globalThis);
