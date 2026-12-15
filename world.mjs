/**
 * Deterministic outdoor world, economy and persistence for Veta Profunda.
 * Distances are world metres and times are Unix milliseconds. The renderer is
 * intentionally separate: there is no DOM, WebGL or storage dependency here.
 */
export const TILE=44;
export const BOUNDS=66;
export const HQ=Object.freeze({x:0,z:0,radius:8});
export const DEFAULT_SEED=38127;
export const MAX_OFFLINE_MS=4*60*60*1e3;
export const TOOLS=Object.freeze([
  {id:'hammer',name:'Martillo',damage:12,cost:0,reach:4.15,capacity:24},
  {id:'pickaxe',name:'Pico',damage:24,cost:96,reach:4.65,capacity:38},
  {id:'drill',name:'Taladro',damage:51,cost:390,reach:5.25,capacity:65},
  {id:'excavator',name:'Excavadora',damage:103,cost:1490,reach:6.35,capacity:105,area:4.7,secondary:2},
  {id:'laser',name:'Láser',damage:220,cost:5650,reach:8.25,capacity:180,area:6.4,secondary:3}
]);
const ZONES=[
  // name, mineral, grid X/Z, grassy ground, sky, ore, hardness, credit/unit,
  // unique rocks to clear, tool level to open the following zone
  ['Pradera del Cobre','Cobre',0,0,'#86bb59','#c9edff','#e79658',29,8,4,1],
  ['Loma Dorada','Pirita',1,0,'#a9c568','#c6edff','#f4be44',48,14,5,1],
  ['Bosque de Jade','Jade',1,-1,'#70b477','#c2eeff','#34b984',75,23,5,2],
  ['Lago de Plata','Plata',0,-1,'#6fb3a7','#c7efff','#c3d7e8',104,38,5,2],
  ['Cañón de Ámbar','Ámbar',-1,-1,'#d9aa6a','#d2efff','#ff983b',147,60,6,3],
  ['Colinas de Coral','Coral',-1,0,'#c7a67d','#cceeff','#ee7b72',198,96,6,3],
  ['Valle Amatista','Amatista',-1,1,'#9b93bf','#d3eaff','#b477e8',252,151,6,4],
  ['Glaciar de Cristal','Cristal',0,1,'#98c6d6','#ccf0ff','#8ce9f3',332,239,7,4],
  ['Cumbre Arcoíris','Ópalo',1,1,'#a6bd92','#d1edff','#ff9ed6',428,385,8,4]
];
export const ZONE_COUNT=ZONES.length;
const square=n=>n*n;
const cap=(n,min,max)=>Math.max(min,Math.min(max,n));
const finite=(v,f=0,min=0,max=1e12)=>Number.isFinite(v)?cap(v,min,max):f;
const whole=(v,f=0,min=0,max=1e12)=>Math.floor(finite(v,f,min,max));
const distance2=(x,z,a,b)=>square(x-a)+square(z-b);
const slots=()=>Array(ZONE_COUNT).fill(0);
const sdf=(x,z)=>Math.max(Math.abs(x),Math.abs(z));
export const bagCapacity=s=>TOOLS[s.tool].capacity;
export const bagCount=s=>s.bag.reduce((n,k)=>n+k,0);
export const depotCount=s=>s.depot.reduce((n,k)=>n+k,0);
export const isAtHQ=(x,z)=>distance2(x,z,HQ.x,HQ.z)<=square(HQ.radius);
export function terrainHeight(x,z,seed=DEFAULT_SEED){
  const phase=(seed%997)*.011;
  const h=.71*Math.sin(x*.087+phase)*Math.cos(z*.092+.5)+.46*Math.sin(z*.123+x*.075+phase*.6)
    +.31*Math.sin(x*.21-z*.19+2)+.32*Math.cos(z*.064+phase);
  const d=Math.hypot(x,z);
  const t=cap((d-7)/9,0,1);
  // Blend the entrance pad smoothly to the hills. Low gradients stay walkable.
  return h*t*t*(3-2*t);
}
export const isWalkable=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&sdf(x,z)<BOUNDS-.75;
function random(seed){
 let x=seed>>>0;
 return ()=>{x=(x+0x6d2b79f5)|0;let t=Math.imul(x^x>>>15,1|x);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};
}
export function makeWorld(seed=DEFAULT_SEED){
 seed=whole(seed,DEFAULT_SEED,0,0xffffffff);
 const rnd=random(seed),rocks=[],scenery=[];
 const tiles=ZONES.map(([name,ore,gx,gz,color,sky,oreColor,hp,value,goal,tool],index)=>({
   id:index,index,name,ore,gx,gz,x:gx*TILE,z:gz*TILE,radius:TILE/2,
   color,sky,oreColor,hp,value,goal,tool,firstRock:0,rockCount:0,
   labelX:gx*TILE+(index===0?-8:0),labelZ:gz*TILE+(index===0?-8:0)
 }));
 const types=[['tree','grass','flowers','tree'],['tree','grass','flowers'],['tree','tree','flowers'],['tree','flowers','grass'],['cactus','grass','flowers'],['tree','flowers','flowers'],['tree','flowers','flowers'],['pine','pine','grass'],['tree','flowers','pine']];
 for(const tile of tiles){
  tile.firstRock=rocks.length;
  const active=[];
  function append(x,z){
   const id=rocks.length,m=rnd(),size=.76+rnd()*.57+tile.id*.054;
   const node={id,zone:tile.id,x,y:terrainHeight(x,z,seed),z,size,
     hp:Math.round(tile.hp*(.8+.43*m)),value:tile.value,
     yield:2+Math.floor(rnd()*2)+Math.floor(tile.id/3),spin:rnd()*Math.PI*2,
     variant:Math.floor(rnd()*3),color:tile.oreColor};
   active.push(node);rocks.push(node);
  }
  if(tile.id===0){append(-.8,-10.4);append(1.55,-9.9);append(-2.8,-11.8);append(8.7,2.4);append(-9.8,2.7);append(2.7,11.3);}
  const target=15+Math.floor(tile.id*.6);
  for(let n=0;active.length<target&&n<target*60;n++){
   const x=tile.x+(rnd()-.5)*(TILE-7),z=tile.z+(rnd()-.5)*(TILE-7);
   // Leave the central cross as a visible walking route and preserve the HQ apron.
   if((Math.abs(x-tile.x)<2.6||Math.abs(z-tile.z)<2.6)|| (tile.id===0&&distance2(x,z,0,0)<100))continue;
   if(active.some(r=>distance2(x,z,r.x,r.z)<16))continue;
   append(x,z);
  }
  tile.rockCount=rocks.length-tile.firstRock;
  const plants=types[tile.id],count=23+tile.id%3;
  for(let i=0,placed=0;i<count*20&&placed<count;i++){
   const x=tile.x+(rnd()-.5)*(TILE-3),z=tile.z+(rnd()-.5)*(TILE-3);
   if(Math.abs(x-tile.x)<3||Math.abs(z-tile.z)<3||(tile.id===0&&distance2(x,z,0,0)<115)||active.some(r=>distance2(x,z,r.x,r.z)<4.4))continue;
   scenery.push({zone:tile.id,kind:plants[(rnd()*plants.length)|0],x,y:terrainHeight(x,z,seed),z,scale:.75+rnd()*.72,spin:rnd()*Math.PI*2});
   placed++;
  }
 }
 return {seed,bounds:BOUNDS,tiles,rocks,scenery};
}
export function zoneAt(world,x,z){
 const gx=cap(Math.round(x/TILE),-1,1),gz=cap(Math.round(z/TILE),-1,1);
 return world.tiles.find(t=>t.gx===gx&&t.gz===gz)||world.tiles[0];
}
export function newGame(now=Date.now()){
 return {x:0,z:-7,yaw:-.17,pitch:-.30,cash:0,tool:0,bag:slots(),depot:slots(),unlocked:0,
   clears:slots(),robots:[],rocks:{},now,earned:0,hits:0,sold:0,sitesVisited:[0]};
}
const robotDelay=id=>16000+1900*id;
export function robotPrice(zoneId){return Math.round(215*Math.pow(1.43,zoneId));}
export function loadGame(raw,world,now=Date.now()){
 const s=newGame(now);
 if(!raw||typeof raw!=='object')return s;
 s.x=finite(raw.x,0,-BOUNDS+.8,BOUNDS-.8);s.z=finite(raw.z,-7,-BOUNDS+.8,BOUNDS-.8);
 s.yaw=finite(raw.yaw,-.17,-1e8,1e8);s.pitch=finite(raw.pitch,-.30,-1.45,1.45);
 s.cash=whole(raw.cash);s.tool=whole(raw.tool,0,0,TOOLS.length-1);
 s.unlocked=whole(raw.unlocked,0,0,ZONE_COUNT-1);s.now=finite(raw.now,now,0,now);
 for(const k of ['earned','hits','sold'])s[k]=whole(raw[k]);
 for(const k of ['bag','depot','clears'])if(Array.isArray(raw[k]))s[k]=s[k].map((_,id)=>id<=s.unlocked?whole(raw[k][id],0,0,k==='clears'?world.tiles[id].rockCount:1e6):0);
 let allowance=bagCapacity(s);
 s.bag=s.bag.map(n=>{const keep=Math.min(allowance,n);allowance-=keep;return keep;});
 if(Array.isArray(raw.robots))for(const r of raw.robots)if(Number.isInteger(r?.zone)&&r.zone>=0&&r.zone<=s.unlocked&&!s.robots.some(k=>k.zone===r.zone))s.robots.push({zone:r.zone,nextAt:finite(r.nextAt,s.now+robotDelay(r.zone),0,now+robotDelay(r.zone))});
 if(raw.rocks&&typeof raw.rocks==='object')for(const [id,r] of Object.entries(raw.rocks)){
   const node=world.rocks[Number(id)];
   if(node?.zone<=s.unlocked&&String(node.id)===id&&r&&typeof r==='object'){
    const hp=whole(r.hp,node.hp,0,node.hp);
    s.rocks[id]={hp,renewAt:hp>0?0:finite(r.renewAt,0,0,now+4*60*1000),cleared:r.cleared===true};
   }
 }
 if(Array.isArray(raw.sitesVisited))s.sitesVisited=[...new Set([0,...raw.sitesVisited.filter(i=>Number.isInteger(i)&&i>=0&&i<ZONE_COUNT)])];
 return s;
}
export function rockHealth(s,rock,now=s.now){
 const v=s.rocks[rock.id];
 return !v||(!v.hp&&v.renewAt<=now)?rock.hp:v.hp;
}
function gainUnlock(s){
 const old=s.unlocked;
 while(s.unlocked<ZONE_COUNT-1){
   const zone=ZONES[s.unlocked];
   if(s.clears[s.unlocked]<zone[9]||s.tool<zone[10])break;
   s.unlocked++;
 }
 return s.unlocked!==old?s.unlocked:undefined;
}
export function markVisit(s,zoneId){
 if(Number.isInteger(zoneId)&&zoneId>=0&&zoneId<ZONE_COUNT&&!s.sitesVisited.includes(zoneId)){s.sitesVisited.push(zoneId);return true;}
 return false;
}
export function mineRock(s,world,id,now=Date.now(),power=1){
 const r=world.rocks[id];
 if(!r)return {ok:false,reason:'unknown'};
 if(r.zone>s.unlocked)return {ok:false,reason:'locked'};
 const tool=TOOLS[s.tool];
 if(distance2(s.x,s.z,r.x,r.z)>square(tool.reach))return {ok:false,reason:'too-far'};
 const hp=rockHealth(s,r,now);
 if(hp<=0)return {ok:false,reason:'depleted'};
 const space=bagCapacity(s)-bagCount(s);
 const damage=Math.min(hp,Math.floor(tool.damage*cap(Number.isFinite(power)?power:1,1,3))),broken=hp===damage,units=broken?r.yield:0;
 if(space<=0||units>space)return {ok:false,reason:'bag-full'};
 const flagged=s.rocks[r.id]?.cleared===true;
 s.hits++;
 s.rocks[r.id]={hp:hp-damage,renewAt:broken?now+123000+3700*r.zone:0,cleared:flagged||broken};
 if(broken){s.bag[r.zone]+=units;if(!flagged)s.clears[r.zone]++;}
 const unlocked=broken?gainUnlock(s):undefined;
 return {ok:true,damage,broken,units,unlocked,hp:hp-damage,rock:r};
}
export function mineCluster(s,world,id,now=Date.now(),power=1){
 const tool=TOOLS[s.tool],r=mineRock(s,world,id,now,power);
 if(!r.ok||!tool.area)return r;
 r.nearby=[];
 const others=world.rocks.filter(n=>n.id!==id&&n.zone<=s.unlocked&&distance2(n.x,n.z,r.rock.x,r.rock.z)<=square(tool.area)
   &&distance2(n.x,n.z,s.x,s.z)<=square(tool.reach)&&rockHealth(s,n,now)>0);
 others.sort((a,b)=>distance2(a.x,a.z,r.rock.x,r.rock.z)-distance2(b.x,b.z,r.rock.x,r.rock.z));
 for(const node of others.slice(0,tool.secondary)){
   const hit=mineRock(s,world,node.id,now,power);
   if(hit.ok)r.nearby.push(hit);
 }
 return r;
}
export function inventoryValue(s,world){
 return world.tiles.reduce((n,t)=>n+(s.bag[t.id]+s.depot[t.id])*t.value,0);
}
export function sell(s,world){
 if(!isAtHQ(s.x,s.z))return {ok:false,reason:'not-at-hq'};
 const units=bagCount(s)+depotCount(s),credit=inventoryValue(s,world);
 if(!units)return {ok:false,reason:'empty'};
 s.cash+=credit;s.earned+=credit;s.sold+=units;s.bag.fill(0);s.depot.fill(0);
 return {ok:true,cash:credit,credit,units};
}
export function buyTool(s){
 if(!isAtHQ(s.x,s.z))return {ok:false,reason:'not-at-hq'};
 const tool=TOOLS[s.tool+1];
 if(!tool)return {ok:false,reason:'max-tool'};
 if(s.cash<tool.cost)return {ok:false,reason:'credits',cost:tool.cost};
 s.cash-=tool.cost;s.tool++;
 return {ok:true,tool:s.tool,unlocked:gainUnlock(s)};
}
export function assignRobot(s,world,zoneId,now=s.now){
 if(!isAtHQ(s.x,s.z))return {ok:false,reason:'not-at-hq'};
 if(!Number.isInteger(zoneId)||!world.tiles[zoneId])return {ok:false,reason:'unknown'};
 if(zoneId>s.unlocked)return {ok:false,reason:'locked'};
 if(s.robots.some(r=>r.zone===zoneId))return {ok:false,reason:'robot-assigned'};
 const cost=robotPrice(zoneId);
 if(s.cash<cost)return {ok:false,reason:'credits',cost};
 s.cash-=cost;s.robots.push({zone:zoneId,nextAt:now+robotDelay(zoneId)});
 return {ok:true,zone:zoneId,cost};
}
export function advance(s,world,now=Date.now()){
 if(!Number.isFinite(now)||now<=s.now)return {elapsed:0,units:0};
 const start=Math.max(s.now,now-MAX_OFFLINE_MS),elapsed=now-start;
 let units=0;
 for(const robot of s.robots){
   const tile=world.tiles[robot.zone],interval=robotDelay(tile.id);
   robot.nextAt=Math.max(robot.nextAt,start);
   while(robot.nextAt<=now){
    const stamp=robot.nextAt;
    robot.nextAt+=interval;
    let available=0,candidate=null,best=Infinity;
    for(let i=tile.firstRock;i<tile.firstRock+tile.rockCount;i++){
     const rock=world.rocks[i];
     const health=rockHealth(s,rock,stamp);
     if(health<=0)continue;
     available++;
     // Do not steal a seam the player has already started or a nearby target.
     if(health<rock.hp||distance2(s.x,s.z,rock.x,rock.z)<65)continue;
     const order=(((rock.id+1)*1439+Math.floor(stamp/interval)*1723)%7919);
     if(order<best){candidate=rock;best=order;}
    }
    if(available<=4||!candidate)continue;
    s.rocks[candidate.id]={hp:0,renewAt:stamp+88000+4200*tile.id,cleared:s.rocks[candidate.id]?.cleared===true};
    const amount=tile.id<4?1:2;
    s.depot[tile.id]+=amount;units+=amount;
   }
 }
 s.now=now;
 return {elapsed,units};
}
export function nextGoal(s,world){
 const tile=world.tiles[s.unlocked],left=Math.max(0,tile.goal-s.clears[tile.id]),tool=TOOLS[tile.tool];
 if(s.unlocked===ZONE_COUNT-1)return {kind:left?'clear':'complete',zone:tile.id,zoneName:tile.name,left,goal:tile.goal,
   text:left?'Completa la Cumbre Arcoíris: quedan '+left+' vetas distintas.':'Has explorado todas las zonas. ¡El valle es tuyo!'};
 if(s.tool<tile.tool&&left===0)return {kind:'tool',zone:tile.id,tool:tile.tool,cost:tool.cost,text:'Mejora a '+tool.name.toLowerCase()+' en el campamento.'};
 return {kind:'clear',zone:tile.id,zoneName:tile.name,left,goal:tile.goal,next:world.tiles[tile.id+1].name,
   text:'Rompe '+left+' '+(left===1?'veta distinta':'vetas distintas')+' en '+tile.name+'.'};
}
