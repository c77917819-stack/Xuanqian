import pathlib
p = pathlib.Path('/workspace/xq-priest-refine/anime/build_anime_priest.py')
s = p.read_text()
s = s.replace("m.blend_method='BLEND'", "m.blend_method='CLIP'\n    m.alpha_threshold = 0.1\n    m.use_backface_culling = False")
s = s.replace('y = front_y(x, z, female) - 0.002', 'y = front_y(x, z, female) - 0.012')
s = s.replace('eye.scale = (0.028, 1, 0.024)', 'eye.scale = (0.032, 1, 0.028)')
s = s.replace('by = front_y(ox, 0.05, female) - 0.008', 'by = front_y(ox, 0.05, female) - 0.015')
s = s.replace('bang.scale=(0.28, 0.4, 1.5)', 'bang.scale=(0.22, 0.35, 1.7)')
old = '''ez = 0.02 + 0.005*max(0,-math.cos(ang)) + 0.0*side - 0.05*back\n            # on sides, drop lower to hug\n            ez -= 0.025 * (side ** 0.8) * (1 - back)\n            # but keep above ears roughly\n            ez = max(ez, -0.01)'''
new = '''ez = 0.035 - 0.055*back\n            ez -= 0.04 * (side ** 1.1) * (1 - 0.5*back)\n            ez = max(ez, -0.02)'''
assert old in s, repr(s[s.find('ez = 0.02'):s.find('ez = 0.02')+200])
s = s.replace(old, new)
p.write_text(s)
print('ok')
