/* PIN-first entry candidate: no change to exchange data or institutional policy. */
let pin65stageOpen=false,pin65stageAt=0,pin65busy=false,pin65stageKey='';
function pin65key(){return access705storageKey('amalona.fresh.entry6565.pin')}
function pin65read(){const raw=localStorage.getItem(pin65key());if(raw===null)return null;const x=JSON.parse(raw);if(!pin65validStage(x))throw Error('تعذر التحقق من رمز المساحة؛ اطلب الدعم دون حذف البيانات');return x}
function pin65write(x){localStorage.setItem(pin65key(),JSON.stringify(x))}
function pin65eligible(){
 return access701ready&&!access705switching&&!!access705entry&&!access705local()&&!access701cache.bound&&access701empty(db)&&
 (access705entry.kind==='enrollment'||access705entry.kind==='unclaimed'||access705entry.kind==='institutional')
}
const pin65originalStart=access701start;
access701start=function(){
 const result=pin65originalStart();
 // A new local workspace can inherit its creator's PIN hash, not cloud rights.
 if(access705local()&&!access701cache.pin&&access701state()==='setup'){
  const stage=pin65read();
  if(stage&&typeof stage.hash==='string'&&typeof stage.salt==='string'){
   const uid=access705entry.id;
   access701saveCache({...access701cache,pin:{uid,salt:stage.salt,hash:stage.hash},attempts:0,retryAt:0});
   localStorage.removeItem(pin65key());access701screen(true);
  }
 }
 return result
};
async function pin65createLocal(){
 if(!pin65eligible()||!pin65stageOpen||access705entry.kind!=='unclaimed'||cloud663user)throw Error('افتح إعدادات المساحة الجديدة أولًا');
 if(!confirm('إنشاء مساحة مستقلة محمية برمز الدخول؟ على الويب يُحفظ مفتاح التشفير في ملف المتصفح؛ احفظ نسخة احتياطية مشفرة خارج الجهاز. لن تُنقل بيانات المؤسسة.'))return;
 const stage=pin65read();if(!stage)throw Error('رمز الدخول غير محفوظ');
 const e=access705dir.add('local',{});
 localStorage.setItem('amalona.fresh.entry6565.pin.'+e.id,JSON.stringify(stage));
 if(window.AmalonaWeb)localStorage.setItem('amalona.fresh.entry6565.device.'+e.id,'1');
 await access705switch(e.id);
}
const pin65originalResume=session694resume;
session694resume=async function(...args){
 if(access705local()||pin65eligible()&&!pin65stageOpen)return;
 return pin65originalResume(...args)
};
const pin65originalRecord=access701record;
access701record=function(uid,member,owner){
 const wasBound=access701cache.bound,stage=wasBound?null:pin65read();
 pin65originalRecord(uid,member,owner);
 // Reuse the user's pre-enrollment PIN only on the first verified binding.
 // An administrator's subsequent PIN reset must always be respected.
 if(!wasBound&&stage&&access701cache.bound===uid&&access701fresh&&!access701cache.pin&&
 access701cache.grant?.uid===uid&&access701cache.grant.mode==='active'&&access701scope(access701cache.grant)){
  access701saveCache({...access701cache,pin:{uid,salt:stage.salt,hash:stage.hash},attempts:0,retryAt:0});
  localStorage.removeItem(pin65key());pin65stageOpen=false;
 }
};
async function pin65submit(pin,repeat){
 if(pin65busy||!pin65eligible())throw Error('الحساب غير جاهز');
 pin=access701normalizePin(pin);repeat=access701normalizePin(repeat);
 if(!/^\d{6}$/.test(pin))throw Error('أدخل ستة أرقام');
 const old=pin65read(),id=access705entry.id;pin65busy=true;
 try{
  if(old){
   if((old.retryAt||0)>Date.now())throw Error('محاولات كثيرة؛ أعد المحاولة بعد خمس دقائق');
   const good=await access701hash(pin,old.salt)===old.hash;
   if(!pin65eligible()||access705entry.id!==id)throw Error('تغير الحساب');
   if(!good){const n=(old.attempts||0)+1;pin65write({...old,attempts:n>=5?0:n,retryAt:n>=5?Date.now()+300000:0});throw Error('رمز الدخول غير صحيح')}
   pin65write({...old,attempts:0,retryAt:0});
  }else{
   if(pin!==repeat||/^(.)\1{5}$/.test(pin)||['123456','654321','012345'].includes(pin))throw Error('اختر رمزًا غير سهل وتأكد من مطابقته');
   const salt=x32b64(crypto.getRandomValues(new Uint8Array(16))),hash=await access701hash(pin,salt);
   if(!pin65eligible()||access705entry.id!==id)throw Error('تغير الحساب');
   pin65write({salt,hash,attempts:0,retryAt:0})
  }
  pin65stageOpen=true;pin65stageAt=Date.now();access701screen(true);
  if(cloud663user&&navigator.onLine)await hub668refresh(true);
 }finally{pin65busy=false}
}
// A signed-in unbound account may be pending, but may not open any
// existing data or reuse the PIN from another account.
function pin65validStage(x){return !!x&&typeof x.salt==='string'&&typeof x.hash==='string'&&x.salt.length>=20&&x.hash.length>=40&&Number.isFinite(x.attempts)&&Number.isFinite(x.retryAt)}
const pin65originalScreen=access701screen;
access701screen=function(force=false){
 if(!pin65eligible()){pin65stageKey='';return pin65originalScreen(force)}
 if(pin65stageOpen&&Date.now()-pin65stageAt>=300000)pin65stageOpen=false;
 const stage=pin65read(),state=access701state(),key=[pin65stageOpen,!!stage,state,cloud663user?.uid||'',!!req667self,navigator.onLine].join('|');
 if(!force&&key===pin65stageKey)return;pin65stageKey=key;
 let gate=$('#access701gate');if(!gate){gate=document.createElement('section');gate.id='access701gate';document.body.append(gate)}
 gate.hidden=false;gate.style.display='block';gate.classList.add('access707compact');gate.dataset.state='pin-first';gate.dataset.ui='pin-first';document.body.classList.add('access701restricted');
 for(const el of document.querySelectorAll('header,.layout,.appfoot,#notice695bar,#toast')){el.inert=true;el.style.visibility='hidden'}
 gate.innerHTML='<div class="a702shell"><div class="a702brand"><img src="'+esc(b660logo())+'" alt="آمالنا"><h1>آمالنا</h1></div><div class="a702card"><h2>'+(!pin65stageOpen?(stage?'أدخل رمز الدخول':'أنشئ رمز الدخول'):'إعدادات الحساب')+'</h2><p id="access701message" role="status"></p><div id="access701controls"></div></div><div class="a702footer">آمالنا V'+esc(SUPPORT659.version)+'</div></div>';
 const host=$('#access701controls'),button=(title,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=title;b.onclick=()=>access701handle(fn);host.append(b);return b};
 if(!pin65stageOpen){
  const form=document.createElement('form');form.className='a702form';form.innerHTML='<label>رمز الدخول<input name="pin" type="password" inputmode="numeric" maxlength="6" required dir="ltr" autocomplete="off"></label>'+(!stage?'<label>تأكيد الرمز<input name="repeat" type="password" inputmode="numeric" maxlength="6" required dir="ltr"></label>':'')+'<button class="primary" type="submit">'+(stage?'دخول':'حفظ ودخول')+'</button>';
  host.append(form);form.onsubmit=e=>{e.preventDefault();const v=new FormData(form);access701handle(()=>pin65submit(v.get('pin'),v.get('repeat')))};button('التحقق من التحديثات',access702update);return
 }
 // The starter settings surface cannot read, edit, export or send institution records.
 if(cloud663user){
  const p=document.createElement('p');p.textContent=cloud663user.email||'حساب Google';host.append(p);
  if(state==='pending'&&!req667self){
   if(!cloud663user.displayName){const n=document.createElement('input');n.id='access701name';n.placeholder='الاسم الكامل';host.append(n)}
   button('إرسال طلب الانضمام',access701join)
  }else if(req667self){const p=document.createElement('p');p.textContent='طلبك بانتظار اعتماد الإدارة';host.append(p)}
  button('تحديث حالة الاعتماد',()=>hub668refresh(true));
 }else button('ربط البريد الإلكتروني — Google',()=>access705entry.kind==='enrollment'?access705google():access701login());
 if(access705entry.kind==='unclaimed'&&!cloud663user)button('بدء العمل المستقل على هذا الجهاز',pin65createLocal);
 if(access705dir.read().entries.length>1)access705picker(host);
 button('قفل',()=>{pin65stageOpen=false;access701screen(true)})
};
const pin65oldMount=access707mount;
access707mount=function(){
 pin65oldMount();const host=$('#access707settings');if(!host||access701state()!=='active'||host.querySelector('#pin65account'))return;
 const b=document.createElement('button');b.id='pin65account';b.type='button';b.textContent=access705local()?'ربط البريد الإلكتروني / طلب الانضمام':'إضافة أو تبديل البريد المؤسسي';
 b.onclick=()=>access701handle(async()=>{
  if(access701state()!=='active'||!navigator.onLine)throw Error('يلزم فتح الحساب والاتصال بالإنترنت');
  if(!confirm('ربط حساب مؤسسي مستقل؟ تبقى بيانات الحساب الحالي محفوظة. على الويب يُحفظ مفتاح التشفير داخل ملف المتصفح؛ احفظ نسخة احتياطية مشفرة.'))return;
  const current=access705entry.id,old=access701cache.pin;
  if(!old||old.uid!==access701cache.bound)throw Error('رمز الحساب غير متاح');
  if(access705entry.id!==current||access701state()!=='active')throw Error('تغير الحساب');
  const e=access705dir.add('enrollment');
  localStorage.setItem('amalona.fresh.entry6565.pin.'+e.id,JSON.stringify({salt:old.salt,hash:old.hash,attempts:0,retryAt:0}));
  if(window.AmalonaWeb)localStorage.setItem('amalona.fresh.entry6565.device.'+e.id,'1');
  await access705switch(e.id)
 });host.append(b);
};
for(const name of ['pointerdown','keydown','touchstart'])document.addEventListener(name,()=>{if(pin65stageOpen)pin65stageAt=Date.now()},{passive:true,capture:true});
