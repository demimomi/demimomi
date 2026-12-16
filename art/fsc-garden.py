"""Make the pensive figure, pierced nimbus and water lilies for fsc.html.
Blender 4.3: blender -b -t 6 --factory-startup -P art/fsc-garden.py
Optional -- --quick omits ambient occlusion for shape studies.
Run node art/build-fsc.mjs after export to optimize the glTF for the site.
"""
import bpy, bmesh, sys, os, math, json, struct
from math import sin, cos, pi, exp, sqrt, atan2
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from pathlib import Path
import numpy as np

folder = Path(__file__).resolve().parents[1] / "assets" / "fsc"
quick = '--quick' in sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True)
V = Vector
turn = 2*pi
axis = V((0,1,0))
front = V((0,0,1))
group = 'Maitreya'
parts = {}
# Surface colours in sRGB. The last component sets the amount of burnish.
skin = (225,194,131,.54)
gold = (236,199,115,.9)
honey = (190,147,82,.70)
light = (255,227,159,.81)
hair = (100,108,83,.41)
jade = (93,148,132,.53)
silk = (176,175,128,.44)
cloth = (128,157,133,.31)
fold = (210,186,125,.49)
ink = (101,78,53,.09)
lip = (171,110,77,.27)
pearl = (255,236,187,.46)
leaf = (97,146,121,.19)

# Coordinates in the original painting: y goes up from the surface of the
# water and z comes forward. Each piece is made in Blender in Z-up space.
origin = V((0,0,0))
basis = Matrix.Identity(3)
def place(p):
    a,b,c = origin+basis@V(p)
    return (a,-c,b)

def surface(name, rows, pigment, closed=True, reverse=False, smooth=0):
    n = len(rows[0])
    vs = [place(p) for row in rows for p in row]
    faces = []
    for i in range(len(rows)-1):
        for j in range(n if closed else n-1):
            a = i*n+j
            b = i*n+(j+1)%n
            q = (a,b,b+n,a+n)
            faces.append(q[::-1] if reverse else q)
    me=bpy.data.meshes.new(name)
    me.from_pydata(vs,[],faces)
    me.update()
    obj=bpy.data.objects.new(name,me)
    bpy.context.collection.objects.link(obj)
    if smooth:
        mod = obj.modifiers.new("Burnish",'SUBSURF')
        mod.levels=smooth
    parts.setdefault(group,[]).append((obj,pigment))

def path(keys,sub=3):
    # Interpolating cubics, including the radii of each section.
    out=[]
    for i in range(len(keys)-1):
        a,b,c,d=(keys[max(0,min(k,len(keys)-1))] for k in [i-1,i,i+1,i+2])
        for j in range(sub):
            t=j/sub
            out.append(tuple(q+.5*t*(r-p+t*(2*p-5*q+4*r-s+t*(3*(q-r)+s-p)))
                       for p,q,r,s in zip(a,b,c,d)))
    return out+[keys[-1]]

def sweep(name, keys, color, n=10, sub=3, ref=front, smooth=0):
    # A transported normal prevents a twist halfway around bent limbs.
    pts=path(keys,sub)
    rows=[]
    v=V(ref)
    for j,p in enumerate(pts):
        t=V(pts[min(len(pts)-1,j+1)][:3])-V(pts[max(0,j-1)][:3])
        t.normalize()
        if abs(v.dot(t))>.997: v=t.orthogonal().normalized()
        u=t.cross(v).normalized()
        v=u.cross(t).normalized()
        w=max(.02,p[3])
        h=max(.02,p[4] if len(p)>4 else w)
        rows.append([V(p[:3])+u*w*sin(turn*i/n)+v*h*cos(turn*i/n) for i in range(n)])
    surface(name,rows,color,smooth=smooth)

def cord(points,r,color=gold,segments=6,sub=1,ref=front):
    sweep("Filigree",[(*p,r) for p in points],color,segments,sub,ref)
def oval(x,y,z,rx,ry,rz,color,rings=7,n=12):
    rows=[]
    for i in range(rings+1):
        a=pi*(i/rings-.5)
        rows.append([(x+rx*sin(j*turn/n)*cos(a),y+ry*sin(a),z+rz*cos(j*turn/n)*cos(a)) for j in range(n)])
    surface("Bead",rows,color)
def lathe(name, keys, color, n=24,sub=3,shape=None,smooth=0):
    rows=[]
    for x,y,z,w,h in path(keys,sub):
        row=[]
        for j in range(n):
            a=turn*j/n
            pos=(x+max(w,.05)*sin(a),y,z+max(h,.05)*cos(a))
            row.append(shape(pos,a) if shape else pos)
        rows.append(row)
    surface(name,rows,color,smooth=smooth)
def band(x,y,z,rx,rz,r,color=gold,n=36,tilt=0):
    cord([(x+rx*sin(turn*i/n),y-tilt*cos(turn*i/n),z+rz*cos(turn*i/n)) for i in range(n+1)],r,color,7,ref=axis)
def rot(d,ax):
    return Matrix.Rotation(math.radians(d),3,ax)
def reset():
    global origin,basis
    basis=Matrix.Identity(3)
    origin=V((0,0,0))

# A continuous oval head with cheeks, bridge, philtrum and eyelid hollows.
# Jewellery and the engraved expressions use this very same facial surface.
origin=V((-16,597,48))
basis=rot(10,'Z')@rot(-6,'Y')@rot(4,'X')
def face(x,y):
    def bump(x0,y0,w,h):
        return exp(-((x-x0)/w)**2-((y-y0)/h)**2)
    return (2.6*bump(0,-15,24,19) + 1.8*bump(0,-43,14,10) +
            4.2*bump(0,-3,6.8,21) + 5.0*bump(0,-14,6,5) +
            2.4*bump(0,-15,9.4,3.4)+2.8*bump(abs(x),-11,21,12) -
            2.5*bump(abs(x),0,12,6)+1.8*bump(abs(x),9,14,7) +
            2.2*bump(0,-26,13,5))
# Width, sagittal radius and front contour of the jaw.
jaw=path([(-55,.1,.1,19),(-53,10,13.5,26),(-48,18.5,22.5,30.5),
    (-41,25,30,34),(-30,33,37,38.5),(-16,40,42.5,42.5),
    (2,43.5,44,44),(20,42.4,41.8,41),(35,37,36,34.7),
    (47,28.6,26,23.4),(56,16,14,9),(59,.1,.1,-4)],12)
def skull(y):
    for a,b in zip(jaw,jaw[1:]):
        if b[0]>=y:
            u=(y-a[0])/(b[0]-a[0])
            w,h,f=[(1-u)*a[k]+u*b[k] for k in (1,2,3)]
            return w,h,f-h
    return .1,.1,-4
def depth(x,y):
    w,h,z=skull(y)
    return z+h*sqrt(max(0,1-(x/w)**2))+face(x,y)
rows=[]
for j in range(56):
    y=2-57*cos(pi*j/55)
    w,h,z=skull(y)
    row=[]
    for i in range(72):
        a=turn*i/72
        x=w*sin(a)
        row.append((x,y,z+h*cos(a)+max(0,cos(a))**.33*face(x,y)))
    rows.append(row)
surface('Contemplation',rows,skin)
def mark(points,color,n=6):
    sweep("Expression",[(x,y,depth(x,y)+off,r) for x,y,off,r in path(points,4)],color,n,1)
for sign in (-1,1):
    def draw(keys,c):
        mark([(x*sign,y,z,r) for x,y,z,r in keys],c)
    draw([(6,8,0,.1),(12,11,.38,1.08),(19,12,.3,1.15),(27,9,0,.12)],hair)
    draw([(6,-.8,.3,.06),(11,-2,.63,.76),(17,-2.5,.68,.84),(22,-2,.56,.69),(27,.4,0,.1)],ink)
    draw([(7,0,0,.1),(14,-.45,.25,1.65),(20,.1,.28,1.45),(26,.8,0,.05)],skin)
    draw([(2.8,-17,.05,.15),(4.9,-16.5,.14,.45),(6.5,-17,.05,.1)],lip)
    # Long ears, carved inner folds and small hanging ring.
    oval(42*sign,-6,-.5,6.5,16,7.5,skin,11,14)
    sweep("Lobe",[(45*sign,6,5,.4),(45.4*sign,-6,5,3.6),(41*sign,-20,4,4.3),(40*sign,-28,4,.4)],skin)
    cord([(42.3*sign,5,6.5),(45*sign,1,7),(43*sign,-8,7.2),(40*sign,-14,6.6)],1,honey,6,3)
    oval(40*sign,-24,7.5,3,3,2.6,light)
    cord([(sign*(40+5*cos(turn*j/22)),-32+8*sin(turn*j/22),6) for j in range(23)],1.05,gold)
    oval(40*sign,-40,6,2,3.2,2,pearl,5,8)
mark([(-11,-24,.1,.15),(-6,-25,.6,1.2),(-2,-25,.9,1.4),(0,-25.6,.8,1.45),(2,-25,.9,1.4),(6,-25,.6,1.2),(11,-24,.1,.15)],lip)
mark([(-10,-24.5,.3,.1),(-5,-27.5,.4,1.3),(0,-28,.4,1.8),(5,-27.5,.4,1.3),(10,-24.5,.3,.12)],(205,143,100,.33))
mark([(-10,-24,.4,.04),(-5,-26,1.85,.42),(0,-26.7,2.3,.5),(5,-26,1.85,.42),(10,-24,.4,.04)],ink,5)
oval(0,17,depth(0,17)+.3,2.25,2.3,1.6,pearl)

# Topknot, coiled hair, diadem, and three chased peaks.
def hairline(p,a):
    x,y,z=p
    return x,y-(1-max(0,cos(a))**1.6)*max(0,32-y)*3.2-.7*cos(8*a),z
lathe("Coiffure",[(0,24,-3,41.1,45),(0,28,-2,43,45),(0,46,-3,37,38),(0,56,-4,22,23),(0,58,-5,1,1)],hair,40,3,hairline)
oval(0,54,-14,24,20,23,hair,10,20)
band(0,58,-14,24,22,1.55,gold)
for j in range(17):
    a=turn*j/17
    points=[]
    for k in range(8):
        t=k/7
        r=42-23*t*t
        angle=a+t*.28
        points.append((r*sin(angle),29+25*t,-2+(r+2)*cos(angle)))
    cord(points,1.02,(143,139,93,.52),5)
lathe("Diadem",[(0,29,-2,43,45),(0,35,-2,44,46),(0,41,-2,43,46)],honey,48,2)
for y,r,c in [(28,1.45,light),(32,.85,gold),(41,1.7,light)]:
    band(0,y,-2,44,46,r,c,52)
for j in range(31):
    a=j*turn/31
    oval(44*sin(a),36,-2+46*cos(a),1.7,1.7,1.7,light,4,6)
for a,ht,w in [(-1.15,34,15),(1.15,34,15),(0,49,22)]:
    def crown(u,t,extra=0):
        rad=46+6*t+2.1*cos(u*pi)+extra
        th=a+u*w/46
        return rad*sin(th),39+ht*t,-2+rad*cos(th)
    def taper(t):
        return (1-t)**.8*(1+.12*sin(t*pi*3))
    rows=[[crown((i/10-1)*taper(k/16),k/16) for i in range(21)] for k in range(17)]
    surface("Trefoil",rows,gold,False)
    for d in [-1,1]:
        cord([crown(d*taper(k/18),k/18,1) for k in range(19)],.94,light)
        cord([crown(.67*d*taper(k/18),k/18,1.4) for k in range(16)],.76,honey)
    cord([crown(.35*sin(k*turn/28),.34+.27*cos(k*turn/28),2) for k in range(29)],.85,light)
    oval(*crown(0,.32,1.7),w*.19,ht*.148,w*.16,jade,7,10)
    oval(*crown(0,1),2.35,2.6,2.35,light,5,8)
reset()

# Sloping shoulders and a long neck. The wrists and fingertips meet the
# cheek and the crossed foot in space, including from an oblique view.
lathe("Neck",[(-6,497,19,34,32),(-6,509,25,26,25),(-10,529,33,21,22),(-12,553,39,22,23),(-13,572,37,25,24)],skin,32,4,smooth=1)
for j in range(2):
    cord([(-11+21.7*sin(a),539-j*7-3*cos(a),35-j*2+22.55*cos(a)) for a in np.linspace(0,turn,36)],.62,fold)
mantle=[(0,322,-7,71,56),(0,361,1,62,49),(-1,396,6,53,43),(-3,430,8,57,44),
      (-4,465,11,65,49),(-5,487,14,72,47),(-6,499,18,71,42),
      (-5,506,23,62,35),(-6,513,25,43,28),(-6,518,26,25,22),(-7,520,26,12,12)]
lathe("Mantle",mantle,skin,36,3,smooth=1)
# Draped shoulder sash over the near side.
profile=path(mantle,20)
def contour(y,a,r):
    for lo,hi in zip(profile,profile[1:]):
        if hi[1]>=y:
            t=(y-lo[1])/(hi[1]-lo[1])
            x,_,z,w,h=[(1-t)*q+t*s for q,s in zip(lo,hi)]
            return x+(w+r)*sin(a),y,z+(h+r)*cos(a)
def sash(u,v):
    y=511-136*v-13*sin(pi*v)-14*u
    a=.95-2.34*v+.52*(u-.5)+.14*sin(turn*v)
    return contour(y,a,(3.85+1.68*cos(5*pi*u+.4*sin(turn*v))+.66*sin(11*pi*u))*min(1,13*v,15*(1-v)))
surface("Stole",[[sash(i/22,j/40) for i in range(23)] for j in range(41)],fold,False,True)
for u in [0,.11,.91,1]:
    cord([sash(u,j/40) for j in range(41)],.97 if u==0 or u==1 else .6,light)
for h,w in [(31,37),(41,40)]:
    def chain(a):
        return contour(513-h*cos(a),a*.49,5.0)
    cord([chain(a) for a in np.linspace(-1.6,1.6,38)],1.17,gold)
    for a in np.linspace(-1.15,1.15,15):
        oval(*chain(a),1.62,1.62,1.62,pearl,4,6)
oval(-5,464,65,6.2,8.5,3.9,gold)
oval(-5,464,68,3.3,5.6,2,jade)

# The right elbow rests on the high knee.
sweep("Raised arm",[(-51,505,12,4),(-60,499,14,18),(-67,480,17,23),(-78,441,26,19),
    (-91,407,51,15),(-104,379,72,15),(-106,365,78,12),(-106,360,76,2)],skin,16,3,smooth=1)
sweep("Forearm",[(-106,357,77,2),(-106,363,77,12),(-101,377,80,16),(-90,412,82,15.7),
    (-79,443,82,13.3),(-66,485,79,10.8),(-57,520,77,9),(-55,529,76,7.9)],skin,16,3,smooth=1)
sweep("Palm",[(-58,513,77,8,8),(-55,526,76,10,8),(-53,538,75,12.7,7.4),
    (-52,546,75,12,6.3),(-52,552,74,7,4),(-52,554,74,1,1)],skin,14)
def finger(keys):
    sweep("Fingertip",keys,skin,9,3)
finger([(-46,539,73,4.4),(-43,552,74,3.6),(-40.7,561,76,3.15),(-40.4,569,77.7,2.7),(-40.4,573,77.5,.32)])
finger([(-51,540,75,4.5),(-50,556,72.8,3.6),(-48,566,74.4,3.15),(-46.8,574,74.2,2.7),(-46.3,576,73,.2)])
finger([(-56,539,75,4.1),(-57,553,72,3.6),(-56,562,71,3.1),(-54.3,568,69,2.7),(-53,569,68,.29)])
finger([(-61,538,75,3.8),(-63,550,71,3.3),(-64,556,66,2.6),(-63,561,63,2.1),(-62,562,62,.25)])
finger([(-50,527,73,5.6),(-43,533,68,5),(-38,544,64,4.1),(-35,549,61,3.1),(-34.7,551,60,.13)])
band(-59,512,77,10.2,9.5,1.3,gold,22)
band(-60,507,77,10.4,9.9,1.4,light,22)

# The other arm and the relaxed hand over the ankle.
sweep("Resting arm",[(44,504,15,2),(53,497,15,17),(60,481,16,22),(67,440,23,18.5),(77,395,39,15),
    (78,376,54,15.5),(67,357,74,15.6),(50,341,101,13.3),(35,333,124,10.3),(25,331,132,9)],skin,16,3,smooth=1)
sweep("Resting palm",[(36,333,123,8,8),(25,331,133,10,9),(13,328,139,10,12),(-1,326,140,7,12),(-7,324,139,4,9),(-9,322,139,.4,.4)],skin,12)
for i in range(4):
    z=129+i*6.8
    x=-24-(2-abs(i-1))*4
    y=326-i*2
    finger([(0,y+2,z,3.6),(-10,y,z+1,3.4),(x+5,y-5,z+2.7,3.1),(x,y-10,z+3,2.4),(x-1,y-11,z+3,.14)])
finger([(19,327,131,5.1),(10,333,125,4.6),(-2,333,119,3.65),(-8,330,118,2.6),(-9,329,118,.4)])
cord([(34+7*cos(a),332+10.7*sin(a),125+8*cos(a)-4*sin(a)) for a in np.linspace(0,turn,26)],2.25,gold)

# Fuse the shoulder and elbow seams into a single continuous casting.
def casting(names, pigment, spacing):
    objects=parts[group]
    selection=[o for o,c in objects if o.name in names]
    bpy.ops.object.select_all(action='DESELECT')
    for obj in selection:
        obj.select_set(True)
        bpy.context.view_layer.objects.active=obj
        for m in list(obj.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
        bm=bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary],sides=0)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(obj.data)
        bm.free()
        obj.data.update()
    parts[group]=[(o,c) for o,c in objects if o not in selection]
    bpy.ops.object.join()
    sculpt=bpy.context.object
    sculpt.data.remesh_voxel_size=spacing
    bpy.ops.object.voxel_remesh()
    smooth=sculpt.modifiers.new('Polish','SMOOTH')
    smooth.factor=.78
    smooth.iterations=5
    dec=sculpt.modifiers.new('Simplify','DECIMATE')
    dec.ratio=.115
    parts[group].append((sculpt,pigment))
casting({'Raised arm','Forearm','Palm','Resting arm','Resting palm','Mantle'},skin,2.05)

# Belt, drapery, and the pedestal hidden by the lower robe.
lathe("Seat",[(0,18,-5,82,74),(0,60,-5,91,84),(0,186,-14,97,90),(0,284,-15,110,95),(0,325,-15,101,84),(0,335,-15,36,28)],cloth)
def pleats(p,a):
    x,y,z=p
    t=(321-y)/252
    u=a+.12*sin(a*3+3*t)+.18*t
    w=(.02+.063*t)*(.65*sin(12*u)+.35*cos(22*u+.4))
    return x*(1+w), y+13*t*t*(cos(a*3)+.36*cos(a*10)), z*(1+w)
robe=[(0,82,-11,74,75),(0,76,-11,96,91),(0,83,-12,99,94),(-2,166,-14,111,101),
    (-3,243,-12,120,108),(-3,288,-12,117,108),(0,325,-9,90,84),(0,352,-8,60,56)]
lathe("Falling pleats",robe,cloth,96,3,pleats)
for y,w,h in [(80,98,94),(87,100,96),(94,101,96)]:
    cord([pleats((w*sin(a),y,-12+h*cos(a)),a) for a in np.linspace(0,turn,122)],1.4 if y==80 else .75,gold,6,ref=axis)
for a in [-1.48,-1.20,-.91,-.65,-.45,.65,.98,1.28,1.49]:
    cord([pleats((x+(w+1)*sin(a),y,z+(h+1)*cos(a)),a) for x,y,z,w,h in path(robe[2:7],4)],.78,fold)
lathe("Sash",[(0,300,4,87,86),(0,329,8,83,83),(0,351,4,77,68),(0,372,2,63,52),(0,387,3,59,48),(0,394,3,53,45)],fold)
for j in range(4):
    band(0,388-j*6,3,59+j*2,52+j*3,1.53,light if j==0 else gold,44,8)

# Covered left knee and lower leg, and foot turning to the viewer's right.
def shin(p,a):
    x,y,z=p
    return x+1.8*cos(a*10+y*.019),y+4*sin(a*2),z+3*sin(a*10+y*.023)
lathe("Hanging leg",[(-10,80,109,17,17),(-10,93,109,28,23),(2,147,111,32,31),(22,209,110,39,32),
     (46,256,99,47,40),(62,290,82,49,52),(62,317,74,43,57),(57,335,57,28,44),(53,340,34,6,9)],silk,56,3,shin)
for a in np.linspace(-1.2,1.25,7):
    pts=[]
    for x,y,z,w,h in path([(-9,97,109,28,23),(1,145,111,32,31),(21,210,110,39,32),(45,257,99,47,40),(61,291,82,49,52)],5):
        ang=a-.1*sin(y/48)
        pts.append(shin((x+w*sin(ang),y,z+(h+1)*cos(ang)),ang))
    cord(pts,.87,light)
sweep("Lower foot",[(-11,105,109,9),(-12,86,111,14),(-9,62,116,15.5),(-3,55,122,15),(14,54,132,11),(38,53,139,10.6),(47,52,140,4)],skin,14)
for i in range(5):
    oval(47-i*1.32,52-i*.43,132+i*4.45,7-.32*i,5-i*.48,3.5-i*.28,skin,5,8)
# The high right thigh, patterned drapery turned around the knee and shin.
sweep("Thigh",[(-11,337,-36,19),(-41,330,-24,45),(-72,329,5,46),
       (-98,330,42,42),(-104,333,68,38),(-104,332,89,29),(-97,328,102,9)],fold,24,3,smooth=1)
sweep("Crossed leg",[(-123,334,70,3),(-112,334,80,28),(-93,329,93,37),(-60,317,109,35),
     (-23,303,119,28),(14,294,124,21),(33,293,128,16.6),(42,293,131,16),(44,293,131,8)],fold,24,3,smooth=1)
casting({'Crossed leg','Thigh'},fold,2.3)
for a in [-.51,.1,.39]:
    pts=[]
    for x,y,z,r in path([(-102,332,88,36),(-93,329,93,37),(-60,317,109,35),
                            (-23,303,119,28),(14,294,124,21),(33,293,128,16.6)],5):
        t=a+.24*sin((x+100)/23)
        pts.append((x,y+r*sin(t),z+r*cos(t)))
    cord(pts,.86,light)
sweep("Upper foot",[(27,294,125,11),(43,291,131,14.3),(58,296,139,14),(72,305,141,12.4),
      (85,316,139,10.1),(94,319,137,4.9)],skin,14)
for j in range(5):
    oval(91-j*.95,320-j*1.55,129+4.6*j,7.6-j*.69,5.9-.63*j,3.34-.18*j,skin,5,9)

# Cupped lotus petals. The upper face turns inward at the spine and the
# margin curls back. Three whorls cradle the foot above the water.
def petals(count,r,h,spread,lift,offset,color,big=True):
    for j in range(count):
        a=turn*(j+offset)/count
        radial=V((sin(a),0,cos(a)))
        tangent=V((cos(a),0,-sin(a)))
        def pt(t,u):
            d=r*(.12+.88*t)
            w=spread*max(.001,sin(pi*t**.94))**.75
            y=lift+h*(.6*t+.4*t*t)+w*(.26*u*u+.04*(1-abs(u)))
            y+=.037*r*t*sin(j*2.4)
            if big: y-=max(cos(a-.12),0)**22*t*max(h-36,0)
            return radial*(d-.24*w*u*u)+tangent*(w*u)+V((0,y,0))
        rows=[[pt(k/10,i/4-1) for i in range(9)] for k in range(11)]
        surface("Lotus",rows,color,False,True)
        if big and cos(a)>-.78:
            cord([pt(t,0)+axis*.34 for t in np.linspace(.24,.96,11)],.55,pearl,4)
group='Seat'
oval(0,16,-3,101,17,96,honey,8,36)
lathe('Lotus heart',[(0,7,0,75,75),(0,26,0,84,84),(0,36,0,80,80),(0,41,0,56,56)],honey,40,2)
band(0,30,0,86,86,2.4,gold)
petals(12,154,42,47,1,.48,(236,189,156,.34))
petals(11,141,57,48,3,0,(251,217,184,.35))
petals(10,118,76,42,9,.52,(255,238,201,.48))

group='Halo'
origin=V((-16,597,-71))
def halo(r,a,z=0):
    return V((r*sin(a),r*cos(a),z))
for r,z,g,c in [(109,1,1.0,light),(115,0,.94,honey),(130,0,3.8,honey),(133,3,2,gold),(128,3,.96,light),(164,0,.92,gold)]:
    cord([halo(r,t,z) for t in np.linspace(0,turn,109)],g,c,8)
for j in range(24):
    a=turn*j/24
    def point(t,sign):
        return halo(132+30*t,a+.107*sign*sin(t*pi)**.85,1+4*t)
    for sign in [-1,1]:
        cord([point(t,sign) for t in np.linspace(0,1,11)],1.07,light if j%2 else gold,5)
    oval(*halo(133,a,4),2.25,2.25,1.9,pearl,4,7)
    if j%2==0:
        oval(*halo(164,a,1),2.45,2.45,2.45,light,4,7)
        cord([halo(144+6*cos(t),a+.027*sin(t),3) for t in np.linspace(0,turn,13)],.9,gold,4)
reset()

group='Lily'
petals(9,43,19,13,0,.36,(249,198,184,.2),False)
petals(8,32,28,11,1,0,(255,229,203,.25),False)
petals(7,19,29,7,4,.43,(255,239,209,.2),False)
oval(0,13,0,13,12,11,gold)
group='Pad'
surface('Floating pad',[[(r*sin(a), (r/66)**3*(3.5+3.5*sin(a*3)+1.6*cos(a*7))+.048*r,
                           .93*r*cos(a)) for a in np.linspace(.18,turn-.18,42)] for r in (0,22,49,64,66)],leaf,False,True)
for j in range(1,10):
    a=j*turn/10
    cord([(r*sin(a),.6+(r/66)**3*(3.5+3.5*sin(a*3)+1.6*cos(a*7))+.048*r,.93*r*cos(a)) for r in [1,22,49,64]],.49,silk,4)

# Assemble a standard binary glTF with a shared colour attribute, no texture
# fetches. Keep the independently moving pieces as separate named nodes.
data=bytearray()
glb=dict(asset=dict(version='2.0',generator='Blender / SOL HUMAN, FSC'),scene=0,
         extensionsUsed=['KHR_mesh_quantization'],extensionsRequired=['KHR_mesh_quantization'],
         scenes=[dict(nodes=[])],nodes=[],meshes=[],accessors=[],bufferViews=[],
         materials=[dict(name='Garden',doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=.25,roughnessFactor=.6))])
def add(array,type_id,form,target=34962,normalize=False,limits=False):
    data.extend(bytes(-len(data)%4))
    view=dict(buffer=0,target=target,byteLength=array.nbytes,byteOffset=len(data))
    if target==34962:
        view['byteStride']=array.strides[0]
    index=len(glb['accessors'])
    access=dict(bufferView=index,componentType=type_id,count=len(array),type=form)
    if normalize: access['normalized']=True
    if limits:
        access['min']=array[:,:3].min(axis=0).tolist()
        access['max']=array[:,:3].max(axis=0).tolist()
    glb['accessors'].append(access)
    glb['bufferViews'].append(view)
    data.extend(array.tobytes())
    return index
bpy.context.view_layer.update()
deps=bpy.context.evaluated_depsgraph_get()
def assemble(objects):
    points=[]; normals=[]; triangles=[]; colors=[]
    for obj,paint in objects:
        me=obj.evaluated_get(deps).data
        me.calc_loop_triangles()
        start=len(points)
        for v in me.vertices:
            x,y,z=v.co; a,b,c=v.normal
            points.append((x,z,-y)); normals.append((a,c,-b)); colors.append(paint)
        for f in me.loop_triangles:
            a,b,c=f.vertices
            triangles.append((start+a,start+b,start+c))
    return np.array(points),np.array(normals),np.array(colors),np.array(triangles)
meshes={g:assemble(objs) for g,objs in parts.items()}
def occluder(names):
    pos=[]; idx=[]
    for n in names:
        v,_,_,tris=meshes[n]
        idx.extend((tris+len(pos)).tolist())
        pos.extend(v.tolist())
    return BVHTree.FromPolygons(pos,idx,all_triangles=True)
bronze=occluder(['Maitreya','Seat'])
def occlusion(name,positions,normals):
    if quick or name in ('Halo','Pad'): return np.ones(len(positions))
    tree=bronze if name!='Lily' else occluder(['Lily'])
    length=72 if name!='Lily' else 26
    count=26
    rays=[]
    for i in range(count):
        a=i*pi*(3-sqrt(5))
        s=sqrt((i+.5)/count)
        rays.append((s*cos(a),s*sin(a),sqrt(1-s*s)))
    out=[]
    for p,n in zip(positions,normals):
        n=V(n).normalized()
        u=n.orthogonal().normalized()
        v=n.cross(u)
        start=V(p)+n*.48
        occ=0.
        for x,y,z in rays:
            hit=tree.ray_cast(start,u*x+v*y+n*z,length)[3]
            if hit is not None: occ+=(1-hit/length)**1.25
        out.append(1-.81*occ/count)
    return np.array(out)
for name,(pts,norm,paint,tris) in meshes.items():
    print(name,len(pts),'vertices',len(tris),'faces',flush=True)
    ao=occlusion(name,pts,norm)
    # Convert the sRGB pigments to glTF linear RGB. OPAQUE ignores alpha;
    # our shader uses the spare component as a local polish coefficient.
    colors=np.empty((len(pts),4),dtype='u1')
    colors[:,:3]=np.rint(((paint[:,:3]/255+.055)/1.055)**2.4*ao[:,None]*255)
    colors[:,3]=np.rint(paint[:,3]*255)
    pos=np.zeros((len(pts),4),dtype='<i2')
    pos[:,:3]=np.rint(pts*32)
    nor=np.zeros((len(pts),4),dtype='i1')
    nor[:,:3]=np.rint(norm*127)
    attrs=dict(POSITION=add(pos,5122,'VEC3',normalize=True,limits=True),
               NORMAL=add(nor,5120,'VEC3',normalize=True),COLOR_0=add(colors,5121,'VEC4',normalize=True))
    idx=add(tris.astype('<u2').reshape(-1),5123,'SCALAR',34963)
    assert len(pos)<65535
    node_id=len(glb['nodes'])
    glb['meshes'].append(dict(name=name,primitives=[dict(attributes=attrs,indices=idx,material=0)]))
    glb['nodes'].append(dict(name=name,mesh=node_id,scale=[32767/32]*3))
    glb['scenes'][0]['nodes'].append(node_id)
data.extend(bytes(-len(data)%4))
glb['buffers']=[dict(byteLength=len(data))]
doc=json.dumps(glb,separators=(',',':')).encode()
doc+=b' '*(-len(doc)%4)
payload=struct.pack('<4sIII4s',b'glTF',2,28+len(doc)+len(data),len(doc),b'JSON')+doc+struct.pack('<I4s',len(data),b'BIN\0')+data
out=folder/'miroku.glb'
out.write_bytes(payload)
print('Exported',out,out.stat().st_size,'bytes')
