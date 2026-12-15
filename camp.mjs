/** Campo de procesamiento y fabricación de Veta Profunda, independiente de la vista. */
import {TOOLS, HQ, MAX_OFFLINE_MS, isAtHQ, isWalkable, zoneAt, rockHealth, mineRock} from './world.mjs';
export const CAMP_VERSION=1;
export const CAMP_MACHINES=Object.freeze({
 crusher:{id:'crusher',name:'Trituradora',price:68,slots:5,maxTier:4,radius:1.55,recipes:['crush'],color:'#f7b347',desc:'Hace polvo de las vetas en bruto.'},
 furnace:{id:'furnace',name:'Horno',price:135,slots:4,maxTier:4,radius:1.55,recipes:['smelt'],color:'#e97855',desc:'Funde el polvo en lingotes.'},
 polisher:{id:'polisher',name:'Pulidora',price:315,slots:4,maxTier:4,radius:1.5,recipes:['polish'],color:'#80d2b7',desc:'Saca el máximo valor a un lingote.'},
 mixer:{id:'mixer',name:'Mezcladora',price:425,slots:4,maxTier:4,radius:1.6,recipes:['blend','alloy'],color:'#ad8ed6',desc:'Combina minerales y funde aleaciones.'},
 extractor:{id:'extractor',name:'Extractora',price:495,slots:0,maxTier:4,radius:1.76,recipes:[],color:'#649cdd',desc:'Extrae mineral real hasta cuando no juegas.'}
});
export const CAMP_RECIPES=Object.freeze({
 crush:{id:'crush',name:'Triturar mineral',machine:'crusher',duration:3400,mix:false},
 smelt:{id:'smelt',name:'Fundir lingotes',machine:'furnace',duration:6100,mix:false},
 polish:{id:'polish',name:'Pulir lingotes',machine:'polisher',duration:8400,mix:false},
 blend:{id:'blend',name:'Mezclar minerales',machine:'mixer',duration:7300,mix:true},
 alloy:{id:'alloy',name:'Fundir aleación',machine:'mixer',duration:11000,mix:true}
});
export const CAMP_PERKS=Object.freeze({
 walk:{id:'walk',name:'Botas ligeras',price:105,bonus:.15,maxTier:5,desc:'Muévete un 15 % más rápido por nivel.'},
 impact:{id:'impact',name:'Golpe reforzado',price:125,bonus:.18,maxTier:5,desc:'Haz un 18 % más de daño por nivel.'},
 trade:{id:'trade',name:'Buen trato',price:155,bonus:.10,maxTier:5,desc:'Cobra un 10 % más por producto por nivel.'}
});
const SLOT_LIMIT=20;
export const CAMP_PARCEL=Object.freeze({minX:-14,maxX:14,minZ:-13,maxZ:14});
export const CAMP_MARKET=Object.freeze({x:8.5,z:-6.9,radius:4});
export const CAMP_PLOTS=Object.freeze([
 [-8,-4],[-12,-4],[-8,-8],[-12,-8],[-8,2],[-12,2],[-8,7],[-12,7],[-8,12],[-12,12],
 [-3,8],[-3,12],[2,8],[2,12],[7,7],[7,12],[12,7],[12,12],[12,2],[-4,-10],[-.5,-11],[13,-11]
].map(([x,z],id)=>Object.freeze({id,x,z,name:'Parcela '+(id+1)})));
export const isInParcel=(x,z)=>x>=CAMP_PARCEL.minX&&x<=CAMP_PARCEL.maxX&&z>=CAMP_PARCEL.minZ&&z<=CAMP_PARCEL.maxZ;
export const isAtCampTrade=(x,z)=>isAtHQ(x,z)||Math.hypot(x-CAMP_MARKET.x,z-CAMP_MARKET.z)<=CAMP_MARKET.radius;
const SPEED=[1,1,.76,.56,.40];
const RESERVE=5;
const NUM=(n,f,min=0,max=1e12)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):f;
const INT=(n,f=0,min=0,max=1e12)=>Math.floor(NUM(n,f,min,max));
const distance=(x,z,a,b)=>Math.hypot(x-a,z-b);
const stock=(s,k)=>s.camp.stock[k]||0;
const mx=(s,id)=>s.camp.machines.find(m=>m.id===Number(id));
const machine=(id,type,x,z,zone,now)=>({id,type,x,z,zone,tier:1,queue:[],nextAt:now+15000});
const result=reason=>({ok:false,reason});
const validOre=(i,w)=>Number.isInteger(i)&&i>=0&&i<w.tiles.length;
const intId=(id)=>Number.isInteger(id)&&id>=0&&id<1e6;
const pair=(a,b)=>a<b?a+':'+b:b+':'+a;
const needed=(kind,ore,units)=>({key:kind+':'+ore,kind,ore,units,raw:kind==='raw'});
const interval=m=>Math.floor((15200+2000*m.zone)*SPEED[m.tier]);
const duration=(recipe,tier)=>Math.max(1,Math.floor(recipe.duration*SPEED[tier]));
export const machineSlots=m=>CAMP_MACHINES[m.type].slots+(m.type==='extractor'?0:2*(m.tier-1));
export const queuedBatches=m=>m.queue.reduce((sum,j)=>sum+j.count,0);
export const machinePrice=(s,type)=>Object.hasOwn(CAMP_MACHINES,type)?Math.round(CAMP_MACHINES[type].price*Math.pow(1.42,s.camp.machines.filter(m=>m.type===type).length)):Infinity;
export const machineUpgradePrice=m=>Math.round(CAMP_MACHINES[m.type].price*1.14*Math.pow(2.03,m.tier-1));
export const perkPrice=(s,id)=>Object.hasOwn(CAMP_PERKS,id)?Math.round(CAMP_PERKS[id].price*Math.pow(1.82,s.camp.perks[id])):Infinity;
export function campStats(s){
 const p=s.camp?.perks||{};
 return {walkMultiplier:1+CAMP_PERKS.walk.bonus*(p.walk||0),damageMultiplier:1+CAMP_PERKS.impact.bonus*(p.impact||0),cooldownMultiplier:1-.09*(p.impact||0),saleMultiplier:1+CAMP_PERKS.trade.bonus*(p.trade||0)};
}
export function recipeInfo(recipe,ore,other,world){
 const r=Object.hasOwn(CAMP_RECIPES,recipe)?CAMP_RECIPES[recipe]:null;
 if(!r||!validOre(ore,world)||(r.mix&&(!validOre(other,world)||other===ore)))return null;
 const inputs=[],key=r.mix?pair(ore,other):ore;
 let output;
 if(recipe==='crush'){inputs.push(needed('raw',ore,2));output={key:'dust:'+key,units:2};}
 if(recipe==='smelt'){inputs.push(needed('dust',ore,3));output={key:'ingot:'+key,units:2};}
 if(recipe==='polish'){inputs.push(needed('ingot',ore,2));output={key:'gem:'+key,units:1};}
 if(recipe==='blend'){inputs.push(needed('dust',ore,2),needed('dust',other,2));output={key:'blend:'+key,units:1};}
 if(recipe==='alloy'){inputs.push(needed('ingot',ore,2),needed('ingot',other,2));output={key:'alloy:'+key,units:1};}
 return {...r,inputs:inputs.map(i=>({...describeStock(i.key,world),...i})),output:{...describeStock(output.key,world),...output},seconds:r.duration/1000};
}
export function describeStock(key,world){
 if(typeof key!=='string')return null;
 const parts=key.split(':'),[kind,a,b]=parts;
 const ore=Number(a),other=Number(b),mixed=kind==='blend'||kind==='alloy';
 if(!validOre(ore,world)||String(ore)!==a||parts.length!==(mixed?3:2)||
    (mixed&&(!validOre(other,world)||String(other)!==b||ore>=other)))return null;
 const primary=world.tiles[ore],secondary=mixed?world.tiles[other]:null;
 const mineral=primary.ore??primary.name,ore2=secondary?.ore??secondary?.name;
 const products={
   raw:['Mineral de '+mineral,primary.value],
   dust:['Polvo de '+mineral,Math.ceil(primary.value*1.35)],
   ingot:['Lingote de '+mineral,Math.ceil(primary.value*2.35)],
   gem:['Pieza pulida de '+mineral,Math.ceil(primary.value*5.3)],
   blend:['Mezcla de '+mineral+' y '+ore2,Math.ceil((primary.value+(secondary?.value||0))*3.1)],
   alloy:['Aleación de '+mineral+' y '+ore2,Math.ceil((primary.value+(secondary?.value||0))*5.45)]
 };
 const row=Object.hasOwn(products,kind)?products[kind]:null;
 return row?{key,kind,name:row[0],unitValue:row[1],ore,other:mixed?other:null,raw:kind==='raw'}:null;
}
export function materialCount(s,key,world){
 const d=describeStock(key,world);
 if(!d)return 0;
 return d.raw?s.bag[d.ore]+s.depot[d.ore]:stock(s,key);
}
export function validPlacement(s,world,type,x,z,ignoreId=null){
 const spec=Object.hasOwn(CAMP_MACHINES,type)?CAMP_MACHINES[type]:null;
 if(!spec||!isWalkable(x,z))return result('outside');
 const tile=zoneAt(world,x,z);
 if(tile.id>s.unlocked)return result('locked');
 if(type!=='extractor'&&(tile.id!==0||!isInParcel(x,z)))return result('camp-only');
 if(type==='extractor'&&(isInParcel(x,z)||Math.abs(x-tile.x)<2.8||Math.abs(z-tile.z)<2.8))return result('vein-only');
 if((Math.abs(x-HQ.x)<4+spec.radius&&Math.abs(z-HQ.z)<3.25+spec.radius)||
    (Math.abs(x-CAMP_MARKET.x)<2.65+spec.radius&&Math.abs(z-CAMP_MARKET.z)<2.45+spec.radius))return result('hq-clearance');
 if(s.camp.machines.some(m=>m.id!==ignoreId&&distance(x,z,m.x,m.z)<spec.radius+CAMP_MACHINES[m.type].radius+.38))return result('blocked');
 if(world.rocks.some(r=>r.zone===tile.id&&distance(x,z,r.x,r.z)<spec.radius+r.size*.55+.45))return result('rock-clearance');
 if(type==='extractor'&&!world.rocks.some(r=>r.zone===tile.id&&distance(x,z,r.x,r.z)<=14))return result('vein-only');
 return {ok:true,zone:tile.id};
}
export function campPlots(s,world,type,ignoreId=null){
 return CAMP_PLOTS.map(p=>{const place=validPlacement(s,world,type,p.x,p.z,ignoreId);return {...p,free:place.ok,reason:place.reason};});
}
export function extractorSites(s,world,zoneId,ignoreId=null){
 if(!validOre(zoneId,world)||zoneId>s.unlocked)return [];
 const tile=world.tiles[zoneId],sites=[];
 for(let ring=0;ring<2&&sites.length<5;ring++){
  for(let i=0;i<8&&sites.length<5;i++){
   const angle=(i+.5)*Math.PI/4,radius=ring===0?19:15.5;
   const x=Number((tile.x+Math.cos(angle)*radius).toFixed(2)),z=Number((tile.z+Math.sin(angle)*radius).toFixed(2));
   if(zoneAt(world,x,z).id!==zoneId||sites.some(p=>distance(x,z,p.x,p.z)<4)||!validPlacement(s,world,'extractor',x,z,ignoreId).ok)continue;
   sites.push({id:'dig-'+zoneId+'-'+ring+'-'+i,x,z,zone:zoneId,name:'Punto '+(sites.length+1),free:true});
  }
 }
 return sites;
}
export function depositCargo(s){
 if(!isInParcel(s.x,s.z))return result('not-at-hq');
 const units=s.bag.reduce((sum,n,index)=>{s.depot[index]+=n;return sum+n;},0);
 if(!units)return result('empty');
 s.bag.fill(0);return {ok:true,units};
}
export function loadCamp(s,raw,world,now=Date.now()){
 const fresh={version:CAMP_VERSION,now,nextId:1,machines:[machine(0,'crusher',CAMP_PLOTS[0].x,CAMP_PLOTS[0].z,0,now)],stock:{},perks:{walk:0,impact:0,trade:0},sold:0,earned:0};
 s.camp=fresh;
 if(!raw||typeof raw!=='object')return fresh;
 fresh.now=NUM(raw.now,now,0,now);
 fresh.sold=INT(raw.sold);fresh.earned=INT(raw.earned);
 for(const id of Object.keys(fresh.perks))fresh.perks[id]=INT(raw.perks?.[id],0,0,CAMP_PERKS[id].maxTier);
 if(raw.stock&&typeof raw.stock==='object'){
  for(const [key,n] of Object.entries(raw.stock))if(describeStock(key,world)&&!key.startsWith('raw:')&&INT(n)>0)fresh.stock[key]=INT(n,0,0,1e6);
 }
 if(Array.isArray(raw.machines)){
  fresh.machines=[];
  for(const m of raw.machines.slice(0,SLOT_LIMIT)){
   if(!m||typeof m!=='object'||!intId(m.id)||!Object.hasOwn(CAMP_MACHINES,m.type)||fresh.machines.some(k=>k.id===m.id))continue;
   const place=validPlacement(s,world,m.type,m.x,m.z);
   if(!place.ok)continue;
   const k=machine(m.id,m.type,m.x,m.z,place.zone,fresh.now);
   k.tier=INT(m.tier,1,1,CAMP_MACHINES[m.type].maxTier);
   k.nextAt=NUM(m.nextAt,k.nextAt,0,now+interval(k));
   if(Array.isArray(m.queue)&&m.type!=='extractor'){
    let free=machineSlots(k);
    for(const job of m.queue.slice(0,machineSlots(k)))if(job&&typeof job==='object'){
     const r=recipeInfo(job.recipe,job.ore,job.other,world);
     const count=INT(job.count,0,0,free);
     if(!count||r?.machine!==m.type||job.ore>s.unlocked||(r.mix&&job.other>s.unlocked))continue;
     k.queue.push({recipe:r.id,ore:job.ore,other:r.mix?job.other:null,count,readyAt:NUM(job.readyAt,0,0,now+r.duration)});
     free-=count;
    }
   }
   fresh.machines.push(k);
  }
  if(!fresh.machines.some(m=>m.type==='crusher')){
   for(const {x,z} of CAMP_PLOTS){
    if(validPlacement(s,world,'crusher',x,z).ok){
     let id=0;while(fresh.machines.some(m=>m.id===id))id++;
     fresh.machines.push(machine(id,'crusher',x,z,0,now));break;
    }
   }
  }
 }
 fresh.nextId=Math.max(INT(raw.nextId,1,1,1e6),1,...fresh.machines.map(m=>m.id+1));
 return fresh;
}
export function buildMachine(s,world,type,x,z,now=s.camp.now){
 if(!Object.hasOwn(CAMP_MACHINES,type))return result('unknown');
 if(s.camp.machines.length>=SLOT_LIMIT)return result('camp-full');
 const place=validPlacement(s,world,type,x,z);
 if(!place.ok)return place;
 const cost=machinePrice(s,type);
 if(s.cash<cost)return {ok:false,reason:'credits',cost};
 const built=machine(s.camp.nextId++,type,x,z,place.zone,now);
 s.cash-=cost;s.camp.machines.push(built);
 return {ok:true,machine:built,id:built.id,cost};
}
export function moveMachine(s,world,id,x,z){
 const m=mx(s,id);
 if(!m)return result('unknown');
 const place=validPlacement(s,world,m.type,x,z,m.id);
 if(!place.ok)return place;
 m.x=x;m.z=z;m.zone=place.zone;
 return {ok:true,machine:m,id:m.id};
}
export function upgradeMachine(s,id){
 const m=mx(s,id);
 if(!m)return result('unknown');
 if(m.tier>=CAMP_MACHINES[m.type].maxTier)return result('max-tier');
 if(!isAtCampTrade(s.x,s.z)&&distance(s.x,s.z,m.x,m.z)>4)return result('not-at-hq');
 const cost=machineUpgradePrice(m);
 if(s.cash<cost)return {ok:false,reason:'credits',cost};
 s.cash-=cost;m.tier++;
 return {ok:true,machine:m,tier:m.tier,cost};
}
export function buyPerk(s,id){
 if(!Object.hasOwn(CAMP_PERKS,id))return result('unknown');
 if(s.camp.perks[id]>=CAMP_PERKS[id].maxTier)return result('max-tier');
 if(!isAtCampTrade(s.x,s.z))return result('not-at-hq');
 const cost=perkPrice(s,id);
 if(s.cash<cost)return {ok:false,reason:'credits',cost};
 s.cash-=cost;s.camp.perks[id]++;
 return {ok:true,id,tier:s.camp.perks[id],cost};
}
function take(s,input,units){
 if(input.raw){
  const n=Math.min(units,s.bag[input.ore]);
  s.bag[input.ore]-=n;
  s.depot[input.ore]-=units-n;
 }else{
  s.camp.stock[input.key]-=units;
  if(!s.camp.stock[input.key])delete s.camp.stock[input.key];
 }
}
function add(s,key,units){
 s.camp.stock[key]=(s.camp.stock[key]||0)+units;
}
export function queueRecipe(s,world,id,recipe,ore,count=1,other=null,now=s.camp.now){
 const m=mx(s,id),r=recipeInfo(recipe,ore,other,world);
 if(!m||r?.machine!==m.type||!Number.isInteger(count)||count<=0)return result('recipe');
 if(ore>s.unlocked||(r.mix&&other>s.unlocked))return result('locked');
 if(count>machineSlots(m)-queuedBatches(m))return result('slot-full');
 for(const input of r.inputs)if(materialCount(s,input.key,world)<input.units*count)return {ok:false,reason:'materials',key:input.key,required:input.units*count};
 for(const input of r.inputs)take(s,input,input.units*count);
 const job={recipe,ore,other:r.mix?other:null,count,readyAt:m.queue.length?0:now+duration(r,m.tier)};
 m.queue.push(job);
 return {ok:true,job,machine:m,id:m.id};
}
export function cancelRecipe(s,world,id,index=0,now=s.camp.now){
 const m=mx(s,id),job=m?.queue[index];
 if(!job)return result('unknown');
 const r=recipeInfo(job.recipe,job.ore,job.other,world);
 for(const input of r.inputs){
  if(input.raw)s.depot[input.ore]+=input.units*job.count;
  else add(s,input.key,input.units*job.count);
 }
 m.queue.splice(index,1);
 if(index===0&&m.queue[0])m.queue[0].readyAt=now+duration(CAMP_RECIPES[m.queue[0].recipe],m.tier);
 return {ok:true,machine:m};
}
function extract(s,world,m,start,now){
 let extracted=0;
 const tile=world.tiles[m.zone];
 m.nextAt=Math.max(m.nextAt,start);
 while(m.nextAt<=now){
  const stamp=m.nextAt;
  m.nextAt+=interval(m);
  let live=0,candidate=null,best=Infinity;
  for(let i=tile.firstRock;i<tile.firstRock+tile.rockCount;i++){
   const r=world.rocks[i],hp=rockHealth(s,r,stamp);
   if(hp<=0)continue;
   live++;
   const d=distance(m.x,m.z,r.x,r.z);
   if(d>15||hp<r.hp||distance(s.x,s.z,r.x,r.z)<7)continue;
   if(d<best){candidate=r;best=d;}
  }
  if(live<=RESERVE||!candidate)continue;
  const amount=m.tier>=3?2:1;
  s.rocks[candidate.id]={hp:0,renewAt:stamp+74000+3500*tile.id,cleared:s.rocks[candidate.id]?.cleared===true};
  s.depot[tile.id]+=amount;extracted+=amount;
 }
 return extracted;
}
export function advanceCamp(s,world,now=Date.now()){
 if(!s.camp||!Number.isFinite(now)||now<s.camp.now)return {processed:0,extracted:0,elapsed:0};
 const start=Math.max(s.camp.now,now-MAX_OFFLINE_MS),elapsed=now-start;
 let processed=0,extracted=0;
 for(const m of s.camp.machines){
  if(m.type==='extractor'){extracted+=extract(s,world,m,start,now);continue;}
  let cursor=start;
  while(m.queue.length){
   const job=m.queue[0],r=recipeInfo(job.recipe,job.ore,job.other,world);
   if(!job.readyAt)job.readyAt=cursor+duration(r,m.tier);
   job.readyAt=Math.max(job.readyAt,start);
   if(job.readyAt>now)break;
   add(s,r.output.key,r.output.units);processed+=r.output.units;
   cursor=job.readyAt;
   job.count--;
   if(job.count<=0)m.queue.shift();
   else job.readyAt=cursor+duration(r,m.tier);
  }
 }
 s.camp.now=now;
 return {processed,extracted,elapsed};
}
export function processedValue(s,world){
 let total=0;
 for(const [key,n] of Object.entries(s.camp.stock)){
  const d=describeStock(key,world);
  if(d&&!d.raw)total+=d.unitValue*n;
 }
 return Math.floor(total*campStats(s).saleMultiplier+1e-8);
}
export function sellProcessed(s,world){
 if(!isAtCampTrade(s.x,s.z))return result('not-at-hq');
 const credit=processedValue(s,world);
 if(credit<=0)return result('empty');
 const units=Object.values(s.camp.stock).reduce((n,k)=>n+k,0);
 s.cash+=credit;s.earned+=credit;s.sold+=units;
 s.camp.earned+=credit;s.camp.sold+=units;s.camp.stock={};
 return {ok:true,credit,cash:credit,units};
}
export function campMineRock(s,world,id,now=Date.now()){
 const r=world.rocks[id],tool=TOOLS[s.tool];
 const dmg=Math.floor(tool.damage*campStats(s).damageMultiplier);
 if(!r||dmg<=tool.damage||r.zone>s.unlocked||distance(s.x,s.z,r.x,r.z)>tool.reach)return mineRock(s,world,id,now);
 const hp=rockHealth(s,r,now);
 if(hp<=tool.damage)return mineRock(s,world,id,now);
 // Apply extra impact to the current node, then use the canonical mining rules
 // for the actual strike, bag capacity, clearing milestones and unlocks.
 const prev=s.rocks[id];
 const extra=Math.min(hp-tool.damage,dmg-tool.damage);
 s.rocks[id]={hp:hp-extra,renewAt:0,cleared:prev?.cleared===true};
 const hit=mineRock(s,world,id,now);
 if(!hit.ok){if(prev)s.rocks[id]=prev;else delete s.rocks[id];}
 else hit.damage+=extra;
 return hit;
}
