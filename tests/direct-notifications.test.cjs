const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const bag=new Map();let who='member-A',state='active',offline=false;
const ctx=vm.createContext({
 console,Date,JSON,encodeURIComponent,Set,Map,Array,String,Number,
 localStorage:{getItem:k=>bag.get(k)??null,setItem:(k,v)=>bag.set(k,v)},
 access701ready:true,access705switching:false,access701state:()=>state,access705local:()=>false,
 access705storageKey:k=>k,access701cache:{bound:who},cloud663user:{uid:who},
 document:{querySelector:()=>null,addEventListener:()=>{}},navigator:{onLine:true},
 notice695queue:[],notice695add:()=>{},notice695paint:()=>{},notice695start:()=>{},notice695tasks:()=>{},
 notice695scopes:()=>['acct:'+ctx.cloud663user.uid],$:()=>({open:false,style:{},querySelector:()=>null}),view:'dashboard',mem665state:()=> 'نشط',perm676has:(m,k)=>m[k]!==false,today:()=> '2026-12-16',window:{},a36alerts:()=>[],a36notifications:()=>'',final692foreground:async()=>{},render:()=>{},direct64enabled:()=>false
});
vm.runInContext(fs.readFileSync('src/direct-notifications-candidate.js','utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);
assert.equal(run("n67add('a','new data','receive')"),true);
assert.equal(run("n67add('a','duplicate','receive')"),false);
assert.equal(run("n67read().length"),1);
assert.equal(run("n67read()[0].read"),false);
run("n67mark('a')");assert.equal(run("n67read()[0].read"),true);
ctx.cloud663user={uid:'member-B'};ctx.access701cache={bound:'member-B'};
assert.equal(run("n67read().length"),0);assert.equal(run("n67add('a','separate account')"),true);
ctx.cloud663user={uid:'member-A'};ctx.access701cache={bound:'member-A'};
assert.equal(run("n67read()[0].title"),'new data');
state='stopped';assert.equal(run("n67read().length"),0);assert.equal(run("n67add('b','not allowed')"),false);
state='active';
const item={protocol:4,id:'op',member:'member-A',area:'area-A',sender:'owner',direction:'toMember',digest:'digest'};
ctx.item=item;ctx.target={uid:'member-A',areaId:'area-A'};
assert.equal(run("n67pending([item],{},false,target,'member-A').length"),1);
assert.equal(run("n67pending([item],{received:{op:'digest'}},false,target,'member-A').length"),0);
assert.equal(run("n67pending([{...item,area:'area-B'}],{},false,target,'member-A').length"),0);
assert.equal(run("n67pending([{...item,sender:'member-A'}],{},false,target,'member-A').length"),0);
assert.equal(run("n67soundEnabled()"),false);
run("n67soundToggle()");assert.equal(run("n67soundEnabled()"),true);
ctx.cloud663user={uid:'member-B'};ctx.access701cache={bound:'member-B'};
assert.equal(run("n67soundEnabled()"),false);
ctx.cloud663user={uid:'member-A'};ctx.access701cache={bound:'member-A'};
run("n67soundToggle()");assert.equal(run("n67soundEnabled()"),false);
ctx.member={uid:'member-A',role:'delegate',areaId:'area-A',startsAt:{toMillis:()=>1000},endsAt:{toMillis:()=>2000}};
run("n67memberStatus('member-A',member)");assert.equal(run("n67read().filter(x=>x.id.includes('approved:')).length"),1);
run("n67memberStatus('member-A',member)");assert.equal(run("n67read().filter(x=>x.id.includes('approved:')).length"),1);
ctx.member.endsAt={toMillis:()=>3000};
run("n67memberStatus('member-A',member)");assert.equal(run("n67read().filter(x=>x.id.includes('permission:')).length"),1);
run("n67memberStatus('member-A',member)");assert.equal(run("n67read().filter(x=>x.id.includes('permission:')).length"),1);
ctx.tasks=[{id:'task-A',member:'member-A',state:'working',due:'2026-12-15'},{id:'task-B',member:'member-B',state:'sent',due:'2026-12-16'}];
run("n67taskStatus('member-A',false,tasks)");
assert.equal(run("n67read().filter(x=>x.id.includes('task-due:')).length"),1);
console.log('NOTIFICATION DEDUP, ACCOUNT ISOLATION, SOUND, PERMISSION CHANGES, TASK DEADLINES AND DIRECT INBOX FILTER PASSED');
