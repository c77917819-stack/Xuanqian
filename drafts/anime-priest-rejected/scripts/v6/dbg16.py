import bpy, sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
b=bpy.data.objects['Body']
for i,m in enumerate(b.data.materials):
    vs=[b.matrix_world@b.data.vertices[v].co for p in b.data.polygons if p.material_index==i for v in p.vertices]
    hi=[v for v in vs if v.z>1.5]
    print(m.name, 'hi', len(hi), 'x', (round(min(v.x for v in hi),3), round(max(v.x for v in hi),3)) if hi else None)
    wide=[v for v in hi if abs(v.x)>0.115]
    print('   wide', len(wide))
    for v in wide[:8]: print('    ', tuple(round(c,3) for c in v))
