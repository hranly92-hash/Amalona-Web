'use strict';
// Direct aid exchange. The owner validates against CURRENT quotas and stock,
// not a dispatch or an old handover. No deletion by omission.
function directAid({copy=structuredClone,scope,validateScope,mergeAid,validId}){
 const equal=(a,b)=>{const norm=v=>Array.isArray(v)?v.map(norm):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,norm(v[k])])):v;return JSON.stringify(norm(a))===JSON.stringify(norm(b))};
 const clean=d=>{const x=copy(d);delete x.baseline33;return x};
 function receive(db,area,incoming){
  if(!incoming||!Array.isArray(incoming.campaigns)||!Array.isArray(incoming.stock)||!validateScope(incoming,area))throw Error('Invalid aid allocation');
  const next=copy(db),target=copy(incoming),seen=new Set();
  for(const c of target.campaigns){
   if(seen.has(c.id))throw Error('Duplicate aid campaign');seen.add(c.id);
   const old=db.campaigns.find(x=>x.id===c.id);
   if(!old)continue;
   for(const d of old.deliveries.filter(x=>!x.baseline33)){
    const existing=c.deliveries.find(x=>x.id===d.id);
    if(existing){if(!equal(clean(existing),clean(d)))throw Error('Aid delivery conflict');continue}
    // A local delivery not yet confirmed by the owner must remain editable and
    // must reduce the local allocation. It must not be silently dropped.
    if(d.area!==area||!validId(d.id)||!Number.isSafeInteger(d.qty)||d.qty<0)throw Error('Invalid local aid delivery');
    if(d.qty>0&&c.deliveries.some(x=>x.fid===d.fid&&x.qty>0))throw Error('Duplicate recipient');
    c.deliveries.push(copy(d));
   }
   const used=c.deliveries.reduce((n,d)=>n+d.qty,0);
   if(used>c.qty)throw Error('Local aid exceeds revised quota');
  }
  for(const c of db.campaigns)if(!seen.has(c.id)){
   // Retain retired campaign history locally, but do not authorize new delivery.
   if(c.deliveries.some(x=>!x.baseline33))throw Error('Unsent aid in withdrawn campaign');
   next.directExchange64??={};next.directExchange64.retiredAid??={};next.directExchange64.retiredAid[c.id]=copy(c);
  }
  for(const s of target.stock)s.qty=target.campaigns.filter(c=>c.stock===s.id).reduce((n,c)=>n+c.qty-c.deliveries.reduce((z,d)=>z+d.qty,0),0);
  next.campaigns=target.campaigns;next.stock=target.stock;return next;
 }
 function apply(db,area,deltas){
  if(!Array.isArray(deltas)||!deltas.length||deltas.length>100)throw Error('Invalid aid operation');
  const next=copy(db),allocation=scope(db,area),base={},pending=[],seen=new Set();
  for(const z of deltas){
   const d=z?.delivery;if(!d||!validId(d.id)||seen.has(d.id)||d.area!==area||d.baseline33||!validId(z.campaign))throw Error('Invalid aid delivery');seen.add(d.id);
   const found=db.campaigns.flatMap(c=>c.deliveries.filter(x=>x.id===d.id).map(x=>({campaign:c.id,delivery:x})));
   if(found.length){if(found.length!==1||found[0].campaign!==z.campaign||!equal(clean(found[0].delivery),clean(d)))throw Error('Aid delivery ID collision');continue}
   if(!db.families.some(f=>f.id===d.fid&&f.area===area&&f.active))throw Error('Aid recipient outside active source area');
   if(!allocation.campaigns.some(c=>c.id===z.campaign))throw Error('Aid campaign not authorized');
   base[d.fid]=true;pending.push(copy(z));
  }
  if(pending.length)mergeAid({aid33:pending},{area,aid33:allocation,base},db,next);
  return {next,added:pending.length};
 }
 return {receive,apply};
}
module.exports=directAid;
