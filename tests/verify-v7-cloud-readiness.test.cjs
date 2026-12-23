'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {inspect,PROJECT,NUMBER,GROUPS}=require('../scripts/verify-v7-cloud-readiness.cjs');
const legacyRules='service cloud.firestore {match /x {allow read: if false;}}';
test('audit targets exact project, emits no access token or billing account details, and only simulates IAM',async()=>{
 const calls=[];
 const response=data=>({ok:true,json:async()=>data});
 const fetcher=async(url,opts)=>{
  calls.push({url,method:opts.method,headers:opts.headers,body:opts.body});
  if(url.includes('firebase.googleapis.com/v1beta1'))return response({projectId:PROJECT,projectNumber:NUMBER,state:'ACTIVE'});
  if(url.includes('/__/firebase/init.json'))return response({projectId:PROJECT,messagingSenderId:NUMBER,appId:'1:'+NUMBER+':web:abc',apiKey:'PUBLIC_KEY'});
  if(url.includes('/billingInfo'))return response({billingEnabled:false,billingAccountName:'do-not-log'});
  if(url.includes(':testIamPermissions'))return response({permissions:JSON.parse(opts.body).permissions.filter(p=>!p.startsWith('cloudfunctions'))});
  if(url.includes('serviceusage.googleapis.com'))return response({state:'ENABLED'});
  if(url.includes('/releases/'))return response({rulesetName:'projects/'+PROJECT+'/rulesets/x1'});
  if(url.includes('/rulesets/'))return response({source:{files:[{name:'firestore.rules',content:legacyRules}]}});
  if(url.includes('/indexes'))return response({indexes:[]});
  if(url.includes('/fields'))return response({fields:[]});
  if(url.includes('firebaseappcheck.googleapis.com'))return response({siteKey:'do-not-log'});
  if(url.includes('cloudfunctions.googleapis.com'))return response({functions:[]});
  throw Error('Unexpected');
 };
 const r=await inspect({token:'PRIVATE_TEST_TOKEN',legacyRules,fetcher});
 assert.equal(r.checks.identity.state,'matched');assert.equal(r.checks.billing.enabled,false);assert.equal(r.checks.rules.state,'baseline-matched');
 assert.equal(r.checks.iam.functions.missing.length,GROUPS.functions.length);assert.equal(r.readyForSeparateReview,false);
 assert.ok(calls.every(x=>x.method==='GET'||(x.method==='POST'&&x.url.endsWith(':testIamPermissions'))));
 assert.equal(calls.find(x=>x.url.includes('/__/firebase/init.json')).headers.Authorization,undefined);
 assert.ok(calls.filter(x=>!x.url.includes('/__/')).every(x=>x.headers.Authorization==='Bearer PRIVATE_TEST_TOKEN'));
 assert.doesNotMatch(JSON.stringify(r),/PRIVATE_TEST_TOKEN|do-not-log|PUBLIC_KEY/);
});
test('project mismatch stops requests, denied billing is unknown rather than free',async()=>{
 let n=0;const wrong=await inspect({token:'test',legacyRules,fetcher:async()=>{n++;return{ok:true,json:async()=>({projectId:'other',projectNumber:NUMBER})}}});
 assert.equal(wrong.checks.identity.state,'mismatch');assert.equal(n,1);
 const denied=await inspect({token:'test',legacyRules,fetcher:async()=>({ok:false,status:403})});
 assert.equal(denied.checks.billing.state,'denied');assert.equal(denied.checks.billing.enabled,undefined);assert.equal(denied.readyForSeparateReview,false);
});
