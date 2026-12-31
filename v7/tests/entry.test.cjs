'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.resolve('dist-v7-candidate');
const server=http.createServer((req,res)=>{
 const p=path.resolve(root,decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html');
 if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.js')?'application/javascript':p.endsWith('.mjs')?'application/javascript':'application/octet-stream'});
 if(p.endsWith('/index.html')){let s=fs.readFileSync(p,'utf8');const gate="if(!cloud663supported)return; // localhost smoke tests and standalone unsupported hosts remain separate from institutional deployment",enabled="const access705enabled=!!window.AmalonaNative?.workspaceId||";assert.ok(s.includes(gate)&&s.includes(enabled));return res.end(s.replace(gate,'/* local test gate */').replace(enabled,'const access705enabled=true||'))}
 fs.createReadStream(p).pipe(res)
});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
 browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));const url=`http://127.0.0.1:${server.address().port}`;
 await p.goto(url);await p.getByRole('button',{name:'ابدأ الاستخدام',exact:true}).waitFor();assert.equal(await p.getByRole('button',{name:'لدي حساب سابق',exact:true}).count(),1);assert.equal(await p.locator('#q92support').count(),1);
 await p.getByRole('button',{name:'ابدأ الاستخدام',exact:true}).click();await p.locator('[name=pin]').fill('482716');await p.locator('[name=repeat]').fill('482716');await p.locator('#access701gate button[type=submit]').click();await p.waitForFunction(()=>access701state()==='active');
 assert.ok(await p.evaluate(()=>AmalonaWeb.encrypted()));await p.evaluate(()=>{db.settings.name='Synthetic V7 local';if(!persist())throw Error('save failed')});await p.evaluate(()=>AmalonaWeb.finishWrites());
 await p.reload();await p.waitForFunction(()=>access701state()==='pin');assert.equal(await p.locator('[data-v7-welcome]').count(),0);await p.locator('[name=pin]').fill('482716');await p.waitForFunction(()=>access701state()==='active');assert.equal(await p.evaluate(()=>db.settings.name),'Synthetic V7 local');
 await p.evaluate(()=>{view='settings';simple686group='';render()});await p.locator('[data-simple686="group:account"]').click();await p.locator('[data-v7-institutions]').waitFor();assert.ok((await p.locator('[data-v7-institutions]').innerText()).includes('لم تُفعّل'));
 assert.deepEqual(errors,[]);await context.close();console.log('V7 welcome, local PIN, return login, local storage and settings gate passed.');
 }finally{await browser?.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
