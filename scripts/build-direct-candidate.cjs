'use strict';
// Build an isolated browser candidate from the real canonical app. Never run from the
// production deployment workflow. Run after scripts/build-firebase.sh.
const fs=require('node:fs'),vm=require('node:vm');
const file='dist/index.html';
let html=fs.readFileSync(file,'utf8');
const marker="$('#roleBtn').onclick=null;$('#roleBtn').disabled=true;";
if(html.split(marker).length!==2)throw Error('Canonical integration point changed');
const factory=path=>fs.readFileSync(path,'utf8').replace(/module\.exports\s*=.*;\s*$/,'');
const source=[
 factory('src/direct-record-exchange.cjs'),
 factory('src/direct-record-transport.cjs'),
 factory('src/direct-database-bridge.cjs'),
 factory('src/direct-aid.cjs'),
 factory('src/direct-work.cjs'),
 factory('src/direct-local.cjs'),
 fs.readFileSync('src/direct-browser-candidate.js','utf8')
].join('\n');
new vm.Script(source,{filename:'direct-browser-candidate.js'});
html=html.replace(marker,()=>source+'\n'+marker);
fs.writeFileSync(file,html);
console.log('Direct record exchange browser candidate assembled (no production deployment)');
