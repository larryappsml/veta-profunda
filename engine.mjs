export const VEINS=[
 {title:'Cobre',name:'Galería del Cobre',depth:26,value:2,color:'#ffad72',asset:'ore-copper',req:0},
 {title:'Plata',name:'Galería de la Plata',depth:94,value:7,color:'#b7d4ee',asset:'ore-silver',req:360},
 {title:'Cristal',name:'Cámara de Cristal',depth:210,value:24,color:'#83e9d8',asset:'ore-crystal',req:2300},
 {title:'Geoda',name:'Corazón de la Falla',depth:420,value:68,color:'#d9a8ff',asset:'ore-geode',req:12300}
];
export const ITEMS=[
 {id:'pick',title:'Pico reforzado',icon:'⛏',desc:'Más mineral en cada golpe.',base:28,scale:1.75,slot:'pick'},
 {id:'crew',title:'Cuadrilla minera',asset:'drill',desc:'Extrae mineral automáticamente.',base:66,scale:1.62,slot:'crew'},
 {id:'haul',title:'Vagonetas',asset:'cart',desc:'Transportan el mineral a superficie.',base:98,scale:1.75,slot:'haul'},
 {id:'store',title:'Almacén',asset:'elevator',desc:'Guarda más mineral antes de vender.',base:88,scale:1.72,slot:'store'}
];
export const MILESTONES=[
 {title:'Primer turno',desc:'Pica 12 veces',key:'hits',goal:12,reward:35},
 {title:'Manos a la obra',desc:'Contrata tu primera cuadrilla',key:'crew',goal:1,reward:70},
 {title:'Exportador',desc:'Vende 120 unidades de mineral',key:'sold',goal:120,reward:115},
 {title:'Tras la plata',desc:'Abre la Galería de la Plata',key:'depth',goal:1,reward:180},
 {title:'Tráfico de vagonetas',desc:'Mejora las vagonetas a nivel 4',key:'haul',goal:4,reward:340},
 {title:'Luces en la roca',desc:'Abre la Cámara de Cristal',key:'depth',goal:2,reward:660},
 {title:'Al corazón',desc:'Abre la última galería',key:'depth',goal:3,reward:2300},
 {title:'Magnate mineral',desc:'Gana 60.000 créditos en ventas',key:'earned',goal:60000,reward:12500}
];
const num=(n,f,min=0,max=1e14)=>Number.isFinite(n)?Math.min(max,Math.max(min,n)):f;
export const fresh=(now=Date.now())=>({coins:0,depth:0,selected:0,pick:1,crew:0,haul:1,store:1,auto:false,stock:[0,0,0,0],queue:[0,0,0,0],hits:0,sold:0,earned:0,claimed:[],time:now});
export function load(o,now=Date.now()){
 const s=fresh(now);
 if(!o||typeof o!=='object')return s;
 for(const k of ['coins','hits','sold','earned'])s[k]=num(o[k],0);
 for(const k of ['pick','crew','haul','store'])s[k]=Math.floor(num(o[k],s[k],k==='crew'?0:1,40));
 s.depth=Math.floor(num(o.depth,0,0,3)); s.selected=Math.floor(num(o.selected,s.depth,0,s.depth));
 for(const k of ['stock','queue'])if(Array.isArray(o[k]))s[k]=s[k].map((_,j)=>j<=s.depth?num(o[k][j],0):0);
 s.auto=o.auto===true;
 s.claimed=Array.isArray(o.claimed)?[...new Set(o.claimed.filter(x=>Number.isInteger(x)&&x>=0&&x<MILESTONES.length))]:[];
 s.time=num(o.time,now,0,now);return s;
}
export const total=a=>a.reduce((a,b)=>a+b,0);
export const capacity=s=>Math.round(45*Math.pow(1.59,s.store-1));
export const queueCap=s=>Math.round(38+12*s.haul+7*s.depth);
export const extraction=s=>s.crew===0?0:1.2*Math.pow(1.55,s.crew-1);
export const hauling=s=>1.75*Math.pow(1.60,s.haul-1);
export const strike=s=>Math.round(2*Math.pow(1.49,s.pick-1));
export const value=s=>s.stock.reduce((a,b,i)=>a+b*VEINS[i].value,0);
export const price=(s,item)=>Math.min(1e14,Math.round(item.base*Math.pow(item.scale,Math.max(0,s[item.id]-(item.id==='crew'?0:1)))));
export const AUTO_COST=260;
export function mine(s){const amount=Math.max(0,Math.min(strike(s),capacity(s)-total(s.stock)));if(amount<=0)return 0;s.stock[s.selected]+=amount;s.hits++;return amount;}
export function sale(s){const units=total(s.stock),credit=value(s);if(credit<=0)return 0;s.sold+=units;s.earned+=credit;s.coins+=credit;s.stock.fill(0);return credit;}
export function buy(s,item){if(s[item.id]>=40||s.coins+1e-8<price(s,item))return false;s.coins=Math.max(0,s.coins-price(s,item));s[item.id]++;return true;}
export function depth(s){const next=VEINS[s.depth+1];if(!next||s.coins+1e-8<next.req)return false;s.coins-=next.req;s.depth++;s.selected=s.depth;return true;}
export function mission(s,i){const m=MILESTONES[i];const val=s[m.key];return {claimed:s.claimed.includes(i),done:val+1e-8>=m.goal,value:Math.min(val,m.goal)};}
export function claim(s,i){const a=mission(s,i);if(a.done&&!a.claimed){s.coins+=MILESTONES[i].reward;s.claimed.push(i);return true;} return false;}
export function advance(s,seconds){
 if(!(seconds>0))return 0;
 let remaining=Math.min(seconds,14400), credits=0;
 while(remaining>1e-8){
   const dt=Math.min(remaining,remaining>60?6:1);
   const v=s.selected;
   s.queue[v]+=Math.max(0,Math.min(extraction(s)*dt,queueCap(s)-total(s.queue)));
   let carry=Math.max(0,Math.min(hauling(s)*dt,capacity(s)-total(s.stock)));
   for(let j=0;j<s.queue.length&&carry>1e-8;j++){const move=Math.min(carry,s.queue[j]);s.queue[j]-=move;s.stock[j]+=move;carry-=move;}
   if(s.auto&&total(s.stock)>=capacity(s)*.7){credits+=sale(s);}
   remaining-=dt;
 }
 return credits;
}
