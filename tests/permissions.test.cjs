const fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,writeBatch,serverTimestamp,Timestamp}=require('firebase/firestore');
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-amalona',firestore:{rules:fs.readFileSync('firestore.permissions.candidate.rules','utf8')}});
 try{
 await env.clearFirestore();const t=Date.now();
 const base={name:'Synthetic',role:'delegate',areaId:'a',active:true,startsAt:Timestamp.fromMillis(t-86400000),endsAt:Timestamp.fromMillis(t+86400000),revision:1,updatedAt:serverTimestamp(),updatedBy:'owner'};
 const permissions={exchange:false,progress:true,probe:false};
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await setDoc(doc(db,'institution/governance'),{ownerUid:'owner'});await setDoc(doc(db,'institution/governance/members','alice'),{...base,permissions});await setDoc(doc(db,'institution/governance/members','legacy'),base);await setDoc(doc(db,'institution/governance/syncProbes','a'),{revision:1,counter:0,updatedBy:'owner',updatedAt:serverTimestamp()});});
 const auth=id=>env.authenticatedContext(id,{email_verified:true,firebase:{sign_in_provider:'google.com'},auth_time:Math.floor(t/1000)}).firestore();
 const owner=auth('owner'),alice=auth('alice'),legacy=auth('legacy');
 const member=(db,id='alice')=>doc(db,'institution/governance/members',id);
 const probe=db=>doc(db,'institution/governance/syncProbes/a');
 const progress=db=>doc(db,'institution/governance/progress/2026/members/alice');
 const parcel=(db,id='alice')=>doc(db,'institution/governance/mailboxes',id,'areas','a','parcels','p1');
 const handover=(db,id)=>{const b=writeBatch(db),p=parcel(db,id);b.set(p,{kind:'handover',dispatch:'p1',parts:1,createdAt:serverTimestamp(),sender:'owner'});b.set(doc(p,'chunks','0'),{index:0,cipher:'synthetic'});return b.commit()};
 const report={areaId:'a',total:1,done:1,pending:0,closed:0,other:0,revision:1,updatedAt:serverTimestamp()};
 await assertFails(getDoc(probe(alice)));await assertSucceeds(getDoc(probe(legacy)));
 await assertFails(getDoc(parcel(alice)));await assertFails(handover(owner,'alice'));
 await assertSucceeds(handover(owner,'legacy'));
 await assertSucceeds(setDoc(progress(alice),report));
 await assertFails(setDoc(member(alice),{...base,permissions:{exchange:true,progress:true,probe:true},revision:2}));
 await assertFails(setDoc(member(owner),{...base,permissions:{...permissions,finance:true},revision:2}));
 await assertFails(setDoc(member(owner),{...base,permissions:{...permissions,exchange:'yes'},revision:2}));
 await assertFails(setDoc(member(owner),{...base,role:'accountant',areaId:'',permissions:{...permissions},revision:2}));
 await assertSucceeds(setDoc(member(owner),{...base,permissions:{exchange:true,progress:false,probe:true},revision:2}));
 await assertSucceeds(getDoc(probe(alice)));
 await assertSucceeds(handover(owner,'alice'));
 await assertSucceeds(getDoc(parcel(alice)));
 await assertFails(setDoc(progress(alice),{...report,revision:2}));
 await assertFails(getDoc(doc(alice,'families/test')));
 console.log('AMALONA GRANULAR CLOUD PERMISSIONS PASSED');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
