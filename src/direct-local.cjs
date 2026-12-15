'use strict';
// Independent local workspaces exchange encrypted files, not cloud mailboxes.
// The workspace binding is a recipient check, not a delivery-cycle dependency.
function directLocal({copy=structuredClone,validId,validWorkspace,hash,validateBundle,core,database,aid,work=null,now=()=>new Date().toISOString()}){
 function check(p){
  if(!p||p.format!=='amalona-local-direct-v2'||!validWorkspace(p.source)||!validId(p.area)||!validId(p.id)||!['snapshot','update'].includes(p.kind)||!Array.isArray(p.records)||p.records.length>10000)throw Error('Invalid local exchange');
  if(p.kind==='snapshot'?p.target!==null:!validWorkspace(p.target))throw Error('Invalid destination');
  if(new Set(p.records.map(r=>r?.familyId)).size!==p.records.length||p.records.some(r=>!validId(r?.familyId)||r.bundle?.family?.id!==r.familyId))throw Error('Invalid record set');
 }
 async function snapshot(d,source,area,id){
  if(d.exchange32?.field||!d.areas.some(a=>a.id===area))throw Error('Owner workspace required');
  const records=[];for(const b of database.snapshot(d,area))records.push({familyId:b.family.id,baseHash:await hash(b),bundle:b});
  const p={format:'amalona-local-direct-v2',kind:'snapshot',source,target:null,area,id,year:d.year,areas:d.areas.map(a=>({id:a.id,name:a.name})),years:Object.keys(d.cycles),records,aid:aid.scope(d,area),...(work?{work:work.scope(d,area)}:{})};
  check(p);return p
 }
 async function receive(d,p,workspace){
  check(p);if(p.kind!=='snapshot'||p.source===workspace)throw Error('Wrong source');
  const old=d.exchange32?.field;
  if(old&&(old.area!==p.area||old.local705!==p.source))throw Error('Another local workspace');
  if(!old&&(d.families.length||d.areas.length||d.staff.length||d.campaigns.length||d.stock.length||d.logs.length))throw Error('Not an empty delegate workspace');
  const next=copy(d);next.directExchange64??={};const state=next.directExchange64;state.localReceived??={};state.localBaseline??={};
  const digest=await hash(p);
  if(state.localReceived[p.id]){if(state.localReceived[p.id]!==digest)throw Error('Operation collision');return d}
  if(!Array.isArray(p.areas)||p.areas.length>5000||p.areas.some(a=>!validId(a?.id)||typeof a.name!=='string'||!a.name.trim())||!p.areas.some(a=>a.id===p.area)||new Set(p.areas.map(a=>a.id)).size!==p.areas.length||!Array.isArray(p.years)||!Number.isInteger(p.year)||!p.years.includes(String(p.year))||p.years.some(y=>!/^20[0-9]{2}$/.test(y)))throw Error('Invalid area catalog');
  for(const a of p.areas)if(!next.areas.some(x=>x.id===a.id))next.areas.push(copy(a));
  for(const y of p.years)next.cycles[y]??={year:Number(y),started:now().slice(0,10),tasks:{}};
  next.year=p.year;
  const incoming=[],baseline=new Map();
  for(const r of p.records){
   if(r.bundle.family.area!==p.area||!validateBundle(r.bundle,next)||await hash(r.bundle)!==r.baseHash)throw Error('Invalid snapshot record');
   const current=next.families.some(f=>f.id===r.familyId)?database.snapshot(next,p.area).find(b=>b.family.id===r.familyId):null;
   const prior=state.localBaseline[r.familyId]||old?.base?.[r.familyId];
   if(current){const h=await hash(current);if(h!==r.baseHash&&h!==prior){if(prior===r.baseHash)state.localBaseline[r.familyId]=r.baseHash;continue}baseline.set(r.familyId,current)}
   else if(next.families.some(f=>f.id===r.familyId))throw Error('Family exists outside source area');
   incoming.push(r.bundle);state.localBaseline[r.familyId]=r.baseHash;
  }
  const plan=database.receive(next,p.area,incoming,baseline);
  if(plan.conflicts.length)throw Error('Conflicting local family records');
  let result=aid.receive(plan.next,p.area,p.aid);
  if(work&&p.work!==undefined)result=work.receive(result,p.area,p.work);
  result.exchange32??={dispatches:[],receipts:[],field:null};
  result.exchange32.field={...(old||{}),id:'local-direct-'+p.area,area:p.area,local705:p.source,base:copy(result.directExchange64.localBaseline),created:now(),exported:false,direct64:true};
  result.directExchange64.localReceived[p.id]=digest;return result
 }
 async function merge(d,p,workspace,approved=false){
  check(p);if(p.kind!=='update'||p.target!==workspace||p.source===workspace||d.exchange32?.field||!d.areas.some(a=>a.id===p.area))throw Error('Wrong administration workspace');
  const digest=await hash(p),key=p.source+':'+p.id;
  if(d.directExchange64?.localReceipts?.[key]){if(d.directExchange64.localReceipts[key]!==digest)throw Error('Operation collision');return {next:d,alreadyApplied:true,conflicts:[]}}
  let next=copy(d),review=[],changes=[];
  for(const row of p.records){
   const b=row.bundle,id=row.familyId;
   if(!validateBundle(b,next))throw Error('Invalid family');
   const current=database.snapshot(next,p.area).find(x=>x.family.id===id);
   if(!current&&next.families.some(x=>x.id===id))throw Error('Family outside source area');
   if(current&&await hash(current)===await hash(b))continue;
   if(!current&&b.family.area!==p.area)throw Error('Transfer requires existing family');
   if(b.family.area!==p.area&&!core.validMove(b,p.area))throw Error('Unauthorized transfer');
   if(!current&&!b.requests.some(r=>r.kind==='new'&&r.state==='approved'&&r.area===p.area)||current&&(!row.baseHash||await hash(current)!==row.baseHash))review.push({familyId:id,before:current||null,after:b});
   changes.push({familyId:id,bundle:b,current:current||null});
  }
  if(review.length&&!approved)return {next:d,conflicts:review};
  // The UI checks the full original database stamp before approval.
  const baseline=new Map(changes.map(x=>[x.familyId,x.current]));
  const result=database.apply(next,p.area,changes,baseline,{id:p.id,sender:p.source,digest:await (async()=>{const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(digest));return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')})()});
  next=result.next;
  if(p.deltas?.length)next=aid.apply(next,p.area,p.deltas).next;
  if(work&&p.work!==undefined)next=work.apply(next,p.area,p.work);
  next.directExchange64??={};next.directExchange64.localReceipts??={};next.directExchange64.localReceipts[key]=digest;
  return {next,conflicts:[],added:changes.length}
 }
 return {check,snapshot,receive,merge};
}
module.exports=directLocal;
