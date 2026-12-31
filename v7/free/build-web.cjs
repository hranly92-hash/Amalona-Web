'use strict';
// Candidate build only; refuses to overwrite dist or use any paid-service config.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{buildSync}=require('esbuild');
const src=path.resolve('dist-v7-candidate'),dest=path.resolve('dist-v7-free-candidate'),old=fs.readFileSync(path.join(src,'index.html'),'utf8');
if(!old.includes('V6.5.93')||!old.includes('AmalonaV7TenantSession')||!old.includes('api.freeMode')||old.includes('window.AmalonaV7StageMode=true;'))throw Error('Expected reviewed V6-compatible baseline');
fs.rmSync(dest,{recursive:true,force:true});fs.cpSync(src,dest,{recursive:true});
const outfile=path.join(dest,'v7-free-cloud.mjs');
buildSync({entryPoints:['v7/free/bootstrap.mjs'],bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,outfile});
const html=old.replace('</head>','<script type="module" src="./v7-free-cloud.mjs"></script></head>');
fs.writeFileSync(path.join(dest,'index.html'),html);
const sw=path.join(dest,'sw.js'),hash=crypto.createHash('sha256').update(html).update(fs.readFileSync(outfile)).digest('hex').slice(0,16);
fs.writeFileSync(sw,fs.readFileSync(sw,'utf8').replace(/const CACHE='[^']+'/, "const CACHE='amalona-v7-free-candidate-"+hash+"'"));
fs.writeFileSync(path.join(dest,'V7-CANDIDATE.txt'),'Free-service candidate only. No deployment or migration.\n');
console.log('Free V7 candidate built; original dist untouched.');
