import bpy, bmesh
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='vrm-samples/vroid/beta/HairSample_Male.vrm')
for name in ['Face','Body','Hair001']:
    o=bpy.data.objects[name]
    for i,s in enumerate(o.material_slots):
        vs=[o.matrix_world@o.data.vertices[v].co for p in o.data.polygons if p.material_index==i for v in p.vertices]
        if not vs: continue
        hi=[v for v in vs if v.z>1.45]
        print(name, i, s.material.name, 'n', len(vs), 'z', round(min(v.z for v in vs),3), round(max(v.z for v in vs),3), 'headpart y', (round(min(v.y for v in hi),3), round(max(v.y for v in hi),3)) if hi else None, 'head x', (round(min(v.x for v in hi),3), round(max(v.x for v in hi),3)) if hi else None)
