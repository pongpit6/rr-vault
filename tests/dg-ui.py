# Local only: needs the private V42 package unzipped at /tmp/dg42 and /tmp/dgpack (see tests/dg-parity.mjs).
import sys, json, time; sys.path.insert(0, '/tmp/pw'); sys.path.insert(0, __import__('os').path.dirname(__file__)); W = int(sys.argv[1]); H = int(sys.argv[2]); sys.argv = sys.argv[:1]
from playwright.sync_api import sync_playwright
import app
from dg_mock import Mock
m = Mock()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': W, 'height': H}); m.install(ctx)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda c: c.type == 'error' and errs.append('console: ' + c.text[:160]))
    pg.goto('http://127.0.0.1:4173/'); pg.wait_for_timeout(2500)
    sk = pg.get_by_text('ข้ามทั้งหมด')
    if sk.count(): sk.click(); pg.wait_for_timeout(1200)
    pg.goto('http://127.0.0.1:4173/#vault'); pg.wait_for_timeout(3000); pg.locator('[data-testid=rpg-tab-play]:visible').first.click(); pg.wait_for_timeout(1500)
    print('tile', pg.locator('[data-testid=game-tile-gate]').count())
    pg.screenshot(path=f'/tmp/lc/dg_hub_{W}.png')
    t0 = time.time(); pg.locator('[data-testid=game-tile-gate]').click(); pg.wait_for_timeout(400)
    pg.screenshot(path=f'/tmp/lc/dg_load_{W}.png')
    pg.wait_for_selector('[data-testid=dg-frame]', timeout=120000); print('loaded in', round(time.time() - t0, 1), 's', {k: v for k, v in m.calls.items()})
    pg.wait_for_timeout(4000); pg.screenshot(path=f'/tmp/lc/dg_play_{W}.png')
    fr = pg.frame_locator('[data-testid=dg-frame]')
    sd = pg.locator('[data-testid=dg-frame]').get_attribute('srcdoc') or ''
    import re; print('srcdoc', len(sd), 'localStorage', sd.count('localStorage'), 'DGStore', sd.count('DGStore'), [sd[max(0,m.start()-80):m.start()+20] for m in re.finditer('localStorage', sd)][:2])
    print('frame title', pg.frames[1].title() if len(pg.frames) > 1 else None)
    fr = pg.frame_locator('[data-testid=dg-frame]')
    fr.get_by_text('เข้าสู่ชานชาลา').click(); pg.wait_for_timeout(800)
    for _ in range(14): fr.locator('body').press('d'); pg.wait_for_timeout(120)
    fr.get_by_text('สำรวจ / ไปต่อ').click(); pg.wait_for_timeout(2500)
    print('sync', pg.locator('[data-testid=dg-sync]').inner_text(), 'puts', len(m.puts), 'rev', m.rev, 'slot keys', sorted((m.save or {}).get('slot', {}).keys())[:8])
    saved = json.dumps((m.save or {}).get('slot'), sort_keys=True)
    pg.locator('[data-testid=dg-close]').click(); pg.wait_for_timeout(800)
    pg.locator('[data-testid=game-tile-gate]').click(); pg.wait_for_selector('[data-testid=dg-frame]', timeout=60000); pg.wait_for_timeout(3000)
    sd = pg.locator('[data-testid=dg-frame]').get_attribute('srcdoc') or ''
    print('reopen: seed carries the save', ('dg.offline.v42' in sd[:200000]), 'calls', {k: v for k, v in m.calls.items()})
    pg.screenshot(path=f'/tmp/lc/dg_play2_{W}.png')
    print('errs', errs[:6]); b.close()
