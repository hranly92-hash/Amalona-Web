const fs=require('node:fs');
const assert=require('node:assert/strict');
const s=fs.readFileSync('index.html','utf8');
const code=s.slice(s.indexOf('function cloud673queue('),s.indexOf('function cloud673direct('));
if(!code.includes('cloud673transmit'))throw Error('outbox implementation missing');
async function main(){
 const q={id:'r1',dispatch:'d1',kind:'return',area:'a',recipient:'member',sender:'member',protocol:4,encrypted:JSON.stringify({v:4,sender:'member',target:'member',area:'a',id:'r1',kind:'return',dispatch:'d1',body:'synthetic test'}),stamp:'s1'};
 let db={cloud673outbox:[q],exchange32:{field:{id:'d1',exported:false,protocol:4}}};
 let remote=null,remoteChunks=[],writes=0,fail=true,stamp='s1';
 const sdk={
 getDocFromServer:async()=>({exists:()=>!!remote,data:()=>remote}),
 getDocsFromServer:async()=>({docs:remoteChunks.map(x=>({data:()=>x}))}),
 collection:()=>({}),doc:(p,a,b)=>b,serverTimestamp:()=>0,
 writeBatch:()=>{let meta,parts=[];return {set:(ref,data)=>{if(ref==='parcel')meta=data;else parts.push(data)},commit:async()=>{writes++;if(fail)throw Error('network');remote=meta;remoteChunks=parts}}}
 };
 const factory=new Function('getDB','save','sdk','getStamp', 'const parcel672limit=450000,parcel672max=12,cloud663user={uid:"member"},gov664sdk=sdk,gov664db={};let db=getDB();const exchange714legacyField=()=>false;const clone=structuredClone,now=()=>"now",x32id=()=>true,parcel672allowed=()=>true,gov664connect=async()=>({}),parcel672ref=()=>"parcel",x32fieldStamp=async()=>getStamp(),x32save=d=>{db=d;save(d)};\n'+code+'\nreturn {cloud673put,cloud673transmit,cloud673split};');
 const a=factory(()=>db,d=>{db=d},sdk,()=>stamp);
 assert.throws(()=>a.cloud673put(db,{...q,id:'r2'}),/معلقة/);
 assert.throws(()=>a.cloud673split(''),/أكبر/);
 await assert.rejects(a.cloud673transmit(q.id),/network/);
 assert.equal(db.cloud673outbox.length,1);assert.equal(db.exchange32.field.exported,false);
 fail=false;
 // Simulate committed upload with lost acknowledgement: verify existing and don't write again.
 remote={kind:q.kind,dispatch:q.dispatch,sender:q.sender,parts:1,protocol:4};
 remoteChunks=[{index:0,cipher:'different'}];
 await assert.rejects(a.cloud673transmit(q.id),/مختلف/);assert.equal(db.cloud673outbox.length,1);
 remoteChunks=[{index:0,cipher:q.encrypted}];
 await a.cloud673transmit(q.id);assert.equal(writes,1);assert.equal(db.cloud673outbox.length,0);assert.equal(db.exchange32.field.exported,true);
 // A newer local edit remains unexported even when the older packet is acknowledged.
 db={cloud673outbox:[q],exchange32:{field:{id:'d1',exported:false,protocol:4}}};stamp='s2';
 const b=factory(()=>db,d=>{db=d},sdk,()=>stamp);
 await b.cloud673transmit(q.id);assert.equal(db.exchange32.field.exported,false);
 console.log('AMALONA DIRECT OUTBOX TESTS PASSED');
}
main().catch(e=>{console.error(e);process.exitCode=1});
