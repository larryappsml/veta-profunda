import {makeWorld,TOOLS,HQ,newGame,loadGame,zoneAt,rockHealth,mineCluster,advance,buyTool,assignRobot,isAtHQ,isWalkable,markVisit,nextGoal,bagCount,bagCapacity,depotCount,robotPrice} from './world.mjs';
import {makeRenderer,basis,norm} from './valley-render.mjs';
import {terrain as terrainHeight,landscape,blocked,surface} from './landscape.mjs';
import {MARKET,BOARD,PLOTS,cabinInside,campCollision,stations,aimedStation,cameraLabels,campProps} from './campsite-view.mjs';
import {loadCamp,CAMP_MACHINES,CAMP_RECIPES,CAMP_PERKS,validPlacement,extractorSites,advanceCamp,sellProcessed,buyPerk,depositCargo,buildMachine,upgradeMachine,queueRecipe,campStats,processedValue,describeStock,recipeInfo,machinePrice,machineUpgradePrice,perkPrice,machineSlots,queuedBatches,materialCount} from './camp.mjs';
const world=makeWorld(),land=landscape(world), saveKey='veta-profunda-valle-1', soundKey='veta-profunda-sonido';
const $=id=>document.getElementById(id);
const ui=Object.fromEntries(['world','look','loading','load-text','load-progress','classic-load','zone-name','money','bag','goal','goal-type','goal-count','map-open','map-mini','reticle','focused','rock-name','rock-hp','toast','touch-tip','settings','hq-open','base-label','base-icon','stick','knob','held-label','hit','panel','panel-label','panel-title','panel-close','panel-body','world-labels'].map(id=>[id,$(id)]));
const nfmt=new Intl.NumberFormat('es-ES');
const num=n=>nfmt.format(n);
const css=(n,k,v)=>n.style.setProperty(k,v);
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const len=(a,b)=>Math.hypot(a,b);
const time=()=>Date.now();
const IS_TOUCH=matchMedia('(pointer:coarse)').matches;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const meshFor=['pebble','gold','crystal','silver','copper','copper','geode','crystal','geode'];
const mineralNames=['Canto de cobre','Veta de pirita','Jade','Veta de plata','Ámbar','Coral','Amatista','Cristal helado','Ópalo'];
const toolNames=['Martillito','Pico reforzado','Taladro','Excavadora','Láser'];
const keys=new Set();
let s,rawSave=null;
try{rawSave=JSON.parse(localStorage.getItem(saveKey));s=loadGame(rawSave,world,time())}catch{s=newGame(time())}
loadCamp(s,rawSave?.camp,world,time());
if(campCollision(s.x,s.z,s)||blocked(s.x,s.z,land)){
  const [ox,oz]=[s.x,s.z];
  let found=false;
  for(let dist=.5;dist<=3&&!found;dist+=.5)for(let k=0;k<12&&!found;k++){
    const a=k*Math.PI/6,x=ox+dist*Math.cos(a),z=oz+dist*Math.sin(a);
    if(isWalkable(x,z)&&!campCollision(x,z,s)&&!blocked(x,z,land)){s.x=x;s.z=z;found=true;}
  }
  if(!found){s.x=0;s.z=-7;}
}
function store(){try{localStorage.setItem(saveKey,JSON.stringify(s))}catch{}}
let soundEnabled=false;try{soundEnabled=localStorage.getItem(soundKey)==='1'}catch{}
let renderer, lastHit=-Infinity, lastToast=0, look=null, stick=null, stickX=0, stickY=0, mineHeld=false, holdAt=0, selected=null, waypoint=null, panelMode=null, lastMap=0, zone=zoneAt(world,s.x,s.z), lastAction=0, lastSaved=0, lastLogic=0;
let eye=terrainHeight(s.x,s.z,world.seed)+1.62, gait=0, step=0;
let audio,dust=[],targetRobot={},plan=null,panelTarget=null,station=null,digMarker=null,stationObjects=[],machineRefresh=null,lastCampRefresh=0,beam=null;
const stateKey=()=>[bagCount(s),depotCount(s),s.cash,s.tool,s.unlocked,s.robots.length,s.clears[s.unlocked],zone.id,processedValue(s,world),s.camp.sold,s.camp.machines.length,plan?.type].join('/');
let lastStateKey='';
function beep(pitch,kind='sine',volume=.07,len=.09){
 if(!soundEnabled)return;
 try{
  audio ||= new (window.AudioContext||window.webkitAudioContext)();
  if(audio.state==='suspended')audio.resume().catch(()=>{});
  const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();
  o.type=kind;o.frequency.setValueAtTime(pitch,t);o.frequency.exponentialRampToValueAtTime(pitch*.58,t+len);
  g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g);g.connect(audio.destination);o.start();o.stop(t+len);
 }catch{}
}
function notify(text,past=2250){ui.toast.textContent=text;ui.toast.hidden=false;lastToast=performance.now()+past;}
function unlock(id){
 if(id===undefined)return;const t=world.tiles[id];waypoint=t;notify('Nueva zona · '+t.name+' abierta',3500);beep(680,'sine',.065,.31);
}
function ground(x,z){return terrainHeight(x,z,world.seed)}
function classify(r){if(r.zone===0&&r.variant===2&&r.id>2)return 'copper';return meshFor[r.zone]}
function rockSize(r){return r.zone===0&&classify(r)==='copper'?.65*r.size:r.size}
function rockHeight(r){return classify(r)==='pebble'?.32*rockSize(r):rockSize(r)*.89}
function findTarget(yaw,pitch,maxRange,assist=1){
 const f=basis(yaw,pitch).f;let best=null,score=Infinity;
 for(const rock of world.rocks){
   const dx=rock.x-s.x,dz=rock.z-s.z;
   const d=len(dx,dz);if(d>maxRange||d<.08||rockHealth(s,rock)<=0)continue;
   const dy=ground(rock.x,rock.z)+rockHeight(rock)*.6-eye;
   const rayDist=dx*f[0]+dy*f[1]+dz*f[2];if(rayDist<=0)continue;
   const offset=Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz-rayDist*rayDist));
   const width=classify(rock)==='pebble'?.28:rockSize(rock)*.46;
   if(offset>width+(assist>=1?.59:.16)*assist+rayDist*.075*assist)continue;
   const rank=offset*.96+d*.14+(rock.zone>s.unlocked?.12:0);
   if(rank>=score)continue;
   let occluded=false;
   for(let j=.38;j<d-.10;j+=.55){
     const x=s.x+dx*j/d,z=s.z+dz*j/d;
     if(blocked(x,z,land,.03)||cabinInside(x,z)){occluded=true;break;}
   }
   if(!occluded){score=rank;best=rock}
 }
 return best;
}
const reason={'too-far':'Acércate un poco más.',locked:'Esta zona aún está cerrada.', 'bag-full':'Mochila llena. Lleva el mineral a la trituradora o al almacén.',empty:'Aún no tienes mineral para vender.',credits:'Te faltan monedas.', 'robot-assigned':'Ya hay un robot en esa zona.', 'not-at-hq':'Acércate al puesto.','rock-clearance':'Hay una veta demasiado cerca.','materials':'No tienes materiales suficientes.','slot-full':'La cola está llena.','camp-full':'No hay más espacio de construcción.','vein-only':'Busca un suelo de extracción junto a una veta.','blocked':'Ese espacio está ocupado.'};
function strike(aim=null){
 const now=performance.now();if(now-lastHit<strikeDelay()||ui.panel.open)return;
 const t=TOOLS[s.tool],r=aim||findTarget(s.yaw,s.pitch,t.reach+.01,s.hits<5?1.32:1);
 lastHit=now;
 if(!r){const distant=findTarget(s.yaw,s.pitch,11,1);if(now-lastAction>1400){notify(distant?'Acércate a la veta.':'Mira hacia una piedra y pulsa Picar.');lastAction=now;}return}
 const feedback=mineCluster(s,world,r.id,time(),campStats(s).damageMultiplier);
 if(!feedback.ok){if(now-lastAction>1300){notify(reason[feedback.reason]||'Busca otra veta.');lastAction=now;}return}
 const impact=[feedback,...(feedback.nearby||[])];
 const groups=impact.filter(f=>f.broken);
 for(const f of impact){
  const node=f.rock;
  for(let i=0;i<(f.broken?15:6);i++){
   const a=Math.random()*6.283,k=.32+Math.random()*1.85;
   dust.push({x:node.x+(s.x-node.x)*.11,z:node.z+(s.z-node.z)*.11,y:ground(node.x,node.z)+rockHeight(node)*.52,vx:Math.cos(a)*k,vz:Math.sin(a)*k,vy:.7+Math.random()*2,age:0,end:.36+Math.random()*.38,size:.033+Math.random()*.068});
  }
 }
 if(dust.length>80)dust=dust.slice(-80);
 rockPing=[r.id,now];
 if(s.tool===4)beam={x:r.x,y:ground(r.x,r.z)+rockHeight(r)*.62,z:r.z,until:now+163};
 beep(groups.length?360:177,groups.length?'sine':'triangle');
 if(groups.length){
   const units=groups.reduce((total,x)=>total+x.units,0);
   notify('+'+units+' · '+(groups.length>1?groups.length+' vetas':world.tiles[groups[0].rock.zone].ore),1250);
   if(s.hits<17)fadeTip();
 }
 for(const hit of impact)unlock(hit.unlocked);
 updateHUD();store();
}
function strikeDelay(){return (s.tool>=2?306:419)*campStats(s).cooldownMultiplier;}
function fadeTip(){ui['touch-tip'].classList.add('fade')}
function showTip(){ui['touch-tip'].classList.remove('fade')}
function aimTap(event){
 if(!renderer||ui.panel.open)return;
 const w=ui.world.clientWidth,h=ui.world.clientHeight,x=(event.clientX/w)*2-1,y=1-(event.clientY/h)*2,asp=w/h;
 const ly=asp<1?.85:.64,lx=ly*asp;
 const b=basis(s.yaw,s.pitch),ray=norm(b.f.map((a,i)=>a+x*lx*b.r[i]+y*ly*b.u[i]));
 const yaw=Math.atan2(ray[0],-ray[2]),pitch=Math.asin(ray[1]);
 const o=aimedStation(stationObjects,{...cameraState(),yaw,pitch},terrainHeight,world.seed,.70);
 if(o){perform(o);return;}
 const r=findTarget(yaw,pitch,TOOLS[s.tool].reach,.43);
 if(r)strike(r);
}
ui.look.addEventListener('pointerdown',e=>{
 if(look||ui.panel.open||(e.pointerType==='mouse'&&e.button!==0))return;
 ui.look.setPointerCapture(e.pointerId);
 look={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0};
});
ui.look.addEventListener('pointermove',e=>{
 if(look?.id!==e.pointerId)return;
 const dx=e.clientX-look.x,dy=e.clientY-look.y;
 look.moved+=len(dx,dy);look.x=e.clientX;look.y=e.clientY;
 s.yaw=(s.yaw+dx*(IS_TOUCH?.0056:.0045))%(Math.PI*2);s.pitch=clamp(s.pitch-dy*(IS_TOUCH?.0049:.0041),-1.28,1.28);
 if(look.moved>12&&s.hits>1)fadeTip();
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])ui.look.addEventListener(event,e=>{
 if(look?.id!==e.pointerId)return;
 if(event==='pointerup'&&look.moved<7)aimTap(e);look=null;
});
function motion(e){
 const r=ui.stick.getBoundingClientRect(),rx=e.clientX-r.left-r.width/2,ry=e.clientY-r.top-r.height/2,rad=r.width*.34,d=Math.hypot(rx,ry)||1,m=Math.min(d/rad,1);
 stickX=rx/d*m;stickY=ry/d*m;css(ui.knob,'--jx',stickX*rad+'px');css(ui.knob,'--jy',stickY*rad+'px');
}
ui.stick.addEventListener('pointerdown',e=>{if(stick!==null||ui.panel.open)return;stick=e.pointerId;ui.stick.setPointerCapture(stick);motion(e);});
ui.stick.addEventListener('pointermove',e=>{if(stick===e.pointerId)motion(e)});
for(const type of ['pointerup','pointercancel','lostpointercapture'])ui.stick.addEventListener(type,e=>{if(stick===e.pointerId)resetStick()});
function resetStick(){stick=null;stickX=stickY=0;css(ui.knob,'--jx','0px');css(ui.knob,'--jy','0px');}
function stopMine(){mineHeld=false;ui.hit.classList.remove('active');}
ui.hit.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'&&e.button!==0)return;
 ui.hit.setPointerCapture(e.pointerId);mineHeld=true;holdAt=performance.now()+525;ui.hit.classList.add('active');strike();
});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])ui.hit.addEventListener(ev,stopMine);
ui.hit.addEventListener('click',e=>{if(e.detail===0)strike()});
const moveKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space']);
addEventListener('keydown',e=>{
 if(ui.panel.open||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement||(e.code==='Space'&&(e.target instanceof HTMLButtonElement||e.target instanceof HTMLAnchorElement)))return;
 if(moveKeys.has(e.code)){keys.add(e.code);e.preventDefault();}
 if(!e.repeat&&e.code==='Space'){strike();mineHeld=true;holdAt=performance.now()+525;}
 if(!e.repeat&&e.code==='KeyE'){interact();e.preventDefault();}
 if(!e.repeat&&e.code==='KeyM'){open('map');e.preventDefault();}
});
addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space')stopMine();});
function pause(){keys.clear();resetStick();stopMine();look=null;store();}
addEventListener('blur',pause);addEventListener('pagehide',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else {const m=advance(s,world,time()),c=advanceCamp(s,world,time());if(m.units||c.extracted||c.processed)notify(num(m.units+c.extracted)+' mineral · '+num(c.processed)+' productos procesados.');}});
ui['hq-open'].addEventListener('click',interact);ui['map-open'].addEventListener('click',()=>open('map'));ui.settings.addEventListener('click',()=>open('settings'));ui['panel-close'].addEventListener('click',()=>ui.panel.close());
ui.panel.addEventListener('click',e=>{if(e.target===ui.panel){const r=ui.panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)ui.panel.close();}});
ui.panel.addEventListener('close',()=>{panelMode=null;panelTarget=null;machineRefresh=null;document.activeElement?.blur();updateHUD()});
function availablePlots(type){
 return PLOTS.filter(p=>validPlacement(s,world,type,p.x,p.z).ok&&!blocked(p.x,p.z,land,1.35));
}
function pickDigSite(){
 if(plan?.type!=='extractor')return null;
 const zoneId=plan.zone??0, tile=world.tiles[zoneId],candidates=extractorSites(s,world,zoneId);
 // Fixed candidate rings may cross newly built fences; test spots around the
 // actual deposits as well, so every unlocked biome keeps viable drill pads.
 for(const r of world.rocks){
   if(r.zone!==zoneId)continue;
   for(let i=0;i<8;i++){
     const a=Math.PI*i/4,radius=3.10+r.size*.35;
     candidates.push({x:r.x+Math.cos(a)*radius,z:r.z+Math.sin(a)*radius,zone:zoneId,label:'Punto de extracción'});
   }
 }
 const clear=candidates.filter(p=>zoneAt(world,p.x,p.z).id===tile.id&&validPlacement(s,world,'extractor',p.x,p.z).ok&&!blocked(p.x,p.z,land,1.28)&&surface(p.x,p.z,world).water<.22);
 return clear.sort((a,b)=>len(a.x-s.x,a.z-s.z)-len(b.x-s.x,b.z-s.z))[0]||null;
}
function makePlan(type,region=null){
 const site=type==='extractor'?null:availablePlots(type)[0];
 if(type!=='extractor'&&!site){notify('No queda una parcela adecuada para esta máquina.');return}
 plan={type,zone:region};
 const dig=pickDigSite();digMarker=dig;
 if(type==='extractor'&&!dig){plan=null;notify('No hay una veta libre para instalar la extractora.');return}
 waypoint=dig||site;
 ui.panel.close();
 notify(type==='extractor'?'Sigue la ruta y actúa sobre el sitio marcado.':'Camina hasta una parcela amarilla y pulsa «Colocar».',3300);
}
function perform(o){
 if(!o)return;
 if(o.kind==='plot'){
   if(!plan)return;
   const res=buildMachine(s,world,plan.type,o.x,o.z,time());
   if(!res.ok){notify(reason[res.reason]||'Esa parcela no está disponible.');return}
   notify(CAMP_MACHINES[plan.type].name+' instalada.');plan=null;waypoint=null;beep(499,'triangle',.08,.24);updateHUD();store();
 } else if(o.kind==='tool'){open('tool',o)}else if(o.kind==='sign'){notify(o.label)}
 else open(o.kind,o);
}
function guideTarget(){
 if(plan)return plan.type==='extractor'?digMarker:availablePlots(plan.type)[0];
 if(s.camp.sold===0&&s.tool===0){
   if(processedValue(s,world))return MARKET;
   if(s.bag[0]+s.depot[0]>=2||s.camp.machines[0]?.queue?.length){
     const machine=s.camp.machines.find(m=>m.type==='crusher');
     if(machine)return {...machine,label:'Trituradora'};
   }
 }
 return HQ;
}
function interact(){
 const cam=cameraState();
 const close=aimedStation(currentStations(),cam,terrainHeight,world.seed,1.42);
 if(close){perform(close);return}
 // The compass only points to physical places; it never opens them remotely.
 const dest=plan?.type==='extractor'&&digMarker?digMarker:guideTarget();
 if(!dest)return;
 waypoint=dest;
 if(cabinInside(s.x,s.z))notify('Mira la mesa de proyectos, las herramientas o el banco de mejoras.');
 else if(len(s.x,s.z)<10&&!plan&&dest===HQ)notify('Entra por la puerta de la cabaña para ver el taller.');
 else notify(plan?'Sigue la flecha hasta el lugar marcado.':'Sigue la flecha: '+(dest.label||'Cabaña')+'.');
}
function open(mode,o=null){
 if(!renderer)return;panelMode=mode;panelTarget=o;pause();lastStateKey='';renderPanel();
 if(!ui.panel.open)ui.panel.showModal();
}
function el(tag,txt){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;return e}
function card(title,text){const root=el('section');root.className='panel-card';root.append(el('h3',title),el('p',text));ui['panel-body'].append(root);return root}
function action(root,label,func,{off=false,secondary=false}={}){
 const b=el('button',label);b.type='button';b.disabled=off;if(secondary)b.className='secondary';b.addEventListener('click',func);root.append(b);return b;
}
function choice(container,label,items){
 const l=el('label',label),sel=el('select');sel.setAttribute('aria-label',label);
 for(const [key,value] of items){const opt=el('option',value);opt.value=key;sel.append(opt);}
 l.append(sel);container.append(l);return sel;
}
function sayPanel(text){const node=el('div',text);node.className='panel-feedback';node.setAttribute('role','status');ui['panel-body'].prepend(node);notify(text);}
function tabTitle(label,title){
 ui['panel-label'].textContent=label;ui['panel-title'].textContent=title;
}
function cameraState(){return {x:s.x,y:eye,z:s.z,yaw:s.yaw,pitch:s.pitch}}
function currentStations(){
 const dig=plan?.type==='extractor'?digMarker:null;
 return stations(s,world,CAMP_MACHINES,toolNames,plan,dig).filter(p=>p.kind!=='plot'||!plan||validPlacement(s,world,plan.type,p.x,p.z).ok);
}
function renderPanel(){
 const body=ui['panel-body'];body.replaceChildren();
 if(panelMode==='board'){
   tabTitle('CABAÑA • PLANOS Y CONTRATOS','Mesa de proyectos');
   if(plan){
     const root=card('Plano en mano',CAMP_MACHINES[plan.type].name+' pendiente de instalar.');
     action(root,'Guardar el plano',()=>{plan=null;waypoint=null;renderPanel();},{secondary:true});
   }
   for(const [type,meta] of Object.entries(CAMP_MACHINES)){
     const cost=machinePrice(s,type),c=card(meta.name,meta.desc+(type==='extractor'?' Se instala junto a vetas.':' Instálala en un solar libre de la parcela.'));
     const sel=type==='extractor'?choice(c,'Zona de extracción',world.tiles.filter(t=>t.id<=s.unlocked).map(t=>[t.id,t.name])):null;
     action(c,'Llevar plano · '+num(cost)+' monedas al instalar',()=>makePlan(type,sel?+sel.value:null),{off:s.cash<cost||(!sel&&!availablePlots(type).length)});
   }
   const robots=card('Robots mineros','Trabajan en una zona abierta y llevan mineral al almacén.');
   const zones=world.tiles.filter(t=>t.id<=s.unlocked&&!s.robots.some(r=>r.zone===t.id));
   if(zones.length){
     const sel=choice(robots,'Zona del robot',zones.map(t=>[t.id,t.name]));
     const b=action(robots,'',()=>{
       const r=assignRobot(s,world,+sel.value);if(!r.ok){sayPanel(reason[r.reason]||'No se pudo asignar el robot.');return}
       updateHUD();store();renderPanel();sayPanel('Robot enviado a '+world.tiles[r.zone].name+'.');
     },{secondary:true});
     const refresh=()=>{const p=robotPrice(+sel.value);b.textContent='Asignar robot · '+num(p)+' monedas';b.disabled=s.cash<p};sel.addEventListener('change',refresh);refresh();
   }
   for(const r of s.robots)robots.append(el('p','En servicio: '+world.tiles[r.zone].name));
 }else if(panelMode==='market'){
   tabTitle('PARCELA • MERCADO','Puesto de venta');
   const v=processedValue(s,world);
   const c=card('Productos listos','Se vende polvo, lingotes, piezas pulidas y aleaciones. El mineral en bruto va primero a la trituradora.');
   for(const [key,n] of Object.entries(s.camp.stock)){
     const info=describeStock(key,world);
     if(info)c.append(el('p',num(n)+' × '+info.name+' · '+num(info.unitValue)+' monedas/u.'));
   }
   action(c,v?'Vender todo por '+num(v)+' monedas':'No hay productos listos',()=>{
     const r=sellProcessed(s,world);if(!r.ok){sayPanel(reason[r.reason]||'No hay productos listos.');return}
     beep(569,'sine',.09,.21);store();updateHUD();renderPanel();sayPanel('Venta completada: +'+num(r.credit)+' monedas.');
   },{off:v===0});
   action(c,'Comprobar almacén',()=>{advanceCamp(s,world,time());renderPanel();},{secondary:true});
 }else if(panelMode==='depot'){
   tabTitle('CABAÑA • EXISTENCIAS','Almacén');
   const root=card('Mineral en bruto','La mochila y el almacén alimentan tus máquinas. Los robots y las extractoras dejan aquí lo que recogen.');
   for(const t of world.tiles){
     const k=materialCount(s,'raw:'+t.id,world);if(k)root.append(el('p',t.ore+': '+num(s.bag[t.id])+' en mochila · '+num(s.depot[t.id])+' en almacén'));
   }
   action(root,'Vaciar mochila en el almacén',()=>{depositCargo(s);store();updateHUD();renderPanel();sayPanel('Mineral depositado.');},{off:!bagCount(s)});
 }else if(panelMode==='tool'){
   const level=panelTarget.level,next=TOOLS[level],available=level===s.tool+1;
   tabTitle('CABAÑA • EXPOSITOR',toolNames[level]);
   const t=card(toolNames[level],num(next.damage)+' de potencia base · '+num(next.capacity)+' unidades en la mochila.'+(next.area?' Afecta a varias vetas al mismo tiempo.':''));
   action(t,level<=s.tool?'Herramienta ya adquirida':available?'Comprar y equipar · '+num(next.cost)+' monedas':'Compra primero '+toolNames[level-1],()=>{
     const r=buyTool(s);if(!r.ok){sayPanel(reason[r.reason]||'No se pudo comprar.');return}
     unlock(r.unlocked);store();updateHUD();ui.panel.close();notify('Equipado: '+toolNames[s.tool]+'.');
   },{off:!available||s.cash<next.cost});
   if(available&&s.cash<next.cost)t.append(el('p','Procesa y vende mineral en la parcela para financiar la mejora.'));
 }else if(panelMode==='perks'){
   tabTitle('CABAÑA • EQUIPO PERSONAL','Banco de mejoras');
   for(const [id,p] of Object.entries(CAMP_PERKS)){
     const level=s.camp.perks[id],price=perkPrice(s,id),complete=level>=p.maxTier;
     const c=card(p.name+' · nivel '+level+' / '+p.maxTier,p.desc);
     action(c,complete?'Nivel máximo':'Mejorar · '+num(price)+' monedas',()=>{
       const r=buyPerk(s,id);if(!r.ok){sayPanel(reason[r.reason]||'No se pudo mejorar.');return}
       store();updateHUD();renderPanel();sayPanel(p.name+' · nivel '+r.tier);
     },{off:complete||s.cash<price});
   }
 }else if(panelMode==='machine'){
   const m=s.camp.machines.find(m=>m.id===panelTarget?.id);
   if(!m){ui.panel.close();return;}
   const meta=CAMP_MACHINES[m.type];
   tabTitle('PARCELA • MAQUINARIA',meta.name+' · nivel '+m.tier);
   if(m.type==='extractor'){
     const box=card('Extracción activa','Cada ciclo extrae mineral de '+world.tiles[m.zone].name+' y lo envía al almacén. Puedes dejarla trabajando.');
     box.append(el('p','Disponible en almacén: '+num(s.depot[m.zone])));
   }else{
     const box=card('Preparar un lote',meta.desc);
     const recipes=Object.values(CAMP_RECIPES).filter(r=>r.machine===m.type);
     const rsel=choice(box,'Proceso',recipes.map(r=>[r.id,r.name]));
     const first=choice(box,'Mineral',world.tiles.filter(t=>t.id<=s.unlocked).map(t=>[t.id,t.ore]));
     const second=choice(box,'Segundo mineral',world.tiles.filter(t=>t.id<=s.unlocked).map(t=>[t.id,t.ore]));
     if(s.unlocked>0)second.value='1';
     const cost=el('p'),row=el('div');row.className='panel-dual';box.append(cost,row);
     const status=el('p');status.id='machine-status';box.append(status);
     const planRecipe=()=>recipeInfo(rsel.value,+first.value,CAMP_RECIPES[rsel.value]?.mix?+second.value:null,world);
     const maximum=(r)=>r?Math.min(machineSlots(m)-queuedBatches(m),...r.inputs.map(i=>Math.floor(materialCount(s,i.key,world)/i.units))):0;
     const submit=(all)=>{
       const r=planRecipe(),n=all?maximum(r):1;
       if(n<1||!r)return;
       const q=queueRecipe(s,world,m.id,r.id,+first.value,n,r.mix?+second.value:null,time());
       if(!q.ok){sayPanel(reason[q.reason]||'No se pudo preparar el lote.');return;}
       beep(329,'triangle',.08,.17);store();updateHUD();refresh();
     };
     const one=action(row,'Hacer 1 lote',()=>submit(false));
     const many=action(row,'',()=>submit(true),{secondary:true});
     function refresh(){
       const r=planRecipe(),n=maximum(r);
       second.parentElement.hidden=!CAMP_RECIPES[rsel.value]?.mix;
       cost.textContent=r?r.inputs.map(i=>i.units+' × '+describeStock(i.key,world).name+' ('+materialCount(s,i.key,world)+')').join(' + ')+' → '+r.output.units+' × '+describeStock(r.output.key,world).name:'Combina dos minerales diferentes.';
       one.disabled=n<1;many.disabled=n<2;many.textContent=n>1?'Hacer '+n+' lotes':'Usar máximo';
       status.textContent=machineStatus(m);
     }
     [rsel,first,second].forEach(e=>e.addEventListener('change',refresh));refresh();machineRefresh=refresh;
   }
   const cost=machineUpgradePrice(m),done=m.tier>=meta.maxTier;
   const upgrade=card('Mejorar máquina',m.type==='extractor'?'Extrae más deprisa y gana capacidad al llegar al nivel 3.':'Procesa más rápido y gana dos huecos de cola por nivel.');
   action(upgrade,done?'Nivel máximo':'Mejorar · '+num(cost)+' monedas',()=>{
     const r=upgradeMachine(s,m.id);if(!r.ok){sayPanel(reason[r.reason]||'No se pudo mejorar.');return}
     store();updateHUD();renderPanel();sayPanel(meta.name+' · nivel '+r.tier);
   },{off:done||s.cash<cost,secondary:true});
 }else if(panelMode==='map'){
   tabTitle('CUADERNO DE EXPLORACIÓN','Mapa del valle');
   const canvas=el('canvas');canvas.width=360;canvas.height=360;canvas.className='panel-map';canvas.setAttribute('aria-label','Mapa de las nueve zonas y posición actual');body.append(canvas);drawMap(canvas,false);
   const note=el('div','Elige un destino. Sigue los caminos y los accesos señalizados entre recintos.');note.className='panel-note';body.append(note);
   const list=el('div');list.className='map-legend';body.append(list);
   action(list,'Sede minera',()=>{waypoint=HQ;ui.panel.close();notify('Ruta marcada: sede minera.');},{secondary:true});
   world.tiles.forEach(t=>{
     const b=action(list,t.name,()=>{waypoint=t;ui.panel.close();notify('Ruta marcada: '+t.name);},{off:t.id>s.unlocked,secondary:true});
     b.append(el('span',t.id>s.unlocked?'Cerrada':num(s.clears[t.id])+' vetas distintas'));
   });
 }else{
   tabTitle('VETA PROFUNDA','Ajustes');
   const audioBox=card('Sonido','Efectos de picado, ventas y mejoras.');
   action(audioBox,soundEnabled?'Silenciar':'Activar sonido',()=>{soundEnabled=!soundEnabled;try{localStorage.setItem(soundKey,soundEnabled?'1':'0')}catch{};beep(420);renderPanel()},{secondary:true});
   const controls=card('Controles',IS_TOUCH?'Pulgar izquierdo para moverte. Arrastra para mirar. Mantén Picar hacia una roca. Toca una máquina o pulsa Usar cuando estés cerca.':'WASD para caminar; Shift para correr. Arrastra para mirar; Espacio para picar, E para usar y M para el mapa.');
   action(controls,'Mostrar ayuda',()=>{ui.panel.close();showTip();});
   const classic=card('Versión clásica','Tu partida anterior sigue guardada por separado.');
   const link=el('a','Abrir la mina clásica');link.href='./classic.html';classic.append(link);
 }
}
function machineStatus(m){
 const job=m.queue[0];
 return job?'En marcha · '+num(Math.ceil(Math.max(0,job.readyAt-time())/1000))+' s hasta el siguiente lote · '+queuedBatches(m)+' / '+machineSlots(m)+' en cola':'Lista · '+machineSlots(m)+' lotes de capacidad.';
}
function drawMap(canvas,mini){
 const ctx=canvas.getContext('2d'),d=canvas.width;ctx.clearRect(0,0,d,d);ctx.save();
 const pad=mini?2:11,scale=(d-pad*2)/(world.bounds*2);
 const map=(x,y)=>[d/2+x*scale,d/2+y*scale];
 for(const t of world.tiles){
   const [x,y]=map(t.x-22,t.z-22),w=44*scale;
   ctx.fillStyle=t.id>s.unlocked?(mini?'#47684e':'#c3cdb3'):t.color;
   ctx.fillRect(x,y,w+.5,w+.5);ctx.strokeStyle=mini?'#b5cb8c50':'#f1f0d7';ctx.lineWidth=mini?1:2;ctx.strokeRect(x,y,w,w);
   if(!mini){
     ctx.fillStyle=t.id<=s.unlocked?'#224333':'#596751';
     ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='800 16px system-ui';ctx.fillText(String(t.id+1),x+w*.5,y+w*.65);
   }
 }
 ctx.beginPath();for(const t of world.tiles){const [x,y]=map(t.x,t.z);ctx.moveTo(d/2,d/2);ctx.lineTo(x,y);}
 ctx.lineWidth=mini?2:3;ctx.strokeStyle='#ead4a1';ctx.stroke();
 if(waypoint){
   const [tx,ty]=map(waypoint.x,waypoint.z),[px,py]=map(s.x,s.z);
   ctx.beginPath();ctx.setLineDash([5,4]);ctx.moveTo(px,py);ctx.lineTo(tx,ty);ctx.strokeStyle='#fff5b4';ctx.stroke();ctx.setLineDash([]);
   ctx.fillStyle='#ffcb59';ctx.beginPath();ctx.arc(tx,ty,mini?5:7,0,Math.PI*2);ctx.fill();
 }
 ctx.fillStyle='#285c46';ctx.strokeStyle='#fff3c9';ctx.lineWidth=2;const size=mini?11:14;ctx.fillRect(d/2-size/2,d/2-size/2,size,size);ctx.strokeRect(d/2-size/2,d/2-size/2,size,size);
 const [x,y]=map(s.x,s.z);ctx.translate(x,y);ctx.rotate(s.yaw);
 ctx.fillStyle='#fff2c7';ctx.strokeStyle='#2f5542';ctx.lineWidth=mini?2:3;const radius=mini?8:11;
 ctx.beginPath();ctx.moveTo(0,-radius*1.35);ctx.lineTo(radius*.76,radius*.7);ctx.lineTo(0,radius*.4);ctx.lineTo(-radius*.76,radius*.7);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
}
function updateHUD(){
 ui['zone-name'].textContent=zone.name;
 ui.money.textContent=num(s.cash);
 ui.bag.textContent=num(bagCount(s))+' / '+num(bagCapacity(s));
 ui['held-label'].textContent=toolNames[s.tool];
 const goal=nextGoal(s,world);
 if(plan){
   ui['goal-type'].textContent='OBRA EN CURSO';ui.goal.textContent='Coloca: '+CAMP_MACHINES[plan.type].name;ui['goal-count'].hidden=false;ui['goal-count'].textContent='Sigue la marca y pulsa «Colocar».';return;
 }
 if(s.camp.sold===0&&s.tool===0){
   const raw=s.bag[0]+s.depot[0],stock=processedValue(s,world);
   ui['goal-type'].textContent='PRIMER ENCARGO';
   ui.goal.textContent=stock?'Vende el polvo en el puesto':raw>=2?'Lleva 2 unidades a la trituradora':s.camp.machines[0]?.queue?.length?'La trituradora está trabajando':'Pica una piedra de cobre';
   ui['goal-count'].hidden=false;ui['goal-count'].textContent=stock?'Puesto al este de la parcela':raw>=2?'Trituradora al oeste de la cabaña':'Del mineral en bruto al primer producto';
   return;
 }
 ui['goal-type'].textContent=goal.kind==='complete'?'VALLE EXPLORADO':goal.kind==='tool'?'SIGUIENTE MEJORA':s.unlocked===0?'TU PRIMERA EXCAVACIÓN':'ABRE CAMINO';
 if(goal.kind==='tool')ui.goal.textContent='Consigue: '+toolNames[goal.tool]+' · '+num(goal.cost)+' monedas';
 else if(goal.kind==='clear')ui.goal.textContent=(goal.left===0?'Explora el valle':'Rompe '+goal.left+' '+(goal.left===1?'veta distinta':'vetas distintas'));
 else ui.goal.textContent=goal.text;
 ui['goal-count'].hidden=goal.kind!=='clear';
 ui['goal-count'].textContent=goal.next?'Desbloquea '+goal.next:goal.zoneName||'';
}
function move(dt){
 if(ui.panel.open)return;
 const lr=stickX+(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0),fb=-stickY+(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
 if(keys.has('ArrowLeft'))s.yaw-=dt*1.8;if(keys.has('ArrowRight'))s.yaw+=dt*1.8;
 const d=Math.max(1,len(lr,fb)),speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?8.8:5.7)*campStats(s).walkMultiplier;
 const vx=(lr*Math.cos(s.yaw)+fb*Math.sin(s.yaw))*speed/d, vz=(lr*Math.sin(s.yaw)-fb*Math.cos(s.yaw))*speed/d;
 const walk=(x,z)=>isWalkable(x,z)&&!blocked(x,z,land)&&!campCollision(x,z,s);
 if(walk(s.x+vx*dt,s.z))s.x+=vx*dt;
 if(walk(s.x,s.z+vz*dt))s.z+=vz*dt;
 const bob=reduce?0:Math.min(1,len(vx,vz)/5.5);gait+=(bob-gait)*Math.min(1,dt*11);step+=dt*9.5*gait;
 const t=zoneAt(world,s.x,s.z);
 if(t.id!==zone.id){
   zone=t;
   if(t.id>s.unlocked)notify(t.name+' · Explora, pero aún no puedes picar aquí.',3200);
   else if(markVisit(s,t.id))notify('Descubres '+t.name,2200);
 }
 const ref=waypoint;
 const arrive=ref===HQ?4.7:ref?.kind==='plot'||plan?1.55:ref?.label?2.45:7;
 if(ref&&len(s.x-ref.x,s.z-ref.z)<arrive)waypoint=null;
 const dst=waypoint?len(s.x-waypoint.x,s.z-waypoint.z):0;
 ui['hq-open'].classList.toggle('near',!!station);
 ui['hq-open'].classList.toggle('tracking',!!waypoint&&!station);
 const label=station?(station.kind==='plot'?'Colocar':'Usar'):waypoint?(waypoint===HQ?'Cabaña ':waypoint.label||waypoint.name||'Obra ')+' '+Math.round(dst)+' m':guideTarget()?.label||'Cabaña';
 if(ui['base-label'].textContent!==label)ui['base-label'].textContent=label;
 ui['base-icon'].firstElementChild.setAttribute('href',waypoint&&!station?'#i-arrow':'#i-home');
 if(waypoint)css(ui['hq-open'],'--bearing',Math.atan2(waypoint.x-s.x,s.z-waypoint.z)-s.yaw+'rad');
}
const plantKinds={flowers:'flower',cactus:'grass'};
function seeded(x,z){const r=Math.sin(x*92.709+z*104.993+26.2)*3317.31579;return r-Math.floor(r)}
const wild=[...world.scenery.map(p=>({...p,kind:plantKinds[p.kind]||p.kind}))];
for(let i=0;i<980;i++){
 const x=(seeded(i,i+16)-.5)*155,z=(seeded(i,29-i)-.5)*155;
 const d=len(x,z);
 if(d<5.4||(d<9&&Math.abs(x)<3.2)||world.rocks.some(r=>len(r.x-x,r.z-z)<.66))continue;
 const kind=i%5===0?'flower':'grass',scale=.64+seeded(i,43)*.74;
 wild.push({kind,x,y:ground(x,z)-.009,z,scale,spin:seeded(i,-20)*6.28});
}
// Frame the first path and put taller silhouettes around the sunny camp.
for(const [kind,x,z,scale] of [['pine',-5.3,-16.3,1.19],['tree',5.1,-19.8,1.22],['tree',-7.5,-11.2,1.22],['pine',7.4,-12.1,1.16],['tree',-9.5,4.0,1.04],['pine',12.1,7.3,1.25],['tree',-7.8,8.2,1.17]]){
 wild.push({kind,x,y:ground(x,z),z,scale,spin:seeded(x,z)*6.28});
}
for(const [x,z] of [[-2.7,-13.7],[3.3,-12.0],[-3.4,-7.0],[3.2,-6.8],[-5,6.1],[5,5.1],[6,-46],[9,-44],[12,-53]]){
 for(let i=0;i<9;i++){
   const a=seeded(i,x)*6.28,d=.28+seeded(i,z)*1.3,px=x+Math.sin(a)*d,pz=z+Math.cos(a)*d;
   wild.push({kind:i%3===0?'flower':'grass',x:px,y:ground(px,pz),z:pz,scale:.64+seeded(i,23)*.58,spin:a});
 }
}
for(let i=0;i<56;i++){
 const a=(i/56)*6.283,d=67+seeded(i,381)*12,x=Math.sin(a)*d,z=Math.cos(a)*d;
 wild.push({kind:i%2?'pine':'tree',x,y:ground(x,z),z,scale:1.04+seeded(i,11)*.96,spin:a});
}
let rockPing=[], layer={plants:{},shades:[],rocks:{},robots:[]};
function append(map,key,value){(map[key]??=[]).push(value);}
function updateLayer(now){
 const plants={},shades=[],rocks={},robots=[];
 const t=now*.001;
 for(const p of wild){
   const d=len(p.x-s.x,p.z-s.z),small=p.kind==='grass'||p.kind==='flower';
   if((small&&d>(p.kind==='grass'?19:31))||d>78)continue;
   if(small&&d>14&&Math.floor(p.x*131)%2===0)continue;
   append(plants,p.kind,[p.x,ground(p.x,p.z),p.z,p.scale,p.spin,0,.85+.29*seeded(p.x,p.z)]);
   if(!small&&d<39)shades.push([p.x+.27,ground(p.x,p.z)+.043,p.z+.22,p.scale*1.12,0,0,1]);
 }
 for(const r of world.rocks){
   const d=len(r.x-s.x,r.z-s.z);if(d>57||rockHealth(s,r)<=0)continue;
   const mesh=classify(r),scale=rockSize(r),blink=r.id===rockPing[0]?Math.max(0,1-(now-rockPing[1])/240):0;
   // Sealed areas display the same real deposits, without the warm sparkling highlight.
   append(rocks,mesh,[r.x+.035*Math.sin(blink*12),ground(r.x,r.z),r.z,scale,r.spin,blink*.72,(r.zone>s.unlocked?.84:1)*(.94+.14*seeded(r.x,r.z))]);
   if(d<36)shades.push([r.x+.13*scale,ground(r.x,r.z)+.042,r.z+.10*scale,scale*(mesh==='pebble'?.55:.88),0,0,1]);
 }
 if(len(s.x,s.z)<37)shades.push([0,ground(0,0)+.04,0,4.35,0,0,1]);
 for(const r of s.robots){
   const tile=world.tiles[r.zone],interval=16000+1900*r.zone,stamp=r.nextAt;
   // Tie the patrolling helper's current destination to the same selection used by the simulation.
   const candidates=world.rocks.slice(tile.firstRock,tile.firstRock+tile.rockCount).filter(k=>rockHealth(s,k)===k.hp&&len(k.x-s.x,k.z-s.z)>=Math.sqrt(65));
   const ordering=k=>((k.id+1)*1439+Math.floor(stamp/interval)*1723)%7919;
   const node=candidates.sort((a,b)=>ordering(a)-ordering(b))[0];
   if(!node)continue;
   const rb=targetRobot[r.zone]??={x:tile.labelX,z:tile.labelZ},bx=node.x+.83,bz=node.z+.58;
   rb.x+=(bx-rb.x)*.032;rb.z+=(bz-rb.z)*.032;
   const d=len(rb.x-s.x,rb.z-s.z);if(d>62)continue;
   const bearing=Math.atan2(node.x-rb.x,node.z-rb.z),w=Math.sin(t*8+r.zone),y=ground(rb.x,rb.z);
   robots.push([rb.x,y+Math.abs(w)*.046,rb.z,.74,bearing,Math.max(w,0)*.11,1]);
   if(d<36)shades.push([rb.x+.09,y+.04,rb.z+.09,.66,0,0,1]);
 }
 const camp=campProps(s,world,ground,land,plan,digMarker,s.x,s.z,46);
 layer={plants,rocks,robots,shades:[...shades,...camp.shades],props:camp.props};
}
let previous=performance.now(),frameCount=0;
function frame(now){
 requestAnimationFrame(frame);
 const dt=Math.min(.05,Math.max(0,(now-previous)*.001));previous=now;
 if(document.hidden)return;
 if(!renderer)return;
 if(now-lastLogic>270){advance(s,world,time());advanceCamp(s,world,time());if(plan?.type==='extractor'&&!digMarker)digMarker=pickDigSite();lastLogic=now}
 move(dt);if(mineHeld&&now>=holdAt){strike();holdAt=now+strikeDelay()+5}
 eye+=(ground(s.x,s.z)+1.64+(cabinInside(s.x,s.z)?.095:0)-eye)*Math.min(1,dt*12);
 const cam=cameraState();
 if(frameCount%5===0){
   stationObjects=currentStations();
   station=aimedStation(stationObjects,cam,terrainHeight,world.seed,1.22);
   cameraLabels(ui['world-labels'],stationObjects,land.signs,cam,terrainHeight,world.seed,ui.world.clientWidth,ui.world.clientHeight,station,plan);
   if(panelMode==='machine'&&machineRefresh&&now-lastCampRefresh>570){machineRefresh();lastCampRefresh=now;}
 }
 selected=findTarget(s.yaw,s.pitch,TOOLS[s.tool].reach,s.hits<5?1.32:1);
 ui.reticle.classList.toggle('ready',!!station||!!selected&&selected.zone<=s.unlocked);
 ui.focused.hidden=!selected||ui.panel.open;
 if(selected){
   const name=mineralNames[selected.zone];
   ui['rock-name'].textContent=selected.zone>s.unlocked?name+' · Zona cerrada':name;
   if(ui['rock-hp'].parentElement.hidden!==(selected.zone>s.unlocked))ui['rock-hp'].parentElement.hidden=selected.zone>s.unlocked;
   ui['rock-hp'].style.width=100*rockHealth(s,selected)/selected.hp+'%';
 }
 if(now-lastMap>135){drawMap(ui['map-mini'],true);lastMap=now;}
 if(now>lastToast&&!ui.toast.hidden)ui.toast.hidden=true;
 const state=stateKey();if(state!==lastStateKey){updateHUD();lastStateKey=state;}
 if(now-lastSaved>3500){store();lastSaved=now}
 if(frameCount++%3===0)updateLayer(now);
 for(const p of dust){p.age+=dt;p.x+=dt*p.vx;p.z+=dt*p.vz;p.y+=dt*p.vy;p.vy-=5.1*dt;}
 dust=dust.filter(p=>p.age<p.end);
 const elapsed=now-lastHit;
 renderer.render({x:s.x,y:eye+(reduce?0:Math.sin(step)*gait*.029),z:s.z,yaw:s.yaw,pitch:s.pitch,t:now*.001,...layer,
   held:TOOLS[s.tool].id,step,gait,swing:reduce?0:clamp(elapsed/Math.min(s.tool>=2?278:355,strikeDelay()*.91),0,1),
   dust:dust.map(p=>[p.x,p.y,p.z,p.size,p.age*12,0,1]),
   beam:beam&&now<beam.until?Array.from({length:18},(_,i)=>{const a=(i+1)/19;return [s.x+(beam.x-s.x)*a,eye-.36+(beam.y-eye+.36)*a,s.z+(beam.z-s.z)*a,.038,0,.92,1.45]}):[]});
}
ui.world.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();notify('La vista 3D se está recuperando…',4500);});
ui.world.addEventListener('webglcontextrestored',async()=>{try{renderer=await makeRenderer(ui.world,world,terrainHeight,surface);notify('Vista 3D recuperada.')}catch{location.reload()}});
if(!IS_TOUCH)ui['touch-tip'].textContent='WASD para moverte · Arrastra para mirar';
try{
 renderer=await makeRenderer(ui.world,world,terrainHeight,surface);
 const resources=advance(s,world,time()),jobs=advanceCamp(s,world,time());if(resources.units||jobs.extracted||jobs.processed)notify(num(resources.units+jobs.extracted)+' mineral recogido · '+num(jobs.processed)+' productos listos.',3200);
 if(s.hits>4)fadeTip();
 updateHUD();updateLayer(performance.now());ui.loading.hidden=true;requestAnimationFrame(frame);
}catch(e){
 console.error(e);ui['load-text'].textContent=e.message+' Puedes recargar o abrir la mina clásica.';ui['load-progress'].hidden=true;ui['classic-load'].hidden=false;
}
