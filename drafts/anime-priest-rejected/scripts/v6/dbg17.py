import bpy, sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
d=[o for o in bpy.data.objects if o.name.startswith('Daojin')][0]
vs=[d.matrix_world@v.co for v in d.data.vertices]
for z0 in [1.72,1.68,1.64,1.60,1.56,1.53]:
    s=[v for v in vs if abs(v.z-z0)<0.01]
    if s: print(z0, 'n', len(s), 'xmax', round(max(abs(v.x) for v in s),3), 'ymin', round(min(v.y for v in s),3), 'ymax', round(max(v.y for v in s),3))
# side verts low
s=[v for v in vs if abs(v.x)>0.10 and v.z<1.62]
print('side low', len(s))
for v in sorted(s, key=lambda v:v.z)[:6]: print('  ', tuple(round(c,3) for c in v))
