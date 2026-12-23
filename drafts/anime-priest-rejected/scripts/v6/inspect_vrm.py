import json, struct, sys, glob
def read_glb(p):
    b=open(p,'rb').read()
    l=struct.unpack('<I',b[12:16])[0]
    return json.loads(b[20:20+l])
for p in sorted(glob.glob('**/*.vrm',recursive=True)):
    j=read_glb(p)
    ext=j.get('extensions',{})
    meta = ext.get('VRM',{}).get('meta') or ext.get('VRMC_vrm',{}).get('meta')
    print('=====',p)
    print(' meta:', json.dumps(meta, ensure_ascii=False)[:600])
    for i,n in enumerate(j.get('nodes',[])):
        if 'mesh' in n: print('  node', n.get('name'), 'mesh', j['meshes'][n['mesh']].get('name'))
    print('  materials:', [m.get('name') for m in j.get('materials',[])])
