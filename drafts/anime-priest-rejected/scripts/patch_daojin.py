
import pathlib
p = pathlib.Path('/workspace/xq-priest-refine/anime/build_anime_priest.py')
s = p.read_text()

# Replace entire Daojin block with a clearer wrapped-cloth construction
old = s.index('    # Daojin — wrap')
# find next section after dao pin setup - replace through pinhead
# Actually replace from Daojin comment through pinhead objs.append
end_marker = "    if female:"
assert old > 0 and end_marker in s[old:]
end = s.index(end_marker, old)

new = '''    # Daojin: black cloth wound around upper head — sides hug temples (not a crown cap)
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
            ez = 0.03 - 0.02 * front - 0.05 * side - 0.06 * back
            ez = max(ez, -0.04)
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

'''
s = s[:old] + new + s[end:]

# Fix profile camera to true side
s = s.replace(
    "cam.location=(0.9,-0.2,1.58); cam.rotation_euler=(math.radians(90),0,math.radians(80)); cam_d.lens=55",
    "cam.location=(1.05,0.0,1.58); cam.rotation_euler=(math.radians(90),0,math.radians(90)); cam_d.lens=55",
)

# Bangs: flatter hair cards facing camera
old_b = s.index('    # Bangs: soft tapered hair locks')
end_b = s.index('    # Daojin: black cloth')
new_b = '''    # Bangs: flat hair cards (read as hair, not spikes or blobs)
    for i, ox in enumerate([-0.04, -0.02, 0.0, 0.02, 0.04]):
        bz = 0.045 - abs(ox) * 0.1
        by = front_y(ox, bz, female) - 0.012
        bpy.ops.mesh.primitive_plane_add(size=1, location=(ox, by, HZ + bz - 0.015))
        bang = bpy.context.active_object
        bang.name = tag + f'bang{i}'
        bang.rotation_euler = (math.radians(90), 0, ox * 0.8)
        bang.scale = (0.012, 0.028, 1)
        bpy.ops.object.transform_apply(scale=True, rotation=True)
        # taper tip
        for v in bang.data.vertices:
            if v.co.z < -0.005:
                v.co.x *= 0.55
        bang.data.materials.append(hair)
        objs.append(bang)

'''
s = s[:old_b] + new_b + s[end_b:]

p.write_text(s)
print('patched', len(s.splitlines()))
