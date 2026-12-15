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
# Walk-in mines, with one camera-height view for each seam. All geometry is original.
import sys
palettes = [
 ('copper', ['f2974c','d75635','ffbe68','9e513d'], ['ba8266','d3956c','e5a678','bd775e','ecc296'], 'b8dc7a','eed5a3','ffe4af','beeaff','bc9a71'),
 ('silver', ['b9e8ff','72b6d6','f1ffff','7399be'], ['879ec2','a1accb','bec9db','657f9d','c1d9e8'], '94cdd0','c8dce2','d7f0ff','a6e9ff','a4c4d2'),
 ('crystal',['50e9b5','0baf99','c1ffe4','5a9894'], ['5eac9d','71c0ad','87caba','6c9a9f','a6d9cd'], '7dd6ae','a3d8b8','daf6db','7bd9ec','78c5ac'),
 ('geode', ['c590f7','9256d6','f4cfff','7f589d'], ['a595bc','b5a2c9','d4b8db','8d80ab','e2c6e8'], 'c4a4dc','e7c7df','ffe0f5','b5c7ff','baa2cd'),
]
def curve_path(n, coords, bevel, m):
    cu=bpy.data.curves.new(n,'CURVE');cu.dimensions='3D';cu.resolution_u=12;cu.bevel_depth=bevel;cu.bevel_resolution=3
    sp=cu.splines.new('BEZIER');sp.bezier_points.add(len(coords)-1)
    for p,co in zip(sp.bezier_points,coords):
        p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
    ob=bpy.data.objects.new(n,cu);bpy.context.collection.objects.link(ob);ob.data.materials.append(m);return ob
def shallow(n,p,s,m):
    r=ico(n,p,s,m,2);r.rotation_euler=(0,0,random.uniform(-.45,.45));return r
def chunky(n,p,d,m):
    r=ico(n,p,d,m,1)
    r.rotation_euler=(random.uniform(-.19,.19),random.uniform(-.22,.22),random.uniform(-1.3,1.3));return r
def wild_mushrooms(x,y,z,sz,cap):
    for dx,dy,s in ((0,0,1.0),(.25,.08,.54),(-.21,.19,.61)):
        xx=x+dx*sz; yy=y+dy*sz
        cyl('Fungi ivory stem',(xx,yy,z+.20*sz*s),.051*sz*s,.39*sz*s,ivory,12)
        top=shallow('Round mushroom cap',(xx,yy,z+.40*sz*s),(.22*sz*s,.22*sz*s,.13*sz*s),cap)
        for t in range(4):
            a=t*math.tau/4+.2
            shallow('White mushroom spot',(xx+.105*sz*s*math.sin(a),yy+.100*sz*s*math.cos(a),z+.501*sz*s),(.029*sz*s,.035*sz*s,.017*sz*s),ivory)
def big_crystal(x,y,z,w,h,ang,m):
    n='Giant faceted mine seam'
    r0,r1,r2=.8,1,.76
    vertices=[]
    for dz,ring in ((0,r0),(.15*h,r1),(.72*h,r2)):
        vertices.extend((math.cos(i*math.tau/5)*w*ring,math.sin(i*math.tau/5)*w*ring,dz) for i in range(5))
    vertices.append((w*.14,-w*.16,h))
    f=[tuple(reversed(range(5)))]
    for j in (0,5):
        for i in range(5):f.append((i+j,(i+1)%5+j,(i+1)%5+j+5,i+j+5))
    for i in range(5):f.append((i+10,(i+1)%5+10,15))
    ob=primitive(n,(x,y,z),vertices,f,m[0])
    ob.data.materials.append(m[1]);ob.data.materials.append(m[2])
    for q in ob.data.polygons:q.material_index=[0,0,1,1,2,0,0,1,0,2,0,1,0,0,2,1][q.index]
    ob.rotation_euler=ang
    return ob
def slate_rocks(idx, wall, accent):
    # Chunky intentionally layered walls, no square cut edge; all rock envelopes leave the image.
    for side in (-1,1):
        for k in range(13):
            y=-7.0+k*1.63
            xx=side*(4.42+ .45*math.sin(k*.85+idx*.35) + .36*side)
            for j in range(3):
                xc=xx+side*(.52 if j==2 else .0)
                chunky('Rock wall boulder',(xc,y,j*1.38+.55),(1.58+random.random()*.55,1.28+random.random()*.86,1.14+random.random()*.57),wall[(j+k)%len(wall)])
            if k%2==0:
                chunky('Rounded wall foothill',(xx-side*.95,y-.16,.42),(1.00,1.11,.63),wall[(k+2)%len(wall)])
                shallow('Rock moss overhang',(xx-side*.57,y-.21,1.18),(1.00,.76,.14),accent)
    # A true cavern ceiling instead of painted black framing.
    for k in range(12):
        if idx==0 and 5<k<11: continue
        y=-5.4+k*1.4
        for j in range(5):
            x=-4.5+j*2.08
            rise=.60*math.cos((j-2)*.78)
            chunky('Cavern ceiling',(x,y,5.55+rise),(1.60,1.73,1.27),wall[(j+k+1)%len(wall)])
    for k in range(14):
        side=random.choice((-1,1)); y=random.uniform(-7,12)
        x=side*random.uniform(2.6,4.35)
        chunky('Footpath boulders',(x,y,.17),(.69,1.0,.38),wall[k%len(wall)])
def daylight_mouth(idx,wall,turf):
    for x in (-7.6,7.6):
        for y in (16.9,22.0,28.2):
            for j in range(2):
                chunky('Distant mossy hills',(x,y,.8+j*1.13),(4.5,4.8,1.9),[wall[3],wall[4],turf][(j+idx)%3])
    for p in [(-3.2,15.4,1.2),(3.1,17.4,.95),(-4.2,19.1,1.31),(4.1,20.0,.83)]:
        sapling(p[0],p[1],0,p[2])
    if idx:
        for i,(x,y,s) in enumerate(((-2.2,13.3,.52),(2.3,14.4,.65),(-1.8,15.3,.45))):
            big_crystal(x,y,0,s,2.0*s,(.12,-.16,.5),ores[idx])
def support_frame(y,w,h,m):
    for x in (-w,w):
        xx=x*.87
        beam('Honey timber upright',(x,y,0),(xx,y,h),.24,m)
        beam('Cavern brace',(x,y,h-.92),(xx-math.copysign(.64,x),y,h-.02),.155,m)
        for z in (.38,h-.30):
            cyl('Round support fastener',(x*(.96 if z>1 else .995),y-.145,z),.055,.046,steel2,12,(0,1,0))
    beam('Cavern timber lintel',(-w*.91,y,h),(w*.91,y,h),.27,m)
def plamp(x,y,z,paint,glow,power,hue):
    beam('Lantern hook',(x,y,z+.25),(x+.25,y,z+.46),.065,paint)
    cyl('Cupola lantern ring',(x,y,z+.30),.096,.059,paint,10)
    cyl('Small lantern cage',(x,y,z+.11),.122,.273,glow,10)
    for side in (-1,1):
        for depth in (-1,1):
            beam('Lantern brass guard',(x+side*.082,y+depth*.074,z-.04),(x+side*.082,y+depth*.074,z+.27),.026,paint)
    for zz in (-.055,.262):
        cyl('Lantern warm metal rim',(x,y,z+zz),.154,.071,paint,10)
    light('Lantern glow',(x,y,z+.01),power,hue,size=.18)
def xrail(y,stage):
    return -1.08+math.sin(y*.18+stage*.18)*.78+.043*(y+1)
def run_rail(idx,steel2,wood):
    for rail in (-.44,.44):
        coords=[(xrail(y,idx)+rail,y,.138) for y in range(-9,27,2)]
        curve_path('Long curved blue steel rail',coords,.052,steel2)
    for k in range(81):
        y=-8.0+k*.45
        x=xrail(y,idx)
        sleeper=cube('Bent path railway timber',(x,y,.047),(1.22,.20,.093),wood,.035)
        sleeper.rotation_euler[2]=-math.atan2(xrail(y+.10,idx)-x,.10)
def environment(idx):
    reset();random.seed(467+idx*37)
    key,orecol,wallcol,turfcol,floorcol,keycol,fillcol,timbercol=palettes[idx]
    wall=[mat(key+' rock terrace '+str(q),c,0,.68) for q,c in enumerate(wallcol)]
    turf=mat(key+' moss patches',turfcol,0,.81)
    sand=mat(key+' path',floorcol,0,.86)
    tim=mat(key+' aperture timber',timbercol,0,.74)
    gl=mat(key+' lantern glow','ffe0a2' if idx<2 else 'b2ffd9' if idx==2 else 'ffd2ef',0,.52,1.1)
    gem=[mat(key+' exceptional seam '+str(q),c,.13 if q<3 else 0,.24 if q<3 else .66,.12 if q in (0,2) else 0) for q,c in enumerate(orecol)]
    sky=mat(key+' funny sky backdrop',fillcol,0,.98,.44)
    cube('Infinite mining valley floor',(0,14,-.27),(70,105,.51),sand,.18)
    cube('Atmospheric distant blue backdrop',(0,36,14),(120,.55,54),sky,0)
    slate_rocks(idx,wall,turf)
    daylight_mouth(idx,wall,turf)
    # Evergreen embankments just beyond the mine, or glowing mushrooms in deeper stages.
    for k in range(66):
        y=random.uniform(-5.3,20)
        sd=random.choice((-1,1)); x=sd*random.uniform(1.70,4.18)
        if abs(x-xrail(y,idx)) < .83 or (.4 < x < 2.8 and .6<y<5.4):continue
        s=random.uniform(.21,.57)
        shallow('Velvety moss islands',(x,y,.045),(s,s*.73,.071),turf)
        if idx==0 or k%2==0:grass(x+.10,y,.085,random.uniform(.70,1.27))
        if k%3==0:flower(x-.12,y+.03,.07,random.uniform(.81,1.70),(idx+k)%4)
    for x,y,s in [(-2.71,-2.62,1.28),(2.70,-2.26,1.37),(-2.83,6.6,1.06),(2.45,7.28,1.35),(1.58,-5.1,.95)]:
        wild_mushrooms(x,y,0,s,petals[[1,0,2,3][idx]])
    for y,h in ((-3.02,4.75),(6.75,4.42),(11.3,4.10)):
        support_frame(y,3.55,h,tim)
    run_rail(idx,steel2,tim)
    xc=.70+(idx%2)*.25
    yc=2.85+(idx%3)*.10
    for k in range(12):
        a=k*2.399
        r=(.35+.078*k)
        x=xc+math.cos(a)*r; y=yc+math.sin(a)*r*.77
        chunky('Mineral outcrop terraced footing',(x,y,.24+random.random()*.15),(.55,.53,.42),gem[3] if k%3 else wall[3])
    if idx==0:
        for k in range(15):
            a=k*2.399
            r=(.23+.055*k)
            x=xc+math.sin(a)*r;y=yc+math.cos(a)*r*.90
            z=.43+1.26*max(0,1-r*1.02)+.18*math.sin(k)
            rr=random.uniform(.27,.53)
            chunky('Copper boulder',(x,y,z),(rr,rr*.83,rr*.78),gem[k%3])
        big_crystal(xc-.69,yc-.45,.55,.31,1.0,(-.13,-.37,.81),gem)
        big_crystal(xc+.58,yc-.01,.55,.34,1.07,(-.24,.39,.2),gem)
    else:
        for i,(dx,dy,w,h,lean,dip) in enumerate(((0,.00,.66,2.70,.15,-.17),(-.63,-.22,.38,1.84,-.35,.17),(.63,.06,.47,1.99,.40,.11),(-.1,-.60,.36,1.20,.21,.56),(.38,.57,.30,1.73,.30,-.69),(-.41,.63,.36,1.67,-.19,-.66),(.77,-.44,.25,.83,.72,.28))):
            big_crystal(xc+dx,yc+dy,.25,w,h,(dip,lean,.37+i*.66),gem)
    light('Soft mineral glow',(xc-.25,yc-.6,1.16),19 if idx==0 else 52,orecol[0],size=.50)
    # Smaller mineral traces on both sides, & a usable feeling path.
    for x,y,z,s in [(-2.9,1.5,.51,.44),(2.8,.7,.27,.39),(2.75,5.5,.41,.58),(-2.14,8.48,.21,.48)]:
        cluster(x,y,z,s,idx)
    for i in range(45):
        y=random.uniform(-7,15);x=random.uniform(-3.20,3.40)
        if abs(xrail(y,idx)-x)<.55:continue
        chunky('Tiny scattered ore tailings',(x,y,.029),(.12,.10,.079),gem[3] if i%4==0 else random.choice(wall))
    for i,(x,y,z) in enumerate(((-2.74,-.45,2.52),(2.87,4.33,2.52),(-2.38,8.89,2.74))):
        plamp(x,y,z,brass,gl,81 if i==0 else 62,keycol)
    cy=.58
    objstart=set(bpy.data.objects)
    cart(xrail(cy,idx),cy,.13,1.04,idx)
    # Pivot the cart so its wheels stay perpendicular to the lengthwise track.
    from mathutils import Matrix
    pivot=Vector((xrail(cy,idx),cy,.13))
    T=Matrix.Translation(pivot) @ Matrix.Rotation(math.pi/2,4,'Z') @ Matrix.Translation(-pivot)
    bpy.context.view_layer.update()
    for o in set(bpy.data.objects)-objstart: o.matrix_world=T@o.matrix_world
    for x,y,r in ((-2.60,.85,.39),(-2.7,.1,.33),(2.62,-1.23,.33)):
        cube('Small stonemason crate',(x,y,r*.58),(r*1.6,r*1.4,r*1.16),tim,.043)
        for side in (-1,1):
            cube('Crate mint band',(x+side*r*.50,y-r*.71,r*.58),(.056,.035,r*1.15),teal,.010)
    if idx==0:
        grass(-1.85,4.0,0,1.34);sapling(3.43,10.05,0,.73)
    light('Broad front skylight',(-1.9,-6.8,4.74),1750,keycol,(0,3.9,0.9),8.6)
    light('Warm reflected sky',(2.75,-.98,3.8),440,'fff2d6',(0,3.2,.25),5.)
    light('Pastel entrance light',(-1.20,12.7,5.7),1020,fillcol,(0,4,.8),5.2)
    light('Overhead chamber bounce',(-2.71,4.27,5.05),585,keycol,(.5,2.95,1.0),4.4)
    light('Far daylight in open valley',(-4.1,14.0,9.5),3450,'eaf8ff',(0,18,0),9.2)
    scene,cam=render_setup((0.05,-10.65,3.85),(0,3.2,1.48),14.5,864,1248)
    cam.data.type='PERSP';cam.data.lens=37;cam.data.sensor_fit='VERTICAL';cam.data.sensor_height=32
    scene.view_settings.exposure=-.08
    scene.cycles.samples=21
    scene.cycles.adaptive_threshold=.055
    bg=scene.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(*hexcol(fillcol),1);bg.inputs[1].default_value=.40
    bpy.context.view_layer.update()
    p=world_to_camera_view(scene,cam,Vector((xc,yc,1.35)))
    print('SEAM HOTSPOT', key,round(p.x*100,1),round((1-p.y)*100,1),flush=True)
    file='mine-'+key+'.webp'
    if idx==0:bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender'/'mine-explorable.blend'),compress=True)
    finish(scene,file)
if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for idx in ([int(c) for c in args] if args else range(len(palettes))):environment(idx)
