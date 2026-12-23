'use strict';
// Build only. This creates a local candidate for the existing project and never
// copies it into dist, publishes files, or enables any cloud service.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {buildSync}=require('esbuild');
const cfg=JSON.parse(fs.readFileSync(process.argv[2]||'','utf8'));
if(!cfg||typeof cfg!=='object'||Array.isArray(cfg)||Object.keys(cfg).sort().join(',')!=='projectId,recaptchaSiteKey'||cfg.projectId!=='amalona-3c58f'||!/^[A-Za-z0-9_-]{30,120}$/.test(cfg.recaptchaSiteKey||''))throw Error('Supply only existing project ID and public App Check site key');
const src=path.resolve('dist-v7-candidate'),dest=path.resolve('dist-v7-existing-candidate');
const old=fs.readFileSync(path.join(src,'index.html'),'utf8'),marker="const cloud663supported=!access705fault&&!access705local()&&location.protocol==='https:'&&['amalona-3c58f.web.app','amalona-3c58f.firebaseapp.com'].includes(location.hostname);";
if(old.split(marker).length!==2||!old.includes('AmalonaV7TenantSession')||old.includes('window.AmalonaV7StageMode=true;'))throw Error('Expected reviewed V6-compatible V7 candidate');
fs.rmSync(dest,{recursive:true,force:true});fs.cpSync(src,dest,{recursive:true});
const outfile=path.join(dest,'v7-existing-cloud.mjs');
buildSync({entryPoints:['v7/client/firebase-existing-bootstrap.mjs'],bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,outfile,define:{__AMALONA_EXISTING_APPCHECK_KEY__:JSON.stringify(cfg.recaptchaSiteKey)}});
const html=old.replace('</head>','<script type="module" src="./v7-existing-cloud.mjs"></script></head>');
fs.writeFileSync(path.join(dest,'index.html'),html);
const sw=path.join(dest,'sw.js'),hash=crypto.createHash('sha256').update(html).update(fs.readFileSync(outfile)).digest('hex').slice(0,16);
fs.writeFileSync(sw,fs.readFileSync(sw,'utf8').replace(/const CACHE='[^']+'/, "const CACHE='amalona-v7-existing-candidate-"+hash+"'"));
fs.writeFileSync(path.join(dest,'V7-CANDIDATE.txt'),'Existing-project candidate only. No deployment, no migration, no push delivery.\n');
console.log('Existing-project candidate built locally; legacy cloud retained. No deployment performed.');
