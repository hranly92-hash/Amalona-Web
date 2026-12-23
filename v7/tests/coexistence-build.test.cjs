'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {combine}=require('../build-coexistence-rules.cjs');
const {scopedFirestore}=require('../functions/scoped-firestore.cjs');
const legacy=fs.readFileSync('firestore.rules','utf8'),v7=fs.readFileSync('v7/firestore.rules','utf8');
test('combined rules preserve all legacy bytes; V7 helpers cannot shadow legacy helpers',()=>{
 const {combined,baselineSha256,candidateSha256}=combine(legacy,v7);
 assert.equal(combined.replace(/    \/\/ BEGIN V7 COEXISTENCE[\s\S]*?    \/\/ END V7 COEXISTENCE\n/,''),legacy);
 assert.match(combined,/function v7_owner\(org\)/);
 assert.match(combined,/v7_verified\(\).*request.auth.uid == uid/);
 const scope=combined.split('// BEGIN V7 COEXISTENCE')[1].split('// END V7 COEXISTENCE')[0];
 const readRules=[...scope.matchAll(/allow\s+[a-z,\s]+:\s*if\s*([^;]+);/g)].map(m=>m[1]).filter(x=>x!=='false');
 assert.ok(readRules.length>10);
 for(const condition of readRules)assert.match(condition,/^request.auth != null && v7_pilotAllowed\(\) && \(/);
 assert.doesNotMatch(scope,/function v7_verified\(\)[^}]*v7_pilotAllowed/);
 assert.notEqual(baselineSha256,candidateSha256);
});
test('rejects a namespace escape regardless of indentation and unexpected root allows',()=>{
 for(const insertion of ['  match /institution/{id}{allow read: if true;}\n','    match /{all=**}{allow write: if true;}\n','  allow read: if true;\n','  function extra(){return true;}\n']){
  assert.throws(()=>combine(legacy,v7.replace('  match /v7Users',insertion+'  match /v7Users')));
 }
 assert.throws(()=>combine(legacy,v7.replace('/v7Institutions/{org}','/institutionFresh/{org}')));
 assert.throws(()=>combine(legacy+'\n',v7));
 assert.throws(()=>combine(legacy,v7.replace('allow write: if false;','allow write: if true;')));
});
test('admin facade allows only V7 paths and hides unrestricted APIs',()=>{
 const calls=[],db={
  doc:p=>{calls.push(p);return p;},collection:p=>{calls.push(p);return p;},
  runTransaction:fn=>fn('synthetic')
 };
 const scoped=scopedFirestore(db);
 assert.equal(scoped.doc('v7Institutions/org1/families/f1'),'v7Institutions/org1/families/f1');
 for(const root of ['v7Accounts','v7Users','v7PushAccounts','v7PushDevices'])assert.equal(scoped.doc(root+'/abc'),root+'/abc');
 assert.equal(scoped.collection('v7Institutions/o/stock'),'v7Institutions/o/stock');
 assert.equal(scoped.runTransaction(x=>x),'synthetic');
 assert.equal(scoped.collectionGroup,undefined);
 for(const p of ['institution/governance','institutionFresh/governance','v7InstitutionsOther/org','v7Institutions/../institution/governance','v7Institutions//abc','v7Institutions'])assert.throws(()=>scoped.doc(p));
 assert.throws(()=>scoped.collection('institutionFresh/governance/members'));
 assert.equal(calls.length,6);
});
