/* V7 native bridge adapter. Included only in the explicitly isolated Android staging build. */
(function(root){
 'use strict';
 const callbacks={create:'v7CreateInstitution',join:'v7RequestMembership',decide:'v7DecideMembership',getScope:'v7GetInstitutionScope',saveRecord:'v7SaveRecord',assignArea:'v7AssignMemberArea',command:'v7OperationalCommand',sendMessage:'v7SendMessage',readMessage:'v7MarkMessageRead',startMigration:'v7StartFamilyMigration',appendMigration:'v7AppendFamilyMigration',listMigrations:'v7ListFamilyMigrations',beginActivation:'v7BeginFamilyActivation',activateBatch:'v7ActivateFamilyBatch',beginRollback:'v7BeginFamilyRollback',rollbackBatch:'v7RollbackFamilyBatch',beginPurge:'v7BeginMigrationPurge',purgeBatch:'v7PurgeMigrationBatch'};
 function createNativeAdapter(bridge,canAccess,platform=root){
  const pending=new Map(),listeners=new Map(),observers=new Set();let identity=null,epoch=0,timer=null;
  const id=()=>Array.from(platform.crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
  const invalid=()=>{for(const entry of listeners.values())entry.invalid();};
  function readIdentity(){if(!canAccess())return null;try{const u=JSON.parse(bridge.identity());return u?.emailVerified===true&&typeof u.uid==='string'&&u.uid?u:null}catch(e){return null}}
  function update(){
   const next=readIdentity();
   if((identity?.uid||'')!== (next?.uid||'')||(identity?.email||'')!==(next?.email||'')){
    identity=next?Object.freeze(next):null;++epoch;invalid();for(const listener of [...observers])listener(identity);
   }return identity;
  }
  const capture=()=>{const u=update();if(!u)throw Error('verified Google account required');return {u,stamp:epoch}};
  const check=({u,stamp})=>{if(update()!==u||epoch!==stamp||!canAccess())throw Error('session changed')};
  function rpc(operation,payload={},request=id(),timeout=55000){
   return new Promise((resolve,reject)=>{const expiry=platform.setTimeout(()=>{pending.delete(request);reject(Error('تعذر الاتصال بالخدمة. أعد المحاولة.'));},timeout);
    pending.set(request,{resolve,reject,expiry,chunks:null,total:0});try{bridge.request(request,operation,JSON.stringify(payload));}catch(e){platform.clearTimeout(expiry);pending.delete(request);reject(e)}
   });
  }
  function reply(request,index,total,chunk){
   const p=pending.get(request);if(!p||!Number.isSafeInteger(index)||!Number.isSafeInteger(total)||total<1||total>400||index<0||index>=total||typeof chunk!=='string'||chunk.length>24000)return;
   if(!p.chunks){p.chunks=new Array(total);p.total=total;}if(p.total!==total||p.chunks[index]!==undefined)return;
   p.chunks[index]=chunk;p.count=(p.count||0)+1;if(p.count!==total)return;
   pending.delete(request);platform.clearTimeout(p.expiry);
   try{const r=JSON.parse(p.chunks.join(''));if(r.ok===true)p.resolve(r.value);else{const err=Error(typeof r.value==='string'?r.value:r.value?.message||'تعذر تنفيذ العملية.');if(r.value?.code)err.code=r.value.code;p.reject(err)}}catch(e){p.reject(e)}
  }
  async function guarded(operation,payload){const state=capture();const r=await rpc(operation,payload);check(state);return r}
  async function callable(name,data){return guarded('call',{name,data})}
  function watch(scope,operation,onUpdate,onInvalid){
   const state=capture();if(scope.uid!==state.u.uid)throw Error('invalid scope');const request=id();let ended=false;
   const stop=()=>{if(ended)return;ended=true;listeners.delete(request);void rpc('unsubscribe',{id:request}).catch(()=>{})};
   const fail=()=>{if(ended)return;stop();onInvalid()};
   listeners.set(request,{invalid:fail,receive:r=>{if(ended)return;try{check(state);if(r.error)throw Error('listener invalid');onUpdate(r.value)}catch(e){fail()}}});
   void rpc(operation,{institutionId:scope.institutionId},request).catch(fail);return stop;
  }
  function onAuthChange(fn){observers.add(fn);platform.queueMicrotask(()=>{if(observers.has(fn))fn(update())});if(timer===null)timer=platform.setInterval(update,1500);return()=>{observers.delete(fn);if(!observers.size&&timer!==null){platform.clearInterval(timer);timer=null;}}}
  const api={currentUser:update,onAuthChange,
   signIn:async()=>{if(!canAccess())throw Error('local workspace locked');await rpc('signIn',{},id(),120000);const u=update();if(!u)throw Error('verified account required');return u;},
   signOut:async()=>{++epoch;invalid();try{await rpc('signOut',{},id(),45000)}finally{update()}},
   listMemberships:()=>guarded('memberships',{}),listRequests:institutionId=>guarded('requests',{institutionId}),listMembers:institutionId=>guarded('members',{institutionId}),
   listRecords:(scope,collection,cursor='')=>{if(scope.uid!==update()?.uid)throw Error('invalid scope');return guarded('records',{institutionId:scope.institutionId,collection,cursor})},
   observeMember:(scope,onInvalid)=>watch(scope,'watchMember',m=>{if(!m||m.status!=='active'||m.role!==scope.role||(m.revision||1)!==scope.revision)throw Error('membership changed')},onInvalid),
   watchNotices:(scope,onUpdate,onInvalid)=>watch(scope,'watchNotices',items=>{if(!Array.isArray(items)||!items.every(x=>x.recipientUid===scope.uid))throw Error('wrong recipient');onUpdate(items)},onInvalid),
   enablePush:()=>guarded('enablePush',{}),disablePush:()=>guarded('disablePush',{})
  };
  for(const [key,name] of Object.entries(callbacks))api[key]=key==='getScope'?institutionId=>callable(name,{institutionId}):data=>callable(name,data);
  return Object.freeze({api:Object.freeze(api),reply,event:(request,r)=>listeners.get(request)?.receive(r)});
 }
 if(typeof module!=='undefined'&&module.exports){module.exports={createNativeAdapter};return}
 if(!root.AmalonaV7Native||location.origin!=='https://appassets.androidplatform.net'||!access705local()||!/^ws-[a-f0-9]{32}$/.test(access705entry?.id||''))return;
 const workspace=access705entry.id,canAccess=()=>access701ready&&!access705fault&&!access705switching&&access705local()&&access705entry.id===workspace&&access701state()==='active';
 const adapter=createNativeAdapter(root.AmalonaV7Native,canAccess);
 Object.defineProperty(root,'AmalonaV7NativeChunk',{value:adapter.reply});Object.defineProperty(root,'AmalonaV7NativeEvent',{value:adapter.event});Object.defineProperty(root,'AmalonaV7Cloud',{value:adapter.api});
 root.dispatchEvent(new Event('amalona-v7-cloud-ready'));
})(globalThis);
