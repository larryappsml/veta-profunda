import {basis,projectPoint} from './valley-render.mjs';
export const MARKET=Object.freeze({x:8.5,z:-6.9,label:'Puesto de venta',kind:'market',h:1.55});
export const BOARD=Object.freeze({x:0,z:2.17,label:'Mesa de proyectos',kind:'board',h:1.17});
export const DEPOT=Object.freeze({x:-2.75,z:1.88,label:'Almacén',kind:'depot',h:.7});
export const BENCH=Object.freeze({x:2.62,z:1.82,label:'Banco de mejoras',kind:'perks',h:1.05});
export const PLOTS=Object.freeze([
 {x:-8,z:-4},{x:-12,z:-4},{x:-12,z:-8},{x:-12,z:7},{x:-8,z:12},{x:-3,z:8},{x:-3,z:12},
 {x:2,z:8},{x:7,z:7},{x:12,z:7},{x:12,z:2},{x:10,z:-10},{x:5.7,z:4.7},{x:-5.5,z:-8.1},
].map((p,id)=>Object.freeze({...p,id,kind:'plot',label:'Parcela '+(id+1),h:.38})));
export const TOOLSHELF=Object.freeze([
 {x:-2.35,z:-1.6},{x:-2.37,z:.12},{x:2.27,z:-1.60},{x:2.32,z:.18},
].map((p,i)=>Object.freeze({...p,kind:'tool',level:i+1,h:.84})));
const mesh={crusher:'crusher',furnace:'furnace',polisher:'foundry',mixer:'foundry',extractor:'stationaryDrill'};
const colRadius={crusher:.9,furnace:1.03,polisher:1.12,mixer:1.08};
export function cabinInside(x,z){return Math.abs(x)<3.56&&z>-3&&z<2.78}
export function cabinWall(x,z,body=.22){
 if(Math.abs(x)>3.96+body||z<-3.21-body||z>3.03+body)return false;
 return Math.abs(x)>3.64-body||z>2.76-body||(z< -2.91+body&&Math.abs(x)> .94-body);
}
export function campCollision(x,z,s){
 if(cabinWall(x,z))return true;
 if(cabinInside(x,z)){
   if(Math.hypot(x-DEPOT.x,z-DEPOT.z)<.62||Math.hypot(x-BENCH.x,z-BENCH.z)<.68||Math.abs(x)<.68&&z>1.92)return true;
 }
 if(Math.hypot(x-MARKET.x,z-MARKET.z)<1.07)return true;
 return s.camp.machines.some(m=>Math.hypot(x-m.x,z-m.z)<(colRadius[m.type]||.66));
}
export function stations(s,world,meta,labels,plan,digSite){
 const currently=p=>s.camp.machines.some(m=>Math.hypot(m.x-p.x,m.z-p.z)<2.05);
 const objects=[MARKET,BOARD,DEPOT,BENCH,...TOOLSHELF.filter(t=>t.level>s.tool).map(t=>({...t,label:labels[t.level],short:labels[t.level]}))];
 for(const m of s.camp.machines){
   const label=meta[m.type]?.name||meta[m.type]?.label||m.type;
   objects.push({x:m.x,z:m.z,kind:'machine',id:m.id,label,h:m.type==='extractor'?1.76:1.5,m});
 }
 if(plan?.type==='extractor'){if(digSite&&!currently(digSite))objects.push({...digSite,kind:'plot',label:'Instalar perforadora',h:.58});}
 else if(plan)objects.push(...PLOTS.filter(p=>!currently(p)));
 else if(!s.camp.machines.length)objects.push(PLOTS[0]);
 return objects;
}
export function aimedStation(objects,camera,height,seed,assist=1){
 const f=basis(camera.yaw,camera.pitch).f;
 let best=null,rank=Infinity;
 for(const o of objects){
   if(o.kind==='board'||o.kind==='depot'||o.kind==='perks'||o.kind==='tool'){
     if(!cabinInside(camera.x,camera.z))continue;
   }
   const dy=height(o.x,o.z,seed)+(o.kind==='tool'?.68:o.h*.71)-camera.y,dx=o.x-camera.x,dz=o.z-camera.z;
   const d=Math.hypot(dx,dz);const max=o.kind==='tool'?2.43:o.kind==='market'?3.45:o.kind==='board'?2.97:3.60;
   if(d>max)continue;
   const projected=dx*f[0]+dy*f[1]+dz*f[2];
   const offset=Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz-projected*projected));
   if((projected<.03&&d>=.95)||offset>(o.kind==='tool'?.76:1.02)*assist+.11*d)continue;
   const score=offset+d*.26;
   if(score<rank){rank=score;best=o;}
 }
 return best;
}
export function cameraLabels(container,objects,signs,camera,height,seed,width,h,target,plan){
 const display=[];
 const inside=cabinInside(camera.x,camera.z);
 for(const o of [...objects,...signs.map(t=>({...t,kind:'sign',h:2.04}))]){
   if(['tool','board','depot','perks'].includes(o.kind)&&!inside)continue;
   const d=Math.hypot(o.x-camera.x,o.z-camera.z),max=o.kind==='sign'?16:o.kind==='tool'?3.2:o.kind==='plot'?11:12;
   if(d>max||d<.45)continue;
   const y=height(o.x,o.z,seed)+o.h+.25;
   const v=projectPoint(camera,o.x,y,o.z,width,h);if(!v||v.x<37||v.x>width-37||v.y<95||v.y>h*.79)continue;
   display.push({o,v,d,active:target&&target.kind===o.kind&&target.x===o.x&&target.z===o.z});
 }
 display.sort((a,b)=>a.active!==b.active?(a.active?-1:1):a.d-b.d);
 const used=[];
 for(const a of display){
   if(used.length>=4||used.some(b=>Math.abs(a.v.x-b.v.x)<102&&Math.abs(a.v.y-b.v.y)<32))continue;
   used.push(a);
 }
 const available=container.children;
 for(let i=0;i<4;i++){
   let label=available[i];
   if(!label){label=document.createElement('span');container.append(label);}
   const a=used[i];label.hidden=!a;if(!a)continue;
   label.textContent=a.o.label;
   label.className='world-label'+(a.active?' ready':'')+(a.o.kind==='plot'&&plan?' build':'')+(a.o.kind==='sign'?' sign':'');
   label.style.transform='translate('+Math.round(a.v.x)+'px,'+Math.round(a.v.y)+'px) translate(-50%, -50%)';
 }
}
export function campProps(s,world,ground,land,plan,digSite,x,z,visible){
 const props={},shades=[];
 const add=(name,px,pz,scale=1,spin=0,lift=0,flash=0,tone=1)=>{
   if(Math.hypot(x-px,z-pz)>visible)return;
   (props[name]??=[]).push([px,ground(px,pz)+lift,pz,scale,spin,flash,tone]);
 };
 for(const p of land.props)add(p.mesh,p.x,p.z,p.scale,p.spin,p.lift||0,0,p.tone||1);
 for(const p of PLOTS){
   const filled=s.camp.machines.some(m=>Math.hypot(m.x-p.x,m.z-p.z)<1.85);
   if(filled||plan&&plan.type!=='extractor')add(filled?'pad':'slot',p.x,p.z,.97,0,0,!filled && plan ? .34 : 0);
 }
 if(plan?.type==='extractor'&&digSite)add('slot',digSite.x,digSite.z,.75,0,0,.37);
 add('plaza',MARKET.x,MARKET.z,1.04,0,0);
 add('marketStall',MARKET.x,MARKET.z,1,Math.PI);
 add('crate',MARKET.x+1.6,MARKET.z+.25,.9,-.35);
 add('crate',DEPOT.x,DEPOT.z,.9,.22,.07);
 add('crate',BENCH.x,BENCH.z,1,-.28,.07);
 add('crate',BOARD.x,BOARD.z,1,.04,.07);
 add('crate',-2.65,2.50,.72,-.06,.07);
 add('wheelbarrow',4.8,-3.55,.86,-.65);
 add('wheelbarrow',-9.5,4.2,.82,1.35);
 for(const t of TOOLSHELF){
   const type=['','pickaxe','drill','excavator','laser'][t.level];
   add('crate',t.x,t.z,.60,t.x<0?.06:-.06,.07);
   if(t.level>s.tool)add(type,t.x,t.z,t.level===3?.34:.53,t.x<0?.95:-.50,.50,0,.98);
 }
 for(const m of s.camp.machines){
   const k=mesh[m.type];
   if(!k)continue;
   const active=m.queue?.length||m.type==='extractor', ticking=active?(.21+.20*Math.sin(performance.now()*.006+m.id)):0;
   add(k,m.x,m.z,m.type==='extractor'?.93:1,Math.PI,.08,ticking,m.tier>1?1.06:1);
   if(m.tier>1)add('crate',m.x+1,m.z+.9,.34,.2,0,m.tier>2?.4:0);
   if(Math.hypot(m.x-x,m.z-z)<42)shades.push([m.x+.27,ground(m.x,m.z)+.043,m.z+.22,1.47,0,0,1]);
 }
 return {props,shades};
}
