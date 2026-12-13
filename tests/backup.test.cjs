const fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,writeBatch,serverTimestamp}=require('firebase/firestore');
async function main(){
 const env=await initializeTestEnvironment({projectId:'demo-amalona',firestore:{rules:fs.readFileSync('firestore.backup.candidate.rules','utf8')}});
 try {
 const now=Math.floor(Date.now()/1000);
 await env.withSecurityRulesDisabled(async c=>setDoc(doc(c.firestore(),'institution/governance'),{ownerUid:'owner'}));
 const auth=(uid,age=0)=>env.authenticatedContext(uid,{email_verified:true,firebase:{sign_in_provider:'google.com'},auth_time:now-age}).firestore();
 const owner=auth('owner'),other=auth('member'),stale=auth('owner',600);
 const p=(db,slot='latest')=>doc(db,'institution/governance/backups',slot);
 const c=(db,id='00')=>doc(p(db),'chunks',id);
 const put=(db,uid,g,slot='latest',part='00',extra={})=>{const b=writeBatch(db);b.set(p(db,slot),{generation:g,parts:1,updatedAt:serverTimestamp(),updatedBy:uid,...extra});b.set(doc(p(db,slot),'chunks',part),{generation:g,cipher:'synthetic-encrypted'});return b.commit()};
 await assertFails(put(other,'member','g1'));
 await assertFails(put(stale,'owner','g1'));
 await assertFails(put(owner,'owner','g1','extra'));
 await assertFails(put(owner,'owner','g1','latest','12'));
 await assertFails(put(owner,'owner','g1','latest','00',{secret:'plain'}));
 await assertSucceeds(put(owner,'owner','g1'));
 await assertFails(getDoc(p(other)));await assertFails(getDoc(c(other)));
 await assertFails(setDoc(c(owner),{generation:'g1',cipher:'changed'}));
 await assertFails(put(owner,'owner','g1'));
 await assertSucceeds(put(owner,'owner','g2'));
 const snap=await assertSucceeds(getDoc(c(owner)));if(snap.data().generation!=='g2')throw Error('generation mismatch');
 console.log('AMALONA BACKUP RULES PASSED');
 }finally{await env.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
