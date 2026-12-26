"""Packs the art the try page uses into one picture (atlas.png) + rects.json, next to the page's source (git-ignored).
Every quoted word in the games that is the name of a sprite or a monster is taken, plus the families built from a template."""
import re, os, json, glob
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); R = os.path.abspath(D + '/../..'); S = R + '/public/sprites/'
src = ''.join(open(f).read() for f in glob.glob(R + '/src/components/play/*.js') + glob.glob(R + '/src/lib/play/*.js') + [D + '/main.js'])
words = set(re.findall(r"'(?:mon:)?([a-z][a-z0-9_]+)'", src)); names = set()
for w in words:
    if os.path.exists(S + w + '.png'): names.add(w)
    if os.path.exists(S + 'mon_' + w + '.png'): names |= {f'mon_{w}{x}' for x in ('', '_anim', '_atk', '_hurt')}
names |= {f'buyer_{i}{s}' for i in range(8) for s in ('', '_idle', '_atk')} | {f'map_{l}' for l in 'meadow forest mine swamp desert snow volcano shadow'.split()} | {f'npc_{n}{s}' for n in ('alchemist', 'smith', 'merchant') for s in ('', '_idle', '_atk')} | {f'hero_{a}' for a in 'idle walk atk hurt jump roll faint'.split()}
import subprocess
W3 = json.loads(subprocess.run(['node', '--input-type=module', '-e', "import {MAP_BY_ID as M} from './src/lib/farmData.js'; console.log(JSON.stringify(['meadow','forest','volcano'].flatMap((l) => M[l].mons.map((m) => m.id))))"], cwd=R, capture_output=True, text=True).stdout)
names |= {f'mon_{m}{x}' for m in W3 for x in ('', '_anim')} | {f'{p}{s}' for p in ('mage', 'ranger', 'healer') for s in ('_idle', '_atk')} # Swarm
names |= {'gv/' + os.path.basename(f)[:-4] for f in glob.glob(S + 'gv/*.png')}
I = [(n, Image.open(S + n + '.png').convert('RGBA')) for n in sorted(names) if os.path.exists(S + n + '.png')] + [('icons-px', Image.open(R + '/public/icons-px.png').convert('RGBA'))]
I.sort(key=lambda a: (-a[1].height, -a[1].width)); W = max(2048, max(i.width for _, i in I)); x = y = h = 0; rects = {}
for n, i in I:
    if x + i.width > W: x, y, h = 0, y + h, 0
    rects[n] = [x, y, i.width, i.height]; x += i.width; h = max(h, i.height)
A = Image.new('RGBA', (W, y + h))
for n, i in I: A.paste(i, tuple(rects[n][:2]))
A.save(D + '/atlas.png'); json.dump(rects, open(D + '/rects.json', 'w')); print(len(I), A.size, os.path.getsize(D + '/atlas.png') // 1024, 'KB')
