/* Unified compact entry — presentation only; authentication and account boundaries unchanged. */
const q75style=document.createElement('style');
q75style.id='q75-entry-design';
q75style.textContent=String.raw`
#access701gate.q75entry{background:#f6f7fa;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
#access701gate.q75entry .a702shell{max-width:350px;gap:16px!important;min-height:calc(100dvh - 32px);justify-content:center!important;padding-top:0!important}
#access701gate.q75entry .a702brand img{height:68px!important;width:150px!important;margin-bottom:4px}
#access701gate.q75entry .a702brand h1{font-size:27px;color:#a91d63;font-weight:800}
#access701gate.q75entry .a702brand p{font-size:12px;color:#687080}
#access701gate.q75entry .a702card{background:#fff;border:1px solid #e8e4e9;border-radius:24px;padding:20px;box-shadow:0 8px 26px #25263808}
#access701gate.q75entry .a702card h2{font-size:22px;text-align:center}
#access701gate.q75entry .a702intro{margin:6px 0 14px;text-align:center}
#access701gate.q75entry .a702form{gap:12px!important}
#access701gate.q75entry .a702field{display:block;font-size:12px;text-align:right}
#access701gate.q75entry .q75pinwrap{position:relative;display:block;min-width:0;margin-top:5px}
#access701gate.q75entry .q75slots{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;direction:ltr;pointer-events:none}
#access701gate.q75entry .q75slots span{height:46px;border:1px solid #d9dde3;border-radius:9px;background:#fafbfc;display:grid;place-items:center;color:#a91d63;font-size:24px}
#access701gate.q75entry .q75slots span[data-filled="1"]{background:#fff5fa;border-color:#c87ca4}
#access701gate.q75entry .q75pinwrap:focus-within .q75slots span[data-current="1"]{border-color:#a91d63;box-shadow:0 0 0 2px #a91d6320}
#access701gate.q75entry .q75pinwrap input{position:absolute;inset:0;width:100%;height:100%!important;min-height:0!important;border:0!important;border-radius:9px;box-shadow:none!important;background:transparent!important;color:transparent!important;-webkit-text-fill-color:transparent!important;caret-color:transparent!important;padding:0!important;letter-spacing:0!important;outline:none;cursor:text}
#access701gate.q75entry .q75pinwrap input::placeholder{color:transparent!important;-webkit-text-fill-color:transparent!important}
#access701gate.q75entry .a703loginrow{display:flex;flex-direction:column;gap:8px}
#access701gate.q75entry #access701controls .a703finger{width:100%;min-height:44px;border:0;background:transparent;color:#a91d63}
#access701gate.q75entry #access701controls .a702forgot{min-height:34px;font-weight:400}
#access701gate.q75entry .a702footer{border-top:1px solid #e5e7eb;padding-top:9px;gap:4px}
#access701gate.q75entry .a702footer button{display:flex;align-items:center;justify-content:center;gap:6px;border:0;background:transparent;color:#687080;min-height:40px;padding:6px 12px;font:inherit;font-size:13px}
#access701gate.q75entry .a702footer button svg{width:18px;height:18px}
@media(max-height:600px){#access701gate.q75entry .a702shell{justify-content:flex-start!important;gap:9px!important}#access701gate.q75entry .a702brand img{height:45px!important}#access701gate.q75entry .a702card{padding:15px}#access701gate.q75entry .q75slots span{height:40px}}
`;
document.head.append(q75style);
const q92style=document.createElement('style');q92style.id='q92-entry-layout';
q92style.textContent=String.raw`
#access701gate.q75entry{padding:max(12px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left))}
#access701gate.q75entry .a702shell{width:100%;max-width:390px;min-height:calc(100dvh - 24px);gap:10px!important}
#access701gate.q75entry .a702brand{padding:0}
#access701gate.q75entry .a702brand img{height:54px!important;width:128px!important;margin:0 auto 2px}
#access701gate.q75entry .a702brand h1{font-size:23px;line-height:1.3}
#access701gate.q75entry .a702brand p{margin:2px 0 0}
#access701gate.q75entry .a702card{border-radius:22px;padding:16px;min-width:0}
#access701gate.q92return .a702card>h2{display:none}
#access701gate.q92return .a702intro{text-align:center;margin:0;font-size:14px;color:#4d5561;font-weight:600}
#access701gate.q92return .a702form{gap:8px!important}
#access701gate.q92return .q75slots{gap:6px}
#access701gate.q92return .q75slots span{height:44px;border-radius:10px}
#access701gate.q92return .q75pinwrap{margin-top:0}
#access701gate.q92return .a703loginrow{gap:4px}
#access701gate.q92return #access701controls button.primary{min-height:46px;margin:0;border-radius:12px;background:#ad005e;border-color:#ad005e}
#access701gate.q92return #access701controls .a703finger,#access701gate.q92return #access701controls .a702forgot{justify-content:center;min-height:38px;color:#a91d63;border:none;padding:4px}
#access701gate.q92return #access701controls .a702forgot{font-size:13px}
#access701gate.q92return #access701controls{gap:8px}
#access701gate.q92return [data-q89-users]{margin:0;gap:12px}
#access701gate .q92-account{margin:0;min-width:0;border:0;background:#f4f5f9;box-shadow:none;border-radius:14px;padding:0}
#access701gate .q92-account summary{display:flex;align-items:center;gap:10px;list-style:none;padding:12px;min-height:62px;cursor:pointer;text-align:start}
#access701gate .q92-account summary::-webkit-details-marker{display:none}
#access701gate .q92-account summary::after{content:'⌄';margin-inline-start:auto;font:19px Arial;color:#647083;flex:none}
#access701gate .q92-account[open] summary::after{content:'⌃'}
#access701gate .q92-account .q92-label{display:grid;gap:3px;min-width:0;flex:1}
#access701gate .q92-account .q92-label b{font-size:15px;overflow-wrap:anywhere;color:#242a36}
#access701gate .q92-account .q92-label small{font-size:12px;color:#687080;overflow-wrap:anywhere}
#access701gate .q92-account .a702avatar{border-radius:50%;width:38px;height:38px}
#access701gate .q92-account .q92-list{padding:0 9px 9px;display:grid;gap:4px;max-height:190px;overflow:auto}
#access701gate .q92-account:not([open]) .q92-list{display:none}
#access701gate .q92-account .q92-list button{margin:0!important;border:1px solid #e3e4e8;background:white;color:#242a36;min-height:40px;font-size:13px;white-space:normal}
#access701gate .q92-account .q92-list button:disabled{background:#f8edf4;color:#85194e}
#access701gate.q92return [data-q89-add]{background:transparent;border:0;border-top:1px solid #e5e7eb;border-radius:0;padding:12px 0 2px;min-height:42px!important;margin:0!important;color:#242a36;font-weight:700}
#access701gate.q75entry .a702footer{border-top:0;padding:0;margin:0;gap:2px}
#access701gate.q75entry .q92-footerlinks{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;width:100%}
#access701gate.q75entry .q92-footerlinks button{min-height:36px;padding:4px 7px;font-size:12px}
#access701gate.q75entry .a702footer>span{font-size:12px;font-weight:700}
@media(max-height:620px){#access701gate.q75entry .a702shell{justify-content:flex-start!important;gap:8px!important}#access701gate.q75entry .a702brand img{height:40px!important}#access701gate.q75entry .a702brand h1{font-size:19px}#access701gate.q75entry .a702card{padding:12px}#access701gate.q92return [data-q89-users]{gap:8px}#access701gate.q92return .q75slots span{height:39px}}
@media(max-width:330px){#access701gate.q75entry .a702card{padding:12px}#access701gate.q92return .q75slots{gap:4px}}
`;
document.head.append(q92style);
function q92wireAutoPin(form){
 const input=form.querySelector('input[name=pin]');if(!input||form.querySelector('input[name=repeat]')||form.dataset.q92auto)return;
 form.dataset.q92auto='1';let timer=0;
 const cancel=()=>{clearTimeout(timer);timer=0};
 form.addEventListener('submit',cancel,true);
 form.addEventListener('reset',cancel);
 input.addEventListener('input',()=>{
  cancel();const pin=access701normalizePin(input.value);
  if(!/^\d{6}$/.test(pin)||access701state()!=='pin'||access701busy)return;
  const id=access705entry?.id,uid=access701cache.bound;
  timer=setTimeout(()=>{
   if(!form.isConnected||document.hidden||access701busy||access701state()!=='pin'||access705entry?.id!==id||access701cache.bound!==uid||access701normalizePin(input.value)!==pin)return;
   const submit=form.querySelector('button[type=submit]');if(submit&&!submit.disabled)form.requestSubmit(submit);
  },650)
 })
}

function q75decoratePin(input){
 if(input.closest('.q75pinwrap'))return;
 const label=input.closest('label');if(!label)return;
 label.classList.add('a702field');
 let wrap=input.parentElement;
 if(!wrap.classList.contains('a702wrap')){wrap=document.createElement('span');label.append(wrap);wrap.append(input)}
 wrap.classList.add('q75pinwrap');
 for(const eye of wrap.querySelectorAll('.a702eye'))eye.remove();
 const slots=document.createElement('span');slots.className='q75slots';slots.setAttribute('aria-hidden','true');
 for(let i=0;i<6;i++)slots.append(document.createElement('span'));
 wrap.prepend(slots);input.type='password';input.placeholder='';input.autocomplete='off';input.inputMode='numeric';input.setAttribute('enterkeyhint','go');
 const paint=()=>{const n=Math.min(6,access701normalizePin(input.value).length);Array.from(slots.children).forEach((s,i)=>{s.textContent=i<n?'•':'';s.dataset.filled=i<n?'1':'0';s.dataset.current=i===Math.min(n,5)?'1':'0'})};
 input.addEventListener('input',paint);input.addEventListener('change',paint);input.addEventListener('focus',paint);input.form?.addEventListener('reset',()=>queueMicrotask(paint));paint();
}
const q75previousScreen=access701screen;
access701screen=function(force=false){
 const result=q75previousScreen(force),gate=document.getElementById('access701gate');
 if(!gate||gate.hidden)return result;
 // Remove credits from all entry surfaces, including old unclaimed/enrollment stages.
 for(const footer of gate.querySelectorAll('.a702footer'))if(footer.textContent.includes('إعداد وبرمجة'))footer.replaceChildren(document.createTextNode('آمالنا V'+SUPPORT659.version));
 const normal=['pin','pin-wait','setup'].includes(gate.dataset.ui)||(gate.dataset.ui==='pin-first'&&!pin65stageOpen);
 gate.classList.toggle('q75entry',normal);gate.classList.toggle('q92return',['pin','pin-wait'].includes(gate.dataset.ui));
 if(!normal||gate.dataset.q75done==='busy')return result;
 const form=gate.querySelector('#access701controls form');if(!form)return result;
 for(const input of form.querySelectorAll('input[name=pin],input[name=repeat]'))q75decoratePin(input);
 const brand=gate.querySelector('.a702brand');
 if(brand){const h=brand.querySelector('h1');if(h)h.textContent='آمالنا';let sub=brand.querySelector('p');if(!sub){sub=document.createElement('p');brand.append(sub)}sub.textContent='المنصة المؤسسية'}
 const setup=!!form.querySelector('input[name=repeat]'),intro=gate.querySelector('.a702intro');
 if(gate.dataset.ui==='pin'){q92wireAutoPin(form)}
 if(['pin','pin-wait'].includes(gate.dataset.ui)){const p=form.querySelector('input[name=pin]');if(p){p.setAttribute('aria-label','رمز الدخول');for(const n of [...p.closest('label').childNodes])if(n.nodeType===3)n.remove()}const forgot=form.querySelector('.a702forgot');if(forgot)form.append(forgot)}
 if(intro)intro.textContent=setup?'اختر رمزًا من ستة أرقام وأكده.':'أدخل رمز الدخول';
 const bio=form.querySelector('.a703finger');
 if(bio&&!bio.querySelector('.q75biolabel')){const label=document.createElement('span');label.className='q75biolabel';label.textContent='الدخول بالبصمة';bio.append(label)}
 const submit=form.querySelector('[type=submit]');if(submit)submit.textContent=setup?'حفظ ودخول':'دخول';
 // Account administration lives in Settings. Recovery states retain their existing controls.
 for(const picker of gate.querySelectorAll('#access701controls .access707picker'))picker.remove();
 let footer=gate.querySelector('.a702footer');
 if(!footer){footer=document.createElement('div');footer.className='a702footer';gate.querySelector('.a702shell')?.append(footer)}
 if(!footer.querySelector('#q75update')){
  footer.replaceChildren();
  const update=document.createElement('button');update.id='q75update';update.type='button';update.innerHTML=access702icon('refresh')+'التحديثات';update.onclick=()=>access701handle(access702update);
  const links=document.createElement('div');links.className='q92-footerlinks';
  const support=document.createElement('button');support.id='q92support';support.type='button';support.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14v-3a9 9 0 0 1 18 0v3M3 13h3v6H3zM18 13h3v6h-3zM21 19c0 2-2 3-6 3"/></svg>الدعم الفني';support.onclick=()=>s659open('wa','طلب دعم فني — آمالنا V'+SUPPORT659.version);
  links.append(support,update);footer.append(links);
  const version=document.createElement('span');version.textContent='V'+SUPPORT659.version;footer.append(version);
  // The legacy PIN-first form contains its own update button; avoid duplicates.
  for(const b of gate.querySelectorAll('#access701controls > button'))if(b.textContent.trim()==='التحقق من التحديثات')b.remove();
 }
 return result;
};

/* V6.5.89 candidate: shared-device entry; existing workspaces remain isolated.
 * An account label is only a selector, never a credential or permission grant. */
function q89entries(){try{return access705dir?.read()?.entries||[]}catch(e){return []}}
function q89shared(){return q89entries().filter(e=>e.kind!=='unclaimed').length>1}
const q89oldBioAvailable=access701bioAvailable;
access701bioAvailable=function(){return !q89shared()&&q89oldBioAvailable()};
const q89oldBioLogin=access701bioLogin;
access701bioLogin=async function(){if(q89shared())throw Error('الجهاز مشترك؛ أدخل الرمز الخاص بحسابك.');return q89oldBioLogin()};
const q89oldAutoBio=access703autoBio;
access703autoBio=function(){if(!q89shared())return q89oldAutoBio()};
async function q89addUser(){
 if(!access705dir||!access705entry||access705fault||access705switching||!navigator.onLine)throw Error('يلزم الاتصال بالإنترنت وإكمال التحقق أولًا.');
 if(access701busy||hub668busy||session694busy||cloud663busy||backup675busy||parcel672busy||cloud673busy||document.querySelector('#dlg')?.open)throw Error('أنهِ العملية المفتوحة قبل تبديل الحساب.');
 if(access705entry.kind==='enrollment'){access701screen(true);return}
 const pending=q89entries().find(e=>e.kind==='enrollment');
 if(pending){await access705switch(pending.id);return}
 if(!confirm('إضافة حساب موظف على هذا الجهاز؟ تبقى بيانات الحساب الحالي محفوظة. اختر رمزًا خاصًا بالحساب الآخر، ثم تحقق من بريده المعتمد.'))return;
 const e=access705dir.add('enrollment');
 // Use the same device-bound storage mechanism as the established PIN-first flow,
 // but NEVER copy the previous user's PIN hash, grant, or database.
 if(window.AmalonaWeb)localStorage.setItem('amalona.fresh.entry6565.device.'+e.id,'1');
 await access705switch(e.id)
}
/* Device-only display metadata: never changes identity, grants or PIN validation. */
const q92profileKey='amalona.fresh.quick-account-profile.v1';
const q92hiddenKey='amalona.fresh.quick-account-hidden.v1';
function q92readObject(key){try{const v=JSON.parse(localStorage.getItem(key)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return {}}}
function q92profile(e){
 const p=q92readObject(q92profileKey)[e.id];
 return p&&p.uid===e.uid?{name:typeof p.name==='string'?p.name.slice(0,120):'',role:typeof p.role==='string'?p.role.slice(0,80):''}:{name:'',role:''}
}
const q92previousRecord=access701record;
access701record=function(uid,member,owner=false){
 const result=q92previousRecord(uid,member,owner),e=access705entry,g=access701cache.grant;
 if(e?.kind==='institutional'&&e.uid===uid&&g?.uid===uid&&access701cache.bound===uid&&access701fresh&&g.mode==='active'&&cloud663user?.uid===uid){
  try{
   const profiles=q92readObject(q92profileKey),old=q92profile(e);
   profiles[e.id]={uid,name:String(member?.name||cloud663user?.displayName||old.name||'').trim().slice(0,120),role:String(owner?'مدير المؤسسة':mem665roles[g.role]||'').slice(0,80)};
   localStorage.setItem(q92profileKey,JSON.stringify(profiles))
  }catch{}
 }
 return result
};
function q92hidden(){const v=q92readObject(q92hiddenKey);return new Set(q89entries().filter(e=>v[e.id]===true).map(e=>e.id))}
function q92setHidden(id,hidden){
 if(!['active','staff-active'].includes(access701state())||access705switching||id===access705entry?.id||!q89entries().some(e=>e.id===id))throw Error('افتح حسابك واختر حسابًا آخر لإدارة القائمة.');
 if(hidden&&!confirm('إزالة الحساب من قائمة الدخول السريع؟ تبقى عضويته وبياناته المحلية محفوظة، ويمكن استعادته من إعدادات الحسابات.'))return;
 const v=q92readObject(q92hiddenKey);if(hidden)v[id]=true;else delete v[id];
 localStorage.setItem(q92hiddenKey,JSON.stringify(v));
 const host=document.getElementById('access707settings');host?.querySelector('[data-q89-users]')?.remove();q89mount(host)
}
function q89accountLabel(e){
 const p=q92profile(e);return p.name||e.email||(e.kind==='local'?'حساب محلي':e.kind==='enrollment'?'حساب بانتظار الربط':e.label)
}
function q89mount(host){
 if(!host||!access705entry||!access705dir||access705switching||host.querySelector('[data-q89-users]'))return;
 const gate=host.closest('#access701gate'),compact=!!gate&&['pin','pin-wait'].includes(gate.dataset.ui),settings=!gate;
 const block=document.createElement('section');block.dataset.q89Users='1';block.style.cssText='display:grid;gap:8px;width:100%;margin-top:8px;min-width:0';
 const details=document.createElement('details');details.className='q92-account';
 const summary=document.createElement('summary'),avatar=document.createElement('span'),label=document.createElement('span'),name=document.createElement('b'),role=document.createElement('small');
 avatar.className='a702avatar';avatar.innerHTML=access702icon('user');label.className='q92-label';name.textContent=q89accountLabel(access705entry);
 const p=q92profile(access705entry),g=access701cache.grant;
 const validRole=access705local()?'حساب محلي':g?.uid===access705entry.uid?(g.role==='owner'?'مدير المؤسسة':mem665roles[g.role]||p.role):p.role;
 role.textContent=validRole?'الحساب الحالي • '+validRole:'الحساب الحالي';label.append(name,role);summary.append(avatar,label);summary.setAttribute('aria-label','الحساب الحالي — تبديل المستخدم');details.append(summary);
 const list=document.createElement('div');list.className='q92-list';details.append(list);
 const button=(parent,label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='width:100%;min-height:42px;overflow-wrap:anywhere';b.onclick=()=>access701handle(fn);parent.append(b);return b};
 const hidden=q92hidden();
 for(const entry of q89entries().filter(e=>(e.kind!=='unclaimed'||e.id===access705entry.id)&&(!hidden.has(e.id)||e.id===access705entry.id))){
  const p=q92profile(entry),desc=[q89accountLabel(entry),p.role,entry.email&&entry.email!==q89accountLabel(entry)?entry.email:''].filter(Boolean).join(' • ');
  const b=button(list,(entry.id===access705entry.id?'✓ ':'')+desc,()=>access705switch(entry.id));b.disabled=entry.id===access705entry.id;b.dataset.q89Workspace=entry.id
 }
 block.append(details);
 if(compact){
  const intro=host.querySelector('.a702intro'),status=host.querySelector('#access703status'),message=host.querySelector('#access701message'),controls=host.querySelector('#access701controls');
  for(const el of [intro,status,message,controls])if(el)block.append(el)
 }
 if(!settings&&access705entry.kind!=='enrollment')button(block,'إضافة حساب آخر',q89addUser).dataset.q89Add='1';
 if(q89shared()&&!compact){const note=document.createElement('p');note.className='sub';note.textContent='جهاز مشترك: يلزم الرمز الخاص بكل مستخدم.';block.append(note)}
 if(settings){
  const manage=document.createElement('details');manage.className='panel';const heading=document.createElement('summary');heading.textContent='إدارة الحسابات المحفوظة على الجهاز';manage.append(heading);
  for(const e of q89entries().filter(e=>e.id!==access705entry.id&&e.kind!=='unclaimed'))button(manage,(hidden.has(e.id)?'استعادة في قائمة الدخول: ':'إزالة من قائمة الدخول: ')+q89accountLabel(e),()=>q92setHidden(e.id,!hidden.has(e.id))).dataset.q92Manage=e.id;
  const note=document.createElement('p');note.className='sub';note.textContent='إزالة الحساب من القائمة لا تحذف بياناته أو عضويته. استعده من هنا متى أردت.';manage.append(note);block.append(manage)
 }
 host.append(block)
}
const q89oldScreen=access701screen;
access701screen=function(force=false){
 const result=q89oldScreen(force),gate=document.getElementById('access701gate');
 if(!gate||gate.hidden||!access701ready||access705fault||access705switching||q72fault)return result;
 const host=gate.querySelector('.a702card')||gate.querySelector('#access701controls');
 if(q89shared())for(const b of gate.querySelectorAll('.a703finger'))b.remove();
 q89mount(host);
 return result
};
const q89oldMount=access707mount;
access707mount=function(){
 q89oldMount();
 const host=document.getElementById('access707settings');
 if(!host||!['active','staff-active'].includes(access701state()))return;
 // Do not inherit the unlocked account's PIN when adding another person.
 const old=host.querySelector('#pin65account');if(old){old.textContent='إضافة حساب آخر';old.onclick=()=>access701handle(q89addUser)}
 for(const picker of host.querySelectorAll('.access707picker'))picker.remove();
 q89mount(host)
};
