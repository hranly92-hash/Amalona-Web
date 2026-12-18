'use strict';
// Stage-only application IDs. This deliberately refuses every production or demo ID.
const {isStagingProject}=require('./functions/runtime-mode.cjs');
function validateStagingConfig(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Missing isolated staging configuration');
 const {projectId,apiKey,appId,messagingSenderId,authDomain,recaptchaSiteKey,vapidKey}=input;
 if(!isStagingProject(projectId))throw Error('Staging project ID must match amalona-v7-test-*; production is forbidden');
 const hostname=projectId+'.web.app';
 if(authDomain!==hostname)throw Error('Set authDomain to the staging Firebase Hosting domain');
 if(!/^AIza[A-Za-z0-9_-]{30,55}$/.test(apiKey||'')||!/^1:[0-9]+:web:[a-f0-9]+$/.test(appId||'')||!/^\d{5,20}$/.test(messagingSenderId||'')||appId.split(':')[1]!==messagingSenderId)throw Error('Invalid Firebase public configuration');
 if(!/^[A-Za-z0-9_-]{30,120}$/.test(recaptchaSiteKey||'')||!(/^[A-Za-z0-9_-]{60,150}$/.test(vapidKey||'')))throw Error('Required public App Check and Web Push keys missing');
 const allowed=['projectId','apiKey','appId','messagingSenderId','authDomain','recaptchaSiteKey','vapidKey'];
 if(Object.keys(input).some(k=>!allowed.includes(k)))throw Error('Unexpected configuration field; never include credentials');
 return Object.freeze({projectId,apiKey,appId,messagingSenderId,authDomain,recaptchaSiteKey,vapidKey,hostname});
}
module.exports={isStagingProject,validateStagingConfig};
