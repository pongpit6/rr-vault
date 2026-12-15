import sys, json; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].update(json.load(open('tests/fixtures-legacy-runs.json'))); data['farm'].pop('act', None); data['farm'].pop('cpFight', None)
app.data = data
with sync_playwright() as p:
    b, pg, errs = app.boot(p, 390, 844)
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    for g in ['siege', 'trail', 'craft', 'tourney', 'boss', 'board', 'cp', 'merchant', 'fish', 'garden']:
        pg.locator(f'[data-testid=game-tile-{g}]').click(); pg.wait_for_timeout(700)
        v3 = pg.locator('[data-testid=act-shell], [data-layout]').count() > 0
        txt = pg.locator('body').inner_text()
        blocked = 'ค้างอยู่' in txt
        extra = ''
        if g == 'board': extra = 'legacyBtn=%d' % pg.locator('[data-testid=gb-open-legacy]').count()
        pg.screenshot(path=f'/tmp/act/legacy_{g}.png')
        print(g, 'V3' if v3 else 'V1', 'BLOCKED-TEXT' if blocked else '', extra)
        if g == 'board' and pg.locator('[data-testid=gb-open-legacy]').count():
            pg.locator('[data-testid=gb-open-legacy]').click(); pg.wait_for_timeout(600)
            print('  board after legacy:', 'V3' if pg.locator('[data-layout]').count() else 'V1'); pg.screenshot(path='/tmp/act/legacy_board_v1.png')
        pg.reload(); pg.wait_for_timeout(1200); app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    print('errs', errs[:3])
    b.close()
