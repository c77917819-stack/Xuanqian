import bpy, bmesh, sys, math, os
from mathutils import Vector
args = sys.argv[sys.argv.index('--')+1:]
src, out, tag = args[0], args[1], args[2]
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for n in ['Icosphere']:
    o=bpy.data.objects.get(n)
    if o: bpy.data.objects.remove(o, do_unlink=True)
# delete hair objects (separate meshes)
for o in list(bpy.data.objects):
    if o.type=='MESH' and o.name.startswith('Hair'):
        print('DEL hair obj', o.name); bpy.data.objects.remove(o, do_unlink=True)
# delete hair-back materials living on body
for o in bpy.data.objects:
    if o.type!='MESH': continue
    idx=[i for i,s in enumerate(o.material_slots) if s.material and 'Hair' in s.material.name]
    if idx:
        bm=bmesh.new(); bm.from_mesh(o.data)
        fs=[f for f in bm.faces if f.material_index in idx]
        print('DEL hair faces on', o.name, len(fs))
        bmesh.ops.delete(bm, geom=fs, context='FACES'); bm.to_mesh(o.data); bm.free()

face=bpy.data.objects['Face']
skin_idx=[i for i,s in enumerate(face.material_slots) if s.material and s.material.name.endswith('_SKIN')]
bm=bmesh.new(); bm.from_mesh(face.data)
verts=set()
for f in bm.faces:
    if f.material_index in skin_idx: verts.update(f.verts)
# world coords; head
zs=[ (face.matrix_world@v.co).z for v in verts]
top=max(zs); 
print('face skin top', top, 'min', min(zs))
# eyes center
eye_idx=[i for i,s in enumerate(face.material_slots) if s.material and 'EyeIris' in s.material.name]
ev=[face.matrix_world@v.co for f in bm.faces if f.material_index in eye_idx for v in f.verts]
ez=sum(v.z for v in ev)/len(ev); ey=sum(v.y for v in ev)/len(ev)
print('eye z', ez, 'eye y', ey)
bm.free()

# head center
xs=[(face.matrix_world@v.co) for v in face.data.vertices]
cx=sum(v.x for v in xs)/len(xs); cy=sum(v.y for v in xs)/len(xs)

# build scalp shell from Face skin + Body skin (back of skull lives on Body)
bm=bmesh.new()
for ob, pred in [(face, lambda n: n.endswith('_SKIN')), (bpy.data.objects['Body'], lambda n: n.endswith('_SKIN'))]:
    tmp=bmesh.new(); tmp.from_mesh(ob.data)
    idx={i for i,sl in enumerate(ob.material_slots) if sl.material and pred(sl.material.name)}
    bmesh.ops.delete(tmp, geom=[f for f in tmp.faces if f.material_index not in idx], context='FACES')
    bmesh.ops.delete(tmp, geom=[v for v in tmp.verts if (ob.matrix_world@v.co).z < ez-(top-ez)*1.2], context='VERTS')
    me=bpy.data.meshes.new('t'); tmp.to_mesh(me); tmp.free()
    me.transform(ob.matrix_world)
    bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
mw=Matrix.Identity(4) if False else None
front_line = ez + (top-ez)*0.30
side_line = ez - (top-ez)*0.02
back_line = ez - (top-ez)*0.60
def keep(p):
    dy = p.y - cy
    t = max(-1.0, min(1.0, dy/0.09))
    if t>=0: line = side_line + (front_line-side_line)*t
    else: line = side_line + (side_line-back_line)*(-t)
    return p.z > line
bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median())], context='FACES')
bm.normal_update()
for v in bm.verts: v.co += v.normal*0.007
me=bpy.data.meshes.new('Daojin'); bm.to_mesh(me); bm.free()
shell=bpy.data.objects.new('Daojin', me); bpy.context.scene.collection.objects.link(shell)
mat=bpy.data.materials.new('DaojinBlack'); mat.use_nodes=True
bsdf=mat.node_tree.nodes['Principled BSDF']
bsdf.inputs['Base Color'].default_value=(0.02,0.02,0.025,1)
bsdf.inputs['Roughness'].default_value=0.9
shell.data.materials.clear(); shell.data.materials.append(mat)
for p in shell.data.polygons: p.material_index=0; p.use_smooth=True
sol=shell.modifiers.new('sol','SOLIDIFY'); sol.thickness=0.005; sol.offset=1
sub=shell.modifiers.new('sub','SUBSURF'); sub.levels=1

sc=bpy.context.scene
sc.render.engine='BLENDER_EEVEE_NEXT'
sc.render.resolution_x=600; sc.render.resolution_y=800
sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True
sc.world.node_tree.nodes['Background'].inputs[0].default_value=(0.85,0.85,0.85,1)
sun=bpy.data.objects.new('sun', bpy.data.lights.new('sun','SUN')); sc.collection.objects.link(sun)
sun.data.energy=2.5; sun.rotation_euler=(math.radians(55),0,math.radians(30))
cam=bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.lens=70
hz=(top+ez)/2
def shot(name,pos,tgt):
    cam.location=pos; d=Vector(tgt)-Vector(pos); cam.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=os.path.join(out,name); bpy.ops.render.render(write_still=True)
shot(tag+'-head-front.png',(cx, cy+1.0, hz+0.02),(cx,cy,hz))
shot(tag+'-head-side.png',(cx+1.0, cy, hz+0.02),(cx,cy,hz))
shot(tag+'-head-34.png',(cx+0.7, cy+0.7, hz+0.05),(cx,cy,hz))
bpy.ops.export_scene.gltf(filepath=os.path.join(out, tag+'.glb'), export_format='GLB')
