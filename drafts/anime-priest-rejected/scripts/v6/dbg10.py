import bpy, bmesh, sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
face=bpy.data.objects['Face']
for i,s in enumerate(face.material_slots):
    vs=[face.matrix_world@face.data.vertices[v].co for p in face.data.polygons if p.material_index==i for v in p.vertices]
    if vs: print(i, s.material.name, 'y', round(min(v.y for v in vs),3), round(max(v.y for v in vs),3), 'z', round(min(v.z for v in vs),3), round(max(v.z for v in vs),3))
