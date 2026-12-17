
/* V6.5.64 direct exchange integration candidate. Institutional mode only.
 * Requires independently tested production rules, verified account-based routing,
 * and verified multi-device ownership/legacy migration before release. */
const direct64Core=directRecordExchange(),direct64Transport=directTransport(),direct64DB=directDatabase({
 bundle:x32bundle,validate:(b,d)=>!!x32checkBundle(b,d),copy:clone,normalize:norm,now,
 allowMove:(b,area,current)=>direct64Core.validMove(b,area)&&b.requests.some(r=>!current.requests.some(x=>x.id===r.id)&&r.kind==='move'&&r.state==='approved'&&r.area===area&&r.before?.area===area&&r.data?.area===b.family.area&&r.reason?.trim())
});
const direct64Aid=directAid({copy:clone,scope:a33scope,validateScope:a33validateScope,mergeAid:a33mergeAid,validId:x32id});
const direct64Work=directWork({copy:clone,scope:a36scope,validate:a36validate,history:field685taskHistory});
let direct64busy=false;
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
    (send?m.direction!=='toMember'||m.sender!==who:m.direction!=='toAdmin'||m.sender!==m.member)||m.recipient!==(send?m.member:'owner'))throw Error('الحارة أو الحساب غير مخول');
 }else if(!member||member.uid!==m.member||member.areaId!==m.area||grant?.area!==m.area||
  (send?m.direction!=='toAdmin'||m.sender!==who:m.direction!=='toMember'||m.recipient!==who)||
  (send?m.recipient!=='owner':m.sender===who))throw Error('الحارة أو الحساب غير مخول');
}
function direct64save(next,prior){
 if(db!==prior)throw Error('تغيرت البيانات؛ أعد المحاولة');
 x32save(next)
}
async function direct64flush(){
 if(window.AmalonaWeb?.finishWrites&&!await window.AmalonaWeb.finishWrites())throw Error('لم يكتمل حفظ العملية على الجهاز');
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
 return {operationId:crypto.randomUUID(),direction,sender:who,member:t.uid,area:t.areaId,recipient:direction==='toMember'?t.uid:'owner'}
}
async function direct64send(t,resumed=false,repairNonce=''){
 const who=cloud663user?.uid,owner=mem665owner(),direction=owner?'toMember':'toAdmin';
 const makeMeta=()=>direct64metaFor(t,direction,who),m=makeMeta();
 direct64scope(m,who,true);
 if(repairNonce&&(!owner||!x32id(repairNonce)))throw Error('معرّف تحديث الحارة غير صالح');
 if(!owner)await direct64status();
 const prior=db,stamp=JSON.stringify(prior),next=clone(prior),state=direct64ensure(next);
 const pending=state.outbox.filter(p=>p.meta.sender===who&&p.meta.member===m.member&&p.meta.area===m.area&&p.meta.direction===direction);
 if(pending.length){
  if(resumed)throw Error('لا تزال عمليات معلقة؛ أعد المحاولة من الصادر');
  for(const p of pending)await direct64retry(p);
  if(!owner||repairNonce)return direct64send(t,true,repairNonce);
  toast('تم استئناف الإرسال المعلق. أرسل التعديلات الجديدة عند الحاجة');return true
 }
 let prepared,refreshCount=0;
 const repairTag=repairNonce?{repairNonce}:{};
 if(owner){
  const records=await direct64revisions(next,m.area);refreshCount=records.length;
  if(repairNonce&&refreshCount>1000)throw Error('تجاوز عدد الأسر حد تحديث الحارة الآمن');
  prepared=await direct64Transport.prepareBatches(records,100,makeMeta,(_meta,group)=>({protocol:4,kind:'snapshot',year:next.year,area:m.area,areaName:areaName(m.area),areas:next.areas.map(a=>({id:a.id,name:a.name})),years:Object.keys(next.cycles),records:group,...repairTag}));
  const aid=a33scope(next,m.area);
  prepared.push(await direct64Transport.prepare(makeMeta(),{protocol:4,kind:'aid-allocation',area:m.area,aid,...repairTag}));
  prepared.push(await direct64Transport.prepare(makeMeta(),{protocol:4,kind:'work-allocation',area:m.area,work:a36scope(next,m.area),...repairTag}));
 }else{
  const moved=next.families.filter(f=>f.area!==m.area);
  if(moved.some(f=>!direct64Core.validMove(x32bundle(next,f.id),m.area)||!state.baseline[f.id]&&!Object.hasOwn(next.exchange32?.field?.base||{},f.id)))throw Error('توجد حركة خارج نطاق الحارة تحتاج مراجعة؛ لم تُستبعد سجلاتك');
  const work=a36scope(next,m.area).filter(t=>t.events?.length);
  const changes=[],waiting=new Set(state.history.filter(h=>h.sender===who&&h.status!=='confirmed').flatMap(h=>(h.submitted||[]).map(x=>x.familyId)));
  for(const b of next.families.map(f=>x32bundle(next,f.id))){
   const id=b.family.id,hash=await direct64Hash(b),base=state.baseline[id];
   if(base?.hash===hash||waiting.has(id))continue;
   if(base?.needsRefresh)throw Error('استقبل بيانات الإدارة المحدثة أولًا؛ يوجد سجل يحتاج مطابقة الرقم أو البيانات');
   const fresh=!base&&b.requests.some(r=>r.kind==='new'&&r.area===m.area&&r.state==='approved')&&!Object.hasOwn(next.exchange32?.field?.base||{},id);
   changes.push({familyId:id,baseRevision:base?base.revision:(fresh?0:null),bundle:b})
  }
  const aid=a33deltas(next);
  if(!changes.length&&!aid.length&&!work.length){toast(waiting.size?'توجد تحديثات بانتظار اعتماد الإدارة':resumed?'تم إرسال العمليات المعلقة؛ لا توجد تعديلات أخرى':'لا توجد تحديثات أسر أو إنجازات محلية جديدة. التكليفات الإلكترونية تُحدّث عند حفظها.');return true}
  prepared=changes.length?await direct64Transport.prepareBatches(changes,100,makeMeta,(meta,group)=>{
   const payload={protocol:4,operationId:meta.operationId,sender:who,area:m.area,changes:group};
   direct64Core.validateOperation(payload,{uid:who,area:m.area,active:true,exchange:true},b=>!!x32checkBundle(b,next));return payload
  }):[];
  if(aid.length)prepared.push(...await direct64Transport.prepareBatches(aid,100,makeMeta,(meta,deltas)=>({protocol:4,kind:'aid-delivery',operationId:meta.operationId,sender:who,area:m.area,deltas})));
  if(work.length)prepared.push(...await direct64Transport.prepareBatches(work,100,makeMeta,(meta,rows)=>({protocol:4,kind:'work-progress',operationId:meta.operationId,sender:who,area:m.area,work:rows})));
 }
 direct64scope(m,who,true);
 if(db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت البيانات أثناء تجهيز الإرسال');
 state.outbox.push(...prepared);direct64save(next,prior);await direct64flush();
 let sent=0;
 for(const p of prepared){
  try{await direct64retry(p);sent++}
  catch(e){throw Error('تم إرسال '+sent+' من '+prepared.length+' عمليات. الباقي محفوظ في الصادر للاستئناف. '+String(e.message||e))}
 }
 toast(owner?'تم إرسال جميع البيانات إلى الخادم':'تم إرسال تحديثات الحارة المتاحة إلى الخادم، ولا يشترط وجود تكليف');return repairNonce?{operations:prepared.map(p=>p.meta.operationId),refreshCount}:true
}
async function direct64retry(p){
 const m=p.meta,who=cloud663user?.uid;direct64scope(m,who,true);
 const root=await gov664connect(),sdk=gov664sdk;
 await direct64Transport.upload(sdk,gov664db,root,p,meta=>direct64scope(meta,who,true));
 direct64scope(m,who,true);
 const prior=db,stamp=JSON.stringify(prior),next=clone(prior),state=direct64ensure(next);
 const payload=await direct64Transport.open(p,m.recipient),submitted=[];
 if(m.direction==='toAdmin'&&Array.isArray(payload.changes)){
  for(const ch of payload.changes)submitted.push({familyId:ch.familyId,hash:await direct64Hash(ch.bundle),number:ch.bundle.family.number,area:ch.bundle.family.area});
 }
 if(db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت البيانات أثناء تأكيد الإرسال');
 if(!state.outbox.some(q=>q.meta.operationId===m.operationId&&q.digest===p.digest))throw Error('تغير الصادر أثناء الإرسال');
 state.outbox=state.outbox.filter(q=>q.meta.operationId!==m.operationId);state.history.unshift({id:m.operationId,area:m.area,direction:m.direction,member:m.member,sender:m.sender,digest:p.digest,date:now(),status:'sent',...(submitted.length?{submitted}:{})});
 direct64save(next,prior);await direct64flush();toast('تم تأكيد الإرسال إلى الخادم');render()
}
function direct64device(){
 const key=access705storageKey('amalona.direct64.device');
 let device=localStorage.getItem(key);
 if(!device){device=crypto.randomUUID();localStorage.setItem(key,device);}
 if(!x32id(device))throw Error('تعذر تحديد جهاز الدمج');
 return device
}
async function direct64claim(m,digest){
 const who=cloud663user?.uid,device=direct64device();
 direct64scope(m,who,false);
 if(!mem665owner())throw Error('الدمج للإدارة فقط');
 const root=await gov664connect(),sdk=gov664sdk;
 const claim=sdk.doc(root,'directExchange',m.member,'areas',m.area,'operations',m.operationId,'receipts','claim');
 const merged=sdk.doc(root,'directExchange',m.member,'areas',m.area,'operations',m.operationId,'receipts','merged');
 return sdk.runTransaction(gov664db,async tx=>{
  const [c,r]=await Promise.all([tx.get(claim),tx.get(merged)]);
  direct64scope(m,who,false);
  if(r.exists()){
   if(r.data().digest!==digest)throw Error('تعارض تأكيد الدمج');
   return 'merged'
  }
  if(c.exists()){
   if(c.data().digest!==digest||c.data().device!==device)throw Error('بدأ دمج هذا التحديث على جهاز إداري آخر؛ استكمل العملية على ذلك الجهاز');
   return 'claimed'
  }
  tx.set(claim,{digest,actor:who,device,createdAt:sdk.serverTimestamp()});
  return 'claimed'
 })
}
async function direct64ack(m,digest){
 const who=cloud663user?.uid;direct64scope(m,who,false);
 const root=await gov664connect(),sdk=gov664sdk,owner=mem665owner();
 const p=sdk.doc(root,'directExchange',m.member,'areas',m.area,'operations',m.operationId,'receipts',m.direction==='toMember'?'received':'merged');
 await sdk.runTransaction(gov664db,async tx=>{
  const snap=await tx.get(p);direct64scope(m,who,false);
  if(snap.exists()){if(snap.data().digest!==digest)throw Error('تعارض تأكيد الاستلام');return}
  const results=owner?db.directExchange64?.receipts?.[m.sender+':'+m.operationId]?.results:undefined;
  tx.set(p,{digest,actor:who,...(owner?{device:direct64device()}:{}),...(Array.isArray(results)?{results}:{}),createdAt:sdk.serverTimestamp()})
 })
}
async function direct64snapshotReceive(payload,m,digest){
 if(payload?.protocol!==4||payload.kind!=='snapshot'||payload.area!==m.area||!Array.isArray(payload.records)||payload.records.length>1000||
  !Number.isInteger(payload.year)||typeof payload.areaName!=='string'||!Array.isArray(payload.years)||!payload.years.includes(String(payload.year))||
  payload.years.some(y=>typeof y!=='string'||!/^20[0-9]{2}$/.test(y)))throw Error('بيانات الحارة غير صالحة');
 const prior=db,stamp=JSON.stringify(prior),next=clone(prior),state=direct64ensure(next);
 if(state.received[m.operationId]){if(state.received[m.operationId]!==digest)throw Error('تعارض العملية');await direct64ack(m,digest);return}
 if(!next.exchange32?.field&&!access701empty(next))throw Error('مساحة العمل ليست فارغة');
 if(payload.areas!==undefined){
  if(!Array.isArray(payload.areas)||payload.areas.length>5000||payload.areas.some(a=>!x32id(a?.id)||typeof a.name!=='string'||!a.name.trim()||a.name.length>300)||new Set(payload.areas.map(a=>a.id)).size!==payload.areas.length)throw Error('قائمة الحارات غير صالحة');
  for(const a of payload.areas){if(!next.areas.some(x=>x.id===a.id))next.areas.push({id:a.id,name:a.name})}
 }
 if(!next.areas.some(x=>x.id===m.area))next.areas.push({id:m.area,name:payload.areaName});
 for(const y of payload.years)next.cycles[y]??={year:Number(y),started:today(),tasks:{}};
 next.year=payload.year;
 const incoming=[],baseline=new Map(),seen=new Set(),preserved=[];
 for(const row of payload.records){
  const b=row.bundle,id=row.familyId;
  if(!x32id(id)||seen.has(id)||b?.family?.id!==id||b.family.area!==m.area||!Number.isSafeInteger(row.revision)||row.revision<1)throw Error('مراجعة سجل غير صالحة');
  seen.add(id);x32checkBundle(b,next);
  const h=await direct64Hash(b),old=next.families.find(f=>f.id===id),base=state.baseline[id];
  if(base&&Number.isSafeInteger(base.revision)&&(row.revision<base.revision||row.revision===base.revision&&base.hash!==h))throw Error('وصلت مراجعة أقدم أو متعارضة');
  if(old){
   const current=x32bundle(next,id),currentHash=await direct64Hash(current);
   if(currentHash===h){baseline.set(id,current)}
   else if(base?.hash===currentHash){baseline.set(id,current)}
   else if(base?.hash===h||!base&&next.exchange32?.field?.base?.[id]===await x32hash(b)){
    state.baseline[id]={revision:row.revision,hash:h};preserved.push(id);continue
   }else{
    // Preserve local edits and keep the verified old baseline, or mark unknown
    // legacy records for explicit review. Never rebase conflicting local edits
    // automatically onto a newer administration record.
    if(!base)state.baseline[id]={revision:null,hash:null};
    preserved.push(id);continue
   }
  }
  state.baseline[id]={revision:row.revision,hash:h};incoming.push(b)
 }
 const plan=direct64DB.receive(next,m.area,incoming,baseline);
 if(plan.conflicts.length)throw Error('توجد سجلات متعارضة؛ لم تُستبدل بيانات الحارة');
 const result=plan.next,state2=direct64ensure(result);
 const field=x32meta(result).field??{id:'direct64-'+m.area,area:m.area,base:{},created:now(),exported:false};
 if(field.area!==m.area)throw Error('الحارة غير مطابقة');
 x32meta(result).field=field;field.direct64=true;
 field.base??={};for(const row of payload.records){if(state2.baseline[row.familyId]?.revision===row.revision)field.base[row.familyId]=await x32hash(row.bundle)}
 state2.received[m.operationId]=digest;
 direct64scope(m,cloud663user?.uid,false);
 if(db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت البيانات أثناء الاستقبال');
 access701installing=true;try{direct64save(result,prior)}finally{access701installing=false}
 await direct64flush();await direct64ack(m,digest);access701screen(true);toast('تم حفظ بيانات الحارة'+(preserved.length?' مع الحفاظ على تعديلاتك المحلية':''))
}
async function direct64merge(payload,m,digest,review=null){
 const prior=db,stamp=JSON.stringify(prior),next=clone(prior),state=direct64ensure(next),key=m.sender+':'+m.operationId;
 if(state.receipts[key]){if(state.receipts[key].digest!==digest)throw Error('تعارض معرف العملية');await direct64ack(m,digest);return}
 if(payload?.operationId!==m.operationId||payload.sender!==m.sender||payload.area!==m.area)throw Error('هوية التحديث غير مطابقة');
 const rows=await direct64revisions(next,m.area),current=new Map(rows.map(x=>[x.familyId,x]));
 // Include other areas for cross-area ID collision and duplicate detection, without sending them.
 for(const f of next.families)if(f.area!==m.area)current.set(f.id,{familyId:f.id,revision:1,bundle:x32bundle(next,f.id)});
 const scope={uid:m.sender,area:m.area,active:true,exchange:true};
 direct64Core.validateOperation(payload,scope,b=>!!x32checkBundle(b,next));
 const unknown=payload.changes.filter(ch=>ch.baseRevision===null&&(!current.has(ch.familyId)||JSON.stringify(x32canon(current.get(ch.familyId).bundle))!==JSON.stringify(x32canon(ch.bundle))));
 if(unknown.length&&!review){
  const differences=unknown.map(ch=>{
   const old=current.get(ch.familyId)?.bundle;
   return '<details style="margin:10px 0"><summary>'+esc(ch.bundle.family.name)+' — '+(old?'سجل موجود يحتاج مقارنة':'سجل غير موجود في الإدارة')+'</summary>'+
    '<p>بيانات الإدارة</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(old?JSON.stringify(old,null,2):'لا يوجد سجل مطابق')+'</pre>'+
    '<p>بيانات المندوب</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(JSON.stringify(ch.bundle,null,2))+'</pre></details>'
  }).join('');
  modal('مراجعة تحديثات سابقة','<p>لا يلزم أصل تسليم. راجع الاختلافات التالية قبل السماح بالدمج. لا يتم حذف أي سجل بسبب غيابه.</p>'+differences,async()=>{
   await direct64merge(payload,m,digest,{stamp,ids:unknown.map(x=>x.familyId)});return true
  },'اعتماد البيانات المراجعة');return
 }
 if(review&&(review.stamp!==stamp||unknown.length!==review.ids.length||unknown.some(x=>!review.ids.includes(x.familyId))))throw Error('تغيرت البيانات بعد المراجعة؛ افتح التحديث مرة أخرى');
 const checked={...payload,changes:payload.changes.map(ch=>ch.baseRevision===null&&review?.ids.includes(ch.familyId)?{...ch,baseRevision:current.get(ch.familyId)?.revision||0}:ch)};
 const op=direct64Core.planMerge(checked,scope,current,null,b=>!!x32checkBundle(b,next),(w,map)=>{
 const f=w.bundle.family;return [...map.values()].some(x=>x.familyId!==w.familyId&&((f.doc&&norm(f.doc)===norm(x.bundle.family.doc))||(f.phone&&norm(f.phone)===norm(x.bundle.family.phone)&&norm(f.name)===norm(x.bundle.family.name))))
 });
 if(op.status!=='ready')throw Error('توجد '+op.conflicts.length+' تعارضات في السجلات؛ لم يتم استبدال بيانات الإدارة');
 if(!review&&!confirm('دمج '+op.writes.length+' سجلًا في بيانات الحارة؟'))return;
 const base=new Map(op.writes.map(w=>[w.familyId,current.get(w.familyId)?.bundle||null]));
 const applied=direct64DB.apply(next,m.area,op.writes,base,{id:m.operationId,sender:m.sender,digest});
 for(const area of new Set([m.area,...op.writes.map(w=>w.bundle.family.area)]))await direct64revisions(applied.next,area);
 const resultRows=[];
 for(const ch of payload.changes){
  const final=x32bundle(applied.next,ch.familyId),revision=applied.next.directExchange64.revisions[ch.familyId];
  if(!final||!revision)throw Error('تعذر تحديد مراجعة الأسرة بعد الدمج');
  const normalized=clone(ch.bundle);normalized.family.number=final.family.number;
  resultRows.push({familyId:ch.familyId,submittedHash:await direct64Hash(ch.bundle),revision:revision.revision,hash:revision.hash,number:final.family.number,area:final.family.area,compatible:await direct64Hash(normalized)===revision.hash});
 }
 applied.next.directExchange64.receipts[key].results=resultRows;
 direct64scope(m,cloud663user?.uid,false);
 if(db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت البيانات أثناء الدمج');
 // Local database is authoritative for this candidate. Claim the operation on
 // the server before saving; if a local save fails, only this device can retry.
 const claim=await direct64claim(m,digest);
 if(claim==='merged'){toast('تم دمج هذا التحديث مسبقًا؛ تحقق من قاعدة الإدارة الأصلية');return}
 direct64scope(m,cloud663user?.uid,false);
 if(db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت البيانات أثناء تأمين الدمج؛ أعد المحاولة على هذا الجهاز');
 direct64save(applied.next,prior);await direct64flush();await direct64ack(m,digest);toast('تم دمج التحديثات بنجاح');render()
}
async function direct64receiveAid(payload,m,digest){
 const who=cloud663user?.uid;direct64scope(m,who,false);
 if(payload?.protocol!==4||payload.area!==m.area)throw Error('بيانات المساعدات خارج نطاق الحارة');
 const prior=db,stamp=JSON.stringify(prior),key=m.sender+':'+m.operationId;
 if(m.direction==='toMember'){
  if(payload.kind!=='aid-allocation'||!prior.exchange32?.field)throw Error('استقبل بيانات الأسر أولًا');
  if(prior.directExchange64?.received?.[m.operationId]){if(prior.directExchange64.received[m.operationId]!==digest)throw Error('تعارض المعرف');await direct64ack(m,digest);return}
  const next=direct64Aid.receive(prior,m.area,payload.aid);direct64ensure(next).received[m.operationId]=digest;
  if(db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت البيانات أثناء الاستقبال');
  direct64save(next,prior);await direct64flush();await direct64ack(m,digest);toast('تم استقبال حصص المساعدات');render();return
 }
 if(payload.kind!=='aid-delivery'||payload.operationId!==m.operationId||payload.sender!==m.sender)throw Error('سجل صرف غير مطابق');
 if(prior.directExchange64?.receipts?.[key]){if(prior.directExchange64.receipts[key].digest!==digest)throw Error('تعارض المعرف');await direct64ack(m,digest);return}
 const plan=direct64Aid.apply(prior,m.area,payload.deltas);
 if(!confirm('اعتماد '+plan.added+' عملية صرف أو مرتجع ضمن الحصة والمخزون الحاليين؟'))return;
 direct64ensure(plan.next).receipts[key]={digest,area:m.area,date:now()};
 if(await direct64claim(m,digest)==='merged'){toast('تم اعتماد العملية سابقًا');return}
 direct64scope(m,who,false);
 if(db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت الأرصدة أثناء الدمج');
 direct64save(plan.next,prior);await direct64flush();await direct64ack(m,digest);toast('تم اعتماد المساعدات');render()
}
async function direct64receiveWork(payload,m,digest){
 const who=cloud663user?.uid,prior=db,stamp=JSON.stringify(prior),key=m.sender+':'+m.operationId;
 direct64scope(m,who,false);
 if(payload?.protocol!==4||payload.area!==m.area)throw Error('التكليف خارج نطاق الحارة');
 let next;
 if(m.direction==='toMember'){
  if(payload.kind!=='work-allocation'||!prior.exchange32?.field)throw Error('استقبل بيانات الأسر أولًا');
  const old=prior.directExchange64?.received?.[m.operationId];
  if(old){if(old!==digest)throw Error('تعارض المعرف');await direct64ack(m,digest);return}
  next=direct64Work.receive(prior,m.area,payload.work);direct64ensure(next).received[m.operationId]=digest;
 }else{
  if(payload.kind!=='work-progress'||payload.operationId!==m.operationId||payload.sender!==m.sender)throw Error('بيانات التكليف غير مطابقة');
  const old=prior.directExchange64?.receipts?.[key];
  if(old){if(old.digest!==digest)throw Error('تعارض المعرف');await direct64ack(m,digest);return}
  next=direct64Work.apply(prior,m.area,payload.work);direct64ensure(next).receipts[key]={digest,area:m.area,date:now()};
  if(!confirm('اعتماد سجل تنفيذ التكليفات؟'))return;
  if(await direct64claim(m,digest)==='merged'){toast('تم اعتماد العملية سابقًا');return}
 }
 direct64scope(m,who,false);
 if(db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت التكليفات أثناء الاستقبال');
 direct64save(next,prior);await direct64flush();await direct64ack(m,digest);toast('تم حفظ التكليفات');render()
}
async function direct64open(m){
 const who=cloud663user?.uid;direct64scope(m,who,false);
 const root=await gov664connect(),sdk=gov664sdk,p=await direct64Transport.fetchPrepared(sdk,root,m,meta=>direct64scope(meta,who,false));
 const payload=await direct64Transport.open(p,mem665owner()?'owner':who);
 direct64scope(m,who,false);
 if(m.direction==='toMember'&&payload.repairNonce&&!db.directExchange64?.received?.[m.operationId])throw Error('هذه دفعة من تحديث كامل للحارة؛ استقبلها عبر موافقة إصلاح الارتباط، وليس منفردة.');
 const cutoff=db.q91refreshCutoff;
 if(m.direction==='toMember'&&cutoff?.area===m.area&&!db.directExchange64?.received?.[m.operationId]){
  const head=await sdk.getDocFromServer(sdk.doc(root,'directExchange',m.member,'areas',m.area,'operations',m.operationId));
  direct64scope(m,who,false);if(!head.exists()||!(head.data().createdAt?.toMillis?.()>cutoff.at))throw Error('هذا الإرسال أقدم من تحديث الحارة المعتمد. اطلب أحدث بيانات الإدارة.');
 }
 if(['work-allocation','work-progress'].includes(payload.kind))await direct64receiveWork(payload,m,p.digest);else if(['aid-allocation','aid-delivery'].includes(payload.kind))await direct64receiveAid(payload,m,p.digest);else if(m.direction==='toMember')await direct64snapshotReceive(payload,m,p.digest);else await direct64merge(payload,m,p.digest)
}
async function direct64inbox(t){
 const who=cloud663user?.uid,owner=mem665owner(),direction=owner?'toAdmin':'toMember',root=await gov664connect(),sdk=gov664sdk;
 const query=sdk.query(sdk.collection(root,'directExchange',t.uid,'areas',t.areaId,'operations'),sdk.where('direction','==',direction),sdk.limit(5000));
 let snap;
 try{snap=await sdk.getDocsFromServer(query)}
 catch(e){
  if(e?.code!=='permission-denied')throw e;
  // Retry only after renewing the authenticated account and rechecking its
  // exact server-approved role/area. Never fall back to legacy mailboxes.
  const user=cloud663user;
  if(!user||user.uid!==who)throw Error('تغير الحساب. افتح الحساب المعتمد مرة أخرى.');
  await user.getIdToken(true);await hub668refresh();
  if(cloud663user?.uid!==who||mem665owner()!==owner)throw Error('تغير الحساب أو الدور. أعد المحاولة.');
  const approved=owner?parcel672targets().some(x=>x.uid===t.uid&&x.areaId===t.areaId):parcel672member()?.uid===t.uid&&parcel672member()?.areaId===t.areaId&&access701cache.grant?.area===t.areaId;
  if(!approved)throw Error('صلاحية تبادل البيانات لهذه الحارة غير معتمدة أو انتهت. راجع إدارة المؤسسة.');
  try{snap=await sdk.getDocsFromServer(query)}
  catch(retry){if(retry?.code==='permission-denied')throw Error('رفض الخادم قراءة وارد الحارة رغم تجديد الحساب والتحقق من الاعتماد. راجع الإدارة للتأكد من الإصدار وصلاحية التبادل. بياناتك المحلية لم تُحذف.');throw retry}
 }
 if(cloud663user?.uid!==who)throw Error('تغير الحساب أثناء الاستقبال.');
 const state=db.directExchange64||{},all=snap.docs.map(d=>({id:d.id,...d.data()}));
 const applied=x=>owner?state.receipts?.[x.sender+':'+x.id]?.digest===x.digest:state.received?.[x.id]===x.digest;
 // Oldest first so family data is installed before linked aid/task allocations.
 // Keep applied items available for retrying a missing cloud confirmation.
 const cutoff=db.q91refreshCutoff;
 const sorted=all.filter(x=>owner||cutoff?.area!==t.areaId||applied(x)||(x.createdAt?.toMillis?.()||0)>cutoff.at).sort((a,b)=>(a.createdAt?.toMillis?.()||0)-(b.createdAt?.toMillis?.()||0)||a.id.localeCompare(b.id));
 const pending=sorted.filter(x=>!applied(x)),completed=sorted.filter(applied).reverse();
 const rows=[...pending,...completed.slice(0,20)];
 modal(owner?'التحديثات الواردة':'بيانات الحارة الواردة','<p class="sub">التبادل المباشر — دون أصل تسليم. الجديد: '+pending.length+' • المحفوظ محليًا: '+completed.length+'</p>'+
 (rows.length?table(['التاريخ','الحالة','الإجراء'],rows.map((x,i)=>[esc(x.createdAt?.toDate?.().toLocaleString('ar')||'—'),applied(x)?'محفوظ':'جديد','<button type="button" data-direct64row="'+i+'">'+(applied(x)?'إعادة تأكيد':'استقبال')+'</button>'])):'<p>لا توجد بيانات واردة.</p>')+
 (all.length===5000?'<p class="notice">القائمة بلغت حد الاستعلام؛ راجع المسؤول قبل الاعتماد على العدد.</p>':''));
 document.querySelectorAll('[data-direct64row]').forEach(btn=>btn.onclick=()=>direct64run(async()=>{
 const row=rows[Number(btn.dataset.direct64row)],m={operationId:row.id,direction,sender:row.sender,member:t.uid,area:t.areaId,recipient:owner?'owner':who};
 close();await direct64open(m)
 }))
}
function direct64run(fn){return access701handle(async()=>{if(direct64busy)throw Error('توجد عملية جارية');direct64busy=true;try{await fn()}finally{direct64busy=false}})}
function direct64migrationPlan(prior){
 if(prior.directExchange64?.legacyRetired)return prior;
 const next=clone(prior),m=direct64ensure(next),old=x32meta(next);
 m.legacyArchive={date:now(),dispatches:clone(old.dispatches||[]),receipts:clone(old.receipts||[]),outbox:clone(next.cloud673outbox||[]),history:clone(next.cloud673history||[]),field:old.field?clone(old.field):null};
 old.dispatches=[];old.receipts=[];next.cloud673outbox=[];next.cloud673history=[];
 if(old.field){old.field.direct64=true;delete old.field.sent691;}
 m.legacyRetired=true;return next
}
function direct64retire(){
 if(access705local()||access701state()!=='active')return;
 const prior=db,next=direct64migrationPlan(prior);
 if(next!==prior)direct64save(next,prior)
}
function direct64confirmRows(d,history,results){
 if(!Array.isArray(history.submitted)||!history.submitted.length)return;
 if(!Array.isArray(results)||results.length!==history.submitted.length||new Set(results.map(x=>x?.familyId)).size!==results.length)throw Error('تأكيد الدمج لا يتضمن مراجعات الأسر');
 const state=direct64ensure(d);
 // Validate all metadata before making any local changes.
 for(const sent of history.submitted){
  const r=results.find(x=>x.familyId===sent.familyId);
  if(!r||r.submittedHash!==sent.hash||!Number.isSafeInteger(r.revision)||r.revision<1||!Number.isSafeInteger(r.number)||r.number<1||typeof r.hash!=='string'||r.hash.length<32||r.hash.length>128||r.area!==sent.area||typeof r.compatible!=='boolean')throw Error('تأكيد سجل غير مطابق');
 }
 for(const sent of history.submitted){
  const r=results.find(x=>x.familyId===sent.familyId),old=state.baseline[sent.familyId];
  if(old?.revision>r.revision)continue;
  const family=d.families.find(f=>f.id===sent.familyId);
  if(!family)continue;
  if(!r.compatible||(family.number!==sent.number&&family.number!==r.number)||d.families.some(f=>f.id!==family.id&&f.number===r.number)){
   state.baseline[sent.familyId]={...(old||{}),needsRefresh:true};continue
  }
  // Change only the provisional number; retain field edits performed after upload.
  family.number=r.number;
  state.baseline[sent.familyId]={revision:r.revision,hash:r.hash};
  d.seq=Math.max(Number(d.seq)||0,r.number);
 }
}
async function direct64status(){
 const who=cloud663user?.uid,prior=db,stamp=JSON.stringify(prior),root=await gov664connect(),sdk=gov664sdk;
 const next=clone(prior),state=direct64ensure(next),rows=state.history.filter(x=>x.sender===who&&x.member&&x.status!=='confirmed').slice(0,30);
 let checked=0,errors=0;
 for(const row of rows){
  const m={operationId:row.id,direction:row.direction,sender:row.sender,member:row.member,area:row.area,recipient:row.direction==='toMember'?row.member:'owner'};
  try{
   direct64scope(m,who,true);
   const p=sdk.doc(root,'directExchange',m.member,'areas',m.area,'operations',m.operationId,'receipts',m.direction==='toMember'?'received':'merged');
   const receipt=await sdk.getDocFromServer(p);direct64scope(m,who,true);
   if(receipt.exists()){
    if(receipt.data().digest!==row.digest)throw Error('تعارض تأكيد العملية');
    direct64confirmRows(next,row,receipt.data().results);
    row.status='confirmed';row.confirmedAt=now()
   }
   checked++
  }catch(e){errors++}
 }
 if(cloud663user?.uid!==who||db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت البيانات أثناء التحقق');
 if(rows.some(x=>x.status==='confirmed')){direct64save(next,prior);await direct64flush()}
 return {checked,errors}
}
async function direct64menu(kind){
 if(!navigator.onLine)throw Error('اتصل بالإنترنت؛ بياناتك محفوظة محليًا');
 await hub668refresh();
 direct64retire();
 const owner=mem665owner(),m=parcel672member(),targets=owner?parcel672targets():m?[m]:[];
 if(!targets.length)throw Error('لا يوجد حساب أو حارة معتمدة');
 if(kind==='outbox'){
 const check=await direct64status();
 const rows=(db.directExchange64?.outbox||[]).filter(p=>p.meta.sender===cloud663user?.uid);
 const history=(db.directExchange64?.history||[]).filter(p=>p.sender===cloud663user?.uid).slice(0,50);
 modal('الصادر','<p>العمليات المحفوظة محليًا: '+rows.length+'</p>'+rows.map((p,i)=>'<button type="button" data-direct64retry="'+i+'">إعادة إرسال '+esc(areaName(p.meta.area))+'</button>').join('')+(check.errors?'<p class="notice">تعذر التحقق من بعض العمليات؛ حالتها غير مؤكدة.</p>':'')+'<h3>سجل العمليات</h3>'+table(['الحارة','التاريخ','الحالة'],history.map(x=>[esc(areaName(x.area)),esc(x.date),x.status==='confirmed'?(x.direction==='toAdmin'?'تم الدمج':'تم الاستلام'):'تم الإرسال — بانتظار التأكيد'])));
 document.querySelectorAll('[data-direct64retry]').forEach(b=>b.onclick=()=>direct64run(async()=>{close();await direct64retry(rows[Number(b.dataset.direct64retry)])}));return
 }
 if(kind==='receive'&&!owner){await direct64inbox(m);return}
 if(kind==='send'&&!owner){if(confirm('إرسال تحديثات الأسر والإنجازات المحلية المتاحة إلى الإدارة؟ لا يشترط وجود تكليف. التكليفات الإلكترونية تُحدّث عند حفظها.'))await direct64send(m);return}
 modal(kind==='send'?'إرسال بيانات الحارة':'التحديثات الواردة',field('المندوب والحارة',select('target',targets.map(t=>[t.uid,t.name+' — '+areaName(t.areaId)]),targets[0].uid,true),true),async v=>{
 const target=targets.find(x=>x.uid===v.target);if(!target)throw Error('اختر المندوب');
 if(kind==='send')return direct64send(target);
 close();await direct64inbox(target);return false
 },kind==='send'?'إرسال':'عرض الوارد')
}
function direct64UI(){
 return panel('<h2>إرسال واستقبال</h2><p class="notice">التبادل عبر الحساب المعتمد دون مفاتيح يدوية.</p><div class="simple686grid">'+['send','receive','outbox'].map((k,i)=>'<button type="button" data-direct64action="'+k+'">'+['إرسال البيانات','استقبال البيانات','الصادر وسجل العمليات'][i]+'</button>').join('')+'</div>')
}
// Candidate cutover: institutional accounts use the new route exclusively.
 // Standalone workspaces retain their separate local file feature pending its own migration.
function direct64enabled(){return !access705local()&&!!cloud663user}
const direct64oldExchange=exchange,direct64oldQuick=simple686quick,direct64oldTransfer=simple686transfer,
 direct64oldInbox=field689inbox,direct64oldFieldSend=field708send,direct64oldFieldInbox=field708inbox,
 direct64oldReceiveAll=field709receiveAll,direct64oldForeground=final692foreground,
 direct64oldCheck=field690check,direct64oldResume=sync683resume,direct64oldTransmit=cloud673transmit,
 direct64oldDispatch=x32dispatch,direct64oldReturn=x32return,direct64oldInstall=x32install,direct64oldMerge=x32merge;
exchange=function(){return direct64enabled()?simple686css+heading('تبادل البيانات','الإرسال والاستقبال المباشر')+direct64UI():direct64oldExchange()};
simple686quick=function(){return direct64enabled()?direct64UI():direct64oldQuick()};
simple686transfer=async function(kind){return direct64enabled()?direct64run(()=>direct64menu(kind)):direct64oldTransfer(kind)};
field689inbox=async function(){return direct64enabled()?direct64run(()=>direct64menu('receive')):direct64oldInbox()};
field708send=async function(){return direct64enabled()?direct64run(()=>direct64menu('send')):direct64oldFieldSend()};
field708inbox=function(){return direct64enabled()?direct64run(()=>direct64menu('receive')):direct64oldFieldInbox()};
field709receiveAll=async function(){if(!direct64enabled())return direct64oldReceiveAll();return direct64run(async()=>{await direct64menu('receive');if(access701state()==='active')await task696refresh(false,true)})};
final692foreground=async function(...args){if(!direct64enabled())return direct64oldForeground(...args);if(navigator.onLine&&access701state()==='active'&&Date.now()-task696last>=60000)void task696refresh(false,true)};
field690check=async function(...args){if(!direct64enabled())return direct64oldCheck(...args)};
sync683resume=async function(...args){if(!direct64enabled())return direct64oldResume(...args)};
cloud673transmit=async function(...args){if(direct64enabled())throw Error('تم إيقاف الإرسال القديم؛ استخدم تبادل البيانات المباشر');return direct64oldTransmit(...args)};
x32dispatch=async function(...args){if(direct64enabled())throw Error('استخدم إرسال بيانات الحارة المباشر');return direct64oldDispatch(...args)};
x32return=async function(...args){if(direct64enabled())throw Error('استخدم إرسال بيانات حارتي المباشر');return direct64oldReturn(...args)};
x32install=async function(...args){if(direct64enabled())throw Error('استخدم استقبال البيانات المباشر');return direct64oldInstall(...args)};
x32merge=async function(...args){if(direct64enabled())throw Error('استخدم التحديثات الواردة في النظام الجديد');return direct64oldMerge(...args)};
const direct64oldRender=render;
render=function(){direct64oldRender();if(!direct64enabled())return;
 for(const el of document.querySelectorAll('[data-field690],#cloud673direct,#parcel672inbox,#sync683resume,#sync683toggle,#field685toggle,[data-field708="outbox"],[data-act="x32dispatch"],[data-act="x32return"],[data-act="x32merge"],[data-act="x32install"]'))el.hidden=true;
 const label=document.getElementById('field690receipt');if(label){const history=db.directExchange64?.history||[];label.textContent=history.length?'تم الإرسال إلى الخادم — تحقق من حالة الدمج من الوارد':'لا توجد عمليات إرسال جديدة'}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-direct64action]');if(!b)return;direct64run(()=>direct64menu(b.dataset.direct64action))});

const direct64Local=directLocal({copy:clone,validId:x32id,validWorkspace:access705workspaceId,hash:x32hash,
 validateBundle:(b,d)=>!!x32checkBundle(b,d),core:direct64Core,database:direct64DB,
 aid:{scope:a33scope,receive:direct64Aid.receive,apply:direct64Aid.apply},work:direct64Work,now});
function direct64localGuard(){
 if(!access705local()||access701state()!=='active'||!access705workspaceId(access705entry?.id))throw Error('افتح مساحة العمل المحلية أولًا');
 return access705entry.id
}
async function direct64localExport(area,password){
 const source=direct64localGuard(),prior=db,stamp=JSON.stringify(db),id=crypto.randomUUID(),field=prior.exchange32?.field;
 let p;
 if(!field)p=await direct64Local.snapshot(prior,source,area,id);
 else{
  if(!access705workspaceId(field.local705))throw Error('مساحة المندوب غير مرتبطة بإدارة محلية');
  const records=[],base=prior.directExchange64?.localBaseline||field.base||{};
  for(const f of prior.families){
   const b=x32bundle(prior,f.id);x32checkBundle(b,prior);
   if(f.area!==field.area&&!direct64Core.validMove(b,field.area))throw Error('نقل أسرة خارج نطاق الحارة');
   if(await x32hash(b)!==base[f.id])records.push({familyId:f.id,baseHash:base[f.id]||null,bundle:b})
  }
  const deltas=a33deltas(prior);
  p={format:'amalona-local-direct-v2',kind:'update',source,target:field.local705,area:field.area,id,records,deltas,work:a36scope(prior,field.area).filter(t=>t.events?.length)};
 }
 direct64Local.check(p);
 const raw=await backup675seal(JSON.stringify(p),password);
 if(direct64localGuard()!==source||db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت البيانات أثناء التصدير');
 download('Amalona-direct-'+today()+'-'+id.slice(0,8)+'.amalona',raw,'application/json');
 toast('تم تجهيز ملف التبادل المشفر؛ لا يلزم أصل تسليم')
}
function direct64localSend(){
 direct64localGuard();const fieldMode=!!db.exchange32?.field;
 modal(fieldMode?'إرسال بيانات حارتي':'إرسال بيانات الحارة',(fieldMode?'':field('الحارة',select('area',db.areas.map(a=>[a.id,a.name]),db.areas[0]?.id||'',true),true))+x32password()+'<p>تبادل محلي دون خادم. كلمة المرور لحماية الملف فقط، وليست مفتاح تسليم.</p>',async v=>{await direct64localExport(v.area,v.password);return true},'تصدير الملف')
}
function direct64localReceive(){
 const workspace=direct64localGuard();
 modal('استقبال بيانات محلية',field('ملف آمالنا المشفر','<input type="file" id="direct64localfile" accept=".amalona" required>',true)+x32password(),async v=>{
  const file=document.getElementById('direct64localfile')?.files?.[0];
  if(!file||!file.size||file.size>80000000)throw Error('اختر ملفًا صالحًا');
  const p=JSON.parse(await backup675open(await file.text(),v.password));direct64Local.check(p);
  if(direct64localGuard()!==workspace)throw Error('تغيرت مساحة العمل');
  const prior=db,stamp=JSON.stringify(prior);
  let next;
  if(p.kind==='snapshot'){
   if(!confirm('استقبال بيانات الحارة مع الحفاظ على التعديلات المحلية؟'))return false;
   next=await direct64Local.receive(prior,p,workspace)
  }else{
   let plan=await direct64Local.merge(prior,p,workspace);
   if(plan.conflicts.length){
    const rows=plan.conflicts.map(x=>'<details><summary>'+esc(x.after.family.name)+'</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(JSON.stringify({administration:x.before,delegate:x.after},null,2))+'</pre></details>').join('');
    modal('مراجعة التحديثات المحلية','<p>راجع السجلات المتعارضة قبل الاعتماد.</p>'+rows,async()=>{
     if(direct64localGuard()!==workspace||db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت قاعدة البيانات؛ أعد الاستيراد');
     const checked=await direct64Local.merge(prior,p,workspace,true);
     if(db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت قاعدة البيانات؛ أعد الاستيراد');
     direct64save(checked.next,prior);await direct64flush();render();toast('تم دمج البيانات المحلية');return true
    },'اعتماد الدمج');return false
   }
   if(!confirm('اعتماد تحديثات الحارة المحلية؟'))return false;
   next=plan.next
  }
  if(db!==prior||JSON.stringify(db)!==stamp)throw Error('تغيرت البيانات أثناء الاستقبال');
  if(next!==prior){direct64save(next,prior);await direct64flush()}
  render();toast('تم استقبال البيانات المحلية');return true
 },'استقبال')
}
function direct64localUI(){
 return panel('<h2>إرسال واستقبال محلي</h2><p class="sub">تبادل ملفات مشفرة دون أصل تسليم أو اتصال بالخادم.</p><div class="simple686grid"><button type="button" data-direct64local="send" class="primary">'+(db.exchange32?.field?'إرسال بيانات حارتي':'إرسال بيانات الحارة')+'</button><button type="button" data-direct64local="receive">استقبال البيانات</button></div>')
}
const direct64localPreviousExchange=exchange,direct64localPreviousQuick=simple686quick,direct64localPreviousAction=doAction;
exchange=function(){return access705local()?simple686css+heading('تبادل البيانات المحلي','مساحة مستقلة')+direct64localUI():direct64localPreviousExchange()};
simple686quick=function(){return access705local()?direct64localUI():direct64localPreviousQuick()};
doAction=function(a,id){
 if(access705local()&&['x32dispatch','x32return','x32install','x32merge','x32cancel'].includes(a)){
  if(a==='x32cancel')throw Error('الحزم السابقة خارج العمل الجديد');
  return ['x32dispatch','x32return'].includes(a)?direct64localSend():direct64localReceive()
 }
 return direct64localPreviousAction(a,id)
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-direct64local]');if(!b)return;access701handle(()=>b.dataset.direct64local==='send'?direct64localSend():direct64localReceive())});

access705exchange=function(){return simple686css+heading('تبادل البيانات المحلي','مساحة مستقلة')+direct64localUI()};
access705quick=direct64localUI;
 // The field dashboard has its own click handler, so route those buttons as well.
 const direct64fieldSend=field708send,direct64fieldInbox=field708inbox;
 field708send=async function(){if(access705local())return direct64localSend();return direct64fieldSend()};
 field708inbox=function(){if(access705local())return direct64localReceive();return direct64fieldInbox()};
 const direct64localFileForm=access705fileForm;
 access705fileForm=function(title,handler){if(access705local()&&(handler===x32install||handler===x32merge))return direct64localReceive();return direct64localFileForm(title,handler)};

