"""Nightmare maps on the hunt page. python3 tests/nightmare-ui.py 390 844 ph"""
import sys, json, os; sys.path.insert(0, '/tmp/pw')
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; sys.argv = sys.argv[:1]
import app
from playwright.sync_api import sync_playwright
bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m); (None if c else bad.append(m))
d = json.load(open('/tmp/fx/rpg.json')); f = d['farm']; f['mxp'] = {k: 400000 for k in ('knight', 'mage', 'ranger', 'healer')}; f['bossKills'] = {'meadow': 2, 'forest': 1, 'shadow': 1}; f['map'] = 'meadow'; f['mapMode'] = 'pick'; f['nm'] = {'best': {'meadow': 5, 'forest': 2}, 'on': {}, 'k': {}, 'card': {}}; f.pop('camp', None); app.data = d
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]'); app.goto(pg, 'adv', 'hunt', 1500); app.goto(pg, 'adv', 'hunt', 1500)
    ok(T('nightmare').count() == 1 and T('nm-total').inner_text() == '7/40', 'card shows the stars'); T('nightmare').scroll_into_view_if_needed(); pg.wait_for_timeout(300); pg.screenshot(path=f'/tmp/act/nm_{tag}_card.png')
    ok(T('nm-map-mine').is_disabled(), 'a map with its boss alive is locked'); T('nm-map-forest').click(); ok(T('nm-star-4').is_disabled() and not T('nm-star-3').is_disabled(), 'one star above the best is open')
    T('nm-map-meadow').click(); T('nm-star-3').click(); T('nm-enter').click(); pg.wait_for_timeout(700); ok(T('nightmare').get_attribute('data-star') == '3' and T('nm-boss').count() == 1, 'the nightmare is on')
    T('nm-book').click(); pg.wait_for_timeout(500); T('nm-aura-moss').click(); pg.wait_for_timeout(300); pg.screenshot(path=f'/tmp/act/nm_{tag}_book.png'); ok('ผู้กล่อมลม' in T('nm-titles').inner_text() and T('nm-aura-frost').is_disabled(), 'titles and hero light'); pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    T('farm-battle').scroll_into_view_if_needed(); pg.wait_for_timeout(1200); pg.screenshot(path=f'/tmp/act/nm_{tag}_scene.png'); ok('ฝันร้าย 3' in T('farm-battle').inner_text(), 'the scene says it is a nightmare')
    T('nm-leave').scroll_into_view_if_needed(); T('nm-leave').click(); pg.wait_for_timeout(400); ok(T('nightmare').get_attribute('data-star') == '0', 'leaving wakes up'); ok(not errs, f'no page errors {errs[:2]}'); print('FAILS', len(bad)); b.close(); sys.exit(1 if bad else 0)
