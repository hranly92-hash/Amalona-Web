'use strict';
const assert=require('node:assert/strict');
const copy=structuredClone;
const delivery={id:'d1',fid:'f',area:'a',qty:2,original33:2,returned33:0,returns33:[]};
const base={families:[{id:'f',area:'a',active:true},{id:'other',area:'b',active:true}],campaigns:[{id:'c',stock:'s',area:'a',qty:5,deliveries:[]}],stock:[{id:'s',qty:5}]};
const api=require('../src/direct-aid.cjs')({
 copy,validId:s=>typeof s==='string'&&/^[a-z0-9]+$/.test(s),
 scope:d=>({campaigns:copy(d.campaigns),stock:copy(d.stock)}),
 validateScope:(d,a)=>d.campaigns.every(c=>c.area===a&&c.deliveries.every(d=>d.baseline33)),
 mergeAid:(data,dispatch,old,next)=>{for(const z of data.aid33){const c=next.campaigns.find(c=>c.id===z.campaign),s=next.stock.find(s=>s.id===c.stock),d=z.delivery;if(d.qty>s.qty||d.qty+c.deliveries.reduce((a,x)=>a+x.qty,0)>c.qty)throw Error('Quota');c.deliveries.push(copy(d));s.qty-=d.qty}}
});
const delta={campaign:'c',delivery};
let p=api.apply(base,'a',[delta]);assert.equal(p.next.stock[0].qty,3);assert.equal(base.stock[0].qty,5);
assert.equal(api.apply(p.next,'a',[delta]).added,0);
assert.throws(()=>api.apply(p.next,'a',[{campaign:'c',delivery:{...delivery,qty:3}}]));
assert.throws(()=>api.apply(base,'a',[{campaign:'c',delivery:{...delivery,fid:'other'}}]));
assert.throws(()=>api.apply(base,'a',[{campaign:'c',delivery:{...delivery,qty:6}}]));
const ownerScope=copy({campaigns:base.campaigns,stock:base.stock});
const local=copy(p.next);let received=api.receive(local,'a',ownerScope);
assert.equal(received.stock[0].qty,3);assert.equal(received.campaigns[0].deliveries[0].id,'d1');
const updated=copy(ownerScope);updated.campaigns[0].deliveries=[{...delivery,baseline33:true}];updated.stock[0].qty=3;
received=api.receive(local,'a',updated);assert.equal(received.stock[0].qty,3);assert.equal(received.campaigns[0].deliveries.length,1);assert.equal(received.campaigns[0].deliveries[0].baseline33,true);
assert.throws(()=>api.receive(local,'a',{campaigns:[],stock:[]}));
received=api.receive(received,'a',{campaigns:[],stock:[]});assert.equal(received.campaigns.length,0);assert.equal(received.directExchange64.retiredAid.c.deliveries.length,1);
console.log('Direct aid reconciliation assertions passed (injected quota validator)');
