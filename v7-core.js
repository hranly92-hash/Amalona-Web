/* V7 synchronization primitives. No network access or mutation of source objects. */
const AmalonaV7Core=(()=>{
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
 function canonical(v){
  if(v===undefined)return 'undefined';
  if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
  if(object(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
  return JSON.stringify(v);
 }
 const equal=(a,b)=>canonical(a)===canonical(b);
 function merge(base,local,remote){
  const conflicts=[];
  function visit(b,l,r,path){
   if(equal(l,r))return copy(l);
   if(equal(l,b))return copy(r);
   if(equal(r,b))return copy(l);
   if(object(b)&&object(l)&&object(r)){
    const out=Object.create(null);
    for(const key of new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])){
     if(['__proto__','constructor','prototype'].includes(key))throw Error('Invalid field');
     const value=visit(b[key],l[key],r[key],[...path,key]);
     if(value!==undefined)out[key]=value;
    }
    return out;
   }
   // Concurrent changes to arrays and deletions vs edits require explicit resolution.
   conflicts.push({path:path.slice(),base:copy(b),local:copy(l),remote:copy(r)});
   return copy(l);
  }
  const value=visit(base,local,remote,[]);
  return {value,conflicts,canApply:conflicts.length===0};
 }
 function index(records){
  if(!Array.isArray(records))throw Error('Invalid collection');
  const m=new Map();
  for(const r of records){if(!object(r)||typeof r.id!=='string'||!r.id||m.has(r.id))throw Error('Invalid or duplicate record ID');m.set(r.id,r)}
  return m;
 }
 function collection(base,local,remote){
  const maps=[index(base),index(local),index(remote)],conflicts=[],records=[];
  for(const id of new Set(maps.flatMap(m=>[...m.keys()]))){
   const result=merge(...maps.map(m=>m.get(id)));
   if(result.value!==undefined)records.push(result.value);
   conflicts.push(...result.conflicts.map(c=>({...c,id})));
  }
  return {records,conflicts,canApply:conflicts.length===0};
 }
 function mergeBundle(base,local,remote){
  if(!base?.family||!local?.family||!remote?.family)return {canApply:false,conflicts:[{path:['family']}]};
  // Changes of identity, status, area and family membership are domain operations,
  // never silently reconciled with concurrent edits.
  for(const k of ['id','number','area','active','name','doc','phone','members','count','orphans','widows']){
   if(!equal(base.family[k],local.family[k])||!equal(base.family[k],remote.family[k]))return {canApply:false,conflicts:[{path:['family',k]}]};
  }
  // Merge only independent edits. Histories and request arrays are atomic;
  // concurrent changes to them remain explicit conflicts.
  return merge(base,local,remote);
 }
 function lease(record,{uid,area,now,checkedAt,lastSeen,offlineMs=86400000}){
  if(!record||record.uid!==uid||!uid||record.areaId!==area||!area)return {ok:false,reason:'scope'};
  if(record.active!==true||!['delegate','researcher'].includes(record.role))return {ok:false,reason:'inactive'};
  if(![now,checkedAt,lastSeen,record.startsAt,record.endsAt,offlineMs].every(Number.isFinite)||offlineMs<=0||record.endsAt<=record.startsAt)return {ok:false,reason:'invalid'};
  if(now<checkedAt||now<lastSeen)return {ok:false,reason:'clock'};
  if(now<record.startsAt||now>=record.endsAt)return {ok:false,reason:'expired'};
  if(now-checkedAt>=offlineMs)return {ok:false,reason:'refresh'};
  return {ok:true,until:Math.min(record.endsAt,checkedAt+offlineMs)};
 }
 function retryable(queue,uid,canSend){
  if(!uid||!Array.isArray(queue))return [];
  return queue.filter(q=>q&&q.sender===uid&&typeof q.encrypted==='string'&&q.encrypted.length>0&&['handover','return'].includes(q.kind)&&canSend(q));
 }
 return Object.freeze({merge,collection,mergeBundle,lease,retryable});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=AmalonaV7Core;
