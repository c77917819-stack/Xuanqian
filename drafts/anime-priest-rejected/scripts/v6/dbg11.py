import bpy, sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
d=[o for o in bpy.data.objects if o.name.startswith('Daojin')][0]
vs=[d.matrix_world@v.co for v in d.data.vertices]
fr=[v for v in vs if v.y>0.10]
print('front n',len(fr),'zmin',min(v.z for v in fr))
import math
for y0 in [0.0,0.04,0.08,0.11]:
    s=[v for v in vs if abs(v.y-y0)<0.01 and abs(v.x)<0.03]
    if s: print('y',y0,'center zmin', round(min(v.z for v in s),3))
