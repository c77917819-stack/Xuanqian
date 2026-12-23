import bpy, sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
for o in bpy.data.objects:
    if o.type!='MESH': continue
    vs=[o.matrix_world@v.co for v in o.data.vertices]
    near=[v for v in vs if v.z>1.42]
    if near:
        print(o.name, 'near-head n', len(near), 'z', round(min(v.z for v in near),3), round(max(v.z for v in near),3), 'y', round(min(v.y for v in near),3), round(max(v.y for v in near),3), 'x', round(min(v.x for v in near),3), round(max(v.x for v in near),3))
