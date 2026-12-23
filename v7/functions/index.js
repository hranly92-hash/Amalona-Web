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
const {runtimeMode,requireAction,verifiedUid,guardedPilotFirestore}=require('./existing-project-release.cjs');
const {createPushService}=require('./push.cjs');
const {getMessaging}=require('firebase-admin/messaging');
initializeApp();
const existingPilotEnabled=defineBoolean('AMALONA_V7_EXISTING_PROJECT_PILOT',{default:false});
const db=scopedFirestore(getFirestore());
function serviceFor(group, scoped) {
 switch(group){
  case 'institution':return createService({db:scoped});
  case 'records':return createRecordsService({db:scoped});
  case 'operations':return createOperationsService({db:scoped});
  case 'messages':return createMessagesService({db:scoped});
  case 'migration':return createMigrationService({db:scoped});
  case 'push':return createPushService({db:scoped,sendMulticast:payload=>getMessaging().sendEachForMulticast(payload),webLink:null});
  case 'connect':return {check:auth=>{verifiedUid(auth);return scoped.runTransaction(async()=>({available:true}))}};
  default:throw new Error('Unknown V7 service');
 }
}
function callable(group, action){return onCall({region:'us-central1',maxInstances:3,timeoutSeconds:30,enforceAppCheck:true},async req=>{
 try{
  const mode=runtimeMode(process.env,existingPilotEnabled.value());
  requireAction(mode,group);
  const scoped=mode==='pilot'?guardedPilotFirestore(db,req.auth):db;
  const result=await serviceFor(group,scoped)[action](req.auth,req.data);
  return group==='connect'?{...result,mode}:result;
 }catch(e){if(e instanceof DomainError)throw new HttpsError(e.code,e.message);console.error('V7 operation failed',e?.code||'unknown');throw new HttpsError('internal','تعذر تنفيذ العملية. أعد المحاولة.');}
})}
exports.v7CheckConnection=callable('connect','check');
exports.v7CreateInstitution=callable('institution','create');
exports.v7RequestMembership=callable('institution','join');
exports.v7DecideMembership=callable('institution','decide');

exports.v7GetInstitutionScope=callable('records','getScope');
exports.v7AssignMemberArea=callable('records','assign');
exports.v7SaveRecord=callable('records','save');

exports.v7OperationalCommand=callable('operations','command');

exports.v7SendMessage=callable('messages','send');
exports.v7MarkMessageRead=callable('messages','markRead');

exports.v7StartFamilyMigration=callable('migration','start');
exports.v7AppendFamilyMigration=callable('migration','append');

exports.v7ListFamilyMigrations=callable('migration','list');
exports.v7BeginFamilyActivation=callable('migration','beginActivation');
exports.v7ActivateFamilyBatch=callable('migration','activateBatch');
exports.v7BeginFamilyRollback=callable('migration','beginRollback');
exports.v7RollbackFamilyBatch=callable('migration','rollbackBatch');
exports.v7BeginMigrationPurge=callable('migration','beginPurge');
exports.v7PurgeMigrationBatch=callable('migration','purgeBatch');

exports.v7RegisterPush=callable('push','register');
exports.v7UnregisterPush=callable('push','unregister');
// External push remains off until real device testing and release approval. Do
// not call getMessaging from the shared-project pilot or the test emulator.
// No external delivery trigger exported by this candidate.
