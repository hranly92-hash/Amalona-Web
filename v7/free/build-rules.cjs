'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {rootDeclarations}=require('../build-coexistence-rules.cjs');
const start="rules_version = '2';\nservice cloud.firestore {\n match /databases/{database}/documents {\n";
const end="  match /{document=**}{allow read,write: if false;}\n }\n}\n";
const legacyEnd="    // No direct access to family, aid or finance collections.\n    match /{document=**} { allow read, write: if false; }\n  }\n}\n";
const allowed=['/freeV7Accounts/{u}','/freeV7Invites/{c}','/freeV7Users/{u}/memberships/{o}','/freeV7Institutions/{o}'];
function combine(legacy,free){
 if(!legacy.endsWith(legacyEnd)||!free.startsWith(start)||!free.endsWith(end))throw Error('Unexpected public rule boundary');
 const body=free.slice(start.length,-end.length),roots=rootDeclarations(body);
 if(JSON.stringify(roots.matches)!==JSON.stringify(allowed)||!roots.helpers.length||roots.helpers.some(x=>!x.startsWith('f7')))throw Error('Free rules must remain in reviewed namespaces');
 if(legacy.includes('freeV7Institutions')||legacy.includes('freeV7Accounts')||legacy.includes('freeV7Invites')||legacy.includes('freeV7Users'))throw Error('Unexpected existing free namespace');
 const addition='    // BEGIN FREE V7 — isolated namespaces\n'+body+'    // END FREE V7\n';
 const combined=legacy.slice(0,-legacyEnd.length)+addition+legacyEnd;
 if(combined.replace(addition,'')!==legacy)throw Error('V6 rule bytes changed');
 return combined;
}
if(require.main===module){
 const root=path.resolve(__dirname,'../..'),dest=path.join(__dirname,'generated');
 const baseline=fs.readFileSync(path.join(root,'firestore.rules'),'utf8'),free=fs.readFileSync(path.join(__dirname,'firestore.rules'),'utf8');
 const combined=combine(baseline,free);fs.mkdirSync(dest,{recursive:true});fs.writeFileSync(path.join(dest,'firestore.rules'),combined);
 fs.writeFileSync(path.join(dest,'manifest.json'),JSON.stringify({emulatorOnly:true,baselineSha256:crypto.createHash('sha256').update(baseline).digest('hex'),candidateSha256:crypto.createHash('sha256').update(combined).digest('hex')},null,2));
 console.log('Free V7 candidate rules generated; V6 preserved byte-for-byte. No deployment.');
}
module.exports={combine};
