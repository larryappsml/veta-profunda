import { terrainHeight } from './world.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const ease=(x,z,cx,cz,rx,rz)=>Math.exp(-((x-cx)*(x-cx)/(rx*rx)+(z-cz)*(z-cz)/(rz*rz)));
const hypot=Math.hypot;
const SLOT=2.4;
const regionalForms=[
 [[45,3,13,12,4.35],[55,-12,7,9,2.25]],
 [[47,-46,16,13,3.8],[60,-57,8,7,3.75]],
 [[-8,-48,10,12,2.65],[10,-50,13,8,-2.05]],
 [[-45,-48,14,13,-1.30],[-60,-58,9,11,5.55],[-30,-49,7,6,2.65]],
 [[-51,-4,13,13,3.65],[-57,14,9,6,2.9]],
 [[-48,43,17,15,-.65],[-59,54,10,10,4.55],[-52,27,9,6,2.6]],
 [[4,48,13,17,5.65],[-11,57,8,12,3.05]],
 [[50,47,19,17,5.55],[58,45,9,9,2.2]]
].flat();

export function terrain(x,z,seed){
 // Level yard, broad minor plateaus in each biome, and smoothly graded paths.
 const edge=Math.max(Math.abs(x)*.94,Math.abs(z));
 if(edge<=13.8)return 0;
 let undulation=terrainHeight(x,z,seed)*.79;
 for(const [cx,cz,rx,rz,h] of regionalForms){
   const dx=Math.abs(x-cx),dz=Math.abs(z-cz);
   if(dx<rx*2.35&&dz<rz*2.35)undulation+=h*ease(x,z,cx,cz,rx,rz);
 }
 const banks=hypot((x-10)*.10,(z+50)*.16);
 if(banks<1.38){
   const bed=-1.52;
   undulation=bed+(undulation-bed)*smooth(.88,1.38,banks);
 }
 return undulation*smooth(13.8,23,edge);
}

function dist2Point(x,z,ax,az,bx,bz){
 const vx=bx-ax,vz=bz-az,len=vx*vx+vz*vz,t=clamp(((x-ax)*vx+(z-az)*vz)/(len||1),0,1);
 return (x-ax-t*vx)**2+(z-az-t*vz)**2;
}

export function surface(x,z,world){
 let path=0;
 for(const t of world.tiles){
   if(t.id===0)continue;
   const d=Math.sqrt(dist2Point(x,z,0,0,t.x,t.z));
   const phase=clamp(hypot(x,z)/hypot(t.x,t.z),0,1);
   path=Math.max(path,(1-smooth(.95,1.92,d))*(1-smooth(.91,1,phase)));
 }
 const yard=Math.max(Math.abs(x)/13.8,Math.abs(z)/13);
 const pad=1-smooth(.88,1.05,yard);
 const banks=hypot((x-10)*.10,(z+50)*.16);
 const water=1-smooth(.81,1.06,banks);
 return {path,pad,water};
}

const palette=[
 ['tree','pine','flower'],['tree','flower','grass'],['tree','tree','pine'],
 ['grass','pine','flower'],['pine','grass','flower'],['tree','grass','flower'],
 ['pine','flower','flower'],['pine','pine','grass'],['tree','pine','flower'],
];
const phrases=['Pradera del Cobre','Loma Dorada','Bosque de Jade','Lago de Plata','Cañón de Ámbar','Colinas de Coral','Valle Amatista','Glaciar de Cristal','Cumbre Arcoíris'];
const yaw=(dx,dz)=>Math.atan2(-dz,dx);
const textSide=face=>Math.atan2(face[0],face[1]);
const rng=(seed,n,m=9)=>{let d=Math.imul(seed,n+0x9e3779b9)^Math.imul(m+14,0x68e31da4);d=Math.imul(d^(d>>>16),0x21f0aaad);return (d>>>0)/4294967296};

export function landscape(world){
 const props=[],signs=[],barriers=[],gates=[];
 const seed=world.seed;
 const add=(mesh,x,z,scale=1,spin=0,zone=0)=>props.push({mesh,x,y:terrain(x,z,seed),z,scale,spin,zone});
 const rockNear=(x,z,r=1.5)=>world.rocks.some(k=>(x-k.x)**2+(z-k.z)**2<r*r);

 function scatter(t,x,z,rad,index,list,count){
   for(let i=0;i<count;i++){
     const a=rng(seed,index*11+i,29)*Math.PI*2;
     const r=rad*(.28+.7*rng(seed,index*11+i,144));
     const px=x+r*Math.sin(a),pz=z+r*Math.cos(a);
     const {path,water}=surface(px,pz,world);
     if(path>.48||water>.17||rockNear(px,pz,1.46))continue;
     const m=list[Math.floor(rng(seed,i+index*11,171)*list.length)];
     const scale=(m==='tree'||m==='pine')?.76+rng(seed,index+i,20)*.69:.56+rng(seed,index+i,26)*.65;
     add(m,px,pz,scale,a,t.id);
   }
 }

 function run(a,b,t,breaks){
   const dx=b[0]-a[0],dz=b[1]-a[1],length=hypot(dx,dz),az=yaw(dx,dz);
   const count=Math.floor(length/SLOT);
   for(let i=0;i<count;i++){
     const xx=a[0]+(i+.5)*dx/count,zz=a[1]+(i+.5)*dz/count;
     const u=(i+.5)*length/count;
     if(breaks.some(([from,to])=>u>from&&u<to)||rockNear(xx,zz,1.34))continue;
     const scale=(length/count)/SLOT;
     add('fence',xx,zz,scale,az,t.id);
     const hx=dx/count*.5,hz=dz/count*.5;
     barriers.push({ax:xx-hx,az:zz-hz,bx:xx+hx,bz:zz+hz});
   }
 }

 function gate(x,z,dx,dz,t,width=5.8,tag=t.name){
   const spin=yaw(dx,dz);
   add('gate',x,z,1,spin,t.id);
   const y=terrain(x,z,seed);
   gates.push({x,y,z,spin,zone:t.id,width});
   const side=hypot(dx,dz)||1;
   const signX=x+dx/side*(width*.5+.32),signZ=z+dz/side*(width*.5+.32);
   signs.push({x:signX,y:terrain(signX,signZ,seed),z:signZ,label:tag,zone:t.id,spin:textSide([-dz,dx])});
 }

 const main=world.tiles[0];
 const yardSides=[
   {a:[-14,-13],b:[14,-13],g:[[-13.0,-13],[0,-13],[12.9,-13]]},
   {a:[-14,14],b:[14,14],g:[[-13,14],[0,14],[13,14]]},
   {a:[-14,-13],b:[-14,14],g:[[-14,0]]},
   {a:[14,-13],b:[14,14],g:[[14,0]]},
 ];
 // Leave the corners open so diagonal paths lead naturally out of the apron.
 yardSides.forEach(({a,b,g},k)=>{
   const dx=b[0]-a[0],dz=b[1]-a[1],d=hypot(dx,dz);
   run(a,b,main,g.map(([x,z])=>{const off=hypot(x-a[0],z-a[1]);return [off-2.85,off+2.85]}));
   g.forEach(([x,z],i)=>{
     if(g.length!==3||i===1){
       gate(x,z,dx,dz,main,5.8,k===0?'Campamento del Valle':k===1?'Ruta al glaciar':k===2?'Ruta al cañón':'Ruta a la loma');
     }
   });
 });

 const ringDecoration=[
  ['tree',-12,-9,1.12],['pine',12,-9,.98],['tree',-10.5,10,1.12],['pine',12,10.5,1.1],
  ['wheelbarrow',-6.1,-3.8,.85],['crate',-5.0,2.7,.93],['crate',-5.8,2.55,.65],
  ['flower',-5.3,-4.2,1.02],['flower',-4.1,-3.5,.9],['flower',4.25,-3.5,.92],
  ['flower',-13.6,-6.8,.85],['flower',13.05,-6.4,.95],['flower',-3.1,-13.1,.85],
  ['flower',3.65,-13.25,.95],
 ];
 ringDecoration.forEach(([mesh,x,z,scale],i)=>{if(!rockNear(x,z,1.16))add(mesh,x,z,scale,i*.9)});

 for(const t of world.tiles){
   if(t.id===0)continue;
   const x=t.x,z=t.z,r=t.id===3?15.6:16.8;
   const sides=[
     {a:[x-r,z-r],b:[x+r,z-r],g:[x,z-r],side:0},
     {a:[x+r,z-r],b:[x+r,z+r],g:[x+r,z],side:1},
     {a:[x+r,z+r],b:[x-r,z+r],g:[x,z+r],side:2},
     {a:[x-r,z+r],b:[x-r,z-r],g:[x-r,z],side:3}
   ];
   // Named claim entrances face the camp. The other claims remain traversable
   // through equally wide openings and unblocked corners.
   const towardZ=t.gz<0?2:t.gz>0?0:-1;
   const towardX=t.gx<0?1:t.gx>0?3:-1;
   for(const side of sides){
     const inlet=side.side===towardZ||side.side===towardX;
     const gatewidth=inlet?6.6:5.2;
     run(side.a,side.b,t,[[r-gatewidth/2,r+gatewidth/2],[0,2.2],[r*2-2.2,r*2]]);
     if(inlet)gate(side.g[0],side.g[1],side.b[0]-side.a[0],side.b[1]-side.a[1],t,gatewidth,phrases[t.id]);
   }
   for(let i=0;i<5;i++){
     const a=rng(seed,t.id*20+i,15)*Math.PI*2;
     const d=9.0+rng(seed,t.id*5+i,52)*6.8;
     scatter(t,x+Math.sin(a)*d,z+Math.cos(a)*d,i<2?2.45:3.85,t.id*10+i,palette[t.id],i<2?4:6);
   }
   if(t.id===3)for(let i=0;i<14;i++){
     const a=i/14*Math.PI*2,px=10+Math.cos(a)*11.8,pz=-50+Math.sin(a)*7.5;
     if(!rockNear(px,pz,1.5)&&Math.abs(px-x)<r) add(i%4===0?'pine':i%3===0?'flower':'grass',px,pz,i%4===0?.85:1.04,a,t.id);
   }
   const data=[['crate',x+r-2,z+r-2,.72],['wheelbarrow',x-r+2,z-r+4,.72]];
   for(const [mesh,px,pz,scale] of data)if(!rockNear(px,pz,2))add(mesh,px,pz,scale,t.id*1.1,t.id);
 }
 return {props,signs,barriers,gates};
}

export function blocked(x,z,land,radius=.24){
 const rad=radius+.16,r2=rad*rad;
 for(const l of land.barriers){
   if(x<Math.min(l.ax,l.bx)-rad||x>Math.max(l.ax,l.bx)+rad||z<Math.min(l.az,l.bz)-rad||z>Math.max(l.az,l.bz)+rad)continue;
   if(dist2Point(x,z,l.ax,l.az,l.bx,l.bz)<r2)return true;
 }
 return false;
}
