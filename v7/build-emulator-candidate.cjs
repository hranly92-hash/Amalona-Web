'use strict';
// Creates an additional loopback-only build. Never modifies Web/Android offline candidates.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{buildSync}=require('esbuild');
const from=path.resolve('dist-v7-candidate'),out=path.resolve('dist-v7-emulator');
const source=fs.readFileSync(path.join(from,'index.html'),'utf8');
const gate="const access705enabled=!!window.AmalonaNative?.workspaceId||",close='</head>';
if(source.split(gate).length!==2||source.indexOf(close)<0||source.indexOf(close)>source.indexOf('<body')||!source.includes('AmalonaV7TenantSession')||source.split('<body class="a41waiting">').length!==2)throw Error('Expected V7 candidate not found.');
fs.rmSync(out,{recursive:true,force:true});fs.cpSync(from,out,{recursive:true});
buildSync({entryPoints:['v7/client/firebase-emulator-bootstrap.mjs'],bundle:true,format:'esm',platform:'browser',target:'es2022',outfile:path.join(out,'v7-cloud-emulator.mjs'),minify:true});
const html=source.replace(gate,"const access705enabled=(location.protocol==='http:'&&['localhost','127.0.0.1'].includes(location.hostname))||!!window.AmalonaNative?.workspaceId||")
 .replace("if(!cloud663supported)return; // localhost smoke tests and standalone unsupported hosts remain separate from institutional deployment","if(!cloud663supported&&!(location.protocol==='http:'&&['localhost','127.0.0.1'].includes(location.hostname)))return; // emulator test only")
 .replace(close,'<script type="module" src="./v7-cloud-emulator.mjs"></script>'+close)
 .replace('<body class="a41waiting">','<body class="a41waiting"><div data-v7-emulator-banner="1" role="status" style="padding:8px;text-align:center;background:#fef3c7;color:#713f12">بيئة محاكاة منفصلة — بيانات اصطناعية فقط.</div>');
fs.writeFileSync(path.join(out,'index.html'),html);
const sw=path.join(out,'sw.js');if(fs.existsSync(sw)){const hash=crypto.createHash('sha256').update(html).digest('hex').slice(0,16);fs.writeFileSync(sw,fs.readFileSync(sw,'utf8').replace(/const CACHE='[^']+'/, `const CACHE='amalona-v7-emulator-${hash}'`));}
fs.writeFileSync(path.join(out,'V7-CANDIDATE.txt'),'Local emulator only. No real accounts, no Internet or production data.\n');
console.log('Built explicit loopback V7 cloud emulator candidate; original builds untouched.');
