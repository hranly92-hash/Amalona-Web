/* Tenant scope controller. Does not persist records or authority to local storage. */
(function(root){
 'use strict';
 const org=x=>typeof x==='string'&&/^org_[a-f0-9]{32}$/.test(x);
 const record=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
 const areaScoped=new Set(['families','research','campaigns','distributions']);
 const permission=(s,c)=>({areas:s.canManage||s.assigned,families:s.canReadFamilies,research:s.canResearch,campaigns:s.canAid,distributions:s.canAid,stock:s.canStock,stockMovements:s.canStock,financialBalances:s.canFinance,vouchers:s.canFinance,legacyCashRegisters:s.canFinance,legacyCampaigns:s.canManage,legacyDistributions:s.canManage,legacyStaff:s.canManage,workTasks:s.canManage,myTasks:s.canWork,areaTasks:s.assigned,messages:s.canMessage,notifications:s.canMessage})[c]===true;
 const actions={researchCreate:'canManage',researchUpdate:'canResearch',stockCreate:'canStock',stockAdjust:'canStock',campaignCreate:'canManage',campaignClose:'canManage',distribute:'canAid',distributionReturn:'canManage',legacyCampaignRelease:'canManage',taskCreate:'canManage',taskReassign:'canManage',taskUpdate:'canWork',voucher:'canFinance',voucherReverse:'canFinance'};
 function createTenantSession(api){
  let generation=0,selection=null;
  const uid=()=>api.currentUser()?.uid||'';
  const close=()=>{++generation;selection=null};
  const valid=(stamp,user)=>{if(stamp!==generation||!user||uid()!==user)throw Error('تغيّر الحساب أو المؤسسة. أعد فتح مساحة العمل.');};
  async function open(institutionId){
   close();if(!org(institutionId)||!uid())throw Error('الحساب أو المؤسسة غير صالح.');const stamp=generation,who=uid();
   const scope=await api.getScope(institutionId);valid(stamp,who);
   if(scope?.institutionId!==institutionId||scope.uid!==who||!['owner','assistant','accountant','delegate','researcher'].includes(scope.role))throw Error('تعذر التحقق من نطاق المؤسسة.');
   selection=Object.freeze({...scope});return selection;
  }
  const capture=()=>{if(!selection)throw Error('اختر مؤسسة أولًا.');const who=uid(),stamp=generation;valid(stamp,selection.uid);return{scope:selection,who,stamp}};
  async function list(collection,cursor=''){
   const {scope,who,stamp}=capture();if(!permission(scope,collection))throw Error('لا تتوفر صلاحية القراءة.');
   if(cursor&&!record(cursor))throw Error('مؤشر القائمة غير صالح.');const r=await api.listRecords(scope,collection,cursor);valid(stamp,who);
   if(r?.institutionId!==scope.institutionId||r.collection!==collection||!Array.isArray(r.records)||r.records.some(x=>!record(x.id)||areaScoped.has(collection)&&!scope.canManage&&x.areaId!==scope.areaId||collection==='areas'&&!scope.canManage&&x.id!==scope.areaId||collection==='messages'&&(!Array.isArray(x.participants)||!x.participants.includes(who))||collection==='myTasks'&&x.assigneeUid!==who||collection==='areaTasks'&&x.areaId!==scope.areaId||collection==='notifications'&&x.recipientUid!==who))throw Error('تعذر التحقق من نطاق السجلات.');
   return r;
  }
  async function save(collection,id,expectedRevision,recordData,operationId){
   const {scope,who,stamp}=capture();if(!record(id)||!['areas','families'].includes(collection)||collection==='areas'&&!scope.canManage||collection==='families'&&!scope.canWriteFamilies)throw Error('لا تتوفر صلاحية الحفظ.');
   if(collection==='families'&&!scope.canManage&&recordData?.areaId!==scope.areaId)throw Error('الأسرة خارج الحارة.');
   const r=await api.saveRecord({institutionId:scope.institutionId,collection,id,expectedRevision,operationId,record:recordData});valid(stamp,who);
   if(r?.institutionId!==scope.institutionId||r.collection!==collection||r.id!==id)throw Error('تعذر التحقق من استجابة الحفظ.');return r;
  }
  async function assign(target,areaId,startsAt,endsAt,operationId){
   const {scope,who,stamp}=capture();if(!scope.canManage)throw Error('التكليف للإدارة فقط.');
   const r=await api.assignArea({institutionId:scope.institutionId,uid:target,areaId,startsAt,endsAt,operationId});valid(stamp,who);if(r?.institutionId!==scope.institutionId||r.uid!==target)throw Error('تعذر تأكيد التكليف.');return r;
  }
  async function command(action,payload,operationId){const {scope,who,stamp}=capture();if(!Object.hasOwn(actions,action)||!scope[actions[action]])throw Error('لا تتوفر صلاحية العملية.');const r=await api.command({institutionId:scope.institutionId,action,payload,operationId});valid(stamp,who);if(r?.institutionId!==scope.institutionId||r.action!==action)throw Error('تعذر تأكيد العملية.');return r;}
  async function sendMessage(recipientUid,text,operationId){const {scope,who,stamp}=capture();if(!scope.canMessage)throw Error('لا تتوفر المراسلات.');const r=await api.sendMessage({institutionId:scope.institutionId,recipientUid,text,operationId});valid(stamp,who);if(r?.institutionId!==scope.institutionId||r.recipientUid!==recipientUid)throw Error('تعذر تأكيد الإرسال.');return r;}
  async function readMessage(messageId){const {scope,who,stamp}=capture();if(!scope.canMessage||!record(messageId))throw Error('الرسالة غير صالحة.');const r=await api.readMessage({institutionId:scope.institutionId,messageId});valid(stamp,who);if(r?.institutionId!==scope.institutionId||r.id!==messageId)throw Error('تعذر تأكيد القراءة.');return r;}
  function watchNotices(onUpdate,onInvalid){const {scope,who,stamp}=capture();if(!scope.canMessage||typeof api.watchNotices!=='function')return ()=>{};return api.watchNotices(scope,items=>{try{valid(stamp,who);if(!items.every(x=>x.recipientUid===who))throw Error('wrong recipient');onUpdate(items);}catch(e){onInvalid();}},onInvalid);}
  async function migration(action,data){const {scope,who,stamp}=capture();if(scope.role!=='owner'||!['startMigration','appendMigration','listMigrations','beginActivation','activateBatch','beginRollback','rollbackBatch','beginPurge','purgeBatch'].includes(action)||typeof api[action]!=='function')throw Error('الترحيل متاح لمالك المؤسسة فقط.');const r=await api[action]({...data,institutionId:scope.institutionId});valid(stamp,who);if(r?.institutionId!==scope.institutionId||(action!=='listMigrations'&&r.planId!==data.planId))throw Error('تعذر التحقق من استجابة الترحيل.');return r;}
  async function members(){const {scope,who,stamp}=capture();if(!scope.canManage)throw Error('لا تتوفر صلاحية الإدارة.');const r=await api.listMembers(scope.institutionId);valid(stamp,who);return r}
  return Object.freeze({open,close,current:()=>selection&&selection.uid===uid()?selection:null,list,save,assign,members,command,sendMessage,readMessage,watchNotices,migration});
 }
 root.AmalonaV7TenantSession=Object.freeze({createTenantSession});
 if(typeof module!=='undefined'&&module.exports)module.exports=root.AmalonaV7TenantSession;
})(globalThis);
