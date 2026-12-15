'use strict';
// Candidate protocol 4 account-authenticated transport. No old delivery or dispatch identifier.
// Dependency injection: caller supplies durable outbox,
// SDK and current account guard. No live production integration in this module.
function directTransport(cryptoApi = globalThis.crypto) {
 const encoder=new TextEncoder();
 const limit=450000, maxParts=12;
 const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v)&&!['__proto__','prototype','constructor'].includes(v);
 const exact=(o,keys)=>!!o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
 const sha=async s=>Array.from(new Uint8Array(await cryptoApi.subtle.digest('SHA-256',encoder.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
 function check(meta){
  if(!exact(meta,['operationId','direction','sender','member','area','recipient'])||
     !['toMember','toAdmin'].includes(meta.direction)||![meta.operationId,meta.sender,meta.member,meta.area,meta.recipient].every(id)||
     (meta.direction==='toMember'?(meta.recipient!==meta.member||meta.sender===meta.member):(meta.sender!==meta.member||meta.recipient!=='owner')))throw Error('Invalid operation routing');
 }
 // Account-authenticated transport: Firebase TLS, managed encryption at rest, and
 // scoped Firestore rules. No device exchange keys, passwords, or key recovery.
 // SHA-256 detects incomplete/corrupted payloads; it is NOT end-to-end encryption.
 async function prepare(meta,payload){
  check(meta);
  const body=JSON.stringify({v:4,meta,payload});
  if(encoder.encode(body).length>3500000)throw Error('Operation too large');
  const chunks=[];for(let i=0;i<body.length;){
   let end=Math.min(i+Math.floor(limit/4),body.length);
   // Keep surrogate pairs intact when splitting UTF-16 strings.
   if(end<body.length&&body.charCodeAt(end-1)>=0xd800&&body.charCodeAt(end-1)<=0xdbff)end--;
   chunks.push(body.slice(i,end));i=end;
  }
  if(chunks.length>maxParts)throw Error('Operation too large');
  return {meta:{...meta},digest:await sha(body),chunks};
 }
 // Split complete record sets into independently retryable, bounded operations.
 // All operations are prepared before the caller saves its outbox or uploads anything.
 async function prepareBatches(records,maxRecords,makeMeta,makePayload){
  if(!Array.isArray(records)||!Number.isInteger(maxRecords)||maxRecords<1||maxRecords>1000||
     typeof makeMeta!=='function'||typeof makePayload!=='function')throw Error('Invalid batch input');
  const result=[];
  async function add(group){
   const meta=makeMeta(),payload=makePayload(meta,group);
   try{result.push(await prepare(meta,payload))}
   catch(e){
    if(e.message!=='Operation too large'||group.length<2)throw e;
    const half=Math.floor(group.length/2);
    await add(group.slice(0,half));await add(group.slice(half))
   }
  }
  if(!records.length)await add([]);
  else for(let i=0;i<records.length;i+=maxRecords)await add(records.slice(i,i+maxRecords));
  if(new Set(result.map(p=>p.meta.operationId)).size!==result.length)throw Error('Duplicate batch operation ID');
  return result;
 }
 async function verifyPrepared(p){
  check(p.meta);
  if(!Array.isArray(p.chunks)||p.chunks.length<1||p.chunks.length>maxParts||p.chunks.some(x=>typeof x!=='string'||x.length<1||encoder.encode(x).length>450000))throw Error('Invalid chunks');
  if(typeof p.digest!=='string'||!(/^[a-f0-9]{64}$/).test(p.digest)||await sha(p.chunks.join(''))!==p.digest)throw Error('Operation checksum mismatch');
 }
 async function open(p,actualRecipient){
  await verifyPrepared(p);if(actualRecipient!==p.meta.recipient)throw Error('Wrong recipient');
  const env=JSON.parse(p.chunks.join(''));
  if(!exact(env,['v','meta','payload'])||env.v!==4||!exact(env.meta,Object.keys(p.meta))||Object.keys(p.meta).some(k=>p.meta[k]!==env.meta[k]))throw Error('Invalid routing envelope');
  return env.payload;
 }
 const ref=(sdk,root,m)=>sdk.doc(root,'directExchange',m.member,'areas',m.area,'operations',m.operationId);
 function matches(data,p){const m=p.meta;return data.protocol===4&&data.direction===m.direction&&data.sender===m.sender&&data.area===m.area&&data.member===m.member&&data.parts===p.chunks.length&&data.digest===p.digest}
 // Caller MUST durably persist the exact prepared envelope before invoking upload.
 // Do not generate a new payload for retry. An existing identical envelope is idempotent.
 async function upload(sdk,db,root,p,assertScope){
  await verifyPrepared(p);await assertScope(p.meta);const path=ref(sdk,root,p.meta);
  const already=await sdk.getDocFromServer(path);
  if(already.exists()){if(!matches(already.data(),p))throw Error('Operation ID collision');return 'already-sent'}
  await assertScope(p.meta);
  const batch=sdk.writeBatch(db),m=p.meta;
  batch.set(path,{protocol:4,direction:m.direction,sender:m.sender,member:m.member,area:m.area,parts:p.chunks.length,digest:p.digest,createdAt:sdk.serverTimestamp()});
  p.chunks.forEach((content,index)=>batch.set(sdk.doc(path,'chunks',String(index)),{index,content}));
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
  const p={meta:{...meta},digest:d.digest,chunks:rows.map(r=>r.content)};
  if(!matches(d,p))throw Error('Routing mismatch');
  await verifyPrepared(p);await assertScope(meta);return p;
 }
 return {prepare,prepareBatches,open,upload,fetchPrepared,verifyPrepared};
}
module.exports=directTransport;
