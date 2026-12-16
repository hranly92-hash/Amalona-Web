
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
