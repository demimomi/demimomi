"""Build SOL's receding sky in Blender 4.5.

blender -b --factory-startup --python-exit-code 1 -P art/sol-stars.py -- /path/to/studio
Writes the editable .blend to the studio and the two web assets to assets/sol.
Coordinates match art/sol.py. SOL is at the origin, one unit in radius.
"""
import math
import random
import struct
import sys
from pathlib import Path

import bpy
from mathutils import Vector

studio = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
studio.mkdir(exist_ok=True, parents=True)
assets = Path(__file__).resolve().parents[1] / 'assets' / 'sol'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 8
scene.cycles.max_bounces = 0
scene.cycles.use_denoising = False
scene.cycles.use_adaptive_sampling = False
scene.render.resolution_x = scene.render.resolution_y = 1600
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'Standard'
scene.render.dither_intensity = .4
scene.world = bpy.data.worlds.new('Night')
scene.world.color = (0, 0, 0)
bpy.ops.object.camera_add(location=(0, 0, 6))
cam = scene.camera = bpy.context.object
cam.name = 'SOL | 8 solar radii across'
cam.data.lens = 27
cam.data.sensor_width = 36
cam.data.clip_end = 300
cam.data.passepartout_alpha = 1
focal = 1000 * cam.data.lens / cam.data.sensor_width
rng = random.Random(369)
uniform = rng.uniform


def emission(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.node_tree.nodes.clear()
    nodes = mat.node_tree.nodes
    shader = nodes.new('ShaderNodeEmission')
    output = nodes.new('ShaderNodeOutputMaterial')
    output.location = (240, 0)
    mat.node_tree.links.new(shader.outputs[0], output.inputs[0])
    return mat, shader


def dust_lane():
    # A narrow, torn seam through two warmer and cooler banks of dust.
    # Sample the noise in the local coordinates of the inclined plane.
    bpy.ops.mesh.primitive_plane_add(size=2, location=(0, 0, -160),
                                     rotation=(0, 0, math.radians(27)))
    plane = bpy.context.object
    plane.name = 'Far | amber and ice'
    plane.color = (.003, .004, .005, 1)
    plane.scale = (166, 166, 1)
    mat, shader = emission('Dust | filaments')
    plane.data.materials.append(mat)
    tree = mat.node_tree

    def node(kind, x, y):
        n = tree.nodes.new('ShaderNode' + kind)
        n.location = (x, y)
        return n

    def math_op(op, a, b, x, y):
        n = node('Math', x, y)
        n.operation = op
        for i, val in enumerate((a, b)):
            if isinstance(val, (float, int)):
                n.inputs[i].default_value = val
            else:
                tree.links.new(val, n.inputs[i])
        return n.outputs[0]

    pos = node('TexCoord', -2180, 0).outputs['Object']
    xy = node('SeparateXYZ', -1920, 190)
    tree.links.new(pos, xy.inputs[0])

    def turbulence(scale, distortion, height):
        n = node('TexNoise', -1920, height)
        tree.links.new(pos, n.inputs['Vector'])
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = 7
        n.inputs['Roughness'].default_value = .62
        n.inputs['Distortion'].default_value = distortion
        return n.outputs['Fac']

    warp = turbulence(4.2, .36, -40)
    fine = turbulence(13, .48, -540)
    bend = math_op('SUBTRACT', warp, .50, -1660, -10)
    shift = math_op('MULTIPLY', bend, .42, -1450, -10)
    height = math_op('ADD', xy.outputs['Y'], shift, -1250, 140)
    distance = math_op('ABSOLUTE', height, 0, -1040, 140)
    edge = node('ValToRGB', -830, 140)
    tree.links.new(distance, edge.inputs[0])
    edge.color_ramp.interpolation = 'EASE'
    edge.color_ramp.elements.remove(edge.color_ramp.elements[-1])
    for i, (loc, value) in enumerate([(0, .06), (.02, .28), (.054, 1),
                                        (.125, .38), (.21, .075), (.34, 0)]):
        e = edge.color_ramp.elements.new(loc) if i else edge.color_ramp.elements[0]
        e.color = (value, value, value, 1)

    filaments = math_op('SUBTRACT', fine, .38, -1250, -440)
    density = math_op('MAXIMUM', filaments, 0, -1040, -440)
    contrast = math_op('POWER', density, 1.8, -830, -440)
    strength = math_op('MULTIPLY', edge.outputs[0], contrast, -490, -220)
    tree.links.new(strength, shader.inputs['Strength'])
    temperature = math_op('ADD', xy.outputs['X'], warp, -1020, 520)
    tint = node('ValToRGB', -490, 440)
    tree.links.new(temperature, tint.inputs[0])
    tint.color_ramp.elements[0].color = (.19, .097, .034, 1)
    tint.color_ramp.elements[1].color = (.048, .133, .18, 1)
    tree.links.new(tint.outputs[0], shader.inputs['Color'])


def lights(name, stars):
    # One editable mesh vertex per star. The same radius and colour attributes
    # drive the Blender render and the web catalogue.
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    obj.color = (.46, .68, .84, 1) if name.startswith('Far') else (1, .77, .36, 1)
    scene.collection.objects.link(obj)
    mesh.from_pydata([p for p, _, _ in stars], [], [])
    radii = mesh.attributes.new('size', 'FLOAT', 'POINT')
    radii.data.foreach_set('value', [r for _, r, _ in stars])
    hues = mesh.attributes.new('tint', 'INT', 'POINT')
    hues.data.foreach_set('value', [h for _, _, h in stars])
    colors = mesh.attributes.new('light', 'FLOAT_COLOR', 'POINT')
    palette = [(1, .65, .31, 1), (.45, .77, 1, 1), (1, .93, .76, 1)]
    colors.data.foreach_set('color', [c for _, _, i in stars for c in palette[i]])
    mat, shader = emission(name)
    attr = mat.node_tree.nodes.new('ShaderNodeAttribute')
    attr.attribute_name = 'light'
    attr.location = (-250, 0)
    mat.node_tree.links.new(attr.outputs['Color'], shader.inputs['Color'])
    shader.inputs['Strength'].default_value = .32 if name.startswith('Far') else 1.8
    group = bpy.data.node_groups.new(name, 'GeometryNodeTree')
    group.interface.new_socket(name='Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    group.interface.new_socket(name='Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    inp = group.nodes.new('NodeGroupInput')
    inp.location = (-280, 50)
    size = group.nodes.new('GeometryNodeInputNamedAttribute')
    size.data_type = 'FLOAT'
    size.inputs['Name'].default_value = 'size'
    size.location = (-280, -100)
    points = group.nodes.new('GeometryNodeMeshToPoints')
    paint = group.nodes.new('GeometryNodeSetMaterial')
    paint.location = (220, 0)
    paint.inputs['Material'].default_value = mat
    out = group.nodes.new('NodeGroupOutput')
    out.location = (450, 0)
    group.links.new(inp.outputs[0], points.inputs['Mesh'])
    group.links.new(size.outputs['Attribute'], points.inputs['Radius'])
    group.links.new(points.outputs[0], paint.inputs[0])
    group.links.new(paint.outputs[0], out.inputs[0])
    obj.modifiers.new('Stellar radii', 'NODES').node_group = group
    return obj


def point(x, y, depth, radius, tint):
    # Compose in a square camera gate, then unproject to world space.
    k = depth / focal
    return Vector((x*k, y*k, cam.location.z-depth)), radius*k, tint


def ribbon():
    # Distant knots follow the same diagonal as the old canvas sky.
    clusters = [(uniform(-485, 485), rng.gauss(0, 41), uniform(6, 28)) for _ in range(54)]
    for i in range(6200):
        if i < 1650:
            x, y = uniform(-500, 500), uniform(-500, 500)
        else:
            if i < 3800:
                u, v = uniform(-498, 498), rng.gauss(0, 58)
            else:
                uc, vc, r = rng.choice(clusters)
                u, v = rng.gauss(uc, r*1.5), rng.gauss(vc, r)
            v += 13 * math.sin(.029*u) + 8 * math.cos(.043*u)
            x, y = .891*u - .454*v, .454*u + .891*v
        if math.hypot(x, y) < 480:
            yield point(x, y, uniform(86, 145), uniform(.105, .34), rng.randrange(3))


def parallax():
    # The sparse, closer lights are placed individually to leave quiet space
    # around the caption and the orbital instruments. Positive Y is up.
    anchors = [
        (-294, 134, 13, 1.9, 0), (-164, 210, 24, 1.28, 1),
        (137, 161, 10, 2.22, 0), (261, 109, 18, 1.65, 1),
        (208, -48, 27, 1.5, 2), (-253, -75, 11, 2.05, 1),
        (-195, -151, 29, 1.45, 0), (-79, -216, 19, 1.48, 2),
        (-376, 12, 15, 1.25, 1), (51, 250, 16, 1.4, 1),
        (298, -127, 12, 1.68, 0), (-164, 39, 18, 1.18, 2),
    ]
    for star in anchors:
        yield point(*star)
    for i in range(1100):
        x = uniform(-470, 470)
        y = uniform(-445, 445) if i < 770 else .51*x + rng.gauss(0, 63)
        if not 93 < math.hypot(x, y) < 476:
            continue
        depth = 12 + 70 * rng.random() ** .71
        radius = (.29 + 1.12 * rng.random()**4) * (36/depth)**.46
        if any(math.hypot(x-a, y-b) < 12 for a, b, *_ in anchors):
            continue
        yield point(x, y, depth, min(1.55, radius), rng.randrange(3))


def export(obj):
    mesh = obj.data
    radii, hues = mesh.attributes['size'].data, mesh.attributes['tint'].data
    with (assets / 'stars.bin').open('wb') as out:
        for v in sorted(mesh.vertices, key=lambda v: v.co.z):
            p = obj.matrix_world @ v.co
            out.write(struct.pack('<5f', *p, radii[v.index].value, hues[v.index].value))
    print('Exported', len(mesh.vertices), 'stars')


dust_lane()
lights('Far | milky way', list(ribbon()))
live = lights('Near | parallax', list(parallax()))
bpy.context.view_layer.update()
export(live)
# Preview the depth in the camera view with a 20-second, looping flyby.
# The website starts at frame 1 and steers the camera with the pointer.
scene.render.fps = 24
scene.frame_start, scene.frame_end = 1, 480
for frame in range(1, 482, 8):
    phase = (frame - 1) * math.tau / 480
    cam.location = (.39*math.sin(phase), .16*math.sin(2*phase), 6+.48*math.sin(phase))
    cam.keyframe_insert(data_path='location', frame=frame)
scene.frame_set(1)
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        space = area.spaces.active
        space.region_3d.view_perspective = 'CAMERA'
        space.overlay.show_overlays = False
        space.shading.light = 'FLAT'
        space.shading.color_type = 'OBJECT'
        space.clip_end = 300
bpy.ops.object.select_all(action='DESELECT')
live.select_set(True)
bpy.context.view_layer.objects.active = live
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 94
scene.render.filepath = '//SOL-sky.webp'
bpy.ops.wm.save_as_mainfile(filepath=str(studio / 'SOL-stars.blend'), compress=True)
# Bake only the distant stars. The nearer points are projected live.
live.hide_render = True
scene.render.filepath = str(assets / 'stardust.webp')
bpy.ops.render.render(write_still=True)
