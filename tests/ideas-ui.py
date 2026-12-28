"""Weekly chase, boss statues, photo mode. python3 tests/ideas-ui.py 390 844 ph"""
import sys, json, os; sys.path.insert(0, '/tmp/pw')
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; sys.argv = sys.argv[:1]
import app
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act, stages  # noqa
bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m); (None if c else bad.append(m))
d = json.load(open('/tmp/fx/rpg.json')); f = d['farm']; f['bossKills'] = {'meadow': 2, 'forest': 1, 'shadow': 1}; f['nm'] = {'best': {'meadow': 5}, 'on': {}, 'k': {}, 'card': {}}
fish = {f'w{i}': {'sp': sp, 'grade': 'good', 'day': '2026-12-20', 'zone': 'z0', 'src': 'wild', 'weightG': 500} for i, sp in enumerate(['f_carassius_auratus', 'f_danio_rerio', 'f_betta_splendens'])}
f['pond'] = {'fish': fish, 'dex': {}, 'pity': {}, 'pts': 0, 'tank': list(fish), 'zone': 'z0'}; app.data = d
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]')
    app.goto(pg, 'play', 'all', 1200); app.goto(pg, 'play', 'all', 1200); ok(T('chase').count() == 1 and T('chase').inner_text().count('·') == 2, 'three games this week'); T('chase').scroll_into_view_if_needed(); pg.wait_for_timeout(300); pg.screenshot(path=f'/tmp/act/id_{tag}_chase.png')
    g = pg.evaluate("Promise.all([import('/src/lib/chase.js'), import('/src/lib/town.js')]).then(([c, t]) => c.chaseOf({}, t.weekKey()).rows[0].g)"); stages(pg, g); T('bn-tab-events').click(); pg.wait_for_timeout(300); T(f'chase-{g}').click(); pg.wait_for_timeout(1500); ok(pg.locator('[data-testid^=arcade], .arc, .pl-app').count() > 0, 'a tap opens the game'); pg.screenshot(path=f'/tmp/act/id_{tag}_game.png'); pg.reload(); pg.wait_for_timeout(2500)
    app.goto(pg, 'play', 'all', 1500); app.goto(pg, 'play', 'all', 1200); act(pg, 'fish'); pg.wait_for_timeout(900); T('fish-aqua').click(); pg.wait_for_timeout(2000); pg.screenshot(path=f'/tmp/act/id_{tag}_tank.png'); T('aq-photo').click(); pg.wait_for_timeout(500); T('photo-f1').click(); T('photo-t1').click(); pg.wait_for_timeout(300); pg.screenshot(path=f'/tmp/act/id_{tag}_photo.png')
    with pg.expect_download() as dl: T('photo-save').click()
    ok(dl.value.suggested_filename.endswith('.png'), 'the picture is saved'); T('photo-close').click(); pg.wait_for_timeout(200); ok(T('photo').count() == 0, 'closes'); pg.reload(); pg.wait_for_timeout(2500)
    app.goto(pg, 'town', 'decor', 1500); app.goto(pg, 'town', 'decor', 1200); ok(T('souv').count() == 1, 'statue list'); T('souv').scroll_into_view_if_needed()
    for x in pg.locator('[data-testid=souv] button:not([disabled])').all(): x.click(); pg.wait_for_timeout(250)
    pg.screenshot(path=f'/tmp/act/id_{tag}_souv.png'); ok(pg.locator('[data-testid=souv] button[aria-pressed=true]').count() == 3, 'three stand')
    app.goto(pg, 'town', 'street', 1800); pg.screenshot(path=f'/tmp/act/id_{tag}_street.png'); ok(not errs, f'no page errors {errs[:2]}'); print('FAILS', len(bad)); b.close(); sys.exit(1 if bad else 0)
