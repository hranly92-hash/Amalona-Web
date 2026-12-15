'use strict';
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const api=require('../src/direct-record-transport.cjs')(webcrypto);
async function main(){
 const recipient=await webcrypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['wrapKey','unwrapKey']);
 const meta={operationId:'operation1',direction:'toAdmin',sender:'delegate1',member:'delegate1',area:'area1',recipient:'owner'};
 const payload={protocol:4,changes:[{familyId:'synthetic',name:'test only'}]};
 const p=await api.prepare(meta,payload,recipient.publicKey);
 assert.deepEqual(await api.open(p,recipient.privateKey,'owner'),payload);
 assert.equal(p.chunks.join('').includes('test only'),false);
 await assert.rejects(api.open(p,recipient.privateKey,'other'));
 await assert.rejects(api.open({...p,meta:{...meta,area:'area2'}},recipient.privateKey,'owner'));
 await assert.rejects(api.open({...p,chunks:[p.chunks[0]+'x']},recipient.privateKey,'owner'));
 await assert.rejects(api.prepare({...meta,member:'other'},payload,recipient.publicKey));
 const other=await webcrypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['wrapKey','unwrapKey']);
 await assert.rejects(api.open(p,other.privateKey,'owner'));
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
 assert.deepEqual(await api.open(got,recipient.privateKey,'owner'),payload);
 const different=await api.prepare(meta,{other:true},recipient.publicKey);
 await assert.rejects(api.upload(sdk,{},'root',different,guard));
 await assert.rejects(api.upload(sdk,{},'root',p,async()=>{throw Error('denied')}));
 console.log('Direct encrypted transport checks passed');
}
main().catch(e=>{console.error(e);process.exitCode=1});
