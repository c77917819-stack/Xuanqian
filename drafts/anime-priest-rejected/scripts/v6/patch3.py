s=open('build_v6.py').read()
lines=s.splitlines()
start=[i for i,l in enumerate(lines) if l.startswith('for i,sl in enumerate(body.material_slots):')][0]
blk=lines[start:start+3]
del lines[start:start+3]
tgt=[i for i,l in enumerate(lines) if l.startswith('fskin=')][0]-1
print('insert before', lines[tgt])
lines[tgt:tgt]=blk
open('build_v6.py','w').write(chr(10).join(lines)+chr(10))
