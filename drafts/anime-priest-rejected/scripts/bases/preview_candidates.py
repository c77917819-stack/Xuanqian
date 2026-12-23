import bpy, math, os
OUT="/workspace/xq-priest-refine/anime/bases/candidates-preview.png"
DIR="/workspace/xq-priest-refine/anime/bases/picked/glb"
files=["Virgil-Broadside-43.glb","Olim-Broadside-234.glb","Massi-Broadside-1589.glb","Ximena-Broadside-5392.glb","Neve-Broadside-1833.glb"]
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
# lights + world
w=bpy.context.scene.world; w.use_nodes=True
w.node_tree.nodes['Background'].inputs[0].default_value=(0.12,0.11,0.10,1)
w.node_tree.nodes['Background'].inputs[1].default_value=0.4
for name,loc,e in [('k',(2,-3,3),400),('f',(-3,-2,2),120)]:
  L=bpy.data.lights.new(name,'AREA'); L.energy=e; L.size=2
  o=bpy.data.objects.new(name,L); o.location=loc; bpy.context.collection.objects.link(o)
cam_d=bpy.data.cameras.new('C'); cam=bpy.data.objects.new('C',cam_d)
bpy.context.collection.objects.link(cam); bpy.context.scene.camera=cam
cam.location=(0,-4.2,1.35); cam.rotation_euler=(math.radians(82),0,0); cam_d.lens=40
for i,f in enumerate(files):
  before=set(bpy.data.objects)
  bpy.ops.import_scene.gltf(filepath=os.path.join(DIR,f))
  new=[o for o in bpy.data.objects if o not in before]
  # find root-ish
  roots=[o for o in new if o.parent is None]
  dx=(i-2)*0.9
  for o in roots:
    o.location.x += dx
    # face camera: many GLBs face +Z or -Z; try rotate
    o.rotation_euler[2] = math.radians(180)
sc=bpy.context.scene; sc.render.engine='BLENDER_EEVEE_NEXT'
sc.render.resolution_x=1600; sc.render.resolution_y=700
sc.render.filepath=OUT; sc.render.image_settings.file_format='PNG'
bpy.ops.render.render(write_still=True)
print('OK', OUT)
