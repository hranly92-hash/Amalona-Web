'use strict';
// Read-only, deliberately restricted to the existing Amalona Firebase project.
// No database records, billing changes, API activation, rules writes, or deployment.
const fs=require('node:fs'), crypto=require('node:crypto');
const PROJECT='amalona-3c58f', NUMBER='852339330645', ANDROID_APP='1:852339330645:android:56d5bae788923f48e04edc';
const BASE='projects/'+PROJECT;
const SHA=x=>crypto.createHash('sha256').update(x).digest('hex');
const SERVICES=['firebase.googleapis.com','firestore.googleapis.com','identitytoolkit.googleapis.com','firebaseappcheck.googleapis.com','cloudfunctions.googleapis.com','run.googleapis.com','cloudbuild.googleapis.com','artifactregistry.googleapis.com','serviceusage.googleapis.com'];
const GROUPS={
 functions:['cloudfunctions.functions.create','cloudfunctions.functions.update','cloudfunctions.functions.get','cloudfunctions.functions.list','cloudfunctions.functions.sourceCodeSet','cloudfunctions.functions.setIamPolicy'],
 indexes:['datastore.indexes.create','datastore.indexes.list'],
 rules:['firebaserules.rulesets.create','firebaserules.releases.update','firebaserules.releases.get','firebaserules.rulesets.get'],
 serviceUsage:['serviceusage.services.get','serviceusage.services.enable','serviceusage.services.use'],
 project:['resourcemanager.projects.get']
};
const HOSTS=new Set(['firebase.googleapis.com','cloudbilling.googleapis.com','cloudresourcemanager.googleapis.com','serviceusage.googleapis.com','firebaserules.googleapis.com','firestore.googleapis.com','firebaseappcheck.googleapis.com','cloudfunctions.googleapis.com','identitytoolkit.googleapis.com']);
function errorState(status){return status===401?'unauthenticated':status===403?'denied':status===404?'not-found':status===400?'invalid-request':status===429?'rate-limited':'error';}
async function inspect({token,legacyRules,fetcher=fetch}){
 if(typeof token!=='string'||!token||typeof legacyRules!=='string'||!legacyRules.includes('service cloud.firestore'))throw Error('Missing authorization or verified baseline');
 const result={projectId:PROJECT,projectNumber:NUMBER,operation:'read-only',deployed:false,billingChanged:false,checks:{}};
 const c=result.checks;
 async function req(url,permissions=null,publicOnly=false){
  try{
   const parsed=new URL(url);
   if(parsed.protocol!=='https:'||(!publicOnly&&!HOSTS.has(parsed.hostname)))throw Error('Unexpected audit host');
   if(publicOnly&&(parsed.hostname!==PROJECT+'.web.app'||parsed.pathname!=='/__/firebase/init.json'||permissions!==null))throw Error('Unexpected public endpoint');
   if(!publicOnly&&(!url.includes('/'+PROJECT+'/')&&!url.includes('/'+PROJECT+':')&&!url.endsWith('/'+PROJECT)&&!url.includes('/'+NUMBER+'/')))throw Error('Project not authorized');
   if(permissions!==null&&(parsed.hostname!=='cloudresourcemanager.googleapis.com'||parsed.pathname!=='/v1/'+BASE+':testIamPermissions'))throw Error('Only IAM permission simulation may use POST');
   const options={method:permissions===null?'GET':'POST',redirect:'error',signal:AbortSignal.timeout(12000),headers:publicOnly?{}:{Authorization:'Bearer '+token,Accept:'application/json'}};
   if(permissions!==null){options.headers['Content-Type']='application/json';options.body=JSON.stringify({permissions});}
   const response=await fetcher(url,options);
   if(!response.ok)return {state:errorState(response.status),http:response.status};
   const data=await response.json();return {state:'ok',data};
  }catch(e){return {state:'unavailable'};}
 }
 const state=r=>r.state==='ok'?{state:'ok'}:{state:r.state,...(r.http?{http:r.http}:{})};
 const project=await req('https://firebase.googleapis.com/v1beta1/'+BASE);
 c.identity=state(project);
 if(project.state==='ok'){
  const p=project.data;
  c.identity={state:p?.projectId===PROJECT&&String(p.projectNumber)===NUMBER?'matched':'mismatch',active:p?.state==='ACTIVE'};
  if(c.identity.state==='mismatch')return result;
 }
 // No credential on the public hosting request; only verify project and app identity.
 const web=await req('https://'+PROJECT+'.web.app/__/firebase/init.json',null,true);
 c.webClient=state(web);
 let webId=null;
 if(web.state==='ok'){
  const w=web.data;
  const ok=w?.projectId===PROJECT&&String(w.messagingSenderId)===NUMBER&&new RegExp('^1:'+NUMBER+':web:[a-f0-9]+$').test(w.appId||'');
  c.webClient={state:ok?'matched':'mismatch'};if(ok)webId=w.appId;
 }
 const billing=await req('https://cloudbilling.googleapis.com/v1/'+BASE+'/billingInfo');
 c.billing=state(billing);
 if(billing.state==='ok'){c.billing={state:typeof billing.data?.billingEnabled==='boolean'?'verified':'unknown',enabled:typeof billing.data?.billingEnabled==='boolean'?billing.data.billingEnabled:null};}
 c.iam={};
 for(const [name,permissions] of Object.entries(GROUPS)){
  const x=await req('https://cloudresourcemanager.googleapis.com/v1/'+BASE+':testIamPermissions',permissions);
  c.iam[name]=state(x);
  if(x.state==='ok'){
   const granted=new Set(Array.isArray(x.data?.permissions)?x.data.permissions:[]);
   c.iam[name]={state:'checked',granted:permissions.filter(p=>granted.has(p)),missing:permissions.filter(p=>!granted.has(p))};
  }
 }
 c.services=Object.fromEntries(await Promise.all(SERVICES.map(async service=>{
  const r=await req('https://serviceusage.googleapis.com/v1/projects/'+NUMBER+'/services/'+service);
  return [service,r.state==='ok'?{state:['ENABLED','DISABLED'].includes(r.data?.state)?r.data.state.toLowerCase():'unknown'}:state(r)];
 })));
 const release=await req('https://firebaserules.googleapis.com/v1/'+BASE+'/releases/cloud.firestore');
 c.rules=state(release);
 if(release.state==='ok'){
  const name=release.data?.rulesetName;
  if(typeof name!=='string'||!new RegExp('^projects/'+PROJECT+'/rulesets/[-A-Za-z0-9_]+$').test(name))c.rules={state:'unexpected-ruleset'};
  else{
   const rs=await req('https://firebaserules.googleapis.com/v1/'+name);c.rules=state(rs);
   if(rs.state==='ok'){
    const files=rs.data?.source?.files;
    if(Array.isArray(files)&&files.length===1&&typeof files[0].content==='string'){
     c.rules={state:SHA(files[0].content)===SHA(legacyRules)?'baseline-matched':'baseline-differs'};
    }else c.rules={state:'unexpected-ruleset-source'};
   }
  }
 }
 // Metadata only; no Firestore document read, query, or write.
 const firestore='https://firestore.googleapis.com/v1/'+BASE+'/databases/(default)/collectionGroups/-/';
 async function countMetadata(endpoint,key){
  let pageToken='',count=0;
  for(let i=0;i<100;i++){
   const url=new URL(endpoint);url.searchParams.set('pageSize','100');if(pageToken)url.searchParams.set('pageToken',pageToken);
   const r=await req(url.toString());if(r.state!=='ok')return state(r);
   const values=r.data?.[key];if(values!==undefined&&!Array.isArray(values))return {state:'unexpected-response'};
   count+=(values||[]).length;const next=r.data?.nextPageToken||'';
   if(!next)return {state:'verified',count};
   if(typeof next!=='string'||next===pageToken)return {state:'incomplete'};
   pageToken=next;
  }
  return {state:'incomplete'};
 }
 c.indexes=await countMetadata(firestore+'indexes','indexes');
 c.fieldOverrides=await countMetadata(firestore+'fields?filter=indexConfig.usesAncestorConfig%3Afalse','fields');
 c.ttlFields=await countMetadata(firestore+'fields?filter=ttlConfig%3A*','fields');
 // Existence of App Check registration is not proof that a real device can attest.
 const checks=[['android',ANDROID_APP,'playIntegrityConfig'],['web',webId,'recaptchaEnterpriseConfig']];
 c.appCheck={};
 for(const [platform,id,provider] of checks){
  if(!id){c.appCheck[platform]={state:'client-unverified'};continue;}
  const r=await req('https://firebaseappcheck.googleapis.com/v1/projects/'+NUMBER+'/apps/'+encodeURIComponent(id)+'/'+provider);
  c.appCheck[platform]=r.state==='ok'?{state:'configuration-retrieved'}:state(r);
 }
 const functions=await req('https://cloudfunctions.googleapis.com/v2/'+BASE+'/locations/us-central1/functions?pageSize=100');
 c.functions=state(functions);
 if(functions.state==='ok'){
  const entries=functions.data?.functions||[];
  if(Array.isArray(entries))c.functions={state:'verified-first-page',v7ConnectionPresent:entries.some(f=>f.name===BASE+'/locations/us-central1/functions/v7CheckConnection'),complete:!functions.data?.nextPageToken};
  else c.functions={state:'unexpected-response'};
 }
 result.readyForSeparateReview=c.identity.state==='matched'&&c.identity.active&&c.billing.enabled===true&&c.iam.functions?.state==='checked'&&c.iam.functions.missing.length===0&&c.rules.state==='baseline-matched'&&c.appCheck.android?.state==='configuration-retrieved'&&c.appCheck.web?.state==='configuration-retrieved';
 // This report is never a deployment approval; service-account/runtime and actual device checks are separate.
 return result;
}
if(require.main===module){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.GITHUB_REF!=='refs/heads/main')throw Error('Run only in the protected production readiness workflow');
 inspect({token:process.env.AMALONA_READINESS_ACCESS_TOKEN,legacyRules:fs.readFileSync('firestore.rules','utf8')}).then(report=>{
  console.log('AMALONA_READINESS_REPORT '+JSON.stringify(report));
 }).catch(()=>{console.error('Read-only audit could not complete. No cloud change was requested.');process.exitCode=1});
}
module.exports={inspect,PROJECT,NUMBER,GROUPS};
