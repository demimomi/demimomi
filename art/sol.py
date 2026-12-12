import bpy as b, math, os
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=12
s.cycles.use_denoising=False
s.render.resolution_x=s.render.resolution_y=720
s.render.resolution_percentage=100
s.render.film_transparent=True
s.world=b.data.worlds.new('Night')
s.world.color=(.045,.019,.016)
b.ops.object.camera_add(location=(0,0,6))
s.camera=b.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=2.01
b.ops.mesh.primitive_uv_sphere_add(segments=160,ring_count=96)
o=b.context.object
o.name='SOL'
b.ops.object.shade_smooth()
m=b.data.materials.new('Amber porcelain')
o.data.materials.append(m)
m.use_nodes=True
n=m.node_tree.nodes
link=m.node_tree.links.new
p=n.get('Principled BSDF')
p.inputs['Roughness'].default_value=.34
p.inputs['Metallic'].default_value=.29
p.inputs['Coat Weight'].default_value=.42
p.inputs['Coat Roughness'].default_value=.16
def noise(scale):
 a=n.new('ShaderNodeTexNoise')
 a.inputs['Scale'].default_value=scale
 a.inputs['Detail'].default_value=6
 return a.outputs[0]
r=n.new('ShaderNodeValToRGB')
for e,pos,c in zip(r.color_ramp.elements,[.25,.76],[(.29,.073,.025,1),(.95,.56,.16,1)]):
 e.position=pos
 e.color=c
link(noise(5),r.inputs[0])
link(r.outputs[0],p.inputs[0])
u=n.new('ShaderNodeBump')
u.inputs['Strength'].default_value=.15
u.inputs['Distance'].default_value=.009
link(noise(110),u.inputs['Height'])
link(u.outputs[0],p.inputs['Normal'])
for loc,power,size,color in [((-3,4,3),560,3,(1,.91,.72)),((-2,2,4),80,.52,(1,.94,.78)),((3,-2,-2),460,2,(1,.46,.17)),((2,3,-2),320,2,(.5,.79,1)),((1,-2,3),40,5,(1,.58,.4))]:
 b.ops.object.light_add(type='AREA',location=loc)
 a=b.context.object
 a.rotation_euler=(-a.location).to_track_quat('-Z','Y').to_euler()
 a.data.energy=power
 a.data.size=size
 a.data.shape='DISK'
 a.data.color=color
s.render.filepath=os.path.abspath('sol.png')

if not os.path.exists('sol.png'): b.ops.render.render(write_still=True)
# Export the inclined orbital planes for the interactive orthographic view.
import json
from mathutils import Vector
planes=[]
for radius,tilt,angle in [(1.29,65,16),(1.58,-49,-31),(1.89,68,-12)]:
 b.ops.mesh.primitive_circle_add(vertices=192,radius=radius,rotation=(math.radians(tilt),0,math.radians(angle)))
 ring=b.context.object
 ring.name='Orbit'
 basis=ring.matrix_world.to_3x3()
 planes.append([[round(x,6) for x in basis@Vector(v)] for v in [(radius,0,0),(0,radius,0)]])
with open('planes.json','w') as f:json.dump(planes,f)

b.ops.wm.save_as_mainfile(filepath=os.path.abspath('SOL.blend'),compress=True)