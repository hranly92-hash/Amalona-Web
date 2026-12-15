'use strict';
(()=>{
const baseJournal='amalona-universal-journal-v1',baseDb='amalona-universal-v1',browserPrint=window.print.bind(window);
let key=baseJournal,dbName=baseDb,workspace='legacy',initializing=false;
function workspaceNames(id){if(typeof id!=='string'||!(/^(?:legacy|ws-[a-f0-9]{32})$/.test(id)))throw Error('معرف مساحة العمل غير صالح');return id==='legacy'?{id,db:baseDb,journal:baseJournal}:{id,db:baseDb+'-'+id,journal:baseJournal+'-'+id}}
let store,raw='',pending=null,busy=false,ready=false,localKey=null,localSalt='',localCipher=null,migrating=false;
const LOCAL_PREFIX='AMALONA-LOCAL-V1:';let localAAD=new TextEncoder().encode('amalona-local-v1');
const notify=msg=>{const box=document.getElementById('u6storage');if(box){box.hidden=false;box.textContent=msg}};
const open=()=>new Promise((resolve,reject)=>{const r=indexedDB.open(dbName,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('state'))r.result.createObjectStore('state')};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('أغلق النوافذ الأخرى'))});
const read=()=>new Promise((resolve,reject)=>{const r=store.transaction('state','readonly').objectStore('state').get('database');r.onsuccess=()=>resolve(r.result||'');r.onerror=()=>reject(r.error)});
const write=data=>new Promise((resolve,reject)=>{const tx=store.transaction('state','readwrite');tx.objectStore('state').put(data,'database');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('transaction aborted'))});
async function flush(){if(busy||pending===null)return;busy=true;try{while(pending!==null){const next=pending;await write(next);if(pending===next){if(localStorage.getItem(key)===next)localStorage.removeItem(key);pending=null}}const box=document.getElementById('u6storage');if(box)box.hidden=true}catch(e){notify('تعذر تأكيد الحفظ في IndexedDB. البيانات في سجل الاسترداد المحلي؛ صدّر نسخة احتياطية.')}finally{busy=false}}

const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)};
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const encryptedRecord=s=>typeof s==='string'&&s.startsWith(LOCAL_PREFIX);
async function deriveLocal(password,salt){
 if(typeof password!=='string'||password.length<12||password.length>1024)throw Error('كلمة المرور يجب أن تكون بين 12 و1024 حرفًا');
 if(!crypto?.subtle)throw Error('التشفير غير متاح في هذا المتصفح');
 const mod=await import('./vendor/local-crypto.js');
 localCipher=mod.gcm;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},key,256));
}
function sealLocal(text,key=localKey,salt=localSalt){
 if(!key||!localCipher||!window.fflate)throw Error('محرك التشفير غير جاهز');
 const nonce=crypto.getRandomValues(new Uint8Array(12)),bytes=new TextEncoder().encode(text);
 const compressed=window.fflate.gzipSync(bytes);
 return LOCAL_PREFIX+JSON.stringify({salt,nonce:b64(nonce),cipher:b64(localCipher(key,nonce,localAAD).encrypt(compressed))});
}
function parseLocal(record){
 if(!encryptedRecord(record))throw Error('سجل التشفير غير صالح');
 const z=JSON.parse(record.slice(LOCAL_PREFIX.length));
 if(typeof z.salt!=='string'||z.salt.length>64||typeof z.nonce!=='string'||z.nonce.length>64||typeof z.cipher!=='string'||z.cipher.length>80000000)throw Error('بنية السجل المشفر غير صالحة');
 if(un64(z.salt).length!==16||un64(z.nonce).length!==12)throw Error('معلمات التشفير غير صالحة');
 return z;
}
function openLocal(record,key){
 const z=parseLocal(record);
 const compressed=localCipher(key,un64(z.nonce),localAAD).decrypt(un64(z.cipher));
 return new TextDecoder('utf-8',{fatal:true}).decode(window.fflate.gunzipSync(compressed));
}
function askUnlock(record){
 const z=parseLocal(record);
 return new Promise((resolve,reject)=>{
 const dlg=document.createElement('dialog');
 dlg.style.cssText='direction:rtl;width:min(92vw,420px);max-width:420px;padding:24px;border:1px solid #c8b6be;border-radius:16px;color:#29232a;background:#fff';
 const form=document.createElement('form'),h=document.createElement('h2'),p=document.createElement('p'),input=document.createElement('input'),status=document.createElement('p'),b=document.createElement('button'),cancel=document.createElement('button');
 h.textContent='فتح قاعدة آمالنا المشفرة';p.textContent='أدخل كلمة مرور الجهاز. لا تحتاج إلى الإنترنت أو حساب Google.';
 input.type='password';input.required=true;input.minLength=12;input.maxLength=1024;input.autocomplete='current-password';input.setAttribute('aria-label','كلمة مرور قاعدة البيانات');input.style.cssText='width:100%;padding:10px;margin:8px 0';
 status.setAttribute('role','status');status.style.color='#a91d63';
 b.type='submit';b.textContent='فتح البيانات';cancel.type='button';cancel.textContent='إغلاق التطبيق';cancel.style.marginInlineStart='8px';
 form.append(h,p,input,status,b,cancel);dlg.append(form);document.body.append(dlg);dlg.showModal();
 cancel.onclick=()=>{dlg.remove();reject(Error('قاعدة البيانات ما زالت مقفلة'))};
 dlg.addEventListener('cancel',e=>e.preventDefault());
 form.onsubmit=async e=>{e.preventDefault();if(b.disabled)return;b.disabled=true;cancel.disabled=true;status.textContent='جارٍ التحقق…';let k;
 try{k=await deriveLocal(input.value,un64(z.salt));const clear=openLocal(record,k);localKey=k;localSalt=z.salt;input.value='';dlg.close();dlg.remove();resolve(clear)}
 catch(err){k?.fill(0);input.value='';status.textContent='كلمة المرور غير صحيحة أو السجل غير قابل للفتح. لم تُستبدل البيانات.';b.disabled=false;cancel.disabled=false;input.focus()}};
 });
}
async function waitFlush(){
 while(busy)await new Promise(r=>setTimeout(r,25));
 if(pending!==null)await flush();
 return !busy&&pending===null;
}
async function enableEncryption(password){
 if(!ready||localKey||migrating)throw Error('تشفير الجهاز مفعّل أو التخزين غير جاهز');
 migrating=true;const before=raw;let k;
 try{
 if(!await waitFlush())throw Error('لم يكتمل الحفظ السابق');
 const salt=crypto.getRandomValues(new Uint8Array(16));k=await deriveLocal(password,salt);
 if(raw!==before||!await waitFlush()||raw!==before)throw Error('تغيرت البيانات أثناء تجهيز التشفير');
 const saltText=b64(salt),sealed=sealLocal(before,k,saltText);
 if(openLocal(sealed,k)!==before)throw Error('فشل التحقق من النسخة المشفرة');
 // Write ciphertext journal first: interrupted migrations reopen from ciphertext.
 localStorage.setItem(key,sealed);localKey=k;localSalt=saltText;pending=sealed;k=null;
 await flush();
 if(pending!==null||await read()!==sealed)throw Error('السجل الجديد مشفر، لكن تأكيد استبدال النسخة القديمة لم يكتمل. أعد فتح التطبيق قبل استخدام بيانات حقيقية.');
 return true;
 }finally{k?.fill(0);migrating=false}
}
async function lockLocal(){
 if(!localKey||migrating)throw Error('التشفير غير مفعّل');
 if(!await waitFlush())throw Error('لا يزال الحفظ معلقًا');
 location.reload();
}

function askNewWorkspacePassword(){
 return new Promise((resolve,reject)=>{
  const dlg=document.createElement('dialog'),form=document.createElement('form');
  dlg.style.cssText='direction:rtl;width:min(92vw,420px);padding:24px;border:1px solid #e2c9d6;border-radius:18px;background:white';
  form.innerHTML='<h2>حماية مساحة العمل الجديدة</h2><p>اختر كلمة مرور تشفير مستقلة من 12 حرفًا على الأقل. احفظها خارج التطبيق؛ لا يمكن استعادتها بالبريد أو البصمة.</p><label>كلمة مرور التشفير<input name="pw" type="password" minlength="12" maxlength="1024" required autocomplete="new-password"></label><label>تأكيد كلمة المرور<input name="repeat" type="password" minlength="12" maxlength="1024" required autocomplete="new-password"></label><p role="status"></p><button type="submit">إنشاء مساحة مشفرة</button><button type="button">إلغاء</button>';
  dlg.append(form);document.body.append(dlg);dlg.showModal();dlg.addEventListener('cancel',e=>e.preventDefault());
  form.querySelector('button[type=button]').onclick=()=>{dlg.remove();reject(Error('تم إلغاء إنشاء المساحة'))};
  form.onsubmit=e=>{e.preventDefault();const v=new FormData(form),pw=String(v.get('pw')||'');if(pw!==v.get('repeat')){form.querySelector('[role=status]').textContent='كلمتا المرور غير متطابقتين';return}dlg.close();dlg.remove();resolve(pw)}
 })
}
// New PIN-first workspaces use a random database key wrapped by a
// non-extractable browser-profile key. Older password-encrypted databases
// retain their original protection and are never silently converted.
const DEVICE_KEY_SLOT='pin-entry-device-key-v1';
function deviceKeyRead(){return new Promise((resolve,reject)=>{const r=store.transaction('state','readonly').objectStore('state').get(DEVICE_KEY_SLOT);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error)})}
function deviceKeyWrite(value){return new Promise((resolve,reject)=>{const tx=store.transaction('state','readwrite');tx.objectStore('state').put(value,DEVICE_KEY_SLOT);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('تعذر حفظ مفتاح الجهاز'))})}
const deviceAAD=()=>new TextEncoder().encode('amalona-device-key-v1:'+workspace);
async function deviceKeyLoad(record){
 if(!record||record.version!==1||record.key?.type!=='secret'||record.key.extractable!==false||record.key.algorithm?.name!=='AES-GCM'||!(record.iv instanceof Uint8Array)||record.iv.length!==12||!(record.wrapped instanceof ArrayBuffer))throw Error('مفتاح الجهاز غير صالح؛ لم يتم استبدال البيانات');
 localCipher=(await import('./vendor/local-crypto.js')).gcm;
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv,additionalData:deviceAAD()},record.key,record.wrapped);
 if(bytes.byteLength!==32)throw Error('تعذر فتح مفتاح البيانات');
 return new Uint8Array(bytes)
}
async function deviceKeyCreate(){
 const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 const iv=crypto.getRandomValues(new Uint8Array(12)),bytes=crypto.getRandomValues(new Uint8Array(32));
 try{
  const wrapped=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:deviceAAD()},key,bytes);
  await deviceKeyWrite({version:1,key,iv,wrapped});
  return await deviceKeyLoad(await deviceKeyRead())
 }finally{bytes.fill(0)}
}
async function init(id='legacy',password){
 if(ready||initializing)throw Error('أعد فتح التطبيق قبل تغيير مساحة العمل');
 const names=workspaceNames(id);workspace=names.id;key=names.journal;dbName=names.db;
 localAAD=new TextEncoder().encode(workspace==='legacy'?'amalona-local-v1':'amalona-local-v1:'+workspace);
 initializing=true;
 if(!isSecureContext||!indexedDB||!navigator.locks)throw Error('استخدم Safari أو Chrome أو Edge حديثًا عبر HTTPS.');
 await new Promise((resolve,reject)=>{navigator.locks.request(baseDb,{ifAvailable:true},lock=>{if(!lock){reject(Error('آمالنا مفتوح في نافذة أخرى. أغلقها ثم أعد المحاولة.'));return}resolve();return new Promise(()=>{})}).catch(reject)});
 const probe=key+'-probe';localStorage.setItem(probe,'1');localStorage.removeItem(probe);
 store=await open();store.onversionchange=()=>{ready=false;store.close();notify('تغيرت قاعدة البيانات؛ أعد فتح التطبيق.')};
 const journal=localStorage.getItem(key),saved=await read(),record=journal!==null?journal:saved;
 if(encryptedRecord(saved)&&journal!==null&&!encryptedRecord(journal))throw Error('سجل استرداد غير مشفر بعد تفعيل الحماية؛ اطلب دعمًا دون حذف البيانات.');
 if(workspace!=='legacy'&&record&&!encryptedRecord(record))throw Error('مساحة العمل الجديدة يجب أن تكون مشفرة؛ لم يتم استبدال السجل.');
 const deviceKey=await deviceKeyRead(),deviceMode=localStorage.getItem('amalona.fresh.entry6565.device.'+workspace)==='1';
 if(deviceKey){
  localKey=await deviceKeyLoad(deviceKey);
  localSalt=record?parseLocal(record).salt:b64(crypto.getRandomValues(new Uint8Array(16)));
  raw=record?openLocal(record,localKey):'';
 }else if(deviceMode&&record){
  throw Error('مفتاح الجهاز غير متاح؛ استعد النسخة الاحتياطية دون حذف السجل');
 }else if(workspace!=='legacy'&&!record){
  const salt=crypto.getRandomValues(new Uint8Array(16));
  localKey=deviceMode?await deviceKeyCreate():await deriveLocal(password===undefined?await askNewWorkspacePassword():password,salt);
  localSalt=b64(salt);raw='';
 }else raw=encryptedRecord(record)?await askUnlock(record):record;
 if(journal!==null){await write(journal);if(localStorage.getItem(key)===journal)localStorage.removeItem(key)}
 ready=true;
}
function save(data){if(!ready||migrating)return false;try{const record=localKey?sealLocal(data):data;localStorage.setItem(key,record);raw=data;pending=record;void flush();return true}catch(e){notify('تعذر تسجيل الحفظ. قد تكون مساحة التخزين ممتلئة. صدّر نسخة احتياطية فورًا.');return false}}
function exportFile(name,type,b64){try{const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:type||'application/octet-stream'})),a=document.createElement('a');a.href=url;a.download=String(name).replace(/[\\/\u0000-\u001f]/g,'_');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);return true}catch(e){return false}}
function inflateRaw(encoded,expected){try{if(expected<0||expected>40000000||encoded.length>36000000||!window.fflate)return '!SIZE';const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),out=new Uint8Array(expected);let n=0;const infl=new fflate.Inflate(chunk=>{if(n+chunk.length>expected)throw Error('size');out.set(chunk,n);n+=chunk.length});for(let i=0;i<bytes.length;i+=16384)infl.push(bytes.subarray(i,i+16384),i+16384>=bytes.length);if(n!==expected)return '!SIZE';let text='';for(let i=0;i<out.length;i+=8192)text+=String.fromCharCode(...out.subarray(i,i+8192));return btoa(text)}catch(e){return '!INVALID'}}
async function readPdfWords(data){try{const pdfjs=await import('./vendor/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.mjs',location.href).href;const doc=await pdfjs.getDocument({data:Uint8Array.from(atob(data),c=>c.charCodeAt(0)),isEvalSupported:false,useSystemFonts:true,disableFontFace:true,stopAtErrors:true}).promise;try{if(doc.numPages>250)return '!PAGES';let pages=[];for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i),viewport=page.getViewport({scale:1}),content=await page.getTextContent(),words=[];for(const item of content.items){if(!item.str||!item.transform)continue;const parts=item.str.trim().split(/\s+/).filter(Boolean);if(!parts.length)continue;const [x,y]=viewport.convertToViewportPoint(item.transform[4],item.transform[5]),width=Math.abs(item.width)||1,total=parts.reduce((n,s)=>n+s.length,0)+parts.length-1;let offset=0;for(const t of parts){const w=width*t.length/total;words.push({t,x:item.dir==='rtl'?x+width-offset-w:x+offset,y,w});offset+=w+width/total}}pages.push({words});page.cleanup()}return JSON.stringify(pages)}finally{await doc.destroy()}}catch(e){return '!PDF'}}
function printReport(html){const w=window.open('','_blank');if(!w){notify('اسمح بفتح نافذة الطباعة ثم أعد المحاولة.');return}w.opener=null;w.document.open();w.document.write(html);w.document.close();const bar=w.document.createElement('div');bar.className='u6printbar';bar.style.cssText='position:sticky;top:0;z-index:10;background:white;padding:12px;text-align:center;border-bottom:1px solid #ccc';const b=w.document.createElement('button');b.textContent='طباعة / حفظ PDF';b.style.cssText='padding:12px 20px;background:#b4236b;color:white;border:0;border-radius:8px;font-size:16px';b.onclick=()=>w.print();bar.append(b);w.document.body.prepend(bar);const s=w.document.createElement('style');s.textContent='@media print{.u6printbar{display:none!important}}';w.document.head.append(s)}
window.AmalonaNative={load:()=>raw,save,exportFile,inflateRaw,readPdfWords,printReport,printPage:browserPrint};
window.AmalonaWeb={init,flush,enableEncryption,lockLocal,encrypted:()=>!!localKey,workspace:()=>workspace,finishWrites:waitFlush};window.addEventListener('online',()=>void flush());window.addEventListener('pageshow',()=>void flush());
let installEvent=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e});window.u6install=async()=>{if(installEvent){await installEvent.prompt();installEvent=null}else alert('على iPhone/iPad: افتح Safari، ثم مشاركة ← إضافة إلى الشاشة الرئيسية. على الكمبيوتر: استخدم خيار تثبيت التطبيق من قائمة المتصفح.')};
let u6lastUpdate=0;
window.u6offline=async()=>{
 if(!('serviceWorker' in navigator))return false;
 const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});
 await navigator.serviceWorker.ready;
 const check=()=>{if(!navigator.onLine||Date.now()-u6lastUpdate<30000)return;u6lastUpdate=Date.now();void reg.update().catch(()=>{})};
 check();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
 window.addEventListener('online',check);
 return true
};
})();