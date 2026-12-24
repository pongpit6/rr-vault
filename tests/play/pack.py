"""Packs the art the try page uses into one picture (atlas.png) + rects.json, next to the page's source (git-ignored)."""
import re, os, json
from PIL import Image
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); S = R + '/public/sprites/'
v = open(R + '/src/components/play/viewFling.js').read(); cast = v[v.index('CAST'):v.index('const GROUND')]
mons = sorted(set(re.findall(r"'([a-z_]+)'", cast)) | {'slime_g', 'rabbit', 'mushroom', 'bee'})
names = [f'mon_{m}{s}' for m in mons for s in ('', '_anim', '_atk', '_hurt')] + [f'buyer_{i}{s}' for i in range(8) for s in ('', '_idle', '_atk')] + ['npc_alchemist', 'npc_alchemist_idle', 'camp_pot', 'st_shop', 'pb_bump2', 'fx_boom_anim'] + [f'map_{l}' for l in 'meadow forest mine desert snow volcano shadow'.split()] + [f'dw_t_{t}' for t in 'path deep cave sand snow plaza'.split()] + re.findall(r"'(herb_h_\w+|flower_rainbow_double)'", open(R + '/src/components/play/viewPot.js').read())
I = [(n, Image.open(S + n + '.png').convert('RGBA')) for n in names if os.path.exists(S + n + '.png')] + [('icons-px', Image.open(R + '/public/icons-px.png').convert('RGBA'))]
I.sort(key=lambda a: (-a[1].height, -a[1].width)); W = max(2048, max(i.width for _, i in I)); x = y = h = 0; rects = {}
for n, i in I:
    if x + i.width > W: x, y, h = 0, y + h, 0
    rects[n] = [x, y, i.width, i.height]; x += i.width; h = max(h, i.height)
A = Image.new('RGBA', (W, y + h))
for n, i in I: A.paste(i, tuple(rects[n][:2]))
D = os.path.dirname(os.path.abspath(__file__)); A.save(D + '/atlas.png'); json.dump(rects, open(D + '/rects.json', 'w')); print(len(I), A.size, os.path.getsize(D + '/atlas.png') // 1024, 'KB')
