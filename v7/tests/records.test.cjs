'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createRecordsService}=require('../functions/records.cjs');
const {createService}=require('../functions/domain.cjs');
function setup(){
 const state=new Map();let tail=Promise.resolve(),seq=0,orgSeq=0,now=Date.UTC(2026,11,18);
 const db={doc:path=>path,runTransaction(fn){const p=tail.then(async()=>{const writes=new Map();const result=await fn({get:async k=>{assert.equal(writes.size,0,'read before write');return {exists:state.has(k),data:()=>structuredClone(state.get(k))}},set:(k,d)=>writes.set(k,structuredClone(d))});for(const [k,v] of writes)state.set(k,v);return result});tail=p.catch(()=>{});return p}};
 const auth=uid=>({uid,token:{email_verified:true,firebase:{sign_in_provider:'google.com'}}}),op=()=> (++seq).toString(16).padStart(32,'0');
 const accounts=createService({db,clock:()=>now,random:()=> (++orgSeq).toString(16).padStart(32,'0')});
 const records=createRecordsService({db,clock:()=>now});
 const create=async(uid,name)=> (await accounts.create(auth(uid),{name,operationId:op()})).institutionId;
 const grant=async(owner,org,uid,role)=>{await accounts.join(auth(uid),{institutionId:org,name:uid,operationId:op()});await accounts.decide(auth(owner),{institutionId:org,uid,role,decision:'approve',operationId:op()})};
 const put=(uid,org,collection,id,record,expectedRevision=0,operationId=op())=>records.save(auth(uid),{institutionId:org,collection,id,record,expectedRevision,operationId});
 const scope=(uid,org)=>records.getScope(auth(uid),{institutionId:org});
 const assign=(owner,org,uid,areaId,startsAt=now-1000,endsAt=now+86400000)=>records.assign(auth(owner),{institutionId:org,uid,areaId,startsAt,endsAt,operationId:op()});
 const family=(areaId,name='أسرة اختبار')=>({name,areaId,count:4,orphans:1,widows:0,active:true});
 return{state,auth,op,accounts,records,create,grant,put,scope,assign,family,advance:ms=>now+=ms,now:()=>now};
}
const denied=(p,code)=>assert.rejects(p,{code});
test('separate institutions have independently numbered families even with identical record IDs',async()=>{
 const s=setup(),a=await s.create('owner','جهة أ'),b=await s.create('owner','جهة ب');await s.put('owner',a,'areas','same',{name:'أ'});await s.put('owner',b,'areas','same',{name:'ب'});
 const x=await s.put('owner',a,'families','same',s.family('same','أ'));const y=await s.put('owner',b,'families','same',s.family('same','ب'));assert.equal(x.number,1001);assert.equal(y.number,1001);assert.equal(s.state.get(`v7Institutions/${a}/families/same`).name,'أ');assert.equal(s.state.get(`v7Institutions/${b}/families/same`).name,'ب');
 const z=await Promise.all([s.put('owner',a,'families','next',s.family('same')),s.put('owner',a,'families','other',s.family('same'))]);assert.deepEqual(z.map(r=>r.number).sort(),[1002,1003]);
});
test('unauthorized identity, outsider, pending, accountant and unassigned delegate cannot write family records',async()=>{
 const s=setup(),a=await s.create('owner','مؤسسة');await s.put('owner',a,'areas','a',{name:'حي'});await s.grant('owner',a,'delegate','delegate');await s.grant('owner',a,'cash','accountant');
 assert.equal((await s.scope('delegate',a)).canReadFamilies,false);assert.equal((await s.scope('cash',a)).canWriteFamilies,false);
 for(const u of ['delegate','cash','outsider'])await denied(s.put(u,a,'families','f',s.family('a')),'permission-denied');
 await denied(s.records.getScope({uid:'owner',token:{email_verified:false}},{institutionId:a}),'unauthenticated');await denied(s.scope('outsider',a),'permission-denied');
});
test('delegate access scoped to assigned area and time; assistant manages areas and assignments',async()=>{
 const s=setup(),a=await s.create('owner','مؤسسة أ'),b=await s.create('other','مؤسسة ب');await s.grant('owner',a,'assistant','assistant');await s.grant('owner',a,'d','delegate');
 await s.put('assistant',a,'areas','a1',{name:'حارة 1'});await s.put('assistant',a,'areas','a2',{name:'حارة 2'});await s.put('other',b,'areas','b1',{name:'حارة ب'});
 await denied(s.assign('assistant',a,'d','b1'),'failed-precondition');await denied(s.assign('d',a,'assistant','a1'),'permission-denied');await s.assign('assistant',a,'d','a1');
 assert.equal((await s.scope('d',a)).areaId,'a1');await s.put('d',a,'families','f',s.family('a1'));await denied(s.put('d',a,'families','other',s.family('a2')),'permission-denied');await denied(s.put('d',a,'families','f',s.family('a2'),1),'permission-denied');
 await s.put('assistant',a,'families','f',s.family('a2'),1);await denied(s.put('d',a,'families','f',s.family('a1'),2),'permission-denied');
 s.advance(86400001);assert.equal((await s.scope('d',a)).assigned,false);await denied(s.put('d',a,'families','x',s.family('a1')),'permission-denied');
});
test('revision conflicts and retry safety; no unsupported field or area injection',async()=>{
 const s=setup(),a=await s.create('owner','مؤسسة');await s.put('owner',a,'areas','a',{name:'حارة'});const op=s.op(),f=s.family('a');const x=await s.put('owner',a,'families','f',f,0,op);assert.deepEqual(await s.put('owner',a,'families','f',f,0,op),x);
 await denied(s.put('owner',a,'families','f',{...f,name:'آخر'},0,op),'already-exists');await denied(s.put('owner',a,'families','f',f,0),'aborted');await denied(s.put('owner',a,'families','g',{...f,ownerUid:'evil'}),'invalid-argument');await denied(s.put('owner',a,'families','g',s.family('unknown')),'failed-precondition');await denied(s.put('owner',a,'finance','g',{amount:100}),'invalid-argument');
 const archived=await s.put('owner',a,'families','f',{...f,active:false},1);assert.equal(archived.revision,2);assert.equal(archived.number,x.number);
});
test('revoking active membership denies old tenant scope and preserves stored records',async()=>{
 const s=setup(),a=await s.create('owner','جهة');await s.put('owner',a,'areas','a',{name:'حي'});await s.grant('owner',a,'d','researcher');await s.assign('owner',a,'d','a');await s.put('d',a,'families','f',s.family('a'));
 await s.accounts.decide(s.auth('owner'),{institutionId:a,uid:'d',decision:'revoke',operationId:s.op()});await denied(s.scope('d',a),'permission-denied');await denied(s.put('d',a,'families','z',s.family('a')),'permission-denied');assert.ok(s.state.has(`v7Institutions/${a}/families/f`));
});
