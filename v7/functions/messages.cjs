'use strict';
// Direct institution-scoped messages; no ability to list another user's conversations.
const {createRecordsService,helpers:H}=require('./records.cjs');
const {fail,validUid,requireIdentity,requireOrg,requireId,requireOp,text,keys,digest,root,member,operation}=H;
const doc=(o,c,i)=>`${root(o)}/${c}/${i}`;
const manager=r=>r==='owner'||r==='assistant';
const display=m=>typeof m?.name==='string'&&m.name.trim()?m.name:({owner:'مدير المؤسسة',assistant:'مدير مساعد',delegate:'مندوب',researcher:'باحث',accountant:'محاسب'})[m?.role]||'عضو';
function createMessagesService({db,clock=()=>Date.now()}){
 const authz=createRecordsService({db,clock}),read=async(tx,p)=>{const d=await tx.get(db.doc(p));return d.exists?d.data():null},put=(tx,p,v)=>tx.set(db.doc(p),v);
 async function send(auth,data){
  const u=requireIdentity(auth);keys(data,['institutionId','recipientUid','text','operationId']);const o=requireOrg(data.institutionId),recipient=data.recipientUid,body=text(data.text,2000,true),op=requireOp(data.operationId),hash=digest(['message',o,recipient,body]);if(!validUid(recipient)||recipient===u)fail('invalid-argument','اختر مستلمًا صالحًا.');
  return db.runTransaction(async tx=>{
   const at=clock(),{inst,m,scope}=await authz.authorize(tx,o,u,at),target=await read(tx,member(o,recipient)),prior=await read(tx,operation(u,op));
   if(!target||target.status!=='active'||!['owner','assistant','accountant','researcher','delegate'].includes(target.role)||target.role==='owner'&&inst.ownerUid!==recipient||!scope.canManage&&!manager(target.role))fail('permission-denied','المستلم غير متاح في هذه المؤسسة.');
   if(prior){if(prior.hash!==hash)fail('already-exists','معرف العملية مستخدم.');return prior.result;}
   const id='m_'+String(at).padStart(13,'0')+'_'+digest([u,op]).slice(0,32),result={institutionId:o,id,recipientUid:recipient};
   put(tx,doc(o,'messages',id),{participants:[u,recipient],senderUid:u,recipientUid:recipient,senderName:display(m),recipientName:display(target),body,sentAt:at,readAt:null});
   // Notifications intentionally carry no message text or personal family data.
   put(tx,doc(o,'notifications',id),{recipientUid:recipient,kind:'message',messageId:id,createdAt:at,readAt:null});
   put(tx,operation(u,op),{action:'message',hash,result,at});return result;
  });
 }
 async function markRead(auth,data){const u=requireIdentity(auth);keys(data,['institutionId','messageId']);const o=requireOrg(data.institutionId),id=requireId(data.messageId);
  return db.runTransaction(async tx=>{const at=clock();await authz.authorize(tx,o,u,at);const msg=await read(tx,doc(o,'messages',id)),notice=await read(tx,doc(o,'notifications',id));if(!msg||!notice||msg.recipientUid!==u||notice.recipientUid!==u)fail('permission-denied','لا يمكن تعديل قراءة هذه الرسالة.');if(msg.readAt===null)put(tx,doc(o,'messages',id),{...msg,readAt:at});if(notice.readAt===null)put(tx,doc(o,'notifications',id),{...notice,readAt:at});return{institutionId:o,id,readAt:msg.readAt??at};})
 }
 return Object.freeze({send,markRead});
}
module.exports={createMessagesService};
