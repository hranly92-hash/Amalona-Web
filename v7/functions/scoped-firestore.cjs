'use strict';
// Defence in depth: V7 services receive only a facade whose document/collection
// lookups cannot touch V6 paths. This is not a replacement for tenant authorization.
const roots=new Set(['v7Institutions','v7Users','v7Accounts','v7PushAccounts','v7PushDevices','v7Release']);
function checkedPath(value, document){
 if(typeof value!=='string'||value.length>1500||value.includes('\\')||/[\u0000-\u001f]/.test(value))throw Error('Invalid V7 data path');
 const parts=value.split('/');
 if(!roots.has(parts[0])||parts.some(p=>!p||p==='.'||p==='..')||(parts.length%2===0)!==document)throw Error('Refusing access outside V7 data namespaces');
 return value;
}
function scopedFirestore(db){
 return Object.freeze({
  doc:value=>db.doc(checkedPath(value,true)),
  collection:value=>db.collection(checkedPath(value,false)),
  runTransaction:(callback,options)=>db.runTransaction(callback,options)
 });
}
module.exports={scopedFirestore};
