import {VEINS,ITEMS,MILESTONES,AUTO_COST,fresh,load,total,capacity,queueCap,extraction,hauling,strike,value,price,mine,sale,buy,depth,mission,claim,advance} from './engine.mjs';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const key='veta-profunda-v1';
const SCENES=['copper','silver','crystal','geode'];
const management=$('#management');
const fmt=new Intl.NumberFormat('es-ES',{maximumFractionDigits:0});
const ratefmt=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1});
const f=n=>fmt.format(Math.floor(n+1e-8)), fr=n=>ratefmt.format(n);
let old;try{old=JSON.parse(localStorage.getItem(key))}catch{}
let s=load(old);
let offline = { seconds:Math.min(14400,(Date.now()-s.time)/1000), unit:total(s.stock),credit:0 };
if(offline.seconds>=30&&s.crew>0){offline.credit=advance(s,offline.seconds);offline.unit=Math.max(0,total(s.stock)-offline.unit);}else offline=null;
let tab='shop', toastWait, last=Date.now(), saveCounter=0, audio=null;
let sound=false;try{sound=localStorage.getItem(key+'-sound')==='on'}catch{}
function ping(n=175){if(!sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});let o=audio.createOscillator(),g=audio.createGain();o.connect(g);g.connect(audio.destination);o.type='triangle';o.frequency.setValueAtTime(n,audio.currentTime);o.frequency.exponentialRampToValueAtTime(n*.57,audio.currentTime+.12);g.gain.setValueAtTime(.055,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.13);o.start();o.stop(audio.currentTime+.14);}catch{}}
function save(){try{s.time=Date.now();localStorage.setItem(key,JSON.stringify(s));}catch{}}
function toast(message){const el=$(management.open?'#sheet-toast':'#toast');for(const t of $$('.toast'))t.classList.remove('show');el.textContent=message;el.classList.add('show');clearTimeout(toastWait);toastWait=setTimeout(()=>el.classList.remove('show'),2800);}
function meter(id,amount,limit){const e=$(id);const percent=Math.round(Math.min(100,amount/limit*100));e.style.setProperty('--fill',percent+'%');e.firstElementChild.style.width=percent+'%';e.setAttribute('aria-valuenow',percent);}
function render(){
 $('#money').textContent=f(s.coins);$('#stock').textContent=f(total(s.stock))+' / '+f(capacity(s));$('#queue').textContent=f(total(s.queue))+' / '+f(queueCap(s));
 $('#lifetime').textContent=f(s.earned);$('#rate').textContent=fr(extraction(s));$('#haulrate').textContent=fr(hauling(s));
 $('#hit-count').textContent=total(s.stock)>=capacity(s)-1e-8?'Almacén lleno':'+'+f(strike(s))+' por golpe';$('#sell').disabled=value(s)<=0;
 $('#sell-value').textContent=f(value(s))+' ◈ en almacén';$('#op-status').textContent=s.crew?(s.auto?'La mina va sola':'Cuadrilla en marcha'):'Pico en mano';
 meter('#stock-track',total(s.stock),capacity(s));meter('#queue-track',total(s.queue),queueCap(s));
 $('#tap-hint').hidden=s.hits>0;
 $('#goal-badge').hidden=!MILESTONES.some((_,i)=>{const a=mission(s,i);return a.done&&!a.claimed});
 $$('[data-buy]').forEach(e=>{const it=ITEMS.find(i=>i.id===e.dataset.buy);if(it)e.disabled=s[it.id]>=40||s.coins+1e-8<price(s,it);});
 $$('[data-depth]').forEach(e=>{e.disabled=s.coins+1e-8<VEINS[Number(e.dataset.depth)].req;});
 const auto=$('[data-auto]');if(auto)auto.disabled=!s.auto&&s.coins+1e-8<AUTO_COST;
 if(tab==='goals')$$('[data-goal]').forEach(e=>{const j=+e.dataset.goal;const a=mission(s,j);e.disabled=!a.done||a.claimed;e.closest('.card').classList.toggle('goal-done',a.done&&!a.claimed);e.previousElementSibling.querySelector('.meta').textContent=f(a.value)+' / '+f(MILESTONES[j].goal);if(!a.claimed)e.querySelector('small').textContent=a.done?'Recoger':'Créditos';});
}
function vein(){
 const v=VEINS[s.selected];
 $('#active-image').src='./assets/'+v.asset+'.webp';$('#active-title').textContent=v.name;$('#active-value').textContent=v.value+' ◈ / ud.';
 $('#depth-display').textContent='−'+String(v.depth).padStart(3,'0')+' m';$('#stage').style.setProperty('--ore',v.color);
 const stage=$('#stage');
 const [dx,dy]=[[8.5,1.6],[11.5,1.4],[8.4,1.3],[11.5,1.6]][s.selected];
 stage.style.setProperty('--ore-x-w',dx+'vw');
 stage.style.setProperty('--ore-x-h',(dx*864/1248)+'dvh');
 stage.style.setProperty('--ore-y-w',(dy*1248/864)+'vw');
 stage.style.setProperty('--ore-y-h',dy+'dvh');
 const src='./assets/mine-'+SCENES[s.selected]+'.webp';
 const scene=$('#scene');$('#stage').style.setProperty('--view',"url('"+src+"')");if(scene.getAttribute('src')!==src)scene.src=src;
 $('#mine-tap').setAttribute('aria-label','Picar mineral en '+v.name);
}
const art=(asset,icon)=>'<div class="card-art">'+(asset?'<img src="./assets/'+asset+'.webp" alt="" loading="lazy">':'<span aria-hidden="true">'+icon+'</span>')+'</div>';
const card=(asset,icon,title,desc,meta,control,tag='')=>'<article class="card '+tag+'">'+art(asset,icon)+'<div><h3>'+title+'</h3><p>'+desc+'</p><span class="meta">'+meta+'</span></div>'+control+'</article>';
function panel(){
 const titles={shop:['Equipamiento','Un buen pico es solo el principio.'],veins:['Galerías','¡Baja un poco más y descubre qué brilla ahí!'],goals:['Objetivos del turno','Pequeños retos con grandes botines.']};
 $('#panel-title').textContent=titles[tab][0];$('#panel-desc').textContent=titles[tab][1];
 $$('.tabs [data-tab]').forEach(e=>{const on=e.dataset.tab===tab;e.classList.toggle('on',on);e.setAttribute('aria-pressed',on?'true':'false');});
 if(tab==='shop'){
  const labels={pick:f(strike(s))+' UD. / GOLPE',crew:fr(extraction(s))+' UD. / S',haul:fr(hauling(s))+' UD. / S',store:f(capacity(s))+' UD. DE CAPACIDAD'};
  $('#panel').innerHTML=ITEMS.map(it=>card(it.asset,it.icon,it.title,it.desc,'NIVEL '+s[it.id]+' · '+labels[it.id],'<button class="buy" data-buy="'+it.id+'" aria-label="Mejorar '+it.title+'">'+(s[it.id]>=40?'Máx.':f(price(s,it))+' ◈<small>'+(it.id==='crew'&&!s.crew?'Contratar':'Mejorar')+'</small>')+'</button>')).join('')+card(null,'↻','Venta automática','Vende al llenar el 70 % del almacén.',s.auto?'ACTIVADA':'SEGUIRÁ ACTIVA SIN CONEXIÓN','<button class="buy" data-auto aria-label="Activar venta automática">'+(s.auto?'Activa':f(AUTO_COST)+' ◈<small>Activar</small>')+'</button>',s.auto?'chosen':'');
 }else if(tab==='veins'){
  $('#panel').innerHTML=VEINS.map((v,j)=>card(v.asset,'',v.name,v.depth+' m de profundidad',v.value+' ◈ POR UNIDAD',j<=s.depth?'<button class="buy" data-select="'+j+'" '+(j===s.selected?'disabled':'')+' aria-label="Activar '+v.name+'">'+(j===s.selected?'Activa':'Activar')+'</button>':j===s.depth+1?'<button class="buy" data-depth="'+j+'" aria-label="Abrir '+v.name+'">'+f(v.req)+' ◈<small>Abrir</small></button>':'<button class="buy" disabled>Bloqueada</button>',j===s.selected?'chosen':'')).join('');
 }else{
  $('#panel').innerHTML=MILESTONES.map((m,j)=>card(null,['✦','★','◈','✧','◆','✿','✹','♛'][j],m.title,m.desc,f(mission(s,j).value)+' / '+f(m.goal),'<button class="buy" data-goal="'+j+'" aria-label="Recompensa: '+m.title+'">'+(mission(s,j).claimed?'Cobrado':f(m.reward)+' ◈<small>Créditos</small>')+'</button>')).join('');
 }
 render();
}
function openPanel(next){
 tab=next;panel();if(!management.open)management.showModal();management.scrollTop=0;
}
function choose(j){
 if(j<=s.depth){s.selected=j;vein();panel();save();management.close();toast(VEINS[j].name+' activa.');}
}
function effect(amount){
 const box=$('#stage');box.classList.remove('hit');requestAnimationFrame(()=>box.classList.add('hit'));
 const particle=document.createElement('span');particle.className='float-gain';particle.setAttribute('aria-hidden','true');particle.textContent='+'+f(amount);box.append(particle);setTimeout(()=>particle.remove(),800);
}
function hit(){const n=mine(s);if(n>0){ping(210);effect(n);render();save();}else toast('Almacén lleno. Vende mineral o amplía la capacidad.');}
$('#scene').addEventListener('error',ev=>{const el=ev.currentTarget;if(el.getAttribute('src')!=='./assets/mine.webp')el.src='./assets/mine.webp';});
$('#mine').addEventListener('click',hit);
$('#mine-tap').addEventListener('click',hit);
$('#sell').addEventListener('click',()=>{const n=sale(s);if(n>0){ping(480);toast('Venta completada: +'+f(n)+' ◈');render();save();}});
$$('[data-tab]').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.tab)));
management.addEventListener('click',ev=>{
 if(ev.target!==management)return;
 const r=management.getBoundingClientRect();
 if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)management.close();
});
let touchY;
management.addEventListener('touchstart',ev=>{touchY=ev.target.closest('.sheet-grab')?ev.touches[0].clientY:null;},{passive:true});
management.addEventListener('touchend',ev=>{if(touchY!=null&&ev.changedTouches[0].clientY-touchY>55)management.close();touchY=null;},{passive:true});
$('#panel').addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b||b.disabled)return;
 if(b.hasAttribute('data-select')){choose(+b.dataset.select);return;}
 const oldFocus=b.hasAttribute('data-buy')?'[data-buy="'+b.dataset.buy+'"]':null;
 if(b.hasAttribute('data-buy')){const it=ITEMS.find(i=>i.id===b.dataset.buy);if(!it||!buy(s,it))return;toast(it.title+' · nivel '+s[it.id]);}
 else if(b.hasAttribute('data-depth')){if(!depth(s))return;vein();management.close();toast('Nueva galería: '+VEINS[s.selected].title);}
 else if(b.hasAttribute('data-goal')){if(!claim(s,+b.dataset.goal))return;toast('Recompensa: +'+f(MILESTONES[+b.dataset.goal].reward)+' ◈');}
 else if(b.hasAttribute('data-auto')&&!s.auto&&s.coins>=AUTO_COST){s.coins-=AUTO_COST;s.auto=true;toast('Venta automática activada.');}
 ping(372);panel();save();if(oldFocus&&window.matchMedia('(pointer: fine)').matches)$(oldFocus)?.focus({preventScroll:true});
});
const dialog=$('#dialog');
function dialogContent(title,html){$('#dialog-title').textContent=title;$('#dialog-body').innerHTML=html;if(!dialog.open)dialog.showModal();}
$('#options').addEventListener('click',()=>dialogContent('Cuaderno de campo','<p>Pica mineral, véndelo y reinvierte. Puedes picar tocando la veta o usando el botón. La cuadrilla trabaja bajo tierra; las vagonetas llevan lo extraído a tu almacén. Si el transporte se atasca, sube el nivel de vagonetas.</p><p>El frente activo decide qué mineral se extrae. Con la venta automática puedes acumular hasta 4 horas de trabajo al volver. El progreso se guarda en este dispositivo.</p><p>En iPhone puedes abrirlo desde tu pantalla de inicio: Safari → Compartir → Añadir a pantalla de inicio.</p><p><label><input id="sound" type="checkbox" '+(sound?'checked':'')+'> Sonidos de juego</label></p><button class="danger" id="reset" type="button">Reiniciar partida</button>'));
$('#dialog-body').addEventListener('change',ev=>{if(ev.target.id==='sound'){sound=ev.target.checked;try{localStorage.setItem(key+'-sound',sound?'on':'off')}catch{};if(sound)ping(320);}});
$('#dialog-body').addEventListener('click',ev=>{
 if(ev.target.id==='reset')dialogContent('¿Empezar de cero?','<p>Esto borrará los créditos y las mejoras guardadas en este dispositivo.</p><button class="danger" id="confirm-reset" type="button">Sí, borrar partida</button>');
 if(ev.target.id==='confirm-reset'){s=fresh();last=Date.now();save();tab='shop';vein();panel();dialog.close();toast('Nueva partida iniciada.');}
});
function tick(force=false){let now=Date.now(),dt=Math.max(0,(now-last)/1000);last=now;if(dt>0){advance(s,dt);saveCounter+=dt;}render();if(force||saveCounter>=4){save();saveCounter=0;}}
document.addEventListener('visibilitychange',()=>tick(true));window.addEventListener('pagehide',()=>tick(true));
vein();panel();save();
if(offline&&(offline.unit>=1||offline.credit>=1)){const mins=Math.max(1,Math.floor(offline.seconds/60)); dialogContent('La mina siguió trabajando','<p>Turno fuera de línea: '+f(mins)+' min'+(offline.seconds>=14400?' (límite: 4 horas)':'')+'.</p><p>Ventas automáticas: <strong>+'+f(offline.credit)+' ◈</strong><br>Mineral almacenado: <strong>+'+f(offline.unit)+' ud.</strong></p>');}
setInterval(()=>{if(!document.hidden)tick();},350);
