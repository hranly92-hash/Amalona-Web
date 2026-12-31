'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{createNativeAdapter}=require('../android/native-adapter.js');
function setup(){let user={uid:'owner',email:'owner@example.test',emailVerified:true},unlocked=true;const requests=[],bridge={identity:()=>JSON.stringify(user),request:(id,operation,payload)=>requests.push({id,operation,payload:JSON.parse(payload)})},adapter=createNativeAdapter(bridge,()=>unlocked);
 const answer=(request,value,ok=true)=>{const s=JSON.stringify({ok,value}),parts=s.match(/.{1,24000}/gs);for(let i=parts.length-1;i>=0;i--)adapter.reply(request.id,i,parts.length,parts[i]);};
 return{...adapter,requests,answer,setUser:u=>user=u,lock:()=>unlocked=false,unlock:()=>unlocked=true};
}
test('native adapter gates requests at local PIN and discards result after lock or account change',async()=>{const s=setup();assert.equal(s.api.currentUser().uid,'owner');const p=s.api.getScope('a');assert.deepEqual(s.requests.at(-1).payload,{name:'v7GetInstitutionScope',data:{institutionId:'a'}});s.lock();s.answer(s.requests.at(-1),{institutionId:'a'});await assert.rejects(p,/session changed/);assert.equal(s.api.currentUser(),null);await assert.rejects(s.api.listMemberships(),/verified/);
 s.unlock();const p2=s.api.listMemberships();s.setUser({uid:'other',emailVerified:true});s.answer(s.requests.at(-1),[]);await assert.rejects(p2,/session changed/);
});
test('large response is assembled from out-of-order chunks and errors retain callable code',async()=>{const s=setup();const p=s.api.listMemberships(),data=[{name:'a'.repeat(85000)}];s.answer(s.requests.at(-1),data);assert.deepEqual(await p,data);
 const denied=s.api.getScope('a');s.answer(s.requests.at(-1),{message:'no access',code:'functions/permission-denied'},false);await assert.rejects(denied,{code:'functions/permission-denied'});
});
test('member listeners invalidate on membership revocation, and remove subscription',async()=>{const s=setup();let invalid=0;const stop=s.api.observeMember({uid:'owner',institutionId:'org',role:'delegate',revision:1},()=>invalid++);const sub=s.requests.at(-1);s.answer(sub,true);s.event(sub.id,{error:false,value:{status:'active',role:'delegate',revision:1}});assert.equal(invalid,0);s.event(sub.id,{error:false,value:{status:'revoked',role:'delegate',revision:2}});assert.equal(invalid,1);const unsub=s.requests.at(-1);assert.equal(unsub.operation,'unsubscribe');s.answer(unsub,true);stop();
});
