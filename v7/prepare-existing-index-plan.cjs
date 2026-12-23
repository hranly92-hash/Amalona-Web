'use strict';
// Local planning only. Firebase applies indexes to collection names across the
// project, not to the V7 path namespace. Never replace V6's index configuration.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const PROJECT='amalona-3c58f',NUMBER='852339330645';
const stable=value=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])])):value;
const equal=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
const digest=value=>crypto.createHash('sha256').update(JSON.stringify(stable(value))).digest('hex');
const fieldsOf=index=>{
 const fields=index.fields.map(x=>({...x}));
 // Firestore may export the implicit final document-name tiebreaker explicitly.
 // Only remove it for comparison when its ordering is the ordinary default.
 const last=fields.at(-1),prior=fields.at(-2);
 if(last?.fieldPath==='__name__'&&prior?.order&&last.order===prior.order&&Object.keys(last).length===2)fields.pop();
 return fields;
};
function identity(index){
 if(!index||typeof index.collectionGroup!=='string'||!index.collectionGroup||!['COLLECTION','COLLECTION_GROUP'].includes(index.queryScope)||!Array.isArray(index.fields)||!index.fields.length||index.fields.some(f=>!f||typeof f.fieldPath!=='string'||!f.fieldPath))throw Error('Malformed composite index');
 const shape={...index,fields:fieldsOf(index)};
 return JSON.stringify(stable(shape));
}
function overrideIdentity(item){
 if(!item||typeof item.collectionGroup!=='string'||!item.collectionGroup||typeof item.fieldPath!=='string'||!item.fieldPath||!Array.isArray(item.indexes))throw Error('Malformed field override');
 return JSON.stringify([item.collectionGroup,item.fieldPath]);
}
function verifyConfiguration(value,label){
 if(!value||typeof value!=='object'||Array.isArray(value)||!Array.isArray(value.indexes)||!Array.isArray(value.fieldOverrides)||Object.keys(value).some(k=>!['indexes','fieldOverrides'].includes(k)))throw Error('Incomplete or unexpected '+label+' index export');
 const keys=value.indexes.map(identity),overrides=value.fieldOverrides.map(overrideIdentity);
 if(new Set(keys).size!==keys.length||new Set(overrides).size!==overrides.length)throw Error('Duplicate '+label+' index or override requires review');
 return value;
}
function planExistingIndexes({projectId,projectNumber,baseline,requested}){
 if(projectId!==PROJECT||String(projectNumber)!==NUMBER)throw Error('Only the existing Amalona project may be planned');
 const existing=verifyConfiguration(baseline,'current'),v7=verifyConfiguration(requested,'V7');
 const expectedGroups=new Set(['messages','notifications']);
 if(v7.indexes.some(index=>!expectedGroups.has(index.collectionGroup)))throw Error('Unexpected V7 composite index requires explicit review');
 const legacyKeys=new Set(existing.indexes.map(identity)),additions=[];
 for(const index of v7.indexes)if(!legacyKeys.has(identity(index)))additions.push(index);
 const currentOverrides=new Map(existing.fieldOverrides.map(item=>[overrideIdentity(item),item]));
 const deferred=v7.fieldOverrides.map(item=>{
  const old=currentOverrides.get(overrideIdentity(item));
  return {collectionGroup:item.collectionGroup,fieldPath:item.fieldPath,status:!old?'not-applied-shared-project':equal(old,item)?'already-present':'conflict-preserved-current'};
 }).filter(x=>x.status!=='already-present');
 const merged={indexes:[...existing.indexes,...additions],fieldOverrides:[...existing.fieldOverrides]};
 // Compare every legacy record, including TTL and exemption metadata, exactly.
 if(!equal(merged.indexes.slice(0,existing.indexes.length),existing.indexes)||!equal(merged.fieldOverrides,existing.fieldOverrides))throw Error('Current index configuration changed');
 return {projectId:PROJECT,projectNumber:NUMBER,baselineSha256:digest(existing),candidateSha256:digest(merged),indexes:merged,additions,deferred,productionVerified:false,deployed:false};
}
if(require.main===module){
 const [projectId,projectNumber,baselineFile,outputFile]=process.argv.slice(2);
 if(!baselineFile||!outputFile)throw Error('Usage: node v7/prepare-existing-index-plan.cjs amalona-3c58f 852339330645 /path/to/current-export.json /path/to/review-plan.json');
 const source=path.resolve(baselineFile),target=path.resolve(outputFile);
 if(source===target||target===path.resolve('firebase.json')||target===path.resolve('v7/firestore.indexes.json'))throw Error('Plan output must be separate from deployment and source files');
 const requested=JSON.parse(fs.readFileSync(path.join(__dirname,'firestore.indexes.json'),'utf8'));
 const plan=planExistingIndexes({projectId,projectNumber,baseline:JSON.parse(fs.readFileSync(source,'utf8')),requested});
 fs.writeFileSync(target,JSON.stringify(plan,null,2)+'\n',{flag:'wx'});
 console.log('Review-only plan created. No Firebase connection, deployment, billing or field exemptions modified.');
}
module.exports={planExistingIndexes};
