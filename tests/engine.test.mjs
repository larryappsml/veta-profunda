import {test} from 'node:test';
import assert from 'node:assert/strict';
import {VEINS,ITEMS,fresh,load,total,capacity,queueCap,extraction,hauling,strike,value,price,mine,sale,buy,depth,mission,claim,advance} from '../engine.mjs';
test('first turn: 12 hits, sale and reward pay for first crew',()=>{
 const s=fresh();
 for(let i=0;i<12;i++) assert.equal(mine(s),2);
 assert.equal(24,total(s.stock));
 assert.equal(sale(s),48);
 assert.equal(mission(s,0).done,true);assert.equal(claim(s,0),true);assert.equal(claim(s,0),false);
 assert.equal(s.coins,83);assert.equal(buy(s,ITEMS[1]),true);assert.equal(s.coins,17);
 advance(s,8);assert.ok(total(s.stock)>9);assert.ok(Math.abs(total(s.queue))<.000001);
});
test('transport bottleneck, capacity and auto-sale',()=>{
 const s=fresh();s.crew=6;
 advance(s,90);
 assert.ok(total(s.queue)<=queueCap(s)+.0001);
 assert.ok(total(s.stock)<=capacity(s)+.0001);
 assert.ok(total(s.queue)>25);
 assert.equal(mine(s),0);
 s.auto=true;
 assert.ok(advance(s,60)>0);
 const old=s.coins;advance(s,2*60*60);assert.ok(s.coins>old);
 const a={...s,stock:s.stock.slice(),queue:s.queue.slice()},b={...s,stock:s.stock.slice(),queue:s.queue.slice()};
 advance(a,25*60*60);advance(b,4*60*60);assert.equal(a.coins,b.coins);
});
test('progression, credit checks and depth-dependent values',()=>{
 const s=fresh();assert.equal(depth(s),false);s.coins=25000;
 assert.equal(depth(s),true);assert.equal(depth(s),true);assert.equal(depth(s),true);assert.equal(depth(s),false);
 assert.equal(s.selected,3);assert.equal(mine(s),2);assert.equal(value(s),136);assert.equal(sale(s),136);
 assert.equal(VEINS.length,4);assert.ok(price(s,ITEMS[1])>0);
});
test('invalid saved state is sanitized',()=>{
 const s=load({coins:-1,time:Infinity,depth:3,selected:999,claimed:[0,0,'a',15],stock:[4,-4,Infinity,6],crew:6.5},10000);
 assert.equal(s.coins,0);assert.equal(s.time,10000);assert.equal(s.selected,3);assert.deepEqual(s.claimed,[0]);assert.deepEqual(s.stock,[4,0,0,6]);assert.equal(s.crew,6);
});
