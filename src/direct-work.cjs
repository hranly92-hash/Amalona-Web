'use strict';
// Legacy local work items are distinct from authenticated cloud assignments.
// Preserve execution history; no change to task definition by a delegate.
function directWork({copy=structuredClone,scope,validate,history}){
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const fields=['id','title','area','staff','priority','due','note','created'];
 const definition=(a,b)=>fields.every(k=>a[k]===b[k]);
 const check=(rows,area)=>{if(!Array.isArray(rows)||rows.length>5000||rows.some(t=>!validate(t,area))||new Set(rows.map(t=>t.id)).size!==rows.length)throw Error('Invalid task list')};
 function receive(d,area,rows){
  check(rows,area);const next=copy(d),prior=scope(d,area),out=copy(rows);
  for(const t of prior){
   const i=out.findIndex(x=>x.id===t.id);
   if(i<0){out.push(copy(t));continue}
   const incoming=out[i];
   if(same(t,incoming))continue;
   if(definition(incoming,t)&&history(incoming,t)&&incoming.state!=='ملغاة'){out[i]=copy(t);continue}
   if(definition(t,incoming)&&history(t,incoming))continue;
   throw Error('Conflicting task update; local task retained');
  }
  next.work36=[...(d.work36||[]).filter(t=>t.area!==area),...out];return next;
 }
 function apply(d,area,rows){
  check(rows,area);const next=copy(d);next.work36??=[];
  for(const t of rows){
   const i=next.work36.findIndex(x=>x.id===t.id),old=next.work36[i];
   if(i<0||old.area!==area||!definition(old,t))throw Error('Unauthorized task definition');
   if(same(old,t))continue;
   if(old.state==='ملغاة'||t.state==='ملغاة'||!history(old,t))throw Error('Conflicting task execution history');
   next.work36[i]=copy(t);
  }
  return next;
 }
 return {scope,receive,apply};
}
module.exports=directWork;
