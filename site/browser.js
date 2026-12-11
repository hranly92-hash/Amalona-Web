'use strict';
(()=>{
const key='amalona-universal-journal-v1',dbName='amalona-universal-v1',browserPrint=window.print.bind(window);
let store,raw='',pending=null,busy=false,ready=false;
const notify=msg=>{const box=document.getElementById('u6storage');if(box){box.hidden=false;box.textContent=msg}};
const open=()=>new Promise((resolve,reject)=>{const r=indexedDB.open(dbName,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('state'))r.result.createObjectStore('state')};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('أغلق النوافذ الأخرى'))});
const read=()=>new Promise((resolve,reject)=>{const r=store.transaction('state','readonly').objectStore('state').get('database');r.onsuccess=()=>resolve(r.result||'');r.onerror=()=>reject(r.error)});
const write=data=>new Promise((resolve,reject)=>{const tx=store.transaction('state','readwrite'),s=tx.objectStore('state');if(fallback){const r=s.get(leaseKey);r.onsuccess=()=>{if(r.result&&r.result.owner===leaseId&&r.result.until>Date.now())s.put(data,'database');else tx.abort()}}else s.put(data,'database');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('transaction aborted'))});
async function flush(){if(busy||pending===null||fallback&&Date.now()>=leaseUntil)return;busy=true;try{while(pending!==null){const next=pending;await write(next);if(pending===next){if(localStorage.getItem(key)===next)localStorage.removeItem(key);pending=null}}const box=document.getElementById('u6storage');if(box)box.hidden=true}catch(e){notify('تعذر تأكيد الحفظ في IndexedDB. البيانات في سجل الاسترداد المحلي؛ صدّر نسخة احتياطية.')}finally{busy=false}}

let fallback=false,leaseUntil=0,renewTimer=null;
const leaseId=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
const leaseKey='writer-lease';
function claimLease(renew=false){return new Promise((resolve,reject)=>{
 const tx=store.transaction('state','readwrite'),s=tx.objectStore('state'),r=s.get(leaseKey);let expires=0;
 r.onsuccess=()=>{const old=r.result,t=Date.now();if((old&&old.owner!==leaseId&&old.until>t)||(renew&&(!old||old.owner!==leaseId||old.until<=t))){return}expires=t+45000;s.put({owner:leaseId,until:expires},leaseKey)};
 tx.oncomplete=()=>resolve(expires);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('تعذر حجز قاعدة البيانات'));
})}
async function renewLease(){if(!fallback||!ready)return;try{const until=await claimLease(true);if(!until)throw Error('lease expired');leaseUntil=until}catch(e){ready=false;clearInterval(renewTimer);notify('انتهت جلسة الحفظ. صدّر نسخة احتياطية إن أمكن، ثم أعد فتح التطبيق.')}}

async function init(){
 if(!window.isSecureContext||!window.indexedDB)throw Error('افتح الرابط مباشرة في Safari عبر HTTPS وليس داخل واتساب.');
 fallback=!(navigator.locks&&typeof navigator.locks.request==='function');
 if(!fallback)await new Promise((resolve,reject)=>{navigator.locks.request(dbName,{ifAvailable:true},lock=>{if(!lock){reject(Error('آمالنا مفتوح في نافذة أخرى. أغلقها ثم أعد المحاولة.'));return}resolve();return new Promise(()=>{})}).catch(reject)});
 const probe=key+'-probe';localStorage.setItem(probe,'1');localStorage.removeItem(probe);
 store=await open();store.onversionchange=()=>{ready=false;store.close();notify('تغيرت قاعدة البيانات؛ أعد فتح التطبيق.')};
 if(fallback){leaseUntil=await claimLease();if(!leaseUntil)throw Error('توجد نافذة أخرى مفتوحة أو جلسة لم تنته بعد. أغلقها وأعد فتح الرابط.');renewTimer=setInterval(()=>void renewLease(),10000)}
 const journal=localStorage.getItem(key),saved=await read();raw=journal!==null?journal:saved;
 if(journal!==null){await write(journal);if(localStorage.getItem(key)===journal)localStorage.removeItem(key)}
 ready=true;
}
function save(data){if(!ready||fallback&&Date.now()>=leaseUntil){notify('جلسة الحفظ غير متاحة؛ أعد فتح التطبيق بعد إغلاق النوافذ الأخرى.');return false;}try{localStorage.setItem(key,data);raw=data;pending=data;void flush();return true}catch(e){notify('تعذر تسجيل الحفظ. قد تكون مساحة التخزين ممتلئة. صدّر نسخة احتياطية فورًا.');return false}}
function exportFile(name,type,b64){try{const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:type||'application/octet-stream'})),a=document.createElement('a');a.href=url;a.download=String(name).replace(/[\\/\u0000-\u001f]/g,'_');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);return true}catch(e){return false}}
function inflateRaw(encoded,expected){try{if(expected<0||expected>40000000||encoded.length>36000000||!window.fflate)return '!SIZE';const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)),out=new Uint8Array(expected);let n=0;const infl=new fflate.Inflate(chunk=>{if(n+chunk.length>expected)throw Error('size');out.set(chunk,n);n+=chunk.length});for(let i=0;i<bytes.length;i+=16384)infl.push(bytes.subarray(i,i+16384),i+16384>=bytes.length);if(n!==expected)return '!SIZE';let text='';for(let i=0;i<out.length;i+=8192)text+=String.fromCharCode(...out.subarray(i,i+8192));return btoa(text)}catch(e){return '!INVALID'}}
async function readPdfWords(data){try{const pdfjs=await import('./vendor/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.mjs',location.href).href;const doc=await pdfjs.getDocument({data:Uint8Array.from(atob(data),c=>c.charCodeAt(0)),isEvalSupported:false,useSystemFonts:true,disableFontFace:true,stopAtErrors:true}).promise;try{if(doc.numPages>250)return '!PAGES';let pages=[];for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i),viewport=page.getViewport({scale:1}),content=await page.getTextContent(),words=[];for(const item of content.items){if(!item.str||!item.transform)continue;const parts=item.str.trim().split(/\s+/).filter(Boolean);if(!parts.length)continue;const [x,y]=viewport.convertToViewportPoint(item.transform[4],item.transform[5]),width=Math.abs(item.width)||1,total=parts.reduce((n,s)=>n+s.length,0)+parts.length-1;let offset=0;for(const t of parts){const w=width*t.length/total;words.push({t,x:item.dir==='rtl'?x+width-offset-w:x+offset,y,w});offset+=w+width/total}}pages.push({words});page.cleanup()}return JSON.stringify(pages)}finally{await doc.destroy()}}catch(e){return '!PDF'}}
function printReport(html){const w=window.open('','_blank');if(!w){notify('اسمح بفتح نافذة الطباعة ثم أعد المحاولة.');return}w.opener=null;w.document.open();w.document.write(html);w.document.close();const bar=w.document.createElement('div');bar.className='u6printbar';bar.style.cssText='position:sticky;top:0;z-index:10;background:white;padding:12px;text-align:center;border-bottom:1px solid #ccc';const b=w.document.createElement('button');b.textContent='طباعة / حفظ PDF';b.style.cssText='padding:12px 20px;background:#b4236b;color:white;border:0;border-radius:8px;font-size:16px';b.onclick=()=>w.print();bar.append(b);w.document.body.prepend(bar);const s=w.document.createElement('style');s.textContent='@media print{.u6printbar{display:none!important}}';w.document.head.append(s)}
window.AmalonaNative={load:()=>raw,save,exportFile,inflateRaw,readPdfWords,printReport,printPage:browserPrint};
window.AmalonaWeb={init,flush};window.addEventListener('online',()=>void flush());window.addEventListener('pageshow',()=>{if(fallback)void renewLease();void flush()});
let installEvent=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e});window.u6install=async()=>{if(installEvent){await installEvent.prompt();installEvent=null}else alert('على iPhone/iPad: افتح Safari، ثم مشاركة ← إضافة إلى الشاشة الرئيسية. على الكمبيوتر: استخدم خيار تثبيت التطبيق من قائمة المتصفح.')};
window.u6offline=async()=>{if(!('serviceWorker' in navigator))return false;const reg=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});if(reg.waiting)notify('تحديث متاح: أغلق نوافذ آمالنا وأعد فتحه.');await navigator.serviceWorker.ready;return true};
})();