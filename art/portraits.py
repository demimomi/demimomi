"""Run with blender -b -P art/portraits.py. The small Earth uses a Natural Earth land mask.
See pack-portraits.sh for the coastline projection and output settings.
"""
import bpy as b, math, os
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=int(os.getenv('SAMPLES','60'))
s.cycles.use_denoising=False
s.render.resolution_percentage=100
s.render.film_transparent=True
s.world=b.data.worlds.new('Night')
s.world.color=(.048,.018,.012)
b.ops.object.camera_add(location=(0,0,6))
s.camera=b.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=2.004
b.ops.mesh.primitive_uv_sphere_add(segments=256,ring_count=160)
o=b.context.object
o.name='SOL'
b.ops.object.shade_smooth()
def shader(name):
 global n,link,p,coords,rim
 m=b.data.materials.new(name)
 o.data.materials.clear()
 o.data.materials.append(m)
 m.use_nodes=True
 n=m.node_tree.nodes
 link=m.node_tree.links.new
 p=n.get('Principled BSDF')
 coords=node('TexCoord').outputs['Generated']
 rim=node('LayerWeight').outputs['Facing']
def node(k):return n.new('ShaderNode'+k)
def noise(pos,scale,d=0,rough=.55):
 a=node('TexNoise')
 link(pos,a.inputs[0])
 for key,val in [('Scale',scale),('Detail',7),('Distortion',d),('Roughness',rough)]:a.inputs[key].default_value=val
 return a.outputs[0]
def ramp(port,stops):
 a=node('ValToRGB')
 es=a.color_ramp.elements
 es.remove(es[1])
 for j,(pos,col) in enumerate(stops):
  e=es.new(pos) if j else es[0]
  e.position=pos;e.color=(*col,1)
 link(port,a.inputs[0])
 return a.outputs[0]
def mix(port,u,v,mode='MIX'):
 a=node('MixRGB');a.blend_type=mode
 for inp,x in zip(a.inputs,[port,u,v]):
  if isinstance(x,(int,float,tuple)):inp.default_value=x
  else:link(x,inp)
 return a.outputs[0]
def bump(port,depth,strength):
 a=node('Bump')
 a.inputs['Strength'].default_value=strength
 a.inputs['Distance'].default_value=depth
 link(port,a.inputs['Height'])
 link(a.outputs[0],p.inputs['Normal'])
def light(loc,power,size,color):
 b.ops.object.light_add(type='AREA',location=loc)
 a=b.context.object
 a.rotation_euler=(-a.location).to_track_quat('-Z','Y').to_euler()
 a.data.energy=power;a.data.size=size;a.data.shape='DISK';a.data.color=color
def render(name,res):
 s.render.resolution_x=s.render.resolution_y=res
 s.render.filepath=os.path.abspath(name+'.png')
 b.ops.render.render(write_still=True)
 for a in list(s.objects):
  if a.type=='LIGHT':b.data.objects.remove(a,do_unlink=True)
def sun():
 shader('Fired amber')
 p.inputs['Roughness'].default_value=.32
 p.inputs['Metallic'].default_value=.32
 p.inputs['Coat Weight'].default_value=.32
 p.inputs['Coat Roughness'].default_value=.14
 # Long, oblique ribbons of darker material embedded below the glaze.
 warp=node('Mapping')
 link(coords,warp.inputs['Vector'])
 warp.inputs['Rotation'].default_value=(.27,-.15,.34)
 warp.inputs['Scale'].default_value=(1,1,1)
 stretch=node('VectorMath');stretch.operation='MULTIPLY'
 link(warp.outputs[0],stretch.inputs[0])
 stretch.inputs[1].default_value=(1,3.8,1.7)
 bands=noise(stretch.outputs[0],2.4,1.36,.46)
 ochre=ramp(bands,[(.25,(.16,.033,.006)),(.39,(.56,.19,.021)),(.45,(.82,.37,.075)),(.49,(.54,.16,.018)),(.555,(.96,.53,.145)),(.61,(.85,.34,.055)),(.67,(1,.68,.26)),(.75,(1,.82,.55))])
 base=ramp(noise(coords,4.5,.22),[(.29,(.21,.047,.01)),(.53,(.78,.33,.061)),(.73,(1,.68,.21))])
 pigment=mix(float(os.getenv('MARBLE','.44')),base,ochre)
 link(pigment,p.inputs['Base Color'])
 bump(noise(coords,106),.005,.15)
 link(ramp(rim,[(0,(.006,.002,0)),(.85,(.022,.006,.001)),(.975,(.26,.062,.005)),(1,(1,.56,.1))]),p.inputs['Emission Color'])
 p.inputs['Emission Strength'].default_value=.7
 for args in [((-3,4,2.8),610,3.4,(1,.9,.76)),((-2,2.3,3.6),157,.55,(1,.93,.7)),((3,-2,-2.6),720,2.1,(1,.47,.11)),((2,3,-2.5),350,1.6,(.59,.82,1)),((1,-2,3),24,5,(1,.54,.35)),((-3,1,-2),355,2,(1,.52,.21))]:light(*args)
 render('amber',int(os.getenv('RES','1152')))
def earth():
 shader('Pacific twilight')
 land=node('TexImage')
 land.image=b.data.images.load(os.path.abspath('coast.png'))
 link(coords,land.inputs['Vector'])
 water=ramp(noise(coords,7,.32),[(.32,(.006,.024,.055)),(.67,(.025,.15,.24))])
 forests=ramp(noise(coords,6),[(.25,(.02,.07,.08)),(.52,(.12,.25,.19)),(.63,(.38,.29,.14)),(.76,(.51,.48,.34))])
 ground=mix(land.outputs[0],water,forests)
 vapor=noise(coords,6,1.1,.6)
 clouds=ramp(vapor,[(.48,(0,0,0)),(.556,(.15,.15,.15)),(.65,(.87,.87,.87))])
 link(mix(clouds,ground,(.86,.91,1,1)),p.inputs['Base Color'])
 p.inputs['Roughness'].default_value=.47
 bump(vapor,.018,.45)
 link(ramp(rim,[(.1,(.002,.003,.005)),(.68,(.015,.05,.08)),(.94,(.12,.48,.83)),(1,(.54,.91,1))]),p.inputs['Emission Color'])
 p.inputs['Emission Strength'].default_value=.78
 light((-4,3,2.1),785,2.1,(.94,.99,1))
 light((3,-1,-2),95,1.8,(.17,.5,1))
 render('terra',384)
sun()
if os.path.isfile('coast.png'):earth()
