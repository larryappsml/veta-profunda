"""Original Veta Profunda game meshes. blender -b -t 4 -P blender/render_valley_models.py"""
import bpy, math, random, json
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1]
random.seed(123)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
d={}
def color(name,h):
    m=bpy.data.materials.new(name)
    rgb=tuple(int(h[i:i+2],16)/255 for i in (0,2,4));d[m.name]=rgb
    def linear(c):return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
    m.diffuse_color=(*(linear(c) for c in rgb),1)
    return m
dirt=color('Warm umber','8f5c46');sand=color('Warm sandstone','d89b6d');dune=color('Pale sand','f0c992')
tan=color('Sandstone orange','ba7851');copper=color('Copper base','b76541');rust=color('Garnet shadow','934833')
slate=color('Weathered slate','687e90');ice=color('Silver steel','bcdce6');white=color('Ivory enamel','fff4d5')
wood=color('Light honey pine','ae7446');bark=color('Dark cherry bark','845839')
coal=color('Soft indigo iron','38465c');rubber=color('Warm graphite','4b4c5a')
green=color('Leaf green','6cae56');sage=color('Sage blue-green','438d6f');lime=color('New green foliage','a2cb62')
mint=color('Fresh mint leaf','88cda0')
teal=color('Turquoise enamel','33a896');blue=color('Blue sky trim','5ca9bc');darkglass=color('Blue cabin glass','335d77')
glass=color('Daylight sky glass','91d0de');glint=color('Highlight glass','dcf8ef');orange=color('Warm coral enamel','e87f58')
amber=color('Marigold yellow steel','ffd05e');golden=color('Light gold steel','ffe596')
pink=color('Blushing pink','f08da6');lilac=color('Lavender flower','bd90d8')
mineral=[
 [copper,color('Copper flashing','f58d4e'),color('Copper lit','ffa368'),color('Copper shadow','d36943')],
 [slate,color('Silver flashing','a5d6e8'),color('Silver lit','effcff'),color('Silver shadow','83abc4')],
 [tan,color('Gold flashing','efb343'),color('Gold lit','ffe079'),color('Gold shadow','cf8f29')],
 [color('Green host rock','478578'),color('Crystal flashing','5adabc'),color('Crystal lit','bcf8d7'),color('Crystal shadow','249e93')],
 [color('Geode host rock','776093'),color('Amethyst flashing','b085e7'),color('Amethyst lit','efc9ff'),color('Amethyst shadow','8151bf')],
]
group=None
def obj(name,verts,faces,m,loc=(0,0,0)):
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    o=bpy.data.objects.new(name,mesh);group.objects.link(o);o.location=loc
    for mm in m if isinstance(m,list) else [m]:mesh.materials.append(mm)
    return o
def cube(n,p,dims,m,ang=0):
    x,y,z=(v*.5 for v in dims)
    v=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    o=obj(n,v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,p)
    o.rotation_euler[2]=ang;return o
def beam(n,a,b,w,m,depth=None):
    a,b=Vector(a),Vector(b)
    o=cube(n,(a+b)*.5,(w,depth or w,(a-b).length),m)
    o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return o
def rings(n,p,y_w,h,radii,m,sides=8,axis=None,phase=0):
    v=[(math.cos(i*math.tau/sides+phase)*rr, math.sin(i*math.tau/sides+phase)*rr*y_w,z*h) for z,rr in radii for i in range(sides)]
    f=[tuple(reversed(range(sides)))]
    for j in range(len(radii)-1):
        for i in range(sides):
            a=j*sides; ni=(i+1)%sides
            f.append((i+a,ni+a,ni+a+sides,i+a+sides))
    f.append(tuple(range((len(radii)-1)*sides,len(radii)*sides)))
    o=obj(n,v,f,m,p)
    if axis:o.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler()
    return o
def cyl(n,p,r,dh,m,axis=None,side=8):
    return rings(n,p,1,dh,[(-.5,r),(.5,r)],m,side,axis)
def lump(n,p,dims,m,asy=.17):
    # A tapered irregular stone, with triangulated caps/slope and stable material flecks.
    v=[(0,0,-.52)]
    for j,(z,s) in enumerate(((-.29,.85),(.08,1.0),(.46,.69))):
        for k in range(6):
            a=(k+.32*j)*math.tau/6; rr=1+random.uniform(-asy,asy)
            v.append((math.cos(a)*s*rr,math.sin(a)*s*rr,z+random.uniform(-.10,.10)))
    v.append((.17,-.12,.55))
    f=[]
    for i in range(6):
        ni=(i+1)%6; f.extend([(0,ni+1,i+1),(13+i,13+ni,19)])
        for k in range(2):
            a=1+k*6;f.extend([(a+i,a+ni,a+ni+6),(a+i,a+ni+6,a+i+6)])
    v=[tuple(a*b for a,b in zip(w,dims)) for w in v]
    o=obj(n,v,f,m,p)
    if isinstance(m,list):
        for q in o.data.polygons:q.material_index=random.choices(range(len(m)),weights=[6]+[1]*(len(m)-1))[0]
    return o
def spike(n,p,rr,h,m,lean,back,turn=0):
    o=rings(n,p,1,h,[(0,rr*.84),(.17,rr),(.75,rr*.73),(.99,rr*.055)],m,5,phase=turn)
    o.rotation_euler=(back,lean,0)
    for q in o.data.polygons:q.material_index=(q.index%5 if q.index<10 else q.index+1)%len(m)
    return o
def pebble():
    lump('Main rounded stone',(0,0,.165),(.37,.26,.38),[slate,ice,tan])
    lump('Small sandstone stone',(.30,-.13,.061),(.14,.125,.165),[tan,sand])
    lump('Small cool stone',(-.28,.13,.076),(.15,.16,.17),[slate,tan])
def ore(i):
    base,a,b,c=mineral[i]
    lump('Heavy bedrock',(0,0,.31),(.62,.49,.61),[base,base,sand if i<3 else c])
    lump('Small bank left',(-.35,.04,.143),(.30,.27,.27),[base,sand if i<3 else c])
    lump('Small bank right',(.45,.03,.13),(.23,.24,.25),[base,c])
    if i==0:
        for x,y,z,w in ((0,0,.60,.27),(-.23,-.25,.48,.21),(.31,-.27,.46,.20),(.29,.19,.52,.24),(-.16,.22,.52,.21),(.06,-.4,.28,.16)):
            lump('Coral copper nodule',(x,y,z),(w,w*.93,w*1.65),[a,b,c])
    elif i==1:
        for k,(x,y,z,w,h) in enumerate(((-.14,-.17,.43,.20,.63),(.15,.11,.44,.22,.68),(.29,-.20,.38,.16,.43),(-.38,.13,.38,.14,.53),(.02,.31,.39,.19,.43))):
            spike('Silver upright frost wedge',(x,y,z),w,h,[a,b,c],.17*(k-2),-.19,k*.8)
    elif i==2:
        for k,(x,y,z,w) in enumerate(((.04,.03,.69,.27),(-.24,-.25,.46,.22),(.25,-.2,.43,.20),(.28,.15,.57,.17),(-.15,.22,.53,.17),(.03,-.33,.29,.15))):
            ob=lump('Golden crystal nugget',(x,y,z),(w,w*1.13,w*1.6),[a,b,c],.08)
            ob.rotation_euler=(.1*k,.09*k,k*.87)
    elif i==3:
        for k,(x,y,z,w,h) in enumerate(((-.16,.02,.47,.21,.94),(.13,.14,.44,.23,1.09),(.32,-.18,.34,.17,.74),(-.31,-.13,.38,.18,.83),(-.06,-.24,.42,.18,.65))):
            spike('Sea-glass green gemstone',(x,y,z),w,h,[a,b,c],.26*(k-2),.16*(k%3-1),k*.52)
    else:
        for k,(x,y,z,w,h) in enumerate(((0,.05,.40,.25,1.0),(-.28,.03,.35,.19,.81),(.27,.12,.42,.19,.75),(.23,-.24,.33,.15,.58),(-.16,-.28,.33,.14,.54),(-.13,.35,.32,.13,.66))):
            spike('Lavender amethyst tall geode',(x,y,z),w,h,[a,b,c],.25*(k%3-1),-.28*(k%2-.5),k*.8)
def pine():
    rings('Exposed pine trunk',(0,0,0),1,1.62,[(0,.21),(.09,.17),(1,.10)],bark,7)
    for k,(z,r,h,m) in enumerate(((.63,1.1,1.48,[sage,green]),(1.30,.90,1.57,[green,sage]),(1.99,.65,1.48,[green,lime]),(2.62,.45,1.43,[lime,green]))):
        o=rings('Layered conifer canopy',(0,0,z),.89,h,[(0,r*.58),(.12,r),(.32,r*.84),(1,.038)],m,7,phase=k*.27)
        for q in o.data.polygons:q.material_index=int(q.index in (2,3,9,10,11,15,16))
def tree():
    beam('Tree trunk base',(0,0,.03),(-.1,.04,1.80),.25,bark)
    beam('Tree trunk bend',(-.1,.04,1.76),(.04,.08,2.38),.19,wood)
    beam('First arched branch',(-.08,.04,1.42),(-.70,-.06,2.08),.17,wood)
    beam('Second arched branch',(-.08,.04,1.54),(.61,.10,2.10),.17,bark)
    for k,(x,y,z,u) in enumerate(((-.48,-.05,2.43,.68),(.49,.08,2.46,.72),(.08,.30,2.59,.78),(-.23,-.27,2.81,.69),(.18,.05,3.10,.70),(.65,-.04,2.69,.49))):
        lump('Rounded broadleaf canopy',(x,y,z),(u,u*.87,u),[green,lime,mint,sage],.09)
    for k,(x,y,z) in enumerate(((-.65,-.32,2.41),(-.27,-.55,2.74),(.49,-.40,2.43),(.80,-.21,2.65),(.12,-.46,2.83))):
        lump('Apricot fruit',(x,y,z),(.095,.088,.14),[orange,amber])
def octa(n,p,hx,hy,hz,m):
    v=[(hx,0,0),(0,hy,0),(-hx,0,0),(0,-hy,0),(0,0,hz),(0,0,-hz)]
    f=[(i,(i+1)%4,4) for i in range(4)]+[((i+1)%4,i,5) for i in range(4)]
    return obj(n,v,f,m,p)
def flower():
    for k,(x,y,s) in enumerate(((0,0,1.0),(-.16,.035,.68),(.15,.085,.85))):
        beam('Flower stalk',(x,y,0),(x+.018,y,.43*s),.029*s,green)
        f=x+.018
        octa('Stem leaf',(x+.052,y,.18*s),.074*s,.029*s,.034*s,green)
        for i in range(5):
            a=i*math.tau/5
            octa('Soft petal',(f+math.cos(a)*.075*s,y+math.sin(a)*.075*s,.435*s),.062*s,.060*s,.034*s,pink if k%2==0 else lilac)
        cyl('Pollen',(f,y,.449*s),.052*s,.057*s,golden,side=7)
def grass():
    for k in range(8):
        a=k*2.39;r=(k%3)*.10;x=math.cos(a)*r;y=math.sin(a)*r
        h=random.uniform(.14,.33);dx=math.cos(a)*h*.41;dy=math.sin(a)*h*.41
        m=green if k%3==0 else sage if k%3==1 else lime
        o=obj('Bent meadow blade',[(x-.042,y,0),(x+.042,y,0),(x+dx*.5+.027,y+dy*.5,h*.6),(x+dx,y+dy,h),(x+dx*.5-.027,y+dy*.5,h*.6),(x+dx*.5,y+dy*.5+.027,h*.58)],[(0,1,5),(0,5,4),(1,2,5),(4,5,3),(5,2,3),(3,2,1,0,4)],m)
def roof(n,x,y,z,w,dep,h,m):
    v=[(-w/2,-dep/2,0),(w/2,-dep/2,0),(0,-dep/2,h),(-w/2,dep/2,0),(w/2,dep/2,0),(0,dep/2,h)]
    return obj(n,v,[(0,1,2),(5,4,3),(3,4,1,0),(4,5,2,1),(5,3,0,2)],m,(x,y,z))
def porchwindow(x,y,z,w,h):
    cube('Wall window cream frame',(x,y,z),(w+.11,.13,h+.11),white)
    cube('Blue glass window',(x,y-.076,z),(w,.029,h),glass)
    cube('Window sunshine diagonal',(x,y-.097,z),(.059,.026,h*.72),glint)
    cube('Window middle muntin',(x,y-.109,z),(w,.047,.045),white)
    cube('Window sill',(x,y-.118,z-h*.54),(w+.26,.25,.082),dune)
def headquarters():
    cube('Masonry foundation',(0,0,.16),(7.7,4.9,.31),tan)
    cube('Cream lower headquarters',(0,.10,1.52),(6.73,3.96,2.74),dune)
    cube('Turquoise wood cladding',(0,.10,2.49),(6.79,4.02,.92),teal)
    for j in range(5):
        z=.53+j*.42
        cube('Horizontal panel seam board',(0,-1.89,z),(6.72,.065,.029),sand)
    for x in (-3.15,-1.35,1.35,3.15):
        cube('Ivory front framing timber',(x,-1.95,1.52),(.18,.16,2.72),white)
    roof('Coral gabled cedar roof',0,.08,2.94,7.36,4.61,1.53,orange)
    for k in range(11):
        y=-2.15+.445*k
        for sign in (-1,1):
            beam('Cream raised roof standing seam',(0,y,4.52),(sign*3.69,y,2.98),.047,white)
    for y in (-2.25,2.41):
        for sign in (-1,1):beam('Timber gable edge',(0,y,4.51),(sign*3.70,y,2.97),.111,white)
    cube('Tall chimney',(2.31,.91,4.0),(.64,.66,1.70),tan)
    cube('Cream chimney crown',(2.31,.91,4.89),(.80,.79,.18),white)
    cube('Cream entry surround',(0,-1.97,1.19),(1.29,.13,1.88),white)
    cube('Teal double door',(0,-2.047,1.18),(1.13,.09,1.70),teal)
    cube('Door separation',(0,-2.10,1.18),(.024,.037,1.69),darkglass)
    for dx in (-.28,.28):
        cube('Door daylight glass',(dx,-2.11,1.55),(.39,.035,.63),glass)
        cyl('Door knob',(dx*.54,-2.16,1.01),.050,.071,amber,(0,1,0))
    for x in (-2.27,2.27):
        porchwindow(x,-1.98,1.73,1.19,.93)
        cube('Colored planter',(x,-2.20,1.17),(1.08,.29,.22),orange)
        for k in range(5):
            x1=x+(k-2)*.185
            lump('Planter trailing greens',(x1,-2.24,1.31),(.13,.10,.18),[green,lime])
    for sign in (-1,1):
        for y in (-.83,.87):
            cube('Side window cream frame',(sign*3.374,y,1.84),(.14,.95,.94),white)
            cube('Side skylight',(sign*3.455,y,1.84),(.036,.83,.83),glass)
            cube('Side window rail',(sign*3.48,y,1.85),(.046,.83,.042),white)
    cube('Front porch foundation',(0,-2.72,.27),(3.36,1.54,.32),wood)
    cube('Sweeping entry stair upper',(0,-3.36,.18),(2.14,.43,.30),sand)
    cube('Sweeping entry stair lower',(0,-3.58,.093),(2.25,.34,.17),dune)
    for x in (-1.46,1.46):
        beam('Porch deep teal post',(x,-3.07,.40),(x,-3.07,2.67),.15,teal)
    for y,z in ((-2.28,2.89),(-3.17,2.68)):
        cube('Bright horizontal porch trim',(0,y,z),(3.37,.13,.125),white)
    a=cube('Green overdoor awning',(0,-2.75,2.82),(3.35,.97,.105),teal);a.rotation_euler[0]=.23
    cube('Large ivory mine crest plaque',(0,-2.29,3.35),(1.37,.13,.63),white)
    cube('Turquoise mine plaque inset',(0,-2.37,3.35),(1.23,.035,.48),teal)
    beam('Badge gold pick shaft',(-.23,-2.40,3.20),(.24,-2.40,3.51),.056,white)
    beam('Badge silver pick shaft',(.23,-2.40,3.20),(-.24,-2.40,3.51),.056,golden)
    for dx in (-1,1):
        beam('Badge pick tip',(dx*.36,-2.40,3.44),(dx*.20,-2.40,3.54),.055,white)
    beam('Roof flagpole',(0,-.65,4.48),(0,-.65,5.39),.057,ice)
    obj('Small teal roof pennant',[(0,0,0),(.67,0,-.16),(0,0,-.34),(0,.045,0),(.67,.045,-.16),(0,.045,-.34)],[(0,2,1),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)],teal,(0,-.66,5.35))
def robot():
    cube('Robot ivory belly',(0,0,.78),(.66,.44,.49),white)
    cube('Robot turquoise shoulders',(0,0,.99),(.78,.44,.18),teal)
    cube('Robot orange belt',(0,0,.58),(.67,.46,.12),orange)
    cube('Cozy miner robot head',(0,0,1.20),(.70,.47,.39),teal)
    cube('Face display',(0,-.245,1.18),(.55,.059,.251),darkglass)
    for x in (-.122,.122):
        cyl('Robot lit friendly eyes',(x,-.278,1.21),.056,.03,glint,(0,1,0),8)
        cube('Robot dimple',(x*1.63,-.286,1.13),(.048,.019,.022),pink)
    cube('Tiny robot smile',(0,-.286,1.145),(.084,.022,.021),white)
    cyl('Miners cap brim',(0,-.013,1.415),.389,.102,amber,side=10)
    rings('Robot golden dome',(0,0,1.43),.88,.18,[(0,.32),(.68,.30),(1,.19)],amber,10)
    cube('Little helmet lamp',(0,-.375,1.429),(.17,.082,.14),white)
    for s in (-1,1):
        x=s*.20
        cube('Robot walking boot',(x,-.043,.105),(.22,.37,.21),coal)
        cube('Robot ankle piston',(x,0,.34),(.13,.19,.32),ice)
        beam('Robot upper arm',(s*.33,0,.97),(s*.50,-.04,.72),.13,orange)
        beam('Robot lower arm',(s*.50,-.04,.72),(s*.52,-.14,.61),.129,ice)
        cube('Robot mitt',(s*.52,-.15,.56),(.17,.16,.16),teal)
    cube('Contrasting battery box',(0,.282,.81),(.42,.17,.41),orange)
def handle(h=.94, tilt=.14):
    beam('Oak haft',(-tilt,0,.10),(tilt,0,h),.086,wood)
    beam('Honey rubber grip',(-tilt*1.04,0,.02),(-tilt*.3,0,.40),.125,coal)
    for j in range(3):
        z=.10+j*.115
        x=-tilt+((z-.10)/(h-.10))*2*tilt
        cyl('Grip compression stripe',(x,0,z),.073,.028,teal,side=8)
def hammer():
    handle(.93)
    cube('Hammer steel body',(.16,0,.941),(.53,.235,.22),slate)
    cyl('Hammer striking face',(-.11,0,.941),.155,.109,ice,(1,0,0),8)
    cube('Hammer brass body seal',(.175,0,.943),(.109,.251,.235),amber)
    beam('Hammer claw top',(.34,0,.959),(.48,0,.925),.10,slate)
    beam('Hammer claw bottom',(.47,0,.926),(.49,0,.869),.059,darkglass)
def pickaxe():
    handle(.95,.12)
    cube('Pickaxe steel collar',(.127,0,.945),(.18,.154,.16),slate)
    for sign in (-1,1):
        pts=[(.13,0,.98),(.13+sign*.25,0,.985),(.13+sign*.43,0,.89),(.13+sign*.55,0,.77)]
        for i,w in enumerate((.143,.106,.045)):beam('Hammered tapered pickaxe blade',pts[i],pts[i+1],w,ice if i==2 else slate)
    cube('Brass tool collar',(.12,0,.867),(.14,.138,.07),amber)
def drill():
    a=cube('Hand drill thick grip',(-.16,0,.225),(.20,.20,.39),coal);a.rotation_euler[1]=.20
    cube('Drill battery base',(-.24,0,.085),(.36,.27,.17),teal)
    cube('Gold gearbox shell',(-.10,0,.512),(.68,.31,.36),amber)
    cube('Vent back rubber',(-.43,0,.508),(.14,.33,.32),coal)
    for z in (.425,.49,.556):
        cube('Side vent horizontal grille',(-.24,-.169,z),(.21,.037,.023),coal)
    cyl('Chuck base',(.278,0,.511),.164,.16,coal,(1,0,0),8)
    cyl('Chuck bright edge',(.367,0,.511),.132,.063,ice,(1,0,0),8)
    cyl('Silvery drill bit',(.548,0,.511),.056,.32,ice,(1,0,0),8)
    for k in range(4):cyl('Silvery flute',(.45+.074*k,0,.511),.081,.030,slate,(1,.56*(-1)**k,0),7)
    cube('Drill trigger',(-.016,0,.32),(.07,.12,.14),orange)
def excavator():
    for sign in (-1,1):
        y=sign*.51
        cube('Rubber excavator tread',(-.32,y,.235),(1.71,.32,.47),rubber)
        for i in range(5):
            x=-.94+i*.31
            cyl('Rugged track hub',(x,y+sign*.176,.25),.155,.081,slate,(0,1,0),6)
            cyl('Track orange central rivet',(x,y+sign*.224,.25),.068,.022,amber,(0,1,0),6)
        for i in range(8):
            cube('Tread raised runner',(-1+i*.192,y,.47),(.074,.36,.046),coal)
    cyl('Rotating foundation',(-.32,0,.554),.64,.18,slate,side=10)
    cube('Gold excavator motor cowling',(-.76,0,.833),(.69,1.02,.46),amber)
    cube('Cab glazed centre',(-.24,0,1.21),(.63,.75,.70),glass)
    cube('Cab gold rooftop',(-.24,0,1.60),(.75,.83,.12),amber)
    for y in (-.40,.40):
        for x in (-.56,.075):
            beam('Cab gold frame',(x,y,.85),(x,y,1.59),.075,amber)
    for y in (-.41,.41):
        cube('Cab window dark tint',(-.315,y,1.12),(.28,.028,.37),darkglass)
    beam('Excavator raised boom',(.05,0,.83),(.81,0,2.01),.268,amber)
    beam('Excavator outer stick',(.81,0,2.01),(1.54,0,1.23),.204,orange)
    beam('Silver hydraulic pistons',(.21,-.19,1.06),(.87,-.19,1.79),.078,ice)
    beam('Tipped bucket link',(1.54,0,1.23),(1.62,0,.82),.14,slate)
    cube('Bucket big orange scoop',(1.63,0,.56),(.51,.68,.39),orange)
    for y in (-.22,0,.22):
        cube('Three steel digging teeth',(1.87,y,.398),(.22,.109,.10),slate)
    cyl('Excavator beacon',(-.45,0,1.724),.098,.124,orange,side=8)
def laser():
    for x in (-.37,.37):
        cube('Laser rubber mount',(x,0,.13),(.25,.68,.26),coal)
        cube('Laser stabiliser',(x,0,.252),(.25,.55,.09),teal)
    cyl('Turntable circular plinth',(0,0,.35),.38,.17,slate,side=10)
    cube('Teal optic controller',(0,0,.65),(.56,.51,.51),teal)
    cube('Cream laser housing',(0,0,.92),(.74,.49,.40),white)
    cyl('Jewel lens nozzle',(.48,0,.92),.183,.23,teal,(1,0,0),10)
    cyl('Pink energy lens',(.603,0,.92),.138,.075,pink,(1,0,0),10)
    cyl('Cream aperture collar',(.604,0,.92),.102,.080,white,(1,0,0),8)
    cyl('Gleaming inner optic',(.646,0,.92),.081,.035,glint,(1,0,0),8)
    for z in (.56,.64,.72):
        cube('Laser meter glowing stripe',(-.11,-.26,z),(.19,.035,.029),pink)
    cube('Emergency amber button',(-.18,0,1.17),(.105,.11,.113),amber)
models=[('pebble',pebble),('copper',lambda:ore(0)),('silver',lambda:ore(1)),('gold',lambda:ore(2)),('crystal',lambda:ore(3)),('geode',lambda:ore(4)),('pine',pine),('tree',tree),('flower',flower),('grass',grass),('headquarters',headquarters),('robot',robot),('hammer',hammer),('pickaxe',pickaxe),('drill',drill),('excavator',excavator),('laser',laser)]
def gamecoords(v):return (v.x,v.z,-v.y)
def quant(v,places=2):
    q=round(v,places)
    return int(q) if q==int(q) else q
data={}
for index,(key,fn) in enumerate(models):
    group=bpy.data.collections.new(key.title());scene.collection.children.link(group)
    fn();bpy.context.view_layer.update()
    verts=[];norms=[];cols=[]
    for o in group.objects:
        mesh=o.data; mesh.calc_loop_triangles()
        tf=o.matrix_world
        nf=tf.to_3x3().inverted_safe().transposed()
        for tri in mesh.loop_triangles:
            rgb=d[mesh.materials[tri.material_index].name]
            n=gamecoords((nf@tri.normal).normalized())
            for i in tri.vertices:
                verts.extend(gamecoords(tf@mesh.vertices[i].co))
                norms.extend(quant(p,2) for p in n)
                cols.extend(quant(p,2) for p in rgb)
    x,y,z=verts[0::3],verts[1::3],verts[2::3]
    foot=min(y);cx=(max(x)+min(x))*.5;cz=(max(z)+min(z))*.5
    vv=[quant(v-[cx,foot,cz][i%3]) for i,v in enumerate(verts)]
    pos_out=[];color_out=[];normal_out=[]
    for q in range(0,len(vv),9):
        xyz=vv[q:q+9]
        a,b,c=(Vector(xyz[j:j+3]) for j in (0,3,6))
        cross=(b-a).cross(c-a)
        if cross.length < .00001:continue
        if cross.dot(Vector(norms[q:q+3]))<0:
            xyz=xyz[:3]+xyz[6:9]+xyz[3:6]
        pos_out.extend(xyz); color_out.extend(cols[q:q+9]);normal_out.extend(norms[q:q+9])
    data[key]={'positions':pos_out,'colors':color_out,'normals':normal_out}
    print('MODEL',key,len(pos_out)//9,'triangles',tuple(quant(max(q)-min(q),2) for q in (x,y,z)),flush=True)
    for o in group.objects:
        o.location.x += (index%5)*10
        o.location.y += (index//5)*8
assets=ROOT/'assets';assets.mkdir(exist_ok=True)
(assets/'valley-models.json').write_text(json.dumps(data,separators=(',',':'),allow_nan=False))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender'/'valley-models.blend'),compress=True)
