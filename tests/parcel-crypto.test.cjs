const fs=require('node:fs');
const assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const source=fs.readFileSync('index.html','utf8');
const keyCode=source.slice(source.indexOf('function x32crypto()'),source.indexOf('async function x32seal('));
const parcelCode=source.slice(source.indexOf('const parcel672limit='),source.indexOf('function parcel672member()'));
if(!keyCode.includes('PBKDF2')||!parcelCode.includes('AES-GCM'))throw Error('crypto source not found');
const factory=new Function('crypto','x32enc',keyCode+'\n'+parcelCode+'\nreturn {parcel672encrypt,parcel672decrypt,parcel672aad}');
async function main(){
 const {parcel672encrypt:encrypt,parcel672decrypt:decrypt,parcel672aad:aad}=factory(webcrypto,new TextEncoder());
 const a=aad('alice','a','p1','handover','p1'),raw=JSON.stringify({test:'بيانات افتراضية فقط'}),pw='synthetic-only-password';
 const c=await encrypt(raw,pw,a);
 assert.equal(await decrypt(c,pw,a),raw);
 assert.notEqual(await encrypt(raw,pw,a),c);
 await assert.rejects(decrypt(c,'wrong-password-123',a));
 await assert.rejects(decrypt(c,pw,aad('bob','a','p1','handover','p1')));
 const z=JSON.parse(c);z.cipher=(z.cipher[0]==='A'?'B':'A')+z.cipher.slice(1);
 await assert.rejects(decrypt(JSON.stringify(z),pw,a));
 console.log('AMALONA CRYPTO TESTS PASSED');
}
main().catch(e=>{console.error(e);process.exitCode=1});
