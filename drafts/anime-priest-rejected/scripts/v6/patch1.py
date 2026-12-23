s=open('build_v6.py').read()
a=s.index("# apply armature deformation"); b=s.index("def wco")
new='''# bake armature deformation (shape keys block modifier_apply -> evaluate depsgraph)
dg=bpy.context.evaluated_depsgraph_get()
for ob in [body, face]:
    ev=ob.evaluated_get(dg)
    me=bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    ob.data=me
    for md in list(ob.modifiers):
        ob.modifiers.remove(md)
bpy.context.view_layer.update()

'''
s=s[:a]+new+s[b:]
s=s.replace('''        for md in list(ob.modifiers):
            try: bpy.ops.object.modifier_apply(modifier=md.name)
            except Exception as e: print('mod fail', e)''','''        if ob.modifiers:
            dg=bpy.context.evaluated_depsgraph_get()
            me=bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)
            ob.data=me
            for md in list(ob.modifiers): ob.modifiers.remove(md)''')
open('build_v6.py','w').write(s)
