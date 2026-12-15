'use strict';
// Candidate protocol 4 encrypted transport. No old delivery or dispatch identifier.
// Dependency injection: caller supplies existing authorized account key lookup, durable outbox,
// SDK and current account guard. No live production integration in this module.
function directTransport(cryptoApi = globalThis.crypto) {
 const encoder=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true});
 const limit=450000, maxParts=12;
 const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v)&&!['__proto__','prototype','constructor'].includes(v);
 const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(s)};
 const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const sha=async s=>Array.from(new Uint8Array(await cryptoApi.subtle.digest('SHA-256',encoder.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
 function check(meta){
  if(!exact(meta,['operationId','direction','sender','member','area','recipient'])||
     !['toMember','toAdmin'].includes(meta.direction)||![meta.operationId,meta.sender,meta.member,meta.area,meta.recipient].every(id)||
     (meta.direction==='toMember'?(meta.recipient!==meta.member||meta.sender===meta.member):(meta.sender!==meta.member||meta.recipient===meta.member)))throw Error('Invalid operation routing');
 }
 function aad(meta){check(meta);return encoder.encode(JSON.stringify(['amalona-direct-record-v4',meta.operationId,meta.direction,meta.sender,meta.member,meta.area,meta.recipient]))}
 async function prepare(meta,payload,publicKey){
  const binding=aad(meta);
  const raw=encoder.encode(JSON.stringify(payload));
  if(!raw.length||raw.length>3500000)throw Error('Operation too large');
  const secretBytes=cryptoApi.getRandomValues(new Uint8Array(32));
  let secret,wrapped;
  try{secret=await cryptoApi.subtle.importKey('raw',secretBytes,{name:'AES-GCM'},false,['encrypt']);
      wrapped=await cryptoApi.subtle.encrypt({name:'RSA-OAEP',label:binding},publicKey,secretBytes);
  }finally{secretBytes.fill(0)}
  const iv=cryptoApi.getRandomValues(new Uint8Array(12));
  
  const cipher=await cryptoApi.subtle.encrypt({name:'AES-GCM',iv,additionalData:binding},secret,raw);
  const body=JSON.stringify({v:4,iv:b64(iv),wrapped:b64(new Uint8Array(wrapped)),cipher:b64(new Uint8Array(cipher))});
  const chunks=[];for(let i=0;i<body.length;i+=limit)chunks.push(body.slice(i,i+limit));
  if(chunks.length>maxParts)throw Error('Encrypted operation too large');
  return {meta:{...meta},digest:await sha(body),chunks};
 }
 async function verifyPrepared(p){
  check(p.meta);
  if(!Array.isArray(p.chunks)||p.chunks.length<1||p.chunks.length>maxParts||p.chunks.some(x=>typeof x!=='string'||x.length<1||x.length>limit))throw Error('Invalid chunks');
  if(typeof p.digest!=='string'||!(/^[a-f0-9]{64}$/).test(p.digest)||await sha(p.chunks.join(''))!==p.digest)throw Error('Operation checksum mismatch');
 }
 async function open(p,privateKey,actualRecipient){
  await verifyPrepared(p);if(actualRecipient!==p.meta.recipient)throw Error('Wrong recipient');
  const binding=aad(p.meta),env=JSON.parse(p.chunks.join(''));
  if(!exact(env,['v','iv','wrapped','cipher'])||env.v!==4||![env.iv,env.wrapped,env.cipher].every(s=>typeof s==='string'))throw Error('Invalid envelope');
  const iv=un64(env.iv);if(iv.length!==12)throw Error('Invalid IV');
  const secretBytes=new Uint8Array(await cryptoApi.subtle.decrypt({name:'RSA-OAEP',label:binding},privateKey,un64(env.wrapped)));
  let key;try{if(secretBytes.length!==32)throw Error('Invalid content key');key=await cryptoApi.subtle.importKey('raw',secretBytes,{name:'AES-GCM'},false,['decrypt']);}finally{secretBytes.fill(0)}
  return JSON.parse(decoder.decode(await cryptoApi.subtle.decrypt({name:'AES-GCM',iv,additionalData:binding},key,un64(env.cipher))));
 }
 const ref=(sdk,root,m)=>sdk.doc(root,'directExchange',m.member,'areas',m.area,'operations',m.operationId);
 function matches(data,p){const m=p.meta;return data.protocol===4&&data.direction===m.direction&&data.sender===m.sender&&data.area===m.area&&data.member===m.member&&data.parts===p.chunks.length&&data.digest===p.digest}
 // Caller MUST durably persist the exact prepared envelope before invoking upload.
 // Do not generate a new ciphertext for retry. An existing identical envelope is idempotent.
 async function upload(sdk,db,root,p,assertScope){
  await verifyPrepared(p);await assertScope(p.meta);const path=ref(sdk,root,p.meta);
  const already=await sdk.getDocFromServer(path);
  if(already.exists()){if(!matches(already.data(),p))throw Error('Operation ID collision');return 'already-sent'}
  await assertScope(p.meta);
  const batch=sdk.writeBatch(db),m=p.meta;
  batch.set(path,{protocol:4,direction:m.direction,sender:m.sender,member:m.member,area:m.area,parts:p.chunks.length,digest:p.digest,createdAt:sdk.serverTimestamp()});
  p.chunks.forEach((cipher,index)=>batch.set(sdk.doc(path,'chunks',String(index)),{index,cipher}));
  try{await batch.commit();return 'sent'}catch(error){
   await assertScope(m);const after=await sdk.getDocFromServer(path);
   if(after.exists()&&matches(after.data(),p))return 'already-sent';
   throw error;
  }
 }
 async function fetchPrepared(sdk,root,meta,assertScope){
  check(meta);await assertScope(meta);const path=ref(sdk,root,meta),snap=await sdk.getDocFromServer(path);
  if(!snap.exists())throw Error('Operation not found');const d=snap.data();
  if(!Number.isInteger(d.parts)||d.parts<1||d.parts>maxParts)throw Error('Invalid part count');
  const parts=await sdk.getDocsFromServer(sdk.collection(path,'chunks'));
  const rows=parts.docs.map(x=>({id:x.id,...x.data()})).sort((a,b)=>a.index-b.index);
  if(rows.length!==d.parts||rows.some((r,i)=>r.index!==i||r.id!==String(i)))throw Error('Incomplete operation');
  const p={meta:{...meta},digest:d.digest,chunks:rows.map(r=>r.cipher)};
  if(!matches(d,p))throw Error('Routing mismatch');
  await verifyPrepared(p);await assertScope(meta);return p;
 }
 return {prepare,open,upload,fetchPrepared,verifyPrepared};
}
module.exports=directTransport;
