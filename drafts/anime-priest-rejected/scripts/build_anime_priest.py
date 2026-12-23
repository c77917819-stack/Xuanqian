#!/usr/bin/env python3
import bpy, math, os
from mathutils import Vector

OUT_M = "/workspace/xuanqian-local/wt-priest/public/priest-anime/male.glb"
OUT_F = "/workspace/xuanqian-local/wt-priest/public/priest-anime/female.glb"
PREV = "/workspace/xq-priest-refine/anime/blender-preview.png"
CLOSE = "/workspace/xq-priest-refine/anime/blender-close.png"
SIDE = "/workspace/xq-priest-refine/anime/blender-side.png"

def wipe():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.curves, bpy.data.cameras, bpy.data.lights):
        for b in list(coll):
            try: coll.remove(b)
            except: pass

def mat(name, col, rough=0.55):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Base Color'].default_value = (*col, 1.0)
    b.inputs['Roughness'].default_value = rough
    if 'Specular IOR Level' in b.inputs:
        b.inputs['Specular IOR Level'].default_value = 0.08
    nt.links.new(b.outputs['BSDF'], o.inputs['Surface'])
    return m

def eye_tex(name, blue=True):
    """Opaque full-frame anime iris for an elliptical disc mesh (mesh = eye shape)."""
    W = H = 512
    img = bpy.data.images.new(name, W, H)
    px = [0.0] * (W * H * 4)
    cx, cy = W / 2, H / 2
    for y in range(H):
        for x in range(W):
            u = (x - cx) / (W * 0.5)
            v = (y - cy) / (H * 0.5)
            i = (y * W + x) * 4
            # sclera base
            R, G, B = 0.97, 0.96, 0.94
            ir = math.hypot(u / 0.62, (v + 0.04) / 0.78)
            if ir < 1.0:
                shade = 0.38 + 0.62 * max(0.0, min(1.0, (y - H * 0.12) / (H * 0.75)))
                if blue:
                    R = 0.18 * shade
                    G = 0.45 * shade + 0.12 * (1 - ir)
                    B = 0.95 * shade
                else:
                    R = 0.72 * shade
                    G = 0.42 * shade
                    B = 0.18 * shade
                if ir < 0.30:
                    R, G, B = 0.02, 0.02, 0.04
                if 0.90 < ir < 1.0:
                    k = (ir - 0.90) / 0.10
                    R, G, B = R * (1 - 0.7 * k), G * (1 - 0.7 * k), B * (1 - 0.7 * k)
            # upper lid shadow
            if v > 0.25:
                k = min(1.0, (v - 0.25) / 0.75)
                R *= 1 - 0.5 * k
                G *= 1 - 0.5 * k
                B *= 1 - 0.5 * k
            # rim darken
            edge = math.hypot(u, v)
            if edge > 0.92:
                k = (edge - 0.92) / 0.08
                R, G, B = R * (1 - k) * 0.2, G * (1 - k) * 0.18, B * (1 - k) * 0.18
            # highlights
            if ((x - cx + 70) / 36) ** 2 + ((y - cy + 50) / 40) ** 2 < 1:
                R, G, B = 1, 1, 1
            if ((x - cx - 48) / 14) ** 2 + ((y - cy - 42) / 16) ** 2 < 1:
                R, G, B = 1, 1, 1
            px[i:i + 4] = [R, G, B, 1.0]
    img.pixels = px
    img.pack()
    return img

def tex_mat(img, name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = img
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    if 'Emission Color' in b.inputs:
        nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = 0.35
    b.inputs['Roughness'].default_value = 0.28
    if 'Specular IOR Level' in b.inputs:
        b.inputs['Specular IOR Level'].default_value = 0.25
    m.blend_method = 'OPAQUE'
    m.use_backface_culling = False
    nt.links.new(b.outputs['BSDF'], o.inputs['Surface'])
    return m

def smooth(ob):
    bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    bpy.ops.object.shade_smooth(); ob.select_set(False)

def subdiv(ob, lv=1):
    bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    md=ob.modifiers.new('s','SUBSURF'); md.levels=lv; md.render_levels=lv
    bpy.ops.object.modifier_apply(modifier='s'); ob.select_set(False)

def mk(name, verts, faces, material):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update()
    ob=bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    me.materials.append(material); return ob

def head_mesh(female=False):
    segs, rings = 64, 48
    R = 0.12
    sx = 0.72 if not female else 0.78
    sz = 1.14 if not female else 1.10
    sy = 0.88  # flatter face (less depth)
    verts=[]
    for j in range(rings+1):
        phi = math.pi*j/rings
        for i in range(segs):
            th = i/segs*math.pi*2
            x = R*math.sin(phi)*math.sin(th)*sx
            y = R*math.sin(phi)*math.cos(th)*sy   # +Y back
            z = R*math.cos(phi)*sz
            # jaw taper + pointed chin
            if z < 0.0:
                t = min(1.0, -z/(R*sz*0.95))
                x *= 1.0 - 0.08*t - 0.20*(t**2.0)
                # chin forward
                if t > 0.5 and abs(x) < 0.03*(1-t+0.2):
                    y -= 0.006*(t-0.5)*2
            # cheeks
            if -0.03 < z < 0.05 and y < 0:
                ck = math.exp(-((z)/0.045)**2)*math.exp(-(abs(x)/(0.05))**2)
                x *= 1+0.08*ck; y -= 0.01*ck
            # brow ridge
            if 0.025 < z < 0.055 and y < -0.02 and abs(x)<0.06:
                y -= 0.006
            # eye socket indent
            for s in (-1.,1.):
                dx=x-s*0.032; dz=z-0.015
                if dx*dx+dz*dz < 0.024**2 and y<0:
                    y += 0.01*(1-(dx*dx+dz*dz)/0.024**2)
            # forehead slightly back
            if z > 0.05 and y < 0:
                y *= 0.9
            verts.append((x,y,z))
    faces=[]
    for j in range(rings):
        for i in range(segs):
            a=j*segs+i; b=j*segs+(i+1)%segs
            c=(j+1)*segs+(i+1)%segs; d=(j+1)*segs+i
            if j==0: faces.append((a,c,d))
            elif j==rings-1: faces.append((a,b,d))
            else: faces.append((a,b,c,d))
    return verts, faces

def front_y(x, z, female=False):
    sx = 0.72 if not female else 0.78
    sz = 1.14 if not female else 1.10
    sy = 0.88
    R=0.12
    inside = 1 - (x/(R*sx))**2 - (z/(R*sz))**2
    if inside <= 0: return 0.0
    y = -math.sqrt(inside) * R * sy
    if z < 0:
        t=min(1.0,-z/(R*sz*0.95))
        if t>0.5 and abs(x)<0.03: y -= 0.006*(t-0.5)*2
    if -0.03<z<0.05:
        ck=math.exp(-(z/0.045)**2)*math.exp(-(abs(x)/0.05)**2)
        y -= 0.01*ck
    if 0.025<z<0.055 and abs(x)<0.06: y -= 0.006
    return y

def build(female=False):
    tag = 'f' if female else 'm'
    objs = []
    skin = mat(tag+'skin', (0.90,0.74,0.64) if female else (0.86,0.70,0.58), 0.58)
    robe = mat(tag+'robe', (0.22,0.45,0.82), 0.68)
    inn  = mat(tag+'inn',  (0.12,0.28,0.55), 0.68)
    hair = mat(tag+'hair', (0.06,0.04,0.04), 0.38)
    wrap = mat(tag+'wrap', (0.02,0.02,0.02), 0.95)
    wood = mat(tag+'wood', (0.50,0.32,0.16), 0.4)
    lip  = mat(tag+'lip',  (0.80,0.45,0.45) if female else (0.60,0.36,0.34), 0.5)
    brow = mat(tag+'brow', (0.08,0.05,0.04), 0.5)
    eyeM = tex_mat(eye_tex(tag+'eye', blue=not female), tag+'eyeM')

    HZ = 1.58
    hv,hf = head_mesh(female)
    head = mk(tag+'head', hv, hf, skin)
    head.location = (0,0,HZ)
    subdiv(head, 2); smooth(head); objs.append(head)

    # Eyes: elliptical discs with opaque anime iris textures (always visible)
    for s in (-1., 1.):
        ez = 0.018
        ex = s * 0.034
        ey = front_y(ex, ez, female) - 0.014
        bpy.ops.mesh.primitive_circle_add(
            vertices=48, radius=1.0, fill_type='NGON',
            location=(ex, ey, HZ + ez),
        )
        eye = bpy.context.active_object
        eye.name = tag + f'eye{int(s)}'
        # circle lies in XY (normal +Z); rotate to face -Y, then scale to anime eye proportions
        eye.rotation_euler = (math.radians(90), 0, s * math.radians(-10))
        eye.scale = (0.034, 0.024, 1.0)
        bpy.ops.object.transform_apply(scale=True, rotation=True)
        bpy.context.view_layer.objects.active = eye
        # Manual UV from vertex positions in local XZ (face plane)
        me = eye.data
        if not me.uv_layers:
            me.uv_layers.new(name='UVMap')
        uv_layer = me.uv_layers.active.data
        # gather verts
        xs = [v.co.x for v in me.vertices]
        zs = [v.co.z for v in me.vertices]
        minx, maxx = min(xs), max(xs)
        minz, maxz = min(zs), max(zs)
        dx = max(1e-6, maxx - minx)
        dz = max(1e-6, maxz - minz)
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                co = me.vertices[vi].co
                uv_layer[li].uv = ((co.x - minx) / dx, (co.z - minz) / dz)
        eye.data.materials.append(eyeM)
        objs.append(eye)

        # brow — soft thin arc
        bpy.ops.mesh.primitive_cube_add(size=0.02, location=(ex + s * 0.002, ey + 0.004, HZ + ez + 0.020))
        br = bpy.context.active_object
        br.name = tag + f'brow{int(s)}'
        br.scale = (1.7, 0.15, 0.22)
        br.rotation_euler = (0, 0, s * math.radians(-14))
        bpy.ops.object.transform_apply(scale=True, rotation=True)
        br.data.materials.append(brow)
        smooth(br)
        objs.append(br)

    # Nose
    nz = -0.018
    ny = front_y(0, nz, female) - 0.001
    bpy.ops.mesh.primitive_ico_sphere_add(radius=0.012, subdivisions=2, location=(0, ny-0.004, HZ+nz))
    nose=bpy.context.active_object; nose.name=tag+'nose'
    nose.scale=(0.5, 1.1, 1.55); bpy.ops.object.transform_apply(scale=True)
    for v in nose.data.vertices:
        if v.co.z < 0: v.co.y -= 0.004; v.co.x *= 0.6
    nose.data.materials.append(skin); smooth(nose); objs.append(nose)

    # Mouth
    mz = -0.055
    my = front_y(0, mz, female)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.01, minor_radius=0.002, major_segments=24, minor_segments=8,
        location=(0, my-0.001, HZ+mz))
    mouth=bpy.context.active_object; mouth.name=tag+'mouth'
    mouth.scale=(1.2, 0.28, 0.45); mouth.rotation_euler=(math.radians(90),0,0)
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    mouth.data.materials.append(lip); smooth(mouth); objs.append(mouth)

    # Ears
    for s in (-1.,1.):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.016, location=(s*0.068, 0.005, HZ-0.002))
        ear=bpy.context.active_object; ear.name=tag+f'ear{int(s)}'
        ear.scale=(0.38,0.6,1.0); ear.rotation_euler=(0,0,s*math.radians(-20))
        bpy.ops.object.transform_apply(scale=True, rotation=True)
        ear.data.materials.append(skin); smooth(ear); objs.append(ear)

    # (bangs omitted — previous cards read as stitches; forehead covered by daojin)

    # Daojin: black cloth wound around upper head — sides hug temples (not a crown cap)
    N, Mh = 96, 40
    wv, wf = [], []
    for j in range(Mh + 1):
        v = j / Mh
        for i in range(N):
            ang = i / N * math.pi * 2
            back = max(0.0, math.cos(ang))
            front = max(0.0, -math.cos(ang))
            side = abs(math.sin(ang))
            # lower rim: mid-forehead in front; low on temples; higher at back nape dip
            ez = 0.028 * front + (-0.02) * side + (-0.05) * back + 0.01
            # blend
            ez = 0.045 - 0.01 * front - 0.015 * side - 0.05 * back
            ez = max(ez, 0.0)
            crown = 0.125
            # path hugs skull then rounds over crown
            t = v
            if t < 0.82:
                k = t / 0.82
                lz = ez + (crown * 0.78 - ez) * k
                phi = math.acos(max(-0.999, min(0.999, lz / (0.12 * 1.14))))
                rr = 0.12 * math.sin(phi) * (0.72 if not female else 0.78)
                phase = (k * 4.0 + ang / (2 * math.pi) * 0.7) % 1.0
                swell = math.sin(phase * math.pi)  # overlapping turns
                thick = 0.010 + 0.004 * swell
                lx = math.sin(ang) * (rr + thick)
                ly = math.cos(ang) * (rr + thick)
            else:
                k = (t - 0.82) / 0.18
                phi = (1 - k) * math.acos(max(-0.999, min(0.999, (crown * 0.78) / (0.12 * 1.14))))
                rr0 = 0.12 * math.sin(math.acos(max(-0.999, min(0.999, (crown * 0.78) / (0.12 * 1.14))))) * (0.72 if not female else 0.78)
                lx = math.sin(ang) * rr0 * math.cos(k * math.pi * 0.5)
                ly = math.cos(ang) * rr0 * math.cos(k * math.pi * 0.5)
                lz = crown * 0.78 + (crown + 0.012 - crown * 0.78) * math.sin(k * math.pi * 0.5)
                lx *= 1 + 0.01
                ly *= 1 + 0.01
            wv.append((lx, ly, lz))
    for j in range(Mh):
        for i in range(N):
            a = j * N + i
            b = j * N + (i + 1) % N
            c = (j + 1) * N + (i + 1) % N
            d = (j + 1) * N + i
            wf.append((a, b, c, d))
    dao = mk(tag + 'dao', wv, wf, wrap)
    dao.location = (0, 0, HZ)
    subdiv(dao, 1)
    smooth(dao)
    objs.append(dao)
    # thin rolled lower rim so edge reads as cloth
    rim_pts = []
    for i in range(N):
        rim_pts.append(wv[i])
    # approximate rim with a thin torus-like ring via curve
    cd = bpy.data.curves.new(tag + 'rimc', 'CURVE')
    cd.dimensions = '3D'
    cd.fill_mode = 'FULL'
    cd.bevel_depth = 0.0035
    cd.bevel_resolution = 3
    sp = cd.splines.new('NURBS')
    sp.points.add(N - 1)
    for i, pt in enumerate(rim_pts):
        sp.points[i].co = (pt[0], pt[1], pt[2] + HZ, 1)
    sp.use_cyclic_u = True
    sp.order_u = 4
    rim = bpy.data.objects.new(tag + 'rim', cd)
    bpy.context.collection.objects.link(rim)
    bpy.context.view_layer.objects.active = rim
    rim.select_set(True)
    bpy.ops.object.convert(target='MESH')
    rim = bpy.context.active_object
    rim.data.materials.append(wrap)
    smooth(rim)
    rim.select_set(False)
    objs.append(rim)

    # pin
    bpy.ops.mesh.primitive_cylinder_add(radius=0.0022, depth=0.1, location=(0.055, -0.02, HZ + 0.09))
    pin = bpy.context.active_object
    pin.name = tag + 'pin'
    pin.rotation_euler = (math.radians(10), math.radians(90), math.radians(-8))
    pin.data.materials.append(wood)
    objs.append(pin)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.0045, location=(0.105, -0.015, HZ + 0.092))
    ph = bpy.context.active_object
    ph.name = tag + 'ph'
    ph.data.materials.append(wood)
    objs.append(ph)

    if female:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.04, location=(0,-0.03,HZ+0.12))
        bun=bpy.context.active_object; bun.name=tag+'bun'
        bun.scale=(1.05,0.88,0.9); bpy.ops.object.transform_apply(scale=True)
        bun.data.materials.append(hair); smooth(bun); objs.append(bun)
        for s in (-1.,1.):
            bpy.ops.mesh.primitive_cube_add(size=0.03, location=(s*0.08, 0.0, HZ-0.09))
            lk=bpy.context.active_object; lk.name=tag+f'lk{int(s)}'
            lk.scale=(0.35,0.4,2.6); lk.rotation_euler=(math.radians(8),0,s*math.radians(12))
            bpy.ops.object.transform_apply(scale=True, rotation=True)
            lk.data.materials.append(hair); subdiv(lk,1); smooth(lk); objs.append(lk)

    # neck
    bpy.ops.mesh.primitive_cylinder_add(radius=0.034 if not female else 0.030, depth=0.12, location=(0,0.01,1.46))
    neck=bpy.context.active_object; neck.name=tag+'neck'
    neck.data.materials.append(skin); smooth(neck); objs.append(neck)

    # body — clearer waist, less trapezoid
    prof = ([(0.105,1.42),(0.13,1.36),(0.12,1.22),(0.10,1.10),(0.115,0.95),(0.14,0.68),(0.16,0.32),(0.165,0.05)]
            if not female else
            [(0.095,1.42),(0.12,1.34),(0.115,1.20),(0.095,1.08),(0.115,0.92),(0.135,0.62),(0.15,0.28),(0.155,0.05)])
    BN=56; bv=[]; bf=[]
    for r,z in prof:
        for i in range(BN):
            ang=i/BN*math.pi*2
            fold=math.sin(ang*8+z*6)*0.008
            bv.append((math.sin(ang)*(r+fold), math.cos(ang)*(r+fold)*0.68, z))
    for j in range(len(prof)-1):
        for i in range(BN):
            a=j*BN+i; b=j*BN+(i+1)%BN; c=(j+1)*BN+(i+1)%BN; d=(j+1)*BN+i
            bf.append((a,b,c,d))
    body=mk(tag+'body', bv, bf, robe); subdiv(body,1); smooth(body); objs.append(body)

    # soft cross collar (curve -> mesh)
    def band(pts, rad, material, name):
        cd=bpy.data.curves.new(name+'c','CURVE'); cd.dimensions='3D'
        cd.fill_mode='FULL'; cd.bevel_depth=rad; cd.bevel_resolution=4
        sp=cd.splines.new('NURBS'); sp.points.add(len(pts)-1)
        for i,p in enumerate(pts): sp.points[i].co=(*p,1)
        sp.use_endpoint_u=True; sp.order_u=3
        ob=bpy.data.objects.new(name, cd)
        bpy.context.collection.objects.link(ob)
        bpy.context.view_layer.objects.active=ob; ob.select_set(True)
        bpy.ops.object.convert(target='MESH')
        ob=bpy.context.active_object
        ob.data.materials.append(material); smooth(ob); ob.select_set(False)
        objs.append(ob)

    band([(-0.08,-0.075,1.43),(-0.035,-0.11,1.34),(0.025,-0.12,1.24),(0.07,-0.095,1.14),(0.09,-0.07,1.06)],
         0.015, robe, tag+'colA')
    band([(0.08,-0.065,1.43),(0.03,-0.10,1.33),(-0.02,-0.11,1.23),(-0.06,-0.085,1.12)],
         0.013, inn, tag+'colB')

    # sleeves
    for s,side in ((-1,'L'),(1,'R')):
        SN,SM=32,16; sv=[]; sf=[]
        for j in range(SM+1):
            t=j/SM
            z=1.36-t*0.52
            r=0.055+0.065*math.sin(t*math.pi*0.9)
            if t>0.88: r *= 1 - 0.25*(t-0.88)/0.12
            x0=s*(0.15+0.03*t); y0=-0.015
            for i in range(SN):
                ang=i/SN*math.pi*2
                fold=math.sin(ang*6+t*5)*0.012*t
                sv.append((x0+math.cos(ang)*(r+fold)*0.85, y0+math.sin(ang)*(r+fold)*1.2, z))
        for j in range(SM):
            for i in range(SN):
                a=j*SN+i; b=j*SN+(i+1)%SN; c=(j+1)*SN+(i+1)%SN; d=(j+1)*SN+i
                sf.append((a,b,c,d))
        sl=mk(tag+'sl'+side, sv, sf, robe); subdiv(sl,1); smooth(sl); objs.append(sl)

        hx,hy,hz=s*0.24,-0.03,0.80
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.034, location=(hx,hy,hz))
        hand=bpy.context.active_object; hand.name=tag+'hand'+side
        hand.scale=(0.9,0.6,1.1); bpy.ops.object.transform_apply(scale=True)
        hand.data.materials.append(skin); smooth(hand); objs.append(hand)
        for fi,(fx,fz) in enumerate([(-0.009,0.016),(-0.002,0.024),(0.005,0.026),(0.011,0.02)]):
            bpy.ops.mesh.primitive_cylinder_add(radius=0.0065, depth=0.045,
                location=(hx+s*0.01+fx*1.2, hy-0.02, hz+fz*1.1))
            f=bpy.context.active_object; f.name=tag+f'f{side}{fi}'
            f.rotation_euler=(math.radians(68),0,s*math.radians(6))
            f.data.materials.append(skin); smooth(f); objs.append(f)
        bpy.ops.mesh.primitive_cylinder_add(radius=0.006, depth=0.030,
            location=(hx+s*0.016, hy+0.003, hz+0.006))
        th=bpy.context.active_object; th.name=tag+'th'+side
        th.rotation_euler=(math.radians(30), s*math.radians(48),0)
        th.data.materials.append(skin); smooth(th); objs.append(th)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.11, minor_radius=0.014, major_segments=40, minor_segments=10,
        location=(0,0,1.06))
    sash=bpy.context.active_object; sash.name=tag+'sash'
    sash.scale=(1.0,0.7,1.0); bpy.ops.object.transform_apply(scale=True)
    sash.data.materials.append(inn); smooth(sash); objs.append(sash)
    return objs

def export_selected(path, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.hide_set(False); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True)
    print('EXPORTED', path, os.path.getsize(path))

def setup_cam_light():
    for o in list(bpy.data.objects):
        if o.type in ('CAMERA','LIGHT'): bpy.data.objects.remove(o, do_unlink=True)
    cam_d=bpy.data.cameras.new('C'); cam=bpy.data.objects.new('C',cam_d)
    bpy.context.collection.objects.link(cam); bpy.context.scene.camera=cam
    for name,loc,e in [('k',(1.4,-2.0,2.4),280),('f',(-1.8,-1.0,1.6),85),('r',(0.3,1.8,2.2),55)]:
        L=bpy.data.lights.new(name,'AREA'); L.energy=e; L.size=1.2
        lo=bpy.data.objects.new(name,L); lo.location=loc; bpy.context.collection.objects.link(lo)
    w=bpy.context.scene.world; w.use_nodes=True
    w.node_tree.nodes['Background'].inputs[0].default_value=(0.09,0.08,0.07,1)
    w.node_tree.nodes['Background'].inputs[1].default_value=0.3
    sc=bpy.context.scene; sc.render.engine='BLENDER_EEVEE_NEXT'
    sc.render.resolution_x=720; sc.render.resolution_y=960
    return cam, cam_d

def main():
    wipe()
    male = build(False)
    export_selected(OUT_M, male)
    # hide male, build female
    for o in male: o.hide_render=True; o.hide_viewport=True; o.hide_set(True)
    female = build(True)
    export_selected(OUT_F, female)
    for o in female: o.hide_set(True); o.hide_render=True
    for o in male: o.hide_set(False); o.hide_render=False; o.hide_viewport=False

    cam, cam_d = setup_cam_light()
    sc=bpy.context.scene
    cam.location=(0.1,-2.35,1.4); cam.rotation_euler=(math.radians(80),0,math.radians(3)); cam_d.lens=55
    sc.render.filepath=PREV; bpy.ops.render.render(write_still=True)
    cam.location=(0.04,-0.75,1.58); cam.rotation_euler=(math.radians(90),0,0); cam_d.lens=58
    sc.render.filepath=CLOSE; bpy.ops.render.render(write_still=True)
    cam.location=(1.05,0.0,1.58); cam.rotation_euler=(math.radians(90),0,math.radians(90)); cam_d.lens=55
    sc.render.filepath=SIDE; bpy.ops.render.render(write_still=True)
    print('RENDERS OK')

if __name__=='__main__':
    main()
