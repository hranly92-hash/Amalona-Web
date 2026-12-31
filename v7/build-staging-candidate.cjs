'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{buildSync}=require('esbuild'),{validateStagingConfig}=require('./staging-config.cjs');
const configFile=process.argv[2];if(!configFile)throw Error('Supply a separate staging public-config JSON file');
const cfg=validateStagingConfig(JSON.parse(fs.readFileSync(configFile,'utf8')));
const from=path.resolve('dist-v7-candidate'),out=path.resolve('dist-v7-staging');
const source=fs.readFileSync(path.join(from,'index.html'),'utf8'),gate="const access705enabled=!!window.AmalonaNative?.workspaceId||",oldSupport="const cloud663supported=!access705fault&&!access705local()&&location.protocol==='https:'&&['amalona-3c58f.web.app','amalona-3c58f.firebaseapp.com'].includes(location.hostname);";
if(source.split(gate).length!==2||source.split(oldSupport).length!==2||!source.includes('AmalonaV7TenantSession'))throw Error('Expected isolated candidate');
fs.rmSync(out,{recursive:true,force:true});fs.cpSync(from,out,{recursive:true});
const build=(entry,outfile,format)=>buildSync({entryPoints:[entry],bundle:true,format,platform:'browser',target:'es2022',minify:true,outfile:path.join(out,outfile),define:{__AMALONA_V7_STAGE_CONFIG__:JSON.stringify(cfg)}});
build('v7/client/firebase-staging-bootstrap.mjs','v7-cloud-staging.mjs','esm');
build('v7/client/firebase-staging-messaging-sw.mjs','v7-messaging-sw.js','iife');
const check="(location.protocol==='https:'&&location.hostname==="+JSON.stringify(cfg.hostname)+")";
const html=source.replace(gate,'const access705enabled='+check+'||!!window.AmalonaNative?.workspaceId||')
 .replace(oldSupport,'const cloud663supported=false; // V6 cloud is always disabled in the V7 stage')
 .replace('</head>','<script>window.AmalonaV7StageMode=true;</script><script type="module" src="./v7-cloud-staging.mjs"></script></head>');
fs.writeFileSync(path.join(out,'index.html'),html);
const sw=path.join(out,'sw.js');if(fs.existsSync(sw)){const hash=crypto.createHash('sha256').update(html).digest('hex').slice(0,16);fs.writeFileSync(sw,fs.readFileSync(sw,'utf8').replace(/const CACHE='[^']+'/, `const CACHE='amalona-v7-staging-${hash}'`));}
fs.writeFileSync(path.join(out,'V7-CANDIDATE.txt'),'HTTPS staging only: '+cfg.hostname+'; no production or real beneficiary data.\n');
fs.writeFileSync(path.join(out,'v7-staging-project.json'),JSON.stringify(require('./deploy-preflight.cjs').manifestFor(out,cfg.projectId)));
console.log('Built isolated HTTPS staging candidate; no deployment performed.');
