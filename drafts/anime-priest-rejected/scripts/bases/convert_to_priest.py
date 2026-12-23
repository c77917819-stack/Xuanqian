#!/usr/bin/env python3
"""Convert Broadside CC0 anime bases into Taoist priest/priestess GLBs."""
import bpy
import bmesh
import math
import os
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter
import struct

BASE = "/workspace/xq-priest-refine/anime/bases/picked/glb"
OUT_DIR = "/workspace/xuanqian-local/wt-priest/public/priest-anime"
WORK = "/workspace/xq-priest-refine/anime/bases/convert_work"
os.makedirs(WORK, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)

# License note will be written beside exports
LICENSE_NOTE = """Source: Broadside 2037 — 50 Free 3D Anime Characters
URL: https://broadside2037.itch.io/free-3d-anime-characters
License: CC0 1.0 Universal (public domain dedication)
Key points: commercial use allowed; modification allowed; credit NOT required.
Base characters used: Virgil #43 (male), Neve #1833 (female)
Modified into anime-style Taoist priest / priestess (black 道巾, blue 道袍).
"""

def wipe():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.armatures, bpy.data.cameras, bpy.data.lights):
        for b in list(coll):
            try: coll.remove(b)
            except: pass

def mat_simple(name, color, rough=0.55):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = rough
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = 0.15
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return m

def edit_body_albedo(src_path, dst_path, female=False):
    """Clean face marks, blacken hair, warm natural skin."""
    im = Image.open(src_path).convert('RGBA')
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 8:
                continue
            # detect hair-ish green/blue/teal saturated regions (upper atlas often hair)
            mx = max(r, g, b); mn = min(r, g, b)
            sat = (mx - mn) / (mx + 1e-5)
            # teal/green/blue hair
            if sat > 0.25 and (g > r + 15 or b > r + 20) and mx > 40 and y < h * 0.55:
                # black hair
                v = 18 + (r + g + b) // 30
                px[x, y] = (v, v - 2, v - 4, a)
                continue
            # red/orange skin -> softer East-Asian peach
            if r > 80 and r > g and r > b and sat < 0.55:
                # pull toward peach
                nr = int(r * 0.55 + 210 * 0.45)
                ng = int(g * 0.55 + 175 * 0.45)
                nb = int(b * 0.55 + 145 * 0.45)
                # remove dark scratch streaks (dark vertical marks)
                if r < 90 and g < 70 and b < 70 and sat < 0.35:
                    nr, ng, nb = 210, 175, 148
                px[x, y] = (min(255, nr), min(255, ng), min(255, nb), a)
                continue
            # red eye-band / blood / paint: if strong red blotch on face region
            if r > 140 and r > g + 40 and r > b + 40 and y < h * 0.45:
                px[x, y] = (210, 175, 148, a)
                continue
            # white bandage / paint patches -> skin
            if r > 200 and g > 200 and b > 200 and y < h * 0.5 and sat < 0.1:
                px[x, y] = (215, 180, 155, a)
    im.save(dst_path)
    return dst_path

def edit_cloth_albedo(src_path, dst_path):
    """Replace streetwear with blue robe cloth look."""
    im = Image.open(src_path).convert('RGBA')
    px = im.load()
    w, h = im.size
    # base robe blue with slight variation
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 8:
                continue
            # keep very dark as sash/shadow
            lum = (r + g + b) / 3
            # fold variation from original luminance
            t = lum / 255.0
            # blue robe
            nr = int(25 + 40 * t)
            ng = int(55 + 70 * t)
            nb = int(120 + 90 * t)
            # shoes/soles area bottom-right often — still robe-blue is fine if covered
            px[x, y] = (nr, ng, nb, a)
    # soft cloth noise
    im = im.filter(ImageFilter.SMOOTH_MORE)
    im.save(dst_path)
    return dst_path

def add_daojin(arm_obj, head_bone_name='Head'):
    """Black cloth wrap parented to head bone."""
    # Build wrap in head-local space roughly
    N, M = 64, 28
    verts = []
    faces = []
    for j in range(M + 1):
        v = j / M
        for i in range(N):
            ang = i / N * math.pi * 2
            # Blender armature: typically Y forward or -Y; Broadside GLB Y-up after import
            # Head bone local: build a cap that sits on skull
            back = max(0.0, math.cos(ang))  # +Z often back in bone space? use generic
            side = abs(math.sin(ang))
            # lower rim
            ez = 0.02 - 0.03 * side - 0.04 * back
            crown = 0.11
            t = v
            if t < 0.85:
                k = t / 0.85
                z = ez + (crown * 0.75 - ez) * k
                rr = 0.095 * math.sqrt(max(0.05, 1 - ((z + 0.02) / 0.14) ** 2))
                phase = (k * 4 + ang / (2 * math.pi) * 0.6) % 1
                thick = 0.012 + 0.004 * math.sin(phase * math.pi * 2)
                x = math.sin(ang) * (rr + thick)
                y = -math.cos(ang) * (rr + thick)  # front -Y
                verts.append((x, y, z + 0.02))
            else:
                k = (t - 0.85) / 0.15
                rr = 0.095 * (1 - k) * 0.9
                x = math.sin(ang) * rr
                y = -math.cos(ang) * rr
                z = crown * 0.75 + 0.04 * k
                verts.append((x, y, z + 0.02))
    for j in range(M):
        for i in range(N):
            a = j * N + i
            b = j * N + (i + 1) % N
            c = (j + 1) * N + (i + 1) % N
            d = (j + 1) * N + i
            faces.append((a, b, c, d))
    me = bpy.data.meshes.new('daojin')
    me.from_pydata(verts, [], faces)
    me.update()
    ob = bpy.data.objects.new('daojin', me)
    bpy.context.collection.objects.link(ob)
    wrap = mat_simple('daojin_mat', (0.04, 0.035, 0.03), 0.9)
    me.materials.append(wrap)
    # parent to armature with bone
    ob.parent = arm_obj
    ob.parent_type = 'BONE'
    ob.parent_bone = head_bone_name
    # offset: bone tip orientation — Broadside head bone points up
    ob.location = (0, 0, 0)
    ob.rotation_euler = (0, 0, 0)
    ob.scale = (1.15, 1.15, 1.15)
    # shade
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.shade_smooth()
    # subdiv
    md = ob.modifiers.new('s', 'SUBSURF')
    md.levels = 1
    bpy.ops.object.modifier_apply(modifier='s')
    ob.select_set(False)
    return ob

def add_robe_shell(arm_obj):
    """Simple blue robe volume over torso + wide sleeves, bone-parented loosely as static mesh."""
    # Static robe in rest pose world space — characters are T-pose
    robe_mat = mat_simple('robe_mat', (0.18, 0.40, 0.75), 0.7)
    inner_mat = mat_simple('robe_inner', (0.10, 0.25, 0.50), 0.7)

    # body skirt cylinder
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.22, depth=1.0, location=(0, 0, 0.85))
    body = bpy.context.active_object
    body.name = 'robe_body'
    # taper
    for v in body.data.vertices:
        if v.co.z < 0:
            v.co.x *= 1.15
            v.co.y *= 1.05
        else:
            v.co.x *= 0.85
            v.co.y *= 0.8
    body.data.materials.append(robe_mat)
    bpy.ops.object.shade_smooth()
    # parent hips
    body.parent = arm_obj
    body.parent_type = 'BONE'
    body.parent_bone = 'Hips'
    body.location = (0, 0, 0.15)
    body.scale = (1.0, 0.85, 1.0)

    # cross collar — two tapered cubes
    for side, name, mat in [(-1, 'collar_L', robe_mat), (1, 'collar_R', inner_mat)]:
        bpy.ops.mesh.primitive_cube_add(size=0.2, location=(side * 0.06, -0.12, 1.25))
        c = bpy.context.active_object
        c.name = name
        c.scale = (0.25, 0.08, 1.1)
        c.rotation_euler = (math.radians(15), 0, side * math.radians(-25))
        bpy.ops.object.transform_apply(scale=True, rotation=True)
        c.data.materials.append(mat)
        c.parent = arm_obj
        c.parent_type = 'BONE'
        c.parent_bone = 'Spine2'
        c.location = (side * 0.05, -0.08, 0.05)
        c.scale = (0.9, 0.9, 0.9)

    # wide sleeves on upper arms
    for side, bname in [(-1, 'LeftArm'), (1, 'RightArm')]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.09, depth=0.45, location=(0, 0, 0))
        sl = bpy.context.active_object
        sl.name = f'sleeve_{bname}'
        for v in sl.data.vertices:
            # flare toward cuff (local -Y or along bone)
            t = (v.co.z + 0.225) / 0.45
            v.co.x *= 0.9 + 0.5 * t
            v.co.y *= 0.9 + 0.5 * t
        sl.data.materials.append(robe_mat)
        bpy.ops.object.shade_smooth()
        sl.parent = arm_obj
        sl.parent_type = 'BONE'
        sl.parent_bone = bname
        sl.location = (0, 0, 0.2)
        sl.rotation_euler = (math.radians(90), 0, 0)
        sl.scale = (1.3, 1.3, 1.0)

def replace_textures_on_mesh(mesh_obj, body_tex_path, cloth_tex_path):
    """Swap albedo images on MToon materials."""
    # Load new images
    body_img = bpy.data.images.load(body_tex_path)
    cloth_img = bpy.data.images.load(cloth_tex_path)
    for slot in mesh_obj.material_slots:
        m = slot.material
        if not m or not m.use_nodes:
            continue
        name = m.name.lower()
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                old = n.image.name.lower()
                # Mat1 = body, Mat2 = clothes typically
                if 'mat2' in old or 'mtoon_2' in name or slot == mesh_obj.material_slots[1]:
                    n.image = cloth_img
                else:
                    # keep eye regions from body but we already edited body
                    n.image = body_img

def convert(glb_path, out_glb, female=False, tag='male'):
    wipe()
    bpy.ops.import_scene.gltf(filepath=glb_path)
    # find armature + mesh
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    mesh = next(o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm)
    # rotate to face -Y for our preview convention (Broadside faces +Z often)
    # Keep as imported; Three.js will orient

    # extract & edit textures
    body_src = cloth_src = None
    for i, slot in enumerate(mesh.material_slots):
        m = slot.material
        if not m or not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE' and n.image:
                path = os.path.join(WORK, f'{tag}_src_{i}.png')
                n.image.filepath_raw = path
                n.image.file_format = 'PNG'
                n.image.save()
                if i == 0:
                    body_src = path
                elif i == 1:
                    cloth_src = path
    body_dst = os.path.join(WORK, f'{tag}_body.png')
    cloth_dst = os.path.join(WORK, f'{tag}_cloth.png')
    edit_body_albedo(body_src, body_dst, female=female)
    edit_cloth_albedo(cloth_src, cloth_dst)
    replace_textures_on_mesh(mesh, body_dst, cloth_dst)

    # Hide shoes-ish? leave them, robe covers

    # Add daojin + robe
    add_daojin(arm)
    add_robe_shell(arm)

    # Export selected
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.data.objects:
        o.hide_set(False)
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format='GLB',
        use_selection=True,
        export_apply=False,
        export_yup=True,
    )
    print('EXPORTED', out_glb, os.path.getsize(out_glb))

def render_preview(glb, out_png, cam_loc=(0, -2.4, 1.35), look_z=1.2, lens=45):
    wipe()
    bpy.ops.import_scene.gltf(filepath=glb)
    for o in bpy.data.objects:
        if o.type == 'ARMATURE':
            o.rotation_euler[2] = math.radians(180)
    w = bpy.context.scene.world
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.10, 0.09, 0.08, 1)
    for o in list(bpy.data.objects):
        if o.type in ('CAMERA', 'LIGHT'):
            bpy.data.objects.remove(o, do_unlink=True)
    cam_d = bpy.data.cameras.new('C')
    cam = bpy.data.objects.new('C', cam_d)
    bpy.context.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    cam.location = cam_loc
    # point at look
    direction = Vector((0, 0, look_z)) - Vector(cam_loc)
    cam.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    cam_d.lens = lens
    for name, loc, e in [('k', (1.5, -2.2, 2.5), 280), ('f', (-2, -1, 1.6), 90)]:
        L = bpy.data.lights.new(name, 'AREA')
        L.energy = e
        L.size = 1.4
        lo = bpy.data.objects.new(name, L)
        lo.location = loc
        bpy.context.collection.objects.link(lo)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE_NEXT'
    sc.render.resolution_x = 720
    sc.render.resolution_y = 960
    sc.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
    print('RENDER', out_png)

def main():
    open(os.path.join(OUT_DIR, 'LICENSE-SOURCE.txt'), 'w').write(LICENSE_NOTE)
    open(os.path.join('/workspace/xq-priest-refine/anime', 'LICENSE-SOURCE.txt'), 'w').write(LICENSE_NOTE)

    male_in = os.path.join(BASE, 'Virgil-Broadside-43.glb')
    female_in = os.path.join(BASE, 'Neve-Broadside-1833.glb')
    male_out = os.path.join(OUT_DIR, 'male.glb')
    female_out = os.path.join(OUT_DIR, 'female.glb')

    convert(male_in, male_out, female=False, tag='male')
    convert(female_in, female_out, female=True, tag='female')

    prev = '/workspace/xq-priest-refine/anime'
    render_preview(male_out, f'{prev}/blender-preview.png', (0.1, -2.5, 1.3), 1.15, 48)
    render_preview(male_out, f'{prev}/blender-close.png', (0.05, -0.95, 1.55), 1.55, 55)
    render_preview(male_out, f'{prev}/blender-side.png', (1.1, 0.0, 1.55), 1.55, 55)
    render_preview(female_out, f'{prev}/blender-female-close.png', (0.05, -0.95, 1.55), 1.55, 55)
    render_preview(male_out, f'{prev}/blender-bust.png', (0.08, -1.7, 1.4), 1.35, 50)
    print('ALL DONE')

if __name__ == '__main__':
    main()
