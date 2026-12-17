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
 const [members,requests,areas]=await Promise.all([sdk.getDocsFromServer(sdk.query(sdk.collection(root,'members'),sdk.limit(500))),sdk.getDocsFromServer(sdk.query(sdk.collection(root,'requests'),sdk.limit(500))),sdk.getDocsFromServer(sdk.query(sdk.collection(root,'staffAreas'),sdk.limit(500)))]);
 const areaRows=areas.docs.map(x=>({...x.data(),id:x.id})).filter(x=>x.active===true);
 q74require(who,'assistant');if(!host.isConnected)return;
 const rows=members.docs.map(x=>({...x.data(),uid:x.id}));
 host.replaceChildren();q74text(host,'الحسابات المعتمدة ('+rows.length+')','h3');
 for(const m of rows){
  const item=document.createElement('div');item.className='panel';q74text(item,m.name+' — '+q74roles(m).map(r=>q74roleNames[r]).join('، '),'b');q74text(item,mem665state(m)+(m.areaId?' • '+(areaRows.find(a=>a.id===m.areaId)?.name||'حارة تحتاج مطابقة'):''));
  if(m.uid!==who&&!q74roles(m).includes('assistant')){
   q74button(item,'تعديل الصلاحيات',()=>q74memberForm(host,who,m,null,areaRows));
  }
  if(q74auth()?.owner&&m.uid!==who&&['delegate','researcher'].includes(m.role)&&m.active===true){
   q74button(item,'إلغاء اعتماد البريد',async()=>{await q91unlink(who,m);await q74adminLoad(host,who)});
  }
  if(m.uid!==who&&!q74roles(m).includes('assistant')&&m.operationMode!=='limited'){
   const on=m.active!==true;q74button(item,on?'تفعيل':'إيقاف',async()=>{await q74status(who,m.uid,on);await q74adminLoad(host,who)});
  }host.append(item);
 }
 const pending=requests.docs.filter(x=>!rows.some(m=>m.uid===x.id));q74text(host,'طلبات الانضمام الظاهرة: '+pending.length,'h3');
 for(const r of pending){const item=document.createElement('div');item.className='panel';q74text(item,String(r.data().name||'')+' — '+String(r.data().email||''));q74button(item,'اعتماد الحساب',()=>q74memberForm(host,who,null,{...r.data(),uid:r.id},areaRows));host.append(item)}
 if(members.size>=500||requests.size>=500||areas.size>=500)q74text(host,'تظهر أول 500 نتيجة من كل سجل؛ قد تكون القوائم جزئية.');
 q74button(host,'متابعة الوارد والتكليفات',()=>q74followup(host,who,rows));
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
 q74panel(controls);const personal=document.createElement('details');personal.className='panel';const heading=document.createElement('summary');heading.textContent='الإعدادات الشخصية والأمان';personal.append(heading);controls.append(personal);q79mountLock(personal);q74button(personal,'قفل الحساب',()=>{access701unlocked='';access701screen(true)});
 if(!a)q74button(controls,'إعادة التحقق',()=>hub668refresh(false));
};

/* Shared financial journal, deliberately separate from historic local cash sheets. */
const q74ledgerKinds={receipt:'سند قبض',payment:'سند صرف',budget:'بند موازنة'},q74ledgerStates={draft:'مسودة',posted:'معتمد',void:'ملغى'};
function q74ledgerAmount(raw){
 const n=String(raw||'').trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=0x6f0?0x6f0:0x660))).replace('٫','.');
 if(!/^\d{1,10}(?:\.\d{1,2})?$/.test(n))throw Error('أدخل مبلغًا موجبًا بمنزلتين عشريتين على الأكثر.');
 const [whole,decimal='']=n.split('.'),v=Number(whole)*100+Number(decimal.padEnd(2,'0'));
 if(!Number.isSafeInteger(v)||v<=0||v>999999999999)throw Error('المبلغ خارج النطاق.');return v;
}
function q74ledgerInput(v){
 const kind=v.kind,date=String(v.date||''),currency=v.currency,category=String(v.category||'').trim(),reference=String(v.reference||'').trim(),note=String(v.note||'').trim();
 if(!Object.hasOwn(q74ledgerKinds,kind)||!/^20\d{2}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date||!['YER','SAR','USD'].includes(currency)||!category||category.length>100||reference.length>100||note.length>500)throw Error('تحقق من بيانات القيد.');
 return {kind,date,currency,category,reference,note,amount:q74ledgerAmount(v.amount)};
}
async function q74ledgerWrite(who,id,old,changes,nextState='draft'){
 const {root,sdk}=await q74service(who,'finance');q74require(who,'finance');
 if(nextState!=='draft')q74require(who,'assistant');
 const ref=sdk.doc(root,'staffLedger',id);
 await sdk.runTransaction(gov664db,async tx=>{
  q74require(who,'finance');const snap=await tx.get(ref);
  if(snap.exists()!==!!old)throw Error('تغير القيد؛ حدّث القائمة.');
  if(old&&(snap.data().revision!==old.revision||snap.data().state!=='draft'))throw Error('عدّل مستخدم آخر القيد أو اعتمده؛ حدّث القائمة.');
  const d=old?snap.data():{},revision=(d.revision||0)+1;
  const row={...d,...changes,state:nextState,revision,createdBy:d.createdBy||who,createdAt:d.createdAt||sdk.serverTimestamp(),updatedBy:who,updatedAt:sdk.serverTimestamp()};
  tx.set(ref,row);
  tx.set(sdk.doc(ref,'audit',String(revision)),{revision,actor:who,state:nextState,at:sdk.serverTimestamp()});
 });q74require(who,'finance');
}
function q74ledgerForm(host,who,old,refresh){
 const prev=host.querySelector('form[data-q74ledgerform]');if(prev)prev.remove();
 const form=document.createElement('form');form.dataset.q74ledgerform='1';form.className='a702form';
 form.innerHTML='<h3>بيانات القيد</h3><label>النوع<select name="kind"><option value="receipt">سند قبض</option><option value="payment">سند صرف</option><option value="budget">بند موازنة</option></select></label><label>التاريخ<input type="date" name="date" required></label><label>العملة<select name="currency"><option>YER</option><option>SAR</option><option>USD</option></select></label><label>المبلغ<input name="amount" inputmode="decimal" required></label><label>البند أو التصنيف<input name="category" maxlength="100" required></label><label>المرجع<input name="reference" maxlength="100"></label><label>الملاحظة<textarea name="note" maxlength="500"></textarea></label><p class="sub">لا تضع بيانات هوية الأسر أو أرقام هواتفها في الملاحظات المشتركة.</p><button type="submit" class="primary">حفظ المسودة</button><button type="button" data-cancel>إلغاء</button><p role="status"></p>';
 const e=form.elements;e.date.value=new Date().toISOString().slice(0,10);
 if(old)for(const k of ['kind','date','currency','amount','category','reference','note'])e[k].value=k==='amount'?(old.amount/100).toFixed(2):old[k];
 form.querySelector('[data-cancel]').onclick=()=>form.remove();
 form.onsubmit=async event=>{
  event.preventDefault();const b=form.querySelector('[type=submit]'),p=form.lastElementChild;if(b.disabled)return;b.disabled=true;
  try{const values=q74ledgerInput(Object.fromEntries(new FormData(form)));await q74ledgerWrite(who,old?.id||crypto.randomUUID(),old,values);form.remove();await refresh()}catch(err){p.textContent=String(err.message||err)}finally{b.disabled=false}
 };host.prepend(form);
}
async function q74ledgerAudit(host,who,id){
 const {root,sdk}=await q74service(who,'finance'),snap=await sdk.getDocsFromServer(sdk.query(sdk.collection(sdk.doc(root,'staffLedger',id),'audit'),sdk.limit(200)));
 q74require(who,'finance');if(!host.isConnected)return;
 host.replaceChildren();q74text(host,'سجل التعديلات','h4');
 for(const d of snap.docs.map(x=>x.data()).sort((a,b)=>b.revision-a.revision))q74text(host,'مراجعة '+d.revision+' — '+q74ledgerStates[d.state]+' — '+d.actor+' — '+(d.at?.toDate?.().toLocaleString('ar-YE')||''));
}
// Do not present incomplete or invalid ledger arithmetic as an institutional balance.
function q80ledgerTotals(rows,complete){
 if(!complete)return {complete:false,reason:'عدد القيود يتجاوز نطاق العرض؛ لا يمكن اعتماد إجماليات هذا الكشف.',totals:[]};
 const totals=new Map();
 for(const r of rows){
  if(r.state!=='posted')continue;
  if(!['YER','SAR','USD'].includes(r.currency)||!Object.hasOwn(q74ledgerKinds,r.kind)||!Number.isSafeInteger(r.amount)||r.amount<=0)return {complete:false,reason:'يوجد قيد معتمد غير صالح؛ راجع السجل قبل اعتماد الإجماليات.',totals:[]};
  const t=totals.get(r.currency)||{receipt:0,payment:0,budget:0};t[r.kind]+=r.amount;
  if(!Number.isSafeInteger(t[r.kind]))return {complete:false,reason:'تجاوز الإجمالي مجال الحساب الآمن.',totals:[]};
  totals.set(r.currency,t);
 }
 return {complete:true,reason:'',totals:[...totals]};
}
// Cursor-based reads with no fixed total-record ceiling. Do not claim a transactional snapshot.
async function q82ledgerBatch(sdk,root,cursor='',size=500){
 const col=sdk.collection(root,'staffLedger'),opts=[sdk.orderBy(sdk.documentId(),'asc'),sdk.limit(size)];
 if(cursor)opts.push(sdk.startAfter(cursor));
 const snap=await sdk.getDocsFromServer(sdk.query(col,...opts));
 const rows=snap.docs.map(x=>({...x.data(),id:x.id}));
 if(rows.length>size||rows.some((r,i)=>!x32id(r.id)||r.id<=(i?rows[i-1].id:cursor)))throw Error('تعذر متابعة تسلسل السجل المالي؛ حدّث الكشف');
 return {rows,cursor:rows.at(-1)?.id||cursor,complete:rows.length<size};
}
async function q74ledgerLoad(host,who){
 const {root,sdk}=await q74service(who,'finance'),first=await q82ledgerBatch(sdk,root);
 const auth=q74require(who,'finance');if(!host.isConnected)return;
 let complete=first.complete,cursor=first.cursor,rows=first.rows,busy=false;
 host.replaceChildren();q74text(host,'السجل المالي المؤسسي المشترك','h3');
 q74text(host,'القيود الجديدة مشتركة بين الأجهزة. الكشوف المحلية القديمة مستقلة، ولا تدخل في الإجماليات هنا.');
 const refresh=()=>q74ledgerLoad(host,who);q74button(host,'إضافة سند / بند موازنة',()=>q74ledgerForm(host,who,null,refresh));
 q74button(host,'تحديث السجل',refresh);
 const totalsHost=document.createElement('div'),listing=document.createElement('div'),navigation=document.createElement('div');navigation.className='tools';host.append(totalsHost,navigation,listing);let page=0;const size=100;
 const draw=()=>{if(!listing.isConnected)return;const current=q74require(who,'finance');rows.sort((a,b)=>String(b.date).localeCompare(String(a.date))||b.id.localeCompare(a.id));const pages=Math.max(1,Math.ceil(rows.length/size));page=Math.min(page,pages-1);navigation.replaceChildren();listing.replaceChildren();totalsHost.replaceChildren();
 const summary=q80ledgerTotals(rows,complete);q74text(totalsHost,summary.complete?'إجماليات القيود المعتمدة حسب العملة — حسب السجلات المقروءة':complete?summary.reason:'لم يكتمل تحميل السجل؛ حمّل الدفعات المتبقية لحساب الإجماليات.','h4');
 if(summary.complete)q74text(totalsHost,'حدّث السجل إذا أضيفت أو اعتُمدت قيود أثناء التحميل؛ القراءة المتتابعة ليست لقطة محاسبية لحظية.');
 for(const [currency,t] of summary.totals)q74text(totalsHost,currency+' | قبض '+f61fmt(t.receipt)+' | صرف '+f61fmt(t.payment)+' | صافي الحركة '+f61fmt(t.receipt-t.payment)+' | موازنة '+f61fmt(t.budget));
 q74text(navigation,'صفحة '+(page+1)+' من '+pages+' — '+rows.length+' قيد محمّل'+(complete?'':' (عرض جزئي)'));if(page>0)q74button(navigation,'السابق',()=>{page--;draw()});if(page+1<pages)q74button(navigation,'التالي',()=>{page++;draw()});
 if(!complete){const b=q74button(navigation,busy?'جارٍ تحميل الدفعة':'تحميل 500 قيد إضافي',async()=>{if(busy)return;busy=true;draw();try{const batch=await q82ledgerBatch(sdk,root,cursor);q74require(who,'finance');if(!listing.isConnected)return;rows.push(...batch.rows);cursor=batch.cursor;complete=batch.complete;page=0;}finally{busy=false;if(listing.isConnected)draw()}});b.disabled=busy;}
 for(const r of rows.slice(page*size,(page+1)*size)){
  const card=document.createElement('div');card.className='panel';listing.append(card);
  q74text(card,q74ledgerKinds[r.kind]+' — '+r.category+' — '+f61fmt(r.amount)+' '+r.currency,'b');
  q74text(card,r.date+' | '+q74ledgerStates[r.state]+' | مراجعة '+r.revision);if(r.reference)q74text(card,'المرجع: '+r.reference);if(r.note)q74text(card,r.note);
  if(r.state==='draft'){
   q74button(card,'تعديل',()=>q74ledgerForm(host,who,r,refresh));
   if(current.assistant)for(const [state,label] of [['posted','اعتماد'],['void','إلغاء المسودة']])q74button(card,label,async()=>{if(confirm(label+'؟ لا يمكن تعديل القيد بعد ذلك.')){await q74ledgerWrite(who,r.id,r,{},state);await refresh()}});
  }
  const audit=document.createElement('div');q74button(card,'سجل العملية',()=>q74ledgerAudit(audit,who,r.id));card.append(audit);
 }
 };draw();
}
const q74previousPanel=q74panel;
q74panel=function(host){
 q74previousPanel(host);
 const a=q74auth(),root=host.querySelector('[data-q74]');if(!a?.finance||!root)return;
 const ledger=document.createElement('div');q74button(root,'المالية المشتركة — القبض والصرف والموازنات',()=>q74ledgerLoad(ledger,a.who));root.append(ledger);
};

async function q74publishAreas(who){
 if(!confirm('نشر أسماء ومعرفات الحارات فقط للمديرين المساعدين؟'))return false;
 const {root,sdk}=await q74service(who,'owner');
 const source=db.areas.map(a=>({id:String(a.id),name:String(a.name||'').trim()}));
 if(source.length>500||source.some(a=>!x32id(a.id)||!a.name||a.name.length>120)||new Set(source.map(a=>a.id)).size!==source.length)throw Error('راجع سجل الحارات أو عددها قبل النشر.');
 if(new Set(source.map(a=>q86areaName(a.name))).size!==source.length)throw Error('توجد أسماء حارات متكررة؛ صحح الأسماء قبل النشر.');
 const prior=await sdk.getDocsFromServer(sdk.query(sdk.collection(root,'staffAreas'),sdk.limit(501)));q74require(who,'owner');
 if(prior.size>500)throw Error('السجل المشترك يتجاوز الحد؛ راجع الدعم.');
 const changes=new Map(source.map(a=>[a.id,{name:a.name,active:true}]));
 for(const x of prior.docs)if(!changes.has(x.id)&&x.data().active)changes.set(x.id,{name:x.data().name,active:false});
 for(const [id,row] of changes){q74require(who,'owner');await sdk.setDoc(sdk.doc(root,'staffAreas',id),{...row,updatedBy:who,updatedAt:sdk.serverTimestamp()})}
 return true;
}
function q74memberInput(v,areas,old){
 const role=v.role,name=String(v.name||'').trim(),roles=[role,...['accountant','researcher','delegate'].filter(k=>k!==role&&v['role_'+k]==='yes')],field=['researcher','delegate'].includes(role);
 const areaId=field?String(v.areaId||''):'',start=String(v.start||''),end=String(v.end||'');
 const day=s=>/^20\d{2}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
 if(!name||name.length>120||roles.includes('assistant')||!q74roles({role,roles}).length||!day(start)||!day(end)||end<start||
 (field&&(!areaId||(!areas.some(a=>a.id===areaId)&&areaId!==old?.areaId))))throw Error('تحقق من الدور والحارة والاسم والتواريخ.');
 const operationMode=v.mode;if(!['active','stopped','limited'].includes(operationMode)||operationMode==='limited'&&!field)throw Error('حالة غير صالحة.');
 const draftLimit=field?Number(v.draftLimit||0):0;if(!Number.isInteger(draftLimit)||draftLimit<0||draftLimit>10000)throw Error('حد المسودات غير صالح.');
 return {name,role,roles,areaId,operationMode,active:operationMode==='active',start,end,draftLimit,permissions:Object.fromEntries(['exchange','progress','probe'].map(k=>[k,field&&v['cap_'+k]==='yes']))};
}
async function q74memberSave(who,id,old,v){
 const {root,sdk}=await q74service(who,'assistant'),user=cloud663user;
 if(id===who||!id||id.length>128||id.includes('/')||v.roles.includes('assistant'))throw Error('هذا الحساب خارج صلاحيات التفويض.');
 const provider=new cloud663sdk.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
 await cloud663sdk.reauthenticateWithPopup(user,provider);await user.getIdToken(true);q74require(who,'assistant');
 const ref=sdk.doc(root,'members',id);
 await sdk.runTransaction(gov664db,async tx=>{
  q74require(who,'assistant');const snap=await tx.get(ref);
  if(snap.exists()!==!!old||old&&snap.data().revision!==old.revision)throw Error('تغير الحساب؛ أعد تحديث القائمة.');
  if(old&&q74roles(snap.data()).includes('assistant'))throw Error('تعديل المدير المساعد من المدير العام فقط.');
  const {start,end,...fields}=v,revision=(old?.revision||0)+1;
  tx.set(ref,{...fields,pinResetRevision:old?.pinResetRevision||0,startsAt:sdk.Timestamp.fromMillis(Date.parse(start+'T00:00:00+03:00')),endsAt:sdk.Timestamp.fromMillis(Date.parse(end+'T00:00:00+03:00')+86400000),revision,updatedAt:sdk.serverTimestamp(),updatedBy:who});
  tx.set(sdk.doc(root,'accountAudit',id+'_'+revision),{memberUid:id,revision,action:old?'update':'create',actor:who,at:sdk.serverTimestamp()});
 });q74require(who,'assistant');
}
function q74memberForm(host,who,old,request,areas){
 const prior=host.querySelector('[data-q74memberform]');if(prior)prior.remove();
 const form=document.createElement('form');form.dataset.q74memberform='1';form.className='a702form';
 form.innerHTML='<h3>إعداد حساب موظف</h3><label>الاسم<input name="name" maxlength="120" required></label><label>الدور الأساسي<select name="role"><option value="accountant">محاسب</option><option value="researcher">باحث</option><option value="delegate">مندوب</option></select></label><fieldset><legend>أدوار إضافية</legend><label><input type="checkbox" name="role_accountant" value="yes">محاسب</label><label><input type="checkbox" name="role_researcher" value="yes">باحث</label><label><input type="checkbox" name="role_delegate" value="yes">مندوب</label></fieldset><label>الحارة<select name="areaId"><option value="">اختر الحارة</option></select></label><label>بداية الصلاحية<input type="date" name="start" required></label><label>نهاية الصلاحية<input type="date" name="end" required></label><label>الحالة<select name="mode"><option value="active">نشط</option><option value="stopped">موقوف</option><option value="limited">مقيد</option></select></label><label>حد المسودات<input type="number" name="draftLimit" min="0" max="10000" value="0"></label><fieldset><legend>الصلاحيات الميدانية</legend><label><input type="checkbox" name="cap_exchange" value="yes" checked>تبادل البيانات والتكليفات</label><label><input type="checkbox" name="cap_progress" value="yes" checked>تقارير الإنجاز</label><label><input type="checkbox" name="cap_probe" value="yes" checked>فحص الاتصال</label></fieldset><button type="submit" class="primary">حفظ الحساب</button><button type="button" data-cancel>إلغاء</button><p role="status"></p>';
 const e=form.elements;e.name.value=old?.name||request?.name||'';e.role.value=old?.role||'researcher';
 const opts=areas.slice();if(old?.areaId&&!opts.some(a=>a.id===old.areaId))opts.push({id:old.areaId,name:'الحارة السابقة (تحتاج مطابقة)'});
 for(const a of opts){const opt=document.createElement('option');opt.value=a.id;opt.textContent=a.name;e.areaId.append(opt)}
 if(!areas.length)q74text(form,'لم تنشر الإدارة دليل الحارات بعد. يمكن اعتماد محاسب أو الإبقاء على حارة الحساب الحالية.');
 if(old){e.areaId.value=old.areaId||'';for(const role of q74roles(old))if(role!==old.role&&e['role_'+role])e['role_'+role].checked=true;for(const k of ['exchange','progress','probe'])e['cap_'+k].checked=perm676has(old,k);e.mode.value=old.operationMode||(old.active?'active':'stopped');e.draftLimit.value=old.draftLimit||0}
 const date=new Date(Date.now()+10800000).toISOString().slice(0,10);
 e.start.value=old?mem665day(old.startsAt):date;e.end.value=old?mem665day(old.endsAt,true):new Date(Date.parse(date+'T00:00:00Z')+29*86400000).toISOString().slice(0,10);
 form.querySelector('[data-cancel]').onclick=()=>form.remove();
 form.onsubmit=async event=>{event.preventDefault();const b=form.querySelector('[type=submit]'),p=form.querySelector('[role=status]');if(b.disabled)return;b.disabled=true;
 try{const v=q74memberInput(Object.fromEntries(new FormData(form)),areas,old);await q74memberSave(who,old?.uid||request?.uid,old,v);form.remove();await q74adminLoad(host,who)}catch(err){p.textContent=String(err.message||err)}finally{b.disabled=false}};
 host.prepend(form);
}
async function q74followup(host,who,rows){
 const {root,sdk}=await q74service(who,'assistant');
 const prev=host.querySelector('[data-q74followup]');if(prev)prev.remove();
 const section=document.createElement('section');section.dataset.q74followup='1';section.className='panel';host.append(section);q74text(section,'متابعة المراسلات والتكليفات','h3');
 const targets=q74fieldTargets(rows),sel=document.createElement('select');section.append(sel);
 for(const m of targets){const o=document.createElement('option');o.value=m.uid;o.textContent=m.name;sel.append(o)}
 const result=document.createElement('div');section.append(result);
 const load=async()=>{
  const m=targets.find(x=>x.uid===sel.value);if(!m)return;
  const {root,sdk}=await q74service(who,'assistant');
  const [msgs,tasks]=await Promise.all([sdk.getDocsFromServer(sdk.query(sdk.collection(root,'correspondence',m.uid,'areas',m.areaId,'messages'),sdk.limit(100))),sdk.getDocsFromServer(sdk.query(sdk.collection(root,'assignments',m.uid,'areas',m.areaId,'items'),sdk.limit(100)))]);
  q74require(who,'assistant');if(!result.isConnected||sel.value!==m.uid)return;result.replaceChildren();
  q74text(result,'المراسلات ('+msgs.size+')','h4');
  for(const doc of msgs.docs){const d=doc.data(),card=document.createElement('div');card.className='panel';result.append(card);q74text(card,d.subject,'b');q74text(card,d.body);q74text(card,d.direction==='toAdmin'?'وارد من المندوب':'صادر من الإدارة');
   if(d.direction==='toAdmin'&&d.readAt===null)q74button(card,'تأكيد القراءة',async()=>{await q74service(who,'assistant');await sdk.runTransaction(gov664db,async tx=>{q74require(who,'assistant');const current=await tx.get(doc.ref);if(current.exists()&&current.data().readAt===null&&current.data().direction==='toAdmin')tx.set(doc.ref,{...current.data(),readAt:sdk.serverTimestamp()})});await load()})}
  q74text(result,'التكليفات ('+tasks.size+')','h4');for(const x of tasks.docs){const d=x.data();q74text(result,d.title+' — '+(task696states[d.state]||d.state));if(d.progress)q74text(result,d.progress)}
  if(msgs.size>=100||tasks.size>=100)q74text(result,'تظهر أول 100 نتيجة؛ قد تكون القائمة جزئية.');
 };
 q74button(section,'عرض',load);if(targets.length)await load();
}
const q74portalWithLedger=q74panel;
q74panel=function(host){
 q74portalWithLedger(host);const a=q74auth(),root=host.querySelector('[data-q74]');
 if(a?.owner&&root)q74button(root,'نشر دليل الحارات للمديرين المساعدين',async()=>{if(await q74publishAreas(a.who))root.querySelector('[data-q74status]').textContent='تم نشر دليل الحارات.'});
};

/* V6.5.87: read-only area identity lookup, never aliases or rewrites a dataset. */
function q85areaLookup(areas,code){
 const id=String(code||'').trim();if(!x32id(id))throw Error('أدخل رمز الحارة كاملاً كما يظهر على جهاز المندوب.');
 return areas.filter(a=>a.id===id).map(a=>({id:a.id,name:String(a.name||'')}));
}
function q85areaDiagnostic(host,who){
 q74require(who,'owner');
 const section=document.createElement('section');section.className='panel';section.dataset.q85area='1';host.append(section);
 q74text(section,'مطابقة رمز الحارة','h3');
 q74text(section,'انسخ رمز الحارة من شاشة المندوب. تطابق الاسم وحده لا يثبت الهوية؛ لا تغير بيانات الأسر أو تنشئ حارة بديلة من هنا.');
 const form=document.createElement('form');const label=document.createElement('label');label.textContent='رمز الحارة على جهاز المندوب';
 const input=document.createElement('input');input.dir='ltr';input.required=true;input.maxLength=100;input.autocomplete='off';label.append(input);form.append(label);
 const submit=document.createElement('button');submit.type='submit';submit.textContent='البحث في حارات الإدارة';form.append(submit);const status=document.createElement('p');status.setAttribute('role','status');form.append(status);section.append(form);
 form.onsubmit=e=>{e.preventDefault();try{q74require(who,'owner');const rows=q85areaLookup(db.areas,input.value);status.textContent=rows.length===1?'الحارة موجودة: '+rows[0].name+' | '+rows[0].id+' — إذا كانت هي التكليف الصحيح، اختر هذا الرمز تحديدًا من حساب المندوب واحفظ الصلاحيات.':rows.length>1?'تكرار معرّف الحارة؛ يلزم مراجعة قاعدة الإدارة.':'المعرّف غير موجود في قاعدة الإدارة الحالية. لا تنشئ حارة بديلة أو تستبدل بيانات المندوب. راجع النسخة الأصلية أو الدعم لاسترداد البيانات.'}catch(err){status.textContent=String(err.message||err)}};
}
const q85previousPortal=q74panel;
q74panel=function(host){
 q85previousPortal(host);const a=q74auth(),root=host.querySelector('[data-q74]');
 if(a?.owner&&root&&!root.querySelector('[data-q85area]')){const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent='تشخيص متقدم للدعم الفني';details.append(summary);root.append(details);q85areaDiagnostic(details,a.who);}
};

/* Withdraw institutional access without deleting the external identity or audit. */
async function q91unlink(who,member){
 if(!confirm('إلغاء اعتماد بريد «'+member.name+'»؟ يتوقف وصول الحساب للمؤسسة، ولا تُحذف الأسر أو الأعمال. يمكن للإدارة إعادة تفعيله بالبريد نفسه.'))return;
 const {root,sdk}=await q74service(who,'owner'),user=cloud663user;
 if(member.uid===who||!['delegate','researcher'].includes(member.role))throw Error('لا يمكن إلغاء هذا الحساب.');
 const provider=new cloud663sdk.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
 await cloud663sdk.reauthenticateWithPopup(user,provider);await user.getIdToken(true);q74require(who,'owner');
 const ref=sdk.doc(root,'members',member.uid);
 await sdk.runTransaction(gov664db,async tx=>{
  q74require(who,'owner');const snap=await tx.get(ref);
  if(!snap.exists()||snap.data().revision!==member.revision||!['delegate','researcher'].includes(snap.data().role))throw Error('تغير الحساب؛ حدّث القائمة.');
  const d=snap.data(),revision=d.revision+1;
  tx.set(ref,{...d,active:false,operationMode:'stopped',revision,updatedAt:sdk.serverTimestamp(),updatedBy:who});
  tx.set(sdk.doc(root,'accountAudit',member.uid+'_'+revision),{memberUid:member.uid,revision,action:'update',actor:who,at:sdk.serverTimestamp()});
 });
 q74require(who,'owner');await mem665load();toast('أُلغي اعتماد البريد. يمكن إعادة التفعيل بالبريد نفسه.');
}
