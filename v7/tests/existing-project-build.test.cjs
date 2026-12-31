'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'amalona-existing-build-')),file=path.join(temp,'public.json'),dir='dist-v7-existing-candidate';
const original=fs.readFileSync('dist-v7-candidate/index.html','utf8'),legacy=fs.readFileSync('dist/index.html','utf8');
try{
 fs.writeFileSync(file,JSON.stringify({projectId:'amalona-3c58f',recaptchaSiteKey:'a'.repeat(40)}));
 execFileSync(process.execPath,['v7/build-existing-candidate.cjs',file],{stdio:'inherit'});
 const html=fs.readFileSync(dir+'/index.html','utf8'),module=fs.readFileSync(dir+'/v7-existing-cloud.mjs','utf8');
 assert.equal(html.replace('<script type="module" src="./v7-existing-cloud.mjs"></script>',''),original);
 assert.ok(html.includes("const cloud663supported=!access705fault&&!access705local()"));
 assert.ok(!html.includes('window.AmalonaV7StageMode=true;'));
 assert.ok(module.includes('852339330645')&&module.includes('/__/firebase/init.json')&&module.includes('AmalonaV7PrepareExisting')&&module.includes('amalona-v7-existing-'));
 execFileSync(process.execPath,['--check',dir+'/v7-existing-cloud.mjs']);
 assert.equal(fs.readFileSync('dist/index.html','utf8'),legacy);
 for(const bad of [{projectId:'amalona-v7-test-abc',recaptchaSiteKey:'a'.repeat(40)},{projectId:'amalona-3c58f',recaptchaSiteKey:'a'.repeat(40),privateKey:'forbidden'}]){
  fs.writeFileSync(file,JSON.stringify(bad));assert.throws(()=>execFileSync(process.execPath,['v7/build-existing-candidate.cjs',file],{stdio:'pipe'}));
 }
 console.log('Existing project web candidate preserves legacy cloud; invalid project and secret fields rejected. No cloud access.');
}finally{fs.rmSync(temp,{recursive:true,force:true});fs.rmSync(dir,{recursive:true,force:true});}
