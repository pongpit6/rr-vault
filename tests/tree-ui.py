"""ผังดาว and the team of the fling game on the stage page. Run: python3 tests/tree-ui.py 390 844 phone"""
import sys, json; sys.path[:0] = ['/tmp/pw', 'tests']
import app
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act, stages, home  # noqa
from playwright.sync_api import sync_playwright
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
d = json.load(open('/tmp/fx/rpg.json')); f = d['farm']; f['bench'] = {'stars': {g: {m: {'a': 1, 'b': 1, 'c': 1} for m in ('meadow', 'forest', 'mine')} for g in ('fort', 'fling')}}
f['ring'] = {'own': {k: {'xp': 900} for k in ('boar', 'bee', 'frog', 'treant', 'kobold')}, 'team': ['boar', 'bee', 'frog', 'treant']}
app.data = d; bad = []
def ok(n, c):
    print(('ok   ' if c else 'FAIL ') + n)
    if not c: bad.append(n)
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]'); shot = lambda n: pg.screenshot(path=f'/tmp/act/tree_{tag}_{n}.png')
    farm = lambda: pg.evaluate("import('/src/store.js').then((m) => (m.useStore || m.default).getState().items.rpg.data.farm)")
    app.goto(pg, 'play', 'all'); T('rpg-tab-play').click(); pg.wait_for_timeout(500); T('hall-fort').wait_for(); T('hall-fort').click(); T('bn-slot-tree').click(); pg.wait_for_timeout(300)
    ok('nine stars to lay', 'มีดาว 9' in T('bn-tree').inner_text()); T('bn-node-0-0').click(); pg.wait_for_timeout(200); T('bn-node-0-1').click(); pg.wait_for_timeout(200); ok('laid in order', farm()['bench']['tree']['fort'] == [2, 0, 0])
    T('bn-node-1-0').click(); pg.wait_for_timeout(200); ok('a second branch', farm()['bench']['tree']['fort'] == [2, 1, 0]); ok('the dear node waits for stars', T('bn-node-0-2').is_disabled()); T('bn-node-0-1').click(); pg.wait_for_timeout(200); ok('taken back for nothing', farm()['bench']['tree']['fort'] == [1, 1, 0]); T('bn-tree').scroll_into_view_if_needed(); shot('fort')
    ok('no text below 12 px', pg.evaluate("[...document.querySelectorAll('[data-testid=bn-tree] *')].filter((e) => e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 12).length") == 0); ok('nothing wider than the screen', pg.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    T('bn-back').click(); pg.wait_for_timeout(300); stages(pg, 'fling'); T('bn-slot-team').click(); pg.wait_for_timeout(300); T('rg-mon-kobold').click(); pg.wait_for_timeout(300); ok('a monster takes the last place', farm()['bench']['team'] == ['boar', 'bee', 'frog', 'kobold'])
    T('rg-mon-boar').click(); pg.wait_for_timeout(300); ok('the order changes', farm()['bench']['team'] == ['bee', 'frog', 'kobold', 'boar']); T('bn-team').scroll_into_view_if_needed(); shot('fling')
    T('bn-play').click(); pg.wait_for_timeout(1800); s = pg.evaluate("window.__run ? __run().s.team.map((m) => m.id) : null"); ok('and they fly in that order', s == ['bee', 'frog', 'kobold', 'boar'])
    ok('no page errors', not errs); print(errs[:3]); b.close()
print('all fine' if not bad else f'{len(bad)} failed'); sys.exit(1 if bad else 0)
