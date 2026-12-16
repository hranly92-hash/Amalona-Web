
/* V6.5.71: local operational estimates + manually recorded official usage. No telemetry writes. */
const q71limits=[['reads','قراءات Firestore اليومية',50000,'عملية'],['writes','كتابات Firestore اليومية',20000,'عملية'],['deletes','حذف مستندات Firestore اليومي',20000,'عملية'],['store','تخزين Firestore',1024,'MiB'],['transfer','نقل بيانات Firestore الشهري',10240,'MiB'],['hosting','تحميلات الاستضافة الشهرية',10000,'MB'],['hostingStore','تخزين الاستضافة',10000,'MB']];
const q71url='https://console.firebase.google.com/project/amalona-3c58f/usage';
function q71day(d=new Date()){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}
function q71owner(){return !access705local()&&access701state()==='active'&&mem665owner()?cloud663user?.uid||'':''}
function q71account(){return !access705local()&&cloud663user?.uid&&access705entry?.kind==='institutional'&&access705entry.uid===cloud663user.uid?cloud663user.uid:''}
function q71key(who,suffix){return access705storageKey('amalona.usage71.'+encodeURIComponent(who)+'.'+suffix)}
function q71load(key,def){try{return JSON.parse(localStorage.getItem(key)||'null')??def}catch(e){return def}}
function q71save(key,x){try{localStorage.setItem(key,JSON.stringify(x));return true}catch(e){return false}}
function q71number(v){return typeof v==='number'&&Number.isFinite(v)&&v>=0?v:0}
function q71counters(who){const d=q71day(),x=q71load(q71key(who,'counts'),{});return x.day===d?{day:d,reads:q71number(x.reads),writes:q71number(x.writes),deletes:q71number(x.deletes)}:{day:d,reads:0,writes:0,deletes:0}}
function q71add(who,k,n=1){if(!who||q71account()!==who||!Number.isFinite(n)||n<=0)return;const x=q71counters(who);x[k]+=n;q71save(q71key(who,'counts'),x)}
function q71percent(n,limit){return Math.round(n/limit*1000)/10}
function q71level(p){return p>=90?'critical':p>=70?'warning':'normal'}
function q71notice(who,id,p,scope){
 if(q71owner()!==who||p<70)return;
 const key='usage71:'+scope+':'+id+':'+q71level(p);
 notice695add('acct:'+who,[key],'مراقبة الحصة: '+(p>=90?'بلغت 90% أو أكثر':'بلغت 70% أو أكثر')+' — '+id,'usage71')
}
const q71wrapped=new WeakMap();
function q71wrap(sdk){
 if(!sdk||q71wrapped.has(sdk))return q71wrapped.get(sdk)||sdk;
 const w={...sdk};
 for(const [name,kind] of [['getDocFromServer','reads'],['getDoc','reads'],['getDocsFromServer','reads'],['getDocs','reads'],['setDoc','writes'],['updateDoc','writes'],['addDoc','writes'],['deleteDoc','deletes']]){
  if(typeof sdk[name]!=='function')continue;
  w[name]=async(...args)=>{const who=q71account(),r=await sdk[name](...args);if(!r?.metadata?.fromCache)q71add(who,kind,name.startsWith('getDocs')?Math.max(1,r.size||0):1);return r}
 }
 if(typeof sdk.writeBatch==='function')w.writeBatch=(...args)=>{
  const raw=sdk.writeBatch(...args),who=q71account(),counts={writes:0,deletes:0},out=Object.create(raw);
  for(const [name,k] of [['set','writes'],['update','writes'],['delete','deletes']])if(typeof raw[name]==='function')out[name]=(...a)=>{raw[name](...a);counts[k]++;return out};
  if(typeof raw.hasWrites==='function')out.hasWrites=()=>raw.hasWrites();
  out.commit=async()=>{const r=await raw.commit();q71add(who,'writes',counts.writes);q71add(who,'deletes',counts.deletes);return r};return out
 };
 if(typeof sdk.runTransaction==='function')w.runTransaction=async(db,fn,...opts)=>{
  const who=q71account();let counts={writes:0,deletes:0};
  const r=await sdk.runTransaction(db,async raw=>{
   counts={writes:0,deletes:0};const out=Object.create(raw);
   out.get=async(...a)=>{const d=await raw.get(...a);q71add(who,'reads');return d};
   for(const [name,k] of [['set','writes'],['update','writes'],['delete','deletes']])if(typeof raw[name]==='function')out[name]=(...a)=>{raw[name](...a);counts[k]++;return out};
   return fn(out)
  },...opts);
  q71add(who,'writes',counts.writes);q71add(who,'deletes',counts.deletes);return r
 };
 if(typeof sdk.onSnapshot==='function')w.onSnapshot=(q,opts,next,error)=>{
  if(typeof opts==='function'){error=next;next=opts;opts={}}
  const who=q71account();let initial=true,previous=new Map();
  return sdk.onSnapshot(q,opts,snap=>{
   if(!snap.metadata?.fromCache&&!snap.metadata?.hasPendingWrites){
    let n=0;const docs=snap.docs||[];
    if(initial)n=Math.max(1,docs.length);
    else if(typeof snap.docChanges==='function')n=snap.docChanges().length;
    else for(const d of docs){const sig=d.version||JSON.stringify(d.data());if(previous.get(d.id)!==sig)n++}
    if(!snap.docChanges)previous=new Map(docs.map(d=>[d.id,d.version||JSON.stringify(d.data())]));
    initial=false;q71add(who,'reads',n)
   }next(snap)
  },error)
 };
 q71wrapped.set(sdk,w);q71wrapped.set(w,w);return w
}
const q71connect=gov664connect;
gov664connect=async function(...args){const r=await q71connect(...args);gov664sdk=q71wrap(gov664sdk);return r};
function q71official(who){const x=q71load(q71key(who,'official'),null);return x&&typeof x.at==='string'&&x.values&&typeof x.values==='object'?x:null}
function q71bar(label,n,limit,unit){
 if(n===null||n===undefined)return '<div class="q71line"><b>'+esc(label)+'</b><p class="sub">لم تسجل قراءة رسمية — الحصة '+limit.toLocaleString('en-US')+' '+unit+'</p></div>';
 const p=q71percent(n,limit),color=q71level(p)==='critical'?'#b42338':q71level(p)==='warning'?'#b7791f':'#398453';
 return '<div class="q71line"><div class="row"><b>'+esc(label)+'</b><strong style="color:'+color+'">'+p.toLocaleString('en-US')+'%</strong></div><div style="height:8px;background:#e8e9ed;border-radius:20px;overflow:hidden;margin:5px 0"><div style="height:100%;width:'+Math.min(100,p)+'%;background:'+color+';border-radius:20px"></div></div><p class="sub" dir="ltr">'+n.toLocaleString('en-US')+' / '+limit.toLocaleString('en-US')+' '+unit+'</p><p class="sub">المتبقي '+Math.max(0,limit-n).toLocaleString('en-US')+' '+unit+'</p></div>'
}
function q71officialOpen(){
 if(!q71owner())return;
 if(window.AmalonaNative?.openFirebaseUsage){window.AmalonaNative.openFirebaseUsage();return}
 window.open(q71url,'_blank','noopener,noreferrer')
}
function q71edit(){
 const who=q71owner();if(!who)return;const old=q71official(who);
 modal('تسجيل قراءة من Firebase','<p class="notice">انقل الأرقام الرسمية كما تظهر في لوحة الاستخدام. اترك أي قيمة غير معروفة فارغة، ولا تسجلها صفرًا.</p>'+q71limits.map(([id,label,lim,unit])=>field(label+' ('+unit+')',inp(id,old?.values?.[id]??'','number','min="0" step="any"'),true)).join(''),v=>{
  if(q71owner()!==who)throw Error('تغير الحساب');
  const values={};for(const [id] of q71limits){const raw=String(v[id]??'').trim();if(raw===''){values[id]=null;continue}const n=Number(raw);if(!Number.isFinite(n)||n<0||n>1e12)throw Error('راجع قيمة الاستهلاك');values[id]=n}
  if(!Object.values(values).some(x=>x!==null))throw Error('أدخل قراءة واحدة على الأقل');
  if(!q71save(q71key(who,'official'),{at:new Date().toISOString(),day:q71day(),values}))throw Error('تعذر حفظ القراءة على الجهاز');
  for(const [id,label,lim] of q71limits)if(values[id]!==null)q71notice(who,label,q71percent(values[id],lim),q71day());
  toast('تم حفظ القراءة الرسمية المدخلة محليًا');return true
 },'حفظ القراءة')
}
function q71open(){
 const who=q71owner();if(!who)return;
 const current=q71official(who),c=q71counters(who);
 modal('مراقبة استهلاك Firebase','<div class="notice"><b>الحصة المرجعية: Spark المجانية</b><p>لا يتم جلب الفوترة أو الاستهلاك الإجمالي تلقائيًا. لوحة Firebase هي المرجع الرسمي؛ لا تُفعّل هذه الشاشة الفوترة.</p></div>'+
 '<div class="tools"><button type="button" class="primary" data-q71="official">فتح لوحة Firebase الرسمية</button><button type="button" data-q71="edit">تسجيل قراءة رسمية</button><button type="button" data-q71="refresh">تحديث العرض</button></div>'+
 '<h2 style="margin-top:16px">آخر قراءة رسمية مدخلة</h2><p class="sub">'+(current?'سجلها المدير في '+esc(new Date(current.at).toLocaleString('ar'))+(current.day!==q71day()?' — قراءة سابقة، ليست استهلاك اليوم':' — ليست قراءة حية'):'لم تسجل قراءة بعد')+'</p>'+
 q71limits.map(([id,label,lim,unit])=>q71bar(label,current?.values?.[id]??null,lim,unit)).join('')+
 '<h2 style="margin-top:16px">عداد هذا الجهاز اليوم</h2><p class="sub">تقدير للعمليات المؤسسية التي رصدها التطبيق لهذا الحساب على هذا الجهاز فقط منذ تثبيت هذا الإصدار. لا يشمل الأجهزة الأخرى أو جميع قراءات القواعد والفهارس وإعادة الاتصال. ليس فاتورة ولا حصة المشروع.</p><div class="grid">'+[['reads','قراءات'],['writes','كتابات'],['deletes','حذف']].map(([id,label])=>'<div class="stat"><span>'+label+'</span><strong>'+c[id].toLocaleString('en-US')+'</strong></div>').join('')+'</div><p class="sub">يوم الحصة حسب توقيت المحيط الهادئ: '+esc(c.day)+' • تنبيه القراءة المدخلة عند 70% و90%. لا يجري إرسال بيانات مراقبة إلى الخادم.</p>');
}
const q71css=document.createElement('style');q71css.textContent='.q71line{padding:10px 0;border-bottom:1px solid var(--line)}.q71line .row{justify-content:space-between;gap:8px}';document.head.append(q71css);
const q71settings=settings;settings=function(){return (q71owner()?panel('<h2>مراقبة الاستهلاك والحصة المجانية</h2><p class="sub">قراءات وكتابات Firestore والاستضافة — متابعة للمدير فقط.</p><button class="primary" type="button" data-q71="open">فتح شاشة المراقبة</button>'):'')+q71settings()};
const q71noticeOpen=n67open;n67open=function(action){if(action==='usage71')return q71open();return q71noticeOpen(action)};
document.addEventListener('click',e=>{const b=e.target.closest('[data-q71]');if(!b||!q71owner())return;const a=b.dataset.q71;if(a==='official')q71officialOpen();else if(a==='edit')q71edit();else q71open()});
