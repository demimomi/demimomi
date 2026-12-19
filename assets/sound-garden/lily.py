# blender -b -t 4 -P lily.py
import bpy as b
from math import *
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=32;s.cycles.use_denoising=False
s.render.film_transparent=True
s.render.resolution_x=s.render.resolution_y=192
s.render.resolution_percentage=100
s.world=b.data.worlds.new('Sky')
s.world.color=(.63,.66,.82)
def mat(c):
 m=b.data.materials.new('Silk')
 m.diffuse_color=(*c,1)
 return m
gold=mat((1,.52,.015))
for layer,n in enumerate([11,9,7]):
 m=mat([(1,.24,.49),(1,.55,.73),(1,.87,.79)][layer])
 for k in range(n):
  a=2*pi*k/n+layer*.37
  v=[];f=[]
  for i in range(17):
   t=i/16
   for j in range(9):
    u=j/4-1
    x=.08+t*(.91-.22*layer)
    y=u*.215*sin(pi*t)**.8*(1-layer*.13)
    z=.04*layer+(.24+.16*layer)*t*t+.09*u*u*sin(pi*t)+.04*t*cos(k*4)
    v.append((x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z))
    p=len(v)-1
    if i*j:f.append((p-10,p-1,p,p-9))
  mesh=b.data.meshes.new('Petal')
  mesh.from_pydata(v,[],f)
  mesh.materials.append(m)
  s.collection.objects.link(b.data.objects.new('Petal',mesh))
for i in range(44):
 r=.22*sqrt(i/44)
 b.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.042,location=(r*cos(i*2.4),r*sin(i*2.4),.31-r*.35))
 o=b.context.object;o.scale.z=2.1;o.data.materials.append(gold)
b.ops.object.camera_add(location=(0,-4,3.3))
s.camera=b.context.object
s.camera.rotation_euler=(Vector((0,0,.28))-s.camera.location).to_track_quat('-Z','Y').to_euler()
s.camera.data.type='ORTHO';s.camera.data.ortho_scale=2.08
b.ops.object.light_add(type='AREA',location=(-1,1,3))
b.context.object.data.energy=230
b.context.object.data.size=2
s.render.filepath=b.path.abspath('//lily.png')
b.ops.render.render(write_still=True)
