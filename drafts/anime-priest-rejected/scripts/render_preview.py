import bpy
import math

GLB = "/workspace/xuanqian-local/wt-priest/public/priest-anime/anime-priest.glb"
OUT = "/workspace/xq-priest-refine/anime/blender-preview.png"

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

bpy.ops.import_scene.gltf(filepath=GLB)

# hide female
for o in bpy.data.objects:
    if o.name.startswith('female'):
        o.hide_render = True
        o.hide_viewport = True
    if o.name.startswith('male'):
        o.hide_render = False
        o.hide_viewport = False

# camera
cam_data = bpy.data.cameras.new('cam')
cam = bpy.data.objects.new('cam', cam_data)
bpy.context.collection.objects.link(cam)
bpy.context.scene.camera = cam
cam.location = (0.15, -2.2, 1.55)
cam.rotation_euler = (math.radians(85), 0, math.radians(5))
cam_data.lens = 50

# light
for name, loc, energy in [
    ('key', (1.5, -2.0, 2.8), 250),
    ('fill', (-2.0, -1.0, 1.8), 80),
    ('rim', (0, 2.0, 2.5), 60),
]:
    l = bpy.data.lights.new(name, 'AREA')
    l.energy = energy
    l.size = 1.5
    lo = bpy.data.objects.new(name, l)
    lo.location = loc
    bpy.context.collection.objects.link(lo)

world = bpy.context.scene.world
world.use_nodes = True
bg = world.node_tree.nodes['Background']
bg.inputs[0].default_value = (0.12, 0.10, 0.09, 1)
bg.inputs[1].default_value = 0.4

scene = bpy.context.scene
scene.render.engine = 'BLENDER_EEVEE_NEXT'
scene.render.resolution_x = 720
scene.render.resolution_y = 960
scene.render.filepath = OUT
scene.render.image_settings.file_format = 'PNG'
bpy.ops.render.render(write_still=True)
print('RENDERED', OUT)
