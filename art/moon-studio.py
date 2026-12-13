"""Run blender -b -P art/moon-studio.py -- shrine | moon | crow (one at a time).
Render isolated models to work/, then pack with node art/moon-pack.cjs.
All models and armature poses use the same right-handed space, +Z up, -Y toward the lake.
"""
import bpy as b, math, os, sys, random as rand
from math import sin,cos,pi,sqrt
from mathutils import Vector, Euler
rand.seed(369)
U=rand.uniform
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.render.film_transparent=True
s.cycles.use_denoising=False
s.cycles.samples=16
s.cycles.max_bounces=4
s.render.use_persistent_data=True
s.render.resolution_percentage=100
s.world=b.data.worlds.new('Dusk')
s.world.color=(.17,.215,.235)
scene=sys.argv[-1]
os.makedirs("work",exist_ok=True)
def material(name,color,rough=.58,metal=.03,grain=0,emit=0):
 m=b.data.materials.new(name);m.use_nodes=True
 n=m.node_tree.nodes;l=m.node_tree.links.new
 p=n.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*color,1)
 p.inputs['Metallic'].default_value=metal
 p.inputs['Roughness'].default_value=rough
 if emit:
  p.inputs['Emission Color'].default_value=(*color,1);p.inputs['Emission Strength'].default_value=emit
 if grain:
  q=n.new('ShaderNodeTexNoise');q.inputs['Scale'].default_value=grain;q.inputs['Detail'].default_value=6
  a=n.new('ShaderNodeValToRGB')
  for e,scale,pos in zip(a.color_ramp.elements,[.29,1.43],[.34,.63]):
   e.position=pos;e.color=(*(v*scale for v in color),1)
  l(q.outputs[0],a.inputs[0]);l(a.outputs[0],p.inputs[0])
  u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=.29;u.inputs['Distance'].default_value=.096
  l(q.outputs[0],u.inputs['Height']);l(u.outputs[0],p.inputs['Normal'])
 return m
def empty(name,p=(0,0,0),parent=None):
 obj=b.data.objects.new(name,None);s.collection.objects.link(obj);obj.parent=parent;obj.location=p;return obj
def geom(name,vs,fs,m,parent=None,smooth=False):
 mesh=b.data.meshes.new(name);mesh.from_pydata(vs,[],fs);mesh.update()
 o=b.data.objects.new(name,mesh);s.collection.objects.link(o);o.parent=parent
 if m:mesh.materials.append(m)
 if smooth:
  for f in mesh.polygons:f.use_smooth=True
 return o
def finish(m,par=None,sm=False):
 o=b.context.object;o.parent=par;o.data.materials.append(m)
 if sm:
  for f in o.data.polygons:f.use_smooth=True
 return o
def box(p,d,m,par=None,rot=(0,0,0),bev=0):
 b.ops.mesh.primitive_cube_add(size=1,location=p,rotation=rot)
 o=finish(m,par);o.scale=d
 if bev:
  a=o.modifiers.new('Soft edges','BEVEL');a.width=bev;a.segments=2
 return o
def ball(p,sc,m,par=None,rot=(0,0,0),seg=24):
 b.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2,location=p,rotation=rot)
 o=finish(m,par,True);o.scale=sc;return o
def rod(a,d,r,m,par=None,end=None,n=12):
 a=Vector(a);d=Vector(d)
 b.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=end if end is not None else r,depth=(a-d).length,location=(a+d)*.5)
 o=finish(m,par);o.rotation_euler=(d-a).to_track_quat('Z','Y').to_euler()
 return o
def cam(width,resx,resy,loc,target):
 b.ops.object.camera_add(location=loc);o=b.context.object;s.camera=o;o.data.type='ORTHO';o.data.ortho_scale=width
 o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
 s.render.resolution_x=resx;s.render.resolution_y=resy
 return o
def sun(direction,power,rgb,angle=.2):
 b.ops.object.light_add(type='SUN')
 o=b.context.object;o.data.color=rgb;o.data.energy=power;o.data.angle=angle
 o.rotation_euler=Vector(direction).to_track_quat('-Z','Y').to_euler()
def point(p,energy,r):
 b.ops.object.light_add(type='POINT',location=p);o=b.context.object
 o.data.energy=energy;o.data.color=(1,.47,.18);o.data.shadow_soft_size=r
def save(n):
 s.render.filepath=os.path.abspath('work/'+n+'.png')
 b.ops.render.render(write_still=True)
def curved(start,end,height,width,depth,arc,mat,par,y=0):
 vs=[];fs=[]
 for i in range(25):
  x=start+(end-start)*i/24;z=height+arc*(i/12-1)**2
  vs.extend([(x,y+a*depth*.5,z+h*width*.5) for a,h in [(-1,-1),(1,-1),(1,1),(-1,1)]])
  if i:
   k=4*i
   for j in range(4):fs.append((k-4+j,k-4+(j+1)%4,k+(j+1)%4,k+j))
 fs.extend([(0,3,2,1),(96,97,98,99)])
 return geom('Swept lintel',vs,fs,mat,par)
if scene=='shrine':
 # Orthographic frame 192 x 120. Sight line looks slightly down on the eaves.
 cam(192,576,360,(0,-360,86),(0,0,36))
 sun((.62,.65,-.83),2.15,(1,.87,.68))
 sun((.8,-.52,-.38),3.8,(1,.85,.56))
 sun((-.62,.09,-.7),.64,(.49,.75,1))
 root=empty('Island')
 wood=material('Vermilion under rain',(.31,.062,.027),grain=7)
 dark=material('Cypress',(.096,.039,.018),grain=8)
 black=material('Lacquer',(.012,.016,.016),.38,.12,grain=15)
 copper=material('Old brass',(.48,.27,.086),.34,.45,4)
 tile=material('Patinated copper',(.037,.072,.068),.54,.24,9)
 rock=material('Wet shale',(.042,.054,.048),grain=6)
 moss=material('Moss',(.031,.054,.027),grain=12)
 rope=material('Straw',(.47,.32,.15),grain=17)
 white=material('Paper',(.81,.74,.51))
 flame=material('Lantern',(.99,.47,.14),emit=3.5)
 stone=material('Stone',(.16,.17,.145),grain=9)
 foliage=material('Pine',(.012,.034,.023),grain=7)
 def boulder(x,y,z,rx,ry,rz,mat):
  b.ops.mesh.primitive_ico_sphere_add(subdivisions=2,location=(x,y,z),rotation=(0,0,U(-.25,.25)))
  o=finish(mat,root);o.scale=(rx,ry,rz)
  for v in o.data.vertices:v.co*=U(.81,1.13)
 # A broken stone bank and a flight of steps that recedes to the sanctum.
 boulder(-2,6,-.6,68,25,6,rock)
 for j in range(92):
  a=U(0,2*pi);x=cos(a)*U(51,67);y=sin(a)*U(19,28)+4
  boulder(x,y,U(-1,1.5),U(3,11),U(3,7),U(1,6),rock if j%3 else moss)
 for j in range(12):
  u=j/11
  box((-21+u*32,-19+j*3.54,2+j*.85),(31-u*8,5,2),stone,root,(0,0,-.21),.047)
 # The torii is the closest structure. Coordinate of the crow is exported below.
 gate=empty('Myojin torii',(-22,-13,3),root);gate.rotation_euler.z=-.075
 for sign in (-1,1):
  a=sign*22
  rod((a,0,0),(a*.86,0,58),3.18,wood,gate,2.55,24)
  for z,h,r,m in [(0,2,4.85,stone),(2,5.5,3.65,black),(7.5,.55,3.7,copper),(51,2,3,black)]:
   rod((a*(1-.0025*z),0,z),(a*(1-.0025*z),0,z+h),r,m,gate)
  box((sign*29,0,40.45),(1.3,4,4.7),dark,gate)
 curved(-34,34,54,4.3,6.7,4,wood,gate)
 curved(-36.7,36.7,57.3,2.7,8.5,4.4,black,gate)
 curved(-36.8,36.8,58.7,.53,8.9,4.52,copper,gate)
 box((0,0,40.5),(58,3.4,3.7),wood,gate)
 box((0,0,47),(6,3.6,10),wood,gate)
 box((0,-2,47),(6.9,.9,10),copper,gate)
 box((0,-2.6,47),(5.4,.6,8.7),black,gate)
 for j in range(17):
  x=-20+j*40/17;d=x+40/17
  rod((x,-2.5,32+.012*x*x),(d,-2.5,32+.012*d*d),.85,rope,gate)
 for x in [-13,-4.5,4.5,13]:
  z=32+.012*x*x
  for j in range(4):
   box((x+.46*(j%2),-2.53,z-1.4*j-1),(1.6,.19,2.25),white,gate,(0,.54 if j%2 else -.54,.04))
 # Raised honden. Layered curved eaves, capping logs, forked finials and doors.
 hall=empty('Sanctuary',(15,21,11),root);hall.rotation_euler.z=-.21
 box((0,0,-3),(40,27,7),rock,hall)
 box((0,0,1),(41,31,2),dark,hall)
 box((0,0,11),(29,18,18),dark,hall)
 for sign in [-1,1]:
  for x in (5.4,14.8,18.2):
   rod((sign*x,-10,2),(sign*x,-10,21),.96,wood,hall)
  box((sign*8,-9.15,11),(9,.45,9),flame,hall)
  for j in range(4):box((sign*(4.3+j*2.5),-9.6,11),(.48,.7,10),dark,hall)
  for j in (7,10,13,16):box((sign*8,-9.6,j),(10,.7,.48),dark,hall)
  box((sign*3,-10,9),(5.6,1,15),wood,hall)
  rod((sign*2,-10.5,10),(sign*2,-11,10),.6,copper,hall)
 for z in (3,17,20):box((0,-10,z),(41,3,1.5),wood,hall)
 for sign in (-1,1):
  for j in range(17):
   u=j/16
   y=sign*u*20; z=36-17*(1-(1-u)**1.65)
   curved(-22-3*u,22+3*u,z,1.7,2.1,2.7*u,tile,hall,y)
   if j==16:curved(-25,25,z-1.6,1.25,2.3,2.7,dark,hall,y)
  rod((sign*20,-14,22),(sign*20,6,43),.9,copper,hall)
  rod((sign*20,14,22),(sign*20,-6,43),.9,copper,hall)
 rod((-25,0,37),(25,0,37),1.25,black,hall)
 for j in range(-2,3):rod((j*7,-4,38.6),(j*7,4,38.6),.99,wood,hall)
 for x,y,z in [(-55,-7,2),(8,-15,4),(39,5,3),(-10,7,7)]:
  l=empty('Stone lantern',(x,y,z),root)
  for h,rad,top,d,m in [(0,4,2,3,stone),(3,1.2,.94,6,stone),(9,3,2.2,1.7,stone),(10.7,1.65,1.65,3.5,flame),(14,4.1,1.1,2.9,tile),(16.9,.96,.1,2.3,stone)]:
   rod((0,0,h),(0,0,h+d),rad,m,l,top,6)
  point((x,y-1,z+12),58,2.8)
 for x,y,h in [(-54,13,27),(48,13,43),(58,14,36),(41,26,54),(55,28,61),(62,17,32),(69,20,21)]:
  boulder(x,y-1,-1,9,8,5,rock)
  rod((x,y,1),(x-2,y,h),1.16,dark,root,.35)
  for j in range(9):
   z=h*(j*.073+.31)
   rod((x+U(-2,2),y+U(-2,2),z),(x-2,y,z+h*.28),(.18-.012*j)*h,foliage,root,.14,9)
 # An orthographic turntable: record the landing point in the same projection as the render.
 import json
 from bpy_extras.object_utils import world_to_camera_view
 anchors=[]
 for i in range(9):
  root.rotation_euler.z=math.radians(-5+i*2.75)
  b.context.view_layer.update()
  pos=world_to_camera_view(s,s.camera,gate.matrix_world @ Vector((-23,0,60.8)))
  anchors.append([round(pos.x*192,3),round((1-pos.y)*120,3)])
  if i==4:b.ops.wm.save_as_mainfile(filepath=os.path.abspath('work/shrine.blend'),compress=True)
  save('gate-%02d'%i)
 with open('work/perch.json','w') as f:json.dump(anchors,f)
if scene=='moon':
 # View-space normals from a real cratered surface, lit in the browser at the current phase.
 cam(2.005,480,480,(0,-6,0),(0,0,0))
 s.cycles.samples=3
 s.view_settings.view_transform='Raw';s.render.dither_intensity=0
 from mathutils import noise
 m=material('Relief normals',(.5,.5,.5))
 n=m.node_tree.nodes;l=m.node_tree.links.new
 inp=n.new('ShaderNodeNewGeometry')
 x=n.new('ShaderNodeVectorMath');x.operation='MULTIPLY_ADD'
 x.inputs[1].default_value=(.5,.5,.5);x.inputs[2].default_value=(.5,.5,.5)
 l(inp.outputs['Normal'],x.inputs[0])
 em=n.new('ShaderNodeEmission')
 l(x.outputs[0],em.inputs[0]);l(em.outputs[0],n.get('Material Output').inputs['Surface'])
 b.ops.mesh.primitive_uv_sphere_add(segments=432,ring_count=256)
 o=finish(m,None,True);o.name='Tsuki'
 scars=[(-.51,.18,.115),(-.52,.11,.049),(.29,-.54,.125),(.67,.28,.08),(-.28,-.45,.064)]
 for i in range(31):
  a=U(0,2*pi);r=U(.1,.96);scars.append((r*cos(a),r*sin(a),U(.021,.07)))
 for v in o.data.vertices:
  q=v.co
  d=.0042*noise.fractal(q*4,.9,2,5)+.0018*noise.noise(q*20)
  if q.y<-.12:
   for a,h,r in scars:
    if abs(q.x-a)>r*1.38 or abs(q.z-h)>r*1.38:continue
    f=((q.x-a)**2+(q.z-h)**2)/r**2
    d+=.067*r*(.33*math.exp(-((f-.89)**2)/.084)-max(0,1-f)**2)
  v.co*=1+d
 o.data.update()
 b.ops.wm.save_as_mainfile(filepath=os.path.abspath('work/moon.blend'),compress=True)
 save('lunar')
if scene=='crow':
 # Three separately positioned feet. All bones are parent empties; axes are
 # in model space, with -X at the bill and +/-Y at the wingtips.
 s.cycles.samples=10
 cam(13.2,234,234,(-7,-24,5.8),(0,0,0))
 sun((.78,.54,-.62),3.55,(1,.9,.68))
 sun((.18,-.76,-.44),6.8,(.72,.85,1))
 sun((-.7,-.5,.22),1.4,(1,.64,.29))
 ink=material('Ink',(.005,.009,.014),.51,.09)
 blue=material('Blue black',(.01,.023,.04),.53,.18)
 violet=material('Violet',(.023,.017,.034),.47,.25)
 quill=material('Steel',(.044,.056,.062),.49,.28)
 horn=material('Horn',(.019,.02,.017),.36,.12)
 gold=material('Eye',(.97,.58,.095),emit=.64)
 torso=empty('Breast');head=empty('Neck',(-1.08,0,.29),torso)
 # Rounded breast, ruff and tapered tail.
 ball((-.03,0,.04),(1.53,.71,.76),ink,torso,(0,.09,0))
 ball((-.8,0,.23),(.93,.657,.77),ink,torso)
 ball((-.35,0,.29),(.691,.586,.63),ink,head)
 for side in (-1,1):
  ball((-.65,side*.48,.36),(.125,.089,.123),gold,head)
  ball((-.677,side*.545,.365),(.08,.05,.081),ink,head)
  ball((-.69,side*.58,.408),(.028,.018,.028),gold,head)
  ball((.32,side*.485,.12),(1.25,.32,.53),blue,torso,(0,.16,0))
  for i in range(5):
   ball((.83+i*.105,side*(.7-.024*i),.19-.11*i),(1.09,.081,.122),[ink,blue,violet,ink,blue][i],torso,(0,.19,-side*.097),16)
  for i in range(4):
   ball((-.36+i*.11,side*.456,-.07),(.168,.114,.48),blue if i%2 else ink,head,(0,-.53,0),16)
 for j in range(-3,4):
  ball((2,j*.101,-.117),(1.42-.03*abs(j),.154,.078),[ink,blue,violet][j%3],torso,(0,.135,j*.085),16)
 # Two curved, tapered mandibles.
 for top in [True,False]:
  vs=[];fs=[]
  for j in range(10):
   u=j/9
   z=.255+.056*sin(pi*u)-.166*u**3 if top else .092+.013*u
   for i in range(10):
    a=i*pi/5
    vs.append((-.73-u*(1.28 if top else 1.19),.329*(1.03-u)*cos(a),z+(.195 if top else .096)*(1.04-u)*sin(a)))
    if j:
     k=10*j;d=(i+1)%10;fs.append((k+i,k+d,k+d-10,k+i-10))
  geom('Beak',vs,fs,horn,head,True)
 legs=[]
 for j in (-1,0,1):
  leg=empty('Leg '+str(j),(j*.4,j*.34,-.23))
  legs.append(leg)
  ball((.095,0,-.235),(.212,.17,.32),ink,leg,(0,-.4,0),16)
  rod((.1,0,-.3),(.24,0,-.8),.092,horn,leg,.07)
  rod((.24,0,-.8),(-.07,0,-1.32),.076,horn,leg,.056)
  for a in [-.48,-.095,.45,pi]:
   rod((-.07,0,-1.32),(-.07-.463*cos(a),.36*sin(a),-1.37),.067,horn,leg,.019)
 def feather(start,end,r,m,parent):
  # Loft a cambered cross-section along the shaft; the last vanes separate at the tips.
  a=Vector(start);d=Vector(end);normal=(d-a).normalized()
  u=Vector((0,0,1)).cross(normal).normalized()
  vs=[];fs=[]
  for j,w in enumerate([.11,.74,1,1,.95,.74,.04]):
   t=j/6
   for i in range(8):
    theta=i*pi/4
    vs.append(a.lerp(d,t)+u*(r*w*cos(theta))+Vector((.08*sin(t*pi),0,.055*w*sin(theta)+.087*sin(t*pi))))
    if j:
     k=8*j;e=(i+1)%8;fs.append((k+i,k+e,k+e-8,k+i-8))
  geom('Flight feather',vs,fs,m,parent,True)
 wings=[]
 for side in (-1,1):
  arm=empty('Shoulder',(-.65,side*.44,.39),torso)
  wrist=empty('Wrist',(-.13,side*2.55,.02),arm)
  wings.append((side,arm,wrist))
  ball((.21,side*1.2,0),(.63,1.54,.19),ink,arm)
  for j in range(10):
   f=j/9;y=side*(.08+f*2.62)
   feather((.03,y,0),(2.15-.61*f,y+side*(.44+.88*f),-.13),.38,blue if j%3==1 else ink,arm)
  for j in range(6):
   y=side*(.065+.42*j)
   feather((-.22,y,.083),(1.15,y+side*.73,.09),.39,ink if j%2 else blue,arm)
  ball((.12,side*.79,.09),(.61,1.19,.135),blue,wrist)
  for j in range(10):
   f=j/9;x=-.85+f*3.12
   feather((-.22+f*.8,0,.014*j),(x,side*(3.49-1.83*f*f-.27*(j==0)),-.16),.224+.115*f,[ink,blue,ink,violet][j%4],wrist)
   feather((-.16+f*.66,0,.13),(x*.69,side*(1.96-.81*f),.1),.224,ink if j%2 else blue,wrist)
 # Flight, braking, settling on the lintel, watching. Keep both toe and shoulder pivots fixed.
 for i in range(56):
  flap=2*pi*i/24
  fold=min(1,max(0,(i-24)/11))
  watch=max(0,(i-35)/21)
  beat=sin(flap) if i<24 else sin(fold*pi)
  torso.rotation_euler.y=.08+.39*fold+.052*beat
  torso.rotation_euler.x=.11*(1-fold)*cos(flap)
  torso.location.z=.1*fold
  head.rotation_euler.y=-.12*fold-.68*sin(watch*pi)**2
  head.rotation_euler.z=.37*fold+.47*sin(watch*2*pi)
  for leg in legs:leg.rotation_euler.y=-1.16*(1-min(1,fold*2))
  for side,arm,wrist in wings:
   arm.rotation_euler.x=side*(1.03*beat+.07)*(1-fold)
   arm.rotation_euler.z=-side*(.056+fold*1.42)
   wrist.rotation_euler.x=side*(-.38*cos(flap))*(1-fold)
   wrist.rotation_euler.z=-side*(.13+fold*.84)
   arm.scale=(1-fold*.78,1-fold*.71,1-fold*.81)
   if fold>=.79:
    arm.scale=(.015,.015,.015)
  if i==40:b.ops.wm.save_as_mainfile(filepath=os.path.abspath('work/crow.blend'),compress=True)
  save('crow-%02d'%i)
