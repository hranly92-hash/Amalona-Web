/* Insert only into the explicit V7 candidate build, never the V6 release. */
let v7WelcomeSelection='',v7BoundWorkspace='',v7ClearingCloud=false;
const v7LegacyAddUser=q89addUser;
q89addUser=async function(){
 if(!globalThis.AmalonaV7StageMode&&(!globalThis.AmalonaV7Cloud||(globalThis.AmalonaV7Cloud.pilotMode||globalThis.AmalonaV7Cloud.freeMode))&&!globalThis.AmalonaV7TestCloud)return v7LegacyAddUser();
 if(!access705dir||!access705entry||access705fault||access705switching||access701busy||document.querySelector('#dlg')?.open)throw Error('أنهِ العملية المفتوحة قبل إضافة المستخدم.');
 if(!confirm('إضافة مستخدم مستقل على هذا الجهاز؟ تبقى بيانات الحساب الحالي محمية، ويختار المستخدم الجديد رمزًا خاصًا به ثم يربط بريده من الإعدادات.'))return;
 const entry=access705dir.add('local',{});
 if(window.AmalonaWeb)localStorage.setItem('amalona.fresh.entry6565.device.'+entry.id,'1');
 await access705switch(entry.id);
};
function v7FirstWelcome(){
 if(!access701ready||access705fault||access705switching||q72fault||!access705local()||access701state()!=='setup'||access701cache.pin||cloud663user||!access701empty(db)||db.requests.length||db.seq!==1000)return false;
 const entries=q89entries();return entries.length===2&&entries.some(e=>e.id==='legacy'&&e.kind==='unclaimed')&&entries.some(e=>e.id===access705entry.id&&e.kind==='local');
}
const v7OldScreen=access701screen;
access701screen=function(force=false){
 const result=v7OldScreen(force);
 if(access701ready&&!(['active','staff-active'].includes(access701state()))){const panel=document.querySelector('[data-v7-institutions]');panel?.v7CloseWorkspace?.();panel?.remove();}
 if(v7WelcomeSelection==='recover'&&access701ready&&access701state()==='active'){v7WelcomeSelection='recovered';queueMicrotask(()=>{if(access701state()==='active'){view='settings';simple686group='account';render();}});}

 if(v7WelcomeSelection||!v7FirstWelcome())return result;
 const gate=document.querySelector('#access701gate'),card=gate?.querySelector('.a702card');if(!card||gate.hidden||card.querySelector('[data-v7-welcome]'))return result;
 const panel=document.createElement('div');panel.dataset.v7Welcome='1';panel.style.cssText='display:grid;gap:12px';
 const title=document.createElement('h2');title.textContent='مرحبًا بك في آمالنا';panel.append(title);
 function add(label,action,primary=false){const b=document.createElement('button');b.type='button';b.textContent=label;if(primary)b.className='primary';b.onclick=action;panel.append(b)}
 add('ابدأ الاستخدام',()=>{v7WelcomeSelection='local';access701screen(true)},true);
 // Existing accounts use the protected V6 enrollment/recovery path in this candidate.
 // V7 restoration is deliberately not enabled until tenant-scoped workspaces are ready.
 add('لدي حساب سابق',()=>{if(globalThis.AmalonaV7StageMode||globalThis.AmalonaV7Cloud||globalThis.AmalonaV7TestCloud){v7WelcomeSelection='recover';access701screen(true)}else access701handle(q89addUser)});
 // Keep the normal status node so failed recovery is visible rather than lost.
 const status=card.querySelector('#access701message');if(status)panel.append(status);
 card.replaceChildren(panel);return result;
};
const v7OldMount=access707mount;
access707mount=function(){
 v7OldMount();const host=document.querySelector('#access707settings');
 if(!host||!['active','staff-active'].includes(access701state()))return;
 const cloud=(globalThis.AmalonaV7Cloud||globalThis.AmalonaV7TestCloud)||null,id=access705entry?.id||'';
 if(globalThis.AmalonaV7StageMode||(cloud&&!cloud.pilotMode&&!cloud.freeMode)){
  const legacy=host.querySelector('#access706create > button');if(legacy?.textContent==='العمل المؤسسي'){legacy.textContent='إضافة مستخدم مستقل';legacy.onclick=()=>access701handle(q89addUser);}
 }
 // Cloud authentication is never carried into another local device workspace.
 if(cloud&&!cloud.freeMode&&id&&v7BoundWorkspace&&id!==v7BoundWorkspace&&!v7ClearingCloud){v7ClearingCloud=true;const old=host.querySelector('[data-v7-institutions]');old?.v7CloseWorkspace?.();old?.remove();cloud.signOut().then(()=>{v7BoundWorkspace=id;v7ClearingCloud=false;access707mount()}).catch(()=>{v7ClearingCloud=false;globalThis.AmalonaV7InstitutionSettings.mount(host,null)});return}
 if(v7ClearingCloud)return;
 if(cloud&&id)v7BoundWorkspace=id;
 globalThis.AmalonaV7InstitutionSettings.mount(host,cloud);

};

window.addEventListener('amalona-v7-cloud-ready',()=>{if(access701ready&&['active','staff-active'].includes(access701state())&&view==='settings')access707mount()});
