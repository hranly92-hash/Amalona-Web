/* V6.5.74 candidate: delegated staff operations; no implicit owner impersonation. */
const q74roleNames={assistant:'مدير مساعد',accountant:'محاسب',researcher:'باحث',delegate:'مندوب'};
function q74roles(m){
 if(!m||!Object.hasOwn(q74roleNames,m.role))return [];
 if(!Object.hasOwn(m,'roles'))return [m.role];
 const r=m.roles;
 if(!Array.isArray(r)||r.length<1||r.length>4||new Set(r).size!==r.length||!r.includes(m.role)||r.some(x=>!Object.hasOwn(q74roleNames,x))||
 (r.some(x=>['researcher','delegate'].includes(x))&&!['researcher','delegate'].includes(m.role)))return [];
 return r.slice();
}
function q74selected(v){
 const role=v.role,r=[role,...Object.keys(q74roleNames).filter(k=>k!==role&&v['q74role_'+k]==='yes')];
 if(!q74roles({role,roles:r}).length)throw Error('عند جمع دور ميداني مع دور إداري، اختر الباحث أو المندوب دورًا أساسيًا وحدد الحارة.');
 return r;
}
const q74oldEdit=mem665edit;
mem665edit=function(old=null,request=null){
 const result=q74oldEdit(old,request);
 const role=document.getElementById('mem666role');
 if(!role||!document.getElementById('dlg')?.open||document.getElementById('q74extraRoles'))return result;
 const group=document.createElement('fieldset');group.id='q74extraRoles';const legend=document.createElement('legend');legend.textContent='الأدوار الإضافية للحساب';group.append(legend);
 const selected=q74roles(old);
 for(const [key,label] of Object.entries(q74roleNames)){
  const l=document.createElement('label'),c=document.createElement('input');
  c.type='checkbox';c.name='q74role_'+key;c.value='yes';c.checked=selected.includes(key)&&old?.role!==key;l.append(c,document.createTextNode(' '+label));group.append(l);
 }
 const note=document.createElement('p');note.className='sub';note.textContent='يمكن تعيين الدور نفسه لعدة حسابات. عند وجود دور ميداني اختره أساسيًا؛ الأدوار الإضافية الإدارية تظهر في مركز الموظفين. إدارة الملكية لا تُفوّض.';group.append(note);
 document.getElementById('access701memberControls').before(group);
 return result;
};
function q74staffOnly(g){return ['assistant','accountant'].includes(g?.role)}
function q74auth(){
 const g=access701cache.grant,who=cloud663user?.uid,state=access701state();
 if(!who||access705local()||!navigator.onLine||!access701fresh||!['active','staff-active'].includes(state)||access701unlocked!==who||g?.uid!==who||access701policy(g)!=='active')return null;
 const owner=g.role==='owner'&&mem665owner(),roles=q74roles(g);
 if(!owner&&!roles.some(r=>r==='assistant'||r==='accountant'))return null;
 return {who,owner,assistant:owner||roles.includes('assistant'),finance:owner||roles.includes('assistant')||roles.includes('accountant')};
}
function q74require(who,cap){
 const a=q74auth();if(!a||a.who!==who||!a[cap])throw Error('انتهت الصلاحية أو تغير الحساب؛ أعد التحقق من الاتصال.');
 return a;
}
async function q74service(who,cap){
 q74require(who,cap);const root=await gov664connect(),sdk=gov664sdk;q74require(who,cap);
 // Never rely on a client-supplied role: confirm the current member and let rules enforce every write.
 const a=q74auth();
 if(!a.owner){
  const snap=await sdk.getDocFromServer(sdk.doc(root,'members',who));
  q74require(who,cap);
  if(!snap.exists()||mem665state(snap.data())!=='نشط')throw Error('الحساب غير نشط.');
  const r=q74roles(snap.data());
  if(cap==='assistant'&&!r.includes('assistant')||cap==='finance'&&!r.some(x=>['assistant','accountant'].includes(x)))throw Error('لم تعد الصلاحية متاحة.');
 }
 return {root,sdk};
}
function q74button(host,label,fn){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.style.marginTop='6px';
 b.onclick=()=>{if(b.disabled)return;b.disabled=true;Promise.resolve().then(fn).catch(e=>{const msg=host.closest('[data-q74]')?.querySelector('[data-q74status]');if(msg)msg.textContent=String(e.message||e);else toast(String(e.message||e))}).finally(()=>b.disabled=false)};
 host.append(b);return b;
}
function q74text(host,value,tag='p'){const p=document.createElement(tag);p.textContent=value;host.append(p);return p}
async function q74status(who,member,activate){
 if(!confirm(activate?'إعادة تفعيل الحساب ضمن مدة صلاحيته؟':'إيقاف الحساب عن العمل المؤسسي؟'))return;
 const {root,sdk}=await q74service(who,'assistant'),user=cloud663user;
 if(member===who)throw Error('لا يمكن تعديل الحساب الحالي.');
 const provider=new cloud663sdk.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
 await cloud663sdk.reauthenticateWithPopup(user,provider);await user.getIdToken(true);q74require(who,'assistant');
 const ref=sdk.doc(root,'members',member);
 await sdk.runTransaction(gov664db,async tx=>{
  q74require(who,'assistant');const snap=await tx.get(ref);if(!snap.exists())throw Error('الحساب غير موجود');
  const d=snap.data();if(q74roles(d).includes('assistant'))throw Error('إدارة المديرين المساعدين من المدير العام فقط.');
  const revision=d.revision+1;tx.set(ref,{...d,active:activate,operationMode:activate?'active':'stopped',revision,updatedAt:sdk.serverTimestamp(),updatedBy:who});
  tx.set(sdk.doc(root,'accountAudit',member+'_'+revision),{memberUid:member,revision,action:'update',actor:who,at:sdk.serverTimestamp()});
 });
 q74require(who,'assistant');
}
function q74fieldTargets(rows){return rows.filter(m=>['researcher','delegate'].includes(m.role)&&mem665state(m)==='نشط'&&perm676has(m,'exchange')&&x32id(m.uid)&&x32id(m.areaId))}
function q74compose(host,who,rows){
 const targets=q74fieldTargets(rows);if(!targets.length)return;
 const form=document.createElement('form');form.className='a702form';form.innerHTML='<h3>التكليفات والمراسلات</h3><label>المستلم<select name="member" required></select></label><label>نوع العملية<select name="kind"><option value="task">تكليف</option><option value="message">رسالة</option></select></label><label>العنوان<input name="title" maxlength="160" required></label><label>التفاصيل<textarea name="body" maxlength="2000" required></textarea></label><button type="submit" class="primary">إرسال</button>';
 for(const m of targets){const o=document.createElement('option');o.value=m.uid;o.textContent=m.name+' — '+m.areaId;form.elements.member.append(o)}
 host.append(form);form.onsubmit=async e=>{
  e.preventDefault();const b=form.querySelector('button'),status=host.closest('[data-q74]')?.querySelector('[data-q74status]');if(b.disabled)return;b.disabled=true;
  try{
   const v=Object.fromEntries(new FormData(form)),m=targets.find(x=>x.uid===v.member),title=String(v.title||'').trim(),body=String(v.body||'').trim();
   if(!m||!title||title.length>160||!body||body.length>2000)throw Error('استكمل البيانات.');
   const {root,sdk}=await q74service(who,'assistant'),id=crypto.randomUUID();q74require(who,'assistant');
   if(v.kind==='task')await sdk.setDoc(sdk.doc(root,'assignments',m.uid,'areas',m.areaId,'items',id),{member:m.uid,area:m.areaId,title,note:body,due:'',priority:'عادية',state:'sent',progress:'',createdAt:sdk.serverTimestamp(),updatedAt:sdk.serverTimestamp(),createdBy:who,updatedBy:who});
   else if(v.kind==='message')await sdk.setDoc(sdk.doc(root,'correspondence',m.uid,'areas',m.areaId,'messages',id),{member:m.uid,area:m.areaId,sender:who,direction:'toMember',kind:'توجيه',subject:title,body,attachment:{name:'',type:'',data:''},replyTo:'',createdAt:sdk.serverTimestamp(),readAt:null});
   else throw Error('نوع غير صالح');
   q74require(who,'assistant');form.elements.title.value='';form.elements.body.value='';if(status)status.textContent='تم تأكيد الإرسال من الخادم.';
  }catch(err){if(status)status.textContent=String(err.message||err)}finally{b.disabled=false}
 };
}
async function q74adminLoad(host,who){
 const {root,sdk}=await q74service(who,'assistant');
 const [members,requests]=await Promise.all([sdk.getDocsFromServer(sdk.query(sdk.collection(root,'members'),sdk.limit(500))),sdk.getDocsFromServer(sdk.query(sdk.collection(root,'requests'),sdk.limit(500)))]);
 q74require(who,'assistant');if(!host.isConnected)return;
 const rows=members.docs.map(x=>({...x.data(),uid:x.id}));
 host.replaceChildren();q74text(host,'الحسابات المعتمدة ('+rows.length+')','h3');
 for(const m of rows){
  const item=document.createElement('div');item.className='panel';q74text(item,m.name+' — '+q74roles(m).map(r=>q74roleNames[r]).join('، '),'b');q74text(item,mem665state(m)+(m.areaId?' • '+m.areaId:''));
  if(m.uid!==who&&!q74roles(m).includes('assistant')&&m.operationMode!=='limited'){
   const on=m.active!==true;q74button(item,on?'تفعيل':'إيقاف',async()=>{await q74status(who,m.uid,on);await q74adminLoad(host,who)});
  }host.append(item);
 }
 const pending=requests.docs.filter(x=>!rows.some(m=>m.uid===x.id));q74text(host,'طلبات الانضمام الظاهرة: '+pending.length,'h3');
 for(const r of pending)q74text(host,String(r.data().name||'')+' — '+String(r.data().email||''));
 q74compose(host,who,rows);
}
function q74cashSummary(){
 const sums=new Map();
 for(const raw of f61records()){
  const r=f61valid(raw),currency=String(r.currency).trim().slice(0,30),key=currency+'|'+r.state,n=f61total(r.rows);
  const old=sums.get(key)||{currency,state:r.state,count:0,cents:0};
  old.count++;old.cents+=n;if(!Number.isSafeInteger(old.cents))throw Error('إجمالي غير صالح');sums.set(key,old);
 }
 const lines=Array.from(sums.values()).map(x=>x.currency+' — '+F61STATES[x.state]+' — '+x.count+' كشف — '+f61fmt(x.cents));
 return lines.length?lines.join('\n'):'لا توجد كشوف صرف محفوظة.';
}
async function q74publishFinance(who){
 if(!confirm('مشاركة إجماليات كشوف الصرف فقط مع المديرين المساعدين والمحاسبين المعتمدين؟ لا تُرسل أسماء المستفيدين أو أرقامهم.'))return false;
 const body=q74cashSummary();if(body.length>12000)throw Error('ملخص كبير؛ راجع الكشوف.');
 const {root,sdk}=await q74service(who,'owner');q74require(who,'owner');
 await sdk.setDoc(sdk.doc(root,'staffFinance','current'),{body,updatedBy:who,updatedAt:sdk.serverTimestamp()});q74require(who,'owner');return true;
}
async function q74financeLoad(host,who){
 const {root,sdk}=await q74service(who,'finance'),snap=await sdk.getDocFromServer(sdk.doc(root,'staffFinance','current'));q74require(who,'finance');
 if(!host.isConnected)return;host.replaceChildren();q74text(host,'آخر ملخص كشوف صرف نشرته الإدارة','h3');
 if(!snap.exists()){q74text(host,'لم تنشر الإدارة ملخصًا بعد.');return}
 const d=snap.data(),p=q74text(host,String(d.body));p.style.whiteSpace='pre-wrap';q74text(host,d.updatedAt?.toDate?.().toLocaleString('ar-YE')||'');
}
function q74panel(host){
 const auth=q74auth();if(!auth){q74text(host,'اتصل بالإنترنت وتحقق من صلاحية الحساب.');return}
 const root=document.createElement('section');root.dataset.q74='1';root.className='panel';q74text(root,'مركز الموظفين','h2');
 const status=q74text(root,'');status.dataset.q74status='1';status.setAttribute('role','status');host.append(root);
 if(auth.assistant){const list=document.createElement('div');q74button(root,'الحسابات والطلبات والتكليفات',()=>q74adminLoad(list,auth.who));root.append(list)}
 if(auth.finance){const data=document.createElement('div');q74button(root,'عرض ملخص كشوف الصرف',()=>q74financeLoad(data,auth.who));root.append(data)}
 if(auth.owner)q74button(root,'نشر ملخص كشوف الصرف للمحاسبين',async()=>{await q74publishFinance(auth.who);status.textContent='اكتمل الطلب؛ راجع الملخص المنشور.'});
}
const q74oldMount=access707mount;
access707mount=function(){
 q74oldMount();const host=document.getElementById('access707settings');if(!host||host.querySelector('#q74settings')||!q74auth())return;
 const btn=q74button(host,'مركز الموظفين والصلاحيات',()=>{
  const a=q74auth();if(!a)throw Error('يلزم التحقق من الصلاحيات.');
  let dlg=document.getElementById('q74staffDialog');if(dlg)return;dlg=document.createElement('dialog');dlg.id='q74staffDialog';dlg.dataset.q74identity=[a.who,a.owner,a.assistant,a.finance].join('|');dlg.style.padding='15px';dlg.addEventListener('close',()=>dlg.remove());
  q74button(dlg,'إغلاق',()=>dlg.close());q74panel(dlg);document.body.append(dlg);dlg.showModal();
 });btn.id='q74settings';
};
const q74oldScreen=access701screen;
access701screen=function(force=false){
 const s=access701state(),a=q74auth(),dialog=document.getElementById('q74staffDialog');
 if(dialog&&(!a||dialog.dataset.q74identity!==[a.who,a.owner,a.assistant,a.finance].join('|'))){dialog.close();dialog.remove()}
 if(s!=='staff-active')return q74oldScreen(force);
 q74oldScreen(force);
 const gate=document.getElementById('access701gate'),controls=document.getElementById('access701controls');
 if(!gate||!controls)return;
 const key=a?[a.who,a.assistant,a.finance].join('|'):'offline';
 if(controls.dataset.q74key===key)return;
 controls.replaceChildren();controls.dataset.q74key=key;
 const h=gate.querySelector('h2');if(h)h.textContent='مركز العمل المؤسسي';
 const intro=gate.querySelector('.a702intro');if(intro)intro.textContent=q74roles(access701cache.grant).map(r=>q74roleNames[r]).join('، ');
 q74panel(controls);q74button(controls,'قفل',()=>{access701unlocked='';access701screen(true)});
 if(!a)q74button(controls,'إعادة التحقق',()=>hub668refresh(false));
};
