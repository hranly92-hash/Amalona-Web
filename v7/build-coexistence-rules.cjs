'use strict';
// Generates an emulator-only candidate. It cannot deploy rules or connect to Firebase.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const start="rules_version = '2';\nservice cloud.firestore {\n match /databases/{database}/documents {\n";
const end="  match /{document=**}{allow read,write: if false;}\n }\n}\n";
const legacyEnd="    // No direct access to family, aid or finance collections.\n    match /{document=**} { allow read, write: if false; }\n  }\n}\n";
const helperNames=['verified','member','active','ownerRole','owner','managerRole','manager','ready','financeRole','fieldRole','taskAccess'];
const topLevelMatches=['/v7Users/{uid}/memberships/{org}','/v7Institutions/{org}'];
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
// Parse only top-level declarations; braces in path variables, comments or strings
// do not determine block scope. Any unknown root declaration fails closed.
function rootDeclarations(body){
 const matches=[],helpers=[];
 let i=0;
 function skip(){
  while(i<body.length){
   if(/\s/.test(body[i])){i++;continue;}
   if(body.startsWith('//',i)){const n=body.indexOf('\n',i);i=n<0?body.length:n+1;continue;}
   if(body.startsWith('/*',i)){const n=body.indexOf('*/',i+2);if(n<0)throw Error('Unclosed comment');i=n+2;continue;}
   break;
  }
 }
 function block(){
  let depth=1,quote='';
  while(i<body.length){
   const c=body[i++];
   if(quote){if(c==='\\'){i++;continue;}if(c===quote)quote='';continue;}
   if(c==='"'||c==="'"){quote=c;continue;}
   if(c==='/'&&body[i]==='/'){const n=body.indexOf('\n',i);i=n<0?body.length:n+1;continue;}
   if(c==='/'&&body[i]==='*'){const n=body.indexOf('*/',i+1);if(n<0)throw Error('Unclosed comment');i=n+2;continue;}
   if(c==='{')depth++;
   if(c==='}'&&--depth===0)return;
  }
  throw Error('Unclosed V7 declaration');
 }
 while(i<body.length){
  skip();if(i===body.length)break;
  let m=/^function\s+(\w+)\([^)]*\)\s*\{/.exec(body.slice(i));
  if(m)helpers.push(m[1]);
  else {
   m=/^match\s+(\/(?:[\w-]+|\{\w+(?:=\*\*)?\})(?:\/(?:[\w-]+|\{\w+(?:=\*\*)?\}))*)\s*\{/.exec(body.slice(i));
   if(!m)throw Error('Unexpected V7 root declaration');
   matches.push(m[1]);
  }
  i+=m[0].length;block();
 }
 return {matches,helpers};
}
function combine(legacy,v7) {
  if (!legacy.endsWith(legacyEnd)) throw Error('Unexpected V6 rules boundary; review the current baseline');
  if (!v7.startsWith(start)||!v7.endsWith(end)) throw Error('Unexpected V7 rules boundary');
  const body=v7.slice(start.length,-end.length);
  // Fail closed on layout or root declarations that could expand access outside V7.
  const {matches,helpers}=rootDeclarations(body);
  if(JSON.stringify(matches)!==JSON.stringify(topLevelMatches))throw Error('V7 root matches must remain exclusively namespaced');
  if(JSON.stringify(helpers)!==JSON.stringify(helperNames))throw Error('Review V7 helper declarations before combining rules');
  // V6 helper definitions and rules are never rewritten. Scope V7 helpers by distinct names.
  let scoped=body;
  for(const name of helperNames)scoped=scoped.replace(new RegExp('\\b'+name+'\\s*\\(', 'g'),'v7_'+name+'(');
  const verified="function v7_verified(){return request.auth != null && request.auth.token.email_verified == true && request.auth.token.firebase.sign_in_provider == 'google.com';}";
  if(scoped.split(verified).length!==2)throw Error('V7 verified gate changed; explicit review required');
  const pilotGate=`  function v7_pilotAllowed(){
    let c = get(/databases/$(database)/documents/v7Release/control).data;
    let p = get(/databases/$(database)/documents/v7Release/control/accounts/$(request.auth.uid)).data;
    return c.mode == 'pilot' && c.revision is int && c.revision > 0 &&
      c.startsAt is int && c.startsAt > 0 && c.endsAt is int && c.endsAt > 0 &&
      c.startsAt <= request.time.toMillis() && request.time.toMillis() < c.endsAt &&
      c.endsAt - c.startsAt <= 604800000 &&
      p.active == true && p.revision is int && p.revision == c.revision &&
      p.endsAt is int && request.time.toMillis() < p.endsAt && p.endsAt <= c.endsAt;
  }
`;
  // Evaluate rollout permission once per positive read rule, not within every
  // call to active()/owner()/field(). Recursive checks otherwise exceed Firestore's
  // 1000-expression budget on valid task and finance queries.
  let positiveReadRules=0;
  scoped=scoped.replace(/\ballow\s+([a-z,\s]+):\s*if\s*([^;]+);/g,(original,methods,condition)=>{
    if(condition.trim()==='false')return original;
    if(!['get','list','get,list'].includes(methods.replace(/\s/g,'')))throw Error('Unexpected positive V7 permission: '+methods);
    positiveReadRules++;
    return 'allow '+methods+': if request.auth != null && v7_pilotAllowed() && ('+condition+');';
  });
  if(positiveReadRules===0 || (scoped.match(/\ballow\b/g)||[]).length!==(scoped.match(/\ballow\s+[a-z,\s]+:\s*if\s*[^;]+;/g)||[]).length)throw Error('Unrecognized V7 permissions; review gate coverage');
  scoped=pilotGate+scoped;
  const addition='    // BEGIN V7 COEXISTENCE — isolated namespaces only\n'+scoped+'    // END V7 COEXISTENCE\n';
  const combined=legacy.slice(0,-legacyEnd.length)+addition+legacyEnd;
  if(combined.replace(addition,'')!==legacy)throw Error('V6 bytes were modified');
  return {combined,baselineSha256:sha(legacy),v7Sha256:sha(v7),candidateSha256:sha(combined)};
}
if(require.main===module){
  const root=path.resolve(__dirname,'..'),out=path.join(__dirname,'generated-coexistence');
  const result=combine(fs.readFileSync(path.join(root,'firestore.rules'),'utf8'),fs.readFileSync(path.join(__dirname,'firestore.rules'),'utf8'));
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'firestore.rules'),result.combined);
  fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({baselineSha256:result.baselineSha256,v7Sha256:result.v7Sha256,candidateSha256:result.candidateSha256,emulatorOnly:true},null,2)+'\n');
  console.log('Generated emulator-only coexistence rules; V6 rules preserved byte-for-byte.');
}
module.exports={combine,rootDeclarations};
