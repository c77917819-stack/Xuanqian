import bpy, math
GLB="/workspace/xuanqian-local/wt-priest/public/priest-anime/anime-priest.glb"
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=GLB)
# list objects
names=sorted(o.name for o in bpy.data.objects)
print('OBJECTS', len(names))
for n in names: print(' ', n)
for o in bpy.data.objects:
    hide = o.name.startswith('female') or (o.parent and o.parent.name.startswith('female'))
    # also hide if name contains female
    if 'female' in o.name.lower():
        o.hide_render=True; o.hide_viewport=True
        print('HIDE', o.name)
    else:
        o.hide_render=False; o.hide_viewport=False
        print('SHOW', o.name, 'loc', tuple(round(c,3) for c in o.location))

cam_d=bpy.data.cameras.new('C'); cam=bpy.data.objects.new('C',cam_d)
bpy.context.collection.objects.link(cam); bpy.context.scene.camera=cam
# close face
cam.location=(0.05,-0.85,1.62); cam.rotation_euler=(math.radians(90),0,0); cam_d.lens=60
for name,loc,e in [('k',(1.2,-1.5,2.2),220),('f',(-1.5,-0.8,1.7),70)]:
    L=bpy.data.lights.new(name,'AREA'); L.energy=e; L.size=1.0
    lo=bpy.data.objects.new(name,L); lo.location=loc; bpy.context.collection.objects.link(lo)
w=bpy.context.scene.world; w.use_nodes=True
w.node_tree.nodes['Background'].inputs[0].default_value=(0.08,0.07,0.06,1)
w.node_tree.nodes['Background'].inputs[1].default_value=0.3
sc=bpy.context.scene; sc.render.engine='BLENDER_EEVEE_NEXT'
sc.render.resolution_x=720; sc.render.resolution_y=900
sc.render.filepath='/workspace/xq-priest-refine/anime/blender-close.png'
bpy.ops.render.render(write_still=True)
# side
cam.location=(0.95,-0.15,1.62); cam.rotation_euler=(math.radians(90),0,math.radians(85))
sc.render.filepath='/workspace/xq-priest-refine/anime/blender-side.png'
bpy.ops.render.render(write_still=True)
print('done')
