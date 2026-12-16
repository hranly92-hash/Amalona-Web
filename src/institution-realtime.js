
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
 try{sub.stop=sdk.onSnapshot(q,{includeMetadataChanges:true},snap=>{if(m69subs.get(k)!==sub||!valid())return;if(snap.metadata?.fromCache||snap.metadata?.hasPendingWrites)return;sub.ready=true;try{handler(snap)}catch(e){fail()}},fail);if(m69subs.get(k)!==sub)sub.stop?.()}catch(e){fail()}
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
 const root=await gov664connect(),sdk=gov664sdk;if(m69identity()!==who||m69session!==session||typeof sdk.onSnapshot!=='function')return;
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
const m69oldPoll=m68poll;m68poll=async function(){if(!m69healthy('msg'))return m69oldPoll()};
const m69foreground=final692foreground;final692foreground=async function(...args){void m69sync();return m69foreground(...args)};
document.addEventListener('visibilitychange',()=>void m69sync());window.addEventListener('online',()=>void m69sync());window.addEventListener('offline',()=>void m69sync());
setInterval(()=>void m69sync(),2000);
function m69paintChat(chat,rows){
 if(m69chatState!==chat||!m69scope(chat.who,chat.target))return;
 const host=document.querySelector('#m69conversation');if(!host)return;
 const owner=task696role()==='owner',incoming=m69incoming(owner),near=host.scrollHeight-host.scrollTop-host.clientHeight<90||!host.children.length;
 chat.rows=rows.slice().reverse();host.innerHTML=chat.rows.map((x,i)=>{
 const received=x.direction===incoming;
 return '<div style="display:flex;justify-content:'+(received?'flex-start':'flex-end')+';margin:7px 0"><div style="max-width:86%;padding:10px;border-radius:14px;background:'+(received?'#f0f1f4':'#f7e3ee')+';overflow-wrap:anywhere"><b>'+esc(x.subject)+'</b><p style="white-space:pre-wrap">'+esc(x.body)+'</p><small>'+esc(x.createdAt?.toDate?.().toLocaleString('ar')||'')+' • '+(received?(x.readAt?'مقروءة':'جديدة'):(x.readAt?'تمت القراءة':'تم الإرسال للخادم'))+'</small>'+(x.attachment?.name||received&&!x.readAt?'<div><button type="button" data-m69detail="'+i+'">'+(x.attachment?.name?'المرفق / التفاصيل':'تأكيد القراءة')+'</button></div>':'')+'</div></div>'
 }).join('')||'<p class="empty">ابدأ المحادثة برسالة جديدة.</p>';
 if(near||!chat.initial){host.scrollTop=host.scrollHeight;chat.initial=true}
 document.querySelectorAll('[data-m69detail]').forEach(b=>b.onclick=()=>access701handle(()=>m68detail(chat.who,chat.rows[Number(b.dataset.m69detail)])));
 const state=document.querySelector('#m69status');if(state)state.textContent='متصل — المحادثة تتحدث تلقائيًا';
}
async function m69chat(t){
 const who=m69identity();m68guard(who);if(!m69scope(who,t))throw Error('الحساب غير مخول');
 for(const k of [...m69subs.keys()])if(k.startsWith('chat:'))m69stop(k);
 const chat={who,target:t,rows:[],initial:false},owner=task696role()==='owner';m69chatState=chat;let busy=false,id=crypto.randomUUID(),locked='';
 modal(owner?t.name:'إدارة مؤسسة آمالنا','<div class="tools"><button type="button" id="m69back">المراسلات</button><button type="button" id="m69attach">رسالة مفصلة / مرفق</button></div><p class="sub" id="m69status">جارٍ الاتصال بالمحادثة…</p><div id="m69conversation" style="max-height:45dvh;min-height:140px;overflow:auto;padding:5px"></div>'+field('الرسالة',texta('body',''),true)+'<p class="sub">لا ترسل بيانات أسر حساسة أو كلمات مرور.</p>',async v=>{
 if(busy)return false;m68guard(who);if(!m69scope(who,t))throw Error('تغيرت صلاحية المحادثة');
 const body=String(v.body||'').trim();if(!body||body.length>4000)throw Error('أدخل رسالة حتى 4000 حرف');if(locked&&locked!==body)throw Error('أعد المحاولة بالنص نفسه لتجنب التكرار');locked=body;busy=true;
 try{const root=await gov664connect(),sdk=gov664sdk,p=sdk.doc(m68col(sdk,root,t),id);m68guard(who);const existing=await sdk.getDocFromServer(p);if(!existing.exists())await sdk.setDoc(p,{member:t.uid,area:t.areaId,sender:who,direction:owner?'toMember':'toAdmin',kind:'رد',subject:'محادثة مباشرة',body,attachment:{name:'',type:'',data:''},replyTo:'',createdAt:sdk.serverTimestamp(),readAt:null});
 if(!m69scope(who,t)||m69chatState!==chat)return false;id=crypto.randomUUID();locked='';const box=document.querySelector('#modalBody textarea[name=body]');if(box&&box.value.trim()===body)box.value='';toast('تم إرسال الرسالة');return false
 }finally{busy=false}},'إرسال');
 document.querySelector('#m69back').onclick=()=>access701handle(()=>m69openList(true));document.querySelector('#m69attach').onclick=()=>access701handle(()=>m68compose(t));void m69sync()
}
const m69archive=m68open;
async function m69openList(force=false){
 const who=m69identity();m68guard(who);await hub668refresh();m68guard(who);const ts=m68targets();if(!force&&task696role()!=='owner'&&ts.length===1)return m69chat(ts[0]);
 modal('المحادثات','<div class="tools"><button type="button" id="m69new" class="primary">رسالة جديدة / مجموعة</button><button type="button" id="m69archive">سجل الرسائل</button></div>'+ts.map((t,i)=>'<button type="button" data-m69chat="'+i+'" style="width:100%;text-align:right;margin:5px 0">'+esc(task696role()==='owner'?t.name+' — '+areaName(t.areaId):'إدارة المؤسسة')+'</button>').join('')+(!ts.length?'<p>لا توجد حسابات مخولة.</p>':''));
 document.querySelector('#m69new').onclick=()=>access701handle(()=>m68compose());document.querySelector('#m69archive').onclick=()=>access701handle(()=>m69archive());document.querySelectorAll('[data-m69chat]').forEach(b=>b.onclick=()=>access701handle(()=>m69chat(ts[Number(b.dataset.m69chat)])))
}
m68open=function(mode='all',only='',max=50){return m69identity()?m69openList():m69archive(mode,only,max)};
