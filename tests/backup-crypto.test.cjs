const fs=require('node:fs');
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const s=fs.readFileSync('index.html','utf8');
const key=s.slice(s.indexOf('function x32crypto()'),s.indexOf('async function x32seal('));
const backup=s.slice(s.indexOf('const backup675max='),s.indexOf('function backup675scope('));
if(!backup.includes('backup675open')||!key.includes('PBKDF2'))throw Error('missing source');
const {backup675seal:seal,backup675open:open}=new Function('crypto','x32enc',key+'\n'+backup+'\nreturn {backup675seal,backup675open}')(webcrypto,new TextEncoder());
const verifiedSource=fs.readFileSync('src/verified-backup.js','utf8');
const guard=verifiedSource.slice(verifiedSource.indexOf('function q93verifiedSeal('),verifiedSource.indexOf('backup675seal=q93verifiedSeal'));
const verifiedSeal=new Function(guard+';return q93verifiedSeal')();
async function main(){
 const raw=JSON.stringify({format:'amalona-database-backup-v1',database:{families:Array.from({length:3000},(_,i)=>({id:'sample'+i,name:'أسرة افتراضية '+i,notes:'synthetic only'}))}}),pw='synthetic-backup-password';
 const enc=await verifiedSeal(seal,open)(raw,pw);
 assert.equal(await open(enc,pw),raw);
 assert.notEqual(await seal(raw,pw),enc);
 await assert.rejects(open(enc,'wrong-password-123'));
 const z=JSON.parse(enc);z.cipher=(z.cipher[0]==='A'?'B':'A')+z.cipher.slice(1);
 await assert.rejects(open(JSON.stringify(z),pw));
 await assert.rejects(verifiedSeal(seal,async()=>raw+'changed')(raw,pw),/تعذر التحقق/);
 await assert.rejects(verifiedSeal(seal,async()=>{throw Error('decrypt failure')})(raw,pw),/decrypt failure/);
 console.log('AMALONA 3000 SYNTHETIC RECORD BACKUP ROUND TRIP PASSED');
}
main().catch(e=>{console.error(e);process.exitCode=1});
