// V6.5.51 staging regression: legacy members, the three modes and date bounds.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..');
const file=fs.existsSync(path.join(root,'index.html'))?'index.html':'app/src/main/assets/index.html';
const html=fs.readFileSync(path.join(root,file),'utf8');
const fn=new Function(html.split('\n').find(l=>l.startsWith('function mem665state('))+';return mem665state;')();
const now=Date.now(),ts=x=>({toMillis:()=>x}),base={startsAt:ts(now-60000),endsAt:ts(now+60000)};
for(const [d,want] of [
 [{active:true},'نشط'],[{active:false},'موقوف'],
 [{active:true,operationMode:'active'},'نشط'],
 [{active:false,operationMode:'limited'},'مقيد'],
 [{active:false,operationMode:'stopped'},'موقوف'],
 [{active:false,operationMode:'limited',endsAt:ts(now-1)},'منتهي'],
 [{active:false,operationMode:'limited',startsAt:ts(now+60000)},'لم يبدأ']
])assert.equal(fn({...base,...d}),want);
assert.ok(html.includes("active:v.active==='yes',operationMode:v.active==='limited'?'limited':v.active==='yes'?'active':'stopped'"));
assert.ok(html.includes('active:v.active,operationMode:v.operationMode,draftLimit:v.draftLimit,pinResetRevision:v.pinResetRevision,permissions:v.permissions'));
assert.ok(html.includes("mem665state(m)==='نشط'"));
console.log('Account state checks passed. Local workspace enforcement, PIN and biometrics are not covered.');
