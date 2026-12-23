import bpy
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=''+__import__('sys').argv[-1]+'')
for o in bpy.data.objects:
    if o.type!='MESH': continue
    ws=[o.matrix_world@Vector(c) for c in o.bound_box]
    print(o.name, len(o.data.vertices), 'z', round(min(w.z for w in ws),3), round(max(w.z for w in ws),3), 'y', round(min(w.y for w in ws),3), round(max(w.y for w in ws),3), [m.name for m in o.data.materials])
d=[o for o in bpy.data.objects if o.name.startswith('Daojin')][0]
zs=sorted((d.matrix_world@v.co).z for v in d.data.vertices)
print('daojin z range', zs[0], zs[-1])
