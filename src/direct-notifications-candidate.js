/* Durable, account-scoped in-app notices for direct exchange. No push delivery
 * or new cloud writes are implied; use existing verified reads and receipts. */
const n67limit=300;
let n67busy=false,n67last=0,n67cursor=0,n67who='',n67partial=false,n67error=false;
function n67identity(){return access701ready&&!access705switching&&access701state()==='active'?(access705local()?access705entry.id:cloud663user?.uid===access701cache.bound?access701cache.bound:''):''}
function n67key(who){return access705storageKey('amalona.fresh.notifications.v1.'+encodeURIComponent(who))}
function n67read(who=n67identity()){
 if(!who||who!==n67identity())return [];
 try{const rows=JSON.parse(localStorage.getItem(n67key(who))||'[]');return Array.isArray(rows)?rows.filter(r=>r&&typeof r.id==='string'&&typeof r.title==='string'&&typeof r.date==='string'&&typeof r.read==='boolean').slice(0,n67limit):[]}catch(e){return []}
}
function n67write(who,rows){if(!who||who!==n67identity())return false;try{localStorage.setItem(n67key(who),JSON.stringify(rows.slice(0,n67limit)));return true}catch(e){return false}}
function n67bell(){
 const b=document.querySelector('header [data-id="notifications"]');if(!b)return;
 const n=n67read().filter(x=>!x.read).length;
 let badge=b.querySelector('.n67count');if(!badge){badge=document.createElement('span');badge.className='n67count';badge.style.cssText='position:absolute;top:-3px;right:-4px;min-width:18px;border-radius:20px;background:#a91d63;color:white;font-size:11px;padding:2px 4px;line-height:1.1';b.style.position='relative';b.append(badge)}
 badge.hidden=!n;badge.textContent=n>99?'99+':String(n);b.setAttribute('aria-label','الإشعارات — '+n+' غير مقروء')
}
let n67audio=null;
function n67soundKey(who){return n67key(who)+'.sound'}
function n67soundEnabled(){const who=n67identity();try{return !!who&&localStorage.getItem(n67soundKey(who))==='1'}catch(e){return false}}
function n67audioPrepare(){
 if(!n67soundEnabled())return;
 try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;n67audio??=new AC();if(n67audio.state==='suspended')void n67audio.resume().catch(()=>{})}catch(e){}
}
function n67chime(){
 if(!n67soundEnabled()||!n67audio||n67audio.state!=='running'||document.hidden)return;
 try{const t=n67audio.currentTime,o=n67audio.createOscillator(),g=n67audio.createGain();o.type='sine';o.frequency.setValueAtTime(660,t);o.frequency.setValueAtTime(880,t+.10);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.08,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+.24);o.connect(g);g.connect(n67audio.destination);o.start(t);o.stop(t+.25)}catch(e){}
}
function n67soundToggle(){
 const who=n67identity();if(!who)return;
 localStorage.setItem(n67soundKey(who),n67soundEnabled()?'0':'1');
 if(n67soundEnabled()){n67audioPrepare();if(n67audio?.state==='running')n67chime()}
}
document.addEventListener('pointerdown',n67audioPrepare,{passive:true,capture:true});
function n67add(id,title,action='',priority='normal'){
 const who=n67identity();if(!who||typeof id!=='string'||!id||id.length>500)return false;
 const rows=n67read(who);if(rows.some(r=>r.id===id))return false;
 const row={id,title:String(title).slice(0,220),action,priority,date:new Date().toISOString(),read:false};
 if(!n67write(who,[row,...rows]))return false;
 n67bell();return true
}
function n67mark(id=''){
 const who=n67identity();if(!who)return;
 n67write(who,n67read(who).map(r=>!id||r.id===id?{...r,read:true}:r));n67bell()
}
function n67open(action){
 if(!n67identity())return;
 if(action==='work'){view='work';filters={};render()}
 else if(action==='inbox'||action==='receive')void field689inbox();
 else if(action==='outbox')void simple686transfer('outbox');
 else if(action==='account'){view='settings';filters={};render()}else if(action==='dashboard'){view='dashboard';filters={};render()}
}
const n67oldScopes=notice695scopes;
notice695scopes=function(){const who=n67identity();return [...n67oldScopes(),...(who?['n67:'+who]:[])]};
notice695add=function(scope,ids,title,action=''){
 const who=n67identity();
 if(!who||!notice695scopes().includes(scope))return;
 const fresh=[];
 for(const id of new Set(ids)){if(n67add(scope+':'+id,typeof title==='function'?title(1):title,action))fresh.push(id)}
 if(fresh.length){notice695queue.push({scope:'n67:'+who,keys:fresh.map(id=>scope+':'+id),title:typeof title==='function'?title(fresh.length):title,action});notice695paint();n67chime()}
 if(fresh.length&&view==='notifications'&&!$('#dlg').open)render()
};
const n67oldPaint=notice695paint;
notice695paint=function(){
 const who=n67identity();
 notice695queue=notice695queue.filter(n=>who&&n.scope==='n67:'+who);
 n67oldPaint();const bar=$('#notice695bar');if(!bar)return;if(!who){bar.style.display='none';n67bell();return}
 const n=notice695queue.find(x=>x.scope==='n67:'+who);
 if(n&&n.action){
  const b=bar.querySelector('button.primary');
  if(b){b.textContent='عرض التفاصيل';b.onclick=()=>{
   if(n67identity()!==who)return;
   for(const id of n.keys)n67mark(id);
   bar.querySelector('button:not(.primary)')?.click();n67open(n.action)
  }}
 }
 n67bell()
};
const n67oldStart=notice695start;
notice695start=function(){/* No repeated welcome or installation banner. */notice695tasks();notice695paint()};
const n67oldAlerts=a36alerts;
a36alerts=function(){return n67oldAlerts().filter(r=>!direct64enabled()||r.k!=='exchange')};
const n67oldCenter=a36notifications;
a36notifications=function(){
 const rows=n67read(),unread=rows.filter(r=>!r.read).length;
 return heading('الإشعارات','الواردة والمقروءة — '+unread+' غير مقروء')+
 panel('<div class="tools"><button type="button" data-n67="refresh">تحديث الإشعارات</button><button type="button" data-n67="all">تحديد الكل كمقروء</button><button type="button" data-n67="sound">الصوت: '+(n67soundEnabled()?'مفعّل':'متوقف')+'</button></div><p class="sub">'+esc(n67error?'تعذر التحقق من بعض الإشعارات. أعد التحديث.':n67partial?'بعض قوائم الوارد كبيرة؛ افتح الوارد لرؤية المزيد.':'الإشعارات تتجدد أثناء فتح التطبيق واتصاله.')+'</p>')+
 (rows.length?rows.map((r,i)=>panel('<div class="row"><b>'+esc(r.title)+'</b>'+tag(r.read?'مقروء':'جديد',r.read?'':'wait')+'</div><p class="sub">'+esc(new Date(r.date).toLocaleString('ar'))+'</p><div class="tools"><button type="button" data-n67="read" data-n67id="'+esc(r.id)+'">تحديد كمقروء</button>'+(r.action?'<button type="button" class="primary" data-n67="open" data-n67id="'+esc(r.id)+'">عرض التفاصيل</button>':'')+'</div>')).join(''):panel('<p>لا توجد إشعارات محفوظة.</p>'))+
 '<h2>تنبيهات المتابعة المحلية</h2>'+n67oldCenter()
};
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-n67]');if(!b||!n67identity())return;
 const act=b.dataset.n67,row=n67read().find(r=>r.id===b.dataset.n67id);
 if(act==='all'){n67mark();render()}
 else if(act==='sound'){n67soundToggle();render()}
 else if(act==='read'&&row){n67mark(row.id);render()}
 else if(act==='open'&&row){n67mark(row.id);n67open(row.action)}
 else if(act==='refresh')access701handle(async()=>{await n67poll(true);if(view==='notifications')render()})
});
function n67guard(who){if(!who||n67identity()!==who||!navigator.onLine)throw Error('تغير الحساب أو الاتصال')}
function n67pending(all,state,owner,target,who){
 return all.filter(x=>x&&x.protocol===4&&x.member===target.uid&&x.area===target.areaId&&x.direction===(owner?'toAdmin':'toMember')&&typeof x.digest==='string'&&typeof x.id==='string'&&(owner?x.sender===target.uid:x.sender!==who)&&
 (owner?state.receipts?.[x.sender+':'+x.id]?.digest!==x.digest:state.received?.[x.id]!==x.digest))
}
function n67memberStatus(who,member){
 if(!member||member.uid!==who||mem665state(member)!=='نشط')return;
 const expiry=member.endsAt?.toMillis?.()||0,starts=member.startsAt?.toMillis?.()||0;
 const signature=JSON.stringify([member.role,member.areaId,starts,expiry,member.operationMode||'active',...['exchange','progress','probe'].map(k=>perm676has(member,k))]);
 const key=n67key(who)+'.permission';let old=null;try{old=JSON.parse(localStorage.getItem(key)||'null')}catch(e){}
 if(!old)notice695add('acct:'+who,['approved:'+starts],'حسابك المؤسسي معتمد وصلاحياتك مفعلة','account');
 else if(old.signature!==signature){
  const seq=(Number.isSafeInteger(old.seq)?old.seq:0)+1;
  notice695add('acct:'+who,['permission:'+seq],expiry>old.expiry?'تم تمديد مدة العمل أو تحديث الصلاحيات':'تم تحديث صلاحيات العمل المؤسسي','account');
  old={...old,seq}
 }
 localStorage.setItem(key,JSON.stringify({signature,expiry,seq:old?.seq||0}))
}
function n67taskStatus(who,owner,rows){
 for(const t of rows){
  if(!t||!t.id||!t.member||(!owner&&t.member!==who))continue;
  const state=t.state,task=t.member+':'+t.id;
  if(owner&&['received','working','done'].includes(state)){
   const label={received:'أكد المندوب استلام التكليف',working:'بدأ المندوب تنفيذ التكليف',done:'تم إنجاز التكليف'}[state];
   // The existing completion notification has its own durable key.
   if(state!=='done')notice695add('acct:'+who,['task-progress:'+task+':'+state],label,'work')
  }
  if(state!=='done'&&t.due&&t.due<=today())notice695add('acct:'+who,['task-due:'+task+':'+t.due+':'+(t.due<today()?'late':'today')],t.due<today()?'يوجد تكليف تجاوز موعد التسليم':'يوجد تكليف يستحق اليوم','work')
 }
}
async function n67poll(manual=false){
 const who=n67identity();if(!who||access705local()||!navigator.onLine||document.hidden||direct64busy||n67busy||hub668busy)return;
 if(n67who!==who){n67who=who;n67last=0;n67cursor=0}
 if(!manual&&Date.now()-n67last<90000)return;
 n67busy=true;n67last=Date.now();n67error=false;n67partial=false;
 try{
  await hub668refresh(!manual);n67guard(who);
  const owner=mem665owner(),member=parcel672member(),targets=owner?parcel672targets():member?[member]:[];
  if(owner&&mem666loaded)notice695add('acct:'+who,req667rows.filter(r=>r.uid!==who&&!mem665rows.some(m=>m.uid===r.uid)).map(r=>'join:'+r.uid),'طلب انضمام جديد للمؤسسة','account');
  if(!owner&&mem665self)n67memberStatus(who,mem665self);
  if(member){const expiry=member.endsAt?.toMillis?.();if(Number.isFinite(expiry)&&expiry>Date.now()&&expiry-Date.now()<=3*86400000)notice695add('acct:'+who,['expiry:'+expiry],'اقترب انتهاء مدة العمل المعتمدة','account')}
  const root=await gov664connect(),sdk=gov664sdk;n67guard(who);
  // Bound automatic reads; manual refresh checks more targets. Existing inbox
  // remains authoritative, including when a list exceeds the query limit.
  const cap=!manual&&typeof m69healthy==='function'&&m69healthy('in')?0:manual?Math.min(targets.length,20):Math.min(targets.length,2);
  for(let i=0;i<cap;i++){
   const t=targets[(n67cursor+i)%targets.length];
   try{
    const snap=await sdk.getDocsFromServer(sdk.query(sdk.collection(root,'directExchange',t.uid,'areas',t.areaId,'operations'),sdk.where('direction','==',owner?'toAdmin':'toMember'),sdk.limit(100)));
    n67guard(who);if(snap.docs.length===100)n67partial=true;
    const rows=n67pending(snap.docs.map(d=>({...d.data(),id:d.id})),db.directExchange64||{},owner,t,who);
    notice695add('acct:'+who,rows.map(x=>'direct-in:'+t.uid+':'+t.areaId+':'+x.id),owner?'وصلت تحديثات جديدة من المندوب':'وصلت بيانات جديدة من الإدارة',owner?'inbox':'receive')
   }catch(e){n67error=true;n67guard(who)}
  }
  if(targets.length)n67cursor=(n67cursor+cap)%targets.length;
  if(cap>0&&targets.length>cap)n67partial=true;
  // Confirmation is emitted only after the existing validated receipt routine
  // finishes and persists its result; never infer successful delivery.
  if(!direct64busy&&(db.directExchange64?.history||[]).some(r=>r.sender===who&&r.status!=='confirmed')){
   direct64busy=true;
   try{const check=await direct64status();if(check.errors)n67error=true}catch(e){n67error=true}finally{direct64busy=false}
   n67guard(who)
  }
  for(const r of (db.directExchange64?.history||[]).filter(r=>r.sender===who&&r.status==='confirmed').slice(0,50)){
   notice695add('acct:'+who,['direct-confirm:'+r.id],r.direction==='toAdmin'?'تم تأكيد دمج تحديثاتك لدى الإدارة':'تم تأكيد استلام البيانات لدى المندوب','outbox')
  }
  if(!(typeof m69healthy==='function'&&m69healthy('task'))&&!task696busy&&Date.now()-task696last>=60000)await task696refresh(false,true);
  n67guard(who);n67taskStatus(who,owner,task696rows);
 }catch(e){n67error=true}
 finally{n67busy=false;if(n67identity()===who){n67bell();if(view==='notifications'&&!$('#dlg').open)render()}}
}
const n67oldForeground=final692foreground;
final692foreground=async function(...args){await n67oldForeground(...args);if(direct64enabled())void n67poll()};
const n67oldRender=render;
render=function(){n67oldRender();n67bell()};
