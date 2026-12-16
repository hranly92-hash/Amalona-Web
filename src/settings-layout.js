/* V6.5.83 — reorganize the existing settings without replacing action handlers. */
compact687main.add('transfer');compact687main.add('audit');
const q83labels={
 account:['الحساب والصلاحيات','الحساب، البريد، الرمز، البصمة ومدة الجلسة','01'],
 transfer:['تبادل البيانات','إرسال واستقبال، الصادر والملفات','02'],
 backup:['الأمان والنسخ الاحتياطي','التشفير، الحفظ والاستعادة','03'],
 audit:['الرقابة والإشعارات','سجل العمليات والإعلانات','04'],
 general:['الإعدادات العامة','الهوية والقوائم والتوقيعات','05'],
 technical:['التحديثات والدعم','فحص الجهاز والتحديث والدعم الفني','06']
};
const q83oldSettings=settings;
function q83settingsLayout(html){
 const t=document.createElement('template');t.innerHTML=html;
 const home=t.content.querySelector('.simple686home'),menu=home?.querySelector('.simple686links');if(!menu)return html;
 const menuPanel=menu.closest('.panel');menuPanel?.querySelector('h2')?.replaceChildren('أقسام الإعدادات');menu.classList.add('q83settingsMenu');
 const role=access701cache.grant?.role,field=!!db.exchange32?.field||['delegate','researcher'].includes(role);
 for(const b of menu.querySelectorAll('[data-simple686^="group:"]')){
  const k=b.dataset.simple686.slice(6),item=q83labels[k];if(!item)continue;
  b.querySelector('b')?.replaceChildren(k==='account'&&field?'حسابي والأمان':item[0]);b.querySelector('small')?.replaceChildren(k==='account'&&field?'البريد، الرمز، البصمة ومدة الجلسة':item[1]);b.dataset.q83section=k;
  const icon=document.createElement('span');icon.className='q83sectionIcon';icon.setAttribute('aria-hidden','true');icon.textContent=({'account':'◎','transfer':'⇄','backup':'◇','audit':'▤','general':'⚙','technical':'↻'})[k];b.prepend(icon);
  const arrow=document.createElement('span');arrow.className='q83arrow';arrow.setAttribute('aria-hidden','true');arrow.textContent='‹';b.append(arrow);
 }
 // Monitoring is an owner-only existing panel, moved from above the home into audit.
 const usage=t.content.querySelector('[data-q71="open"]')?.closest('.panel'),audit=t.content.querySelector('[data-simple686-group="audit"]');if(usage&&audit)audit.append(usage);
 // The same links are now on the home; remove only the duplicated navigation panel.
 const tech=t.content.querySelector('[data-simple686-group="technical"]');for(const p of Array.from(tech?.children||[])){if(p.classList.contains('panel')&&p.querySelector('[data-simple686="group:transfer"]')&&p.querySelector('[data-simple686="group:audit"]'))p.remove()}
 const style=document.createElement('style');style.textContent='.q83settingsMenu{display:grid!important;grid-template-columns:1fr!important;gap:7px}.q83settingsMenu .simple686tile{display:grid!important;grid-template-columns:42px minmax(0,1fr) 18px;grid-template-rows:auto auto;column-gap:10px;row-gap:3px;text-align:start;align-items:center;min-height:66px;padding:10px 12px;justify-content:stretch;border:1px solid var(--line,#e1e4ea)}.q83settingsMenu .q83sectionIcon{grid-column:1;grid-row:1 / 3;display:grid;place-items:center;width:40px;height:40px;border-radius:12px;background:#f9e8f0;color:#a91d63;font-size:22px}.q83settingsMenu b{grid-column:2;grid-row:1;font-size:.97rem}.q83settingsMenu small{grid-column:2;grid-row:2;opacity:.82;white-space:normal}.q83settingsMenu .q83arrow{grid-column:3;grid-row:1 / 3;font-size:23px;opacity:.65}.q83settingsMenu .simple686tile:focus-visible{outline:2px solid #a91d63;outline-offset:2px}.simple686group .simple686back{min-height:44px}.simple686group .compact687details summary{min-height:36px}.simple686group #access707settings button{min-height:44px}@media(min-width:900px){.q83settingsMenu{grid-template-columns:repeat(2,minmax(0,1fr))!important}}';t.content.prepend(style);
 return t.innerHTML;
}
settings=function(){return q83settingsLayout(q83oldSettings())};
