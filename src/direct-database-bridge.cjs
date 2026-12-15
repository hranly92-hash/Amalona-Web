'use strict';
// Candidate bridge for canonical Amalona local family database.
// Caller supplies x32checkBundle-compatible validation; commits resulting DB with its
// existing atomic save and a compare-and-swap guard. No dependence on exchange32 dispatches.
function directDatabase({bundle,validate,copy=structuredClone,normalize=s=>String(s??'').trim(),allowMove=()=>false,now=()=>new Date().toISOString()}) {
 const id=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(s)&&!['__proto__','constructor','prototype'].includes(s);
 const equal=(a,b)=>{const sort=v=>Array.isArray(v)?v.map(sort):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;return JSON.stringify(sort(a))===JSON.stringify(sort(b))};
 const areaExists=(d,area)=>id(area)&&d.areas.some(a=>a.id===area);
 function snapshot(d,area){if(!areaExists(d,area))throw Error('Unknown area');return d.families.filter(f=>f.area===area).map(f=>copy(bundle(d,f.id)))}
 function put(d,b,existing,allocate){
  const f=copy(b.family),fid=f.id;
  if(existing){if(f.number!==existing.number)throw Error('Family number conflict');d.families[d.families.findIndex(x=>x.id===fid)]=f}
  else{if(allocate){d.seq=Math.max(Number(d.seq)||0,...d.families.map(x=>Number(x.number)||0))+1;f.number=d.seq;}d.families.push(f)}
  for(const [y,t] of Object.entries(b.tasks||{})){if(!d.cycles[y])throw Error('Unknown research year');d.cycles[y].tasks??={};d.cycles[y].tasks[fid]=copy(t)}
  // No removal by omission. A changed request can only replace its own matching ID.
  const req=new Map(d.requests.map(r=>[r.id,r]));
  for(const r of b.requests){if(req.has(r.id)&&req.get(r.id).fid!==fid)throw Error('Request ID collision');req.set(r.id,copy(r))}
  d.requests=[...req.values()];
 }
 function check(b,d,area){const f=b?.family;if(!f||!id(f.id)||f.area!==area||validate(b,d)!==true)throw Error('Invalid or out-of-area bundle');return f}
 function duplicate(d,f){return d.families.some(x=>x.id!==f.id&&((f.doc&&normalize(f.doc)===normalize(x.doc))||(f.phone&&normalize(f.phone)===normalize(x.phone)&&normalize(f.name)===normalize(x.name))))}
 // Inbound snapshot (admin -> delegate). Existing unsubmitted work stays intact;
 // compare with a known direct baseline only. No old handover is required or recovered.
 function receive(d,area,incoming,baseline=new Map()){
  if(!areaExists(d,area)||!Array.isArray(incoming)||!(baseline instanceof Map))throw Error('Invalid snapshot');
  const next=copy(d),seen=new Set(),conflicts=[],installed=[];
  for(const b of incoming){const f=check(b,next,area);if(seen.has(f.id))throw Error('Duplicate snapshot record');seen.add(f.id);
   const old=d.families.find(x=>x.id===f.id),before=old?bundle(d,f.id):null,base=baseline.get(f.id);
   if(old&&old.area!==area){conflicts.push({id:f.id,reason:'area-conflict'});continue}
   if(old&&equal(before,b)){installed.push(f.id);continue}
   if(old&&(!base||!equal(before,base))){conflicts.push({id:f.id,reason:'local-changes-preserved'});continue}
   if(duplicate(next,f)){conflicts.push({id:f.id,reason:'possible-duplicate'});continue}
   put(next,b,old,false);installed.push(f.id);
  }
  return {next,installed,conflicts}
 }
 // Apply approved merge plan to real DB on owner side. Check full authoritative baseline
 // again immediately before saving; receipts must be saved with the same local commit.
 function apply(d,area,writes,baseline,operation){
  if(!areaExists(d,area)||!Array.isArray(writes)||!(baseline instanceof Map)||!operation||!id(operation.id)||!id(operation.sender)||!(/^[a-f0-9]{64}$/).test(operation.digest))throw Error('Invalid merge plan');
  const receiptKey=operation.sender+':'+operation.id;
  const receipts=d.directExchange64?.receipts||{};
  if(Object.hasOwn(receipts,receiptKey)){if(receipts[receiptKey].digest!==operation.digest)throw Error('Operation collision');return {next:d,alreadyApplied:true}}
  const next=copy(d),seen=new Set();
  for(const w of writes){const target=w.bundle?.family?.area;const f=check(w.bundle,next,target);if(!areaExists(next,target)||w.familyId!==f.id||seen.has(f.id))throw Error('Invalid write');seen.add(f.id);
   const old=d.families.find(x=>x.id===f.id),current=old?bundle(d,f.id):null;
   if(target!==area&&(!old||old.area!==area||!allowMove(w.bundle,area,current)))throw Error('Unauthorized transfer');
   if(old&&old.area!==area)throw Error('Area conflict');
   if(!baseline.has(f.id)||!equal(current,baseline.get(f.id)))throw Error('Authoritative record changed');
   if(duplicate(next,f))throw Error('Possible duplicate family');
   put(next,w.bundle,old,true);
  }
  next.directExchange64??={receipts:{}};next.directExchange64.receipts??={};
  next.directExchange64.receipts[receiptKey]={digest:operation.digest,date:now(),area};
  return {next,alreadyApplied:false}
 }
 return {snapshot,receive,apply};
}
module.exports=directDatabase;
