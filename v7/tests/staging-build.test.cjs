'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process'),crypto=require('node:crypto');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'v7-stage-qa-')),cfg=path.join(temp,'public.json');
const sample={projectId:'amalona-v7-test-qa123',authDomain:'amalona-v7-test-qa123.web.app',apiKey:'AIza'+'a'.repeat(35),appId:'1:1234567890:web:abcdef1234567890',messagingSenderId:'1234567890',recaptchaSiteKey:'a'.repeat(40),vapidKey:'b'.repeat(87)};
const candidate=()=>crypto.createHash('sha256').update(fs.readFileSync('dist-v7-candidate/index.html')).digest('hex');
try{
 const before=candidate();fs.writeFileSync(cfg,JSON.stringify(sample));
 execFileSync(process.execPath,['v7/build-staging-candidate.cjs',cfg],{stdio:'inherit'});
 for(const f of ['v7-cloud-staging.mjs','v7-messaging-sw.js']){assert.ok(fs.statSync('dist-v7-staging/'+f).size>1000);execFileSync(process.execPath,['--check','dist-v7-staging/'+f])}
 const html=fs.readFileSync('dist-v7-staging/index.html','utf8');assert.ok(html.includes('const cloud663supported=false;'));assert.ok(html.includes('src="./v7-cloud-staging.mjs"'));assert.ok(!html.includes('v7-cloud-emulator.mjs'));assert.equal(before,candidate());assert.equal(JSON.parse(fs.readFileSync('dist-v7-staging/v7-staging-project.json')).projectId,sample.projectId);
 const {preflight}=require('../deploy-preflight.cjs'),directory='dist-v7-staging';assert.equal(preflight({projectId:sample.projectId,config:sample,directory}).deployed,false);
 assert.throws(()=>preflight({projectId:'amalona-3c58f',config:sample,directory}),/Refusing/);
 assert.throws(()=>preflight({projectId:'amalona-v7-test-other',config:sample,directory}),/different/);
 fs.appendFileSync(directory+'/v7-cloud-staging.mjs','\n// altered');assert.throws(()=>preflight({projectId:sample.projectId,config:sample,directory}),/checksum mismatch/);
 fs.writeFileSync(cfg,JSON.stringify({...sample,projectId:'amalona-3c58f'}));assert.throws(()=>execFileSync(process.execPath,['v7/build-staging-candidate.cjs',cfg],{stdio:'pipe'}));assert.equal(before,candidate());console.log('V7 independent real-configuration staging bundle built; production rejected. No Firebase request or deploy.');
}finally{fs.rmSync(temp,{recursive:true,force:true});fs.rmSync('dist-v7-staging',{recursive:true,force:true})}
