const chromium=require('playwright')[process.env.AMALONA_BROWSER==='webkit'?'webkit':'chromium'];
const assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve('dist');
const server=http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/,'')||'index.html';
 const f=path.resolve(root,name);if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end()}
 const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png'};
 res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
});
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true});try{
 const ctx=await browser.newContext({viewport:{width:1280,height:900}});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.waitForFunction(version=>document.querySelector('.appfoot')?.textContent.includes(version),process.env.STAFF_ROLES_CANDIDATE==='1'?'V6.5.89':process.env.REALTIME_CANDIDATE==='1'?'V6.5.73':process.env.MESSAGES_CANDIDATE==='1'?'V6.5.68':process.env.NOTIFICATIONS_CANDIDATE==='1'?'V6.5.67':process.env.PIN_ENTRY_CANDIDATE==='1'?'V6.5.65':process.env.FRESH_START==='1'?'V6.5.64':'V6.5.63');

 if(process.env.DIRECT_EXCHANGE_CANDIDATE==='1'){
  assert.deepEqual(await page.evaluate(()=>{
   const d=blank();d.areas=[{id:'a',name:'Synthetic'}];d.families=[{id:'f',name:'Synthetic family',area:'a'}];d.staff=[{id:'s'}];
   d.exchange32={dispatches:[{id:'old',state:'open'}],receipts:[{id:'r'}],field:{id:'old',area:'a',base:{f:'oldhash'},sent691:{id:'sent'}}};
   d.cloud673outbox=[{id:'pending',encrypted:'synthetic'}];d.cloud673history=[{id:'previous'}];
   const original=JSON.stringify(d),next=direct64migrationPlan(d),m=next.directExchange64;
   return [JSON.stringify(d)===original,JSON.stringify(next.families)===JSON.stringify(d.families),JSON.stringify(next.staff)===JSON.stringify(d.staff),next.exchange32.dispatches.length,next.cloud673outbox.length,m.legacyArchive.outbox[0].id,m.legacyArchive.field.sent691.id,next.exchange32.field.sent691===undefined,direct64migrationPlan(next)===next,field689inbox.toString().includes('direct64menu')];
  }),[true,true,true,0,0,'pending','sent',true,true,true]);

  assert.deepEqual(await page.evaluate(async()=>{
   const d=blank();d.areas=[{id:'a',name:'Synthetic'}];
   const meta=direct64ensure(d);
   const rows=await direct64revisions(d,'a');
   const ui=document.createElement('div');ui.innerHTML=direct64UI();
   return [typeof direct64Transport.upload,typeof direct64Core.planMerge,typeof direct64DB.receive,rows.length,meta.outbox.length,ui.querySelectorAll('[data-direct64action]').length]
  }),['function','function','function',0,0,3]);
  // Exercise the real app's validators, local data engine and encrypted file
  // format together; fixtures contain no real institution data.
  assert.deepEqual(await page.evaluate(async()=>{
   const owner='ws-'+'a'.repeat(32),delegate='ws-'+'b'.repeat(32),d=blank();
   d.areas=[{id:'a',name:'Synthetic A'},{id:'b',name:'Synthetic B'}];
   d.families=[{id:'f',name:'Synthetic family',area:'a',number:1,count:2,active:true,history:[]}];
   d.seq=1;d.stock=[{id:'s',name:'Synthetic stock',qty:10}];
   d.campaigns=[{id:'c',name:'Synthetic aid',stock:'s',area:'',qty:10,deliveries:[],aid33:{quotas:{a:5,b:5},plans:{},type:''}}];
   const p=await direct64Local.snapshot(d,owner,'a','test-snapshot');
   const encrypted=await backup675seal(JSON.stringify(p),'synthetic-test-password-2026');
   const packet=JSON.parse(await backup675open(encrypted,'synthetic-test-password-2026'));
   let wrong=false;try{await backup675open(encrypted,'wrong-password-2026')}catch(e){wrong=true}
   const local=await direct64Local.receive(blank(),packet,delegate);
   const receivedQty=local.stock[0].qty;
   local.families[0].name='Updated synthetic family';
   const delta={campaign:'c',delivery:{id:'delivery1',fid:'f',area:'a',qty:2,original33:2,returned33:0,returns33:[],date:'2026-12-15',receiver:'Synthetic recipient'}};
   const update={format:'amalona-local-direct-v2',kind:'update',source:delegate,target:owner,area:'a',id:'test-update',records:[{familyId:'f',baseHash:p.records[0].baseHash,bundle:x32bundle(local,'f')}],deltas:[delta]};
   const merged=await direct64Local.merge(d,update,owner);
   const replay=await direct64Local.merge(merged.next,update,owner);
   const originalQty=d.stock[0].qty;
   return [wrong,receivedQty,local.families.length,merged.next.families[0].name,merged.next.stock[0].qty,originalQty,replay.alreadyApplied,merged.next.campaigns[0].deliveries.length,p.aid.campaigns[0].aid33.quotas.b===undefined];
  }),[true,5,1,'Updated synthetic family',8,10,true,1,true]);
  assert.deepEqual(await page.evaluate(()=>{
   const d=blank();d.families=[{id:'f',number:11,area:'a',name:'Edited after send'}];d.seq=11;
   const h={submitted:[{familyId:'f',hash:'sent',number:11,area:'a'}]},result=[{familyId:'f',submittedHash:'sent',revision:2,hash:'h'.repeat(44),number:22,area:'a',compatible:true}];
   direct64confirmRows(d,h,result);
   const first=[d.families[0].name,d.families[0].number,d.seq,d.directExchange64.baseline.f.revision];
   let rejected=false;try{direct64confirmRows(d,h,[{...result[0],submittedHash:'bad'}])}catch(e){rejected=true}
   direct64confirmRows(d,h,[{...result[0],revision:1,number:33}]);
   d.families.push({id:'other',number:33,area:'a'});
   direct64confirmRows(d,h,[{...result[0],revision:3,number:33}]);
   return [...first,rejected,d.families[0].number,d.directExchange64.baseline.f.needsRefresh];
  }),['Edited after send',22,22,2,true,22,true]);
  // Two independent synthetic local databases; real application exchange code,
  // with an in-memory Firestore adapter. No production account or network writes.
  assert.deepEqual(await page.evaluate(async()=>{
   const saved={db,cloud663user,gov664record,gov664sdk,gov664db,mem665rows,mem665self,access701cache,access701state,access705local,gov664connect,direct64save,direct64flush,render,toast,screen:access701screen,confirm:window.confirm};
   const docs=new Map(),root='institution/governance',get=key=>({exists:()=>docs.has(key),data:()=>clone(docs.get(key))});
   const sdk={
    doc:(base,...parts)=>[base,...parts].join('/'),
    collection:(base,...parts)=>[base,...parts].join('/'),
    serverTimestamp:()=>Date.now(),
    getDocFromServer:async key=>get(key),
    getDocsFromServer:async path=>({docs:[...docs].filter(([k])=>k.startsWith(path+'/')&&!k.slice(path.length+1).includes('/')).map(([k,v])=>({id:k.split('/').pop(),data:()=>clone(v)}))}),
    writeBatch:()=>{const rows=[];return {set:(k,v)=>rows.push([k,v]),commit:async()=>{for(const [k,v] of rows)docs.set(k,clone(v))}}},
    runTransaction:async (_db,fn)=>{const rows=[];const result=await fn({get:async k=>get(k),set:(k,v)=>rows.push([k,v])});for(const [k,v] of rows)docs.set(k,clone(v));return result}
   };
   try{
    access701state=()=> 'active';access705local=()=>false;gov664connect=async()=>{gov664sdk=sdk;gov664db={};return root};
    direct64save=(next,prior)=>{if(db!==prior)throw Error('changed database');db=next};direct64flush=async()=>{};
    render=()=>{};toast=()=>{};access701screen=()=>{};window.confirm=()=>true;
    const member={uid:'synthetic-delegate',areaId:'a',role:'delegate',active:true,operationMode:'active',permissions:{exchange:true},startsAt:{toMillis:()=>Date.now()-10000},endsAt:{toMillis:()=>Date.now()+1000000}};
    gov664record={ownerUid:'synthetic-owner'};mem665rows=[member];
    let administration=blank(),delegate=blank();
    administration.areas=[{id:'a',name:'Synthetic A'}];administration.families=[{id:'f',number:1,name:'Initial',area:'a',active:true,count:2,history:[]}];administration.seq=1;
    const asOwner=()=>{db=administration;cloud663user={uid:'synthetic-owner'};mem665self=null;access701cache={grant:{role:'owner'}}};
    const asDelegate=()=>{db=delegate;cloud663user={uid:member.uid};mem665self=member;access701cache={grant:{role:'delegate',area:'a'}}};
    const operations=direction=>[...docs].filter(([k,v])=>k.includes('/operations/')&&k.split('/').length===8&&v.direction===direction).map(([k,v])=>({operationId:k.split('/').pop(),direction,sender:v.sender,member:v.member,area:v.area,recipient:direction==='toMember'?member.uid:'owner'}));
    asOwner();await direct64send(member);administration=db;
    asDelegate();const inbound=operations('toMember');for(const m of inbound)await direct64open(m);
    delegate=db;delegate.families[0].name='First update';
    if(a36scope(delegate,'a').length!==0)throw Error('Expected zero assignments for independent family update test');
    await direct64send(member);delegate=db;
    const first=operations('toAdmin')[0];if(!first)throw Error('No update queued');
    asOwner();await direct64open(first);administration=db;
    asDelegate();await direct64status();delegate=db;
    const baseline=delegate.directExchange64.baseline.f.revision;
    delegate.families[0].name='Second update';
    await direct64send(member);delegate=db;
    const second=operations('toAdmin').find(x=>x.operationId!==first.operationId);if(!second)throw Error('Second update missing');
    asOwner();await direct64open(second);administration=db;
    await direct64open(second);administration=db;
    asDelegate();await direct64status();delegate=db;
    let denied=false;try{direct64scope({...second,area:'wrong'},member.uid,true)}catch(e){denied=true}
    return [inbound.length,administration.families[0].name,administration.families.length,baseline,delegate.directExchange64.baseline.f.revision,delegate.directExchange64.history.filter(x=>x.status==='confirmed').length,denied];
   }finally{
    db=saved.db;cloud663user=saved.cloud663user;gov664record=saved.gov664record;gov664sdk=saved.gov664sdk;gov664db=saved.gov664db;mem665rows=saved.mem665rows;mem665self=saved.mem665self;access701cache=saved.access701cache;access701state=saved.access701state;access705local=saved.access705local;gov664connect=saved.gov664connect;direct64save=saved.direct64save;direct64flush=saved.direct64flush;render=saved.render;toast=saved.toast;access701screen=saved.screen;window.confirm=saved.confirm;
   }
  }),[3,'Second update',1,2,3,2,true]);



 }
 if(process.env.STAFF_ROLES_CANDIDATE==='1')assert.equal(await page.locator('#f31nav [data-page=settings]').count(),1);
 await page.evaluate(()=>{view='settings';render()});
 assert.equal(await page.locator('#backup675local').count(),1);
 assert.equal(await page.locator('#tech671check').count(),1);
 assert.equal(await page.locator('#ent682period').count(),1);
 assert.equal(await page.locator('#sync683resume').count(),1);
 assert.equal(await page.locator('#guard684audit').count(),1);
 assert.equal(await page.locator('#field685toggle').count(),1);
 assert.equal(await page.locator('[data-simple686="send"]:visible').count(),1);
 assert.equal(await page.locator('[data-simple686="receive"]:visible').count(),1);
 assert.equal(await page.locator('[data-simple686-group]:visible').count(),0);
 assert.equal(await page.locator('.simple686links [data-simple686]').count(),process.env.STAFF_ROLES_CANDIDATE==='1'?6:4);
 if(process.env.STAFF_ROLES_CANDIDATE==='1'){
  assert.equal(await page.locator('.q83settingsMenu [data-simple686="group:transfer"]').count(),1);
  assert.equal(await page.locator('.q83settingsMenu [data-simple686="group:audit"]').count(),1);
  assert.equal(await page.locator('[data-simple686-group="technical"] #tech671update').count(),1);
 }
 assert.equal(await page.evaluate(()=>typeof field689inbox),'function');
 assert.equal(await page.evaluate(()=>typeof recovery711run),'function');
 assert.equal(await page.evaluate(()=>typeof exchange713backupForm==='function'&&typeof exchange713review==='function'&&typeof exchange713beforeHandover==='function'),true);
 assert.deepEqual(await page.evaluate(async()=>{
  const d=blank();d.areas=[{id:'a',name:'Test'}];d.exchange32={dispatches:[],receipts:[],field:null};
  const meta={id:'r1',dispatch:'d1',kind:'return',protocol:3};
  const backup=clone(d);backup.exchange32.dispatches.push({id:'d1',area:'a',year:d.year,created:'2026-01-01T00:00:00Z',state:'open',base:{},count:0,aid33:{campaigns:[],stock:[]},work36:[]});
  const prior=JSON.stringify(d),result=[];const recovered=await exchange713backupRecord(d,'a',meta,backup);
  result.push(recovered.id==='d1'&&recovered.recovered713&&JSON.stringify(d)===prior);
  for(const edit of [b=>b.exchange32.dispatches[0].state='merged',b=>b.exchange32.dispatches[0].id='wrong',b=>b.exchange32.field={id:'x'},b=>b.exchange32.dispatches[0].count=1,b=>b.exchange32.receipts.push({dispatch:'d1'})]){
   const b=clone(backup);edit(b);try{await exchange713backupRecord(d,'a',meta,b);result.push(false)}catch(e){result.push(true)}
  }
  return result;
 }),[true,true,true,true,true,true]);
 assert.equal(await page.evaluate(()=>cloud673prepare.toString().includes('exchange713beforeHandover')&&parcel672inbox.toString().includes('receipts')&&parcel672receive.toString().includes('هذه ليست الدورة المرتبطة')),true);
 assert.deepEqual(await page.evaluate(()=>[compact712visibility(true,false,false),compact712visibility(false,true,false),compact712visibility(false,false,false),compact712visibility(false,true,true)]),[
  {members:true,requests:true,admin:true,transfer:false},
  {members:true,requests:false,admin:false,transfer:false},
  {members:false,requests:true,admin:false,transfer:false},
  {members:true,requests:false,admin:false,transfer:true}
 ]);
 assert.equal(await page.evaluate(()=>(typeof direct64oldInbox==='function'?direct64oldInbox:field689inbox).toString().includes('inbox712retry')&&(typeof direct64oldInbox==='function'?direct64oldInbox:field689inbox).toString().includes('العدد غير متحقق منه')),true);
 assert.deepEqual(await page.evaluate(async()=>{
  const d=blank();d.areas=[{id:'a',name:'Test'}];d.exchange32={dispatches:[],receipts:[],field:null};d.cloud673outbox=[];
  const snapshot=blank();snapshot.year=d.year;snapshot.areas=[{id:'a',name:'Test'}];snapshot.work36=[];
  const meta={id:'r1',dispatch:'d1',kind:'return',protocol:3},original={id:'d1',kind:'handover',area:'a',created:'2026-01-01T00:00:00Z',database:snapshot,base:{}};
  const result=[];try{result.push((await recovery711record(d,'a',meta,original)).state)}catch(e){result.push(e.message)}
  for(const mutation of [
   d=>{d.exchange32.receipts.push({id:'r1',dispatch:'d1'})},
   d=>{d.exchange32.dispatches.push({id:'another',area:'a',state:'open'})},
   d=>{d.cloud673outbox.push({area:'a'})},
   d=>{d.year+=1}
  ]){const changed=clone(d);mutation(changed);try{await recovery711record(changed,'a',meta,original);result.push('unsafe')}catch(e){result.push('blocked')}}
  return result;
 }),['open','blocked','blocked','blocked','blocked']);
 assert.ok(await page.evaluate(()=>{const d=new Date('2026-01-01T00:00:00Z').getTime(),id='newest-handover',rows=[{id:'older-handover',dispatch:'older-handover',kind:'handover',protocol:3,createdAt:{toMillis:()=>d-10}},{id,dispatch:id,kind:'handover',protocol:3,createdAt:{toMillis:()=>d+10}},{id:'wrong-dispatch',dispatch:'another-dispatch',kind:'handover',protocol:3,createdAt:{toMillis:()=>d+100}},{id:'purged-handover',dispatch:'purged-handover',kind:'handover',protocol:3,purgedAt:1,createdAt:{toMillis:()=>d+200}}];return field709select(rows,{id:'current-handover',created:new Date(d).toISOString()})?.id===id&&field709select(rows,{id,created:new Date(d+10).toISOString()})===null}));
 assert.equal(await page.evaluate(()=>typeof field709receiveAll),'function');
 assert.ok(await page.evaluate(()=>{const v=JSON.parse(direct710encode('synthetic','owner','alice','a','p1','handover','p1'));if(direct710decode(v,'owner','alice','a','p1','handover','p1')!=='synthetic')return false;try{direct710decode(v,'owner','bob','a','p1','handover','p1');return false}catch{return true}}));
 assert.ok(await page.evaluate(async()=>{const d=blank();d.areas=[{id:'a',name:'A'}];d.exchange32={field:{area:'a',base:{}},dispatches:[],receipts:[]};const c=await field708counts(d);return c.fresh===0&&c.changed===0&&c.moved===0&&c.excluded===0&&c.aid===0&&c.work===0}));
 assert.equal(await page.evaluate(()=>field690distinct([{areaId:'a'},{areaId:'a'},{areaId:'b'}]).length),2);
 assert.deepEqual(await page.evaluate(()=>{const d=blank(),p={id:'r1',dispatch:'d1'},result=[];result.push(fix693status(d,'a',p).kind);d.exchange32={dispatches:[{id:'d1',area:'a',year:d.year,state:'open'}],receipts:[]};result.push(fix693status(d,'a',p).kind);d.exchange32.dispatches[0].state='merged';result.push(fix693status(d,'a',p).kind);d.exchange32.receipts.push({id:'r1',dispatch:'d1',area:'a'});result.push(fix693status(d,'a',p).kind);return result}),['missing','ready','closed','done']);
 assert.ok(await page.evaluate(async()=>{const d=blank(),c={dispatch:'d1',receipt:'r1',recipient:'synthetic'};d.exchange32={dispatches:[{id:'d1',area:'a',state:'merged'}],receipts:[{id:'r1',dispatch:'d1',area:'a',held:0}]};if(!field691canContinue(d,'a',c))return false;d.exchange32.dispatches[0].next691={id:'d2'};if(field691canContinue(d,'a',c))return false;const s=await field691snapshot(d,'r1','d1','synthetic');d.exchange32.field={id:'d1',sent691:s};return field691matches(d,c,'synthetic')&&!field691matches(d,c,'other')}));
 assert.ok(await page.evaluate(()=>{const old=db;try{db=blank();db.exchange32={field:{area:'a',id:'test',base:{}},dispatches:[],receipts:[]};const html=dashboard();return html.includes('أسر حارتي')&&html.includes('إرسال بيانات حارتي')&&html.includes('تكليفاتي')&&html.includes('الوارد')}finally{db=old}}));
 assert.equal(await page.locator('[data-auto688="setup"]:visible').count(),0);
 await page.evaluate(async()=>{
 const who='synthetic-test',key=await auto688local(who,true,'synthetic-recovery-strong-pass'),again=await auto688local(who,false);
 if(key.pub!==again.pub||again.privateKey.extractable||!key.backup)throw Error('device key not durable or recoverable');
 const restored=await final692openKey(key.backup,who,key.pub,'synthetic-recovery-strong-pass');if(restored.privateKey.extractable||restored.pub!==key.pub)throw Error('recovery failed');
 let wrong=false;try{await final692openKey(key.backup,who,key.pub,'wrong-password-test')}catch{wrong=true}if(!wrong)throw Error('recovery accepts wrong password');
 const aad=new TextEncoder().encode('test'),pub=await crypto.subtle.importKey('spki',x32un(key.pub),{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
 const secret=x32b64(crypto.getRandomValues(new Uint8Array(32))),wrapped=x32b64(new Uint8Array(await crypto.subtle.encrypt({name:'RSA-OAEP',label:aad},pub,new TextEncoder().encode(secret))));
 const envelope={v:2,to:who,wrapped,body:await parcel672encrypt('synthetic',secret,aad)};
 if(await auto688decrypt(envelope,who,aad)!=='synthetic')throw Error('automatic decrypt failed');
 let rejected=false;try{await auto688decrypt(envelope,'other',aad)}catch{rejected=true}if(!rejected)throw Error('wrong recipient');
 rejected=false;try{await auto688decrypt(envelope,who,new TextEncoder().encode('other'))}catch{rejected=true}if(!rejected)throw Error('wrong context');
 });
 await page.locator('[data-simple686="group:account"]').click();
 assert.equal(await page.locator('[data-simple686-group="account"]:visible').count(),1);
 assert.equal(await page.locator('#hub668status:visible').count(),1);
 assert.equal(await page.locator('[data-simple686-group="account"] h2').first().textContent(),'حساب المؤسسة');
 assert.equal(await page.locator('[data-simple686-group="account"] .panel:visible').count(),1);
 await page.locator('[data-simple686="home"]:visible').click();
 assert.equal(await page.locator('[data-simple686-group]:visible').count(),0);
 await page.locator('[data-simple686="send"]:visible').click();
 assert.equal(await page.locator('[data-simple686-group="account"]:visible').count(),1);
 await page.locator('[data-simple686="home"]:visible').click();
 await page.evaluate(()=>{view='exchange';render()});
 assert.equal(await page.locator('[data-simple686="send"]:visible').count(),1);
 assert.equal(await page.locator('[data-simple686="receive"]:visible').count(),1);
 assert.equal(await page.locator('details[open]').count(),0);
 await page.evaluate(()=>{view='settings';render()});
 assert.equal(await page.evaluate(()=>field685enabled(blank())),false);
 assert.equal(await page.evaluate(()=>{const d=blank();return field685scope(d,'a').campaigns.length}),0);
 assert.equal(await page.evaluate(()=>field685taskHistory({events:[{id:'old'}],state:'جديدة',progress:''},{events:[],state:'جديدة',progress:''})),false);
 assert.equal(await page.evaluate(()=>field685taskHistory({events:[{id:'old'}],state:'جديدة',progress:''},{events:[{id:'new',state:'مكتملة',note:'done'},{id:'old'}],state:'مكتملة',progress:'done'})),true);
 await page.evaluate(()=>{
  const d=blank();d.settings.field685exchange=true;d.areas=[{id:'a',name:'A'},{id:'b',name:'B'}];
  d.stock=[{id:'s',name:'Synthetic',qty:20}];
  d.campaigns=[{id:'c',name:'Synthetic',stock:'s',qty:10,area:'',deliveries:[],aid33:{quotas:{a:4,b:6},plans:{},type:''}}];
  d.families=[{id:'f',number:1,area:'a'}];
  const sc=field685scope(d,'a');if(sc.campaigns.length!==1||sc.campaigns[0].qty!==4||sc.stock[0].qty!==4||Object.hasOwn(sc.campaigns[0].aid33.quotas,'b'))throw Error('scope leak');
  const dispatch={area:'a',base:{f:'hash'},aid33:{campaigns:sc.campaigns,stock:sc.stock},work36:[]};
  const delivery={id:'d1',fid:'f',qty:2,original33:2,returned33:0,returns33:[],date:'2026-12-13',receiver:'Synthetic',area:'a'};
  const incoming={aid33:[{campaign:'c',delivery}]};const next=clone(d);
  a33mergeAid(incoming,dispatch,d,next);if(next.stock[0].qty!==18||next.campaigns[0].deliveries.length!==1)throw Error('invalid stock result');
  let rejected=false;try{a33mergeAid({aid33:[{campaign:'c',delivery:{...delivery,qty:5,original33:5}}]},dispatch,d,clone(d))}catch{rejected=true}if(!rejected)throw Error('quota exceeded');
  rejected=false;try{a33mergeAid({aid33:[{campaign:'c',delivery:{...delivery,area:'b'}}]},dispatch,d,clone(d))}catch{rejected=true}if(!rejected)throw Error('cross area');
  rejected=false;try{a33mergeAid({aid33:[...incoming.aid33,...incoming.aid33]},dispatch,d,clone(d))}catch{rejected=true}if(!rejected)throw Error('duplicate delivery');
 });
 assert.equal(await page.evaluate(()=>guard684action('f61new','')),false);
 assert.equal(await page.evaluate(()=>guard684action('a33quotas','')),false);
 assert.equal(await page.evaluate(()=>guard684action('addFamily','')),true);
 assert.equal(await page.evaluate(()=>guard684package({settings:{name:'test'},staff:[],logs:[]})),true);
 assert.equal(await page.evaluate(()=>guard684package({settings:{name:'test'},staff:[],logs:[],cash61:[]})),false);
 assert.equal(await page.evaluate(()=>guard684package({settings:{name:'test',secret:'test'},staff:[],logs:[]})),false);
 assert.equal(await page.evaluate(()=>sync683enabled({settings:{}})),false);
 assert.equal(await page.evaluate(()=>sync683eligible({sender:'a',kind:'return',encrypted:'test'},'b')),false);
 assert.equal(await page.evaluate(()=>sync683eligible({sender:'a',kind:'return',encrypted:'test'},'a')),true);
 assert.equal(await page.evaluate(()=>sync683sameBackup('old','new')),false);
 assert.equal(await page.evaluate(()=>sync683sameBackup(null,null)),true);
 assert.equal(await page.evaluate(()=>sync683sameBackup(undefined,undefined)),false);
 assert.equal(await page.locator('#ent682audit').count(),1);
 assert.equal(await page.evaluate(()=>ent682due({settings:{}},1000)),true);
 assert.equal(await page.evaluate(()=>ent682due({settings:{backup682days:7,backup682confirmed:'2026-12-01T00:00:00Z'}},Date.parse('2026-12-02T00:00:00Z'))),false);
 assert.equal(await page.evaluate(()=>ent682restoreAllowed({exchange32:{field:{area:'a',id:'p'}}},{exchange32:{field:{area:'b',id:'p'}}})),false);
 assert.equal(await page.evaluate(()=>ent682restoreAllowed({exchange32:{field:{area:'a',id:'p'}}},{})),false);
 assert.equal(await page.evaluate(()=>ent682restoreAllowed({exchange32:{field:{area:'a',id:'p'}}},{exchange32:{field:{area:'a',id:'p'}}})),true);
 assert.equal(await page.evaluate(()=>local677actionAllowed('resetDemo')),true);
 // Simulate a local synthetic delegate workspace. No network or actual data.
 await page.evaluate(()=>{db.exchange32={field:{id:'p1',area:'a1',base:{},created:'2026-12-13',exported:false},dispatches:[],receipts:[]};db.cloud673outbox=[{id:'r1'}];view='staff';render()});
 assert.equal(await page.evaluate(()=>view),'dashboard');
 assert.equal(await page.evaluate(()=>local677actionAllowed('resetEmpty')),false);
 assert.equal(await page.evaluate(()=>local677actionAllowed('x32install')),false);
 assert.equal(await page.evaluate(()=>local677actionAllowed('x32return')),true);
 await page.evaluate(()=>{view='settings';render()});
 assert.equal(await page.locator('[data-act="resetEmpty"]:visible').count(),0);
 await page.evaluate(()=>{db=blank();db.settings.name='Synthetic persistence test';if(!persist())throw Error('save failed')});
 await page.evaluate(()=>window.AmalonaWeb.flush());
 await page.evaluate(async()=>{await window.u6offline()});
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:60000});
 await page.reload();await page.waitForFunction(version=>document.querySelector('.appfoot')?.textContent.includes(version),process.env.STAFF_ROLES_CANDIDATE==='1'?'V6.5.89':process.env.REALTIME_CANDIDATE==='1'?'V6.5.73':process.env.MESSAGES_CANDIDATE==='1'?'V6.5.68':process.env.NOTIFICATIONS_CANDIDATE==='1'?'V6.5.67':process.env.PIN_ENTRY_CANDIDATE==='1'?'V6.5.65':process.env.FRESH_START==='1'?'V6.5.64':'V6.5.63');
 assert.equal(await page.evaluate(()=>db.settings.name),'Synthetic persistence test');

 const fresh=process.env.FRESH_START==='1',storageNames={db:fresh?'amalona-fresh-db-v1':'amalona-universal-v1',journal:fresh?'amalona-fresh-journal-v1':'amalona-universal-journal-v1'};
 await page.evaluate(async names=>{
  await window.AmalonaWeb.enableEncryption('synthetic-local-password');
  const dbOpen=await new Promise((resolve,reject)=>{const r=indexedDB.open(names.db,1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  try{
   const stored=await new Promise((resolve,reject)=>{const r=dbOpen.transaction('state','readonly').objectStore('state').get('database');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
   if(!stored.startsWith('AMALONA-LOCAL-V1:')||stored.includes('Synthetic persistence test'))throw Error('plaintext found in database');
  }finally{dbOpen.close()}
  db.settings.name='Synthetic encrypted update';
  if(!persist())throw Error('encrypted save failed');
  const journal=localStorage.getItem(names.journal);
  if(!journal?.startsWith('AMALONA-LOCAL-V1:')||journal.includes('Synthetic encrypted update'))throw Error('plaintext found in journal');
 },storageNames);
 await page.waitForFunction(key=>localStorage.getItem(key)===null,storageNames.journal);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await ctx.setOffline(true);
 await page.reload();
 const unlock=page.getByRole('textbox',{name:'كلمة مرور قاعدة البيانات'});
 const password=page.getByLabel('كلمة مرور قاعدة البيانات',{exact:true});
 await password.waitFor({state:'visible'});
 await password.fill('incorrect-password');
 await page.getByRole('button',{name:'فتح البيانات',exact:true}).click();
 await page.getByText('كلمة المرور غير صحيحة أو السجل غير قابل للفتح.',{exact:false}).waitFor();
 await password.fill('synthetic-local-password');
 await page.getByRole('button',{name:'فتح البيانات',exact:true}).click();
 await password.waitFor({state:'detached'});
 await page.waitForFunction(()=>window.AmalonaWeb.encrypted()&&db.settings.name==='Synthetic encrypted update');
 await ctx.setOffline(false);
 assert.deepEqual(errors,[]);
 console.log('AMALONA ENCRYPTED JOURNAL AND OFFLINE PASSWORD UNLOCK PASSED');
 console.log('AMALONA BROWSER STARTUP, WORKSPACE AND PERSISTENCE SMOKE PASSED');
 await ctx.close();
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
}
main().catch(e=>{console.error(e);server.close();process.exitCode=1});

// Foreground notice wiring is present in the release HTML.
