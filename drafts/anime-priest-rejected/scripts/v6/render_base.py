import bpy, sys, math, os
from mathutils import Vector
args = sys.argv[sys.argv.index('--')+1:]
src, out, mode = args[0], args[1], (args[2] if len(args)>2 else 'orig')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for o in bpy.data.objects:
    print('OBJ', o.name, o.type, [s.material.name if s.material else None for s in getattr(o,'material_slots',[])])
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE_NEXT' if hasattr(bpy.types,'SceneEEVEE') and 'BLENDER_EEVEE_NEXT' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE'
sc.render.resolution_x = 600; sc.render.resolution_y = 900
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes=True
sc.world.node_tree.nodes['Background'].inputs[0].default_value=(0.85,0.85,0.85,1)
sc.world.node_tree.nodes['Background'].inputs[1].default_value=1.0
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun','SUN')); sc.collection.objects.link(sun)
sun.data.energy=2.5; sun.rotation_euler=(math.radians(55),0,math.radians(-30))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.lens=60
# bounds
mn=Vector((1e9,)*3); mx=Vector((-1e9,)*3)
for o in bpy.data.objects:
    if o.type=='MESH' and o.name!='Icosphere':
        for c in o.bound_box:
            w=o.matrix_world@Vector(c); mn=Vector(map(min,mn,w)); mx=Vector(map(max,mx,w))
print('BOUNDS', mn, mx)
h = mx.z-mn.z
cx=(mn.x+mx.x)/2; cy=(mn.y+mx.y)/2
def shot(name, pos, tgt):
    cam.location=pos
    d=Vector(tgt)-Vector(pos); cam.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=os.path.join(out,name); bpy.ops.render.render(write_still=True)
dist=h*2.2
shot('front.png',(cx, cy+dist, mn.z+h/2),(cx,cy,mn.z+h/2))
# head
hz = mx.z - h*0.08
shot('head.png',(cx, cy+h*0.55, hz),(cx,cy,hz))
shot('side.png',(cx+dist, cy, mn.z+h/2),(cx,cy,mn.z+h/2))
