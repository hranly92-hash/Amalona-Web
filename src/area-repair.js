/* V6.5.88 — names for people; identifiers and verified hashes for the system.
 * Same-set relinking is retained. An explicit full refresh downloads every
 * current administration batch before replacing active records. */
const q86name=s=>q86areaName(s).toLocaleLowerCase('ar');
const q86hash=h=>typeof h==='string'&&/^[A-Za-z0-9+/]{43}=$/.test(h);
function q86map(value,from,to){
 if(Array.isArray(value))return value.map(v=>q86map(v,from,to));
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,['area','areaId','sourceArea','targetArea','fromArea','toArea'].includes(k)&&v===from?to:q86map(v,from,to)]));
 return value;
}
// Only verified allocations and tasks may be relinked. Never rewrite an encrypted outbox.
function q88aux(d,from,to){
 const aid={campaigns:clone(d.campaigns),stock:clone(d.stock)},work=clone(a36tasks(d));
 if(!a33validateScope(aid,from)||work.some(t=>!a36validate(t,from))||new Set(work.map(t=>t.id)).size!==work.length)throw Error('توجد حصص أو تكليفات غير مؤكدة أو خارج نطاق الحارة.');
 const mapped=q86map(aid,from,to);
 for(const c of mapped.campaigns){
  for(const key of ['quotas','plans']){
   const obj=c.aid33[key]||{};
   if(from!==to&&Object.hasOwn(obj,from)){obj[to]=obj[from];delete obj[from]}
  }
 }
 if(!a33validateScope(mapped,to))throw Error('تعذر التحقق من حصص الحارة بعد المطابقة.');
 return {...mapped,work:q86map(work,from,to)};
}
function q88auxHash(aux){
 const sort=rows=>rows.slice().sort((a,b)=>String(a.id).localeCompare(String(b.id)));
 return direct64Hash({campaigns:sort(aux.campaigns).map(c=>({...c,deliveries:sort(c.deliveries)})),stock:sort(aux.stock),work:sort(aux.work)});
}
function q86candidate(d,g){
 const old=d.exchange32?.field?.area,next=g?.area,field=d.exchange32?.field,local=d.areas.find(a=>a.id===old);
 if(!g||!['delegate','researcher'].includes(g.role)||!x32id(old)||!x32id(next)||old===next||!field?.direct64||!local||!q86name(local.name)||local.name.length>120)throw Error('لا تتوفر مطابقة آمنة لهذه المساحة.');
 if(d.families.length>1000||d.families.some(f=>!x32id(f.id)||f.area!==old)||new Set(d.families.map(f=>f.id)).size!==d.families.length)throw Error('توجد أسر منقولة أو سجلات تتطلب مراجعة الإدارة.');
 if(d.access701drafts?.length)throw Error('توجد مسودات أسر محلية غير مدمجة؛ لم تتغير البيانات.');
 if(d.exchange32?.dispatches?.length||d.cloud673outbox?.length||d.directExchange64?.outbox?.length)throw Error('توجد حزم إرسال محفوظة لم تُرسل بعد؛ يلزم مراجعة الإدارة. لم تتغير البيانات.');
 if(d.directExchange64?.history?.some(h=>h.status!=='confirmed'))throw Error('توجد عمليات مرسلة بانتظار تأكيد الدمج؛ يلزم مراجعة الإدارة. لم تتغير البيانات.');
 if(a33deltas(d).length)throw Error('توجد عمليات صرف أو مرتجعات محلية لم تُطابق مع الإدارة؛ لم تتغير البيانات.');
 q88aux(d,old,next);
 if(d.areas.filter(a=>a.id===old).length!==1||d.areas.filter(a=>a.id===next).length>1)throw Error('تكرار في تعريف الحارة؛ يلزم مراجعة الإدارة.');
 const target=d.areas.find(a=>a.id===next);
 if(target&&q86name(target.name)!==q86name(local.name))throw Error('اسم الحارة الجديدة لا يطابق الحارة السابقة.');
 return {oldArea:old,newArea:next,name:local.name,count:d.families.length};
}
async function q86fingerprint(d){return direct64Hash(d.families.map(f=>f.id).sort())}
async function q86plan(d,g,approval){
 const c=q86candidate(d,g);
 if(approval.state!=='approved'||approval.oldArea!==c.oldArea||approval.newArea!==c.newArea||q86name(approval.name)!==q86name(c.name)||approval.count!==c.count||approval.fingerprint!==await q86fingerprint(d)||!Array.isArray(approval.rows)||approval.rows.length!==c.count)throw Error('الموافقة لا تطابق البيانات الحالية؛ أعد إرسال الطلب.');
 const rows=new Map(approval.rows.map(r=>[r.id,r]));if(rows.size!==c.count)throw Error('تكرار في بيانات المطابقة.');
 const baselines=Object.create(null),legacy=Object.create(null);
 for(const f of d.families){
  const r=rows.get(f.id),b=x32bundle(d,f.id),base=d.directExchange64?.baseline?.[f.id],actual=await direct64Hash(b);
  if(!r||!Number.isSafeInteger(r.revision)||r.revision<1||!q86hash(r.oldHash)||!q86hash(r.hash)||typeof r.legacyHash!=='string'||r.legacyHash.length>100||base?.needsRefresh||(actual!==r.oldHash&&base?.hash!==r.oldHash))throw Error('توجد أسرة تغيرت في الإدارة أو لم تتطابق مع الأصل. لم تُستبدل أي سجلات.');
  if(actual===r.oldHash&&await direct64Hash(q86map(b,c.oldArea,c.newArea))!==r.hash)throw Error('تعذر التحقق من تطابق السجل بعد الربط.');
  baselines[f.id]={revision:r.revision,hash:r.hash};legacy[f.id]=r.legacyHash;
 }
 const aux=q88aux(d,c.oldArea,c.newArea);
 if(aux.campaigns.length||aux.stock.length||aux.work.length){
  if(!q86hash(approval.auxHash)||await q88auxHash(aux)!==approval.auxHash)throw Error('المساعدات أو التكليفات لا تطابق سجل الإدارة؛ لم تُستبدل البيانات.');
 }
 const next=clone(d);
 next.campaigns=aux.campaigns;next.stock=aux.stock;if(Object.hasOwn(d,'work36')||aux.work.length)next.work36=aux.work;
 for(const k of ['families','requests','cycles','staff','logs'])next[k]=q86map(next[k],c.oldArea,c.newArea);
 next.areas=next.areas.filter(a=>a.id!==c.oldArea);if(!next.areas.some(a=>a.id===c.newArea))next.areas.push({...clone(d.areas.find(a=>a.id===c.oldArea)),id:c.newArea});
 const field=next.exchange32.field;field.area=c.newArea;field.id='direct64-'+c.newArea;field.base=legacy;
 direct64ensure(next).baseline=baselines;
 if(!access701scope(g,next)||next.families.length!==d.families.length)throw Error('فشل التحقق النهائي من نطاق البيانات.');
 return next;
}
let q86busy=false;
async function q86reauth(){
 const user=cloud663user;if(!user||!navigator.onLine)throw Error('يلزم الاتصال بحساب Google.');
 const p=new cloud663sdk.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await cloud663sdk.reauthenticateWithPopup(user,p);await user.getIdToken(true);
 if(cloud663user?.uid!==user.uid)throw Error('تغير الحساب.');return user.uid;
}
async function q86member(){
 if(q72fault||access705local()||access701state()!=='scope'||access705entry?.kind!=='institutional'||cloud663user?.uid!==access705entry.uid||access701cache.bound!==access705entry.uid)throw Error('تحقق من الحساب المرتبط بالمساحة.');
 const id=access705entry.id,who=await q86reauth(),root=await gov664connect(),sdk=gov664sdk,snap=await sdk.getDocFromServer(sdk.doc(root,'members',who));
 if(access705entry.id!==id||cloud663user?.uid!==who||!snap.exists())throw Error('لم يتم تأكيد الحساب.');
 const member=snap.data();if(mem665state(member)!=='نشط'||!['delegate','researcher'].includes(member.role))throw Error('الحساب غير نشط.');
 access701record(who,member,false);
 const grant=access701cache.grant;
 if(!access701fresh||grant?.uid!==who||access701policy(grant)!=='active'||access701state()!=='scope')throw Error('تغيرت حالة الحساب؛ أعد التحقق.');
 return {who,id,root,sdk,member,grant};
}
function q86message(message){const p=document.getElementById('access701message');if(p)p.textContent=message}
async function q86request(){
 if(q86busy)return;q86busy=true;
 try{
  const a=await q86member(),c=q86candidate(db,a.grant),fingerprint=await q86fingerprint(db),ref=a.sdk.doc(a.root,'areaRepairs',a.who),snap=await a.sdk.getDocFromServer(ref),r=snap.exists()?snap.data():null;
  if(access705entry.id!==a.id||cloud663user?.uid!==a.who||access701state()!=='scope')throw Error('تغير الحساب.');
  if(r&&r.oldArea===c.oldArea&&r.newArea===c.newArea&&r.fingerprint===fingerprint&&r.memberRevision===a.member.revision){
   if(r.state==='approved'&&Date.now()-(r.approvedAt?.toMillis?.()||0)<86400000){q86applyForm();return}
   if(r.state==='pending'){q86message('أُرسل طلب مطابقة حارة «'+c.name+'» إلى الإدارة. بعد الموافقة اضغط الزر نفسه.');return}
  }
  if(!confirm('إرسال طلب مطابقة حارة «'+c.name+'» للإدارة؟ لا تُرسل بيانات الأسر في الطلب.'))return;
  await a.sdk.setDoc(ref,{...c,fingerprint,nonce:crypto.randomUUID(),memberRevision:a.member.revision,state:'pending',requestedAt:a.sdk.serverTimestamp()});
  q86message('تم إرسال الطلب. بعد موافقة المدير اضغط طلب إصلاح الارتباط مرة أخرى.');
 }finally{q86busy=false}
}
function q86applyForm(){
 const host=document.getElementById('access701controls');if(!host||host.querySelector('#q86apply'))return;
 const f=document.createElement('form');f.id='q86apply';f.className='a702form';
 f.innerHTML='<p>وافقت الإدارة على المطابقة. أدخل رمز الدخول المعتاد وكلمة مرور لحفظ نسخة استرداد مشفرة داخل الجهاز.</p><label>رمز الدخول<input name="pin" type="password" inputmode="numeric" maxlength="6" required></label><label>كلمة مرور النسخة (12 حرفًا على الأقل)<input name="password" type="password" minlength="12" required></label><label>تأكيد كلمة مرور النسخة<input name="repeat" type="password" minlength="12" required></label><button type="submit" class="primary">إصلاح الارتباط</button>';
 f.onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(f));void access701handle(()=>q86apply(v))};host.append(f);
}
async function q86apply(v){
 if(q86busy)return;q86busy=true;
 try{
  if(v.password!==v.repeat||String(v.password||'').length<12)throw Error('أكّد كلمة مرور النسخة المشفرة (12 حرفًا على الأقل).');
  const a=await q86member(),prior=db,stamp=JSON.stringify(prior),pin=access701cache.pin;
  if(!pin||pin.uid!==a.who||Date.now()<(access701cache.retryAt||0))throw Error('يلزم رمز الدخول الأصلي أو مراجعة الإدارة.');
  if(await access701hash(access701normalizePin(v.pin),pin.salt)!==pin.hash){
   const n=(access701cache.attempts||0)+1;access701saveCache({...access701cache,attempts:n>=5?0:n,retryAt:n>=5?Date.now()+300000:0});throw Error('رمز الدخول غير صحيح.');
  }
  const ref=a.sdk.doc(a.root,'areaRepairs',a.who),snap=await a.sdk.getDocFromServer(ref),r=snap.data();
  if(!snap.exists()||r.memberRevision!==a.member.revision||!r.approvedAt||Date.now()-r.approvedAt.toMillis()>=86400000||Date.now()<r.approvedAt.toMillis())throw Error('الموافقة غير صالحة أو منتهية.');
  if(r.mode==='refresh'&&!confirm('استقبال كشف الإدارة كاملًا؟ تُحفظ جميع بياناتك السابقة وتعديلاتك غير المدمجة في نسخة استرداد مشفرة، ولا تُدمج تلقائيًا في الكشف الجديد.'))return;
  const next=r.mode==='refresh'?await q91fetchRefresh(prior,a,r):await q86plan(prior,a.grant,r);
  next.q86RecoveryBackup=await backup675seal(JSON.stringify({format:'amalona-database-backup-v1',created:now(),database:prior}),v.password);
  // Recheck the assignment after all asynchronous hashing and encryption.
  const latest=await a.sdk.getDocFromServer(a.sdk.doc(a.root,'members',a.who)),approved=await a.sdk.getDocFromServer(ref);
  if(!latest.exists()||latest.data().revision!==r.memberRevision||mem665state(latest.data())!=='نشط'||latest.data().areaId!==r.newArea||!approved.exists()||approved.data().nonce!==r.nonce||approved.data().state!=='approved'||access705entry.id!==a.id||cloud663user?.uid!==a.who||access701cache.pin!==pin||access701state()!=='scope'||db!==prior||JSON.stringify(db)!==stamp||!access701scope(access701cache.grant,next))throw Error('تغيرت الصلاحية أو البيانات أثناء المعالجة.');
  access701saveCache({...access701cache,attempts:0,retryAt:0});
  // PIN was verified. Permit only this synchronous scoped save, then relock.
  access701unlocked=a.who;access701lastUse=Date.now();
  try{x32save(next)}finally{access701unlocked=''}
  await direct64flush();access701screen(true);
  if(r.mode==='refresh')toast('تم حفظ كشف الإدارة الكامل ونسخة الاسترداد. أعد تأكيد الاستلام من الوارد عند الحاجة.');
 }finally{access701unlocked='';q86busy=false}
}
const q86previousScreen=access701screen;
access701screen=function(force=false){const result=q86previousScreen(force),gate=document.getElementById('access701gate'),host=gate?.querySelector('#access701controls');
 if(!gate?.hidden&&gate?.dataset.state==='scope'&&!q72fault&&host&&q84scopeReason(access701cache.grant,db)==='different-area'&&!host.querySelector('#q86request')){
  const b=document.createElement('button');b.id='q86request';b.type='button';b.textContent='طلب إصلاح ارتباط الحارة';b.onclick=()=>access701handle(q86request);host.append(b);
 }return result;
};
async function q86approve(who,uid,r){
 const {root,sdk}=await q74service(who,'owner');await q86reauth();q74require(who,'owner');
 const d=db,stamp=JSON.stringify(d),matches=d.areas.filter(a=>q86name(a.name)===q86name(r.name));
 if(matches.length!==1||matches[0].id!==r.newArea||d.areas.some(a=>a.id===r.oldArea))throw Error('اسم الحارة غير فريد أو الحارة الأصلية موجودة؛ راجع التكليف دون دمج.');
 const rows=await direct64revisions(clone(d),r.newArea);
 if(rows.length!==r.count||await direct64Hash(rows.map(x=>x.familyId).sort())!==r.fingerprint)throw Error('تغيرت مجموعة الأسر. استخدم «اعتماد وإرسال كشف الإدارة المحدث» بدل المطابقة دون استبدال.');
 const auxHash=await q88auxHash({...a33scope(d,r.newArea),work:a36scope(d,r.newArea)});
 const proof=[];for(const row of rows){const old=q86map(row.bundle,r.newArea,r.oldArea);proof.push({id:row.familyId,revision:row.revision,hash:await direct64Hash(row.bundle),oldHash:await direct64Hash(old),legacyHash:await x32hash(row.bundle)})}
 if(!confirm('اعتماد إصلاح ارتباط حارة «'+r.name+'»؟ تطابق اسم الحارة ومعرفات '+rows.length+' أسرة. لن يتغير تكليف المندوب.'))return;
 const ref=sdk.doc(root,'areaRepairs',uid),m=sdk.doc(root,'members',uid);
 await sdk.runTransaction(gov664db,async tx=>{q74require(who,'owner');const current=await tx.get(ref),member=await tx.get(m);if(!current.exists()||current.data().state!=='pending'||current.data().nonce!==r.nonce||!member.exists()||member.data().revision!==r.memberRevision||member.data().areaId!==r.newArea||mem665state(member.data())!=='نشط'||db!==d||JSON.stringify(db)!==stamp)throw Error('تغير الطلب أو بيانات الإدارة؛ أعد تحميل الطلب.');tx.set(ref,{...current.data(),state:'approved',rows:proof,auxHash,approvedBy:who,approvedAt:sdk.serverTimestamp()})});
}
async function q86ownerList(host,who){
 const {root,sdk}=await q74service(who,'owner'),snap=await sdk.getDocsFromServer(sdk.query(sdk.collection(root,'areaRepairs'),sdk.where('state','==','pending'),sdk.limit(100)));q74require(who,'owner');if(!host.isConnected)return;
 host.replaceChildren();const pending=snap.docs.filter(x=>x.data().state==='pending');q74text(host,'طلبات مطابقة الحارات: '+pending.length,'h3');
 for(const doc of pending){const r=doc.data(),member=await sdk.getDocFromServer(sdk.doc(root,'members',doc.id));q74require(who,'owner');if(!host.isConnected)return;
  const card=document.createElement('section');card.className='panel';host.append(card);q74text(card,member.data()?.name||'مندوب','b');q74text(card,'الحارة: '+r.name+' • '+r.count+' أسرة');
  q74button(card,'مطابقة دون استبدال الأسر',async()=>{await q86approve(who,doc.id,r);await q86ownerList(host,who)});
  const refresh=q74button(card,'اعتماد وإرسال كشف الإدارة المحدث',async()=>{await q91approveRefresh(who,doc.id,r);await q86ownerList(host,who)});refresh.classList.add('primary');
 }
 if(snap.size>=100)q74text(host,'قد توجد طلبات أخرى خارج أول 100 نتيجة.');
}
const q86previousPortal=q74panel;
q74panel=function(host){q86previousPortal(host);const a=q74auth(),root=host.querySelector('[data-q74]');if(a?.owner&&root){const diagnostic=root.querySelector('[data-q85area]');if(diagnostic)diagnostic.closest('details')?.remove();const list=document.createElement('div');q74button(root,'طلبات إصلاح ارتباط الحارات',()=>q86ownerList(list,a.who));root.append(list)}};
const q86previousMount=access707mount;
access707mount=function(){q86previousMount();const host=document.getElementById('access707settings');if(host&&access701state()==='active'&&db.q86RecoveryBackup&&!host.querySelector('#q86backup')){const b=q74button(host,'حفظ نسخة ما قبل إصلاح الارتباط',()=>download('amalona-before-area-repair.amalonabackup',db.q86RecoveryBackup,'application/octet-stream'));b.id='q86backup'}};

/* V6.5.90: simpler recovery UX. Read-only status tracking never grants access.
 * Approval, PIN verification, record proof and encrypted backup stay mandatory. */
function q90repairStatus(r,c,fingerprint,at=Date.now()){
 if(!r||r.oldArea!==c.oldArea||r.newArea!==c.newArea||q86name(r.name)!==q86name(c.name)||r.count!==c.count||r.fingerprint!==fingerprint)return 'none';
 if(r.state==='pending')return 'pending';
 const approved=r.approvedAt?.toMillis?.();
 return r.state==='approved'&&Number.isFinite(approved)&&approved<=at&&at-approved<86400000?'approved':'none'
}
let q90lastKey='',q90last=0,q90busy=false,q90count=0,q90ownerUid='';
function q90memberKey(){
 const who=cloud663user?.uid,g=access701cache.grant,e=access705entry;
 return !q72fault&&who&&e?.kind==='institutional'&&e.uid===who&&access701cache.bound===who&&g?.uid===who&&access701fresh&&access701policy(g)==='active'&&access701state()==='scope'&&q84scopeReason(g,db)==='different-area'?who+':'+e.id+':'+g.area:''
}
function q90ownerKey(){const a=q74auth();return a?.owner?a.who+':'+access705entry?.id:''}
function q90banner(){
 const owner=q90ownerKey(),main=document.querySelector('main'),old=document.getElementById('q90repairBanner');
 if(!owner||owner!==q90ownerUid||!q90count||!main){old?.remove();return}
 if(old?.isConnected){old.querySelector('button').textContent='طلبات إصلاح الارتباط ('+q90count+(q90count===100?'+':'')+')';return}
 const box=document.createElement('section');box.id='q90repairBanner';box.className='panel';box.style.cssText='margin-bottom:10px;border-inline-start:4px solid #a91d63';
 q74text(box,'يوجد طلب من المندوبين يحتاج مراجعتك.','b');
 const button=q74button(box,'طلبات إصلاح الارتباط ('+q90count+(q90count===100?'+':'')+')',()=>q90openOwner(owner));
 button.classList.add('primary');main.prepend(box)
}
async function q90openOwner(key){
 if(q90ownerKey()!==key)throw Error('تحقق من صلاحية المدير.');
 if(document.getElementById('q90repairDialog'))return;
 const who=cloud663user.uid,dialog=document.createElement('dialog');dialog.id='q90repairDialog';dialog.style.cssText='padding:16px;max-width:min(92vw,550px)';
 dialog.dataset.owner=key;dialog.addEventListener('close',()=>dialog.remove());
 q74button(dialog,'إغلاق',()=>dialog.close());const list=document.createElement('div');list.dataset.q74='1';const status=q74text(list,'');status.dataset.q74status='1';
 const rows=document.createElement('div');list.append(rows);dialog.append(list);document.body.append(dialog);dialog.showModal();
 try{await q86ownerList(rows,who)}catch(e){status.textContent=String(e.message||e)}
}
async function q90poll(force=false){
 if(document.hidden||!navigator.onLine||q90busy||q86busy||access705switching)return;
 const member=q90memberKey(),owner=q90ownerKey(),key=member?'m:'+member:owner?'o:'+owner:'';
 if(!key){q90lastKey='';q90count=0;q90ownerUid='';q90banner();return}
 if(!force&&key===q90lastKey&&Date.now()-q90last<(member?15000:60000))return;
 q90lastKey=key;q90last=Date.now();q90busy=true;
 try{
  const who=cloud663user.uid,root=await gov664connect(),sdk=gov664sdk;
  if(member){
   if(q90memberKey()!==member)return;
   const c=q86candidate(db,access701cache.grant),fingerprint=await q86fingerprint(db);
   const snap=await sdk.getDocFromServer(sdk.doc(root,'areaRepairs',who));
   if(q90memberKey()!==member||q86busy)return;
   const host=document.querySelector('#access701gate #access701controls');if(!host)return;
   let line=host.querySelector('#q90repairStatus');if(!line){line=document.createElement('p');line.id='q90repairStatus';line.setAttribute('role','status');line.className='sub';host.prepend(line)}
   const status=q90repairStatus(snap.exists()?snap.data():null,c,fingerprint);
   const request=host.querySelector('#q86request');
   if(request){request.textContent=status==='none'?'تحقق من بريدي وأرسل طلب المطابقة':'متابعة طلب المطابقة';request.hidden=status==='approved'}
   line.textContent=status==='pending'?'تم إرسال الطلب إلى المدير. ستظهر الموافقة هنا تلقائيًا.':status==='approved'?'تمت موافقة المدير. أكمل التحقق بالرمز لحفظ بياناتك وفتح الحساب.':'بياناتك محفوظة. أرسل طلب المطابقة مرة واحدة.';
   if(status==='approved')q86applyForm();else host.querySelector('#q86apply')?.remove();
  }else if(owner&&q90ownerKey()===owner){
   const snap=await sdk.getDocsFromServer(sdk.query(sdk.collection(root,'areaRepairs'),sdk.where('state','==','pending'),sdk.limit(100)));
   if(q90ownerKey()!==owner)return;
   q90ownerUid=owner;q90count=snap.docs.filter(d=>d.data().state==='pending').length;q90banner()
  }
 }catch(e){/* Existing manual recovery remains available; never unlock on network failure. */}
 finally{q90busy=false}
}
const q90previousScreen=access701screen;
access701screen=function(force=false){
 const result=q90previousScreen(force),key=q90ownerKey(),dialog=document.getElementById('q90repairDialog');
 if(dialog&&dialog.dataset.owner!==key)dialog.close();
 q90banner();if(!q86busy)void q90poll();
 return result
};
const q90previousRender=render;
render=function(...args){const result=q90previousRender(...args);q90banner();return result};
window.addEventListener('online',()=>void q90poll(true));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void q90poll(true)});
setInterval(()=>void q90poll(),15000);

/* Full refresh: all server-approved batches, one scoped write, encrypted recovery. */
function q91validApproval(d,g,r){
 const c=q86candidate(d,g);
 if(r?.mode!=='refresh'||r.state!=='approved'||r.oldArea!==c.oldArea||r.newArea!==c.newArea||q86name(r.name)!==q86name(c.name)||r.count!==c.count||
 !x32id(r.nonce)||!x32id(r.approvedBy)||!Array.isArray(r.rows)||r.rows.length!==0||
 !Array.isArray(r.operations)||r.operations.length<3||r.operations.length>1002||new Set(r.operations).size!==r.operations.length||r.operations.some(x=>!x32id(x))||
 !Number.isSafeInteger(r.refreshCount)||r.refreshCount<0||r.refreshCount>1000)throw Error('موافقة تحديث الحارة غير صالحة.');
 return c;
}
async function q91buildRefresh(d,g,r,items){
 const c=q91validApproval(d,g,r);
 if(r.fingerprint!==await q86fingerprint(d)||!Array.isArray(items)||items.length!==r.operations.length||
 items.some((x,i)=>x.id!==r.operations[i]||!(/^[a-f0-9]{64}$/).test(x.digest)||x.payload?.protocol!==4||x.payload.area!==c.newArea||x.payload.repairNonce!==r.nonce))throw Error('دفعات التحديث غير كاملة أو غير مطابقة.');
 const snapshots=items.filter(x=>x.payload.kind==='snapshot'),aid=items.filter(x=>x.payload.kind==='aid-allocation'),work=items.filter(x=>x.payload.kind==='work-allocation');
 if(!snapshots.length||aid.length!==1||work.length!==1||snapshots.length+2!==items.length)throw Error('لم يكتمل كشف الإدارة.');
 const p=snapshots[0].payload;
 if(!Number.isInteger(p.year)||!Array.isArray(p.years)||!p.years.includes(String(p.year))||p.years.some(y=>typeof y!=='string'||!/^20[0-9]{2}$/.test(y))||
 !Array.isArray(p.areas)||p.areas.length>5000||p.areas.some(a=>!x32id(a?.id)||typeof a.name!=='string'||!a.name.trim()||a.name.length>300)||new Set(p.areas.map(a=>a.id)).size!==p.areas.length||
 q86name(p.areaName)!==q86name(c.name)||!p.areas.some(a=>a.id===c.newArea&&q86name(a.name)===q86name(c.name)))throw Error('تعريف الحارة المرسل غير مطابق.');
 const header=JSON.stringify([p.year,p.years,p.areas,p.areaName]);
 if(snapshots.some(x=>{const v=x.payload;return !Array.isArray(v.records)||v.records.length>1000||JSON.stringify([v.year,v.years,v.areas,v.areaName])!==header}))throw Error('تغيرت بيانات الحارة بين الدفعات.');
 const rows=snapshots.flatMap(x=>x.payload.records);
 if(rows.length!==r.refreshCount||new Set(rows.map(x=>x.familyId)).size!==rows.length)throw Error('عدد الأسر أو معرفاتها في كشف الإدارة غير مكتمل.');
 let next=blank();next.settings=clone(d.settings);if(d.workspace705)next.workspace705=clone(d.workspace705);
 next.year=p.year;next.areas=clone(p.areas);next.cycles=Object.fromEntries(p.years.map(y=>[y,{year:Number(y),started:today(),tasks:{}}]));
 for(const row of rows){
  if(!x32id(row.familyId)||row.bundle?.family?.id!==row.familyId||row.bundle.family.area!==c.newArea||!Number.isSafeInteger(row.revision)||row.revision<1)throw Error('سجل أسرة خارج الكشف المعتمد.');
  x32checkBundle(row.bundle,next);
 }
 const plan=direct64DB.receive(next,c.newArea,rows.map(x=>x.bundle));
 if(plan.conflicts.length||plan.next.families.length!==r.refreshCount)throw Error('تعارض في كشف الإدارة؛ لم تتغير بياناتك.');
 next=plan.next;next.seq=Math.max(1000,...next.families.map(f=>f.number));
 const field={id:'direct64-'+c.newArea,area:c.newArea,base:{},created:now(),exported:false,direct64:true};x32meta(next).field=field;
 const state=direct64ensure(next);
 for(const row of rows){state.baseline[row.familyId]={revision:row.revision,hash:await direct64Hash(row.bundle)};field.base[row.familyId]=await x32hash(row.bundle)}
 next=direct64Aid.receive(next,c.newArea,aid[0].payload.aid);next=direct64Work.receive(next,c.newArea,work[0].payload.work);
 for(const x of items)direct64ensure(next).received[x.id]=x.digest;
 const at=r.approvedAt?.toMillis?.();if(!Number.isFinite(at))throw Error('توقيت الموافقة غير صالح.');
 next.q91refreshCutoff={area:c.newArea,at};
 if(!access701scope(g,next))throw Error('تعذر تأكيد نطاق الكشف الجديد.');
 return next;
}
async function q91fetchRefresh(prior,a,r){
 q91validApproval(prior,a.grant,r);
 const guard=()=>{
  if(cloud663user?.uid!==a.who||access705entry?.id!==a.id||access701cache.grant?.uid!==a.who||access701cache.grant?.area!==r.newArea||access701state()!=='scope'||!access701fresh||access701policy(access701cache.grant)!=='active'||!navigator.onLine)throw Error('تغيرت صلاحية الاستقبال.');
 };
 const items=[];
 for(const id of r.operations){
  guard();const meta={operationId:id,direction:'toMember',sender:r.approvedBy,member:a.who,area:r.newArea,recipient:a.who};
  const prepared=await direct64Transport.fetchPrepared(a.sdk,a.root,meta,guard),payload=await direct64Transport.open(prepared,a.who);
  items.push({id,digest:prepared.digest,payload});
 }
 guard();return q91buildRefresh(prior,a.grant,r,items);
}
async function q91approveRefresh(who,uid,r){
 const {root,sdk}=await q74service(who,'owner');await q86reauth();q74require(who,'owner');
 const matches=db.areas.filter(a=>q86name(a.name)===q86name(r.name));
 if(matches.length!==1||matches[0].id!==r.newArea||db.areas.some(a=>a.id===r.oldArea))throw Error('اسم الحارة غير فريد أو الحارة الأصلية ما زالت موجودة؛ راجع التكليف.');
 const ref=sdk.doc(root,'areaRepairs',uid),m=sdk.doc(root,'members',uid);
 const [request,member]=await Promise.all([sdk.getDocFromServer(ref),sdk.getDocFromServer(m)]);
 if(!request.exists()||request.data().state!=='pending'||request.data().nonce!==r.nonce||!member.exists()||member.data().revision!==r.memberRevision||member.data().areaId!==r.newArea||mem665state(member.data())!=='نشط'||!perm676has(member.data(),'exchange'))throw Error('تغير الطلب أو صلاحية المندوب.');
 if(!confirm('إرسال كشف حارة «'+r.name+'» الحالي كاملًا، دون اشتراط تطابق العدد القديم؟ سيحفظ المندوب نسخة استرداد قبل التحديث.'))return;
 await mem665load();q74require(who,'owner');
 if(direct64busy)throw Error('توجد عملية تبادل جارية؛ أعد المحاولة.');
 direct64busy=true;
 try{
  const target=mem665rows.find(x=>x.uid===uid&&x.areaId===r.newArea&&x.revision===r.memberRevision);
  if(!target)throw Error('لم يتم تأكيد حساب المندوب.');
  const result=await direct64send(target,false,r.nonce);
  if(!result||!Array.isArray(result.operations)||result.operations.length<3||result.operations.length>1002)throw Error('لم يكتمل إرسال كشف الإدارة.');
  await sdk.runTransaction(gov664db,async tx=>{
   q74require(who,'owner');const current=await tx.get(ref),latest=await tx.get(m);
   if(!current.exists()||current.data().state!=='pending'||current.data().nonce!==r.nonce||!latest.exists()||latest.data().revision!==r.memberRevision||latest.data().areaId!==r.newArea||mem665state(latest.data())!=='نشط'||!perm676has(latest.data(),'exchange'))throw Error('تغير الطلب أو الصلاحية أثناء الإرسال.');
   tx.set(ref,{...current.data(),state:'approved',mode:'refresh',rows:[],operations:result.operations,refreshCount:result.refreshCount,approvedBy:who,approvedAt:sdk.serverTimestamp()});
  });
  toast('تم إرسال كشف الحارة واعتماد التحديث.');
 }finally{direct64busy=false}
}
