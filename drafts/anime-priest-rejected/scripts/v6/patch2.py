s=open('build_v6.py').read()
# 1 pose
a=s.index("def aim(bone_name, direction):"); b=s.index("bpy.ops.object.mode_set(mode='OBJECT')")
s=s[:a]+'''from mathutils import Quaternion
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
'''+s[b:]
# 2 daojin boundary by angle
a=s.index("H=top-ez"); b=s.index("bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=2")
s=s[:a]+'''H=top-ez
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
'''+s[b:]
# 3 collar replace
a=s.index("# ---- cross collar"); b=s.index("# ---- sash at waist")
s=s[:a]+'''# ---- cross collar: two lapels lying on the chest ----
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

'''+s[b:]
# 4 shoes: assign black material
s=s.replace("# ---- landmarks ----", '''for i,sl in enumerate(body.material_slots):
    if sl.material and 'Shoes' in sl.material.name:
        sl.material = mat_plain('ShoesBlack', (0.025,0.025,0.03,0)[:3])
# ---- landmarks ----''')
open('build_v6.py','w').write(s)
