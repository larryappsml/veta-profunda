const TAU=Math.PI*2;
const hex=h=>[parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255];
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const rnd=(x,z)=>{let n=Math.imul(Math.trunc(x*1523),1597334677)^Math.imul(Math.trunc(z*1049),3812015801);n=Math.imul(n^(n>>>16),73244475);return ((n^(n>>>16))>>>0)/4294967296};
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const norm=a=>{let l=Math.hypot(...a)||1;return a.map(v=>v/l)};
export const basis=(yaw,pitch)=>{const cos=Math.cos(yaw),sin=Math.sin(yaw),cp=Math.cos(pitch);const r=[cos,0,sin],f=[sin*cp,Math.sin(pitch),-cos*cp];return {r,f,u:cross(r,f)}};
const SKY=[.65,.83,.80];
function program(gl,v,f){
  const shaders=[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].map(([type,code])=>{
    const shader=gl.createShader(type);gl.shaderSource(shader,code);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    return shader;
  });
  const pr=gl.createProgram();for(const sh of shaders)gl.attachShader(pr,sh);gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
  for(const sh of shaders)gl.deleteShader(sh);return pr;
}
const sceneV=`
attribute vec3 p,n,c;
attribute vec4 inst,spin;
uniform mat4 view;
uniform vec3 camera;
varying mediump vec3 vn,vc,wp;
varying mediump float dist;
void main(){
 float a=spin.x,b=spin.y;
 vec3 q=vec3(p.x*b+p.z*a,p.y,p.z*b-p.x*a)*inst.w+inst.xyz;
 vn=vec3(n.x*b+n.z*a,n.y,n.z*b-n.x*a);
 vc=mix(c,vec3(1.,.96,.72),spin.z*.71)*spin.w;
 wp=q;dist=length(q-camera);
 gl_Position=view*vec4(q,1.);
}`;
const sceneF=`
precision mediump float;
varying mediump vec3 vn,vc,wp;
varying mediump float dist;
uniform vec3 haze;
uniform float style,clock;
float hash(vec2 p){return fract(sin(dot(mod(p,691.),vec2(12.9898,78.233)))*437.585);}
float noise(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);return mix(mix(hash(i),hash(i+vec2(1.,0.)),a.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),a.x),a.y);}
void main(){
 vec3 n=normalize(vn);
 float sun=max(0.,dot(n,normalize(vec3(-.57,.79,-.29))));
 float hemi=.72+.13*n.y;
 vec3 col=vc*(hemi+.27*sun)+vec3(.062,.047,.021)*sun;
 if(style>0.5&&style<1.5){
    float grain=noise(wp.xz*27.);
    float broad=noise(wp.xz*.78)*.65+noise(wp.xz*2.7)*.35;
    col*=(.92+.19*broad+(.065*grain-.032)*(1.-smoothstep(8.,28.,dist)));
 }
 if(style>2.5&&style<3.5)col=mix(col,vc,.30);
 if(style>3.5){
    float wave=sin(wp.x*2.8+wp.z*1.1+clock*1.6)+sin(wp.z*3.1-clock*.74+wp.x*.62);
    float bright=smoothstep(1.55,1.98,wave)*.30;
    col=mix(col+bright,vec3(.60,.84,.83),smoothstep(27.,90.,dist)*.75);
 }
 if(style<2.5){float fog=smoothstep(28.,144.,dist);col=mix(col,haze,fog*.88);}
 if(style>1.5&&style<2.5){
    float a=clamp(1.-length(vc.xy*2.-1.),0.,1.);gl_FragColor=vec4(.13,.25,.12,a*.36);return;
 }
 gl_FragColor=vec4(col,1.);
}`;
const skyV=`attribute vec2 p;varying mediump vec2 uv;void main(){uv=p;gl_Position=vec4(p,.999,1.);}`;
const skyF=`
precision mediump float;
varying mediump vec2 uv;
uniform vec3 f,r,u;
uniform vec2 lens;
uniform float time;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),a=fract(p);a=a*a*(3.-2.*a);
return mix(mix(hash(i),hash(i+vec2(1.,0.)),a.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),a.x),a.y);}
void main(){
 vec3 v=normalize(f+uv.x*r*lens.x+uv.y*u*lens.y);
 float h=max(0.,v.y);
 vec3 col=mix(vec3(.76,.91,.89),vec3(.23,.64,.92),smoothstep(0.,.58,h));
 float sd=distance(v,normalize(vec3(-.28,.34,-.88)));
 col+=vec3(.18,.16,.07)*exp(-sd*sd*10.);
 col=mix(col,vec3(1.,.967,.74),1.-smoothstep(.036,.042,sd));
 if(h>.025){
   vec2 p=(v.xz/(h+.19))*2.45+vec2(time*.013,0.);
   float a=noise(p)*.65+noise(p*2.35)*.24+noise(p*5.2)*.11;
   float clouds=smoothstep(.53,.71,a)*smoothstep(.035,.18,h)*.98;
   col=mix(col,mix(vec3(.84,.91,.93),vec3(1.,.992,.91),smoothstep(.59,.82,a)),clouds);
   // Three low banks guarantee a few sunny cloud silhouettes above the trail.
   float sway=sin(time*.023)*.017;
   float cloud=0.;
   for(int i=0;i<8;i++){
      float k=float(i);
      vec3 center=i<4?normalize(vec3(.105+sway+.042*k,.215+sin(k*1.03)*.032,-.96)):
               normalize(vec3(-.49+sway+.036*(k-4.),.153+sin(k*1.19)*.028,-.87));
      float size=.035+.016*max(sin(k*1.10),0.);
      float dist=length((v-center)*vec3(.69,1.,1.));
      cloud=max(cloud,1.-smoothstep(size*.69,size,dist));
   }
   col=mix(col,vec3(.99,.986,.91),cloud*.88);
 }
 gl_FragColor=vec4(col,1.);
}`;
function geom(){return {positions:[],colors:[],normals:[]}}
function triangle(g,a,b,c,ac,bc=ac,cc=ac){
 const n=norm(cross(b.map((v,i)=>v-a[i]),c.map((v,i)=>v-a[i])));
 g.positions.push(...a,...b,...c);g.normals.push(...n,...n,...n);g.colors.push(...ac,...bc,...cc);return g;
}
function plane({bounds,seed,tiles},height){
 const g=geom(),N=114,MAX=bounds+40,step=2*MAX/N;
 const roads=tiles.filter(t=>Math.hypot(t.x,t.z)>2);
 const green=hex('83b34f'),light=hex('bad163'),dry=hex('d9be89');
 const colors=tiles.map(t=>/^#?[\da-f]{6}$/i.test(t.color??'')?mix(green,hex(t.color.replace('#','')),.46):green);
 function groundColor(x,z){
   const h=Math.sin(x*.17+z*.10)*Math.cos(z*.13-x*.07)*.27 + .42+rnd(x,z)*.11;
   let t=0,d=Infinity;for(let i=0;i<tiles.length;i++){const dist=Math.hypot(x-tiles[i].x,z-tiles[i].z);if(dist<d){t=i;d=dist}}
   let base=mix(colors[t]??green,light,h);
   let path=Infinity;
   for(const tile of roads){
     const d=tile.x*tile.x+tile.z*tile.z;let k=clamp((x*tile.x+z*tile.z)/d,0,1.08);
     // Keep the footpaths gently winding on the way out of camp.
     const swing=Math.sin(k*6.28)*1.8;
     path=Math.min(path,Math.hypot(x-k*tile.x-swing*tile.z/Math.sqrt(d),z-k*tile.z+swing*tile.x/Math.sqrt(d)));
   }
   const ring=Math.hypot(x,z);
   const p=Math.max(1-clamp((path-1.0)*.58,0,1),1-clamp((ring-5.8)*.6,0,1));
   if(p>0)base=mix(base,mix(dry,light,rnd(x+5,z+4)*.35),p*.77);
   if(ring>bounds+9)base=mix(base,green,clamp((ring-bounds-9)*.055,0,1));
   return base;
 }
 const points=[];for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const x=i*step-MAX,z=j*step-MAX;points.push([[x,height(x,z,seed),z],groundColor(x,z)])}
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*(N+1)+i,[a,ac]=points[k],[b,bc]=points[k+1],[c,cc]=points[k+N+1],[d,dc]=points[k+N+2];triangle(g,a,c,b,ac,cc,bc);triangle(g,b,c,d,bc,cc,dc)}
 return g;
}
function ridge(world){
 const g=geom();
 const colors=[['6c9497','81a7b0'],['658d87','7ca89e'],['5d8a78','8caf92']];
 for(let layer=0;layer<3;layer++){
   const N=74,rad=world.bounds+56-layer*14;
   const nodes=[];
   for(let i=0;i<N;i++){
     const a=i/N*TAU;
     const h=7+(1+.50*Math.sin(a*(4-layer)+layer*2.2)+.32*Math.cos(a*11+layer)+.38*Math.sin(a*7-layer))*8.6+rnd(i,layer+123)*5;
     const d=rad+rnd(i,layer+65)*7;
     const x=Math.sin(a)*d,z=Math.cos(a)*d;
     nodes.push([[x,-4,z],[x*.985,h*.54,z*.985],[x,h,z]]);
   }
   for(let i=0;i<N;i++){
     const [a,b,c]=nodes[i],[d,e,f]=nodes[(i+1)%N];
     const base=hex(colors[layer][0]), top=mix(hex(colors[layer][1]),base,rnd(i,layer+44)*.35),mid=mix(base,top,.6);
     triangle(g,a,d,b,base,base,mid);triangle(g,d,e,b,base,mid,mid);
     triangle(g,b,e,c,mid,mid,top);triangle(g,e,f,c,mid,top,top);
   }
 }
 return g;
}
function pond(world,height){
 const g=geom(),X=10,Z=-50,N=42,col=hex('42b2b4'),shore=hex('9ddbbb'),deep=hex('3c9dad'),rings=[];
 for(const s of [.45,.82,1]){
   const ring=[];
   for(let i=0;i<N;i++){
     const a=i/N*TAU,d=.90+.11*Math.sin(a*3+.4)+.065*Math.cos(a*5+1.5);
     const x=X+s*d*10*Math.cos(a),z=Z+s*d*6.2*Math.sin(a);
     ring.push([x,height(x,z,world.seed)+.04,z]);
   }
   rings.push(ring);
 }
 const center=[X,height(X,Z,world.seed)+.038,Z];
 for(let i=0;i<N;i++){
   const j=(i+1)%N;
   triangle(g,center,rings[0][j],rings[0][i],deep,col,col);
   for(let n=0;n<2;n++){
     const a=rings[n][i],b=rings[n][j],c=rings[n+1][i],d=rings[n+1][j],shade=n===0?col:mix(col,shore,.40),end=n===0?mix(col,shore,.40):shore;
     triangle(g,a,b,c,shade,shade,end);triangle(g,b,d,c,shade,end,end);
   }
 }
 return g;
}
function shadow(){
 const g=geom();for(let i=0;i<24;i++){let a=i*TAU/24,b=(i+1)*TAU/24;triangle(g,[0,0,0],[Math.cos(b),0,Math.sin(b)],[Math.cos(a),0,Math.sin(a)],[.5,.5,0],[.5+.5*Math.cos(b),.5+.5*Math.sin(b),0],[.5+.5*Math.cos(a),.5+.5*Math.sin(a),0]);}return g;
}
function fragment(){
 const g=geom(),b=[[-.9,.05,-.65],[.42,.02,-.7],[.71,.12,.43],[-.55,.1,.79]],top=[.05,.99,.02];
 for(let i=0;i<4;i++)triangle(g,b[(i+1)%4],b[i],top,hex('f5aa5a'));return g;
}
export async function makeRenderer(canvas,world,height){
 const gl=canvas.getContext('webgl',{alpha:false, antialias:false,powerPreference:'high-performance',depth:true});
 if(!gl)throw Error('WebGL no está disponible en este navegador');
 const ext=gl.getExtension('ANGLE_instanced_arrays');
 const cpu=await fetch('./assets/valley-models.json').then(r=>{if(!r.ok)throw Error('No se pudieron cargar los modelos');return r.json()});
 cpu.ground=plane(world,height);cpu.ridge=ridge(world);cpu.pond=pond(world,height);cpu.shadow=shadow();cpu.fragment=fragment();
 const scene=program(gl,sceneV,sceneF),sky=program(gl,skyV,skyF);
 const A=Object.fromEntries(['p','n','c','inst','spin'].map(n=>[n,gl.getAttribLocation(scene,n)]));
 const U=Object.fromEntries(['view','camera','haze','style','clock'].map(n=>[n,gl.getUniformLocation(scene,n)]));
 const S=Object.fromEntries(['f','r','u','lens','time'].map(n=>[n,gl.getUniformLocation(sky,n)]));
 const BP=gl.getAttribLocation(sky,'p'),quad=gl.createBuffer(),stream=gl.createBuffer(),meshes={};
 gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 for(const [name,g] of Object.entries(cpu)){
   const buffer=gl.createBuffer(),count=g.positions.length/3,packed=new Float32Array(count*9);
   for(let i=0;i<count;i++)for(let j=0;j<3;j++){packed[i*9+j]=g.positions[i*3+j];packed[i*9+3+j]=g.normals[i*3+j];packed[i*9+6+j]=g.colors[i*3+j]}
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,packed,gl.STATIC_DRAW);meshes[name]={buffer,count};
 }
 function arrays(list){
   const d=new Float32Array(list.length*8);for(let i=0;i<list.length;i++){const [x,y,z,s=1,a=0,flash=0,tone=1]=list[i];d.set([x,y,z,s,Math.sin(a),Math.cos(a),flash,tone],i*8)}return d;
 }
 function draw(name,list,style=0,prepacked=null){
   if(!list.length||!meshes[name])return;
   const {buffer,count}=meshes[name];gl.uniform1f(U.style,style);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   for(const [i,n] of ['p','n','c'].entries()){gl.enableVertexAttribArray(A[n]);gl.vertexAttribPointer(A[n],3,gl.FLOAT,false,36,i*12)}
   if(list.length===1||!ext){
     gl.disableVertexAttribArray(A.inst);gl.disableVertexAttribArray(A.spin);
     for(const [x,y,z,s=1,a=0,flash=0,tone=1] of list){gl.vertexAttrib4f(A.inst,x,y,z,s);gl.vertexAttrib4f(A.spin,Math.sin(a),Math.cos(a),flash,tone);gl.drawArrays(gl.TRIANGLES,0,count)}
   } else {
     const d=prepacked||arrays(list);
     gl.bindBuffer(gl.ARRAY_BUFFER,stream);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STREAM_DRAW);
     for(const [i,n] of ['inst','spin'].entries()){gl.enableVertexAttribArray(A[n]);gl.vertexAttribPointer(A[n],4,gl.FLOAT,false,32,i*16);ext.vertexAttribDivisorANGLE(A[n],1)}
     ext.drawArraysInstancedANGLE(gl.TRIANGLES,0,count,list.length);
     for(const n of ['inst','spin']){ext.vertexAttribDivisorANGLE(A[n],0);gl.disableVertexAttribArray(A[n]);}
   }
 }
 const identity=[[0,0,0,1,0]];
 function matt(eye,{r,u,f},lx,ly,near=.073){
   const A=-1.001,B=-2.001*near;
   return new Float32Array([
      r[0]/lx,u[0]/ly,-A*f[0],f[0],
      r[1]/lx,u[1]/ly,-A*f[1],f[1],
      r[2]/lx,u[2]/ly,-A*f[2],f[2],
      -dot(eye,r)/lx,-dot(eye,u)/ly,A*dot(eye,f)+B,-dot(eye,f),
   ]);
 }
 let W=0,H=0,ratio=1.18,density=1.18,lastMeasure=performance.now(),frames=0;
 function render(o){
   const {x,y,z,yaw,pitch,t,plants,rocks,robots,dust,held}=o;
   const now=performance.now();frames++;
   if(now-lastMeasure>2600){if(frames>=25){const fps=frames*1000/(now-lastMeasure);if(fps<34)density=Math.max(.78,density-.14);if(fps>55)density=Math.min(1.34,density+.06)}lastMeasure=now;frames=0}
   const cw=canvas.clientWidth,ch=canvas.clientHeight;if(!cw||!ch||gl.isContextLost())return;
   ratio=Math.min(density,devicePixelRatio||1,1360/Math.max(cw,ch));
   const wm=Math.floor(cw*ratio),hm=Math.floor(ch*ratio);
   if(W!==wm||H!==hm){canvas.width=W=wm;canvas.height=H=hm;gl.viewport(0,0,W,H)}
   const aspect=W/H,ly=aspect<1?.85:.64,lx=ly*aspect;
   const b=basis(yaw,pitch),eye=[x,y,z];
   gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(sky);
   gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(BP);gl.vertexAttribPointer(BP,2,gl.FLOAT,false,0,0);
   for(const name of ['f','r','u'])gl.uniform3fv(S[name],b[name]);gl.uniform2f(S.lens,lx,ly);gl.uniform1f(S.time,t);gl.drawArrays(gl.TRIANGLES,0,3);
   gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.useProgram(scene);
   gl.uniformMatrix4fv(U.view,false,matt(eye,b,lx,ly));gl.uniform3fv(U.camera,eye);
   gl.uniform3fv(U.haze,SKY);gl.uniform1f(U.clock,t);draw('ridge',identity);draw('ground',identity,1);draw('pond',identity,4);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);draw('shadow',o.shades,2);gl.depthMask(true);gl.disable(gl.BLEND);
   for(const [key,list] of Object.entries(plants))draw(key,list);
   draw('headquarters',[[0,height(0,0,world.seed),0,1,Math.PI]]);
   for(const [key,list] of Object.entries(rocks))draw(key,list);
   draw('robot',robots);draw('fragment',dust);
   gl.clear(gl.DEPTH_BUFFER_BIT);
   const hand=Math.sin(o.swing*Math.PI),phase=o.step,screenX=lx*(.72-.65*hand)+Math.sin(phase)*o.gait*.017,screenY=-ly*(.96+.34*hand)+Math.cos(phase*2)*o.gait*.013;
   gl.uniformMatrix4fv(U.view,false,matt([0,0,0],basis(0,0),lx,ly,.037));gl.uniform3f(U.camera,0,0,0);
   draw(held,[[screenX,screenY,-.92+.26*hand,held==='excavator'?.31:held==='laser'?.44:.51,held==='drill'?-.68:-.72+1.25*hand,hand*.12,1]],3);
 }
 return {render};
}
