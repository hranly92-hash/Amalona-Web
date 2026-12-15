
/* V6.5.64 direct exchange integration candidate. Institutional mode only.
 * Requires independently tested production rules, automatic device key provisioning,
 * and verified multi-device ownership/legacy migration before release. */
const direct64Core=directRecordExchange(),direct64Transport=directTransport(),direct64DB=directDatabase({
 bundle:x32bundle,validate:(b,d)=>!!x32checkBundle(b,d),copy:clone,normalize:norm,now
});
let direct64busy=false,direct64ownerAccount=null;
async function direct64loadOwner(who){
 const root=await gov664connect(),sdk=gov664sdk,snap=await sdk.getDocFromServer(sdk.doc(root,'exchangeKeys','owner'));
 if(cloud663user?.uid!==who||!snap.exists()||!x32id(snap.data().uid))throw Error('تعذر تحديد حساب الإدارة المعتمد');
 direct64ownerAccount={who,uid:snap.data().uid};return direct64ownerAccount.uid
}
function direct64ownerUid(who){return direct64ownerAccount?.who===who?direct64ownerAccount.uid:null}
function direct64state(d){
 return d.directExchange64??={revisions:{},baseline:{},outbox:[],receipts:{},received:{},history:[]}
}
function direct64ensure(d){
 const m=direct64state(d);for(const k of ['revisions','baseline','receipts','received'])m[k]??={};for(const k of ['outbox','history'])m[k]??=[];return m
}
const direct64Hash=field691digest;
function direct64scope(m,who,send){
 if(access705local()||!['active','onboard'].includes(access701state())||cloud663user?.uid!==who||!navigator.onLine)throw Error('تحقق من الاتصال والحساب المعتمد');
 const owner=mem665owner(),member=parcel672member(),grant=access701cache.grant;
 if(owner){
  if(db.exchange32?.field||!mem665rows.some(x=>x.uid===m.member&&x.areaId===m.area&&mem665state(x)==='نشط'&&perm676has(x,'exchange'))||
    (send?m.direction!=='toMember'||m.sender!==who:m.direction!=='toAdmin'||m.sender!==m.member)||m.recipient!==(send?m.member:who))throw Error('الحارة أو الحساب غير مخول');
 }else if(!member||member.uid!==m.member||member.areaId!==m.area||grant?.area!==m.area||
  (send?m.direction!=='toAdmin'||m.sender!==who:m.direction!=='toMember'||m.recipient!==who)||
  (send?m.recipient!==direct64ownerUid(who):m.sender!==direct64ownerUid(who)))throw Error('الحارة أو الحساب غير مخول');
}
function direct64save(next,prior){
 if(db!==prior)throw Error('تغيرت البيانات؛ أعد المحاولة');
 x32save(next)
}
async function direct64flush(){
 if(window.AmalonaWeb?.finishWrites&&!await window.AmalonaWeb.finishWrites())throw Error('لم يكتمل حفظ العملية على الجهاز');
}
async function direct64key(who,m){
 const root=await gov664connect(),sdk=gov664sdk,slot=m.recipient===m.member?m.member:'owner';
 const snap=await sdk.getDocFromServer(sdk.doc(root,'exchangeKeys',slot));
 if(cloud663user?.uid!==who||!snap.exists()||snap.data().uid!==m.recipient)throw Error('لم يتهيأ التبادل الآمن للحساب المستلم');
 return crypto.subtle.importKey('spki',x32un(snap.data().pub),{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt'])
}
async function direct64revisions(d,area){
 const state=direct64ensure(d),rows=[];
 for(const bundle of direct64DB.snapshot(d,area)){
  const id=bundle.family.id,hash=await direct64Hash(bundle),previous=state.revisions[id];
  const revision=previous?previous.revision+(previous.hash===hash?0:1):1;
  if(!Number.isSafeInteger(revision)||revision<1)throw Error('رقم مراجعة غير صالح');
  state.revisions[id]={revision,hash};rows.push({familyId:id,revision,bundle});
 }
 return rows
}
function direct64metaFor(t,direction,who){
 return {operationId:crypto.randomUUID(),direction,sender:who,member:t.uid,area:t.areaId,recipient:direction==='toMember'?t.uid:direct64ownerUid(who)}
}
async function direct64send(t){
 const who=cloud663user?.uid,owner=mem665owner();if(!owner)await direct64loadOwner(who);const m=direct64metaFor(t,owner?'toMember':'toAdmin',who);
 direct64scope(m,who,true);
 const prior=db,stamp=JSON.stringify(prior),next=clone(prior),state=direct64ensure(next);
 let payload;
 if(owner){
  const records=await direct64revisions(next,m.area);
  if(records.length>1000)throw Error('تحتاج هذه الحارة إلى إرسال مجزأ؛ لم تُرسل البيانات');
  payload={protocol:4,kind:'snapshot',year:next.year,area:m.area,areaName:areaName(m.area),years:Object.keys(next.cycles),records};
 }else{
  if(next.families.some(f=>f.area!==m.area))throw Error('توجد حركة نقل بين الحارات تحتاج معالجة؛ لم تُستبعد سجلاتك');
  if(a33deltas(next).length||a36tasks(next).some(t=>!a36open(t)))throw Error('توجد بيانات صرف أو تكليفات محلية تحتاج مسار ترحيل؛ لم تُحذف');
  const changes=[];
  for(const b of direct64DB.snapshot(next,m.area)){
   const id=b.family.id,hash=await direct64Hash(b),base=state.baseline[id];
   if(base?.hash===hash)continue;
   if(!base&&Object.hasOwn(next.exchange32?.field?.base||{},id))throw Error('استقبل أحدث بيانات الحارة مرة واحدة لتثبيت مراجعة هذا السجل؛ لا يلزم أصل تسليم');
   changes.push({familyId:id,baseRevision:base?.revision||0,bundle:b})
  }
  if(!changes.length){toast('لا توجد تعديلات جديدة للإرسال');return true}
  if(changes.length>100)throw Error('تحتاج التحديثات إلى تقسيم آمن؛ لم تُحذف أو تُرسل جزئيًا');
  payload={protocol:4,operationId:m.operationId,sender:who,area:m.area,changes};
  direct64Core.validateOperation(payload,{uid:who,area:m.area,active:true,exchange:true},b=>!!x32checkBundle(b,next))
 }
 const pub=await direct64key(who,m),prepared=await direct64Transport.prepare(m,payload,pub);
 direct64scope(m,who,true);
 if(db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت البيانات أثناء تجهيز الإرسال');
 state.outbox.push(prepared);direct64save(next,prior);await direct64flush();
 await direct64retry(prepared);return true
}
async function direct64retry(p){
 const m=p.meta,who=cloud663user?.uid;if(!mem665owner())await direct64loadOwner(who);direct64scope(m,who,true);
 const root=await gov664connect(),sdk=gov664sdk;
 await direct64Transport.upload(sdk,gov664db,root,p,meta=>direct64scope(meta,who,true));
 direct64scope(m,who,true);
 const prior=db,next=clone(prior),state=direct64ensure(next);
 if(!state.outbox.some(q=>q.meta.operationId===m.operationId&&q.digest===p.digest))throw Error('تغير الصادر أثناء الإرسال');
 state.outbox=state.outbox.filter(q=>q.meta.operationId!==m.operationId);state.history.unshift({id:m.operationId,area:m.area,direction:m.direction,digest:p.digest,date:now()});
 direct64save(next,prior);await direct64flush();toast('تم تأكيد الإرسال إلى الخادم');render()
}
async function direct64ack(m,digest){
 const who=cloud663user?.uid;direct64scope(m,who,false);
 const root=await gov664connect(),sdk=gov664sdk,p=sdk.doc(root,'directExchange',m.member,'areas',m.area,'operations',m.operationId,'receipts',m.direction==='toMember'?'received':'merged');
 await sdk.runTransaction(gov664db,async tx=>{
  const snap=await tx.get(p);direct64scope(m,who,false);
  if(snap.exists()){if(snap.data().digest!==digest)throw Error('تعارض تأكيد الاستلام');return}
  tx.set(p,{digest,actor:who,createdAt:sdk.serverTimestamp()})
 })
}
async function direct64snapshotReceive(payload,m,digest){
 if(payload?.protocol!==4||payload.kind!=='snapshot'||payload.area!==m.area||!Array.isArray(payload.records)||payload.records.length>1000||
  !Number.isInteger(payload.year)||typeof payload.areaName!=='string'||!Array.isArray(payload.years)||!payload.years.includes(String(payload.year))||
  payload.years.some(y=>typeof y!=='string'||!/^20[0-9]{2}$/.test(y)))throw Error('بيانات الحارة غير صالحة');
 const prior=db,stamp=JSON.stringify(prior),next=clone(prior),state=direct64ensure(next);
 if(state.received[m.operationId]){if(state.received[m.operationId]!==digest)throw Error('تعارض العملية');await direct64ack(m,digest);return}
 if(!next.exchange32?.field&&!access701empty(next))throw Error('مساحة العمل ليست فارغة');
 if(!next.areas.some(x=>x.id===m.area))next.areas.push({id:m.area,name:payload.areaName});
 for(const y of payload.years)next.cycles[y]??={year:Number(y),started:today(),tasks:{}};
 next.year=payload.year;
 const incoming=[],baseline=new Map(),seen=new Set(),preserved=[];
 for(const row of payload.records){
  const b=row.bundle,id=row.familyId;
  if(!x32id(id)||seen.has(id)||b?.family?.id!==id||b.family.area!==m.area||!Number.isSafeInteger(row.revision)||row.revision<1)throw Error('مراجعة سجل غير صالحة');
  seen.add(id);x32checkBundle(b,next);
  const h=await direct64Hash(b),old=next.families.find(f=>f.id===id),base=state.baseline[id];
  if(base&&(row.revision<base.revision||row.revision===base.revision&&base.hash!==h))throw Error('وصلت مراجعة أقدم أو متعارضة');
  if(old){
   const current=x32bundle(next,id),currentHash=await direct64Hash(current);
   if(currentHash===h){baseline.set(id,current)}
   else if(base?.hash===currentHash){baseline.set(id,current)}
   else if(base?.hash===h||!base&&next.exchange32?.field?.base?.[id]===await x32hash(b)){
    state.baseline[id]={revision:row.revision,hash:h};preserved.push(id);continue
   }else throw Error('توجد تعديلات محلية متعارضة؛ لم تُستبدل بياناتك');
  }
  state.baseline[id]={revision:row.revision,hash:h};incoming.push(b)
 }
 const plan=direct64DB.receive(next,m.area,incoming,baseline);
 if(plan.conflicts.length)throw Error('توجد سجلات متعارضة؛ لم تُستبدل بيانات الحارة');
 const result=plan.next,state2=direct64ensure(result);
 const field=x32meta(result).field??{id:'direct64-'+m.area,area:m.area,base:{},created:now(),exported:false};
 if(field.area!==m.area)throw Error('الحارة غير مطابقة');
 x32meta(result).field=field;field.direct64=true;state2.received[m.operationId]=digest;
 direct64scope(m,cloud663user?.uid,false);
 if(db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت البيانات أثناء الاستقبال');
 access701installing=true;try{direct64save(result,prior)}finally{access701installing=false}
 await direct64flush();await direct64ack(m,digest);access701screen(true);toast('تم حفظ بيانات الحارة'+(preserved.length?' مع الحفاظ على تعديلاتك المحلية':''))
}
async function direct64merge(payload,m,digest){
 const prior=db,stamp=JSON.stringify(prior),next=clone(prior),state=direct64ensure(next),key=m.sender+':'+m.operationId;
 if(state.receipts[key]){if(state.receipts[key].digest!==digest)throw Error('تعارض معرف العملية');await direct64ack(m,digest);return}
 if(payload?.operationId!==m.operationId||payload.sender!==m.sender||payload.area!==m.area)throw Error('هوية التحديث غير مطابقة');
 const rows=await direct64revisions(next,m.area),current=new Map(rows.map(x=>[x.familyId,x]));
 // Include other areas for cross-area ID collision and duplicate detection, without sending them.
 for(const f of next.families)if(f.area!==m.area)current.set(f.id,{familyId:f.id,revision:1,bundle:x32bundle(next,f.id)});
 const op=direct64Core.planMerge(payload,{uid:m.sender,area:m.area,active:true,exchange:true},current,null,b=>!!x32checkBundle(b,next),(w,map)=>{
 const f=w.bundle.family;return [...map.values()].some(x=>x.familyId!==w.familyId&&((f.doc&&norm(f.doc)===norm(x.bundle.family.doc))||(f.phone&&norm(f.phone)===norm(x.bundle.family.phone)&&norm(f.name)===norm(x.bundle.family.name))))
 });
 if(op.status!=='ready')throw Error('توجد '+op.conflicts.length+' تعارضات في السجلات؛ لم يتم استبدال بيانات الإدارة');
 if(!confirm('دمج '+op.writes.length+' سجلًا في بيانات الحارة؟'))return;
 const base=new Map(op.writes.map(w=>[w.familyId,current.get(w.familyId)?.bundle||null]));
 const applied=direct64DB.apply(next,m.area,op.writes,base,{id:m.operationId,sender:m.sender,digest});
 await direct64revisions(applied.next,m.area);
 direct64scope(m,cloud663user?.uid,false);
 if(db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت البيانات أثناء الدمج');
 direct64save(applied.next,prior);await direct64flush();await direct64ack(m,digest);toast('تم دمج التحديثات بنجاح');render()
}
async function direct64open(m){
 const who=cloud663user?.uid;if(!mem665owner())await direct64loadOwner(who);direct64scope(m,who,false);
 const root=await gov664connect(),sdk=gov664sdk,p=await direct64Transport.fetchPrepared(sdk,root,m,meta=>direct64scope(meta,who,false));
 const local=await auto688local(who,false),payload=await direct64Transport.open(p,local.privateKey,who);
 direct64scope(m,who,false);
 if(m.direction==='toMember')await direct64snapshotReceive(payload,m,p.digest);else await direct64merge(payload,m,p.digest)
}
async function direct64inbox(t){
 const who=cloud663user?.uid,owner=mem665owner(),direction=owner?'toAdmin':'toMember',root=await gov664connect(),sdk=gov664sdk;
 const snap=await sdk.getDocsFromServer(sdk.query(sdk.collection(root,'directExchange',t.uid,'areas',t.areaId,'operations'),sdk.where('direction','==',direction),sdk.limit(100)));
 const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
 modal(owner?'التحديثات الواردة':'بيانات الحارة الواردة','<p class="sub">التبادل المباشر — دون أصل تسليم.</p>'+(rows.length?table(['التاريخ','الإجراء'],rows.map((x,i)=>[esc(x.createdAt?.toDate?.().toLocaleString('ar')||'—'),'<button type="button" data-direct64row="'+i+'">استقبال</button>'])):'<p>لا توجد بيانات واردة.</p>')+(rows.length===100?'<p class="notice">القائمة جزئية.</p>':''));
 document.querySelectorAll('[data-direct64row]').forEach(btn=>btn.onclick=()=>direct64run(async()=>{
 const row=rows[Number(btn.dataset.direct64row)],m={operationId:row.id,direction,sender:row.sender,member:t.uid,area:t.areaId,recipient:who};
 close();await direct64open(m)
 }))
}
function direct64run(fn){return access701handle(async()=>{if(direct64busy)throw Error('توجد عملية جارية');direct64busy=true;try{await fn()}finally{direct64busy=false}})}
async function direct64menu(kind){
 if(!navigator.onLine)throw Error('اتصل بالإنترنت؛ بياناتك محفوظة محليًا');
 await hub668refresh();
 const owner=mem665owner(),m=parcel672member(),targets=owner?parcel672targets():m?[m]:[];
 if(!targets.length)throw Error('لا يوجد حساب أو حارة معتمدة');
 if(kind==='outbox'){
 const rows=(db.directExchange64?.outbox||[]).filter(p=>p.meta.sender===cloud663user?.uid);
 modal('الصادر','<p>العمليات المحفوظة محليًا: '+rows.length+'</p>'+rows.map((p,i)=>'<button type="button" data-direct64retry="'+i+'">إعادة إرسال '+esc(areaName(p.meta.area))+'</button>').join(''));
 document.querySelectorAll('[data-direct64retry]').forEach(b=>b.onclick=()=>direct64run(async()=>{close();await direct64retry(rows[Number(b.dataset.direct64retry)])}));return
 }
 if(kind==='receive'&&!owner){await direct64inbox(m);return}
 if(kind==='send'&&!owner){if(confirm('إرسال التعديلات إلى الإدارة؟'))await direct64send(m);return}
 modal(kind==='send'?'إرسال بيانات الحارة':'التحديثات الواردة',field('المندوب والحارة',select('target',targets.map(t=>[t.uid,t.name+' — '+areaName(t.areaId)]),targets[0].uid,true),true),async v=>{
 const target=targets.find(x=>x.uid===v.target);if(!target)throw Error('اختر المندوب');
 if(kind==='send')return direct64send(target);
 close();await direct64inbox(target);return false
 },kind==='send'?'إرسال':'عرض الوارد')
}
function direct64UI(){
 return panel('<h2>تبادل البيانات المباشر — اختبار</h2><p class="notice">مرشح تطوير غير معتمد للنشر العام.</p><div class="simple686grid">'+['send','receive','outbox'].map((k,i)=>'<button type="button" data-direct64action="'+k+'">'+['إرسال البيانات','استقبال البيانات','الصادر'][i]+'</button>').join('')+'</div>')
}
// Candidate entry only: no replacement of existing live screens yet.
// This makes the browser integration testable without switching production accounts.
const direct64oldExchange=exchange;
exchange=function(){return direct64oldExchange()+(!access705local()&&cloud663user?direct64UI():'')};
document.addEventListener('click',e=>{const b=e.target.closest('[data-direct64action]');if(!b)return;direct64run(()=>direct64menu(b.dataset.direct64action))});
