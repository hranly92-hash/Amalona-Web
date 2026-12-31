'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {planExistingIndexes}=require('../prepare-existing-index-plan.cjs');
const requested=JSON.parse(fs.readFileSync('v7/firestore.indexes.json','utf8')),projectId='amalona-3c58f',projectNumber='852339330645';
const plan=baseline=>planExistingIndexes({projectId,projectNumber,baseline,requested});
test('merge is additive, every legacy index and override preserved including TTL and conflicting exemption',()=>{
 const old={indexes:[{collectionGroup:'families',queryScope:'COLLECTION_GROUP',fields:[{fieldPath:'status',order:'ASCENDING'},{fieldPath:'phone',order:'DESCENDING'}]}],fieldOverrides:[{collectionGroup:'families',fieldPath:'members',ttl:true,indexes:[{queryScope:'COLLECTION',order:'ASCENDING'}]}]};
 const original=structuredClone(old),p=plan(old);
 assert.deepEqual(old,original);assert.deepEqual(p.indexes.indexes.slice(0,1),old.indexes);assert.deepEqual(p.indexes.fieldOverrides,old.fieldOverrides);
 assert.equal(p.additions.length,2);assert.ok(p.deferred.some(x=>x.status==='conflict-preserved-current'));assert.ok(p.deferred.some(x=>x.status==='not-applied-shared-project'));assert.equal(p.productionVerified,false);assert.equal(p.deployed,false);
});
test('preserve existing required composite index even with explicit normal name tiebreaker',()=>{
 const have=structuredClone(requested.indexes[0]);have.fields.push({fieldPath:'__name__',order:'DESCENDING'});
 const independent={...structuredClone(requested.indexes[0]),queryScope:'COLLECTION_GROUP'};
 const p=plan({indexes:[have,independent],fieldOverrides:[]});assert.equal(p.additions.length,1);assert.equal(p.additions[0].collectionGroup,'notifications');assert.deepEqual(p.indexes.indexes.slice(0,2),[have,independent]);
});
test('refuse another project, partial export, duplicates, or unexpected composite index',()=>{
 assert.throws(()=>planExistingIndexes({projectId:'other',projectNumber,baseline:{indexes:[],fieldOverrides:[]},requested}));
 assert.throws(()=>plan({indexes:[]}));assert.throws(()=>plan({indexes:[],fieldOverrides:[],partial:true}));
 assert.throws(()=>plan({indexes:[requested.indexes[0],requested.indexes[0]],fieldOverrides:[]}));
 assert.throws(()=>planExistingIndexes({projectId,projectNumber,baseline:{indexes:[],fieldOverrides:[]},requested:{...requested,indexes:[{...requested.indexes[0],collectionGroup:'unreviewed'}]}}));
});
