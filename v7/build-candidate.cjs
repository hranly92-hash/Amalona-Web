'use strict';
// Execute only after the verified V6 candidate assembly. Build to a separate directory.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const src=path.resolve('dist'),out=path.resolve('dist-v7-candidate');
if(!fs.existsSync(path.join(src,'index.html')))throw Error('Build V6.5.93 baseline before the isolated V7 candidate.');
const baseline=fs.readFileSync(path.join(src,'index.html'),'utf8');
const marker="$('#roleBtn').onclick=null;$('#roleBtn').disabled=true;";
if(baseline.split(marker).length!==2||!baseline.includes('function q89mount')||!baseline.includes('function q93inspectBackup')||!baseline.includes('function q93verifiedSeal')||!baseline.includes('V6.5.93'))throw Error('Expected verified baseline not found.');
const entry=fs.readFileSync('v7/client/entry-candidate.js','utf8'),settings=fs.readFileSync('v7/client/institution-settings.js','utf8');const workspace=['v7/client/tenant-session.js','v7/client/operations-panel.js','v7/client/messages-panel.js','v7/client/legacy-backup.js','v7/functions/legacy-operational.cjs','v7/client/migration-plan.js','v7/client/migration-panel.js','v7/client/reports-panel.js','v7/client/workspace-panel.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n');new vm.Script(entry);new vm.Script(settings);new vm.Script(workspace);
fs.rmSync(out,{recursive:true,force:true});fs.cpSync(src,out,{recursive:true});
const candidate=baseline.replace(marker,()=>workspace+'\n'+settings+'\n'+entry+'\n'+marker);fs.writeFileSync(path.join(out,'index.html'),candidate);
fs.writeFileSync(path.join(out,'V7-CANDIDATE.txt'),'V7.0.0 development candidate — no production deployment or migration.\n');
const worker=path.join(out,'sw.js');if(fs.existsSync(worker)){const hash=crypto.createHash('sha256').update(candidate).digest('hex').slice(0,16);fs.writeFileSync(worker,fs.readFileSync(worker,'utf8').replace(/const CACHE='[^']+'/,`const CACHE='amalona-v7-candidate-${hash}'`))}
console.log('Built isolated V7 candidate; original dist unchanged.');
