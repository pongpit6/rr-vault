# Local only: a far save (all chapters, team of three) → a picture of every chapter's walk and battle scene.
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
W, H = int(sys.argv[1]), int(sys.argv[2])
from playwright.sync_api import sync_playwright
from dg_mock import Mock
T = lambda s: f'[data-testid={s}]'
C = [x for x in json.load(open('/tmp/dg42/catalog/combat.json')) if x['mode'] == 'battle']
m = Mock(); ids = []
for i, (mod, st) in enumerate([('dmc', 'VI'), ('penc', 'V'), ('dm20', 'IV')]):
    k = next(x['key'] for x in C if x['model'] == mod and x['stage'] == st); lid = f'l{i}'; ids.append(lid)
    m.devices.append({'id': f'd{i}', 'model': mod, 'version': None, 'nickname': None, 'color': None, 'note': None, 'archived': False, 'created_at': '2026-12-01'})
    m.lives.append({'id': lid, 'source': 'manual', 'model': mod, 'entry_key': k, 'device_id': f'd{i}', 'started_at': '2026-12-01', 'ended_at': None, 'end_kind': None, 'data': {}, 'created_at': '2026-12-01'})
    m.eid += 1; m.events.append({'id': m.eid, 'life': lid, 'kind': 'form', 'data': {'key': k, 'at': '2026-12-01'}})
quests = [a['questData']['id'] for a in json.load(open('/tmp/dg42/stage/world.json'))]
m.save = {'slot': {'old': 'V42'}, 'game': {'v': 1, 'partner': 'l0', 'partnerAt': 9, 'gated': {'l0': 9, 'l1': 2, 'l2': 1}, 'squad': ['l1', 'l2'], 'xp': {'l0': 6000, 'l1': 5000, 'l2': 4000}, 'bond': {'l0': 40, 'l1': 40}, 'area': 59, 'clear': 12, 'quests': quests, 'seen': ['open'] + [f'ch{i}' for i in range(1, 13)] + [f'N0{i}' for i in range(1, 10)], 'cycleMax': 1, 'shop': ['cup', 'lamp']}}; m.rev = 1
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); ctx = b.new_context(viewport={'width': W, 'height': H}); m.install(ctx)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:4173/'); pg.wait_for_timeout(2500); sk = pg.get_by_text('ข้ามทั้งหมด')
    if sk.count(): sk.click(); pg.wait_for_timeout(1000)
    pg.goto('http://127.0.0.1:4173/#vault'); pg.wait_for_timeout(2500); pg.locator('[data-testid=rpg-tab-play]:visible').first.click(); pg.wait_for_timeout(1200); pg.locator(T('game-tile-gate')).click()
    pg.wait_for_selector(T('dg-hub'), timeout=90000); pg.wait_for_timeout(800); pg.screenshot(path=f'/tmp/lc/dgs_hub_{W}.png', full_page=False)
    print('secrets', pg.locator(T('dg-secret')).count(), 'chapters', pg.locator(T('dg-chapter')).count())
    pg.locator(T('dg-view-town')).click(); pg.wait_for_timeout(700); pg.screenshot(path=f'/tmp/lc/dgs_town_{W}.png'); pg.locator(T('dg-view-road')).click()
    for c in range(12):
        if c != 11: pg.locator(T('dg-chapter')).nth(c).locator('.dg-chhead').click()
        pg.wait_for_timeout(120); pg.locator(T('dg-chapter')).nth(c).locator(T('dg-area')).nth(1).click(); pg.wait_for_timeout(500); pg.screenshot(path=f'/tmp/lc/dgs_w{c+1}_{W}.png')
        pg.keyboard.down('ArrowRight'); pg.wait_for_selector(T('dg-battle'), timeout=15000); pg.keyboard.up('ArrowRight'); pg.wait_for_timeout(900); pg.screenshot(path=f'/tmp/lc/dgs_b{c+1}_{W}.png')
        pg.locator(T('dg-flee')).click(); pg.wait_for_timeout(150); pg.locator(T('dg-leave')).click(); pg.wait_for_timeout(200)
    pg.locator(T('dg-secret')).first.click(); pg.wait_for_selector(T('dg-battle')); pg.locator(T('dg-fast')).click(); pg.locator(T('dg-auto')).click(); pg.wait_for_timeout(6000); pg.screenshot(path=f'/tmp/lc/dgs_secret_{W}.png'); pg.wait_for_timeout(1000)
    print('old V42 slot kept', (m.save or {}).get('slot')); print('errs', errs[:4]); b.close()
from PIL import Image
def sheet(names, out, sz, cols):
    s = Image.new('RGB', (sz[0] * cols, sz[1] * ((len(names) + cols - 1) // cols)))
    for i, n in enumerate(names): s.paste(Image.open(f'/tmp/lc/dgs_{n}_{W}.png').resize(sz), ((i % cols) * sz[0], (i // cols) * sz[1]))
    s.save(out)
sz = (455, 256) if W > 700 else (234, 507)
sheet([f'w{i}' for i in range(1, 13)], '/tmp/lc/a.png', sz, 3 if W > 700 else 6); sheet(['hub', 'town', 'secret'] + [f'b{i}' for i in range(1, 13)], '/tmp/lc/b.png', sz, 3 if W > 700 else 6)
