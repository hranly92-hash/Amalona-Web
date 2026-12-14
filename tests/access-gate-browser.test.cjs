const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve('dist'),marker='if(!cloud663supported)return; // localhost smoke tests and standalone unsupported hosts remain separate from institutional deployment';
const server=http.createServer((req,res)=>{
 const p=path.resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html');
 if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}
 const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png'};
 res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream'});
 if(p.endsWith('/index.html')){const s=fs.readFileSync(p,'utf8');assert.ok(s.includes(marker));return res.end(s.replace(marker,'/* isolated browser test: gate enabled on localhost */'))}
 fs.createReadStream(p).pipe(res)
});
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const browser=await chromium.launch({headless:true});
 try{
 const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+server.address().port);
 await page.waitForSelector('#access701gate');
 assert.equal(await page.evaluate(()=>access701state()),'login');
 assert.ok(await page.evaluate(()=>document.querySelector('.layout').inert));
 await page.evaluate(()=>{window.joinEntryCalled=0;window.originalEntryLogin=access701login;access701login=async()=>{window.joinEntryCalled++}});
 await page.locator('#access704join').click();
 await page.waitForFunction(()=>window.joinEntryCalled===1);
 await page.evaluate(()=>{access701login=window.originalEntryLogin});
 await page.locator('#access704offline').click();
 await page.waitForFunction(()=>document.querySelector('#access701message')?.textContent.includes('معتمدًا'));
 await page.evaluate(async()=>{
  hub668refresh=async()=>{};access701lastCheck=Date.now();
  cloud663user={uid:'synthetic-delegate',email:'synthetic@example.test',emailVerified:true};
  window.syntheticMode=(mode,area='a')=>{const t=Date.now();access701record(cloud663user.uid,{role:'delegate',areaId:area,active:mode==='active',operationMode:mode,startsAt:{toMillis:()=>t-60000},endsAt:{toMillis:()=>t+86400000}});access701screen()};
  syntheticMode('active');
 });
 assert.equal(await page.locator('#access701gate .a702brand img').count(),1);
 assert.equal(await page.locator('#access701gate .a703role').textContent(),'مندوب');
 assert.equal(await page.locator('#access702update').count(),1);
 await page.setViewportSize({width:320,height:568});
 assert.ok(await page.evaluate(()=>document.querySelector('#access701gate').scrollWidth<=innerWidth));
 await page.locator('#access701gate input[name=pin]').fill('٥٢٧١٩٤');
 await page.locator('#access701gate .a702eye').first().click();
 assert.equal(await page.locator('#access701gate input[name=pin]').getAttribute('type'),'text');
 await page.locator('#access701gate .a702eye').first().click();
 assert.equal(await page.locator('#access701gate input[name=pin]').getAttribute('type'),'password');
 await page.setViewportSize({width:390,height:844});
 await page.locator('#access701gate input[name=repeat]').fill('527195');
 await page.locator('#access701gate button[type=submit]').click();
 await page.waitForFunction(()=>document.querySelector('#access701message')?.textContent.includes('لا يطابق'));
 assert.equal(await page.locator('#access701gate input[name=pin]').inputValue(),'527194');
 await page.locator('#access701gate input[name=repeat]').fill('۵۲۷۱۹۴');
 await page.locator('#access701gate button[type=submit]').click();
 await page.waitForFunction(()=>access701state()==='onboard');
 await page.evaluate(()=>{
  db=blank();db.areas=[{id:'a',name:'Synthetic A'}];
  db.exchange32={field:{area:'a',id:'synthetic-handover',base:{}},dispatches:[],receipts:[]};
  db.families=[{id:'synthetic-family',number:1001,name:'Synthetic family',area:'a',category:'فقيرة',count:2,orphans:0,widows:0,active:true,history:[],members:[]}];
  db.seq=1001;if(!persist())throw Error('fixture persistence failed');access701screen(true);syntheticMode('limited')
 });
 assert.equal(await page.evaluate(()=>access701state()),'limited');
 await page.locator('#access701new').click();
 await page.locator('#access701draftForm [name=name]').fill('Synthetic draft');
 await page.locator('#access701draftForm [name=category]').selectOption({index:1});
 await page.locator('#access701draftForm button[type=submit]').click();
 await page.waitForFunction(()=>access701scopedDrafts().length===1);
 assert.equal(await page.evaluate(()=>db.families.length),1);
 assert.equal(await page.evaluate(()=>db.requests.length),0);
 assert.equal(await page.evaluate(()=>{try{doAction('addFamily');return false}catch{return true}}),true);
 assert.equal(await page.evaluate(()=>{try{download('x','x');return false}catch{return true}}),true);
 await page.locator('#access701report').click();
 await page.locator('#access701reportForm [name=title]').fill('Synthetic future report');
 await page.locator('#access701reportForm [name=family]').check();
 await page.locator('#access701reportForm [name=draft]').check();
 await page.locator('#access701reportForm button[type=submit]').click();
 await page.waitForFunction(()=>access701scopedDrafts().length===2);
 assert.equal(await page.evaluate(()=>access701scopedDrafts().find(x=>x.kind==='report').draftFamilies.length),1);
 await page.evaluate(()=>syntheticMode('stopped'));
 assert.equal(await page.evaluate(()=>access701state()),'stopped');
 assert.ok(await page.evaluate(()=>document.querySelector('.layout').inert));
 assert.equal(await page.locator('#access701new').count(),0);
 await page.evaluate(()=>syntheticMode('active'));
 assert.equal(await page.evaluate(()=>access701state()),'pin');
 await page.evaluate(()=>{access701fresh=false;access701screen(true)});
 assert.equal(await page.evaluate(()=>access701state()),'verify');
 assert.equal(await page.locator('#access701gate h2').textContent(),'مرحبًا بعودتك');
 assert.equal(await page.locator('#access701gate button[type=submit]').isDisabled(),true);
 await page.locator('#access701gate input[name=pin]').fill('٥٢٧١٩٤');
 await page.evaluate(()=>syntheticMode('active'));
 assert.equal(await page.locator('#access701gate h2').textContent(),'مرحبًا بعودتك');
 assert.equal(await page.locator('#access701gate input[name=pin]').inputValue(),'527194');
 assert.equal(await page.locator('#access701gate button[type=submit]').isEnabled(),true);
 await page.locator('#access704join').click();
 await page.waitForFunction(()=>document.querySelector('#access701message')?.textContent.includes('لن يتم فصل الحساب'));
 assert.equal(await page.evaluate(()=>cloud663user.uid),'synthetic-delegate');
 await page.locator('#access704offline').click();
 await page.waitForFunction(()=>document.querySelector('#access701message')?.textContent.includes('أنت متصل'));
 assert.equal(await page.evaluate(()=>access701state()),'pin');
 await page.evaluate(()=>{Object.defineProperty(navigator,'onLine',{configurable:true,value:false});access701screen(true)});
 await page.locator('#access701gate input[name=pin]').fill('٥٢٧١٩٤');
 await page.locator('#access704offline').click();
 await page.waitForFunction(()=>access701state()==='active');
 assert.equal(await page.evaluate(()=>access701state()),'active');
 assert.equal(await page.evaluate(()=>access701scopedDrafts().length),2);
 assert.equal(await page.evaluate(()=>db.families.length),1);
 await page.evaluate(()=>syntheticMode('stopped'));
 await page.locator('#access704offline').click();
 await page.waitForFunction(()=>document.querySelector('#access701message')?.textContent.includes('غير مسموح'));
 assert.equal(await page.evaluate(()=>access701state()),'stopped');
 await page.evaluate(()=>{delete navigator.onLine;syntheticMode('limited','different')});
 assert.equal(await page.evaluate(()=>access701state()),'scope');
 assert.deepEqual(errors,[]);
 console.log('AMALONA ACCESS GATE AND ISOLATED FAMILY/REPORT DRAFTS PASSED');
 }finally{await browser.close();server.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1;server.close()});
