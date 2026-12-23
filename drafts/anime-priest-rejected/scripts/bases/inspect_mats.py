import bpy, os
from collections import Counter
path="/workspace/xq-priest-refine/anime/bases/picked/glb/Virgil-Broadside-43.glb"
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=path)
mesh=bpy.data.objects['Broadside_43']
# count faces per material slot
counts=Counter()
for p in mesh.data.polygons:
  counts[p.material_index]+=1
print('face counts by slot', dict(counts))
for i,s in enumerate(mesh.material_slots):
  m=s.material
  print('slot', i, m.name if m else None)
  if m and m.use_nodes:
    for n in m.node_tree.nodes:
      if n.type=='TEX_IMAGE' and n.image:
        print('  tex', n.image.name, n.image.size[:], 'packed', n.image.packed_file is not None)
        # save preview
        out=f"/workspace/xq-priest-refine/anime/bases/tex_virgil_{i}_{n.image.name}.png"
        n.image.filepath_raw=out
        n.image.file_format='PNG'
        n.image.save()
        print('  saved', out)
# also render close face
import math
for o in bpy.data.objects:
  if o.type=='ARMATURE':
    o.rotation_euler[2]=math.radians(180)
w=bpy.context.scene.world; w.use_nodes=True
w.node_tree.nodes['Background'].inputs[0].default_value=(0.1,0.09,0.08,1)
cam_d=bpy.data.cameras.new('C'); cam=bpy.data.objects.new('C',cam_d)
bpy.context.collection.objects.link(cam); bpy.context.scene.camera=cam
cam.location=(0,-1.0,1.55); cam.rotation_euler=(math.radians(90),0,0); cam_d.lens=50
L=bpy.data.lights.new('k','AREA'); L.energy=250; L.size=1.5
lo=bpy.data.objects.new('k',L); lo.location=(1,-2,2.2); bpy.context.collection.objects.link(lo)
sc=bpy.context.scene; sc.render.engine='BLENDER_EEVEE_NEXT'
sc.render.resolution_x=720; sc.render.resolution_y=900
sc.render.filepath='/workspace/xq-priest-refine/anime/bases/virgil-face.png'
bpy.ops.render.render(write_still=True)
print('face ok')
