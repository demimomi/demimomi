"""From repo root: blender -b -t 4 -P art/moon-garden.py
Build the lake garden in Blender, in metres, +Z up. glTF contains one mesh
per independently animated part. Palette is stored in the vertex colours.
"""
import bpy, bmesh, math, random, gzip, os
from math import cos, sin, pi, sqrt
from mathutils import Vector, Matrix, Euler
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rng = random.Random(369)
R = rng.uniform
out = Path("assets/moon")
out.mkdir(parents=True, exist_ok=True)
ink = '101a29'
tile = '22364b'
edge = '587181'
cedar = 'a83419'
wood = '702013'
gold = 'd79a47'
sand = 'e3c699'
paper = 'e6e1c9'
lamp = 'ffdd82'
stone = '485369'
moss = '344733'
slate = '26394c'
crow = '0a1221'
blue = '16273e'

def begin():
    global bm, colors
    bm = bmesh.new()
    colors = bm.verts.layers.float_color.new("Paint")

def paint(v, col):
    v[colors] = [int(col[j:j+2], 16)/255 for j in (0,2,4)] + [1.]
    return v

def finish(name, pivot=(0,0,0)):
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.location = pivot
    mesh.transform(Matrix.Translation(-Vector(pivot)))
    begin()

def shape(col, p, sc, rot, generator, **kwargs):
    mat = Matrix.LocRotScale(Vector(p), Euler(rot), Vector(sc))
    verts = generator(bm, matrix=mat, **kwargs)['verts']
    for v in verts:
        paint(v,col)
    return verts

def box(p, size, col, rot=(0,0,0)):
    shape(col,p,size,rot,bmesh.ops.create_cube,size=1)

def sphere(p, size, col, rot=(0,0,0), n=12):
    vs = shape(col,p,size,rot,bmesh.ops.create_uvsphere, u_segments=n,v_segments=n//2,radius=1)
    for v in vs:
        for f in v.link_faces:
            f.smooth=True

def rod(a,b,r,col,r2=None,n=10):
    delta = Vector(b)-Vector(a)
    rot = delta.to_track_quat('Z','Y').to_euler()
    shape(col,Vector(a)+delta*.5,(1,1,1),rot,bmesh.ops.create_cone,cap_ends=True,
          cap_tris=False, segments=n, radius1=r, radius2=r if r2 is None else r2,depth=delta.length)

def band(xyz, r, h, col, r2=None, n=12):
    x,y,z=xyz
    rod(xyz,(x,y,z+h),r,col,r2,n)

def loft(rows,col,closed=True):
    old=None
    for row in rows:
        verts=[paint(bm.verts.new(p),col) for p in row]
        if old:
            for i in range(len(verts) if closed else len(verts)-1):
                j=(i+1)%len(verts)
                bm.faces.new([old[i],old[j],verts[j],verts[i]])
        elif closed:
            bm.faces.new(verts[::-1])
        old=verts
    if closed:
        bm.faces.new(verts)

begin()
# Myojin torii, gently raked pillars, contrasting copper caps and a double roof.
def arch(w,z,d,h,lift,col):
    rows=[]
    for i in range(33):
        u=i/16-1
        high=z+lift*abs(u)**2.65
        rows.append([(w*u, y*d,high+j*h) for y,j in [(-1,0), (1,0), (1,1), (-1,1)]])
    loft(rows,col)

for side in (-1,1):
    def pillar(z):
        return (side*(1.13-z*.045),0,z)
    rod(pillar(0),pillar(2.84),.149,cedar,.133,32)
    for z,h,w,col in [(0,.35,.173,ink),(.33,.027,.177,gold),(.37,.042,.159,wood),
                       (2.62,.06,.157,wood),(2.68,.075,.185,ink),(2.752,.02,.192,gold)]:
        rod(pillar(z),pillar(z+h),w,col,n=24)
    # Smaller support posts and foot braces.
    for j in (-1,1):
        x=1.112*side
        band((x,.39*j,0),.066,1.01,wood,.059)
        band((x,.39*j,0),.072,.265,ink)
        band((x,.39*j,.98),.075,.045,gold)
    box((x,0,.88),(.088,1.04,.111),cedar)
    box((1.405*side,0,2.096),(.058,.172,.259),ink)
    box((1.551*side,0,2.103),(.045,.161,.198),gold)
    box((side*1.66,0,2.885),(.044,.267,.222),wood,(0,-side*.21,0))
box((0,0,2.1),(3.1,.15,.186),cedar)
box((0,0,2.192),(3.13,.17,.017),gold)
box((0,0,2.43),(.216,.142,.57),wood)
box((0,-.105,2.453),(.304,.093,.477),gold)
box((0,-.16,2.453),(.262,.03,.435),ink)
for z in [2.33,2.45,2.57]:
    box((0,-.186,z),(.065,.014,.065),gold,(0,pi/4,0))
for args in [(1.77,2.738,.129,.194,.187,cedar),(1.795,2.923,.17,.032,.197,wood),
             (1.874,2.944,.211,.028,.205,gold),(1.896,2.965,.22,.126,.21,ink),
             (1.91,3.081,.239,.033,.221,tile),(1.915,3.109,.243,.014,.222,edge)]:
    arch(*args)
# A braided shimenawa and four folded paper streamers.
def rope(x):
    return 1.631+.247*x*x
for k in range(2):
    def strand(i):
        x=i/48-1
        a=x*65+pi*k
        return (x,-.145+.009*cos(a),rope(x)+.012*sin(a))
    for i in range(96):
        rod(strand(i),strand(i+1),.019,sand if k else '946338',n=5)
for x in [-.806,-.319,.319,.806]:
    z=rope(x)
    for i in range(4):
        box((x+.022*(i%2),-.158,z-.044-i*.062),(.076,.011,.102),paper,(0,.55 if i%2 else -.55,.04))
for x in [-.57,0,.57]:
    band((x,-.152,rope(x)-.178),.033,.144,sand,.014,8)
    band((x,-.152,rope(x)-.052),.024,.014,wood)
finish("Torii")
# Suspended paper lanterns, attachment origin at the lintel.
rod((0,0,0),(0,0,-.179),.009,ink)
sphere((0,0,-.293),(.106,.106,.155),lamp,n=20)
for k in range(9):
    z=(k-4)*.0295
    band((0,0,z-.295),.107*sqrt(1-(z/.155)**2),.0045,'e79642',n=20)
for z in [-.443,-.168]:
    band((0,0,z),.068,.037,ink)
band((0,0,-.531),.017,.09,cedar,.005)
finish("Chochin")

# Stone toro with a square light box and a curved stone cap.
for z,r,h,top,col in [(0,.192,.044,.192,slate),(.044,.168,.066,.09,stone),
   (.11,.065,.334,.054,slate),(.179,.069,.024,.069,stone),(.40,.065,.048,.107,stone),
   (.436,.105,.08,.179,slate),(.51,.19,.029,.185,stone),(.54,.142,.021,.14,slate),
   (.738,.166,.02,.166,slate),(.757,.229,.014,.226,stone),(.771,.231,.046,.145,slate),
   (.817,.145,.033,.087,stone),(.85,.087,.048,.042,moss),(.898,.05,.029,.049,slate)]:
    band((0,0,z),r,h,col,top,8)
sphere((0,0,.953),(.048,.048,.056),stone)
band((0,0,.966),.04,.097,slate,.003)
box((0,0,.648),(.151,.151,.18),lamp)
for s in [-1,1]:
    for j in [-1,1]:
        box((.082*s,.082*j,.65),(.027,.027,.197),slate)
    box((.082*s,0,.65),(.012,.012,.197),wood)
    box((0,.082*s,.65),(.012,.012,.197),wood)
    box((.082*s,0,.69),(.012,.16,.01),wood)
    box((0,.082*s,.69),(.16,.012,.01),wood)
finish("Toro")

# Irregular shore. Top-facing facets catch moss, silver reeds break its silhouette.
def rock(p,sc,n):
    col = rng.choice([slate,stone,'23344a','364155'])
    vs=shape(col,p,sc,(0,0,R(-pi,pi)),bmesh.ops.create_icosphere,subdivisions=n,radius=1)
    for v in vs:
        v.co=Vector(p)+(v.co-Vector(p))*R(.81,1.16)
        if v.co.z>p[2]+.59*sc[2]:
            v.co.z=p[2]+sc[2]*R(.64,.78)
            if R(0,1)>.24: paint(v,rng.choice([moss,'576441','38442f']))
rock((0,0,-.07),(.92,.51,.31),2)
for i in range(53):
    a=i*2.4
    scale=R(.058,.242)
    rock((cos(a)*R(.31,.94),sin(a)*R(.17,.44),R(-.035,.055)),(scale*1.4,scale,scale*R(.5,1.35)),1+i%2)
for k in range(34):
    x,y=R(-.92,.88),R(-.38,.35)
    if abs(x)<.27: continue
    z=.073
    for j in range(12):
        h=R(.094,.4)
        dx,dy=R(-.24,.24),R(-.17,.17)
        w=R(.002,.011)
        rows=[]
        for t in [0,.47,.8,1]:
            a=x+dx*t*t
            rows.append([(a+sign*w*(1.01-t*t),y+dy*t*t,z+h*t*(1-.42*t*t)) for sign in [-1,1]])
        loft(rows,rng.choice(['576751','334830','223630','788469']),False)
    if k%3==0:
        slope=R(-.014,.014)
        size=R(.039,.102)
        for j in range(6):
            a=(x+j**2*slope,y,z+size*j)
            day=(x+(j+1)**2*slope,y,z+size*(j+1))
            rod(a,day,.003,'9a9461',n=4)
            if j>3: sphere(a,(.011,.009,size*.67),sand,(0,math.atan2(10*slope,size),0),8)
finish("Bank")
# One broad stepping-stone for the quiet approach to the gate.
rock((0,0,-.06),(.59,.338,.165),2)
finish("Step")

# Three feet with separate ankles and claws. Body pitches independently at the hip.
for j in [-1,0,1]:
    x,y=j*.118,j*.043
    sphere((x,y,.165),(.047,.043,.071),crow,n=10)
    rod((x,y,.161),(x-.038,y,.091),.017,ink,.012,7)
    rod((x-.038,y,.091),(x+.007,y,.013),.013,'182232',.01,7)
    for a in [-.72,.07,.72,pi]:
        rod((x+.007,y,.013),(x+.079*cos(a),y+.067*sin(a),.003),.012,ink,.003,6)
finish("Feet")
sphere((-.012,0,.285),(.238,.124,.152),crow,(0,-.62,0),18)
sphere((.077,0,.345),(.144,.115,.147),crow,n=16)
for j in range(-3,4):
    sphere((-.253,j*.018,.157),(.19,.023,.016),blue if j==0 else crow,(0,-.33,j*.067),10)
for s in (-1,1):
    sphere((-.058,.082*s,.283),(.185,.059,.109),blue,(0,-.55,0),16)
    for j in range(7):
        sphere((-.102-j*.014,s*(.108-.002*j),.227+.012*j),(.14,.021,.018),[crow,ink,blue][j%3],(0,-.74+.074*j,0),10)
    for j in range(5):
        sphere((.05-.013*j,.104*s,.328+.014*j),(.073,.026,.017),blue if j%2 else ink,(0,-1.06+.118*j,0),10)
finish("Breast",(0,0,.163))
sphere((.138,0,.469),(.119,.104,.114),crow,n=20)
for k in range(2):
    rows=[]
    for i in range(11):
        u=i/10
        z=.467+.012*sin(pi*u)-.041*u**3 if not k else .435-.017*u**3
        rows.append([(.21+u*(.172-.015*k),.052*(1.013-u)*cos(a*pi/6),z+(.037-.019*k)*(1.01-u)*sin(a*pi/6)) for a in range(12)])
    loft(rows,'1a2735' if k==0 else ink)
for s in [-1,1]:
    sphere((.197,s*.084,.49),(.021,.013,.021),gold,n=12)
    sphere((.199,s*.091,.491),(.013,.009,.013),crow,n=12)
    sphere((.202,s*.099,.497),(.005,.004,.005),lamp,n=8)
finish("Head",(.087,0,.402))

# A little guardian, asleep until the moon is touched.
fur='bebdb2'
sphere((0,0,.136),(.126,.116,.163),fur,n=14)
sphere((0,.012,.318),(.121,.104,.105),paper,n=16)
for j in [-1,1]:
    sphere((j*.055,-.049,.095),(.042,.054,.095),fur)
    band((j*.073,0,.36),.055,.116,fur,.001,5)
    sphere((j*.047,-.082,.325),(.014,.013,.009),ink,n=8)
sphere((0,-.094,.294),(.009,.008,.006),wood,n=8)
finish("Neko")
for i in range(10):
    def tail(j):
        return (-.023*j,.03*sin(j/2),.036+.12*(j/10)**4)
    rod(tail(i),tail(i+1),.024,fur if i<7 else blue,n=7)
finish("Tail")

sphere((0,0,0),(1,1,1),paper,n=72)
finish("Tsuki")
# The perspective lens ships with the models. Runtime adjusts its shift for mobile.
lens = bpy.data.cameras.new("Lake")
lens.lens=50
cam=bpy.data.objects.new("Lake",lens)
scene.collection.objects.link(cam)
scene.camera=cam
bpy.ops.export_scene.gltf(filepath=str(out/"garden.glb"), export_format="GLB",
                          export_cameras=True, export_texcoords=False,
                          export_materials='NONE',export_vertex_color='ACTIVE',
                          export_yup=True,export_animations=False)
src=out/"garden.glb"
raw=src.read_bytes()
packed=gzip.compress(raw,compresslevel=9,mtime=0)
(out/"garden.glb.gz").write_bytes(packed)
src.unlink()
print(f'Lake garden: {len(raw)} bytes, {len(packed)} gzipped')

