/* Insert only into the explicit V7 candidate build, never the V6 release. */
let v7WelcomeSelection='';
function v7FirstWelcome(){
 if(!access701ready||access705fault||access705switching||q72fault||!access705local()||access701state()!=='setup'||access701cache.pin||cloud663user||!access701empty(db)||db.requests.length||db.seq!==1000)return false;
 const entries=q89entries();return entries.length===2&&entries.some(e=>e.id==='legacy'&&e.kind==='unclaimed')&&entries.some(e=>e.id===access705entry.id&&e.kind==='local');
}
const v7OldScreen=access701screen;
access701screen=function(force=false){
 const result=v7OldScreen(force);
 if(access701ready&&!(['active','staff-active'].includes(access701state())))document.querySelector('[data-v7-institutions]')?.v7CloseWorkspace?.();
 if(v7WelcomeSelection||!v7FirstWelcome())return result;
 const gate=document.querySelector('#access701gate'),card=gate?.querySelector('.a702card');if(!card||gate.hidden||card.querySelector('[data-v7-welcome]'))return result;
 const panel=document.createElement('div');panel.dataset.v7Welcome='1';panel.style.cssText='display:grid;gap:12px';
 const title=document.createElement('h2');title.textContent='مرحبًا بك في آمالنا';panel.append(title);
 function add(label,action,primary=false){const b=document.createElement('button');b.type='button';b.textContent=label;if(primary)b.className='primary';b.onclick=action;panel.append(b)}
 add('ابدأ الاستخدام',()=>{v7WelcomeSelection='local';access701screen(true)},true);
 // Existing accounts use the protected V6 enrollment/recovery path in this candidate.
 // V7 restoration is deliberately not enabled until tenant-scoped workspaces are ready.
 add('لدي حساب سابق',()=>access701handle(q89addUser));
 // Keep the normal status node so failed recovery is visible rather than lost.
 const status=card.querySelector('#access701message');if(status)panel.append(status);
 card.replaceChildren(panel);return result;
};
const v7OldMount=access707mount;
access707mount=function(){
 v7OldMount();const host=document.querySelector('#access707settings');
 if(!host||!['active','staff-active'].includes(access701state()))return;
 // Test adapter must be provisioned explicitly and against an isolated project.
 globalThis.AmalonaV7InstitutionSettings.mount(host,globalThis.AmalonaV7TestCloud||null);
};
