"""Original Veta Profunda mining-camp kits. blender -b -t 4 -P blender/render_camp_models.py"""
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
def roof(n,x,y,z,w,dep,h,m):
    v=[(-w/2,-dep/2,0),(w/2,-dep/2,0),(0,-dep/2,h),(-w/2,dep/2,0),(w/2,dep/2,0),(0,dep/2,h)]
    return obj(n,v,[(0,1,2),(5,4,3),(3,4,1,0),(4,5,2,1),(5,3,0,2)],m,(x,y,z))
def porchwindow(x,y,z,w,h):
    cube('Wall window cream frame',(x,y,z),(w+.11,.13,h+.11),white)
    cube('Blue glass window',(x,y-.076,z),(w,.029,h),glass)
    cube('Window sunshine diagonal',(x,y-.097,z),(.059,.026,h*.72),glint)
    cube('Window middle muntin',(x,y-.109,z),(w,.047,.045),white)
    cube('Window sill',(x,y-.118,z-h*.54),(w+.26,.25,.082),dune)
def foundation(n,w,d,z=.18,m=slate):
    cube(n,(0,0,z*.5),(w,d,z),m)
def bolt(n,p,r=.027,axis=(0,1,0),m=ice):
    cyl(n,p,r,.029,m,axis,6)
def lamp(x,y,z,axis=(0,1,0)):
    cyl('Lamp case',(x,y,z),.106,.094,coal,axis,8)
    cyl('Cream lamp',(x,y-.048,z),.076,.023,golden,axis,8)
def fence():
    for x in (-1.10,1.10):
        cube('Common slim oak fence post',(x,0,.50),(.20,.24,1.0),wood)
        roof('Cream-tipped post bevel',x,0,1.0,.191,.23,.10,sand)
        for z in (.38,.75):
            bolt('Fence iron pin',(x,-.140,z),.028,(0,1,0),coal)
    for z in (.37,.73):
        cube('Long fence rail',(0,-.015,z),(2.12,.14,.133),sand)
def gate():
    for x in (-1.11,1.11):
        cube('Large camp gate pillar',(x,0,1.138),(.24,.32,2.276),wood)
        cube('Gate stone plinth',(x,0,.128),(.38,.48,.256),slate)
        for z in (.37,1.91):
            bolt('Camp gate pin',(x,-.176,z),.034)
    cube('Camp gateway horizontal cap',(0,0,2.282),(2.53,.37,.193),wood)
    beam('Left gate diagonal',(-1.11,0,1.76),(-.47,0,2.264),.122,wood)
    beam('Right gate diagonal',(1.11,0,1.76),(.47,0,2.264),.122,wood)
    cube('Teal hand-painted camp sign',(0,-.194,2.32),(1.24,.088,.39),teal)
    beam('Mine emblem handle',(-.18,-.249,2.21),(.18,-.249,2.43),.046,white)
    beam('Mine emblem head',(.061,-.249,2.447),(.237,-.249,2.358),.049,white)
    for x in (-1.1,1.1):lamp(x,-.25,1.53)
def crusher():
    foundation('Dark crusher skid',1.80,1.66,.25,coal)
    for s in (-1,1):
        cube('Crusher sturdy machine foot',(s*.64,.21,.23),(.23,1.21,.27),slate)
        cube('Crusher big yellow side wall',(s*.66,.13,.95),(.19,1.29,1.45),amber)
        cyl('Crusher roller side hub',(s*.80,-.11,.98),.22,.13,orange,(1,0,0),10)
        cyl('Roller axle end',(s*.87,-.11,.98),.088,.063,slate,(1,0,0),8)
        for z in (.47,1.26):bolt('Crusher plate bolt',(s*.665,-.54,z),.035)
    cube('Dark rear machine casing',(0,.67,.95),(1.19,.18,1.42),coal)
    for y in (-.22,.18):
        cyl('Crushing roller',(0,y,1.30),.255,1.18,slate,(1,0,0),10)
        for i in range(7):
            a=i*math.tau/7
            cube('Roller gripping tooth',(0,y+.240*math.cos(a),1.30+.24*math.sin(a)),(1.13,.061,.061),ice)
    for s in (-1,1):
        beam('Hopper stone guide lip',(s*.61,-.50,1.37),(s*.82,-.76,1.64),.122,orange)
    a=cube('Forward sloped output chute',(0,-.54,.56),(1.16,.65,.14),ice);a.rotation_euler[0]=.31
    for s in (-1,1):
        beam('Chute safety wall',(s*.59,-.84,.49),(s*.59,-.22,.76),.10,slate)
    cube('Blue switch housing',(-.55,-.56,.86),(.26,.17,.22),teal)
    cyl('Crusher stop switch',(-.55,-.658,.86),.059,.045,orange,(0,1,0))
    for j in range(6):
        x=-.46+j*.19
        cube('Amber protective skirt stripe',(x,-.740,.295),(.104,.062,.105),amber).rotation_euler[1]=.30
def furnace():
    foundation('Iron furnace foundation',1.67,1.54,.23,coal)
    for j in range(3):
        cube('Brick foundation tier',(0,0,.22+j*.14),(1.48-j*.07,1.32-j*.04,.13),tan if j%2==0 else sand)
    # Left/right masonry and refractory roof are real meshes around a recessed firebox.
    for s in (-1,1):
        for j in range(3):
            cube('Furnace side brick',(s*(.55-.023*j),-.22,.66+j*.18),(.37,.75,.17),sand if j%2==0 else tan)
        beam('Furnace arch shoulder',(s*.48,-.60,1.13),(s*.29,-.60,1.30),.165,tan,.13)
    beam('Brick furnace arch central keystone',(-.30,-.60,1.29),(.30,-.60,1.29),.20,sand,.18)
    cube('Furnace thick hot refractory roof',(0,.03,1.43),(1.41,1.19,.22),orange)
    cube('Furnace back liner',(0,.31,.89),(1.18,.12,.79),coal)
    cube('Firebox metal lining',(0,.15,.61),(1.10,.35,.095),coal)
    cube('Molten metal tray',(0,-.19,.64),(.71,.55,.062),orange)
    for j in range(7):
        x=-.29+(j%4)*.19;y=-.28+(j//4)*.19
        spike('Firebox warm coals',(x,y,.668),.122,.13+.017*j,[amber,golden,orange],(j%3-.8)*.21,(j%4-.8)*.09,j*.9)
    cyl('Furnace iron chimney',(.38,.31,1.78),.18,.55,slate,side=9)
    cyl('Furnace bronze chimney cap',(.38,.31,2.08),.24,.11,coal,side=9)
    beam('Furnace iron hearth beam',(-.69,-.65,.53),(.69,-.65,.53),.086,slate)
def foundry():
    foundation('Teal alloy plant platform',2.03,1.76,.21,slate)
    for x in (-.66,.62):
        cube('Alloy foundry fixed column',(x,.27,.87),(.21,.22,1.42),teal)
    cube('Alloy plant upright rear plate',(0,.48,1.28),(1.56,.18,.77),teal)
    for x,mc in ((-.48,orange),(.49,amber)):
        cyl('Alloy ingredient cast pot',(x,.05,.79),.369,.71,slate,side=10)
        cyl('Heat-resistant crucible accent band',(x,.05,.77),.382,.13,mc,side=10)
        cyl('Cruicible gold rim',(x,.05,1.126),.399,.12,golden,side=10)
        cyl('Visible molten cast metal',(x,.05,1.191),.315,.026,mc,side=10)
        beam('Alloy pot pour handle',(x-.43,.02,1.03),(x+.43,.02,1.03),.095,coal)
        cyl('Crucible dial face',(x,-.325,.85),.119,.061,white,(0,1,0),8)
        beam('Red crucible dial needle',(x,-.368,.85),(x+.037,-.368,.925),.025,orange)
    cube('Alloy collector mold',(0,-.56,.47),(1.52,.62,.29),coal)
    for i in range(4):
        cube('Alloy ingot ready for collection',(-.48+i*.319,-.57,.632),(.23,.41,.067),[amber,ice,orange,golden][i])
    beam('Foundry overhead pipe',(-.74,.47,1.76),(.76,.47,1.76),.173,slate)
    cyl('Foundry chimney',(0,.51,1.93),.139,.34,slate,side=8)
    cyl('Foundry chimney flue cap',(0,.51,2.13),.174,.105,coal,side=8)
def stationary_drill():
    foundation('Anchor of mechanical drill',1.60,1.56,.25,coal)
    cube('Stationary drill yellow worktop',(0,0,.24),(1.36,1.31,.17),amber)
    for x in (-.59,.59):
        cube('Stationary drill guide rail',(x,.29,1.38),(.142,.19,2.26),slate)
        for z in (.43,1.02,2.30):bolt('Stationary drill rail bolt',(x,.184,z),.035)
    cube('Top cover of stationary drill',(0,.27,2.434),(1.44,.70,.25),amber)
    cube('Elevator drill motor casing',(0,.14,1.45),(.72,.65,.63),orange)
    cube('Teal drill front panel',(0,-.209,1.48),(.46,.036,.34),teal)
    for x in (-.13,.13):
        bolt('Ready lamp',(x,-.24,1.49),.058,(0,1,0),glint)
    cyl('Stationary drill chuck',(0,.12,1.069),.164,.25,slate,side=10)
    cyl('Stationary drill auger center',(0,.12,.664),.071,.63,ice,side=8)
    for k in range(7):cyl('Visible auger flight',(0,.12,.42+.086*k),.138,.033,slate,(.62*math.cos(k),.62*math.sin(k),1),9)
    cyl('Left counterweight',(-.45,.37,1.39),.104,.90,white,side=8)
    cyl('Right counterweight',(.45,.37,1.39),.104,.90,white,side=8)
    lump('Worktop sample rock',(0,0,.389),(.35,.25,.21),[tan,sand])
def market_stall():
    foundation('Stall pine boardwalk',2.43,1.98,.12,sand)
    for x in (-1.08,1.08):
        for y in (-.77,.76):
            cube('Market awning support',(x,y,1.31),(.105,.102,2.46),wood)
    cube('Market teak counter',(0,-.57,.92),(2.38,.83,.16),wood)
    cube('Market counter frontage',(0,-.70,.47),(2.22,.13,.81),teal)
    for x in (-.82,-.48,-.13,.22,.57,.91):
        cube('Market front vertical bead',(x,-.784,.47),(.026,.039,.81),mint)
    cube('Pale timber market sign',(0,-.83,1.80),(1.38,.103,.38),white)
    cube('Market sign blue face',(0,-.896,1.80),(1.23,.04,.27),teal)
    cyl('Coin icon on market sign',(0,-.929,1.8),.095,.055,amber,(0,1,0),9)
    for j in range(9):
        x=-1.24+j*.31
        ob=cube('Striped canvas roof',(x,.025,2.43),(.307,1.94,.075),orange if j%2==0 else white)
        ob.rotation_euler[0]=.15
        cube('Scalloped striped market pelmet',(x,-.95,2.264),(.306,.056,.182),orange if j%2==0 else white)
    for i,x in enumerate((-.79,-.26,.27,.80)):
        cube('Shallow display tray',(x,-.542,1.07),(.42,.51,.11),[slate,sand,slate,sand][i])
        for k in range(3):
            lump('Ore offered at the market',(x-.119+.119*k,-.50+.06*(k%2),1.16),(.093,.08,.134),mineral[i][1:])
def crate_details(x=0,y=0,z=0,s=1,m=wood):
    cube('Stackable supply crate',(x,y,z+.30*s),(.76*s,.64*s,.60*s),m)
    for y_sign in (-1,1):
        for x_sign in (-1,1):
            cube('Crate reeded corner post',(x+x_sign*.328*s,y+y_sign*.338*s,z+.31*s),(.106*s,.077*s,.62*s),sand)
        for zz in (.19,.39):
            cube('Crate timber plank seam',(x,y+y_sign*.328*s,z+zz*s),(.60*s,.020*s,.022*s),bark)
    beam('Diagonal shipping brace',(x-.31*s,y-.39*s,z+.09*s),(x+.31*s,y-.39*s,z+.54*s),.094*s,sand)
    for j in range(3):
        cube('Crate lid tongue seam',(x+(j-1)*.178*s,y,z+.607*s),(.026*s,.60*s,.016*s),bark)
def crate():
    crate_details()
    cube('Unprinted crate freight tab',(0,-.403,.347),(.22,.024,.125),white)
def wheelbarrow():
    for y in (-.25,.25):
        a=cube('Wheelbarrow flared tub side',(0,y,.63),(.76,.07,.29),teal)
        a.rotation_euler[0]=-.23*(1 if y>0 else -1)
    for x in (-.405,.402):
        a=cube('Wheelbarrow flared tub end',(x,0,.63),(.067,.52,.294),teal)
        a.rotation_euler[1]=.25*(1 if x>0 else -1)
    cube('Wheelbarrow flat tub deck',(0,0,.48),(.80,.49,.09),slate)
    # The wheel rolls across Z, and twin handles extend toward the rear.
    cyl('Wheelbarrow tire',(0,-.52,.234),.234,.163,coal,(1,0,0),11)
    for x in (-.09,.09):
        cyl('Wheelbarrow spoke rim',(x,-.52,.234),.144,.049,amber,(1,0,0),9)
        cyl('Wheelbarrow brass wheel hub',(x*1.35,-.52,.234),.050,.042,slate,(1,0,0),8)
    for s in (-1,1):
        beam('Long rounded wheelbarrow handle',(s*.10,-.58,.26),(s*.35,.87,.61),.065,wood)
        beam('Wheelbarrow fork stand',(s*.29,.16,.51),(s*.31,.22,.10),.063,coal)
        beam('Soft grip',(s*.32,.58,.54),(s*.358,.96,.638),.092,orange)
    for x,y,z in ((-.21,.06,.538),(.0,-.16,.535),(.19,.105,.54)):
        lump('Loose ore in wheelbarrow',(x,y,z),(.15,.16,.21),[tan,sand,dune])
def cabin():
    # Quietly detailed timber HQ. No face/door closes the aperture. Y=0 floor at walls, exposed entry and no outer side collider embedded.
    foundation('Walkable timber cabin foundation',7.54,5.86,.095,wood)
    for j in range(14):
        x=-3.50+j*.54
        cube('Honey pine floorboard seam',(x,-.005,.098),(.013,5.72,.010),bark)
    # Outer wall front at Z=+2.85; back at Z=-2.85. Clear opening width 2.00, height 2.24.
    for x in (-2.32,2.32):
        cube('Front wall side of the open entrance',(x,-2.84,1.55),(2.64,.22,3.0),dune)
        cube('Front horizontal turquoise wall trim',(x,-2.975,2.52),(2.64,.055,.29),teal)
        for z in (.48,.89,1.32,1.73,2.09):
            cube('Front horizontal siding relief',(x,-2.968,z),(2.63,.042,.023),sand)
    cube('Front wall full entry lintel',(0,-2.84,2.678),(2.12,.24,.815),teal)
    for x in (-1.072,1.072):
        cube('Entry ivory casing column',(x,-2.899,1.16),(.14,.343,2.25),white)
    cube('Entry overhead ivory casing',(0,-2.937,2.298),(2.285,.18,.115),white)
    for x in (-2.25,2.25):porchwindow(x,-2.99,1.60,1.17,.92)
    for x in (-3.57,3.57):
        xx=1 if x>0 else -1
        for y,span in ((-2.27,1.36),(0,1.18),(2.27,1.36)):
            cube('Cabin pine side wall pier',(x,y,1.551),(.22,span,3.03),dune)
        for y in (-1.09,1.09):
            cube('Cabin side wall under the glazing',(x,y,.604),(.22,1.0,1.13),dune)
            cube('Cabin side wall over the glazing',(x,y,2.550),(.22,1.0,.99),dune)
            cube('Cabin blue side glazing',(x,y,1.61),(.12,1.01,.92),glass)
            for uy in (y-.52,y+.52):cube('Side light window ivory jamb',(x+xx*.1,uy,1.61),(.10,.076,1.03),white)
            for zz in (1.14,1.61,2.08):cube('Side light window pale transom',(x+xx*.11,y,zz),(.097,1.09,.056),white)
    cube('Cabin fixed back timber wall',(0,2.84,1.551),(7.32,.22,3.03),dune)
    for x in (-3.59,3.59):
        for y in (-2.85,2.85):
            cube('Ivory cabin corner guard',(x,y,1.555),(.253,.25,3.03),white)
    # Two sloping roof rectangles and separate gable faces; the loft remains hollow.
    ang=math.atan2(1.49,3.85)
    for sd in (-1,1):
        x=sd*1.925
        roof_o=cube('Lightweight coral sloping roof',(x,0,3.82),(math.hypot(3.85,1.49),6.20,.135),orange)
        roof_o.rotation_euler[1]=sd*ang
        # Simpler parallel subtle seam rails, keeping the interactive asset compact.
        for j in range(9):
            y=-3.05+.761*j
            beam('Pale sloping standing roof seam',(0,y,4.658),(sd*3.85,y,3.165),.040,white)
    beam('Cabin roof ridge cream capping',(0,-3.101,4.600),(0,3.101,4.600),.115,white)
    for sy in (-1,1):
        y=sy*2.88
        obj('Loft triangular closed gable',[(-3.64,y,3.06),(3.64,y,3.06),(0,y,4.45),(-3.64,y+.055,3.06),(3.64,y+.055,3.06),(0,y+.055,4.45)],[(0,1,2),(5,4,3),(0,3,4,1),(1,4,5,2),(0,2,5,3)],orange)
        for sd in (-1,1):
            beam('Cabin painted gable verge',(0,y,4.54),(sd*3.72,y,3.091),.106,white)
    cube('Cabin chimney masonry',(2.25,.92,4.098),(.592,.601,1.672),tan)
    cube('Cabin chimney pale coping',(2.25,.92,4.974),(.742,.726,.15),white)
    cube('Cabin front doorstep',(0,-2.995,.047),(2.21,.245,.094),sand)
    cube('Field station sign cream trim',(0,-2.99,2.738),(1.42,.121,.34),white)
    cube('Field station cyan crest',(0,-3.068,2.738),(1.29,.04,.23),teal)
    for s in (-1,1):
        beam('Crest crossed tools',(s*.10,-3.094,2.666),(-s*.10,-3.094,2.810),.026,golden)
    # Interior shelving is away from the straight, wide central walking path.
    for x in (-2.63,2.61):
        for dx in (-.72,.72):
            cube('Storage rack oak post',(x+dx,2.43,1.11),(.10,.11,2.03),wood)
        for h in (.49,1.0,1.52,2.13):
            cube('Interior storage shelf',(x,2.43,h),(1.55,.55,.091),sand)
            if h<1.53:
                crate_details(x-.33,2.43,h+.05,.45,teal if h<1 else wood)
                crate_details(x+.32,2.43,h+.05,.51,wood)
    for i,x in enumerate((-2.58,2.55)):
        cube('Side interior counter workbench',(x,.98,1.06),(1.32,.71,.13),sand)
        for dx in (-.52,.52):
            cube('Counter front oak leg',(x+dx,.73,.60),(.14,.13,.98),wood)
            cube('Counter back oak leg',(x+dx,1.23,.60),(.14,.13,.98),wood)
        for j in range(4):
            lump('Bench display stone',(x-.38+j*.25,.97,1.17),(.099,.10,.138),mineral[j][1:])
    for x in (-1.67,1.61):
        lamp(x,2.62,2.28)
    cube('Warm green interior welcome mat',(0,-1.95,.104),(1.71,.63,.009),teal)
models=[('fence',fence),('gate',gate),('crusher',crusher),('furnace',furnace),('foundry',foundry),('stationaryDrill',stationary_drill),('marketStall',market_stall),('crate',crate),('wheelbarrow',wheelbarrow),('cabin',cabin)]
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
(assets/'camp-models.json').write_text(json.dumps(data,separators=(',',':'),allow_nan=False))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'blender'/'camp-models.blend'),compress=True)
