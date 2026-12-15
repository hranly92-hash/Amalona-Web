'use strict';
const core=require('../src/direct-record-exchange.cjs');
function selfTest(core, assert) {
  const scope={uid:'delegate1',area:'area1',active:true,exchange:true};
  const b=(id,name,area='area1')=>({family:{id,name,area,number:1,active:true},tasks:{},requests:[]});
  const a=b('a','A'),a2=b('a','A updated'),c=b('c','C'),other=b('a','Other','area2');
  const op=(changes,id='op1')=>({protocol:4,operationId:id,sender:'delegate1',area:'area1',changes});
  const ch=(familyId,baseRevision,bundle)=>({familyId,baseRevision,bundle});
  const valid=x=>typeof x.family.name==='string' && x.family.name.length>0;
  const dupe=(w,m)=>[...m.values()].some(x=>x.familyId!==w.familyId&&x.bundle.family.name===w.bundle.family.name);
  const empty=new Map(), state=new Map([['a',{familyId:'a',revision:1,bundle:a}]]);
  const plan=(o,s=state,r=null,sc=scope)=>core.planMerge(o,sc,s,r,valid,dupe);
  let p=plan(op([ch('a',1,a2),ch('c',0,c)]));
  assert(p.status==='ready'&&p.writes.length===2&&p.writes[0].revision===2,'merge without handover');
  const committed=new Map(state);p.writes.forEach(w=>committed.set(w.familyId,w));
  assert(plan(op([ch('a',1,a2),ch('c',0,c)]),committed,p.receipt).status==='already-applied','retry');
  let threw=false;try{plan(op([ch('a',1,a)]),committed,p.receipt)}catch(e){threw=true}assert(threw,'collision');
  p=plan(op([ch('a',0,a2),ch('c',0,c)]));assert(p.status==='conflict'&&p.writes.length===0,'atomic stale conflict');
  p=plan(op([ch('a',1,a2)]),new Map([['a',{familyId:'a',revision:1,bundle:other}]]));assert(p.status==='conflict','cross area existing');
  for(const [o,sc] of [[op([ch('a',1,other)]),scope],[op([ch('a',1,a2)]),{...scope,active:false}],[op([ch('a',1,a2)]),{...scope,exchange:false}],[op([ch('a',1,a2)]),{...scope,uid:'other'}],[op([ch('a',1,a2),ch('a',1,a2)]),scope]]) {
    threw=false;try{plan(o,state,null,sc)}catch(e){threw=true}assert(threw,'invalid scope or duplicate');
  }
  p=plan(op([ch('c',0,b('c','A'))]));assert(p.status==='conflict'&&p.writes.length===0,'duplicate family');
  p=plan(op([ch('a',1,a)]));assert(p.status==='ready'&&p.writes.length===0,'unchanged family');
  assert(core.buildChanges(new Map([['a',a2]]),state,'area1').length===1,'changed family');
  p=plan(op([ch('a',null,a)]));assert(p.status==='ready'&&p.writes.length===0,'legacy record identical without baseline');
  p=plan(op([ch('a',null,a2)]));assert(p.status==='conflict'&&p.conflicts[0].reason==='unverified-baseline'&&p.writes.length===0,'unknown baseline cannot overwrite');
  p=plan(op([ch('c',null,c)]));assert(p.status==='conflict'&&p.writes.length===0,'unknown record needs review');
  const moved={...a,family:{...a.family,area:'area2'},requests:[{id:'move1',fid:'a',kind:'move',state:'approved',area:'area1',before:{area:'area1'},data:{area:'area2'},reason:'Relocation'}]};
  p=plan(op([ch('a',1,moved)]));assert(p.status==='ready'&&p.writes[0].bundle.family.area==='area2','authorized transfer preserves family ID');
  p=plan(op([ch('a',1,moved)]),empty);assert(p.status==='conflict'&&p.writes.length===0,'transfer cannot create missing source');
  p=plan(op([ch('a',1,moved)]),new Map([['a',{familyId:'a',revision:1,bundle:other}]]));assert(p.status==='conflict','transfer cannot modify another source area');
  const used=new Map([['a',{familyId:'a',revision:1,bundle:{...a,requests:moved.requests}}]]);
  p=plan(op([ch('a',1,moved)]),used);assert(p.status==='conflict','old movement record cannot authorize new transfer');
  threw=false;try{plan(op([ch('a',0,moved)]))}catch(e){threw=true}assert(threw,'transfer cannot masquerade as new family');
  assert(core.buildChanges(empty,state,'area1').length===0,'omission not deletion');
  assert(core.buildChanges(new Map([['a',a]]),state,'area1').length===0,'unchanged not sent');
}
let n=0;selfTest(core,(ok,msg)=>{if(!ok)throw Error(msg);n++});console.log('Direct exchange assertions passed:',n);
