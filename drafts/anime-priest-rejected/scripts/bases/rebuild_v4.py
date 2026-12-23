#!/usr/bin/env python3
"""v4: fix daojin on crown (not face), preserve eye texels, no 180 flip, cover shoulders."""
import bpy, math, os
from mathutils import Vector
from PIL import Image

BASE = "/workspace/xq-priest-refine/anime/bases/picked/glb"
OUT = "/workspace/xuanqian-local/wt-priest/public/priest-anime"
WORK = "/workspace/xq-priest-refine/anime/bases/rebuild_work"
PREV = "/workspace/xq-priest-refine/anime"
os.makedirs(WORK, exist_ok=True)

ROBE = (0.16, 0.38, 0.72)
ROBE_DARK = (0.10, 0.26, 0.52)
WRAP = (0.03, 0.025, 0.02)
WOOD = (0.48, 0.30, 0.15)
HAIR = (0.05, 0.04, 0.035)


def wipe():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.cameras, bpy.data.lights, bpy.data.armatures):
        for b in list(coll):
            try: coll.remove(b)
            except Exception: pass


def mat(name, color, rough=0.65):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    if "Specular IOR Level" in b.inputs:
        b.inputs["Specular IOR Level"].default_value = 0.12
    nt.links.new(b.outputs["BSDF"], o.inputs["Surface"])
    return m


def edit_body_tex_safe(src, dst):
    """Only recolor hair -> black and warm skin. NEVER touch eye/iris/highlight islands."""
    im = Image.open(src).convert("RGBA")
    px = im.load(); w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 8: continue
            mx, mn = max(r, g, b), min(r, g, b)
            sat = (mx - mn) / (mx + 1e-5)
            # Protect eye-like sprites: bright saturated non-skin with high blue/green/magenta OR near-white highlights
            if mx > 200 and sat < 0.15:
                continue  # white highlight / sclera
            if sat > 0.35 and (b > 140 or g > 140 or (r > 160 and b > 140)):
                # iris / colorful eye rings — leave alone
                continue
            if r < 40 and g < 40 and b < 40 and sat < 0.2:
                continue  # pupils / lash black already
            # Hair: teal/green/blue buzz on upper atlas
            if sat > 0.22 and mx > 40 and y < int(h * 0.55):
                if (g > r + 12) or (b > r + 18):
                    v = 16 + (r + g + b) // 55
                    px[x, y] = (v, max(0, v - 2), max(0, v - 3), a)
                    continue
            # Skin: orange/peach only (moderate sat, r dominant)
            if r > 100 and r >= g and r >= b and 0.08 < sat < 0.45 and mx > 110:
                nr = int(r * 0.4 + 215 * 0.6)
                ng = int(g * 0.4 + 185 * 0.6)
                nb = int(b * 0.4 + 158 * 0.6)
                px[x, y] = (min(255, nr), min(255, ng), min(255, nb), a)
    im.save(dst)


def force_body_albedo(mesh, path):
    img = bpy.data.images.load(path); img.pack()
    for si, slot in enumerate(mesh.material_slots):
        if si == 1: continue
        m = slot.material
        if not m or not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type == "TEX_IMAGE":
                n.image = img
        nt = m.node_tree
        tex = next((n for n in nt.nodes if n.type == "TEX_IMAGE"), None)
        if not tex: continue
        for n in nt.nodes:
            for inp in n.inputs:
                if inp.name in ("Base Color", "Color", "Diffuse Color", "Lit Color") and hasattr(inp, "type") and inp.type == "RGBA":
                    for link in list(nt.links):
                        if link.to_socket == inp:
                            nt.links.remove(link)
                    try: nt.links.new(tex.outputs["Color"], inp)
                    except Exception: pass


def delete_clothing_faces(mesh):
    """Delete streetwear faces via bmesh (edit-mode delete wipes all faces when shape keys exist)."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    removed = 0
    for f in list(bm.faces):
        if f.material_index in (1, 2):
            bm.faces.remove(f)
            removed += 1
    bm.to_mesh(mesh.data)
    bm.free()
    mesh.data.update()
    print("deleted clothing faces", removed, "remain", len(mesh.data.polygons))
    bpy.context.view_layer.objects.active = mesh
    mesh.select_set(True)
    while len(mesh.material_slots) > 1:
        mesh.active_material_index = len(mesh.material_slots) - 1
        bpy.ops.object.material_slot_remove()


def shrink_hair_crown_only(mesh, crown_z_min, face_y_limit):
    """Pull only top/back hair verts inward; never touch front face verts."""
    mw = mesh.matrix_world
    mi = mw.inverted()
    # head center approx
    bb = [mw @ Vector(c) for c in mesh.bound_box]
    cx = sum(v.x for v in bb) / 8
    cy = sum(v.y for v in bb) / 8
    cz = sum(v.z for v in bb) / 8
    center = Vector((cx, cy, max(v.z for v in bb) - 0.08))
    for v in mesh.data.vertices:
        wp = mw @ v.co
        if wp.z < crown_z_min:
            continue
        # front of face (more negative Y) — keep
        if wp.y < face_y_limit:
            continue
        to_c = center - wp
        dist = to_c.length
        if dist < 1e-5: continue
        wp2 = wp + to_c.normalized() * (dist * 0.45)
        v.co = mi @ wp2


def pose_arms_down(arm):
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0, 0, 0)
    for side, zrot in (("Left", math.radians(80)), ("Right", math.radians(-80))):
        ub = arm.pose.bones.get(f"{side}Arm")
        fb = arm.pose.bones.get(f"{side}ForeArm")
        sh = arm.pose.bones.get(f"{side}Shoulder")
        if sh: sh.rotation_euler = (0, 0, zrot * 0.1)
        if ub: ub.rotation_euler = (math.radians(5), 0, zrot)
        if fb: fb.rotation_euler = (math.radians(18), 0, 0)
    bpy.context.view_layer.update()
    bpy.ops.object.mode_set(mode="OBJECT")


def bake_pose(arm, mesh):
    bpy.context.view_layer.objects.active = mesh
    mesh.select_set(True)
    if mesh.data.shape_keys:
        mesh.shape_key_clear()
    amod = next((m for m in mesh.modifiers if m.type == "ARMATURE"), None)
    if amod is None:
        amod = mesh.modifiers.new("Armature", "ARMATURE"); amod.object = arm
    bpy.ops.object.modifier_apply(modifier=amod.name)
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.select_all(action="SELECT")
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def make_daojin_on_crown(mesh, female=False):
    """Place wrap using mesh bbox: cover crown + temples, leave face clear."""
    mw = mesh.matrix_world
    bb = [mw @ Vector(c) for c in mesh.bound_box]
    zmax = max(v.z for v in bb)
    zmin_head = zmax - 0.28
    # face is toward -Y; forehead about zmax-0.14
    cy = sum(v.y for v in bb) / 8
    cx = sum(v.x for v in bb) / 8
    # crown center
    head_loc = Vector((cx, cy, zmax - 0.09))

    N, M = 80, 36
    verts, faces = [], []
    for j in range(M + 1):
        v = j / M
        for i in range(N):
            ang = i / N * math.pi * 2
            # local: +Y = back, -Y = front (face)
            back = max(0.0, math.cos(ang))
            front = max(0.0, -math.cos(ang))
            side = abs(math.sin(ang))
            # lower rim: ONLY forehead height in front — NEVER down to mouth/chin
            # local z=0 at head_loc; forehead ~ -0.02, temples ~ -0.03, back ~ -0.05
            ez = -0.015 - 0.01 * front - 0.025 * side - 0.04 * back
            ez = max(ez, -0.055)  # never below ~chin of skull center
            crown = 0.10 if not female else 0.095
            if v < 0.85:
                k = v / 0.85
                z = ez + (crown * 0.85 - ez) * k
                phi = math.acos(max(-0.999, min(0.999, (z + 0.05) / 0.16)))
                rr = 0.095 * math.sin(phi)
                phase = (k * 4.0 + ang / (2 * math.pi) * 0.6) % 1.0
                thick = 0.010 + 0.0035 * math.sin(phase * math.pi)
                x = math.sin(ang) * (rr + thick)
                y = math.cos(ang) * (rr + thick)  # +Y back matches cos
                # Wait: face is -Y, so front direction for rim should use -cos for front.
                # ang=0 => cos=1 => +Y back. ang=pi => cos=-1 => -Y front. Good with y=cos*rr.
                verts.append((x, y, z))
            else:
                k = (v - 0.85) / 0.15
                phi = k * math.pi * 0.5
                z_edge = crown * 0.85
                rr0 = 0.09
                x = math.sin(ang) * rr0 * math.cos(phi)
                y = math.cos(ang) * rr0 * math.cos(phi)
                z = z_edge + (crown + 0.01 - z_edge) * math.sin(phi)
                verts.append((x, y, z))
    for j in range(M):
        for i in range(N):
            a = j * N + i; b = j * N + (i + 1) % N
            c = (j + 1) * N + (i + 1) % N; d = (j + 1) * N + i
            faces.append((a, b, c, d))
    me = bpy.data.meshes.new("daojin")
    me.from_pydata(verts, [], faces); me.update()
    ob = bpy.data.objects.new("daojin", me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat("daojin_mat", WRAP, 0.92))
    ob.location = head_loc
    # scale to cover buzz cut fully
    sc = 1.2 if not female else 1.15
    ob.scale = (sc, sc, sc)
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.shade_smooth()
    md = ob.modifiers.new("s", "SUBSURF"); md.levels = 1
    bpy.ops.object.modifier_apply(modifier="s"); ob.select_set(False)

    # pin on side of wrap
    bpy.ops.mesh.primitive_cylinder_add(radius=0.0024, depth=0.1,
        location=(head_loc.x + 0.07, head_loc.y + 0.02, head_loc.z + 0.02))
    pin = bpy.context.active_object
    pin.rotation_euler = (math.radians(10), math.radians(90), math.radians(-12))
    pin.data.materials.append(mat("wood", WOOD, 0.4))
    return head_loc, zmax


def make_robe(female=False):
    robe_m = mat("robe", ROBE, 0.72)
    inner_m = mat("robe_inner", ROBE_DARK, 0.7)
    objs = []
    # higher shoulders to cover orange patches; hem near feet
    if female:
        prof = [(0.12,1.42),(0.14,1.36),(0.13,1.22),(0.105,1.08),(0.12,0.92),(0.15,0.58),(0.17,0.25),(0.18,0.02)]
    else:
        prof = [(0.13,1.44),(0.15,1.38),(0.14,1.24),(0.115,1.08),(0.13,0.92),(0.16,0.55),(0.185,0.22),(0.195,0.02)]
    BN = 48; bv=[]; bf=[]
    for r,z in prof:
        for i in range(BN):
            ang = i/BN*math.pi*2
            fold = math.sin(ang*8+z*5)*0.009
            # face is -Y: flatten depth
            bv.append((math.sin(ang)*(r+fold), math.cos(ang)*(r+fold)*0.70, z))
    for j in range(len(prof)-1):
        for i in range(BN):
            a=j*BN+i; b=j*BN+(i+1)%BN; c=(j+1)*BN+(i+1)%BN; d=(j+1)*BN+i
            bf.append((a,b,c,d))
    me=bpy.data.meshes.new("robe_body"); me.from_pydata(bv,[],bf); me.update()
    body=bpy.data.objects.new("robe_body", me); bpy.context.collection.objects.link(body)
    me.materials.append(robe_m)
    bpy.context.view_layer.objects.active=body; body.select_set(True)
    bpy.ops.object.shade_smooth()
    md=body.modifiers.new("s","SUBSURF"); md.levels=1
    bpy.ops.object.modifier_apply(modifier="s"); body.select_set(False)
    objs.append(body)

    def band(pts, rad, material, name):
        cd=bpy.data.curves.new(name+"c","CURVE"); cd.dimensions="3D"
        cd.fill_mode="FULL"; cd.bevel_depth=rad; cd.bevel_resolution=5
        sp=cd.splines.new("NURBS"); sp.points.add(len(pts)-1)
        for i,p in enumerate(pts): sp.points[i].co=(*p,1)
        sp.use_endpoint_u=True; sp.order_u=3
        ob=bpy.data.objects.new(name, cd); bpy.context.collection.objects.link(ob)
        bpy.context.view_layer.objects.active=ob; ob.select_set(True)
        bpy.ops.object.convert(target="MESH"); ob=bpy.context.active_object
        ob.data.materials.append(material); bpy.ops.object.shade_smooth(); ob.select_set(False)
        objs.append(ob)

    # collar on -Y face side (cos negative)
    band([(-0.08,-0.10,1.43),(-0.035,-0.14,1.32),(0.02,-0.145,1.20),(0.07,-0.11,1.08),(0.09,-0.08,0.98)], 0.016, robe_m, "colA")
    band([(0.08,-0.09,1.43),(0.03,-0.13,1.30),(-0.02,-0.14,1.18),(-0.06,-0.10,1.06)], 0.014, inner_m, "colB")

    # sleeves hanging at sides (arms down)
    for side,sx in (("L",-1),("R",1)):
        SN,SM=28,16; sv=[]; sf=[]
        for j in range(SM+1):
            t=j/SM
            z=1.30 - t*0.52
            x0=sx*(0.20 + 0.03*t)
            y0=-0.03
            r=0.06 + 0.055*math.sin(min(1,t*1.05)*math.pi*0.9)
            if t>0.9: r*=1-0.18*(t-0.9)/0.1
            for i in range(SN):
                ang=i/SN*math.pi*2
                fold=math.sin(ang*6+t*4)*0.012*t
                sv.append((x0+math.cos(ang)*(r+fold)*0.9, y0+math.sin(ang)*(r+fold)*1.1, z))
        for j in range(SM):
            for i in range(SN):
                a=j*SN+i; b=j*SN+(i+1)%SN; c=(j+1)*SN+(i+1)%SN; d=(j+1)*SN+i
                sf.append((a,b,c,d))
        sme=bpy.data.meshes.new(f"sl_{side}"); sme.from_pydata(sv,[],sf); sme.update()
        sl=bpy.data.objects.new(f"sl_{side}", sme); bpy.context.collection.objects.link(sl)
        sme.materials.append(robe_m)
        bpy.context.view_layer.objects.active=sl; sl.select_set(True)
        bpy.ops.object.shade_smooth()
        md=sl.modifiers.new("s","SUBSURF"); md.levels=1
        bpy.ops.object.modifier_apply(modifier="s"); sl.select_set(False)
        objs.append(sl)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.125, minor_radius=0.015, major_segments=40, minor_segments=10, location=(0,0,1.02))
    sash=bpy.context.active_object; sash.scale=(1.0,0.72,1.0)
    bpy.ops.object.transform_apply(scale=True)
    sash.data.materials.append(inner_m); bpy.ops.object.shade_smooth(); objs.append(sash)
    return objs


def soft_bangs(head_loc):
    hair_m = mat("bang", HAIR, 0.45)
    for ox in (-0.03, -0.01, 0.01, 0.03):
        # bangs hang on FACE side = -Y
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.011,
            location=(head_loc.x+ox, head_loc.y - 0.085, head_loc.z - 0.02))
        b=bpy.context.active_object
        b.scale=(0.4, 0.3, 1.5); b.rotation_euler=(math.radians(40),0,ox*2)
        bpy.ops.object.transform_apply(scale=True, rotation=True)
        b.data.materials.append(hair_m); bpy.ops.object.shade_smooth()


def convert(src, out_glb, tag, female=False):
    wipe()
    bpy.ops.import_scene.gltf(filepath=src)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    mesh = next(o for o in bpy.data.objects if o.type == "MESH" and len(o.data.polygons) > 500)

    # body tex safe edit
    body_src = None
    for n in mesh.material_slots[0].material.node_tree.nodes:
        if n.type == "TEX_IMAGE" and n.image:
            body_src = os.path.join(WORK, f"{tag}_v5_src.png")
            n.image.filepath_raw = body_src; n.image.file_format = "PNG"; n.image.save()
            break
    body_dst = os.path.join(WORK, f"{tag}_v5_body.png")
    edit_body_tex_safe(body_src, body_dst)
    force_body_albedo(mesh, body_dst)

    delete_clothing_faces(mesh)
    pose_arms_down(arm)
    bake_pose(arm, mesh)

    # NO 180° flip — face already toward -Y; robe built for -Y front

    mw = mesh.matrix_world
    bb = [mw @ Vector(c) for c in mesh.bound_box]
    zmax = max(v.z for v in bb)
    # face front y
    face_y = min(v.y for v in bb) + 0.04
    shrink_hair_crown_only(mesh, crown_z_min=zmax - 0.12, face_y_limit=face_y)

    head_loc, _ = make_daojin_on_crown(mesh, female=female)
    soft_bangs(head_loc)
    if female:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.048, location=(head_loc.x, head_loc.y + 0.02, head_loc.z + 0.06))
        bun = bpy.context.active_object; bun.scale = (1.05, 0.88, 0.85)
        bpy.ops.object.transform_apply(scale=True)
        bun.data.materials.append(mat(tag+"bun", HAIR, 0.45)); bpy.ops.object.shade_smooth()

    make_robe(female=female)

    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.data.objects:
        o.hide_set(False); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out_glb, export_format="GLB", use_selection=True, export_apply=True, export_yup=True)
    print("EXPORTED", out_glb, os.path.getsize(out_glb))


def render(glb, png, loc=(0, -2.5, 1.15), look_z=1.0, lens=45):
    wipe()
    bpy.ops.import_scene.gltf(filepath=glb)
    w = bpy.context.scene.world; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.10, 0.09, 0.08, 1)
    for o in list(bpy.data.objects):
        if o.type in ("CAMERA", "LIGHT"): bpy.data.objects.remove(o, do_unlink=True)
    cam_d = bpy.data.cameras.new("C"); cam = bpy.data.objects.new("C", cam_d)
    bpy.context.collection.objects.link(cam); bpy.context.scene.camera = cam
    cam.location = loc
    cam.rotation_euler = (Vector((0, 0, look_z)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    cam_d.lens = lens
    for name, l, e in (("k", (1.5, -2.2, 2.5), 300), ("f", (-2, -1, 1.6), 90)):
        L = bpy.data.lights.new(name, "AREA"); L.energy = e; L.size = 1.4
        lo = bpy.data.objects.new(name, L); lo.location = l; bpy.context.collection.objects.link(lo)
    sc = bpy.context.scene; sc.render.engine = "BLENDER_EEVEE_NEXT"
    sc.render.resolution_x = 720; sc.render.resolution_y = 960
    sc.render.filepath = png; bpy.ops.render.render(write_still=True)
    print("RENDER", png)


def main():
    male = os.path.join(OUT, "male.glb")
    female = os.path.join(OUT, "female.glb")
    convert(os.path.join(BASE, "Virgil-Broadside-43.glb"), male, "male", False)
    convert(os.path.join(BASE, "Neve-Broadside-1833.glb"), female, "female", True)
    render(male, f"{PREV}/v5-front.png", (0.08, -2.6, 1.1), 0.95, 45)
    render(male, f"{PREV}/v5-bust.png", (0.05, -1.5, 1.35), 1.35, 50)
    render(male, f"{PREV}/v5-close.png", (0.03, -0.85, 1.55), 1.55, 55)
    render(male, f"{PREV}/v5-side.png", (1.1, 0.0, 1.55), 1.55, 55)
    render(female, f"{PREV}/v5-female-close.png", (0.03, -0.85, 1.55), 1.55, 55)
    render(female, f"{PREV}/v5-female-front.png", (0.08, -2.6, 1.1), 0.95, 45)
    print("DONE v5")

if __name__ == "__main__":
    main()
