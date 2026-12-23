
import pathlib
p = pathlib.Path('/workspace/xq-priest-refine/anime/build_anime_priest.py')
s = p.read_text()

# 1) Replace eye_tex to be fully opaque (no alpha holes) — ellipse is the MESH now
old_eye_tex_start = s.index('def eye_tex(name, blue=True):')
old_eye_tex_end = s.index('def tex_mat(img, name):')
new_eye_tex = '''def eye_tex(name, blue=True):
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

'''
s = s[:old_eye_tex_start] + new_eye_tex + s[old_eye_tex_end:]

# 2) tex_mat: opaque + slight emission so eyes read clearly
old_tm = s.index('def tex_mat(img, name):')
old_tm_end = s.index('def smooth(ob):')
new_tm = '''def tex_mat(img, name):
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

'''
s = s[:old_tm] + new_tm + s[old_tm_end:]

# 3) Replace eye creation block with elliptical disc (circle) — no alpha needed
old_eyes = s.index('    # Eyes as textured planes (billboard anime eyes)')
old_eyes_end = s.index('    # Nose')
new_eyes = '''    # Eyes: elliptical discs with opaque anime iris textures (always visible)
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
        eye.scale = (0.030, 0.026, 1.0)
        bpy.ops.object.transform_apply(scale=True, rotation=True)
        bpy.context.view_layer.objects.active = eye
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.uv.reset()
        bpy.ops.uv.project_from_view(camera_bounds=False, correct_aspect=True, scale_to_bounds=True)
        bpy.ops.object.mode_set(mode='OBJECT')
        # Ensure UVs cover 0-1: project_from_view can fail headless — set manually
        uv = eye.data.uv_layers.active
        if uv is not None:
            for loop in eye.data.loops:
                # rebuild simple planar UV from vertex XY in local space after rot
                pass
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

'''
s = s[:old_eyes] + new_eyes + s[old_eyes_end:]

# 4) Wrap color: true black
s = s.replace("wrap = mat(tag+'wrap', (0.08,0.06,0.05), 0.9)",
              "wrap = mat(tag+'wrap', (0.04,0.035,0.03), 0.92)")

# 5) Softer chin further
s = s.replace("x *= 1.0 - 0.12*t - 0.35*(t**1.6)",
              "x *= 1.0 - 0.10*t - 0.28*(t**1.8)")
s = s.replace("sz = 1.18 if not female else 1.12",
              "sz = 1.14 if not female else 1.10", 1)
# also in front_y
s = s.replace("sz = 1.18 if not female else 1.12",
              "sz = 1.14 if not female else 1.10", 1)

# 6) Bangs: fewer, wider, more hair-like cards
old_bang = s.index('    # Bangs (hair strands on forehead)')
old_bang_end = s.index('    # Daojin — wrap')
new_bang = '''    # Bangs: soft hair cards along the forehead under the wrap
    for i, ox in enumerate([-0.038, -0.018, 0.0, 0.018, 0.038]):
        bz = 0.048 - abs(ox) * 0.15
        by = front_y(ox, bz, female) - 0.018
        bpy.ops.mesh.primitive_cube_add(size=0.04, location=(ox, by, HZ + bz - 0.01))
        bang = bpy.context.active_object
        bang.name = tag + f'bang{i}'
        bang.scale = (0.42, 0.22, 1.15)
        bang.rotation_euler = (math.radians(38), 0, ox * 2.2)
        bpy.ops.object.transform_apply(scale=True, rotation=True)
        # round the tip a little
        for v in bang.data.vertices:
            if v.co.z < -0.01:
                v.co.x *= 0.7
                v.co.y *= 0.85
        bang.data.materials.append(hair)
        subdiv(bang, 1)
        smooth(bang)
        objs.append(bang)

'''
s = s[:old_bang] + new_bang + s[old_bang_end:]

# 7) Hands: larger palm + clearer fingers
s = s.replace("radius=0.024, location=(hx,hy,hz))",
              "radius=0.030, location=(hx,hy,hz))")
s = s.replace("hand.scale=(0.7,0.5,1.0)",
              "hand.scale=(0.85,0.55,1.05)")
s = s.replace("radius=0.0045, depth=0.03",
              "radius=0.0055, depth=0.038")
s = s.replace("radius=0.005, depth=0.024",
              "radius=0.006, depth=0.030")

p.write_text(s)
print('patched ok, lines', len(s.splitlines()))
