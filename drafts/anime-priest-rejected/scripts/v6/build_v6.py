import bpy, bmesh, sys, math, os
from mathutils import Vector, Matrix
args = sys.argv[sys.argv.index('--')+1:]
src, out, tag = args[0], args[1], args[2]
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc=bpy.context.scene
for n in ['Icosphere']:
    o=bpy.data.objects.get(n)
    if o: bpy.data.objects.remove(o, do_unlink=True)
for o in list(bpy.data.objects):
    if o.type=='MESH' and o.name.startswith('Hair'):
        bpy.data.objects.remove(o, do_unlink=True)

arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
body=bpy.data.objects['Body']; face=bpy.data.objects['Face']

# ---- pose arms down (A-pose, slightly out) ----
bpy.context.view_layer.objects.active=arm
bpy.ops.object.mode_set(mode='POSE')
from mathutils import Quaternion
def rot_world(name, q):
    pb=arm.pose.bones[name]
    bpy.context.view_layer.update()
    m=pb.matrix.copy()
    T=Matrix.Translation(m.translation)
    pb.matrix = T @ q.to_matrix().to_4x4() @ T.inverted() @ m
    bpy.context.view_layer.update()
for side,sx in (('L',-1),('R',1)):
    rot_world(f'J_Bip_{side}_UpperArm', Quaternion(Vector((0,1,0)), sx*math.radians(66)))
    rot_world(f'J_Bip_{side}_LowerArm', Quaternion(Vector((0,1,0)), sx*math.radians(6)))
bpy.ops.object.mode_set(mode='OBJECT')
# bake armature deformation (shape keys block modifier_apply -> evaluate depsgraph)
dg=bpy.context.evaluated_depsgraph_get()
for ob in [body, face]:
    ev=ob.evaluated_get(dg)
    me=bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    ob.data=me
    for md in list(ob.modifiers):
        ob.modifiers.remove(md)
bpy.context.view_layer.update()

def wco(ob, v): return ob.matrix_world @ v.co

# ---- remove original clothing / hairback ----
idx=[i for i,s in enumerate(body.material_slots) if s.material and ('Hair' in s.material.name or 'Tops' in s.material.name or 'Bottoms' in s.material.name or 'Accessory' in s.material.name)]
bm=bmesh.new(); bm.from_mesh(body.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in idx], context='FACES')
bm.to_mesh(body.data); bm.free()

# dark shoes -> black cloth shoes
for s in body.material_slots:
    if s.material and 'Shoes' in s.material.name:
        m=s.material
        if m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type=='TEX_IMAGE':
                    for l in list(m.node_tree.links):
                        if l.from_node==n: m.node_tree.links.remove(l)
            for n in m.node_tree.nodes:
                if n.type=='BSDF_PRINCIPLED':
                    n.inputs['Base Color'].default_value=(0.03,0.03,0.035,1)
                if 'Color' in n.inputs and n.type.startswith('GROUP'):
                    pass
        m.diffuse_color=(0.03,0.03,0.035,1)

# ---- landmarks ----
def bone_w(name):
    b=arm.pose.bones[name]; return arm.matrix_world @ b.head
sh_z = bone_w('J_Bip_L_UpperArm').z
neck_z = bone_w('J_Bip_C_Neck').z
hips_z = bone_w('J_Bip_C_Hips').z
hand_L = bone_w('J_Bip_L_Hand'); hand_R = bone_w('J_Bip_R_Hand')
print('LM sh',sh_z,'neck',neck_z,'hips',hips_z,'handL',tuple(hand_L))

skin_idx=[i for i,s in enumerate(body.material_slots) if s.material and s.material.name.endswith('_SKIN')]
bvs=[wco(body, body.data.vertices[v]) for p in body.data.polygons if p.material_index in skin_idx for v in p.vertices]
def torso_slice(z, dz=0.015, xmax=0.25):
    pts=[v for v in bvs if abs(v.z-z)<dz and abs(v.x)<xmax]
    if not pts: return None
    return (max(abs(v.x) for v in pts), max(v.y for v in pts), min(v.y for v in pts))

def mat_plain(name, col, rough=0.85):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough
    m.use_backface_culling=False
    return m
BLUE=(0.035,0.07,0.22); BLUE_D=(0.025,0.05,0.16); BLACK=(0.018,0.018,0.022)
mblue=mat_plain('RobeBlue', BLUE); mblue2=mat_plain('RobeBlueDark', BLUE_D); mblack=mat_plain('DaojinBlack', BLACK)

def mesh_obj(name, verts, faces, mat, sub=1, thick=0.004):
    me=bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    ob=bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    me.materials.append(mat)
    for p in me.polygons: p.use_smooth=True
    if thick:
        s=ob.modifiers.new('sol','SOLIDIFY'); s.thickness=thick; s.offset=0
    if sub:
        s=ob.modifiers.new('sub','SUBSURF'); s.levels=sub; s.render_levels=sub
    return ob

# ---- robe skirt/body: loft from shoulders to hem ----
N=72
top_z = sh_z + 0.035
hem_z = 0.10
rings=[]
levels=28
prof=[]
for k in range(levels+1):
    t=k/levels
    z=top_z + (hem_z-top_z)*t
    prof.append((t,z))
# torso width samples
def width_at(z):
    s=torso_slice(z)
    return s
verts=[]; faces=[]
cx=0.0
for k,(t,z) in enumerate(prof):
    s=torso_slice(min(z, sh_z-0.02))
    if s is None: s=(0.15,0.1,-0.1)
    hw, yf, yb = s
    # ease: loose fit
    rx = hw + 0.035 + 0.11*t**1.3
    fy = yf + 0.03 + 0.06*t**1.3
    by = yb - 0.03 - 0.07*t**1.3
    for j in range(N):
        a=2*math.pi*j/N
        c=math.cos(a); sn=math.sin(a)
        # front is +Y
        y = (fy if sn>=0 else -by)*sn
        x = rx*c
        # vertical folds
        fold = (0.004 + 0.016*t) * math.sin(a*12 + 0.6*math.sin(t*5))
        x += fold*c; y += fold*sn
        verts.append((cx+x, y, z))
for k in range(levels):
    for j in range(N):
        a=k*N+j; b=k*N+(j+1)%N; c=(k+1)*N+(j+1)%N; d=(k+1)*N+j
        faces.append((a,b,c,d))
robe=mesh_obj('Robe', verts, faces, mblue, sub=1, thick=0.004)

# ---- sleeves: tubes along arm from shoulder to wrist ----
def sleeve(side, sx):
    ua=bone_w(f'J_Bip_{side}_UpperArm'); la=bone_w(f'J_Bip_{side}_LowerArm'); hd=bone_w(f'J_Bip_{side}_Hand')
    # wrist end: slightly past hand base toward fingers? reference sleeves are wide, end near wrist, hands exposed
    end = hd + (hd-la).normalized()*0.01
    start = ua - (la-ua).normalized()*0.05
    pts=[]
    seg=18
    for k in range(seg+1):
        t=k/seg
        if t<0.5:
            p=start.lerp(la, t*2)
        else:
            p=la.lerp(end, (t-0.5)*2)
        pts.append((t,p))
    M=28
    verts=[]; faces=[]
    for k,(t,p) in enumerate(pts):
        # tangent
        if k<seg: d=(pts[k+1][1]-p)
        else: d=(p-pts[k-1][1])
        d.normalize()
        up=Vector((0,1,0)); u=d.cross(up).normalized(); v=d.cross(u).normalized()
        r = 0.075 + 0.075*t**1.6   # wide bell sleeve
        for j in range(M):
            a=2*math.pi*j/M
            rr=r + 0.006*t*math.sin(a*8)
            q=p + u*(rr*math.cos(a)) + v*(rr*math.sin(a)*0.9)
            verts.append(tuple(q))
    for k in range(seg):
        for j in range(M):
            a=k*M+j; b=k*M+(j+1)%M; c=(k+1)*M+(j+1)%M; d=(k+1)*M+j
            faces.append((a,b,c,d))
    return mesh_obj(f'Sleeve{side}', verts, faces, mblue, sub=1, thick=0.004)
sleeve('L',-1); sleeve('R',1)

# ---- cross collar: two lapels lying on the chest ----
def chest_front_y(x, z):
    best=None
    for ob in [robe]:
        pass
    # estimate from robe profile: use ray from front
    dg=bpy.context.evaluated_depsgraph_get()
    hit, loc, nrm, idx, obj, mw = sc.ray_cast(dg, Vector((x, 0.6, z)), Vector((0,-1,0)))
    if hit: return loc.y
    return 0.12
def lapel(sign, yoff):
    # sign=+1 starts at wearer's left neck and crosses to right chest
    pts=[]
    steps=16
    for k in range(steps+1):
        t=k/steps
        if t<0.35:
            u=t/0.35
            ang=math.radians(150)*(1-u)
            x=sign*0.052*math.sin(ang)
            y=-0.0 - 0.05*math.cos(ang)
            z=neck_z+0.03 - 0.03*u
            pts.append([x,y,z,False])
        else:
            u=(t-0.35)/0.65
            x=sign*(0.035 - u*0.17)
            z=neck_z - 0.0 - u*0.27
            pts.append([x,None,z,True])
    verts=[]; faces=[]
    w=0.034
    P=[]
    for p in pts:
        x,y,z,front=p
        if front:
            y=chest_front_y(x,z)+0.006+yoff
        P.append(Vector((x,y,z)))
    for k,p in enumerate(P):
        if k<len(P)-1: d=P[k+1]-p
        else: d=p-P[k-1]
        d.normalize()
        side=d.cross(Vector((0,1,0)))
        if side.length<1e-4: side=Vector((1,0,0))
        side.normalize()
        verts.append(tuple(p - side*w/2)); verts.append(tuple(p + side*w/2))
    for k in range(len(P)-1):
        faces.append((2*k,2*k+1,2*k+3,2*k+2))
    return mesh_obj(f'Collar{sign}', verts, faces, mblue2, sub=1, thick=0.003)
lapel(1, 0.0); lapel(-1, 0.004)

# ---- sash at waist ----
s=torso_slice(hips_z+0.06) or (0.15,0.1,-0.1)
hw,yf,yb=s
verts=[]; faces=[]
z0=hips_z+0.03; z1=hips_z+0.085
for zz in (z1,z0):
    for j in range(N):
        a=2*math.pi*j/N; c=math.cos(a); sn=math.sin(a)
        rx=hw+0.05; fy=yf+0.045; by=yb-0.045
        y=(fy if sn>=0 else -by)*sn
        verts.append((rx*c, y, zz))
for j in range(N):
    faces.append((j,(j+1)%N, N+(j+1)%N, N+j))
mesh_obj('Sash', verts, faces, mblue2, sub=1, thick=0.004)
# sash knot + hanging ends (front)
kx, ky = 0.0, yf+0.05
verts=[(kx-0.025,ky,z0-0.03),(kx+0.025,ky,z0-0.03),(kx+0.025,ky+0.012,z0-0.03),(kx-0.025,ky+0.012,z0-0.03),
       (kx-0.025,ky,z0+0.06),(kx+0.025,ky,z0+0.06),(kx+0.025,ky+0.012,z0+0.06),(kx-0.025,ky+0.012,z0+0.06)]
mesh_obj('Knot', verts, [(0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)], mblue2, sub=0, thick=0)
for sgn in (-1,1):
    verts=[]; faces=[]
    L=10
    for k in range(L+1):
        t=k/L; z=z0-0.01 - t*0.30
        xc=sgn*0.03 + sgn*0.015*t
        for j in range(6):
            a=2*math.pi*j/6
            verts.append((xc+0.018*math.cos(a), ky+0.006+0.004*math.sin(a), z))
    for k in range(L):
        for j in range(6):
            faces.append((k*6+j,k*6+(j+1)%6,(k+1)*6+(j+1)%6,(k+1)*6+j))
    mesh_obj(f'SashEnd{sgn}', verts, faces, mblue2, sub=1, thick=0.002)

for i,sl in enumerate(body.material_slots):
    if sl.material and 'Shoes' in sl.material.name:
        sl.material = mat_plain('ShoesBlack', (0.025,0.025,0.03,0)[:3])
# ---- 道巾 ----
fskin=[i for i,s in enumerate(face.material_slots) if s.material and s.material.name.endswith('_SKIN')]
bm=bmesh.new(); bm.from_mesh(face.data)
fv=[wco(face,v) for f in bm.faces if f.material_index in fskin for v in f.verts]
top=max(v.z for v in fv)
eye_idx=[i for i,s in enumerate(face.material_slots) if s.material and 'EyeIris' in s.material.name]
ev=[wco(face,v) for f in bm.faces if f.material_index in eye_idx for v in f.verts]
ez=sum(v.z for v in ev)/len(ev)
brow_idx=[i for i,s in enumerate(face.material_slots) if s.material and 'FaceBrow' in s.material.name]
bv=[wco(face,v) for f in bm.faces if f.material_index in brow_idx for v in f.verts]
brow_top=max(v.z for v in bv)
bm.free()
allf=[wco(face,v) for v in face.data.vertices]
cx=sum(v.x for v in allf)/len(allf); cy=sum(v.y for v in allf)/len(allf)
bm=bmesh.new()
for ob, idxs in [(face,set(fskin)), (body,set(skin_idx))]:
    tmp=bmesh.new(); tmp.from_mesh(ob.data)
    bmesh.ops.delete(tmp, geom=[f for f in tmp.faces if f.material_index not in idxs], context='FACES')
    bmesh.ops.delete(tmp, geom=[v for v in tmp.verts if (ob.matrix_world@v.co).z < ez-(top-ez)*1.2], context='VERTS')
    me=bpy.data.meshes.new('t'); tmp.to_mesh(me); tmp.free()
    me.transform(ob.matrix_world); bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
H=top-ez
hc_y = (min(v.y for v in fv) + max(v.y for v in fv))/2
front_line = brow_top + H*0.10
side_line = ez - H*0.02
back_line = ez - H*0.55
def line_at(p):
    dx=p.x-cx; dy=p.y-hc_y
    # phi: 0 front (+Y), +-pi back
    phi=abs(math.atan2(dx, dy))
    if phi < math.radians(55):
        u=phi/math.radians(55); u=u*u*(3-2*u)
        return front_line + (side_line-front_line)*u
    u=min(1.0,(phi-math.radians(55))/math.radians(125)); u=u*u*(3-2*u)
    return side_line + (back_line-side_line)*u
print('DJ hc_y', hc_y, 'front', front_line, 'side', side_line, 'back', back_line, 'brow_top', brow_top)
bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=2, use_grid_fill=True)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if not (f.calc_center_median().z > line_at(f.calc_center_median()))], context='FACES')
bm.normal_update()
for v in bm.verts: v.co += v.normal*0.008
me=bpy.data.meshes.new('Daojin'); bm.to_mesh(me); bm.free()
dj=bpy.data.objects.new('Daojin', me); sc.collection.objects.link(dj)
me.materials.append(mblack)
for p in me.polygons: p.use_smooth=True
s=dj.modifiers.new('sol','SOLIDIFY'); s.thickness=0.006; s.offset=1
s=dj.modifiers.new('sub','SUBSURF'); s.levels=1

# ---- render ----
sc.render.engine='BLENDER_EEVEE_NEXT'
sc.world=bpy.data.worlds.new('w'); sc.world.use_nodes=True
sc.world.node_tree.nodes['Background'].inputs[0].default_value=(0.86,0.86,0.86,1)
sc.world.node_tree.nodes['Background'].inputs[1].default_value=1.0
sun=bpy.data.objects.new('sun', bpy.data.lights.new('sun','SUN')); sc.collection.objects.link(sun)
sun.data.energy=2.5; sun.rotation_euler=(math.radians(55),0,math.radians(25))
fill=bpy.data.objects.new('fill', bpy.data.lights.new('fill','SUN')); sc.collection.objects.link(fill)
fill.data.energy=1.0; fill.rotation_euler=(math.radians(70),0,math.radians(-140))
cam=bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
def shot(name,pos,tgt,lens,rx,ry):
    cam.data.lens=lens; sc.render.resolution_x=rx; sc.render.resolution_y=ry
    cam.location=pos; d=Vector(tgt)-Vector(pos); cam.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=os.path.join(out,name); bpy.ops.render.render(write_still=True)
mn=min(wco(body,v).z for v in body.data.vertices); mx=top+0.02
h=mx-mn; zc=(mx+mn)/2
shot(f'{tag}-front.png',(0, 4.2, zc),(0,0,zc),60,700,1000)
shot(f'{tag}-side.png',(4.2, 0, zc),(0,0,zc),60,700,1000)
bz = (hips_z+mx)/2
shot(f'{tag}-bust.png',(0, 1.9, bz+0.05),(0,0,bz),60,700,800)
hz=(top+ez)/2
shot(f'{tag}-close.png',(0, 0.95, hz),(0,cy,hz),70,600,700)
shot(f'{tag}-close-34.png',(0.65, 0.7, hz+0.03),(0,cy,hz),70,600,700)

# export glb (apply modifiers)
for ob in sc.objects:
    if ob.type=='MESH':
        bpy.context.view_layer.objects.active=ob
        if ob.modifiers:
            dg=bpy.context.evaluated_depsgraph_get()
            me=bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)
            ob.data=me
            for md in list(ob.modifiers): ob.modifiers.remove(md)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, f'{tag}.glb'), export_format='GLB', use_selection=False)
print('DONE')
