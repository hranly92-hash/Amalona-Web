// Host supplies separately configured Firebase Auth, Firestore and Functions.
// Read protected data from the server; do not use the Firestore offline cache for V7 records.
export function createV7Cloud({auth,db,functions,authSdk,firestoreSdk,functionsSdk,canAccess=()=>true}){
 const verified=()=>{if(!canAccess())return null;const u=auth.currentUser;return u?.emailVerified===true&&u.providerData?.some(p=>p.providerId==='google.com')?u:null};
 const requireUser=()=>{const u=verified();if(!u?.uid)throw Error('verified Google sign in required');return u.uid};
 const capture=()=>{requireUser();return auth.currentUser};
 const check=u=>{if(verified()!==u)throw Error('session changed')};
 const call=async(name,data)=>{const u=capture();const res=await functionsSdk.httpsCallable(functions,name)(data);check(u);return res.data};
 const list=async(...path)=>{const u=capture();const r=await firestoreSdk.getDocsFromServer(firestoreSdk.collection(db,...path));check(u);return r.docs.map(d=>({...d.data(),uid:d.id}))};
 async function listRecords(scope,collection,cursor=''){
  const identity=capture(),u=identity.uid;if(scope.uid!==u||!['families','areas','research','campaigns','distributions','stock','stockMovements','vouchers','financialBalances','legacyCashRegisters','messages','notifications'].includes(collection))throw Error('invalid scope');
  const base=['v7Institutions',scope.institutionId,collection],result={institutionId:scope.institutionId,collection,records:[],nextCursor:''};
  if(collection==='areas'&&!scope.canManage){if(scope.assigned){const d=await firestoreSdk.getDocFromServer(firestoreSdk.doc(db,...base,scope.areaId));check(identity);if(d.exists())result.records=[{...d.data(),id:d.id}]}return result}
  if(collection==='families'&&!scope.canReadFamilies)throw Error('no family permission');if(collection==='legacyCashRegisters'&&!scope.canFinance)throw Error('no finance permission');
  const pageSize=collection==='legacyCashRegisters'?1:100;const filters=[];if(['families','research','campaigns','distributions'].includes(collection)&&!scope.canManage)filters.push(firestoreSdk.where('areaId','==',scope.areaId));if(collection==='messages')filters.push(firestoreSdk.where('participants','array-contains',u));if(collection==='notifications')filters.push(firestoreSdk.where('recipientUid','==',u));const timeField=collection==='messages'?'sentAt':collection==='notifications'?'createdAt':'';if(timeField){filters.push(firestoreSdk.orderBy(timeField,'desc'),firestoreSdk.orderBy(firestoreSdk.documentId(),'desc'));if(cursor){const match=/^m_(\d{13,})_[a-f0-9]{32}$/.exec(cursor);if(!match)throw Error('invalid message cursor');filters.push(firestoreSdk.startAfter(Number(match[1]),cursor))}}else{filters.push(firestoreSdk.orderBy(firestoreSdk.documentId()));if(cursor)filters.push(firestoreSdk.startAfter(cursor))};filters.push(firestoreSdk.limit(pageSize+1));
  const r=await firestoreSdk.getDocsFromServer(firestoreSdk.query(firestoreSdk.collection(db,...base),...filters));check(identity);result.records=r.docs.slice(0,pageSize).map(d=>({...d.data(),id:d.id}));if(r.size>pageSize)result.nextCursor=result.records.at(-1).id;return result;
 }
 function observeMember(scope,onInvalid){
  const identity=capture(),u=identity.uid;if(scope.uid!==u)throw Error('invalid scope');
  // For a revoked membership the rules terminate the listener. Cached snapshots
  // never authorize continued access. No sensitive data is written to a device here.
  return firestoreSdk.onSnapshot(firestoreSdk.doc(db,'v7Institutions',scope.institutionId,'members',u),{includeMetadataChanges:true},d=>{
   if(verified()!==identity){onInvalid();return}if(d.metadata.fromCache)return;
   const m=d.exists()?d.data():null;if(!m||m.status!=='active'||m.role!==scope.role||(m.revision||1)!==scope.revision)onInvalid();
  },onInvalid);
 }
 function watchNotices(scope,onUpdate,onInvalid){
  const identity=capture(),u=identity.uid;if(scope.uid!==u)throw Error('invalid scope');const q=firestoreSdk.query(firestoreSdk.collection(db,'v7Institutions',scope.institutionId,'notifications'),firestoreSdk.where('recipientUid','==',u),firestoreSdk.orderBy('createdAt','desc'),firestoreSdk.orderBy(firestoreSdk.documentId(),'desc'),firestoreSdk.limit(30));
  return firestoreSdk.onSnapshot(q,{includeMetadataChanges:true},snap=>{if(verified()!==identity){onInvalid();return}if(snap.metadata.fromCache)return;onUpdate(snap.docs.map(d=>({...d.data(),id:d.id})))},onInvalid);
 }
 return Object.freeze({currentUser:verified,onAuthChange:fn=>authSdk.onAuthStateChanged(auth,()=>fn(verified())),signIn:async()=>{if(!canAccess())throw Error('local workspace locked');const provider=new authSdk.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});const result=await authSdk.signInWithPopup(auth,provider);if(!verified()||result.user!==auth.currentUser){await authSdk.signOut(auth);throw Error('verified account required')}return result.user},signOut:()=>authSdk.signOut(auth),listMemberships:()=>list('v7Users',requireUser(),'memberships'),listRequests:org=>list('v7Institutions',org,'requests'),listMembers:org=>list('v7Institutions',org,'members'),create:data=>call('v7CreateInstitution',data),join:data=>call('v7RequestMembership',data),decide:data=>call('v7DecideMembership',data),getScope:institutionId=>call('v7GetInstitutionScope',{institutionId}),listRecords,observeMember,saveRecord:data=>call('v7SaveRecord',data),assignArea:data=>call('v7AssignMemberArea',data),command:data=>call('v7OperationalCommand',data),registerPush:data=>call('v7RegisterPush',data),unregisterPush:data=>call('v7UnregisterPush',data),sendMessage:data=>call('v7SendMessage',data),readMessage:data=>call('v7MarkMessageRead',data),watchNotices,startMigration:data=>call('v7StartFamilyMigration',data),appendMigration:data=>call('v7AppendFamilyMigration',data),listMigrations:data=>call('v7ListFamilyMigrations',data),beginActivation:data=>call('v7BeginFamilyActivation',data),activateBatch:data=>call('v7ActivateFamilyBatch',data),beginRollback:data=>call('v7BeginFamilyRollback',data),rollbackBatch:data=>call('v7RollbackFamilyBatch',data),beginPurge:data=>call('v7BeginMigrationPurge',data),purgeBatch:data=>call('v7PurgeMigrationBatch',data)});
}
