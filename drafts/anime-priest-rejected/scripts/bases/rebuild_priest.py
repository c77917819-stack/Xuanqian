#!/usr/bin/env python3
"""Rebuild Broadside CC0 bases into anime Taoist priest/priestess — real clothing replace, arms down, wrapped daojin."""
import bpy
import math
import os
from collections import defaultdict
from mathutils import Vector, Matrix, Euler
from PIL import Image, ImageFilter

BASE = "/workspace/xq-priest-refine/anime/bases/picked/glb"
OUT = "/workspace/xuanqian-local/wt-priest/public/priest-anime"
WORK = "/workspace/xq-priest-refine/anime/bases/rebuild_work"
PREV = "/workspace/xq-priest-refine/anime"
os.makedirs(WORK, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

ROBE = (0.16, 0.38, 0.72)
ROBE_DARK = (0.10, 0.26, 0.52)
WRAP = (0.03, 0.025, 0.02)
WOOD = (0.48, 0.30, 0.15)
HAIR = (0.05, 0.04, 0.035)


def wipe():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for coll in (
        bpy.data.meshes,
        bpy.data.materials,
        bpy.data.images,
        bpy.data.cameras,
        bpy.data.lights,
        bpy.data.armatures,
    ):
        for b in list(coll):
            try:
                coll.remove(b)
            except Exception:
                pass


def mat(name, color, rough=0.65):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    if "Specular IOR Level" in b.inputs:
        b.inputs["Specular IOR Level"].default_value = 0.12
    nt.links.new(b.outputs["BSDF"], o.inputs["Surface"])
    return m


def edit_body_tex(src, dst):
    """Natural East-Asian skin, black hair, remove scratches/paint/bandages."""
    im = Image.open(src).convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 8:
                continue
            mx, mn = max(r, g, b), min(r, g, b)
            sat = (mx - mn) / (mx + 1e-5)
            # hair: teal/green/blue/purple saturated -> black
            if sat > 0.18 and mx > 30 and y < int(h * 0.58):
                if g > r + 8 or b > r + 12 or (b > 100 and r < 180 and g < 160):
                    v = 14 + (r + g + b) // 50
                    px[x, y] = (v, max(0, v - 2), max(0, v - 3), a)
                    continue
            # dark scratches / makeup streaks on upper atlas
            if y < int(h * 0.5) and mx < 95 and sat < 0.45:
                px[x, y] = (215, 185, 160, a)
                continue
            # strong red paint / blood / eye-band
            if y < int(h * 0.52) and r > 125 and r > g + 30 and r > b + 30:
                px[x, y] = (215, 185, 160, a)
                continue
            # white bandage / paint
            if y < int(h * 0.52) and r > 200 and g > 200 and b > 200 and sat < 0.12:
                px[x, y] = (215, 185, 160, a)
                continue
            # orange/red skin -> softer peach
            if r > 85 and r >= g - 5 and r >= b and sat < 0.55 and mx > 90:
                nr = int(r * 0.35 + 215 * 0.65)
                ng = int(g * 0.35 + 185 * 0.65)
                nb = int(b * 0.35 + 160 * 0.65)
                px[x, y] = (min(255, nr), min(255, ng), min(255, nb), a)
    im.save(dst)


def force_body_albedo(mesh, path):
    img = bpy.data.images.load(path)
    img.pack()
    for si, slot in enumerate(mesh.material_slots):
        m = slot.material
        if not m or not m.use_nodes:
            continue
        # only body slot 0 (and transparency slot that shared body tex)
        if si == 1:
            continue
        for n in m.node_tree.nodes:
            if n.type == "TEX_IMAGE":
                n.image = img
        nt = m.node_tree
        tex = next((n for n in nt.nodes if n.type == "TEX_IMAGE"), None)
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        # MToon may use Emission/Color sockets — try common links
        if tex:
            for n in nt.nodes:
                for inp in n.inputs:
                    if inp.name in ("Base Color", "Color", "Diffuse Color", "Lit Color") and inp.type == "RGBA":
                        # remove old links to this input
                        for link in list(nt.links):
                            if link.to_socket == inp:
                                nt.links.remove(link)
                        try:
                            nt.links.new(tex.outputs["Color"], inp)
                        except Exception:
                            pass
            if bsdf:
                for link in list(nt.links):
                    if link.to_node == bsdf and link.to_socket == bsdf.inputs["Base Color"]:
                        nt.links.remove(link)
                nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])


def delete_clothing_faces(mesh):
    """Remove streetwear (material slots 1 and 2)."""
    bpy.context.view_layer.objects.active = mesh
    mesh.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    for p in mesh.data.polygons:
        p.select = p.material_index in (1, 2)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.delete(type="FACE")
    bpy.ops.object.mode_set(mode="OBJECT")
    # remove empty material slots 1,2 if possible — keep indices stable by clearing mats
    while len(mesh.material_slots) > 1:
        mesh.active_material_index = len(mesh.material_slots) - 1
        bpy.ops.object.material_slot_remove()


def shrink_hair(mesh, arm):
    """Pull scalp/hair verts inward so daojin can cover them."""
    bpy.context.view_layer.update()
    head_bone = arm.pose.bones.get("Head")
    if not head_bone:
        return
    head_world = (arm.matrix_world @ head_bone.matrix).to_translation()
    # face direction roughly -Y for these assets after import
    mw = mesh.matrix_world
    mi = mw.inverted()
    head_local = mi @ head_world
    vg_names = {"Head", "HeadTop_End", "Neck"}
    # build per-vert max weight for head-ish groups
    idx = {g.name: g.index for g in mesh.vertex_groups if g.name in vg_names}
    if not idx:
        return
    for v in mesh.data.vertices:
        wsum = 0.0
        for g in v.groups:
            for name, gi in idx.items():
                if g.group == gi:
                    wsum = max(wsum, g.weight)
        if wsum < 0.35:
            continue
        # world pos
        wp = mw @ v.co
        # only upper head
        if wp.z < head_world.z - 0.02:
            continue
        # shrink toward head center, stronger on top/back
        to_c = head_world - wp
        dist = to_c.length
        if dist < 1e-5:
            continue
        # keep face front (more negative Y) less shrunk
        front = max(0.0, -wp.y + head_world.y)
        k = 0.55 * wsum * (1.0 - min(1.0, front * 8.0))
        wp2 = wp + to_c.normalized() * (dist * k)
        v.co = mi @ wp2


def pose_arms_down(arm):
    """Drop T-pose arms to hang beside the body."""
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="POSE")
    # Clear existing
    for pb in arm.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0, 0, 0)

    # Humanoid/VRM: UpperArm rests along +X (L) / -X (R). Rotate around local Z (or Y) to hang down.
    # Empirically for Broadside: rotate LeftArm by +Z ~70-85°, RightArm by -Z.
    for side, zrot, xbend in (
        ("Left", math.radians(78), math.radians(8)),
        ("Right", math.radians(-78), math.radians(8)),
    ):
        ub = arm.pose.bones.get(f"{side}Arm")
        fb = arm.pose.bones.get(f"{side}ForeArm")
        sh = arm.pose.bones.get(f"{side}Shoulder")
        if sh:
            sh.rotation_euler = (0, 0, zrot * 0.12)
        if ub:
            ub.rotation_euler = (xbend, 0, zrot)
        if fb:
            fb.rotation_euler = (math.radians(20), 0, zrot * 0.05)
        # slight hand curl
        hand = arm.pose.bones.get(f"{side}Hand")
        if hand:
            hand.rotation_euler = (math.radians(10), 0, 0)

    bpy.context.view_layer.update()
    bpy.ops.object.mode_set(mode="OBJECT")


def bake_pose(arm, mesh):
    """Apply armature deform with current pose, then apply pose as rest pose."""
    bpy.context.view_layer.objects.active = mesh
    mesh.select_set(True)
    # remove shape keys so armature modifier can be applied
    if mesh.data.shape_keys:
        mesh.shape_key_clear()
    amod = None
    for mod in mesh.modifiers:
        if mod.type == "ARMATURE":
            amod = mod
            break
    if amod is None:
        amod = mesh.modifiers.new("Armature", "ARMATURE")
        amod.object = arm
    bpy.ops.object.modifier_apply(modifier=amod.name)

    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.select_all(action="SELECT")
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def make_daojin(head_loc, scale=1.0, female=False):
    N, M = 80, 36
    verts, faces = [], []
    for j in range(M + 1):
        v = j / M
        for i in range(N):
            ang = i / N * math.pi * 2
            # ang0 = +Y back in our local build (front = -Y)
            back = max(0.0, math.cos(ang))
            front = max(0.0, -math.cos(ang))
            side = abs(math.sin(ang))
            # lower rim: forehead mid, temples low (hug sides), back lower
            ez = 0.035 - 0.005 * front - 0.048 * side - 0.055 * back
            ez = max(ez, -0.04)
            crown = 0.115 if not female else 0.105
            if v < 0.82:
                k = v / 0.82
                z = ez + (crown * 0.78 - ez) * k
                phi = math.acos(max(-0.999, min(0.999, z / 0.125)))
                rr = 0.102 * math.sin(phi)
                phase = (k * 4.0 + ang / (2 * math.pi) * 0.65) % 1.0
                swell = math.sin(phase * math.pi)
                thick = 0.011 + 0.004 * swell
                x = math.sin(ang) * (rr + thick)
                y = -math.cos(ang) * (rr + thick)
                verts.append((x, y, z))
            else:
                k = (v - 0.82) / 0.18
                phi = k * math.pi * 0.5
                z_edge = crown * 0.78
                rr0 = 0.102 * math.sin(math.acos(max(-0.999, min(0.999, z_edge / 0.125))))
                x = math.sin(ang) * rr0 * math.cos(phi)
                y = -math.cos(ang) * rr0 * math.cos(phi)
                z = z_edge + (crown + 0.012 - z_edge) * math.sin(phi)
                verts.append((x, y, z))
    for j in range(M):
        for i in range(N):
            a = j * N + i
            b = j * N + (i + 1) % N
            c = (j + 1) * N + (i + 1) % N
            d = (j + 1) * N + i
            faces.append((a, b, c, d))
    me = bpy.data.meshes.new("daojin")
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new("daojin", me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(mat("daojin_mat", WRAP, 0.92))
    ob.location = head_loc
    ob.scale = (scale, scale, scale)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.shade_smooth()
    md = ob.modifiers.new("s", "SUBSURF")
    md.levels = 1
    bpy.ops.object.modifier_apply(modifier="s")
    ob.select_set(False)
    # rim
    rim_pts = [Vector(verts[i]) + Vector(head_loc) for i in range(N)]
    curve = bpy.data.curves.new("rimc", "CURVE")
    curve.dimensions = "3D"
    curve.fill_mode = "FULL"
    curve.bevel_depth = 0.0038
    curve.bevel_resolution = 3
    sp = curve.splines.new("NURBS")
    sp.points.add(N - 1)
    for i, p in enumerate(rim_pts):
        sp.points[i].co = (p.x, p.y, p.z, 1)
    sp.use_cyclic_u = True
    sp.order_u = 4
    rim = bpy.data.objects.new("dao_rim", curve)
    bpy.context.collection.objects.link(rim)
    bpy.context.view_layer.objects.active = rim
    rim.select_set(True)
    bpy.ops.object.convert(target="MESH")
    rim = bpy.context.active_object
    rim.data.materials.append(mat("rim_mat", (0.02, 0.018, 0.015), 0.9))
    rim.select_set(False)
    return ob


def make_robe(female=False):
    """Draped blue jiaoling robe: body + cross collar + wide sleeves, hem near feet."""
    robe_m = mat("robe", ROBE, 0.72)
    inner_m = mat("robe_inner", ROBE_DARK, 0.7)
    objs = []

    # --- body shell (lathe-like) ---
    if female:
        prof = [
            (0.10, 1.38),
            (0.125, 1.32),
            (0.12, 1.18),
            (0.10, 1.05),
            (0.12, 0.90),
            (0.145, 0.60),
            (0.165, 0.28),
            (0.175, 0.04),
        ]
    else:
        prof = [
            (0.11, 1.40),
            (0.135, 1.34),
            (0.128, 1.20),
            (0.108, 1.06),
            (0.125, 0.90),
            (0.15, 0.58),
            (0.175, 0.26),
            (0.185, 0.03),
        ]
    BN = 48
    bv, bf = [], []
    for r, z in prof:
        for i in range(BN):
            ang = i / BN * math.pi * 2
            fold = math.sin(ang * 8 + z * 6) * 0.008
            # flatter front-back
            bv.append((math.sin(ang) * (r + fold), -math.cos(ang) * (r + fold) * 0.72, z))
    for j in range(len(prof) - 1):
        for i in range(BN):
            a = j * BN + i
            b = j * BN + (i + 1) % BN
            c = (j + 1) * BN + (i + 1) % BN
            d = (j + 1) * BN + i
            bf.append((a, b, c, d))
    me = bpy.data.meshes.new("robe_body")
    me.from_pydata(bv, [], bf)
    me.update()
    body = bpy.data.objects.new("robe_body", me)
    bpy.context.collection.objects.link(body)
    me.materials.append(robe_m)
    bpy.context.view_layer.objects.active = body
    body.select_set(True)
    bpy.ops.object.shade_smooth()
    md = body.modifiers.new("s", "SUBSURF")
    md.levels = 1
    bpy.ops.object.modifier_apply(modifier="s")
    body.select_set(False)
    objs.append(body)

    # --- cross collar (jiaoling) soft bands via curves ---
    def band(pts, rad, material, name):
        cd = bpy.data.curves.new(name + "c", "CURVE")
        cd.dimensions = "3D"
        cd.fill_mode = "FULL"
        cd.bevel_depth = rad
        cd.bevel_resolution = 5
        sp = cd.splines.new("NURBS")
        sp.points.add(len(pts) - 1)
        for i, p in enumerate(pts):
            sp.points[i].co = (*p, 1)
        sp.use_endpoint_u = True
        sp.order_u = 3
        ob = bpy.data.objects.new(name, cd)
        bpy.context.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.convert(target="MESH")
        ob = bpy.context.active_object
        ob.data.materials.append(material)
        bpy.ops.object.shade_smooth()
        ob.select_set(False)
        objs.append(ob)

    # front is -Y
    band(
        [
            (-0.09, -0.08, 1.42),
            (-0.04, -0.12, 1.32),
            (0.02, -0.13, 1.20),
            (0.07, -0.10, 1.08),
            (0.10, -0.07, 0.98),
        ],
        0.017,
        robe_m,
        "colA",
    )
    band(
        [
            (0.09, -0.07, 1.42),
            (0.035, -0.11, 1.30),
            (-0.02, -0.12, 1.18),
            (-0.065, -0.09, 1.06),
        ],
        0.015,
        inner_m,
        "colB",
    )

    # --- wide hanging sleeves (arms already down at sides) ---
    for side, sx in (("L", -1), ("R", 1)):
        SN, SM = 28, 16
        sv, sf = [], []
        for j in range(SM + 1):
            t = j / SM
            # from shoulder down toward hand
            z = 1.32 - t * 0.55
            x0 = sx * (0.18 + 0.02 * t)
            y0 = -0.02
            r = 0.055 + 0.06 * math.sin(min(1, t * 1.1) * math.pi * 0.85)
            if t > 0.88:
                r *= 1 - 0.2 * (t - 0.88) / 0.12
            for i in range(SN):
                ang = i / SN * math.pi * 2
                fold = math.sin(ang * 6 + t * 5) * 0.012 * t
                sv.append(
                    (
                        x0 + math.cos(ang) * (r + fold) * 0.85,
                        y0 + math.sin(ang) * (r + fold) * 1.15,
                        z,
                    )
                )
        for j in range(SM):
            for i in range(SN):
                a = j * SN + i
                b = j * SN + (i + 1) % SN
                c = (j + 1) * SN + (i + 1) % SN
                d = (j + 1) * SN + i
                sf.append((a, b, c, d))
        sme = bpy.data.meshes.new(f"sleeve_{side}")
        sme.from_pydata(sv, [], sf)
        sme.update()
        sl = bpy.data.objects.new(f"sleeve_{side}", sme)
        bpy.context.collection.objects.link(sl)
        sme.materials.append(robe_m)
        bpy.context.view_layer.objects.active = sl
        sl.select_set(True)
        bpy.ops.object.shade_smooth()
        md = sl.modifiers.new("s", "SUBSURF")
        md.levels = 1
        bpy.ops.object.modifier_apply(modifier="s")
        sl.select_set(False)
        objs.append(sl)

    # sash
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.12, minor_radius=0.016, major_segments=40, minor_segments=10, location=(0, 0, 1.02)
    )
    sash = bpy.context.active_object
    sash.name = "sash"
    sash.scale = (1.0, 0.72, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    sash.data.materials.append(inner_m)
    bpy.ops.object.shade_smooth()
    objs.append(sash)
    return objs


def soft_bangs(head_loc, female=False):
    """Optional short bangs under the wrap edge."""
    hair_m = mat("bang_mat", HAIR, 0.45)
    objs = []
    for i, ox in enumerate([-0.035, -0.015, 0.015, 0.035]):
        bpy.ops.mesh.primitive_uv_sphere_add(
            radius=0.012,
            location=(head_loc.x + ox, head_loc.y - 0.09, head_loc.z + 0.01 - abs(ox) * 0.1),
        )
        bang = bpy.context.active_object
        bang.scale = (0.45, 0.35, 1.6)
        bang.rotation_euler = (math.radians(35), 0, ox * 2)
        bpy.ops.object.transform_apply(scale=True, rotation=True)
        bang.data.materials.append(hair_m)
        bpy.ops.object.shade_smooth()
        objs.append(bang)
    return objs


def convert(src, out_glb, tag, female=False):
    wipe()
    bpy.ops.import_scene.gltf(filepath=src)
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    mesh = next(o for o in bpy.data.objects if o.type == "MESH" and len(o.data.polygons) > 500)

    # extract body albedo
    body_src = None
    for n in mesh.material_slots[0].material.node_tree.nodes:
        if n.type == "TEX_IMAGE" and n.image:
            body_src = os.path.join(WORK, f"{tag}_body_src.png")
            n.image.filepath_raw = body_src
            n.image.file_format = "PNG"
            n.image.save()
            break
    body_dst = os.path.join(WORK, f"{tag}_body.png")
    edit_body_tex(body_src, body_dst)
    force_body_albedo(mesh, body_dst)

    # delete streetwear faces BEFORE posing (topology change)
    delete_clothing_faces(mesh)

    # pose arms down and bake
    pose_arms_down(arm)
    bake_pose(arm, mesh)

    # shrink remaining hair under wrap
    shrink_hair(mesh, arm)

    # head location for daojin
    bpy.context.view_layer.update()
    hb = arm.pose.bones.get("Head")
    if hb:
        head_loc = (arm.matrix_world @ hb.matrix).to_translation() + Vector((0, 0, 0.05))
    else:
        bb = [mesh.matrix_world @ Vector(c) for c in mesh.bound_box]
        head_loc = Vector((0, 0, max(v.z for v in bb) - 0.05))

    # rotate whole character to face -Y for our preview (Broadside often faces +Z)
    # After bake, rotate armature+mesh together
    for o in (arm, mesh):
        o.rotation_euler[2] = math.radians(180)
    bpy.context.view_layer.update()
    # recompute head after rot
    if hb:
        head_loc = (arm.matrix_world @ hb.matrix).to_translation() + Vector((0, 0, 0.05))

    make_daojin(head_loc, scale=1.12 if not female else 1.08, female=female)
    soft_bangs(head_loc, female)

    # pin
    bpy.ops.mesh.primitive_cylinder_add(
        radius=0.0025, depth=0.11, location=(head_loc.x + 0.05, head_loc.y - 0.02, head_loc.z + 0.05)
    )
    pin = bpy.context.active_object
    pin.rotation_euler = (0, math.radians(90), math.radians(-8))
    pin.data.materials.append(mat(tag + "wood", WOOD, 0.4))

    if female:
        bpy.ops.mesh.primitive_uv_sphere_add(
            radius=0.05, location=(head_loc.x, head_loc.y + 0.01, head_loc.z + 0.09)
        )
        bun = bpy.context.active_object
        bun.scale = (1.05, 0.9, 0.85)
        bpy.ops.object.transform_apply(scale=True)
        bun.data.materials.append(mat(tag + "bun", HAIR, 0.45))
        bpy.ops.object.shade_smooth()

    make_robe(female=female)

    # export everything
    bpy.ops.object.select_all(action="DESELECT")
    for o in bpy.data.objects:
        o.hide_set(False)
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
    )
    print("EXPORTED", out_glb, os.path.getsize(out_glb))


def render(glb, png, loc=(0, -2.4, 1.2), look_z=1.05, lens=48):
    wipe()
    bpy.ops.import_scene.gltf(filepath=glb)
    w = bpy.context.scene.world
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (0.10, 0.09, 0.08, 1)
    for o in list(bpy.data.objects):
        if o.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(o, do_unlink=True)
    cam_d = bpy.data.cameras.new("C")
    cam = bpy.data.objects.new("C", cam_d)
    bpy.context.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    cam.location = loc
    direction = Vector((0, 0, look_z)) - Vector(loc)
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    cam_d.lens = lens
    for name, l, e in (("k", (1.6, -2.2, 2.6), 300), ("f", (-2, -1.2, 1.6), 95), ("r", (0.2, 2, 2.2), 50)):
        L = bpy.data.lights.new(name, "AREA")
        L.energy = e
        L.size = 1.4
        lo = bpy.data.objects.new(name, L)
        lo.location = l
        bpy.context.collection.objects.link(lo)
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE_NEXT"
    sc.render.resolution_x = 720
    sc.render.resolution_y = 960
    sc.render.filepath = png
    bpy.ops.render.render(write_still=True)
    print("RENDER", png)


def main():
    male = os.path.join(OUT, "male.glb")
    female = os.path.join(OUT, "female.glb")
    convert(os.path.join(BASE, "Virgil-Broadside-43.glb"), male, "male", False)
    convert(os.path.join(BASE, "Neve-Broadside-1833.glb"), female, "female", True)
    render(male, f"{PREV}/v3-front.png", (0.08, -2.6, 1.15), 1.0, 45)
    render(male, f"{PREV}/v3-bust.png", (0.05, -1.55, 1.35), 1.35, 50)
    render(male, f"{PREV}/v3-close.png", (0.03, -0.85, 1.55), 1.55, 55)
    render(male, f"{PREV}/v3-side.png", (1.1, 0.05, 1.55), 1.55, 55)
    render(female, f"{PREV}/v3-female-close.png", (0.03, -0.85, 1.55), 1.55, 55)
    render(female, f"{PREV}/v3-female-front.png", (0.08, -2.6, 1.15), 1.0, 45)
    print("ALL DONE")


if __name__ == "__main__":
    main()
