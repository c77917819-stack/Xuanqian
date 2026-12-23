import bpy, bmesh, sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
body=bpy.data.objects['Body']; face=bpy.data.objects['Face']
bm=bmesh.new()
for ob in [face, body]:
    idx={i for i,sl in enumerate(ob.material_slots) if sl.material and sl.material.name.endswith('_SKIN')}
    tmp=bmesh.new(); tmp.from_mesh(ob.data)
    bmesh.ops.delete(tmp, geom=[f for f in tmp.faces if f.material_index not in idx], context='FACES')
    bmesh.ops.delete(tmp, geom=[v for v in tmp.verts if (ob.matrix_world@v.co).z < 1.40], context='VERTS')
    me=bpy.data.meshes.new('t'); tmp.to_mesh(me); tmp.free(); me.transform(ob.matrix_world)
    print(ob.name, 'faces', len(me.polygons))
    bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
import math
back=[v.co for v in bm.verts if v.co.y<-0.05]
print('combined back z', min(v.z for v in back), max(v.z for v in back), 'n', len(back))
# boundary edges
print('boundary edges', sum(1 for e in bm.edges if e.is_boundary))
# components
import collections
seen=set(); comps=0
for v in bm.verts:
    if v.index in seen: continue
    comps+=1; st=[v]; seen.add(v.index)
    while st:
        c=st.pop()
        for e in c.link_edges:
            o=e.other_vert(c)
            if o.index not in seen: seen.add(o.index); st.append(o)
print('components', comps)
f=face
ys=[(f.matrix_world@v.co).y for v in f.data.vertices]
print('cy', sum(ys)/len(ys))
bf=[fc for fc in bm.faces if fc.calc_center_median().y<-0.04]
print('back faces', len(bf), 'z', min(fc.calc_center_median().z for fc in bf), max(fc.calc_center_median().z for fc in bf))
for fc in sorted(bf, key=lambda f: f.calc_center_median().z)[::max(1,len(bf)//12)]:
    c=fc.calc_center_median(); print('  ', round(c.x,3), round(c.y,3), round(c.z,3))
