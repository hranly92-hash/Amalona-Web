'use strict';
// Operational ledgers remain under their institution. Only server transactions write.
const {createRecordsService,helpers:H}=require('./records.cjs');
const {fail,requireIdentity,requireOrg,requireId,requireOp,validUid,member,text,integer,keys,digest,root,area,family,operation}=H;
const maxAmount=1_000_000_000_000,maxQty=10_000_000;
const actionRoles={researchCreate:'canManage',researchUpdate:'canResearch',stockCreate:'canStock',stockAdjust:'canStock',campaignCreate:'canManage',campaignClose:'canManage',distribute:'canAid',distributionReturn:'canManage',legacyCampaignRelease:'canManage',taskCreate:'canManage',taskReassign:'canManage',taskUpdate:'canWork',voucher:'canFinance',voucherReverse:'canFinance'};
const currencies=new Set(['YER','SAR','USD']);
const positive=(x,max)=>integer(x,1,max),rev=x=>integer(x,0,Number.MAX_SAFE_INTEGER-1),safe=(x,min,max)=>integer(x,min,max);
const currency=v=>{if(!currencies.has(v))fail('invalid-argument','العملة غير مدعومة.');return v};
const oneOf=(x,values)=>{if(!values.includes(x))fail('invalid-argument','قيمة غير معتمدة.');return x};
const taskAssignee=p=>{const areaId=p.areaId===''?'':requireId(p.areaId),assigneeUid=p.assigneeUid??'';if(assigneeUid&&!validUid(assigneeUid)||areaId&&assigneeUid)fail('invalid-argument','اختر الحارة أو الموظف أو الإدارة.');return{areaId,assigneeUid}};
const dueDate=x=>{if(x==='')return x;if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x)||isNaN(Date.parse(x))||new Date(x).toISOString().slice(0,10)!==x)fail('invalid-argument','موعد المهمة غير صالح.');return x};
const rec=(o,c,i)=>`${root(o)}/${c}/${i}`;
function payloadFor(action,raw){
 switch(action){
  case 'researchCreate':keys(raw,['familyId','year']);return {familyId:requireId(raw.familyId),year:integer(raw.year,2000,2100)};
  case 'researchUpdate':keys(raw,['id','status','notes','expectedRevision']);return {id:requireId(raw.id),status:oneOf(raw.status,['pending','in_progress','completed','closed']),notes:text(raw.notes??'',2000),expectedRevision:rev(raw.expectedRevision)};
  case 'stockCreate':keys(raw,['id','name','unit']);return {id:requireId(raw.id),name:text(raw.name,120,true),unit:text(raw.unit,40,true)};
  case 'stockAdjust':keys(raw,['id','quantity','direction','notes','expectedRevision']);return {id:requireId(raw.id),quantity:positive(raw.quantity,maxQty),direction:oneOf(raw.direction,['in','out']),notes:text(raw.notes,300,true),expectedRevision:rev(raw.expectedRevision)};
  case 'campaignCreate':keys(raw,['id','name','stockId','areaId','quantity']);return {id:requireId(raw.id),name:text(raw.name,120,true),stockId:requireId(raw.stockId),areaId:raw.areaId===''?'':requireId(raw.areaId),quantity:positive(raw.quantity,maxQty)};
  case 'campaignClose':keys(raw,['id','expectedRevision']);return {id:requireId(raw.id),expectedRevision:rev(raw.expectedRevision)};
  case 'distribute':keys(raw,['campaignId','familyId','quantity','notes']);return {campaignId:requireId(raw.campaignId),familyId:requireId(raw.familyId),quantity:positive(raw.quantity,maxQty),notes:text(raw.notes??'',300)};
  case 'legacyCampaignRelease':keys(raw,['id','reason','expectedRevision']);return{id:requireId(raw.id),reason:text(raw.reason,300,true),expectedRevision:rev(raw.expectedRevision)};
  case 'distributionReturn':keys(raw,['id','quantity','reason','expectedRevision']);return {id:requireId(raw.id),quantity:positive(raw.quantity,maxQty),reason:text(raw.reason,300,true),expectedRevision:rev(raw.expectedRevision)};
  case 'taskCreate':keys(raw,['id','title','notes','due','priority','areaId','assigneeUid']);return{id:requireId(raw.id),title:text(raw.title,160,true),notes:text(raw.notes??'',4000),due:dueDate(raw.due??''),priority:oneOf(raw.priority,['normal','high','urgent']),...taskAssignee(raw)};
  case 'taskReassign':keys(raw,['id','areaId','assigneeUid','expectedRevision']);return{id:requireId(raw.id),...taskAssignee(raw),expectedRevision:rev(raw.expectedRevision)};
  case 'taskUpdate':keys(raw,['id','status','progress','expectedRevision']);return{id:requireId(raw.id),status:oneOf(raw.status,['new','in_progress','completed','cancelled']),progress:text(raw.progress??'',4000),expectedRevision:rev(raw.expectedRevision)};
  case 'voucher':keys(raw,['currency','kind','amountMinor','party','description']);return {currency:currency(raw.currency),kind:oneOf(raw.kind,['receipt','payment']),amountMinor:positive(raw.amountMinor,maxAmount),party:text(raw.party,120,true),description:text(raw.description,500,true)};
  case 'voucherReverse':keys(raw,['id','reason']);return {id:requireId(raw.id),reason:text(raw.reason,300,true)};
  default:fail('invalid-argument','العملية غير مدعومة.');
 }
}
function createOperationsService({db,clock=()=>Date.now()}){
 const authz=createRecordsService({db,clock});
 const read=async(tx,path)=>{const d=await tx.get(db.doc(path));return d.exists?d.data():null};
 const put=(tx,path,value)=>tx.set(db.doc(path),value);
 const requireExists=(x,msg)=>{if(!x)fail('not-found',msg);return x};
 const requireArea=(s,f)=>{if(!s.canManage&&(!s.assigned||s.areaId!==f.areaId))fail('permission-denied','السجل خارج نطاق الحارة.');};
 const stockState=x=>{if(!Number.isSafeInteger(x.quantity)||!Number.isSafeInteger(x.reservedQuantity)||x.reservedQuantity<0||x.reservedQuantity>x.quantity||!Number.isSafeInteger(x.legacyReservedQuantity??0)||(x.legacyReservedQuantity??0)<0||(x.legacyReservedQuantity??0)>x.reservedQuantity)fail('failed-precondition','راجع رصيد الصنف والحجوزات أولًا.');return x;};
 const campaignState=x=>{if(!Number.isSafeInteger(x.allocatedQuantity)||!Number.isSafeInteger(x.distributedQuantity)||x.distributedQuantity<0||x.distributedQuantity>x.allocatedQuantity)fail('failed-precondition','راجع مخصص الحملة أولًا.');return x;};
 const targetTask=async(tx,o,p)=>{if(p.areaId)requireExists(await read(tx,area(o,p.areaId)),'حارة المهمة غير موجودة.');if(p.assigneeUid){const m=await read(tx,member(o,p.assigneeUid));if(!m||m.status!=='active')fail('failed-precondition','الموظف ليس عضوًا نشطًا.');return m.name||''}return ''};
 const requireRev=(old,r)=>{if(old.revision!==r)fail('aborted','السجل تغير. حدّث البيانات أولًا.');};
 async function command(auth,data){
  const u=requireIdentity(auth);keys(data,['institutionId','action','operationId','payload']);const o=requireOrg(data.institutionId),action=data.action,op=requireOp(data.operationId),p=payloadFor(action,data.payload),hash=digest(['operations-v1',o,action,p]);
  return db.runTransaction(async tx=>{
   const at=clock(),{scope:s}=await authz.authorize(tx,o,u,at);if(!s[actionRoles[action]])fail('permission-denied','لا تتوفر صلاحية هذه العملية.');
   const prior=await read(tx,operation(u,op));if(prior){if(prior.hash!==hash)fail('already-exists','معرف العملية مستخدم.');return prior.result;}
   const writes=[],write=(path,value)=>writes.push([path,value]);let result={institutionId:o,action};const stamp={updatedAt:at,updatedBy:u};
   if(action==='researchCreate'){
    const f=requireExists(await read(tx,family(o,p.familyId)),'الأسرة غير موجودة.'),id='r_'+digest([p.familyId,p.year]).slice(0,40),old=await read(tx,rec(o,'research',id));
    if(!f.active)fail('failed-precondition','الأسرة مؤرشفة.');if(old)fail('already-exists','يوجد بحث لهذه الأسرة في العام المحدد.');
    write(rec(o,'research',id),{familyId:p.familyId,number:f.number,areaId:f.areaId,year:p.year,status:'pending',notes:'',revision:1,createdAt:at,...stamp});result={...result,id,revision:1};
   }else if(action==='researchUpdate'){
    const old=requireExists(await read(tx,rec(o,'research',p.id)),'البحث غير موجود.'),f=requireExists(await read(tx,family(o,old.familyId)),'الأسرة غير موجودة.');
    requireArea(s,f);requireArea(s,old);requireRev(old,p.expectedRevision);if(!f.active||f.areaId!==old.areaId)fail('failed-precondition','تغيرت حالة الأسرة أو حارتها. يلزم مراجعة الإدارة.');
    if(!s.canManage&&(p.status==='closed'||old.status==='closed'))fail('permission-denied','إغلاق البحث أو إعادة فتحه للإدارة.');
    write(rec(o,'research',p.id),{...old,status:p.status,notes:p.notes,revision:old.revision+1,...stamp});result={...result,id:p.id,revision:old.revision+1};
   }else if(action==='stockCreate'){
    if(await read(tx,rec(o,'stock',p.id)))fail('already-exists','الصنف موجود.');
    write(rec(o,'stock',p.id),{name:p.name,unit:p.unit,quantity:0,reservedQuantity:0,revision:1,createdAt:at,...stamp});result={...result,id:p.id,revision:1};
   }else if(action==='stockAdjust'){
    const old=stockState(requireExists(await read(tx,rec(o,'stock',p.id)),'الصنف غير موجود.'));requireRev(old,p.expectedRevision);
    if(p.direction==='out'&&old.quantity-old.reservedQuantity<p.quantity)fail('failed-precondition','الكمية غير المحجوزة بالمخزون غير كافية.');const quantity=safe(old.quantity+(p.direction==='in'?p.quantity:-p.quantity),0,maxQty);const id='sm_'+digest([u,op]).slice(0,40);
    write(rec(o,'stock',p.id),{...old,quantity,revision:old.revision+1,...stamp});write(rec(o,'stockMovements',id),{stockId:p.id,direction:p.direction,quantity:p.quantity,notes:p.notes,createdAt:at,actor:u});result={...result,id:p.id,quantity,revision:old.revision+1};
   }else if(action==='campaignCreate'){
    const stock=stockState(requireExists(await read(tx,rec(o,'stock',p.stockId)),'الصنف غير موجود.'));if(p.areaId)requireExists(await read(tx,area(o,p.areaId)),'الحارة غير موجودة.');if(await read(tx,rec(o,'campaigns',p.id)))fail('already-exists','الحملة موجودة.');
    if(p.quantity>stock.quantity-stock.reservedQuantity)fail('failed-precondition','الكمية تتجاوز المخزون غير المحجوز.');write(rec(o,'stock',p.stockId),{...stock,reservedQuantity:stock.reservedQuantity+p.quantity,revision:stock.revision+1,...stamp});write(rec(o,'campaigns',p.id),{name:p.name,stockId:p.stockId,stockName:stock.name,unit:stock.unit,areaId:p.areaId,allocatedQuantity:p.quantity,distributedQuantity:0,active:true,revision:1,createdAt:at,...stamp});result={...result,id:p.id,revision:1};
   }else if(action==='campaignClose'){
    const old=campaignState(requireExists(await read(tx,rec(o,'campaigns',p.id)),'الحملة غير موجودة.'));requireRev(old,p.expectedRevision);if(!old.active)fail('failed-precondition','الحملة مغلقة.');
    const stock=stockState(requireExists(await read(tx,rec(o,'stock',old.stockId)),'الصنف غير موجود.')),remaining=old.allocatedQuantity-old.distributedQuantity;if(stock.reservedQuantity-(stock.legacyReservedQuantity||0)<remaining)fail('failed-precondition','حجز الحملة لا يطابق المخزون.');write(rec(o,'stock',old.stockId),{...stock,reservedQuantity:stock.reservedQuantity-remaining,revision:stock.revision+1,...stamp});write(rec(o,'campaigns',p.id),{...old,active:false,revision:old.revision+1,...stamp});result={...result,id:p.id,revision:old.revision+1};
   }else if(action==='distribute'){
    const camp=campaignState(requireExists(await read(tx,rec(o,'campaigns',p.campaignId)),'الحملة غير موجودة.')),f=requireExists(await read(tx,family(o,p.familyId)),'الأسرة غير موجودة.');requireArea(s,f);
    if(!camp.active||!f.active||camp.areaId&&camp.areaId!==f.areaId||!s.canManage&&camp.areaId!==s.areaId)fail('failed-precondition','الحملة أو الأسرة خارج نطاق التوزيع.');
    const stock=stockState(requireExists(await read(tx,rec(o,'stock',camp.stockId)),'الصنف غير موجود.')),id='d_'+digest([p.campaignId,p.familyId]).slice(0,40),old=await read(tx,rec(o,'distributions',id));
    if(old)fail('already-exists','تم تسليم هذه الأسرة في الحملة بالفعل.');if(stock.reservedQuantity-(stock.legacyReservedQuantity||0)<p.quantity||camp.allocatedQuantity-camp.distributedQuantity<p.quantity)fail('failed-precondition','كمية الحملة المحجوزة غير كافية.');const quantity=stock.quantity-p.quantity;
    write(rec(o,'stock',camp.stockId),{...stock,quantity,reservedQuantity:stock.reservedQuantity-p.quantity,revision:stock.revision+1,...stamp});write(rec(o,'campaigns',p.campaignId),{...camp,distributedQuantity:camp.distributedQuantity+p.quantity,revision:camp.revision+1,...stamp});
    write(rec(o,'distributions',id),{campaignId:p.campaignId,familyId:p.familyId,familyNumber:f.number,areaId:f.areaId,stockId:camp.stockId,stockName:stock.name,unit:stock.unit,quantity:p.quantity,originalQuantity:p.quantity,returnedQuantity:0,revision:1,notes:p.notes,createdAt:at,actor:u});
    write(rec(o,'stockMovements','sm_'+digest([u,op]).slice(0,40)),{stockId:camp.stockId,direction:'out',quantity:p.quantity,distributionId:id,createdAt:at,actor:u});result={...result,id};
   }else if(action==='legacyCampaignRelease'){
    const old=requireExists(await read(tx,rec(o,'legacyCampaigns',p.id)),'الحملة السابقة غير موجودة.');requireRev(old,p.expectedRevision);
    if(old.reconciledAt)fail('failed-precondition','تمت مراجعة هذا الحجز من قبل.');
    const stock=stockState(requireExists(await read(tx,rec(o,'stock',old.stockId)),'الصنف غير موجود.')),remaining=old.remainingQuantity;
    if(!Number.isSafeInteger(remaining)||remaining<0||remaining>(stock.legacyReservedQuantity||0)||remaining>stock.reservedQuantity)fail('failed-precondition','الحجز السابق غير مطابق للمخزون.');
    write(rec(o,'stock',old.stockId),{...stock,reservedQuantity:stock.reservedQuantity-remaining,legacyReservedQuantity:stock.legacyReservedQuantity-remaining,revision:stock.revision+1,...stamp});
    write(rec(o,'legacyCampaigns',p.id),{...old,reconciledAt:at,reconciledBy:u,reconciliationReason:p.reason,revision:old.revision+1,...stamp});result={...result,id:p.id,releasedQuantity:remaining};
   }else if(action==='distributionReturn'){
    const old=requireExists(await read(tx,rec(o,'distributions',p.id)),'سجل التسليم غير موجود.');requireRev(old,p.expectedRevision);
    const c=campaignState(requireExists(await read(tx,rec(o,'campaigns',old.campaignId)),'الحملة غير موجودة.')),stock=stockState(requireExists(await read(tx,rec(o,'stock',old.stockId)),'الصنف غير موجود.'));
    if(old.stockId!==c.stockId||!Number.isSafeInteger(old.originalQuantity)||!Number.isSafeInteger(old.returnedQuantity)||old.quantity+old.returnedQuantity!==old.originalQuantity||old.quantity<p.quantity||c.distributedQuantity<p.quantity)fail('failed-precondition','المرتجع يتجاوز التسليم أو يتعارض مع الرصيد.');
    const quantity=safe(stock.quantity+p.quantity,0,maxQty),reserved=stock.reservedQuantity+(c.active?p.quantity:0);
    write(rec(o,'stock',old.stockId),{...stock,quantity,reservedQuantity:reserved,revision:stock.revision+1,...stamp});write(rec(o,'campaigns',old.campaignId),{...c,distributedQuantity:c.distributedQuantity-p.quantity,revision:c.revision+1,...stamp});write(rec(o,'distributions',p.id),{...old,quantity:old.quantity-p.quantity,returnedQuantity:old.returnedQuantity+p.quantity,revision:old.revision+1,...stamp});
    write(rec(o,'stockMovements','sm_'+digest([u,op]).slice(0,40)),{stockId:old.stockId,direction:'in',quantity:p.quantity,distributionId:p.id,notes:p.reason,kind:'return',createdAt:at,actor:u});result={...result,id:p.id,revision:old.revision+1};
   }else if(action==='taskCreate'){
    const name=await targetTask(tx,o,p);if(await read(tx,rec(o,'workTasks',p.id)))fail('already-exists','المهمة موجودة.');
    const event={id:'te_'+digest([u,op]).slice(0,40),at,actor:u,action:'create',status:'new',progress:''};
    write(rec(o,'workTasks',p.id),{title:p.title,notes:p.notes,due:p.due,priority:p.priority,areaId:p.areaId,assigneeUid:p.assigneeUid,assigneeName:name,status:'new',progress:'',recentEvents:[event],revision:1,createdAt:at,...stamp});write(rec(o,'taskEvents',event.id),{...event,taskId:p.id});result={...result,id:p.id,revision:1};
   }else if(action==='taskReassign'||action==='taskUpdate'){
    const old=requireExists(await read(tx,rec(o,'workTasks',p.id)),'المهمة غير موجودة.');requireRev(old,p.expectedRevision);let next,event;
    if(action==='taskReassign'){
     const name=await targetTask(tx,o,p);next={...old,areaId:p.areaId,assigneeUid:p.assigneeUid,assigneeName:name,needsReassignment:false};event={action:'reassign',status:old.status,progress:'',areaId:p.areaId,assigneeUid:p.assigneeUid};
    }else{
     if(!s.canManage&&(!(old.assigneeUid===u||s.assigned&&old.areaId===s.areaId)||old.status==='cancelled'||p.status==='cancelled'))fail('permission-denied','المهمة أو الإجراء خارج صلاحية المستخدم.');
     if(old.needsReassignment&&!s.canManage)fail('failed-precondition','تحتاج المهمة مراجعة الإدارة.');next={...old,status:p.status,progress:p.progress};event={action:'update',status:p.status,progress:p.progress};
    }
    event={...event,id:'te_'+digest([u,op]).slice(0,40),at,actor:u};write(rec(o,'workTasks',p.id),{...next,recentEvents:[event,...(old.recentEvents||[])].slice(0,20),revision:old.revision+1,...stamp});write(rec(o,'taskEvents',event.id),{...event,taskId:p.id});result={...result,id:p.id,revision:old.revision+1};
   }else if(action==='voucher'||action==='voucherReverse'){
    let v=p,original=null;
    if(action==='voucherReverse'){
     original=requireExists(await read(tx,rec(o,'vouchers',p.id)),'السند غير موجود.');if(original.reversalOf||original.reversedBy)fail('failed-precondition','السند عكسي أو تم عكسه مسبقًا.');
     v={currency:original.currency,kind:original.kind==='receipt'?'payment':'receipt',amountMinor:original.amountMinor,party:original.party,description:p.reason};
    }
    const ledgerPath=rec(o,'financialBalances',v.currency),ledger=await read(tx,ledgerPath),counterPath=rec(o,'internal','voucherCounter'),counter=await read(tx,counterPath),amount=v.amountMinor;
    if(v.kind==='payment'&&(ledger?.balanceMinor||0)<amount)fail('failed-precondition','الرصيد المتاح غير كافٍ.');
    const receipts=safe((ledger?.receiptsMinor||0)+(v.kind==='receipt'?amount:0),0,Number.MAX_SAFE_INTEGER),payments=safe((ledger?.paymentsMinor||0)+(v.kind==='payment'?amount:0),0,Number.MAX_SAFE_INTEGER),balance=safe(receipts-payments,0,Number.MAX_SAFE_INTEGER),number=safe((counter?.last||0)+1,1,Number.MAX_SAFE_INTEGER),id='v_'+digest([u,op]).slice(0,40);
    write(ledgerPath,{currency:v.currency,receiptsMinor:receipts,paymentsMinor:payments,balanceMinor:balance,...stamp});write(counterPath,{last:number});
    write(rec(o,'vouchers',id),{...v,number,createdAt:at,actor:u,reversalOf:original?p.id:'',reversedBy:''});if(original)write(rec(o,'vouchers',p.id),{...original,reversedBy:id});result={...result,id,number,balanceMinor:balance};
   }
   for(const [path,value] of writes)put(tx,path,value);
   put(tx,operation(u,op),{action,hash,result,at});put(tx,rec(o,'audit',digest([u,op])),{actor:u,action,at,target:result.id||''});return result;
  });
 }
 return Object.freeze({command});
}
module.exports={createOperationsService,payloadFor};
