'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createService}=require('../functions/domain.cjs');
function setup(){
 const state=new Map();let serial=Promise.resolve(),i=0,now=Date.UTC(2026,11,18);
 const db={doc:path=>path,runTransaction(fn){const result=serial.then(async()=>{const writes=new Map(); const tx={async get(k){assert.equal(writes.size,0,'Firestore requires every transaction read before writes');return{exists:state.has(k),data:()=>structuredClone(state.get(k))}},set(k,d){writes.set(k,structuredClone(d))}};const r=await fn(tx);for(const [k,v] of writes)state.set(k,v);return r});serial=result.catch(()=>{});return result}};
 const service=createService({db,clock:()=>now,random:()=> (++i).toString(16).padStart(32,'0')});
 const auth=uid=>({uid,token:{email_verified:true,firebase:{sign_in_provider:'google.com'}}});let ops=0;const oid=()=> (++ops).toString(16).padStart(32,'0');
 const create=(uid,name='جمعية الاختبار')=>service.create(auth(uid),{name,operationId:oid()});
 const join=(uid,org)=>service.join(auth(uid),{institutionId:org,name:'عضو اختبار',operationId:oid()});
 const decide=(uid,org,target,decision,role='delegate')=>service.decide(auth(uid),{institutionId:org,uid:target,decision,role,operationId:oid()});
 return{state,service,auth,oid,create,join,decide,advance:()=>{now+=86400000}};
}
const denied=(p,code)=>assert.rejects(p,{code});
test('owner can create two distinct institutions and idempotent retry never duplicates a workspace',async()=>{
 const {state,service,auth,oid,create}=setup(),op=oid(),payload={name:'مؤسسة أ',operationId:op};
 const [a,b]=await Promise.all([service.create(auth('alice'),payload),service.create(auth('alice'),payload)]);
 assert.deepEqual(a,b);const c=await create('alice','مؤسسة ب');assert.notEqual(a.institutionId,c.institutionId);
 assert.equal(state.get('v7Accounts/alice').ownedCount,2);
 for(const x of [a,c])assert.deepEqual(state.get(`v7Institutions/${x.institutionId}/members/alice`).role,'owner');
 await denied(service.create(auth('alice'),{...payload,name:'different'}),'already-exists');
 await create('alice','مؤسسة ج');await denied(create('alice','مؤسسة د'),'resource-exhausted');
});
test('approval is tenant scoped, self-promotion and cross-tenant manager are denied',async()=>{
 const {create,join,decide,state}=setup(); const a=(await create('alice')).institutionId,b=(await create('bob')).institutionId;
 await join('delegate',a);await join('delegate',b);
 await denied(decide('delegate',a,'delegate','approve','owner'),'permission-denied');
 await denied(decide('bob',a,'delegate','approve'),'permission-denied');
 await denied(decide('alice',a,'delegate','approve','owner'),'invalid-argument');
 await decide('alice',a,'delegate','approve','researcher');
 assert.equal(state.get(`v7Users/delegate/memberships/${a}`).role,'researcher');assert.equal(state.get(`v7Users/delegate/memberships/${b}`).status,'pending');
 await decide('alice',a,'delegate','revoke');assert.equal(state.get(`v7Institutions/${a}/members/delegate`).status,'revoked');
 await decide('alice',a,'delegate','restore');assert.equal(state.get(`v7Users/delegate/memberships/${a}`).status,'active');
 await denied(decide('alice',a,'alice','revoke'),'permission-denied');
});
test('rejected or revoked member can ask again without inheriting privileges',async()=>{
 const {create,join,decide,state}=setup();const org=(await create('owner')).institutionId;
 await join('member',org);await decide('owner',org,'member','reject');await join('member',org);
 await decide('owner',org,'member','approve','accountant');await decide('owner',org,'member','revoke');await join('member',org);
 assert.equal(state.get(`v7Institutions/${org}/members/member`).status,'revoked');assert.equal(state.get(`v7Users/member/memberships/${org}`).status,'pending');
 await decide('owner',org,'member','approve','delegate');assert.equal(state.get(`v7Users/member/memberships/${org}`).role,'delegate');
});
test('verified Google identity required and input cannot select existing organization or owner',async()=>{
 const {service,auth,oid,create,join}=setup();const p={name:'A',operationId:oid()};
 await denied(service.create(null,p),'unauthenticated');await denied(service.create({uid:'x',token:{email_verified:true,firebase:{sign_in_provider:'password'}}},p),'unauthenticated');
 await denied(service.create(auth('x'),null),'invalid-argument');await denied(service.create(auth('x'),{...p,name:''}),'invalid-argument');
 const a=await create('owner');const b=await service.create(auth('x'),{...p,institutionId:a.institutionId,ownerUid:'owner'});assert.notEqual(a.institutionId,b.institutionId);
 await denied(join('x','bad/path'),'invalid-argument');await denied(join('x','org_'+'f'.repeat(32)),'not-found');
});
test('daily join limit, rejection and audit actor IDs remain separate for same operation IDs',async()=>{
 const {service,auth,oid,create,join,decide,advance,state}=setup(),orgs=[];for(let i=0;i<11;i++)orgs.push((await create(`owner${i}`)).institutionId);
 for(let i=0;i<10;i++)await join('new',orgs[i]);await denied(join('new',orgs[10]),'resource-exhausted');advance();await join('new',orgs[10]);
 const org=orgs[0],op=oid();await service.join(auth('person1'),{institutionId:org,name:'One',operationId:op});await service.join(auth('person2'),{institutionId:org,name:'Two',operationId:op});
 const logs=[...state.entries()].filter(([k,v])=>k.startsWith(`v7Institutions/${org}/audit/`)&&['person1','person2'].includes(v.actor));assert.equal(logs.length,2);
 await decide('owner0',org,'person1','approve');await denied(decide('owner0',org,'person1','approve'),'failed-precondition');
});
