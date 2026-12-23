import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='vrm-samples/vroid/beta/HairSample_Male.vrm')
for o in bpy.data.objects:
    print('OBJ', o.name, o.type, o.parent.name if o.parent else None, [m.name for m in getattr(o.data,'materials',[])] if o.type=='MESH' else '')
    if o.type=='MESH':
        for i,m in enumerate(o.data.materials):
            if m and 'Hair' in m.name:
                vs=[o.matrix_world@o.data.vertices[v].co for p in o.data.polygons if p.material_index==i for v in p.vertices]
                print('   hair z', round(min(v.z for v in vs),3), round(max(v.z for v in vs),3), 'x', round(min(v.x for v in vs),3), round(max(v.x for v in vs),3))
