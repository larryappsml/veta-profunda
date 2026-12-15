import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOUNDS,HQ,TOOLS,MAX_OFFLINE_MS,makeWorld,newGame,loadGame,terrainHeight,
  zoneAt,isWalkable,rockHealth,mineRock,mineCluster,inventoryValue,sell,buyTool,
  assignRobot,advance,nextGoal,bagCount,robotPrice
} from '../world.mjs';

const world=makeWorld();
const begin=1_000_000;
const nodes=id=>world.rocks.filter(r=>r.zone===id);
const at=(s,x,z)=>{s.x=x;s.z=z;};
const home=s=>at(s,HQ.x,HQ.z);
function clear(s,r,now=begin){
 at(s,r.x,r.z);let result;
 for(let attempt=0;attempt<80;attempt++){
   result=mineRock(s,world,r.id,now);
   if(!result.ok||result.broken)return result;
 }
 return result;
}
test('world seed, paths and safe starting position',()=>{
  assert.deepEqual(makeWorld(),world);
  assert.notDeepEqual(makeWorld(777).rocks,world.rocks);
  assert.equal(world.tiles.length,9);
  assert.equal(terrainHeight(0,0),0);
  assert.equal(isWalkable(0,BOUNDS),false);
  assert.equal(isWalkable(-20,17),true);
  assert.equal(world.rocks.every(r=>zoneAt(world,r.x,r.z).id===r.zone),true);
  assert.equal(world.rocks.length>=130,true);
  const s=newGame(begin);
  assert.equal(s.z,-7);
  assert.equal(mineRock(s,world,0,begin).ok,true);
  assert.equal(mineRock(s,world,1,begin).ok,true);
  assert.equal(mineRock(s,world,nodes(1)[0].id,begin).reason,'locked');
});
test('all regions and tool levels can be reached with ordinary mining and selling',()=>{
  const s=newGame(begin);
  for(const tile of world.tiles){
    assert.equal(s.unlocked,tile.id);
    for(const rock of nodes(tile.id)){
      assert.equal(clear(s,rock).broken,true);
      assert.equal(rockHealth(s,rock,begin),0);
      assert(s.bag[tile.id]>0);
      if(Math.hypot(s.x,s.z)>HQ.radius)assert.equal(sell(s,world).reason,'not-at-hq');
      home(s);
      const credit=inventoryValue(s,world);
      assert.equal(sell(s,world).credit,credit);
      while(TOOLS[s.tool+1]&&s.tool<tile.tool&&s.cash>=TOOLS[s.tool+1].cost)assert.equal(buyTool(s).ok,true);
      if(tile.id<8?s.unlocked>tile.id:s.clears[tile.id]>=tile.goal)break;
    }
  }
  assert.equal(s.tool,4);
  assert.equal(s.unlocked,8);
  assert.equal(nextGoal(s,world).kind,'complete');
});
test('distinct goal counts do not award the same rock twice after it regenerates',()=>{
  const s=newGame(begin),r=nodes(0)[0];
  assert(clear(s,r).broken);
  assert.equal(s.clears[0],1);
  assert.equal(mineRock(s,world,r.id,begin+1000).reason,'depleted');
  assert.equal(rockHealth(s,r,begin+200_000),r.hp);
  assert(clear(s,r,begin+200_000).broken);
  assert.equal(s.clears[0],1);
});
test('robot mines real visible rocks, leaves a manual supply and obeys the offline cap',()=>{
  const s=newGame(begin),r=nodes(0)[0];
  assert.equal(assignRobot(s,world,0).reason,'credits');
  s.cash=robotPrice(0)*2;
  assert.equal(assignRobot(s,world,0).ok,true);
  assert.equal(assignRobot(s,world,0).reason,'robot-assigned');
  assert.equal(assignRobot(s,world,1).reason,'locked');
  at(s,r.x,r.z);
  const partial=mineRock(s,world,r.id,begin);
  home(s);
  // First reach several robot cycles, then jump far forward for offline accrual.
  assert(advance(s,world,begin+80_000).units>0);
  assert.equal(rockHealth(s,r,begin+80_000),partial.hp);
  assert.equal(nodes(0).some(k=>rockHealth(s,k,begin+80_000)===0),true);
  const res=advance(s,world,begin+8*60*60*1000);
  assert.equal(res.elapsed,MAX_OFFLINE_MS);
  assert(res.units>0);
  assert.equal(s.clears[0],0);
  assert(nodes(0).filter(k=>rockHealth(s,k,s.now)>0).length>=4);
  assert.equal(sell(s,world).ok,true);
});
test('serialization preserves progressed state and sanitizes bad saves',()=>{
  const s=newGame(begin),r=nodes(0)[0];
  clear(s,r);home(s);sell(s,world);
  assert.deepEqual(loadGame(JSON.parse(JSON.stringify(s)),world,begin),s);
  const bad={...s,cash:-12,tool:5,unlocked:-1,x:1e9,bag:Array(9).fill(1e9),now:begin*2,robots:[{zone:-3},{zone:0},{zone:0}],rocks:{'__proto__':{hp:-4},'1':{hp:-100,renewAt:begin*400,cleared:true}}};
  const fixed=loadGame(bad,world,begin);
  assert.equal(fixed.cash,0);
  assert.equal(fixed.tool,4);
  assert.equal(fixed.now,begin);
  assert.equal(fixed.robots.length,1);
  assert.equal(bagCount(fixed),TOOLS[4].capacity);
  assert(isWalkable(fixed.x,fixed.z));
  assert.equal(rockHealth(fixed,world.rocks[1],begin),0);
});

test('heavy tools can break nearby veins without skipping reach or progression checks',()=>{
 const s=newGame(begin);s.tool=4;
 const hit=mineCluster(s,world,0,begin);
 assert.equal(hit.broken,true);
 assert.ok(hit.nearby.length>0&&hit.nearby.length<=TOOLS[4].secondary);
 assert.ok(hit.nearby.every(h=>h.rock.zone===0&&Math.hypot(s.x-h.rock.x,s.z-h.rock.z)<=TOOLS[4].reach));
 assert.equal(s.clears[0],1+hit.nearby.filter(h=>h.broken).length);
});
