import bpy, sys, math
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
d=[o for o in bpy.data.objects if o.name.startswith('Daojin')][0]
vs=[d.matrix_world@v.co for v in d.data.vertices]
print('y', min(v.y for v in vs), max(v.y for v in vs), 'x', min(v.x for v in vs), max(v.x for v in vs), 'z', min(v.z for v in vs), max(v.z for v in vs))
far=[v for v in vs if v.y < -0.11]
print('far back n', len(far))
if far: print(' far z', min(v.z for v in far), max(v.z for v in far), 'x', min(v.x for v in far), max(v.x for v in far))
low=[v for v in vs if v.z<1.56]
print('low n', len(low))
for v in sorted(low, key=lambda v: v.z)[:10]: print('  ', tuple(round(c,3) for c in v))
# body head back
b=bpy.data.objects['Body']
bv=[b.matrix_world@v.co for v in b.data.vertices if (b.matrix_world@v.co).z>1.45]
print('body head y', min(v.y for v in bv), max(v.y for v in bv))
