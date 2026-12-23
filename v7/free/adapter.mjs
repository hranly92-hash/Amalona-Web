// Firebase Auth + Firestore only: no Functions, App Check SDK, storage, or billing.
// All privileged mutations are validated by free/firestore.rules, not trusted client checks.
const roles=new Set(['assistant','accountant','researcher','delegate']);
const publicError=message=>Object.assign(new Error(message),{publicMessage:message});
const codePattern=/^[a-f0-9]{32}$/;
const uidPattern=/^[A-Za-z0-9_-]{1,128}$/;
const orgPattern=/^[A-Za-z0-9_-]{1,128}_[123]$/;
function text(v){if(typeof v!=='string'||!v.trim()||v.trim().length>120)throw publicError('أدخل اسماً صحيحاً.');return v.trim()}
function code(v){if(typeof v!=='string'||!codePattern.test(v))throw publicError('رمز الانضمام غير صحيح.');return v}
function org(v){if(typeof v!=='string'||!orgPattern.test(v))throw publicError('معرف المؤسسة غير صحيح.');return v}
function uid(v){if(typeof v!=='string'||!uidPattern.test(v))throw publicError('معرف الحساب غير صحيح.');return v}
function role(v){if(!roles.has(v))throw publicError('اختر دوراً صحيحاً.');return v}
function randomCode(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')}
export function createFreeInstitutionCloud({auth,db,authSdk,firestoreSdk:s,canAccess=()=>true}){
 const currentUser=()=>{const u=auth.currentUser;return canAccess()&&u?.emailVerified===true&&uidPattern.test(u.uid||'')&&u.providerData?.some(p=>p.providerId==='google.com')?u:null};
 const capture=()=>{const u=currentUser();if(!u)throw publicError('اربط حساب Google المؤكد أولاً.');return u};
 const check=u=>{if(currentUser()!==u)throw publicError('تغير الحساب أو مساحة العمل.');};
 const doc=(...p)=>s.doc(db,...p),root=o=>doc('freeV7Institutions',org(o)),account=u=>doc('freeV7Accounts',uid(u)),invite=c=>doc('freeV7Invites',code(c)),member=(o,u)=>doc('freeV7Institutions',org(o),'members',uid(u)),request=(o,u)=>doc('freeV7Institutions',org(o),'requests',uid(u)),index=(o,u)=>doc('freeV7Users',uid(u),'memberships',org(o));
 const stamp=()=>s.serverTimestamp();
 const row=(o,name,role,status,revision)=>({institutionId:o,name,role,status,revision,updatedAt:stamp()});
 const mrow=(u,role,status,revision)=>({uid:u,role,status,revision,updatedAt:stamp()});
 const run=async fn=>{const u=capture();const result=await s.runTransaction(db,async tx=>{check(u);const result=await fn(tx,u);check(u);return result});check(u);return result};
 const read=async p=>{const u=capture(),d=await s.getDocFromServer(p);check(u);return d};
 const list=async (...path)=>{const u=capture(),out=[];let last;
  // No composite indexes, no persistent record cache, and bounded pagination.
  for(let page=0;page<20;page++){const filters=[s.orderBy(s.documentId()),s.limit(100)];if(last)filters.push(s.startAfter(last));const snap=await s.getDocsFromServer(s.query(s.collection(db,...path),...filters));check(u);out.push(...snap.docs.map(d=>({...d.data(),uid:d.id})));if(snap.size<100)return out;last=snap.docs.at(-1);}
  throw publicError('القائمة كبيرة. يلزم فتحها على دفعات. لم تُعرض قائمة ناقصة.');
 };
 async function create(data){
  const name=text(data?.name),op=code(data?.operationId);
  return run(async(tx,u)=>{
   const a=await tx.get(account(u.uid)),old=a.exists()?a.data():null;
   if(old?.lastOperationId===op)return {institutionId:old.lastInstitutionId,status:'active'};
   const slot=(old?.ownedCount||0)+1;if(slot>3)throw publicError('وصلت إلى الحد الحالي: ثلاث مؤسسات لكل حساب مالك.');
   const o=u.uid+'_'+slot;
   tx.set(account(u.uid),{ownedCount:slot,lastInstitutionId:o,lastOperationId:op,updatedAt:stamp()});
   tx.set(root(o),{name,ownerUid:u.uid,slot,inviteCode:op,active:true,createdAt:stamp(),updatedAt:stamp()});
   tx.set(invite(op),{institutionId:o,name,createdAt:stamp()});
   tx.set(member(o,u.uid),mrow(u.uid,'owner','active',1));tx.set(index(o,u.uid),row(o,name,'owner','active',1));
   return {institutionId:o,status:'active'};
  });
 }
 async function join(data){
  const name=text(data?.name),c=code(data?.institutionId);
  return run(async(tx,u)=>{
   const i=await tx.get(invite(c));if(!i.exists())throw publicError('رمز الانضمام غير متاح.');
   const o=org(i.data().institutionId),institutionName=text(i.data().name);
   const r=await tx.get(request(o,u.uid));const old=r.exists()?r.data():null;
   if(old&&old.status!=='rejected')return {institutionId:o,status:old.status};
   if(old?.updatedAt?.toMillis&&Date.now()<old.updatedAt.toMillis()+60000)throw publicError('انتظر دقيقة قبل إعادة الطلب.');
   const revision=(old?.revision||0)+1;
   tx.set(request(o,u.uid),{uid:u.uid,name,inviteCode:c,status:'pending',role:'',revision,createdAt:old?.createdAt||stamp(),updatedAt:stamp()});
   tx.set(index(o,u.uid),row(o,institutionName,'','pending',revision));
   return {institutionId:o,status:'pending'};
  });
 }
 async function decide(data){
  const o=org(data?.institutionId),target=uid(data?.uid),decision=data?.decision;
  if(!['approve','reject','revoke','restore','role'].includes(decision))throw publicError('الإجراء غير صالح.');
  return run(async(tx,u)=>{
   if(target===u.uid)throw publicError('لا يمكن تغيير صلاحيات مالك المؤسسة.');
   const g=await tx.get(root(o)),r=await tx.get(request(o,target)),m=await tx.get(member(o,target));
   if(!g.exists()||g.data().ownerUid!==u.uid)throw publicError('هذا الإجراء للمالك فقط.');
   const name=g.data().name;
   if(decision==='approve'||decision==='reject'){
    if(!r.exists())throw publicError('الطلب غير موجود.');
    const old=r.data(),status=decision==='approve'?'approved':'rejected',selected=decision==='approve'?role(data.role):'';
    if(old.status===status&&old.role===selected)return {status};
    if(old.status!=='pending'||m.exists())throw publicError('تغير وضع الطلب. حدّث القائمة.');
    const revision=old.revision+1;
    tx.set(request(o,target),{...old,status,role:selected,revision,updatedAt:stamp()});
    if(status==='approved')tx.set(member(o,target),mrow(target,selected,'active',revision));
    tx.set(index(o,target),row(o,name,selected,status==='approved'?'active':'rejected',revision));
    return {status};
   }
   if(!m.exists()||m.data().role==='owner')throw publicError('العضو غير موجود أو محمي.');
   const old=m.data(),selected=decision==='role'?role(data.role):old.role,status=decision==='revoke'?'revoked':decision==='restore'?'active':old.status;
   if(decision==='role'&&old.status!=='active')throw publicError('استعد العضوية قبل تغيير الدور.');
   if(old.status===status&&old.role===selected)return {status};
   const revision=old.revision+1;
   tx.set(member(o,target),mrow(target,selected,status,revision));tx.set(index(o,target),row(o,name,selected,status,revision));
   return {status};
  });
 }
 async function rotateInvite(o){
  o=org(o);const c=randomCode();
  return run(async(tx,u)=>{
   const d=await tx.get(root(o));if(!d.exists()||d.data().ownerUid!==u.uid)throw publicError('هذا الإجراء للمالك فقط.');
   const g=d.data();
   tx.update(root(o),{inviteCode:c,updatedAt:stamp()});
   tx.set(invite(c),{institutionId:o,name:g.name,createdAt:stamp()});tx.delete(invite(g.inviteCode));return c;
  });
 }
 return Object.freeze({
  freeMode:true,currentUser,onAuthChange:fn=>authSdk.onAuthStateChanged(auth,()=>fn(currentUser())),
  signIn:async()=>{if(!canAccess())throw publicError('افتح مساحة العمل المحمية أولاً.');const p=new authSdk.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});const result=await authSdk.signInWithPopup(auth,p);
   if(result.user!==currentUser()){await authSdk.signOut(auth);throw publicError('يلزم حساب Google مؤكد.');}return result.user;},
  signOut:()=>authSdk.signOut(auth),
  listMemberships:()=>list('freeV7Users',capture().uid,'memberships'),
  listRequests:o=>list('freeV7Institutions',org(o),'requests'),
  listMembers:o=>list('freeV7Institutions',org(o),'members'),
  create,join,decide,rotateInvite,getInvite:async o=>{const d=await read(root(o));if(!d.exists())throw publicError('المؤسسة غير متاحة.');return code(d.data().inviteCode);}
 });
}
