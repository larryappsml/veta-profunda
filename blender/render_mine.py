"""Generate Veta Profunda art assets with Blender 4.3+. Run with Blender -b -t 7 -P blender/render_mine.py."""
from pathlib import Path
import math, random, bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets'
random.seed(72)
def hexcol(h):
    h=h.lstrip('#')
    rgb=tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
    return tuple(c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4 for c in rgb)
def mat(name,color,metal=0.,rough=.65,em=0.):
    m=bpy.data.materials.new(name);m.diffuse_color=(*hexcol(color),1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    if em:p.inputs['Emission Color'].default_value=m.diffuse_color;p.inputs['Emission Strength'].default_value=em
    return m
def reset():
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def assign(o,m,n):
    o.name=n;o.data.materials.append(m);return o
def primitive(n,p,verts,faces,m):
    mesh=bpy.data.meshes.new(n);mesh.from_pydata(verts,[],faces);mesh.update()
    o=bpy.data.objects.new(n,mesh);bpy.context.collection.objects.link(o);o.location=p
    return assign(o,m,n)
def cube(n,p,d,m,b=.045,r=0):
    x,y,z=(v/2 for v in d)
    vv=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    o=primitive(n,p,vv,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m)
    o.rotation_euler[2]=r
    if b:
        v=o.modifiers.new('Tiny machined bevel','BEVEL');v.width=b;v.segments=2
        q=o.modifiers.new('Corner normals','WEIGHTED_NORMAL');q.keep_sharp=True
    return o
ico_mesh={}
def ico(n,p,d,m,sub=1):
    key=(m.name,sub)
    if key not in ico_mesh:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1,location=(0,0,0))
        template=bpy.context.object;template.data.materials.append(m);ico_mesh[key]=template.data
        bpy.data.objects.remove(template,do_unlink=True)
    o=bpy.data.objects.new(n,ico_mesh[key]);bpy.context.collection.objects.link(o);o.location=p
    o.scale=d;o.rotation_euler=(random.random(),random.random(),random.random()*6.28);return o
def cyl(n,p,r,depth,m,vert=12,direction=None):
    v=[(math.cos(i*math.tau/vert)*r,math.sin(i*math.tau/vert)*r,z) for z in (-depth/2,depth/2) for i in range(vert)]
    f=[tuple(reversed(range(vert))),tuple(range(vert,2*vert))]
    f.extend((i,(i+1)%vert,(i+1)%vert+vert,i+vert) for i in range(vert))
    o=primitive(n,p,v,f,m)
    if direction:o.rotation_euler=Vector(direction).to_track_quat('Z','Y').to_euler()
    return o
def beam(n,a,b,w,m):
    a,b=Vector(a),Vector(b)
    o=cube(n,(a+b)*.5,(w,w,(b-a).length),m,min(w*.17,.025))
    o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();return o
def light(n,pos,energy,col,target=None,size=4): 
    d=bpy.data.lights.new(n,'AREA' if target else 'POINT');d.energy=energy;d.color=hexcol(col)
    o=bpy.data.objects.new(n,d);bpy.context.collection.objects.link(o);o.location=pos
    if target:d.shape='DISK';d.size=size;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
    else:d.shadow_soft_size=size
def render_setup(pos,target,scale,w,h,alpha=False):
    sc=bpy.context.scene
    bpy.ops.object.camera_add(location=pos)
    c=bpy.context.object;c.rotation_euler=(Vector(target)-c.location).to_track_quat('-Z','Y').to_euler()
    c.data.type='ORTHO';c.data.ortho_scale=scale;sc.camera=c
    sc.render.engine='CYCLES';sc.cycles.samples=28;sc.cycles.use_denoising=False
    sc.cycles.max_bounces=5;sc.cycles.diffuse_bounces=3;sc.cycles.glossy_bounces=3
    sc.render.resolution_x=w;sc.render.resolution_y=h;sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='WEBP';sc.render.image_settings.color_mode='RGBA' if alpha else 'RGB'
    sc.render.image_settings.quality=86;sc.render.film_transparent=alpha
    sc.world.use_nodes=True; bg=sc.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(*hexcol('#d7ecff'),1);bg.inputs[1].default_value=.59
    sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=-.25
    sc.use_nodes=True
    nd=sc.node_tree.nodes; nd.clear()
    r=nd.new('CompositorNodeRLayers')
    hue=nd.new('CompositorNodeHueSat');hue.inputs['Saturation'].default_value=1.19
    final=nd.new('CompositorNodeComposite')
    sc.node_tree.links.new(r.outputs['Image'],hue.inputs['Image'])
    sc.node_tree.links.new(hue.outputs['Image'],final.inputs['Image'])
    return sc,c
def finish(sc,fn):
    sc.render.filepath=str(OUT/fn);bpy.ops.render.render(write_still=True)
reset()
rock=[mat('Baked clay '+str(i),c) for i,c in enumerate(['cd8964','c6805c','df9a68','b77b64','d49873','d08767','bd886c','b77971','deaa83'])]
top=mat('Meadow green turf','7eb74c',.0,.76)
soil=mat('Meadow warm dirt','d3a66d',.0,.84)
floor=mat('Ochre sandstone floor','e1b081')
steel=mat('Soft blue grey enamel','7c98a9',.18,.54)
steel2=mat('Pastel green steel','bdd5cb',.26,.39)
dark=mat('Soft aubergine iron','525060',.12,.52)
yellow=mat('Taxi yellow machinery','ffd760',.12,.38)
brass=mat('Coral enamel','f07f62',.13,.45)
wood=mat('Honey coloured timber','b68053')
ivory=mat('Vanilla ceramic enamel','fff1c8',.07,.52)
teal=mat('Turquoise painted enamel','5fbcab',.10,.44)
glass=mat('Sky blue cabin glass','77cbdc',.20,.31)
lamp=mat('Peach lamp','ffc770',.03,.37,1.4)
blueLamp=mat('Mint lamp','98f4e3',.05,.37,1.2)
foliage=[mat('Sapling canopy '+str(i),c,0,.68) for i,c in enumerate(['79ac49','a3ca5c','bbd96f','5ea562','65b58d'])]
petals=[mat('Wildflower '+str(i),c,0,.61) for i,c in enumerate(['fff8db','fbaf89','ff8ba5','e5a5f2','ffe267'])]
cloud=mat('Warm white cloud','eaf8ff',0,.88,.13)
ore_cols=[
 ('copper',['f98d50','df693e','ffc77d','ad7153']),
 ('silver',['a5d6e0','82adc9','ecfdff','80989e']),
 ('crystal',['47dab2','26bba5','c3fbe8','79ae98']),
 ('geode',['b68cf6','976adc','f3cbff','9a82a9'])]
ores=[[mat(f'{n}-{i}',c,.23 if i<2 else .14,.23 if i<3 else .69,.22 if n in ('crystal','geode') and i<3 else 0) for i,c in enumerate(cs)] for n,cs in ore_cols]

def crystal(n,p,w,h,m):
    vv=[]
    for z,rs in ((0,.84),(h*.17,1.),(h*.73,.72)):
        vv.extend((math.cos(i*math.tau/5)*w*rs,math.sin(i*math.tau/5)*w*rs,z) for i in range(5))
    vv.append((w*.14,0,h))
    f=[tuple(reversed(range(5)))]
    for j in (0,5):
        for i in range(5):f.append((i+j,(i+1)%5+j,(i+1)%5+j+5,i+j+5))
    for i in range(5):f.append((i+10,(i+1)%5+10,15))
    mesh=bpy.data.meshes.new(n);mesh.from_pydata(vv,[],f);mesh.update()
    o=bpy.data.objects.new(n,mesh);bpy.context.collection.objects.link(o);o.location=p
    o.rotation_euler=(random.uniform(-.45,.45),random.uniform(-.35,.35),random.random()*6)
    for mm in m[:3]:o.data.materials.append(mm)
    for face in o.data.polygons:face.material_index=random.choices((0,1,2),(.46,.35,.19))[0]

def cluster(x,y,z,s,i):
    mm=ores[i]
    ico('Basalt matrix',(x,y,z+.10*s),(.68*s,.45*s,.30*s),mm[3],1)
    for q in range(6):
        a=q*2.39
        p=(x+math.sin(a)*s*random.uniform(.04,.44),y+math.cos(a)*s*random.uniform(.04,.30),z+.11*s)
        if i==0: ico('Copper nugget',p,(s*random.uniform(.20,.36),s*.25,s*random.uniform(.20,.39)),mm[q%3],1)
        else:crystal('Mineral prism',p,s*random.uniform(.10,.19),s*random.uniform(.35,.76),mm)

def track(x1,x2,y,z,w=.63):
    for k in range(math.ceil((x2-x1)*3)):
        cube('Rail sleeper',(x1+k*.34,y,z),(.14,w+.29,.095),wood,.015)
    for yy in (y-w/2,y+w/2):
        cube('Continuous steel rail',((x1+x2)/2,yy,z+.08),(x2-x1+.05,.07,.07),steel2,.016)
def cart(x,y,z,s=1,i=0):
    for xx in (-.43,.43):
        for yy in (-.32,.32):
            cyl('Cart flange',(x+xx*s,y+yy*s,z+.16*s),.16*s,.10*s,dark,12,(0,1,0))
            cyl('Cart wheel brass hub',(x+xx*s,y+yy*s+(.052 if yy>0 else -.052)*s,z+.16*s),.084*s,.03*s,steel2,10,(0,1,0))
    cube('Cart frame',(x,y,z+.29*s),(1.15*s,.63*s,.12*s),steel,.025*s)
    for yy in (-.36,.36):
        obj=cube('Tall tipping bucket wall',(x,y+yy*s,z+.49*s),(1.19*s,.07*s,.39*s),(brass if i==0 else yellow),.028*s);obj.rotation_euler[0]=-.22 if yy>.0 else .22
        cube('Bucket top rolled lip',(x,y+yy*1.11*s,z+.69*s),(1.25*s,.07*s,.078*s),steel,.025*s)
    for xx in (-.55,.55):
        obj=cube('Tipping bucket cap',(x+xx*s,y,z+.50*s),(.07*s,.68*s,.40*s),brass,.028*s);obj.rotation_euler[1]=.19 if xx>0 else -.19
    cube('Toy cart cream name plate',(x,y-.403*s,z+.49*s),(.48*s,.04*s,.20*s),ivory,.055*s)
    for dx in (-.12,.12):
        cyl('Friendly cart eyes',(x+dx*s,y-.432*s,z+.51*s),.026*s,.026*s,dark,12,(0,1,0))
    beam('Friendly cart smile left',(x-.054*s,y-.434*s,z+.47*s),(x,y-.434*s,z+.448*s),.013*s,dark)
    beam('Friendly cart smile right',(x,y-.434*s,z+.448*s),(x+.054*s,y-.434*s,z+.47*s),.013*s,dark)
    for v in range(5):
        ico('Load',(x+(.17*(v-2))*s,y+.09*s*math.sin(v),z+.61*s),(.22*s,.25*s,.18*s),ores[i][v%3],1)

def gantry(x,y,z,s=1):
    for dx in (-.83,.83):
        for dy in (-.64,.64):
            cube('Lift foundation',(x+s*dx,y+s*dy,z+.10*s),(.37*s,.33*s,.2*s),floor)
            beam('Lift stanchion',(x+s*dx,y+s*dy,z),(x+s*dx*.69,y+s*dy,z+1.93*s),.114*s,yellow)
    for dy in (-.64,.64):
        beam('Lift roof framing',(x-.74*s,y+dy*s,z+1.86*s),(x+.74*s,y+dy*s,z+1.86*s),.12*s,yellow)
        beam('Lift diagonal bracing',(x-.77*s,y+dy*s,z+.14*s),(x+.58*s,y+dy*s,z+1.86*s),.075*s,steel)
        beam('Lift diagonal bracing',(x+.77*s,y+dy*s,z+.14*s),(x-.58*s,y+dy*s,z+1.86*s),.075*s,steel)
    cube('Elevator platform',(x,y,z+.26*s),(1.15*s,.91*s,.18*s),dark,.06*s)
    for dx in (-.40,.40):
        beam('Lift cable',(x+s*dx,y,z+.36*s),(x+s*dx,y,z+1.88*s),.041*s,steel2)
    cyl('Winding drum',(x,y,z+2.01*s),.30*s,.52*s,steel,16,(0,1,0))
    for dy in (-.27,.27):cyl('Winding flange',(x,y+dy*s,z+2.01*s),.37*s,.065*s,yellow,14,(0,1,0))
    cube('Lift light',(x,y-.68*s,z+1.80*s),(.38*s,.085*s,.095*s),blueLamp,.014*s)
def drill(x,y,z,s=1):
    for yy in (-.38,.38):
        cube('Caterpillar track',(x,y+yy*s,z+.15*s),(1.43*s,.24*s,.30*s),dark,.080*s)
        for j in range(6):
            cyl('Track roller',(x+(-.53+j*.212)*s,y+yy*1.32*s,z+.15*s),.079*s,.034*s,steel,10,(0,1,0))
    cube('Dozer chassis',(x,y,z+.33*s),(1.34*s,.83*s,.22*s),steel,.06*s)
    cube('Drill motor',(x-.36*s,y,z+.59*s),(.61*s,.67*s,.43*s),yellow,.075*s)
    cube('Operator cab',(x-.40*s,y,z+.97*s),(.53*s,.58*s,.39*s),yellow,.05*s)
    cube('Cab windscreen',(x-.38*s,y-.301*s,z+.96*s),(.41*s,.041*s,.25*s),glass,.02*s)
    cube('Beacon',(x-.47*s,y,z+1.225*s),(.11*s,.14*s,.10*s),lamp,.02*s)
    beam('Boom',(x-.1*s,y,z+.48*s),(x+.60*s,y,z+.88*s),.19*s,yellow)
    cyl('Drill body',(x+.64*s,y,z+.89*s),.18*s,.38*s,steel,12,(1,0,0))
    cyl('Boring auger',(x+1.03*s,y,z+.89*s),.077*s,.58*s,steel2,10,(1,0,0))
    for j in range(5):
        cyl('Auger ring',(x+(.88+j*.10)*s,y,z+.89*s),(.14-.01*j)*s,.032*s,dark,12,(1,.29*(-1)**j,.21))
    cube('Work floodlight',(x+.24*s,y-.37*s,z+.50*s),(.24*s,.05*s,.13*s),blueLamp,.02*s)
def hut(x,y,z):
    cube('Corrugated engine house',(x,y,z+.42),(1.95,1.42,.84),teal,.07)
    for sy in (-1,1):
        a=cube('Peach cottage roof',(x,y+.412*sy,z+1.02),(2.19,.96,.15),brass,.045)
        a.rotation_euler[0]=-.38*sy
        for k in range(8):
            b=cube('Raised roof tile seam',(x-.91+k*.26,y+.416*sy,z+1.103),(.041,.90,.039),ivory,.012);b.rotation_euler[0]=-.38*sy
    cube('Cream ridge cap',(x,y,z+1.2),(2.26,.14,.12),ivory,.04)
    for yy in (-.63,.65):
        for i in range(7):
            cube('Sheetmetal channels',(x-.77+.255*i,y+yy,z+.46),(.055,.105,.76),steel,.012)
    cube('Mine office door',(x-.42,y-.748,z+.32),(.40,.06,.65),dark,.024)
    for dx in (.18,.63):
        cube('Mine office window',(x+dx,y-.748,z+.56),(.32,.08,.28),glass,.028)
        cube('Window lamp',(x+dx,y-.795,z+.61),(.27,.025,.085),lamp,.014)
    for dx in (-.8,.8):
        cyl('Roof vent',(x+dx,y+.36,z+1.13),.089,.36,steel)
        cyl('Roof vent cap',(x+dx,y+.36,z+1.34),.141,.053,ivory)
def frame(x,y,z,w,h,m):
    for xx in (x-w/2,x+w/2):
        cube('Tunnel portal steel column',(xx,y,z+h*.5),(.17,.18,h),m,.033)
    cube('Tunnel portal lintel',(x,y,z+h),(w+.28,.19,.17),m,.04)
    for j in (-1,1):
        for dz in (.22,h-.13):
            cyl('Portal bolt',(x+j*w/2,y-.105,z+dz),.045,.032,steel2,6,(0,1,0))
def ladder(x,y,z0,z1):
    for dx in (-.20,.20):beam('Ladder upright',(x+dx,y,z0),(x+dx,y,z1),.064,yellow)
    for j in range(math.ceil((z1-z0)/.26)):
        zz=z0+j*.26
        beam('Ladder rung',(x-.20,y-.018,zz),(x+.20,y-.018,zz),.051,steel2)
def pipe(x,y,z0,z1):
    beam('Surface air intake',(x,y,z0),(x,y,z1),.10,brass)
    for j in range(6):
        zz=z0+j*(z1-z0)/5
        cyl('Pipe collar',(x,y,zz),.093,.065,steel,10)
def flood(x,y,z):
    beam('Utility pole',(x,y,z),(x,y,z+1.34),.070,steel)
    beam('Utility light arm',(x,y,z+1.30),(x,y-.28,z+1.30),.073,steel)
    cube('Floodlight housing',(x,y-.30,z+1.26),(.27,.14,.15),steel,.04)
    cube('Floodlight filament',(x,y-.38,z+1.24),(.22,.035,.086),lamp,.014)
# Terrain is modeled as layered benches, with genuine recessed front cross-sections.
def sapling(x,y,z,s):
    beam('Sapling trunk',(x,y,z),(x+.045*s,y,z+.98*s),.17*s,wood)
    beam('Sapling branch',(x,y,z+.58*s),(x+.45*s,y,z+1.14*s),.09*s,wood)
    at=[(0,0,1.15,.59,0),(.37,0,1.38,.47,1),(-.32,.08,1.43,.49,0),(.02,.18,1.67,.54,1),(.03,-.21,1.46,.51,2)]
    for dx,dy,dz,r,i in at:
        ico('Rounded sapling crown',(x+dx*s,y+dy*s,z+dz*s),(r*s,r*.83*s,r*1.04*s),foliage[i],2)
    for dx,dy,dz in ((-.37,-.24,1.48),(.35,-.32,1.39),(.03,-.43,1.69)):
        ico('Tiny apricot',(x+dx*s,y+dy*s,z+dz*s),(.083*s,.084*s,.084*s),petals[1],2)
def grass(x,y,z,s):
    for i in range(3):
        q=random.uniform(.07,.17)*s
        spread=(i-1)*.063*s
        l=random.choice(foliage)
        o=ico('Meadow grass blade',(x+spread,y,z+q*.5),(.035*s,.039*s,q),l,1);o.rotation_euler[1]=(i-1)*.32
def flower(x,y,z,s,i):
    h=.20*s
    beam('Flower stem',(x,y,z),(x,y,z+h),.02*s,foliage[0])
    ico('Green flower leaf',(x+.036*s,y,z+h*.47),(.063*s,.025*s,.020*s),foliage[1],1)
    for j in range(5):
        a=j*math.tau/5
        ico('Wildflower petal',(x+math.cos(a)*.06*s,y+math.sin(a)*.06*s,z+h),(.052*s,.052*s,.032*s),petals[i],1)
    ico('Golden pollen',(x,y,z+h+.023*s),(.042*s,.042*s,.026*s),petals[4],1)
def puff(x,y,z,s):
    for dx,dy,dz,r in ((-.65,0,0,.43),(-.33,.12,.13,.56),(.16,.06,.22,.62),(.63,.12,.06,.47),(.98,.06,0,.32)):
        ico('Background cloud puff',(x+dx*s,y+dy*s,z+dz*s),(r*s,r*.53*s,r*.66*s),cloud,2)
earth=mat('Powder-blue backdrop','acdcef',0,.85,.16)
cube('Powder-blue studio floor',(0,0,-6.15),(200,200,.20),earth,.02)
cube('Toy plinth',(0,0,-5.80),(10.7,6.75,.58),rock[7],.18)
cube('Plinth brass seam',(0,0,-5.56),(10.55,6.60,.07),brass,.05)
cube('Topsoil cap',(0,0,.03),(10,6,.45),top,.23)
cube('Underlying header',(0,0,-.28),(10.1,6.03,.34),rock[4],.10)
for k in range(33):
    x=-4.80+k*.30
    ico('Irregular green turf edge',(x,-2.975,.066+math.sin(k*1.8)*.026),(.212,.073,.105+.032*math.cos(k*2.7)),top,2)
for k in range(18):
    y=-2.7+k*.302
    ico('Irregular right grass ledge',(4.967,y,.066+math.sin(k*1.6)*.023),(.078,.22,.114),top,2)
cube('Golden station rail path',(0,-1.80,.253),(9.05,.98,.035),soil,.011)
cube('Golden garden path',(-2.39,.06,.254),(.41,1.35,.043),soil,.017)

for j,(bottom,center,ww,i) in enumerate([(-2.01,-.53,7.18,0),(-3.74,.01,6.53,1),(-5.47,.60,5.55,2)]):
    z=bottom; left=center-ww/2;right=center+ww/2
    cube('Stratum back mass',(0,1.12,z+.78),(10,3.8,1.58),rock[(j*2+4)%9],.10)
    cube('Stratum floor',(0,0,z+.045),(10.02,6.02,.16),rock[(j*2+1)%9],.075)
    cube('Timbered tunnel deck',(center,-2.16,z+.13),(ww,1.71,.12),floor,.055)
    cube('Stratum crown',(0,0,z+1.50),(10.03,6.01,.22),rock[(j*2+2)%9],.063)
    for xa,xb in ((-5,left),(right,5)):
        cube('Cut rock shoulder',((xa+xb)/2,-1.89,z+.79),(xb-xa,2.24,1.42),rock[(j*2+0)%9],.11)
        for k in range(10):
            xx=random.uniform(xa+.10,xb-.1)
            zz=random.uniform(z+.16,z+1.41)
            ico('Fractured nose',(xx,-2.97,zz),(random.uniform(.13,.33),.13,random.uniform(.12,.29)),random.choice(rock),1)
    for x in (-4.94,4.96):
        for k in range(4):
            zz=z+k*.26+.23
            yy=random.uniform(-1.85,1.50)
            cube('Horizontal geological vein',(x,yy,zz),(.075,random.uniform(2.0,4.0),random.uniform(.055,.105)),rock[(j+k+4)%9],.027,0)
    for k in range(16):
        xx=random.uniform(left+.17,right-.17)
        zz=random.uniform(z+.22,z+1.30)
        ico('Rough tunnel wall',(xx,-.82,zz),(.32,.23,.27),random.choice(rock),1)
    for xx in (left+.25,right-.23):
        frame(xx,-2.60,z+.16,.40,1.17,yellow if j==0 else (steel2 if j==1 else teal))
    track(left+.40,right-.35,-2.14,z+.20,.66)
    for xx in (left+1.18,right-.65):
        cube('Recessed lamp housing',(xx,-1.94,z+1.39),(.65,.23,.10),dark,.035)
        cube('Recessed mine LED',(xx,-2.04,z+1.34),(.51,.095,.075),lamp if i==0 else blueLamp,.022)
        light('Tunnel localized spill',(xx,-2.40,z+1.12),80 if i==0 else 64,('ffdd9e' if i==0 else 'b2f3ff'),size=.47)
    for k in range(3):
        cluster(left+.66+k*.15,-1.02,z+.17,.48 if k else .71,i)
    cluster(right-.75,-.98,z+.19,.68,i)
    if i==0:cart(center+.40,-2.34,z+.23,.92,0)
    if i==1:drill(center+.58,-2.30,z+.21,.80)
    if i==2:
        cart(center-.80,-2.34,z+.22,.76,2)
        cluster(center+.53,-2.07,z+.21,.98,2)
        cluster(center+1.50,-1.80,z+.21,.80,3)
    for k in range(14):
        xx=random.uniform(left,right)
        ico('Tunnel tailings',(xx,random.uniform(-2.95,-2.76),z+.14),(random.uniform(.08,.15),.12,.09),random.choice(rock),1)
pipe(-4.52,-3.02,-5.28,.38)
ladder(4.35,-3.09,-5.43,.30)
for yy in (-2.57,2.61):
    for xx in (-4.70,-3.92,-3.14,-2.36,-1.58,-.8,0,.8,1.6,2.4,3.2,4,4.72):
        if yy<0 and -1.6<xx<1.6:continue
        cube('Fence stanchion',(xx,yy,.46),(.062,.065,.63),brass,.012)
    for aa,bb in ((-4.70,-1.70),(1.60,4.72)) if yy<0 else ((-4.70,4.72),):
        for z in (.48,.69):beam('Safety fence',(aa,yy,z),(bb,yy,z),.052,steel)
for k in range(50):
    x=random.uniform(-4.65,4.65);y=random.uniform(-2.54,2.56)
    ico('Surface crushed aggregate',(x,y,.26),(random.uniform(.08,.21),.12,.065),random.choice(rock),1)
hut(-2.70,1.27,.28)
gantry(.15,1.11,.25,1.14)
drill(2.45,.17,.27,.87)
track(-4.37,4.34,-1.79,.27,.72)
cart(-2.37,-1.79,.30,1.,0)
cart(-.96,-1.79,.30,.87,1)
flood(-4.12,-.09,.27);flood(3.43,1.90,.27)
for x,y,s in ((-4.0,1.8,.52),(-3.95,.22,.47),(3.62,-1.76,.63),(3.97,-1.39,.45)):
    cube('Supply crate',(x,y,.27+s*.42),(s,s*.81,s*.84),wood,.035)
    for yy in (-.41,.41):
        for xx in (-.29,.29):
            cube('Crate steel band',(x+xx*s,y+yy*s,.27+s*.42),(.062*s,.045,s*.86),steel,.009)
for x,y in [(3.88,1.26),(4.34,1.16),(4.31,1.71)]:
    cyl('Fuel drum',(x,y,.49),.17,.44,yellow,12)
    for z in (.34,.61):cyl('Drum steel hoop',(x,y,z),.183,.041,steel,12)
for i in range(3):cluster(3.77+(i-1)*.52,.49+i*.20,.28,.40,i)
sapling(-4.18,1.92,.26,.95)
sapling(3.62,2.24,.26,.86)
sapling(4.41,2.00,.24,.63)
for i,(x,y) in enumerate([(-4.45,-2.42),(-4.13,-2.50),(-3.64,-2.42),(-2.92,-2.54),(-1.36,-2.53),(-.6,-2.47),(.47,-2.55),(1.49,-2.54),(2.10,-2.46),(2.74,-2.52),(4.46,-2.4),(-4.51,.88),(-3.87,.74),(-1.50,.24),(.89,2.19),(2.03,1.78),(3.36,.98),(4.48,-.77),(4.44,.45)]):
    flower(x,y,.27,random.uniform(.75,1.20),i%4)
    grass(x+.08,y+.12,.26,.88)
    grass(x-.17,y-.04,.26,1.00)
for k in range(46):
    x=random.uniform(-4.75,4.75);y=random.uniform(-2.7,2.7)
    if -2.29<y<-1.30:continue
    grass(x,y,.255,random.uniform(.74,1.1))
for x,y,s in ((-4.25,-.28,.6),(4.05,-.36,.49),(2.28,1.43,.46)):
    for dx,dy in ((-.12,0),(.14,.11)):
        cyl('Little mushroom stem',(x+dx,y+dy,.32),.036*s,.13,ivory,10)
        ico('Peach mushroom cap',(x+dx,y+dy,.40),(.15*s,.14*s,.085*s),brass,2)
puff(-5.8,5.7,.16,.85);puff(2.5,6.4,1.23,.99);puff(6.6,2.62,.35,.66)
light('Warm midmorning sun',(-4.5,-8.5,12),3100,'fff1d2',(0,0,-2),8)
light('Clear morning rim',(6,4.2,5.6),1550,'d7f4ff',(0,0,-2),7)
light('Overhead fill',(-5,5,7),1300,'e7f2ff',(0,0,-1),8)
light('Front sun bounce',(0,-9,2),1020,'fff4e5',(0,0,-3.5),9)
scene,camera=render_setup((10.4,-20,12),(0,0,-1.83),15.0,1100,910)
bpy.context.view_layer.update()
for v in [(-.30,-3.08,-1.60),(.52,-3.08,-3.23),(.92,-3.08,-4.95),(2.80,-2.05,-4.97)]:
    proj=world_to_camera_view(scene,camera,Vector(v));print('HOTSPOT',round(proj.x*100,1),round((1-proj.y)*100,1),flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender'/'mine.blend'),compress=True)
finish(scene,'mine.webp')
# Transparent inventory sprites. Same palette and machines as the main diorama.
for label,model,origin,s in [
    ('ore-copper',lambda:cluster(0,0,0,1.28,0),(0,0,.16),2.27),
    ('ore-silver',lambda:cluster(0,0,0,1.2,1),(0,0,.36),2.20),
    ('ore-crystal',lambda:cluster(0,0,0,1.2,2),(0,0,.38),2.20),
    ('ore-geode',lambda:cluster(0,0,0,1.2,3),(0,0,.37),2.20),
    ('cart',lambda:cart(0,0,0,1,0),(0,0,.38),2.04),
    ('drill',lambda:drill(0,0,0,1),(.12,0,.54),2.90),
    ('elevator',lambda:gantry(0,0,0,1),(0,0,1.08),3.12),
]:
    reset();model()
    light('Sprite soft key',(-3,-4,6),430,'ffe0b5',(0,0,.45),4.4)
    light('Sprite aqua rim',(4,1,2.8),245,'93e8ff',(0,0,.55),3.3)
    light('Sprite bounce',(1,-4,1.8),110,'c6d6ee',(0,0,.45),3.3)
    scene,_=render_setup((3,-5,3.1),origin,s,256,256,True)
    finish(scene,label+'.webp')
