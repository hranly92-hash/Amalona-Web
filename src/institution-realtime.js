
/* V6.5.69: scoped live subscriptions, conversation view and immediate foreground notices. */
let m69session='',m69starting=false,m69subs=new Map(),m69retry=new Map(),m69chatState=null;
function m69key(t){return t.uid+':'+t.areaId}
function m69identity(){return access701state()==='active'?m68identity():''}
function m69scope(who,t){return !document.hidden&&m69identity()===who&&m68targets().some(x=>m69key(x)===m69key(t))}
function m69stop(k){const sub=m69subs.get(k);m69subs.delete(k);try{sub?.stop?.()}catch(e){}}
function m69clear(){for(const k of [...m69subs.keys()])m69stop(k);m69retry.clear();m69chatState=null}
function m69healthy(kind){const ts=m68targets();return !!m69identity()&&ts.length>0&&ts.every(t=>m69subs.get(kind+':'+m69key(t))?.ready)}
function m69watch(sdk,k,q,valid,handler){
 if(m69subs.has(k)||Date.now()<(m69retry.get(k)||0))return;
 const sub={ready:false,stop:null};m69subs.set(k,sub);
 const fail=()=>{if(m69subs.get(k)!==sub)return;m69stop(k);m69retry.set(k,Date.now()+30000)};
 try{sub.stop=sdk.onSnapshot(q,{includeMetadataChanges:true},snap=>{if(m69subs.get(k)!==sub||!valid())return;if(snap.metadata?.fromCache){sub.ready=false;return}if(snap.metadata?.hasPendingWrites)return;sub.ready=true;try{handler(snap)}catch(e){fail()}},fail);if(m69subs.get(k)!==sub)sub.stop?.()}catch(e){fail()}
}
function m69incoming(owner){return owner?'toAdmin':'toMember'}
function m69rows(snap,t){return snap.docs.filter(d=>!d.metadata?.hasPendingWrites).map(d=>({...d.data(),id:d.id,target:t})).filter(x=>x.member===t.uid&&x.area===t.areaId)}
function m69messages(who,t,snap,owner){
 const rows=m69rows(snap,t).filter(x=>x.direction===m69incoming(owner)&&!x.readAt);
 m68badge();m68counts.set(t.uid,rows.length);m68badge();
 notice695add('acct:'+who,rows.map(x=>'m68:'+x.member+':'+x.area+':'+x.id),n=>'لديك '+n+' رسالة جديدة','messages');
}
function m69tasks(who,t,snap,owner){
 const rows=m69rows(snap,t).filter(x=>Object.hasOwn(task696states,x.state)).map(x=>({...x,memberName:t.name}));
 task696clear();task696rows=[...task696rows.filter(x=>x.member!==t.uid||x.area!==t.areaId),...rows].sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));task696status='متصل — تحديث لحظي';task696last=Date.now();
 if(owner)notice695add('acct:'+who,rows.filter(x=>x.state==='done').map(x=>'cloud-done:'+x.member+':'+x.id),n=>'تم إنجاز '+n+' تكليف من المندوبين','work');
 else notice695add('acct:'+who,rows.filter(x=>x.state==='sent').map(x=>'cloud-task:'+x.id),n=>'لديك '+n+' تكليف جديد من الإدارة','work');
 n67taskStatus(who,owner,rows);if(view==='work'&&!$('#dlg').open)render()
}
async function m69sync(){
 const who=m69identity(),role=task696role(),owner=role==='owner',session=who?who+':'+role:'';
 if(session!==m69session){m69clear();m69session=session}
 if(!who||document.hidden||!navigator.onLine){for(const k of [...m69subs.keys()])m69stop(k);return}
 if(m69starting||hub668busy)return;
 m69starting=true;
 try{
 const root=await gov664connect(),sdk=gov664sdk;if(document.hidden||!navigator.onLine||m69identity()!==who||m69session!==session||typeof sdk.onSnapshot!=='function')return;
 const ts=m68targets(),wanted=new Set();
 for(const t of ts){
  const key=m69key(t),valid=()=>m69scope(who,t)&&m69session===session;
  for(const [kind,q,handler] of [
   ['msg',sdk.query(m68col(sdk,root,t),sdk.where('readAt','==',null),sdk.limit(100)),s=>m69messages(who,t,s,owner)],
   ['task',sdk.query(sdk.collection(root,'assignments',t.uid,'areas',t.areaId,'items'),sdk.limit(100)),s=>m69tasks(who,t,s,owner)],
   ['in',sdk.query(sdk.collection(root,'directExchange',t.uid,'areas',t.areaId,'operations'),sdk.where('direction','==',m69incoming(owner)),sdk.limit(100)),s=>{const pending=n67pending(m69rows(s,t),db.directExchange64||{},owner,t,who);notice695add('acct:'+who,pending.map(x=>'direct-in:'+t.uid+':'+t.areaId+':'+x.id),owner?'وصلت تحديثات جديدة من المندوب':'وصلت بيانات جديدة من الإدارة',owner?'inbox':'receive')}]
  ]){const k=kind+':'+key;wanted.add(k);m69watch(sdk,k,q,valid,handler)}
 }
 const chat=m69chatState;
 if(chat&&document.querySelector('#m69conversation')&&$('#dlg').open&&m69scope(who,chat.target)){
  const k='chat:'+m69key(chat.target);wanted.add(k);
  m69watch(sdk,k,sdk.query(m68col(sdk,root,chat.target),sdk.orderBy('createdAt','desc'),sdk.limit(50)),()=>m69scope(who,chat.target)&&m69chatState===chat&&!!document.querySelector('#m69conversation'),s=>m69paintChat(chat,m69rows(s,chat.target)));
 }else m69chatState=null;
 for(const k of [...m69subs.keys()])if(!wanted.has(k))m69stop(k);
 }catch(e){}finally{m69starting=false}
}
/* Messages use their own unread badge, not the general notification stream. */
const m76oldNotice=notice695add;
notice695add=function(scope,ids,title,action=''){if(action==='messages')return;return m76oldNotice(scope,ids,title,action)};
const m69oldPoll=m68poll;m68poll=async function(){if(!m69healthy('msg'))return m69oldPoll()};
const m69foreground=final692foreground;final692foreground=async function(...args){void m69sync();return m69foreground(...args)};
document.addEventListener('visibilitychange',()=>void m69sync());window.addEventListener('online',()=>void m69sync());window.addEventListener('offline',()=>void m69sync());
setInterval(()=>{if(!document.hidden||m69subs.size)void m69sync()},5000);

function m70time(ts){return ts?.toDate?.().toLocaleTimeString('ar',{hour:'numeric',minute:'2-digit'})||''}
function m70visible(rect,viewport){
 const h=Math.min(rect.bottom,viewport.bottom)-Math.max(rect.top,viewport.top);
 return rect.height>0&&h>=Math.min(rect.height*.6,80)
}
function m70readVisible(chat){
 const host=document.querySelector('#m69conversation');
 if(!host||!$('#dlg').open||!document.hasFocus()||!m69scope(chat.who,chat.target)||m69chatState!==chat||chat.readBusy)return;
 const viewport=host.getBoundingClientRect(),owner=task696role()==='owner',rows=[];
 for(const el of host.querySelectorAll('[data-m70row]')){
  const x=chat.rows[Number(el.dataset.m70row)];
  if(x&&x.direction===m69incoming(owner)&&!x.readAt&&!chat.readPending.has(x.id)&&m70visible(el.getBoundingClientRect(),viewport))rows.push(x);
 }
 if(!rows.length)return;
 chat.readBusy=true;rows.slice(0,20).forEach(x=>chat.readPending.add(x.id));
 void (async()=>{
  try{
   const root=await gov664connect(),sdk=gov664sdk;
   if(m69chatState!==chat||!m69scope(chat.who,chat.target))return;
   for(const x of rows.slice(0,20)){
    if(m69chatState!==chat||!m69scope(chat.who,chat.target)||!$('#dlg').open)break;
    const p=sdk.doc(m68col(sdk,root,chat.target),x.id);
    try{
     await sdk.runTransaction(gov664db,async tx=>{
      if(m69chatState!==chat||!m69scope(chat.who,chat.target))throw Error('تغيرت المحادثة');
      const d=await tx.get(p);
      if(d.exists()&&d.data().direction===m69incoming(owner)&&!d.data().readAt)tx.update(p,{readAt:sdk.serverTimestamp()})
     });
     x.readAt=true
    }catch(e){chat.readPending.delete(x.id)}
   }
  }catch(e){rows.forEach(x=>chat.readPending.delete(x.id))}
  finally{chat.readBusy=false;rows.forEach(x=>chat.readPending.delete(x.id))}
 })()
}
function m70scheduleRead(chat){clearTimeout(chat.readTimer);chat.readTimer=setTimeout(()=>m70readVisible(chat),400)}
function m69paintChat(chat,rows){
 if(m69chatState!==chat||!m69scope(chat.who,chat.target))return;
 const host=document.querySelector('#m69conversation');if(!host)return;
 const owner=task696role()==='owner',incoming=m69incoming(owner),near=host.scrollHeight-host.scrollTop-host.clientHeight<100||!host.children.length,oldTop=host.scrollTop;
 let date='';
 chat.rows=rows.slice().reverse();host.innerHTML=chat.rows.map((x,i)=>{
  const received=x.direction===incoming,day=x.createdAt?.toDate?.().toLocaleDateString('ar')||'',separator=day&&day!==date?'<div class="m70day">'+esc(day)+'</div>':'';date=day;
  const title=x.subject&&x.subject!=='محادثة مباشرة'?'<b class="m70subject">'+esc(x.subject)+'</b>':'';
  return separator+'<div class="m70row '+(received?'m70incoming':'m70outgoing')+'" data-m70row="'+i+'"><div class="m70bubble">'+title+'<div class="m70text">'+esc(x.body)+'</div>'+(x.attachment?.name?'<button type="button" data-m69detail="'+i+'" class="m70file">📎 '+esc(x.attachment.name)+'</button>':'')+'<div class="m70meta">'+esc(m70time(x.createdAt))+(received?'':' <span aria-label="'+(x.readAt?'تمت القراءة':'تم الإرسال للخادم')+'" class="'+(x.readAt?'m70seen':'')+'">'+(x.readAt?'✓✓':'✓')+'</span>')+'</div></div></div>'
 }).join('')||'<p class="empty">ابدأ المحادثة برسالة جديدة.</p>';
 if(near||chat.followNext||!chat.initial){host.scrollTop=host.scrollHeight;chat.initial=true;chat.followNext=false}else host.scrollTop=oldTop;
 host.onscroll=()=>m70scheduleRead(chat);
 document.querySelectorAll('[data-m69detail]').forEach(b=>b.onclick=()=>access701handle(()=>m68detail(chat.who,chat.rows[Number(b.dataset.m69detail)])));
 const state=document.querySelector('#m69status');if(state)state.textContent='متصل — تحديث لحظي';
 m70scheduleRead(chat);
}
async function m69chat(t){
 const who=m69identity();m68guard(who);if(!m69scope(who,t))throw Error('الحساب غير مخول');
 for(const k of [...m69subs.keys()])if(k.startsWith('chat:'))m69stop(k);
 const chat={who,target:t,rows:[],initial:false,readPending:new Set(),readBusy:false,readTimer:null},owner=task696role()==='owner';m69chatState=chat;let busy=false,id=crypto.randomUUID(),locked='';
 modal(owner?t.name:'إدارة مؤسسة آمالنا','<div class="m70tools"><button type="button" id="m69back" aria-label="العودة إلى المراسلات">←</button><span id="m69status" role="status">جارٍ الاتصال…</span></div><div id="m69conversation" role="log" aria-live="polite"></div><div class="m70composer"><button type="button" id="m69attach" aria-label="إرفاق ملف أو رسالة مفصلة"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m21 11-9 9a6 6 0 0 1-8.5-8.5L14 1.9a4 4 0 0 1 5.7 5.7L9 18a2 2 0 0 1-2.8-2.8l9-9"/></svg></button><textarea name="body" rows="1" maxlength="4000" placeholder="اكتب رسالة..." aria-label="نص الرسالة" enterkeyhint="send"></textarea><button type="submit" class="primary m70send" aria-label="إرسال"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m22 2-7 20-4-9L2 9Z"/><path d="M22 2 11 13"/></svg></button></div>',async v=>{
 if(busy)return false;m68guard(who);if(!m69scope(who,t))throw Error('تغيرت صلاحية المحادثة');
 const body=String(v.body||'').trim();if(!body||body.length>4000)throw Error('أدخل رسالة حتى 4000 حرف');if(locked&&locked!==body)throw Error('أعد المحاولة بالنص نفسه لتجنب التكرار');locked=body;busy=true;
 try{const root=await gov664connect(),sdk=gov664sdk,p=sdk.doc(m68col(sdk,root,t),id);m68guard(who);const existing=await sdk.getDocFromServer(p);if(!existing.exists())await sdk.setDoc(p,{member:t.uid,area:t.areaId,sender:who,direction:owner?'toMember':'toAdmin',kind:'رد',subject:'محادثة مباشرة',body,attachment:{name:'',type:'',data:''},replyTo:'',createdAt:sdk.serverTimestamp(),readAt:null});
 if(!m69scope(who,t)||m69chatState!==chat)return false;id=crypto.randomUUID();locked='';const box=document.querySelector('#modalBody textarea[name=body]');if(box&&box.value.trim()===body){box.value='';box.style.height='';box.focus({preventScroll:true})}chat.followNext=true;const host=document.querySelector('#m69conversation');if(host)host.scrollTop=host.scrollHeight;return false
 }finally{busy=false}},'إرسال');
 m70layout();document.querySelector('#m69back').onclick=()=>access701handle(()=>m69openList(true));document.querySelector('#m69attach').onclick=()=>access701handle(()=>m68compose(t));void m69sync()
}
const m69archive=m68open;
async function m69openList(force=false){
 const who=m69identity();m68guard(who);await hub668refresh();m68guard(who);const ts=m68targets();if(!force&&task696role()!=='owner'&&ts.length===1)return m69chat(ts[0]);
 modal('المحادثات','<div class="tools"><button type="button" id="m69new" class="primary">رسالة جديدة / مجموعة</button><button type="button" id="m69archive">سجل الرسائل</button></div>'+ts.map((t,i)=>'<button type="button" data-m69chat="'+i+'" style="width:100%;text-align:right;margin:5px 0">'+esc(task696role()==='owner'?t.name+' — '+areaName(t.areaId):'إدارة المؤسسة')+'</button>').join('')+(!ts.length?'<p>لا توجد حسابات مخولة.</p>':''));
 document.querySelector('#m69new').onclick=()=>access701handle(()=>m68compose());document.querySelector('#m69archive').onclick=()=>access701handle(()=>m69archive());document.querySelectorAll('[data-m69chat]').forEach(b=>b.onclick=()=>access701handle(()=>m69chat(ts[Number(b.dataset.m69chat)])))
}
m68open=function(mode='all',only='',max=50){return m69identity()?m69openList():m69archive(mode,only,max)};

/* Use the visual viewport, not the layout viewport, while the keyboard is open. */
const m70style=document.createElement('style');
m70style.textContent=
'#dlg.m70chat{position:fixed!important;top:var(--m70top,0px)!important;left:var(--m70left,0px)!important;right:auto!important;bottom:auto!important;margin:0!important;width:var(--m70width,100vw)!important;height:var(--m70height,100dvh)!important;max-width:none!important;max-height:none!important;border-radius:0!important;overflow:hidden!important;background:#f7f8fa}'+
'#dlg.m70chat #modalForm{height:100%;min-height:0;display:flex;flex-direction:column;overflow:hidden}'+
'#dlg.m70chat .modal-head{flex:0 0 auto;padding:10px 14px;background:white}#dlg.m70chat .modal-head h2{font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
'#dlg.m70chat #modalBody{display:flex;flex-direction:column;flex:1;min-height:0;padding:0;overflow:hidden}#dlg.m70chat .modal-foot{display:none!important}'+
'.m70tools{display:flex;align-items:center;gap:10px;flex:0 0 auto;background:white;padding:5px 12px;border-bottom:1px solid var(--line)}#m69status{font-size:12px;color:#52743b}.m70tools button{padding:4px 12px;min-height:34px}'+
'#m69conversation{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:10px 12px;background:#f7f8fa;scrollbar-width:thin}'+
'.m70day{text-align:center;font-size:11px;color:#656b75;margin:8px auto 12px}.m70row{display:flex;margin:5px 0;align-items:flex-start}.m70incoming{justify-content:flex-start}.m70outgoing{justify-content:flex-end}.m70bubble{max-width:85%;min-width:65px;padding:8px 11px;border-radius:15px;overflow-wrap:anywhere;box-shadow:0 1px 2px #0000000d}.m70incoming .m70bubble{background:#fff;color:var(--ink);border-start-start-radius:4px}.m70outgoing .m70bubble{background:#a91d63;color:white;border-start-end-radius:4px}.m70text{white-space:pre-wrap;line-height:1.5;font-size:15px}.m70subject{display:block;font-size:13px;margin-bottom:4px}.m70meta{display:flex;justify-content:flex-end;gap:5px;font-size:10px;opacity:.85;margin-top:3px;align-items:center;direction:rtl}.m70seen{color:#b9f0ff;font-weight:bold}.m70file{font-size:12px;margin:5px 0;max-width:100%;white-space:normal}'+
'.m70composer{flex:0 0 auto;display:flex;align-items:flex-end;gap:7px;padding:8px 10px max(8px,env(safe-area-inset-bottom));background:white;border-top:1px solid var(--line)}.m70composer textarea{flex:1;width:0;min-height:44px;height:44px;max-height:100px;resize:none;border-radius:22px;padding:10px 13px;line-height:22px;overflow:auto;font-size:16px}.m70composer button{flex:0 0 44px;width:44px;height:44px;padding:0;display:grid;place-items:center;border-radius:50%}.m70send svg{transform:scaleX(-1)}'+
'#m68header{position:relative;display:inline-flex;align-items:center;justify-content:center;min-width:42px;min-height:42px;padding:8px}#m68header[hidden]{display:none!important}#m68header .m70count{position:absolute;top:-5px;right:-5px;background:#a91d63;color:white;border:2px solid white;min-width:19px;height:19px;border-radius:12px;padding:0 3px;font-size:10px;line-height:15px;text-align:center}';
document.head.append(m70style);
function m76bottom(){const host=document.querySelector('#m69conversation');if(!host||!m69chatState)return;host.scrollTop=host.scrollHeight;m70scheduleRead(m69chatState)}
function m70size(){
 const dlg=$('#dlg');if(!dlg.classList.contains('m70chat'))return;
 const v=window.visualViewport,host=document.querySelector('#m69conversation'),height=Math.floor(v?.height||window.innerHeight),oldHeight=dlg.clientHeight;
 const follow=host&&(host.scrollHeight-host.scrollTop-host.clientHeight<100||((oldHeight!==height)&&document.activeElement?.matches('.m70composer textarea')));
 dlg.style.setProperty('--m70height',Math.floor(v?.height||window.innerHeight)+'px');
 dlg.style.setProperty('--m70width',Math.floor(v?.width||window.innerWidth)+'px');
 dlg.style.setProperty('--m70top',Math.max(0,Math.floor(v?.offsetTop||0))+'px');
 dlg.style.setProperty('--m70left',Math.max(0,Math.floor(v?.offsetLeft||0))+'px');
 if(follow){m76bottom();requestAnimationFrame(()=>{if(m69chatState&&document.querySelector('#m69conversation')===host)m76bottom()})}
}
function m70layout(){
 const dlg=$('#dlg');dlg.classList.add('m70chat');m70size();
 const box=dlg.querySelector('textarea[name=body]');if(box){box.oninput=()=>{box.style.height='44px';box.style.height=Math.min(100,Math.max(44,box.scrollHeight))+'px';m76bottom()};box.onfocus=()=>{m76bottom();requestAnimationFrame(m70size);setTimeout(m70size,100)}}
}
const m70modal=modal;
modal=function(...args){$('#dlg').classList.remove('m70chat');return m70modal(...args)};
$('#dlg').addEventListener('close',()=>{$('#dlg').classList.remove('m70chat');if(m69chatState)clearTimeout(m69chatState.readTimer);m69chatState=null});
window.visualViewport?.addEventListener('resize',m70size);window.visualViewport?.addEventListener('scroll',m70size);window.addEventListener('resize',m70size);
const m70badge=m68badge;
m68badge=function(){m70badge();const b=document.querySelector('#m68header');if(!b)return;
 const n=[...m68counts.values()].reduce((a,x)=>a+x,0);
 b.innerHTML='<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 3H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h3v4l5-4h8a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Z"/><path d="M7 8h10M7 12h7"/></svg>'+(n?'<span class="m70count">'+(n>99?'99+':n)+'</span>':'');
};

/* Web exit: browsers cannot reliably close a user-opened tab. Lock instead,
 * after durable writes finish; preserve the account and all local data. */
const m76exitRender=render;
render=function(...args){const result=m76exitRender(...args);if(window.AmalonaWeb&&access701state()==='active'){
 const b=document.querySelector('#access701lock');if(b){b.textContent='خروج';b.setAttribute('aria-label','الخروج من آمالنا');b.onclick=()=>modal('الخروج من آمالنا؟','<p>سيتم قفل التطبيق مع الاحتفاظ بحسابك وبياناتك المحفوظة.</p>',async()=>{if(!await window.AmalonaWeb.finishWrites())throw Error('لم يكتمل حفظ البيانات؛ أعد المحاولة');close();access701unlocked='';access703autoOff=true;access701screen(true);void m69sync();return false},'خروج')}
 }return result};
