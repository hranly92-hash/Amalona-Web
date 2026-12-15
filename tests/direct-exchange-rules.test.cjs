const fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,writeBatch,serverTimestamp,Timestamp}=require('firebase/firestore');
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-amalona',firestore:{rules:fs.readFileSync('firestore.direct-exchange.candidate.rules','utf8')}});
 try{
 await env.clearFirestore();const now=Date.now();
 await env.withSecurityRulesDisabled(async c=>{
 const db=c.firestore();await setDoc(doc(db,'institution/governance'),{ownerUid:'owner'});
 for(const [uid,area,active,end,exchange] of [['alice','a',true,now+86400000,true],['bob','a',true,now+86400000,true],['other','b',true,now+86400000,true],['expired','a',true,now-1,true],['stopped','a',false,now+86400000,true],['denied','a',true,now+86400000,false]])
 await setDoc(doc(db,'institution/governance/members',uid),{role:'delegate',areaId:area,active,startsAt:Timestamp.fromMillis(now-86400000),endsAt:Timestamp.fromMillis(end),permissions:{exchange,progress:true,probe:true}});
 });
 const auth=uid=>env.authenticatedContext(uid,{email_verified:true,firebase:{sign_in_provider:'google.com'}}).firestore();
 const owner=auth('owner'),alice=auth('alice'),bob=auth('bob'),other=auth('other');
 const digest='a'.repeat(64);
 const ref=(db,member='alice',area='a',operation='op1')=>doc(db,'institution/governance/directExchange',member,'areas',area,'operations',operation);
 function send(db,sender,member,area,operation,direction,extra={},part='0'){
 const b=writeBatch(db),p=ref(db,member,area,operation);
 b.set(p,{protocol:4,direction,sender,member,area,parts:1,digest,createdAt:serverTimestamp(),...extra});
 b.set(doc(p,'chunks',part),{index:0,content:'synthetic-test'});return b.commit();
 }
 function receipt(db,actor,operation,type,d=digest,device='device1'){return setDoc(doc(ref(db,'alice','a',operation),'receipts',type),{digest:d,actor,...(type==='received'?{}:{device}),createdAt:serverTimestamp()})}
 // Retired cloud handovers are read-only; no old pending cycle can create a new write.
 const legacy=(db,id)=>doc(db,'institution/governance/mailboxes','alice','areas','a','parcels',id);
 await env.withSecurityRulesDisabled(async c=>{await setDoc(legacy(c.firestore(),'old'),{kind:'return',dispatch:'oldbase',sender:'alice',protocol:3,parts:1,createdAt:Timestamp.fromMillis(now)})});
 await assertSucceeds(getDoc(legacy(owner,'old')));
 await assertFails(setDoc(legacy(alice,'new'),{kind:'return',dispatch:'oldbase',sender:'alice',protocol:3,parts:1,createdAt:serverTimestamp()}));
 await assertFails(setDoc(doc(legacy(owner,'old'),'receipts','merged'),{mergedAt:serverTimestamp(),mergedBy:'owner'}));
 // Delegate can submit before any initial dispatch or previous delivery.
 await assertSucceeds(send(alice,'alice','alice','a','op1','toAdmin'));
 await assertSucceeds(getDoc(ref(owner)));await assertSucceeds(getDoc(doc(ref(owner),'chunks','0')));
 await assertFails(getDoc(ref(bob)));await assertFails(getDoc(ref(other)));await assertFails(getDoc(ref(env.unauthenticatedContext().firestore())));
 await assertFails(send(alice,'alice','alice','a','op1','toAdmin'));
 await assertFails(send(alice,'alice','alice','b','op2','toAdmin'));
 await assertFails(send(alice,'alice','bob','a','op2','toAdmin'));
 await assertFails(send(alice,'owner','alice','a','op2','toAdmin'));
 await assertFails(send(alice,'alice','alice','a','op2','toMember'));
 await assertFails(send(owner,'owner','alice','a','op2','toAdmin'));
 for(const uid of ['expired','stopped','denied'])await assertFails(send(auth(uid),uid,uid,'a','op2','toAdmin'));
 await assertFails(send(owner,'owner','expired','a','op2','toMember'));
 await assertFails(send(owner,'owner','alice','a','op2','toMember',{plaintext:'secret'}));
 await assertFails(send(owner,'owner','alice','a','op2','toMember',{digest:'bad'}));
 await assertFails(send(owner,'owner','alice','a','op2','toMember',{},'1'));
 await assertSucceeds(send(owner,'owner','alice','a','op2','toMember'));
 await assertSucceeds(getDoc(ref(alice,'alice','a','op2')));
 await assertFails(setDoc(doc(ref(owner),'chunks','1'),{index:1,content:'late'}));
 await assertFails(receipt(alice,'alice','op1','merged'));
 await assertFails(receipt(owner,'owner','op2','received'));
 await assertFails(receipt(owner,'owner','op1','merged','b'.repeat(64)));
 await assertFails(receipt(owner,'owner','op1','merged'));
 await assertFails(receipt(alice,'alice','op1','claim'));
 await assertSucceeds(receipt(owner,'owner','op1','claim'));
 await assertFails(receipt(owner,'owner','op1','claim',digest,'device2'));
 await assertFails(receipt(owner,'owner','op1','merged',digest,'device2'));
 await assertFails(getDoc(doc(ref(alice),'receipts','claim')));
 await assertSucceeds(receipt(owner,'owner','op1','merged'));
 await assertFails(receipt(owner,'owner','op1','merged'));
 await assertSucceeds(receipt(alice,'alice','op2','received'));
 await assertSucceeds(send(alice,'alice','alice','a','op3','toAdmin'));
 await assertSucceeds(receipt(owner,'owner','op3','claim'));
 const resultRef=doc(ref(owner,'alice','a','op3'),'receipts','merged');
 const result={familyId:'f',submittedHash:'synthetic',revision:2,hash:'synthetic',number:10,area:'a',compatible:true};
 const resultDoc={digest,actor:'owner',device:'device1',createdAt:serverTimestamp(),results:[result]};
 await assertFails(setDoc(resultRef,{...resultDoc,results:Array(101).fill(result)}));
 await assertFails(setDoc(resultRef,{...resultDoc,results:'bad'}));
 await assertSucceeds(setDoc(resultRef,resultDoc));
 await assertSucceeds(getDoc(doc(ref(alice,'alice','a','op3'),'receipts','merged')));
 await assertFails(getDoc(doc(ref(bob,'alice','a','op3'),'receipts','merged')));


 // Full transport round trip using the actual Firebase SDK and the rules emulator.
 // Separate authenticated clients and actual immutable chunk writes, not mock SDK.
 const assert=require('node:assert/strict'),sdk=require('firebase/firestore');
 const transport=require('../src/direct-record-transport.cjs')(require('node:crypto').webcrypto);
 const core=require('../src/direct-record-exchange.cjs');
 const ownRoot=doc(owner,'institution/governance'),memberRoot=doc(alice,'institution/governance');
 const makeMeta=(direction,id)=>({operationId:id,direction,sender:direction==='toAdmin'?'alice':'owner',member:'alice',area:'a',recipient:direction==='toAdmin'?'owner':'alice'});
 const initial={family:{id:'synthetic-family',name:'Initial',area:'a',number:1,active:true},tasks:{},requests:[]};
 const down=makeMeta('toMember','real-snapshot');
 const prepared=await transport.prepare(down,{protocol:4,kind:'snapshot',records:[{familyId:initial.family.id,revision:1,bundle:initial}]});
 const guard=()=>{};
 assert.equal(await transport.upload(sdk,owner,ownRoot,prepared,guard),'sent');
 assert.equal(await transport.upload(sdk,owner,ownRoot,prepared,guard),'already-sent');
 const loaded=await transport.open(await transport.fetchPrepared(sdk,memberRoot,down,guard),'alice');
 assert.deepEqual(loaded.records[0].bundle,initial);
 await assertFails(transport.fetchPrepared(sdk,doc(other,'institution/governance'),down,guard));
 const up=makeMeta('toAdmin','real-update');
 const update={protocol:4,operationId:up.operationId,sender:'alice',area:'a',changes:[{familyId:initial.family.id,baseRevision:1,bundle:{...initial,family:{...initial.family,name:'Updated'}}}]};
 const envelope=await transport.prepare(up,update);
 assert.equal(await transport.upload(sdk,alice,memberRoot,envelope,guard),'sent');
 const incoming=await transport.open(await transport.fetchPrepared(sdk,ownRoot,up,guard),'owner');
 const plan=core.planMerge(incoming,{uid:'alice',area:'a',active:true,exchange:true},new Map([[initial.family.id,loaded.records[0]]]),null,()=>true,()=>false);
 assert.equal(plan.status,'ready');assert.equal(plan.writes[0].revision,2);
 assert.equal(plan.writes[0].bundle.family.name,'Updated');
 await assertSucceeds(receipt(owner,'owner',up.operationId,'claim',envelope.digest));
 await assertSucceeds(receipt(owner,'owner',up.operationId,'merged',envelope.digest));
 const confirmation=await getDoc(doc(ref(alice,'alice','a',up.operationId),'receipts','merged'));
 assert.equal(confirmation.data().digest,envelope.digest);
 assert.equal(await transport.upload(sdk,alice,memberRoot,envelope,guard),'already-sent');
 console.log('ACTUAL FIREBASE SDK DIRECT EXCHANGE ROUND TRIP PASSED');
 console.log('DIRECT EXCHANGE RULES PASSED');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
