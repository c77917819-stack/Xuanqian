import bpy
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='vrm-samples/vroid/beta/HairSample_Male.vrm')
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
b=arm.data.bones['J_Bip_L_UpperArm']
print('mat', arm.matrix_world)
print('bone matrix', b.matrix_local)
print('head', b.head_local, 'tail', b.tail_local)
body=bpy.data.objects['Body']
print('body mw', body.matrix_world)
print('mods', [m.type for m in body.modifiers])
