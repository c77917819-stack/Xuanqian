import bpy, sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
d=[o for o in bpy.data.objects if o.name.startswith('Daojin')][0]
vs=[d.matrix_world@v.co for v in d.data.vertices]
# lowest z per angular sector around head center
import math
cx=0; cy=0.0
bins={}
for v in vs:
    a=math.degrees(math.atan2(v.x-cx, v.y-cy))  # 0 = +Y front
    k=int((a+180)//30)
    bins.setdefault(k,[]).append(v.z)
for k in sorted(bins):
    print('sector', k*30-180, 'n', len(bins[k]), 'zmin', round(min(bins[k]),3))
