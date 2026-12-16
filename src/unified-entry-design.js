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
 gate.classList.toggle('q75entry',normal);
 if(!normal||gate.dataset.q75done==='busy')return result;
 const form=gate.querySelector('#access701controls form');if(!form)return result;
 for(const input of form.querySelectorAll('input[name=pin],input[name=repeat]'))q75decoratePin(input);
 const brand=gate.querySelector('.a702brand');
 if(brand){const h=brand.querySelector('h1');if(h)h.textContent='آمالنا';let sub=brand.querySelector('p');if(!sub){sub=document.createElement('p');brand.append(sub)}sub.textContent='المنصة المؤسسية'}
 const setup=!!form.querySelector('input[name=repeat]'),intro=gate.querySelector('.a702intro');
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
  const update=document.createElement('button');update.id='q75update';update.type='button';update.innerHTML=access702icon('refresh')+'التحقق من التحديثات';update.onclick=()=>access701handle(access702update);footer.append(update);
  const version=document.createElement('span');version.textContent='V'+SUPPORT659.version;footer.append(version);
  // The legacy PIN-first form contains its own update button; avoid duplicates.
  for(const b of gate.querySelectorAll('#access701controls > button'))if(b.textContent.trim()==='التحقق من التحديثات')b.remove();
 }
 return result;
};
