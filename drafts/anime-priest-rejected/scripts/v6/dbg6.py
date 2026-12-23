import bpy, sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
d=[o for o in bpy.data.objects if o.name.startswith('Daojin')][0]
vs=[d.matrix_world@v.co for v in d.data.vertices]
back=[v for v in vs if v.y<-0.05]; side=[v for v in vs if abs(v.x)>0.085]
print('back n',len(back),'zmin',min(v.z for v in back) if back else None, 'side n', len(side), 'zmin', min(v.z for v in side) if side else None)
print('mats', [(m.name, m.use_backface_culling) for m in d.data.materials])
# normals direction for back verts
import math
nb=[ (d.matrix_world.to_3x3()@v.normal).y for v in d.data.vertices if (d.matrix_world@v.co).y<-0.05]
print('back normals y avg', sum(nb)/len(nb))
print('objs', [o.name for o in bpy.data.objects])
