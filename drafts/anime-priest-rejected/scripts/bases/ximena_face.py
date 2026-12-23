import bpy, math
path="/workspace/xq-priest-refine/anime/bases/picked/glb/Ximena-Broadside-5392.glb"
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=path)
for o in bpy.data.objects:
  if o.type=='ARMATURE': o.rotation_euler[2]=math.radians(180)
w=bpy.context.scene.world; w.use_nodes=True
w.node_tree.nodes['Background'].inputs[0].default_value=(0.1,0.09,0.08,1)
cam_d=bpy.data.cameras.new('C'); cam=bpy.data.objects.new('C',cam_d)
bpy.context.collection.objects.link(cam); bpy.context.scene.camera=cam
cam.location=(0,-1.0,1.55); cam.rotation_euler=(math.radians(90),0,0); cam_d.lens=50
L=bpy.data.lights.new('k','AREA'); L.energy=250; L.size=1.5
lo=bpy.data.objects.new('k',L); lo.location=(1,-2,2.2); bpy.context.collection.objects.link(lo)
sc=bpy.context.scene; sc.render.engine='BLENDER_EEVEE_NEXT'
sc.render.resolution_x=720; sc.render.resolution_y=900
sc.render.filepath='/workspace/xq-priest-refine/anime/bases/ximena-face.png'
bpy.ops.render.render(write_still=True)
# list mesh names
for o in bpy.data.objects:
  if o.type=='MESH': print('MESH', o.name, len(o.data.polygons))
print('done')
