#!/usr/bin/env python3
import bpy, math, os
from mathutils import Vector
from PIL import Image, ImageFilter

BASE = "/workspace/xq-priest-refine/anime/bases/picked/glb"
OUT_DIR = "/workspace/xuanqian-local/wt-priest/public/priest-anime"
WORK = "/workspace/xq-priest-refine/anime/bases/convert_work2"
PREV = "/workspace/xq-priest-refine/anime"
os.makedirs(WORK, exist_ok=True)

def wipe():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.cameras, bpy.data.lights):
        for b in list(coll):
            try: coll.remove(b)
            except: pass

def edit_body(src, dst):
    im = Image.open(src).convert('RGBA')
    px = im.load(); w,h = im.size
    for y in range(h):
        for x in range(w):
            r,g,b,a = px[x,y]
            if a < 8: continue
            mx,mn=max(r,g,b),min(r,g,b)
            sat=(mx-mn)/(mx+1e-5)
            if sat>0.2 and (g>r+10 or b>r+15) and mx>35 and y < int(h*0.55):
                v=16+(r+g+b)//40; px[x,y]=(v,max(0,v-2),max(0,v-3),a); continue
            if y<int(h*0.48) and r<100 and g<85 and b<85 and sat<0.4:
                px[x,y]=(214,180,152,a); continue
            if y<int(h*0.5) and r>130 and r>g+35 and r>b+35:
                px[x,y]=(214,180,152,a); continue
            if y<int(h*0.5) and r>195 and g>195 and b>195 and sat<0.12:
                px[x,y]=(214,180,152,a); continue
            if r>90 and r>=g and r>=b and sat<0.5 and mx>100:
                nr=int(r*0.4+214*0.6); ng=int(g*0.4+180*0.6); nb=int(b*0.4+152*0.6)
                px[x,y]=(min(255,nr),min(255,ng),min(255,nb),a)
    im.save(dst)

def edit_cloth(src, dst):
    im = Image.open(src).convert('RGBA')
    px = im.load(); w,h = im.size
    for y in range(h):
        for x in range(w):
            r,g,b,a = px[x,y]
            if a < 8: continue
            lum=(r+g+b)/3/255.0
            nr=int(18+55*lum); ng=int(50+85*lum); nb=int(110+110*lum)
            px[x,y]=(nr,ng,nb,a)
    for i in range(6):
        x0=int(w*(0.1+i*0.14))
        for yy in range(h):
            for xx in range(max(0,x0-2), min(w,x0+3)):
                r,g,b,a=px[xx,yy]
                if a<8: continue
                px[xx,yy]=(max(0,r-12),max(0,g-10),max(0,b-8),a)
    im.filter(ImageFilter.SMOOTH).save(dst)

def force_replace_albedos(mesh, body_path, cloth_path):
    body=bpy.data.images.load(body_path); body.pack()
    cloth=bpy.data.images.load(cloth_path); cloth.pack()
    for si, slot in enumerate(mesh.material_slots):
        m=slot.material
        if not m or not m.use_nodes: continue
        img = body if si != 1 else cloth
        for n in m.node_tree.nodes:
            if n.type=='TEX_IMAGE':
                n.image = img
        nt=m.node_tree
        tex_nodes=[n for n in nt.nodes if n.type=='TEX_IMAGE']
        bsdf=next((n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'), None)
        if tex_nodes and bsdf:
            for link in list(nt.links):
                if link.to_node==bsdf and link.to_socket==bsdf.inputs['Base Color']:
                    nt.links.remove(link)
            nt.links.new(tex_nodes[0].outputs['Color'], bsdf.inputs['Base Color'])

def make_daojin(head_loc, scale=1.05):
    N,M=72,32
    verts=[]; faces=[]
    for j in range(M+1):
        v=j/M
        for i in range(N):
            ang=i/N*math.pi*2
            back=max(0.0, math.cos(ang)); side=abs(math.sin(ang)); front=max(0.0, -math.cos(ang))
            ez = 0.04 - 0.01*front - 0.035*side - 0.05*back
            crown=0.12
            if v<0.85:
                k=v/0.85
                z=ez+(crown*0.8-ez)*k
                phi=math.acos(max(-0.999,min(0.999,(z)/(0.13))))
                rr=0.10*math.sin(phi)
                phase=(k*4.2+ang/(2*math.pi)*0.55)%1
                thick=0.01+0.0035*math.sin(phase*math.pi*2)
                x=math.sin(ang)*(rr+thick); y=-math.cos(ang)*(rr+thick)
                verts.append((x,y,z))
            else:
                k=(v-0.85)/0.15
                rr=0.10*(1-0.85*k)
                x=math.sin(ang)*rr*(1-k*0.3); y=-math.cos(ang)*rr*(1-k*0.3)
                z=crown*0.8+0.035*k
                verts.append((x,y,z))
    for j in range(M):
        for i in range(N):
            a=j*N+i; b=j*N+(i+1)%N; c=(j+1)*N+(i+1)%N; d=(j+1)*N+i
            faces.append((a,b,c,d))
    me=bpy.data.meshes.new('daojin'); me.from_pydata(verts,[],faces); me.update()
    ob=bpy.data.objects.new('daojin', me); bpy.context.collection.objects.link(ob)
    m=bpy.data.materials.new('daojin_mat'); m.use_nodes=True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(0.03,0.025,0.02,1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=0.92
    me.materials.append(m)
    ob.location=head_loc; ob.scale=(scale,scale,scale)
    bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    bpy.ops.object.shade_smooth()
    md=ob.modifiers.new('s','SUBSURF'); md.levels=1
    bpy.ops.object.modifier_apply(modifier='s'); ob.select_set(False)
    return ob

def head_loc(arm):
    bpy.context.view_layer.update()
    if 'Head' in arm.pose.bones:
        pb=arm.pose.bones['Head']
        return (arm.matrix_world @ pb.matrix).to_translation() + Vector((0,0,0.06))
    mesh=next(o for o in bpy.data.objects if o.type=='MESH')
    bb=[mesh.matrix_world @ Vector(c) for c in mesh.bound_box]
    zs=[v.z for v in bb]; xs=[v.x for v in bb]; ys=[v.y for v in bb]
    return Vector((sum(xs)/8, sum(ys)/8, max(zs)-0.04))

def convert(src, out, tag, female=False):
    wipe()
    bpy.ops.import_scene.gltf(filepath=src)
    arm=next(o for o in bpy.data.objects if o.type=='ARMATURE')
    mesh=next(o for o in bpy.data.objects if o.type=='MESH' and len(o.data.polygons)>100)
    paths=[]
    for i,slot in enumerate(mesh.material_slots):
        m=slot.material
        if not m or not m.use_nodes: continue
        for n in m.node_tree.nodes:
            if n.type=='TEX_IMAGE' and n.image:
                p=os.path.join(WORK,f'{tag}_s{i}.png')
                n.image.filepath_raw=p; n.image.file_format='PNG'; n.image.save()
                paths.append((i,p)); break
    body_src=next(p for i,p in paths if i==0)
    cloth_src=next(p for i,p in paths if i==1)
    body_dst=os.path.join(WORK,f'{tag}_body.png'); cloth_dst=os.path.join(WORK,f'{tag}_cloth.png')
    edit_body(body_src, body_dst); edit_cloth(cloth_src, cloth_dst)
    force_replace_albedos(mesh, body_dst, cloth_dst)
    arm.rotation_euler[2]=math.radians(180)
    bpy.context.view_layer.update()
    hl=head_loc(arm)
    print(tag, 'head', tuple(round(c,3) for c in hl))
    make_daojin(hl, 1.08 if not female else 1.02)
    bpy.ops.mesh.primitive_cylinder_add(radius=0.003, depth=0.11, location=(hl.x+0.055, hl.y-0.02, hl.z+0.05))
    pin=bpy.context.active_object
    pin.rotation_euler=(0, math.radians(90), math.radians(-8))
    pm=bpy.data.materials.new(tag+'pin'); pm.use_nodes=True
    pm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(0.45,0.28,0.14,1)
    pin.data.materials.append(pm)
    if female:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.048, location=(hl.x, hl.y+0.015, hl.z+0.095))
        bun=bpy.context.active_object; bun.scale=(1.05,0.88,0.85)
        bm=bpy.data.materials.new(tag+'bun'); bm.use_nodes=True
        bm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(0.05,0.04,0.03,1)
        bun.data.materials.append(bm)
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.data.objects:
        o.hide_set(False); o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    print('EXPORTED', out, os.path.getsize(out))

def render(glb, png, loc=(0,-2.3,1.25), lens=48, look_z=1.15):
    wipe()
    bpy.ops.import_scene.gltf(filepath=glb)
    w=bpy.context.scene.world; w.use_nodes=True
    w.node_tree.nodes['Background'].inputs[0].default_value=(0.1,0.09,0.08,1)
    for o in list(bpy.data.objects):
        if o.type in ('CAMERA','LIGHT'): bpy.data.objects.remove(o, do_unlink=True)
    cam_d=bpy.data.cameras.new('C'); cam=bpy.data.objects.new('C',cam_d)
    bpy.context.collection.objects.link(cam); bpy.context.scene.camera=cam
    cam.location=loc
    direction = Vector((0,0,look_z)) - Vector(loc)
    cam.rotation_euler = direction.to_track_quat('-Z','Y').to_euler()
    cam_d.lens=lens
    for name,l,e in [('k',(1.5,-2.2,2.5),280),('f',(-2,-1,1.6),90)]:
        L=bpy.data.lights.new(name,'AREA'); L.energy=e; L.size=1.4
        lo=bpy.data.objects.new(name,L); lo.location=l; bpy.context.collection.objects.link(lo)
    sc=bpy.context.scene; sc.render.engine='BLENDER_EEVEE_NEXT'
    sc.render.resolution_x=720; sc.render.resolution_y=960
    sc.render.filepath=png; bpy.ops.render.render(write_still=True)
    print('RENDER', png)

def main():
    male_out=os.path.join(OUT_DIR,'male.glb')
    female_out=os.path.join(OUT_DIR,'female.glb')
    convert(os.path.join(BASE,'Virgil-Broadside-43.glb'), male_out, 'male', False)
    convert(os.path.join(BASE,'Neve-Broadside-1833.glb'), female_out, 'female', True)
    render(male_out, f'{PREV}/blender-preview.png', (0.1,-2.5,1.25), 48, 1.1)
    render(male_out, f'{PREV}/blender-close.png', (0.04,-0.9,1.55), 55, 1.55)
    render(male_out, f'{PREV}/blender-side.png', (1.05,0.0,1.55), 55, 1.55)
    render(male_out, f'{PREV}/blender-bust.png', (0.06,-1.6,1.35), 50, 1.3)
    render(female_out, f'{PREV}/blender-female-close.png', (0.04,-0.9,1.55), 55, 1.55)
    print('DONE')

if __name__=='__main__':
    main()
