
/* V6.5.72: fail-closed access recovery, without changing workspaces or family records. */
let q72fault='',q72repair=false,q72recovering=false;
function q72validCache(c){
 if(!c||typeof c!=='object'||Array.isArray(c))return false;
 if(c.bound!==undefined&&typeof c.bound!=='string')return false;
 if(c.pin!==undefined&&(!c.pin||typeof c.pin.uid!=='string'||c.pin.uid!==c.bound||typeof c.pin.salt!=='string'||c.pin.salt.length<20||typeof c.pin.hash!=='string'||c.pin.hash.length<40))return false;
 if(c.grant!==undefined&&(!c.grant||typeof c.grant.uid!=='string'||typeof c.grant.mode!=='string'||c.bound&&c.grant.uid!==c.bound))return false;
 for(const k of ['attempts','retryAt'])if(c[k]!==undefined&&(!Number.isFinite(c[k])||c[k]<0))return false;
 return true
}
access701readCache=function(){
 try{
  const raw=access705local()?db.workspace705Access:localStorage.getItem(access701key);
  const c=typeof raw==='string'?JSON.parse(raw):raw??{};
  if(!q72validCache(c)||(!raw&&access705entry?.kind==='institutional'&&!access701empty(db)))throw Error('cache');
  if(!c.bound||access705local()&&!c.pin){try{const stage=localStorage.getItem(pin65key());if(stage!==null&&!pin65validStage(JSON.parse(stage)))throw Error('stage')}catch(e){q72fault='stage'}}
  return c
 }catch(e){q72fault='cache';return {}}
};
const q72stage=pin65read;
pin65read=function(){
 if(q72fault)return null;
 try{return q72stage()}catch(e){q72fault='stage';access701unlocked='';return null}
};
const q72eligible=pin65eligible;pin65eligible=function(){return !q72fault&&q72eligible()};
const q72state=access701state;
access701state=function(){return q72fault?'scope':q72state()};
const q72record=access701record;
access701record=function(...args){if(q72fault&&!q72repair)return;return q72record(...args)};
function q72emptyResetAllowed(){return q72fault==='stage'&&access705entry?.kind==='unclaimed'&&!cloud663user&&!access701cache.bound&&!access701cache.pin&&access701empty(db)}
function q72canRecoverInstitution(){return !!q72fault&&access705entry?.kind==='institutional'&&typeof access705entry.uid==='string'&&!!access705entry.uid&&!access705local()}
function q72block(message=''){
 access701unlocked='';access701fresh=false;access703autoOff=true;
 for(const d of document.querySelectorAll('dialog[open]'))try{d.close()}catch(e){}
 modalAction=null;
 let gate=$('#access701gate');if(!gate){gate=document.createElement('section');gate.id='access701gate';document.body.append(gate)}
 gate.hidden=false;gate.style.display='block';gate.classList.add('access707compact');gate.dataset.state='recovery-safe';gate.dataset.ui='recovery-safe';
 document.body.classList.add('access701restricted');
 for(const el of document.querySelectorAll('header,.layout,.appfoot,#notice695bar,#toast')){el.inert=true;el.style.visibility='hidden'}
 if(gate.querySelector('#q72recovery')&&!message)return;
 gate.innerHTML='<div class="a702shell"><div class="a702brand"><img alt="آمالنا" src="'+esc(b660logo())+'"><h1>آمالنا</h1></div><div class="a702card" id="q72recovery"><h2>استرداد آمن للدخول</h2><p id="access701message" role="status"></p><div id="access701controls"></div></div></div>';
 $('#access701message').textContent=message||'تعذر التحقق من إعدادات الدخول المحفوظة. لم تُحذف بياناتك أو تُستبدل. لا تحذف التطبيق.';
 const host=$('#access701controls'),button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>access701handle(fn);host.append(b)};
 if(q72emptyResetAllowed())button('إعادة إنشاء رمز المساحة الفارغة',()=>{if(!q72emptyResetAllowed())throw Error('تغيرت المساحة');if(!confirm('إعادة إعداد رمز المساحة الفارغة فقط؟ لن تُحذف أي قاعدة بيانات.'))return;localStorage.removeItem(pin65key());q72fault='';pin65stageOpen=false;pin65stageKey='';access701screenKey='';access701screen(true)});
 if(q72canRecoverInstitution())button('استرداد عبر حساب Google المعتمد',q72recover);
 button('إعادة فتح التطبيق',()=>location.reload());
 button('التحقق من التحديثات',access702update);
 const p=document.createElement('p');p.className='sub';p.textContent='إذا تعذر الاسترداد، استخدم النسخة الاحتياطية المشفرة أو اطلب الدعم. لا يوجد تجاوز للرمز في المساحة المستقلة.';host.append(p)
}
async function q72recover(){
 if(q72recovering||!q72canRecoverInstitution()||!navigator.onLine)throw Error('يلزم الاتصال وحساب مؤسسي مطابق');
 const uid=access705entry.uid,id=access705entry.id; q72recovering=true;
 try{
  if(!cloud663ready)await cloud663prepare();
  if(!cloud663user)await cloud663login();
  if(cloud663user?.uid!==uid||access705entry.id!==id)throw Error('اختر حساب Google المرتبط بهذه المساحة فقط');
  const provider=new cloud663sdk.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
  await cloud663sdk.reauthenticateWithPopup(cloud663user,provider);
  if(cloud663user?.uid!==uid||access705entry.id!==id)throw Error('تغير الحساب أثناء التحقق');
  q72repair=true;access701fresh=false;await hub668refresh(false);
  const g=access701cache.grant;
  if(!access701fresh||g?.uid!==uid||access701cache.bound!==uid||access701policy(g)!=='active'||!access701scope(g))throw Error('لم يؤكد الخادم صلاحية الحساب ونطاق البيانات؛ راجع الإدارة');
  const next={...access701cache,attempts:0,retryAt:0};delete next.pin;delete next.bio;
  access701saveCache(next);q72fault='';access701unlocked='';access701screenKey='';pin65stageKey='';access701screen(true)
 }finally{q72repair=false;q72recovering=false}
}
const q72screen=access701screen;
access701screen=function(force=false){
 if(q72fault){if(!q72recovering)q72block();return}
 try{const r=q72screen(force);if(q72fault)q72block();return r}catch(e){q72fault='screen';q72block()}
};
const q72start=access701start;
access701start=function(){try{return q72start()}catch(e){q72fault='startup';q72block();throw e}};
// Never accept a biometric callback from an earlier account or authorization revision.
const q72bio=access701nativePrompt;
access701nativePrompt=async function(){
 const who=access701cache.bound,workspace=access705entry?.id,rev=access701cache.pinResetRevision||0;
 await q72bio();
 if(q72fault||access701cache.bound!==who||access705entry?.id!==workspace||(access701cache.pinResetRevision||0)!==rev)throw Error('تغيرت صلاحية الحساب أثناء التحقق')
};

// V6.5.73: a pristine installation starts in its own local workspace.
// Never repurpose an existing database, grant, pending enrollment or PIN.
function q73firstLocalEligible(){
 if(!access705enabled||access705fault||!access705dir||access705entry?.kind!=='unclaimed'||access705entry.id!=='legacy'||cloud663user||!access701empty(db)||db.requests.length||db.seq!==1000)return false;
 const entries=access705dir.read().entries;
 return entries.length===1&&localStorage.getItem(access701key)===null&&localStorage.getItem(pin65key())===null
}
async function q73begin(){
 try{
  if(q73firstLocalEligible()){
   document.body.classList.add('a41waiting');
   for(const el of document.querySelectorAll('header,.layout,.appfoot'))el.inert=true;
   const target=access705dir.add('local',{});
   if(window.AmalonaWeb)localStorage.setItem('amalona.fresh.entry6565.device.'+target.id,'1');
   await access705switch(target.id);
   return;
  }
  access701start();
  render();
  notice695start();
  session694start();
  window.__amalonaBootReady=true;
 }catch(e){
  try{q72fault='startup';q72block();window.__amalonaBootReady=true}
  catch(f){window.__amalonaBootFailed?.()}
 }
}

/* V6.5.79: per-account idle lock preference. Never changes the server grant or PIN. */
const q79lockChoices=[5,15,30,60,0];
function q79lockKey(){const who=access701cache.bound;if(!who||!access705entry?.id)return '';return access705storageKey('amalona.session.idle.v1')+'.'+encodeURIComponent(who)}
function q79lockMinutes(){try{const key=q79lockKey(),raw=key?localStorage.getItem(key):null;const n=raw===null?5:Number(raw);return raw===null?5:(q79lockChoices.includes(n)&&String(n)===raw?n:5)}catch(e){return 5}}
function q79idleExpired(t=Date.now()){const n=q79lockMinutes();return !!access701unlocked&&n>0&&t-access701lastUse>=n*60000}
function q79setLock(n){if(!['active','staff-active'].includes(access701state())||!access701unlocked)throw Error('افتح الحساب أولًا');if(!q79lockChoices.includes(n))throw Error('مدة غير صالحة');const key=q79lockKey();if(!key)throw Error('تعذر تحديد الحساب');localStorage.setItem(key,String(n));access701lastUse=Date.now()}
function q79mountLock(host){if(!host||host.querySelector('[data-q79-lock]')||!['active','staff-active'].includes(access701state()))return;
 const wrap=document.createElement('section');wrap.className='panel';wrap.dataset.q79Lock='1';const label=document.createElement('label');label.textContent='قفل التطبيق تلقائيًا عند عدم الاستخدام';label.htmlFor='q79idleLock';const sel=document.createElement('select');sel.id='q79idleLock';sel.setAttribute('aria-label',label.textContent);for(const n of q79lockChoices){const option=document.createElement('option');option.value=String(n);option.textContent=n?n+' دقيقة':'عدم القفل التلقائي';sel.append(option)}sel.value=String(q79lockMinutes());const note=document.createElement('p');note.className='sub';note.textContent='إعداد لهذا الحساب على هذا الجهاز فقط. لا يغير صلاحيات الإدارة أو مدة اعتماد الحساب. يظل القفل اليدوي والرمز عند إعادة الفتح متاحين. عدم القفل قد يكشف البيانات لمن يمسك الجهاز.';sel.onchange=()=>{try{q79setLock(Number(sel.value));toast('تم حفظ مدة القفل')}catch(e){sel.value=String(q79lockMinutes());toast(String(e.message||e))}};wrap.append(label,sel,note);host.append(wrap)
}
const q79oldMount=access707mount;access707mount=function(){q79oldMount();q79mountLock(document.getElementById('access707settings'))};

/* V6.5.84: align local scope checks with verified direct-exchange move history.
 * Never change the assigned area, rewrite family data, or bypass a stopped grant. */
const q84priorScope=access701scope;
function q84moveEvidence(d,f,area){
 const field=d.exchange32?.field,baseline=d.directExchange64?.baseline;
 if(field?.area!==area||field.direct64!==true||!x32id(f.id)||!baseline||!Object.hasOwn(baseline,f.id))return false;
 const b=baseline[f.id];
 if(!b||!Number.isSafeInteger(b.revision)||b.revision<1||b.needsRefresh===true||typeof b.hash!=='string'||!(/^[A-Za-z0-9+/]{43}=$/).test(b.hash))return false;
 return direct64Core.validMove({family:f,requests:d.requests.filter(r=>r.fid===f.id)},area)
}
function q84fieldScope(g,d){
 const field=d.exchange32?.field;
 return !!g&&['delegate','researcher'].includes(g.role)&&x32id(g.area)&&field?.area===g.area&&field.direct64===true&&d.families.every(f=>f.area===g.area||Object.hasOwn(field.base||{},f.id)||d.requests.some(r=>r.fid===f.id&&r.kind==='new'&&r.area===g.area)||q84moveEvidence(d,f,g.area))
}
access701scope=function(g,d=db){return q84priorScope(g,d)||q84fieldScope(g,d)};
function q84scopeReason(g,d){
 if(!g||!['delegate','researcher'].includes(g.role))return 'role';
 if(!x32id(g.area))return 'assignment';
 if(!d.exchange32?.field)return 'missing-field';
 if(d.exchange32.field.area!==g.area)return 'different-area';
 return access701scope(g,d)?'matched':'unverified-records'
}
function q84scopeMount(){
 const gate=document.getElementById('access701gate'),host=gate?.querySelector('#access701controls');
 if(!gate||gate.hidden||gate.dataset.state!=='scope'||q72fault||!host||host.querySelector('#q84scopeCheck'))return;
 const message=document.createElement('p');message.className='sub';message.textContent='بياناتك محفوظة. لا تحذف التطبيق ولا تمسح التخزين.';
 const b=document.createElement('button');b.id='q84scopeCheck';b.type='button';b.textContent='فحص نطاق الحارة';
 b.onclick=()=>access701handle(q84checkScope);host.append(message,b)
}
async function q84checkScope(){
 if(access701state()!=='scope'||q72fault||access705local()||!navigator.onLine)throw Error('يلزم الاتصال بالإنترنت للتحقق من النطاق');
 const who=cloud663user?.uid,id=access705entry?.id;
 if(!who||access701cache.bound!==who||access705entry?.kind!=='institutional'||access705entry.uid!==who)throw Error('تحقق بحساب Google المرتبط بهذه المساحة');
 const provider=new cloud663sdk.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
 await cloud663sdk.reauthenticateWithPopup(cloud663user,provider);
 if(cloud663user?.uid!==who||access705entry?.id!==id)throw Error('تغير الحساب أثناء التحقق');
 const root=await gov664connect(),sdk=gov664sdk,snap=await sdk.getDocFromServer(sdk.doc(root,'members',who));
 if(cloud663user?.uid!==who||access705entry?.id!==id)throw Error('تغير الحساب أثناء التحقق');
 access701record(who,snap.exists()?snap.data():null,false);
 access701screen(true);
 if(access701state()!=='scope')return;
 const g=access701cache.grant,field=db.exchange32?.field,reason=q84scopeReason(g,db);
 const status=document.getElementById('access701message');
 if(!status)return;
 const info={
 assignment:'لم تحدد الإدارة حارة صالحة لهذا الحساب.',
 'missing-field':'بيانات الجهاز موجودة لكن علامة نطاق الحارة غير متاحة؛ يلزم الدعم لاستردادها دون استبدال البيانات.',
 'different-area':'تختلف الحارة المحفوظة عن الحارة المعتمدة في الإدارة. اطلب من المدير مراجعة التكليف الصحيح قبل فتح البيانات.',
 'unverified-records':'الحارة متطابقة لكن توجد سجلات لا يتوفر دليل كافٍ على نطاقها. يلزم مراجعة الإدارة دون حذف البيانات.',
 role:'الدور الحالي غير متوافق مع مساحة العمل المحفوظة.',
 matched:'النطاق متطابق؛ أعد فتح التطبيق.'
 };
 status.textContent=(info[reason]||'تعذر مطابقة النطاق')+(reason==='different-area'&&x32id(field?.area)&&x32id(g?.area)?' — رمز الحارة على الجهاز: '+field.area+' | المعتمد: '+g.area:'');
}
const q84priorScreen=access701screen;access701screen=function(force=false){const r=q84priorScreen(force);q84scopeMount();return r};
