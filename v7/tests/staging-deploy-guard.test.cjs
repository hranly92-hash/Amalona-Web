'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {validateDeployment} = require('../staging-deploy-guard.cjs');
const config = {projectId:'amalona-v7-test-qa123',authDomain:'amalona-v7-test-qa123.web.app',apiKey:'AIza'+'a'.repeat(35),appId:'1:1234567890:web:abcdef1234567890',messagingSenderId:'1234567890',recaptchaSiteKey:'a'.repeat(40),vapidKey:'b'.repeat(87)};
const valid = {config, projectId: config.projectId, provider:'projects/1234567890/locations/global/workloadIdentityPools/amalona-stage-pool/providers/amalona-stage',serviceAccount:'amalona-stage@amalona-v7-test-qa123.iam.gserviceaccount.com'};
test('allows only project-matched staging config and identity references', () => {
  assert.equal(validateDeployment(valid), config.projectId);
});
test('refuses existing production WIF provider or production service account', () => {
  assert.throws(()=>validateDeployment({...valid,provider:'projects/852339330645/locations/global/workloadIdentityPools/amalona-github-pool/providers/amalona-web-main'}), /separate WIF/);
  assert.throws(()=>validateDeployment({...valid,serviceAccount:'amalona-deploy@amalona-3c58f.iam.gserviceaccount.com'}), /dedicated staging/);
});
test('refuses missing configuration, mismatching project and provider injection', () => {
  assert.throws(()=>validateDeployment({...valid,config:{}}));
  assert.throws(()=>validateDeployment({...valid,projectId:'amalona-3c58f'}), /do not match/);
  assert.throws(()=>validateDeployment({...valid,provider:valid.provider+'\nproject=amalona-3c58f'}));
  assert.throws(()=>validateDeployment({...valid,config:{...config,projectId:'amalona-3c58f'}}));
  assert.throws(()=>validateDeployment({...valid,config:{...config,privateKey:'should-not-be-here'}}), /Unexpected configuration/);
  assert.throws(()=>validateDeployment({...valid,serviceAccount:'other@amalona-v7-test-qa123.iam.gserviceaccount.com\nfoo'}));
});
test('checks live staging bytes and rejects a local checksum mismatch before network access', async () => {
  const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'amalona-stage-hosting-'));
  const {verify}=require('../verify-staging-hosting.cjs');
  try {
    const files={};
    for(const name of ['index.html','sw.js','v7-cloud-staging.mjs','v7-messaging-sw.js']){
      fs.writeFileSync(path.join(dir,name),name);
      files[name]=crypto.createHash('sha256').update(name).digest('hex');
    }
    fs.writeFileSync(path.join(dir,'v7-staging-project.json'),JSON.stringify({projectId:config.projectId,files}));
    let calls=0;
    const mock=async (url,options)=>{
      calls++; const parsed=new URL(url);
      assert.equal(parsed.hostname,config.authDomain);
      assert.equal(options.redirect,'error');
      return new Response(parsed.pathname.slice(1));
    };
    await verify(config.projectId,mock,dir);
    assert.equal(calls,4);
    await assert.rejects(verify('amalona-3c58f',mock,dir),/Refusing/);
    fs.appendFileSync(path.join(dir,'index.html'),'changed');
    await assert.rejects(verify(config.projectId,mock,dir),/checksum mismatch/);
    assert.equal(calls,4);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
