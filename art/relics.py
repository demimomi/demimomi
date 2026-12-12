import bpy as b,math,random,os
from math import pi,sin,cos
random.seed(369)
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=24
s.cycles.use_denoising=False
s.render.resolution_x=s.render.resolution_y=216
s.render.resolution_percentage=100
s.render.film_transparent=True
s.world=b.data.worlds.new('void')
s.world.color=(.16,.19,.24)
b.ops.object.camera_add(location=(0,0,20))
s.camera=b.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=10.1
for pos,w,c in [((-4,7,6),1720,(1,.81,.58)),((5,-3,-3),2450,(1,.6,.32)),((2,-6,4),530,(.58,.78,1))]:
 b.ops.object.light_add(type='AREA',location=pos)
 a=b.context.object
 a.rotation_euler=(-a.location).to_track_quat('-Z','Y').to_euler()
 a.data.energy=w;a.data.size=4;a.data.color=c
def metal(name,c,d):
 m=b.data.materials.new(name);m.use_nodes=True
 n=m.node_tree.nodes;l=m.node_tree.links.new
 p=n.get('Principled BSDF');p.inputs['Metallic'].default_value=.68;p.inputs['Roughness'].default_value=.405
 q=n.new('ShaderNodeTexNoise');q.inputs['Scale'].default_value=5;q.inputs['Detail'].default_value=7
 r=n.new('ShaderNodeValToRGB')
 for e,v,t in zip(r.color_ramp.elements,[c,d],[.37,.61]):e.color=(*v,1);e.position=t
 l(q.outputs[0],r.inputs[0]);l(r.outputs[0],p.inputs[0])
 u=n.new('ShaderNodeBump');u.inputs['Strength'].default_value=.55;u.inputs['Distance'].default_value=.09
 l(q.outputs[0],u.inputs['Height']);l(u.outputs[0],p.inputs['Normal'])
 return m
bronze=metal('verdigris',(.025,.14,.12),(.88,.41,.1))
iron=metal('pitted iron',(.055,.035,.023),(.61,.54,.41))
dark=metal('basalt',(.004,.006,.009),(.065,.06,.07))
blue=metal('cracked cells',(.009,.018,.045),(.055,.205,.355))
def finish(m):
 o=b.context.object;o.parent=root;o.data.materials.append(m);return o
def box(p,size,m):
 b.ops.mesh.primitive_cube_add(size=1,location=p)
 o=finish(m);o.dimensions=size
 return o
def cyl(p,r,h,m,n=16):
 b.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h,location=p)
 return finish(m)
def rod(a,d,r,m):
 from mathutils import Vector
 a=Vector(a);d=Vector(d)
 o=cyl((a+d)/2,r,(a-d).length,m,8);o.rotation_euler=(a-d).to_track_quat('Z','Y').to_euler()
def ring(p,r,w,m):
 b.ops.mesh.primitive_torus_add(location=p,major_radius=r,minor_radius=w,major_segments=48,minor_segments=6)
 finish(m)
for i in range(2):
 b.ops.object.empty_add();root=b.context.object
 root.rotation_euler=(-.55 if not i else -.82,.32 if not i else -.34,.06)
 cyl((0,0,0),1.05,2.2,bronze,10)
 for z in [-1.1,-.85,.56,.98]:cyl((0,0,z),1.13,.13,iron,10)
 for j in range(10):
  a=j*pi/5
  cyl((1.04*cos(a),1.04*sin(a),0),.062,2.35,dark if j%3 else iron)
 for sign in [-1,1]:
  rod((0,0,0),(sign*4.45,0,0),.095,iron)
  if not i:
   for y in [-1.03,1.03]:rod((sign*1.45,y,0),(sign*4.45,y,0),.057,bronze)
   for j in range(6):
    x=sign*(1.7+j*.49)
    box((x-.24*sign,0,0),(.045,2.12,.08),iron)
    for k in range(4):
     if (sign,j,k) in [(1,5,3),(-1,4,0),(-1,5,0),(1,2,1)]:continue
     box((x,(k-1.5)*.5,.04),(.44,.46,.09),blue if random.random()>.14 else bronze).rotation_euler.x=random.uniform(-.16,.16)
   if sign==1:
    for z,r,m in [(1.16,.83,dark),(1.34,.73,bronze),(1.5,.55,iron),(1.59,.4,dark),(1.7,.27,blue)]:cyl((0,0,z),r,.17,m)
  else:
   for j in range(4):
    x=sign*(1.45+.48*j)
    box((x,0,0),(.33,1.2-j*.15,.55),bronze if j%2 else iron)
   rod((sign*2,0,0),(sign*3.7,-1.6,-.45),.05,iron)
   cyl((sign*3.7,-1.6,-.45),.18,.42,bronze)
 if i:
  for j in range(22):
   r=.1+j*.097;ring((0,0,1.15+.18*r*r),r,.062,bronze if j%5 else iron)
  ring((0,0,1.96),2.16,.096,iron)
  for j in range(12):
   a=j*pi/6;end=(2.13*cos(a),2.13*sin(a),1.96)
   rod((0,0,1.2),end,.044,iron)
   if j%4==0:rod(end,(0,0,3.78),.05,dark)
  cyl((0,0,3.8),.28,.55,bronze)
 else:
  for x in [-.7,.7]:
   rod((x,0,-1),(x*1.7,-2.55,-2),.05,iron)
   cyl((x*1.7,-2.55,-2),.13,.29,bronze)
 # Aged antenna feed, brass housing rims, bent aerials, narrow panel buses.
 if i:
  ring((0,0,1.988),2.12,.036,bronze)
  for sign in [-1,1]:
   for j in range(3):
    x=sign*(3.25+j*.43)
    cyl((x,0,0),.166,.38,iron)
   rod((sign*3.7,-1.6,-.45),(sign*3.98,-1.9,-1.5),.036,bronze)
   rod((sign*.83,0,-.72),(sign*1.52,1.44,-2.85),.04,iron)
   cyl((sign*1.52,1.44,-2.85),.11,.36,dark)
 else:
  ring((0,0,1.71),.33,.047,bronze)
  for sign in [-1,1]:
   rod((sign*1.46,0,0),(sign*2.22,0,-.56),.04,bronze)
   rod((sign*1.16,0,0),(sign*1.8,.95,0),.045,iron)
   for y in [-.5,0,.5]:
    rod((sign*1.45,y,.077),(sign*4.44,y,.077),.016,iron)
   for j in range(4):
    rod((sign*.95,-.95,-1+j*.36),(sign*.95,.95,-1+j*.36),.042,bronze)
 os.makedirs('frames',exist_ok=True)
 s.render.use_persistent_data=True
 for j in range(64):
  # Continuous attitude cycle. Keep the optics readable as the arrays bank.
  f=2*pi*j/64
  root.rotation_euler=((-0.76 if i else -.49)+.46*sin(f),(.49 if i else .57)*cos(f)+.09*sin(2*f),.095*sin(2*f))
  s.render.filepath=os.path.abspath('frames/%d-%02d.png'%(i,j))
  b.ops.render.render(write_still=True)
 for o in list(root.children):b.data.objects.remove(o,do_unlink=True)
