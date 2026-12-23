import bpy, sys
from mathutils import Vector
src=sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
print('bones', len(arm.data.bones))
for b in arm.data.bones:
    if any(k in b.name for k in ['Arm','Hand','Shoulder','Head','Neck','Hips','Index','Thumb','Middle']):
        h=arm.matrix_world@b.head_local; t=arm.matrix_world@b.tail_local
        print(' ',b.name, tuple(round(x,3) for x in h), tuple(round(x,3) for x in t))
body=bpy.data.objects['Body']
for i,s in enumerate(body.material_slots):
    vs=[body.matrix_world@body.data.vertices[v].co for p in body.data.polygons if p.material_index==i for v in p.vertices]
    print(s.material.name, len(vs), 'z',round(min(v.z for v in vs),3),round(max(v.z for v in vs),3),'x',round(min(v.x for v in vs),3),round(max(v.x for v in vs),3))
# hands: verts weighted to hand bones
