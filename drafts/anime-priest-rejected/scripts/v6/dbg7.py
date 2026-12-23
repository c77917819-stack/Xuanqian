import bpy, sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
b=bpy.data.objects['Body']
si=[i for i,s in enumerate(b.material_slots) if s.material and s.material.name.endswith('SKIN')]
vs=[b.matrix_world@b.data.vertices[v].co for p in b.data.polygons if p.material_index in si for v in p.vertices]
for z0 in [1.70,1.65,1.60,1.55,1.50]:
    s=[v for v in vs if abs(v.z-z0)<0.012]
    if s: print(z0, 'n',len(s),'y',round(min(v.y for v in s),3),round(max(v.y for v in s),3),'x',round(min(v.x for v in s),3),round(max(v.x for v in s),3), 'xs>0.2:', sum(1 for v in s if abs(v.x)>0.2))
