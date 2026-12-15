'use strict';
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const api=require('../src/direct-record-transport.cjs')(webcrypto);
async function main(){
 const meta={operationId:'operation1',direction:'toAdmin',sender:'delegate1',member:'delegate1',area:'area1',recipient:'owner'};
 const payload={protocol:4,changes:[{familyId:'synthetic',name:'test only'}]};
 const p=await api.prepare(meta,payload);
 assert.deepEqual(await api.open(p,'owner'),payload);
 await assert.rejects(api.open(p,'other'));
 await assert.rejects(api.open({...p,meta:{...meta,area:'area2'}},'owner'));
 await assert.rejects(api.open({...p,chunks:[p.chunks[0]+'x']},'owner'));
 await assert.rejects(api.prepare({...meta,member:'other'},payload));
 const large=await api.prepare(meta,{text:'ع😀'.repeat(160000)});
 assert.equal((await api.open(large,'owner')).text.length,480000);
 let sequence=0;
 const makeMeta=()=>({...meta,operationId:'batch-'+(++sequence)});
 const groups=await api.prepareBatches(Array.from({length:305},(_,i)=>({familyId:'f'+i})),100,makeMeta,(m,changes)=>({operationId:m.operationId,changes}));
 assert.equal(groups.length,4);
 const decoded=await Promise.all(groups.map(p=>api.open(p,'owner')));
 assert.deepEqual(decoded.flatMap(p=>p.changes.map(x=>x.familyId)),Array.from({length:305},(_,i)=>'f'+i));
 const oversized=await api.prepareBatches(Array.from({length:4},(_,i)=>({id:i,text:'ع😀'.repeat(150000)})),100,makeMeta,(_m,records)=>({records}));
 assert.ok(oversized.length>1);
 assert.deepEqual((await Promise.all(oversized.map(p=>api.open(p,'owner')))).flatMap(p=>p.records.map(x=>x.id)),[0,1,2,3]);
 const empty=await api.prepareBatches([],100,makeMeta,(_m,records)=>({records}));
 assert.deepEqual(await api.open(empty[0],'owner'),{records:[]});
 await assert.rejects(api.prepareBatches([{text:'a'.repeat(3600000)}],100,makeMeta,(_m,records)=>({records})));
 const records=new Map();
 const sdk={doc:(root,...path)=>[root,...path].join('/'),serverTimestamp:()=>123,
 getDocFromServer:async key=>({exists:()=>records.has(key),data:()=>records.get(key)}),
 collection:(path,...rest)=>[path,...rest].join('/'),
 getDocsFromServer:async path=>({docs:[...records].filter(([k])=>k.startsWith(path+'/')).map(([k,v])=>({id:k.split('/').pop(),data:()=>v}))}),
 writeBatch:()=>{const writes=[];return {set:(key,value)=>writes.push([key,value]),commit:async()=>writes.forEach(([k,v])=>records.set(k,v))}}};
 const guard=async()=>{};
 assert.equal(await api.upload(sdk,{},'root',p,guard),'sent');
 assert.equal(await api.upload(sdk,{},'root',p,guard),'already-sent');
 const got=await api.fetchPrepared(sdk,'root',meta,guard);
 assert.deepEqual(await api.open(got,'owner'),payload);
 const different=await api.prepare(meta,{other:true});
 await assert.rejects(api.upload(sdk,{},'root',different,guard));
 await assert.rejects(api.upload(sdk,{},'root',p,async()=>{throw Error('denied')}));
 console.log('Account-authenticated direct transport checks passed');
}
main().catch(e=>{console.error(e);process.exitCode=1});
