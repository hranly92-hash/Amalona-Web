'use strict';
// Read-only preflight: never creates resources, signs in, changes billing or deploys.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {isStagingProject,validateStagingConfig}=require('./staging-config.cjs');
const sha=data=>crypto.createHash('sha256').update(data).digest('hex');
const expectedFiles=['index.html','sw.js','v7-cloud-staging.mjs','v7-messaging-sw.js'];
function manifestFor(directory,projectId){
 if(!isStagingProject(projectId))throw Error('Only an explicitly named isolated staging project is allowed');
 const files=Object.fromEntries(expectedFiles.map(file=>[file,sha(fs.readFileSync(path.join(directory,file)))]));
 return {projectId,files};
}
function preflight({projectId,config,directory}){
 if(!isStagingProject(projectId))throw Error('Refusing production or unspecified project');
 const verified=validateStagingConfig(config);
 if(verified.projectId!==projectId)throw Error('Public configuration belongs to a different Firebase project');
 const manifest=JSON.parse(fs.readFileSync(path.join(directory,'v7-staging-project.json'),'utf8'));
 const expected=manifestFor(directory,projectId);
 if(manifest.projectId!==projectId||JSON.stringify(manifest.files)!==JSON.stringify(expected.files))throw Error('Stage bundle project or artifact checksum mismatch; rebuild it');
 const html=fs.readFileSync(path.join(directory,'index.html'),'utf8'),bootstrap=fs.readFileSync(path.join(directory,'v7-cloud-staging.mjs'),'utf8');
 if(!html.includes('const cloud663supported=false;')||!html.includes('window.AmalonaV7StageMode=true;')||!html.includes(JSON.stringify(verified.hostname))||!html.includes('src="./v7-cloud-staging.mjs"')||html.includes('v7-cloud-emulator.mjs')||!bootstrap.includes(projectId))throw Error('Stage-only runtime protections missing');
 return {projectId,checksums:expected.files,status:'local-preflight-passed',deployed:false};
}
if(require.main===module){const [projectId,configFile]=process.argv.slice(2);if(!isStagingProject(projectId)||!configFile)throw Error('Usage: node v7/deploy-preflight.cjs amalona-v7-test-xxx /path/to/public-stage.json');const result=preflight({projectId,config:JSON.parse(fs.readFileSync(configFile,'utf8')),directory:path.resolve('dist-v7-staging')});console.log(JSON.stringify(result,null,2));console.log('No cloud identity or resource checks performed. No deployment or billing change.');}
module.exports={manifestFor,preflight};
