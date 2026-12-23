import bpy, os
path="/workspace/xq-priest-refine/anime/bases/picked/glb/Virgil-Broadside-43.glb"
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=path)
print('=== OBJECTS ===')
for o in sorted(bpy.data.objects, key=lambda x: x.name):
  mb = o.bound_box if o.type=='MESH' else None
  ntris = len(o.data.polygons) if o.type=='MESH' else 0
  mats = [s.material.name if s.material else None for s in (o.material_slots or [])] if o.type=='MESH' else []
  print(f"{o.type:8} {o.name:40} parent={o.parent.name if o.parent else '-':30} tris={ntris:5} mats={mats}")
print('=== MATERIALS ===')
for m in bpy.data.materials:
  print(' ', m.name)
print('=== ARMATURES ===')
for o in bpy.data.objects:
  if o.type=='ARMATURE':
    print(o.name, 'bones', len(o.data.bones))
    for b in list(o.data.bones)[:15]:
      print('  ', b.name)
