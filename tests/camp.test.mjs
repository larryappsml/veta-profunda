import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_OFFLINE_MS,makeWorld,newGame,loadGame,mineRock,rockHealth,buyTool} from '../world.mjs';
import {
  CAMP_MACHINES,CAMP_PLOTS,CAMP_MARKET,loadCamp,validPlacement,campPlots,extractorSites,
  buildMachine,moveMachine,upgradeMachine,queueRecipe,cancelRecipe,advanceCamp,sellProcessed,
  buyPerk,campStats,campMineRock,depositCargo,materialCount,describeStock,recipeInfo,
  processedValue,machinePrice,machineSlots,machineUpgradePrice,queuedBatches
} from '../camp.mjs';
const world=makeWorld();
const START=900000;
function fresh(raw=null,now=START){
 const s=loadGame(raw,world,now);
 loadCamp(s,raw?.camp,world,now);
 return s;
}
function build(s,type){
 const plot=campPlots(s,world,type).find(p=>p.free);
 const result=buildMachine(s,world,type,plot.x,plot.z,START);
 assert.equal(result.ok,true);
 return result.machine;
}
test('legacy save migration preserves player and stock and gives a safe free starter',()=>{
 const raw={...newGame(START),x:14,z:24,cash:95,bag:[4],depot:[7]};
 const s=fresh(raw);
 assert.equal(s.cash,95);assert.equal(s.x,14);assert.equal(s.z,24);
 assert.equal(s.bag[0],4);assert.equal(s.depot[0],7);
 const crusher=s.camp.machines[0],s2=fresh(s);
 assert.deepEqual([crusher.x,crusher.z],[-8,-4]);
 assert.equal(validPlacement(s,world,'crusher',-8,-4,crusher.id).ok,true);
 assert.equal(s.camp.machines.length,1);
 assert.deepEqual(s2.camp,s.camp);
});
test('a fresh player can mine, process, sell at the market and afford the pickaxe',()=>{
 const s=fresh(),c=s.camp.machines[0];
 for(const r of world.rocks.filter(r=>r.zone===0).slice(0,6)){
  s.x=r.x;s.z=r.z;
  let hit=mineRock(s,world,r.id,START);
  while(hit.ok&&!hit.broken)hit=mineRock(s,world,r.id,START);
  assert(hit.broken);
 }
 s.x=CAMP_MARKET.x;s.z=CAMP_MARKET.z;
 assert.equal(sellProcessed(s,world).reason,'empty');
 const initial=s.bag[0];
 assert.equal(depositCargo(s).units,initial);
 const batches=Math.min(Math.floor(initial/2),machineSlots(c));
 assert(queueRecipe(s,world,c.id,'crush',0,batches).ok);
 assert.equal(s.depot[0],initial-batches*2);
 assert.equal(queuedBatches(c),batches);
 assert.equal(advanceCamp(s,world,START+60_000).processed,batches*2);
 assert.equal(materialCount(s,'dust:0',world),batches*2);
 const revenue=sellProcessed(s,world);
 assert.equal(revenue.credit,batches*2*describeStock('dust:0',world).unitValue);
 assert.equal(s.depot[0],initial-batches*2);
 s.x=0;s.z=0;
 const gear=buyTool(s);
 assert(gear.ok);assert.equal(s.tool,1);assert.equal(s.unlocked,1);
});
test('plant produces powders, ingots, polished gems and two valid mixtures',()=>{
 const s=fresh();s.cash=3000;s.unlocked=1;s.depot[0]=24;s.depot[1]=24;
 const c=s.camp.machines[0],f=build(s,'furnace'),p=build(s,'polisher'),m=build(s,'mixer');
 assert.deepEqual(CAMP_MACHINES.mixer.recipes,['blend','alloy']);
 let now=START;
 function finish(id,r,o,n,b=null){
   assert(queueRecipe(s,world,id,r,o,n,b,now).ok);
   now+=65_000;advanceCamp(s,world,now);
 }
 assert.equal(queueRecipe(s,world,p.id,'crush',0).reason,'recipe');
 finish(c.id,'crush',0,5);finish(c.id,'crush',1,5);
 finish(f.id,'smelt',0,2);finish(f.id,'smelt',1,1);
 finish(m.id,'blend',1,1,0);finish(m.id,'alloy',0,1,1);finish(p.id,'polish',0,1);
 assert.equal(recipeInfo('alloy',0,0,world),null);
 assert.equal(s.camp.stock['blend:0:1'],1);
 assert.equal(s.camp.stock['alloy:0:1'],1);
 assert.equal(s.camp.stock['gem:0'],1);
 assert.equal(s.camp.stock['ingot:0'],undefined);
 assert.ok(recipeInfo('blend',1,0,world).output.name.includes('Cobre'));
 s.x=50;s.z=50;assert.equal(sellProcessed(s,world).reason,'not-at-hq');
 s.x=CAMP_MARKET.x;s.z=CAMP_MARKET.z;
 const sum=processedValue(s,world);
 assert.equal(sellProcessed(s,world).credit,sum);
 assert.equal(processedValue(s,world),0);
});
test('placement, tier capacity, cancel/refund and movement perks',()=>{
 const s=fresh();s.cash=1800;s.bag[0]=16;
 const c=s.camp.machines[0];
 assert.equal(buildMachine(s,world,'furnace',0,0).reason,'hq-clearance');
 assert.equal(buildMachine(s,world,'extractor',4,7).reason,'vein-only');
 assert.equal(buildMachine(s,world,'furnace',-8,-4).reason,'blocked');
 const site=CAMP_PLOTS.find(p=>validPlacement(s,world,'crusher',p.x,p.z,c.id).ok&&p.id!==0);
 assert(moveMachine(s,world,c.id,site.x,site.z).ok);
 assert.equal(machinePrice(s,'furnace'),135);
 const cost=machineUpgradePrice(c);
 assert.equal(upgradeMachine(s,c.id).cost,cost);
 assert.equal(machineSlots(c),7);
 assert.equal(queueRecipe(s,world,c.id,'crush',0,8).reason,'slot-full');
 assert(queueRecipe(s,world,c.id,'crush',0,5).ok);
 assert.equal(s.bag[0],6);
 assert(cancelRecipe(s,world,c.id).ok);
 assert.equal(s.depot[0],10);
 for(const id of ['impact','walk','trade'])assert(buyPerk(s,id).ok);
 assert.deepEqual(campStats(s),{walkMultiplier:1.15,damageMultiplier:1.18,cooldownMultiplier:.91,saleMultiplier:1.1});
 const rock=world.rocks[0];s.x=rock.x;s.z=rock.z;
 assert(campMineRock(s,world,rock.id,START).damage>12);
});
test('extractor attacks actual unlocked rocks, leaves a manual supply and earns ore offline',()=>{
 const s=fresh();s.cash=1500;
 assert.equal(extractorSites(s,world,1).length,0);
 const site=extractorSites(s,world,0)[0];
 const rig=buildMachine(s,world,'extractor',site.x,site.z,START);
 assert(rig.ok);
 s.x=site.x;s.z=site.z;
 assert(upgradeMachine(s,rig.id).ok);
 s.x=0;s.z=-7;
 const step=advanceCamp(s,world,START+180_000);
 assert.ok(step.extracted>0);
 const rocks=world.rocks.filter(r=>r.zone===0);
 assert(rocks.some(r=>rockHealth(s,r,START+180_000)===0));
 const offline=advanceCamp(s,world,START+6*60*60*1000);
 assert.equal(offline.elapsed,MAX_OFFLINE_MS);
 assert(offline.extracted>0);assert.equal(s.depot[0],step.extracted+offline.extracted);
 assert.equal(s.clears[0],0);
 assert(rocks.filter(r=>rockHealth(s,r,s.camp.now)>0).length>=5);
});
test('active queue survives reload; corrupt keys and machines cannot spoil save',()=>{
 const s=fresh(),c=s.camp.machines[0];s.bag[0]=5;
 assert(queueRecipe(s,world,c.id,'crush',0,2).ok);
 const reloaded=fresh(JSON.parse(JSON.stringify(s)),START+2000);
 assert.equal(reloaded.bag[0],1);assert.equal(reloaded.camp.machines[0].queue[0].count,2);
 assert.equal(advanceCamp(reloaded,world,START+20000).processed,4);
 assert.equal(materialCount(reloaded,'dust:0',world),4);
 const weird=fresh({...s,camp:{...s.camp,machines:[{id:0,type:'constructor',x:0,z:0}],stock:{'dust:0':-1,'raw:0':999,'blend:1:0':666}}});
 assert.equal(weird.camp.machines[0].type,'crusher');
 assert.deepEqual(weird.camp.stock,{});
});
test('normal mining and only processed sales can complete all eight unlocks',()=>{
 const s=fresh(),c=s.camp.machines[0];
 let now=START;
 function refineAndSell(ore){
  s.x=0;s.z=0;
  let amount;
  while((amount=Math.min(Math.floor(materialCount(s,'raw:'+ore,world)/2),machineSlots(c)))){
    assert(queueRecipe(s,world,c.id,'crush',ore,amount,null,now).ok);
    now+=17_000;advanceCamp(s,world,now);
    assert(sellProcessed(s,world).ok);
  }
 }
 for(const tile of world.tiles){
  assert.equal(s.unlocked,tile.id);
  for(const rock of world.rocks.filter(r=>r.zone===tile.id)){
   s.x=rock.x;s.z=rock.z;
   let h=campMineRock(s,world,rock.id,now);
   while(h.ok&&!h.broken)h=campMineRock(s,world,rock.id,now);
   assert(h.broken);
   refineAndSell(tile.id);
   while(s.tool<tile.tool&&buyTool(s).ok){}
   if(tile.id===8?s.clears[8]>=tile.goal:s.unlocked>tile.id)break;
  }
 }
 assert.equal(s.unlocked,8);
 assert.equal(s.tool,4);
 assert(s.earned>7_000);
 assert.equal(recipeInfo('constructor',0,null,world),null);
});
