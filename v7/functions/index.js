'use strict';
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {defineBoolean}=require('firebase-functions/params');
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {scopedFirestore}=require('./scoped-firestore.cjs');
const {createService,DomainError}=require('./domain.cjs');
const {createRecordsService}=require('./records.cjs');
const {createOperationsService}=require('./operations.cjs');
const {createMessagesService}=require('./messages.cjs');
const {createMigrationService}=require('./migration.cjs');
const {isIsolatedEmulator,isStagingProject}=require('./runtime-mode.cjs');
const {createPushService}=require('./push.cjs');
const {getMessaging}=require('firebase-admin/messaging');
const {onDocumentCreated}=require('firebase-functions/v2/firestore');
initializeApp();
const enabled=defineBoolean('AMALONA_V7_ENABLE',{default:false});
const pushEnabled=defineBoolean('AMALONA_V7_PUSH_ENABLE',{default:false});
const projectId=()=>process.env.GCLOUD_PROJECT||process.env.GOOGLE_CLOUD_PROJECT||'';
const stageActive=()=>isStagingProject(projectId())&&enabled.value();
const db=scopedFirestore(getFirestore());
const push=createPushService({db,sendMulticast:payload=>getMessaging().sendEachForMulticast(payload),webLink:isStagingProject(projectId())?'https://'+projectId()+'.web.app/':null});
const service=createService({db});
const records=createRecordsService({db});
const operations=createOperationsService({db});
const messages=createMessagesService({db});
const migration=createMigrationService({db});
function callable(action){return onCall({region:'us-central1',maxInstances:3,timeoutSeconds:30,enforceAppCheck:true},async req=>{
 if(!isIsolatedEmulator(process.env)&&!stageActive())throw new HttpsError('failed-precondition','الإصدار السابع غير مفعّل بعد.');
 try{return await action(req.auth,req.data)}catch(e){if(e instanceof DomainError)throw new HttpsError(e.code,e.message);console.error('V7 operation failed',e?.code||'unknown');throw new HttpsError('internal','تعذر تنفيذ العملية. أعد المحاولة.');}
})}
exports.v7CreateInstitution=callable(service.create);
exports.v7RequestMembership=callable(service.join);
exports.v7DecideMembership=callable(service.decide);

exports.v7GetInstitutionScope=callable(records.getScope);
exports.v7AssignMemberArea=callable(records.assign);
exports.v7SaveRecord=callable(records.save);

exports.v7OperationalCommand=callable(operations.command);

exports.v7SendMessage=callable(messages.send);
exports.v7MarkMessageRead=callable(messages.markRead);

exports.v7StartFamilyMigration=callable(migration.start);
exports.v7AppendFamilyMigration=callable(migration.append);

exports.v7ListFamilyMigrations=callable(migration.list);
exports.v7BeginFamilyActivation=callable(migration.beginActivation);
exports.v7ActivateFamilyBatch=callable(migration.activateBatch);
exports.v7BeginFamilyRollback=callable(migration.beginRollback);
exports.v7RollbackFamilyBatch=callable(migration.rollbackBatch);
exports.v7BeginMigrationPurge=callable(migration.beginPurge);
exports.v7PurgeMigrationBatch=callable(migration.purgeBatch);

exports.v7RegisterPush=callable(push.register);
exports.v7UnregisterPush=callable(push.unregister);
exports.v7DeliverPush=onDocumentCreated({document:'v7Institutions/{institutionId}/notifications/{noticeId}',region:'us-central1',maxInstances:2,retry:false},async event=>{
 if(isIsolatedEmulator(process.env)||!stageActive()||!pushEnabled.value())return;
 try{await push.deliver(event.params.institutionId,event.data?.data());}catch(e){console.error('V7 push delivery failed',e?.code||'unknown')}
});
