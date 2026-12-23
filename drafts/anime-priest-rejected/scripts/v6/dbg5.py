import bpy, math
from mathutils import Vector, Matrix, Quaternion
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='vrm-samples/vroid/beta/HairSample_Male.vrm')
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
body=bpy.data.objects['Body']
bpy.context.view_layer.objects.active=arm
bpy.ops.object.mode_set(mode='POSE')
def rot_world(name, q):
    pb=arm.pose.bones[name]
    bpy.context.view_layer.update()
    m=pb.matrix.copy()
    T=Matrix.Translation(m.translation)
    pb.matrix = T @ q.to_matrix().to_4x4() @ T.inverted() @ m
    bpy.context.view_layer.update()
for side,sx in (('L',-1),('R',1)):
    rot_world(f'J_Bip_{side}_UpperArm', Quaternion(Vector((0,1,0)), sx*math.radians(68)))
    rot_world(f'J_Bip_{side}_LowerArm', Quaternion(Vector((0,1,0)), sx*math.radians(8)))
    print(side, 'hand', tuple(round(c,3) for c in (arm.matrix_world@arm.pose.bones[f'J_Bip_{side}_Hand'].head)))
bpy.ops.object.mode_set(mode='OBJECT')
dg=bpy.context.evaluated_depsgraph_get()
ev=body.evaluated_get(dg)
vs=[ev.matrix_world@v.co for v in ev.data.vertices]
print('x range', min(v.x for v in vs), max(v.x for v in vs))
