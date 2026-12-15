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
 else if(action==='account'){view='settings';filters={};render()}
}
const n67oldAdd=notice695add;
notice695add=function(scope,ids,title,action=''){
 const who=n67identity();
 if(!who||!notice695scopes().includes(scope))return;
 const fresh=[];
 for(const id of new Set(ids)){if(n67add(scope+':'+id,typeof title==='function'?title(1):title,action))fresh.push(id)}
 if(fresh.length)n67oldAdd(scope,fresh,title,action);
 if(fresh.length&&view==='notifications'&&!$('#dlg').open)render()
};
const n67oldPaint=notice695paint;
notice695paint=function(){n67oldPaint();const bar=$('#notice695bar');if(bar&&!n67identity())bar.style.display='none';n67bell()};
const n67oldStart=notice695start;
notice695start=function(){/* No repeated welcome or installation banner. */notice695tasks();notice695paint()};
const n67oldAlerts=a36alerts;
a36alerts=function(){return n67oldAlerts().filter(r=>!direct64enabled()||r.k!=='exchange')};
const n67oldCenter=a36notifications;
a36notifications=function(){
 const rows=n67read(),unread=rows.filter(r=>!r.read).length;
 return heading('الإشعارات','الواردة والمقروءة — '+unread+' غير مقروء')+
 panel('<div class="tools"><button type="button" data-n67="refresh">تحديث الإشعارات</button><button type="button" data-n67="all">تحديد الكل كمقروء</button></div><p class="sub">'+esc(n67error?'تعذر التحقق من بعض الإشعارات. أعد التحديث.':n67partial?'بعض قوائم الوارد كبيرة؛ افتح الوارد لرؤية المزيد.':'الإشعارات تتجدد أثناء فتح التطبيق واتصاله.')+'</p>')+
 (rows.length?rows.map((r,i)=>panel('<div class="row"><b>'+esc(r.title)+'</b>'+tag(r.read?'مقروء':'جديد',r.read?'':'wait')+'</div><p class="sub">'+esc(new Date(r.date).toLocaleString('ar'))+'</p><div class="tools"><button type="button" data-n67="read" data-n67index="'+i+'">تحديد كمقروء</button>'+(r.action?'<button type="button" class="primary" data-n67="open" data-n67index="'+i+'">عرض التفاصيل</button>':'')+'</div>')).join(''):panel('<p>لا توجد إشعارات محفوظة.</p>'))+
 '<h2>تنبيهات المتابعة المحلية</h2>'+n67oldCenter()
};
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-n67]');if(!b||!n67identity())return;
 const act=b.dataset.n67,row=n67read()[Number(b.dataset.n67index)];
 if(act==='all'){n67mark();render()}
 else if(act==='read'&&row){n67mark(row.id);render()}
 else if(act==='open'&&row){n67mark(row.id);n67open(row.action)}
 else if(act==='refresh')access701handle(async()=>{await n67poll(true);if(view==='notifications')render()})
});
function n67guard(who){if(!who||n67identity()!==who||!navigator.onLine)throw Error('تغير الحساب أو الاتصال')}
function n67pending(all,state,owner,target,who){
 return all.filter(x=>x&&x.protocol===4&&x.member===target.uid&&x.area===target.areaId&&x.direction===(owner?'toAdmin':'toMember')&&typeof x.digest==='string'&&typeof x.id==='string'&&(owner?x.sender===target.uid:x.sender!==who)&&
 (owner?state.receipts?.[x.sender+':'+x.id]?.digest!==x.digest:state.received?.[x.id]!==x.digest))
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
  if(member){const expiry=member.endsAt?.toMillis?.();if(Number.isFinite(expiry)&&expiry>Date.now()&&expiry-Date.now()<=3*86400000)notice695add('acct:'+who,['expiry:'+expiry],'اقترب انتهاء مدة العمل المعتمدة','account')}
  const root=await gov664connect(),sdk=gov664sdk;n67guard(who);
  // Bound automatic reads; manual refresh checks more targets. Existing inbox
  // remains authoritative, including when a list exceeds the query limit.
  const cap=manual?Math.min(targets.length,20):Math.min(targets.length,2);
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
  if(targets.length>cap)n67partial=true;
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
  if(!task696busy&&Date.now()-task696last>=60000)await task696refresh(false,true);
 }catch(e){n67error=true}
 finally{n67busy=false;if(n67identity()===who){n67bell();if(view==='notifications'&&!$('#dlg').open)render()}}
}
const n67oldForeground=final692foreground;
final692foreground=async function(...args){await n67oldForeground(...args);if(direct64enabled())void n67poll()};
const n67oldRender=render;
render=function(){n67oldRender();n67bell()};
