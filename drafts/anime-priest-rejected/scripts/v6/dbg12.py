import bpy, sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
for o in bpy.data.objects:
    if o.type=='MESH':
        print(o.name, [m.name for m in o.data.materials], len(o.data.vertices))
# hair001 original bounds
