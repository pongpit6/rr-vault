"""คลังช่าง and everywhere its things are used: garden, pond, greenhouse, tank, workshop, guide. Run: python3 tests/bench-ui.py 390 844 phone"""
import sys, json; sys.path[:0] = ['/tmp/pw', 'tests']
import app
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
d = json.load(open('/tmp/fx/rpg.json')); f = d['farm']; IT = ['core', 'ore', 'rune', 'steel', 'mark', 'plan', 'seed', 'bait', 'oil', 'scale', 'dust', 'glass']
f['bench'] = {'it': {k: 20 for k in IT}, 'part': {'meadow': 45}, 'pot': {'power': 2}, 'up': {'cross': 1}}
f['herb'] = {**(f.get('herb') or {}), 'inv': {'h_mentha_spicata': 4, 'h_persicaria_odorata': 4, **((f.get('herb') or {}).get('inv') or {})}}
app.data = d; bad = []
def ok(n, c):
    print(('ok   ' if c else 'FAIL ') + n)
    if not c: bad.append(n)
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]'); shot = lambda n: pg.screenshot(path=f'/tmp/act/bench_{tag}_{n}.png')
    farm = lambda: pg.evaluate("import('/src/store.js').then((m) => (m.useStore || m.default).getState().items.rpg.data.farm)")
    back = lambda: (pg.keyboard.press('Escape'), pg.wait_for_timeout(500))
    app.goto(pg, 'play', 'all'); T('rpg-tab-play').click(); pg.wait_for_timeout(500); T('gh-bench').wait_for(); T('gh-bench').click(); pg.wait_for_timeout(400)
    T('bn-drink-power').click(); pg.wait_for_timeout(500); fm = farm(); ok('a potion is drunk', fm['bench']['drink']['k'] == 'power' and fm['bench']['pot']['power'] == 1); ok('only one a day', T('bn-drink-power').is_disabled())
    T('bn-cook-rare').click(); pg.wait_for_timeout(400); fm = farm(); ok('a potion from scales', fm['bench']['pot']['rare'] == 1 and fm['bench']['it']['scale'] == 16); shot('items')
    T('bn-it-oil').click(); T('bn-swap-to').select_option('core'); T('bn-swap-go').click(); pg.wait_for_timeout(400); T('bn-heap').click(); pg.wait_for_timeout(400); fm = farm(); ok('spare things are changed', fm['bench']['it']['core'] == 21 and fm['bench']['it']['oil'] == 6 and fm['bench']['part']['meadow'] == 47); T('bn-swap').scroll_into_view_if_needed(); pg.wait_for_timeout(1800); shot('swap')
    T('bench-weapon').click(); pg.wait_for_timeout(300); T('bn-k-spear').click(); T('bn-el-ice').click(); T('bn-forge-skip').click(); pg.wait_for_timeout(500); fm = farm(); w = list(fm['bench']['wp'].values()); ok('a weapon from the smith', len(w) == 1 and w[0]['k'] == 'spear' and w[0]['el'] == 'ice' and w[0]['q'] == 1)
    T('bn-ench').click(); pg.wait_for_timeout(300); T('bn-polish').click(); pg.wait_for_timeout(300); T('bn-slot2').select_option('fire'); pg.wait_for_timeout(400); w = list(farm()['bench']['wp'].values())[0]; ok('enchant, polish, second rune', w['lv'] == 2 and w['pol'] == 1 and w['el2'] == 'fire'); T('bn-detail').scroll_into_view_if_needed(); shot('weapon')
    T('bench-gear').click(); pg.wait_for_timeout(300); T('bn-kind-hat_top').click() if T('bn-kind-hat_top').count() else None; n0 = len(farm()['eq']['bag'] if farm().get('eq') else []); T('bn-make-skip').click(); pg.wait_for_timeout(600); fm = farm(); ok('gear from parts', len(fm['eq']['bag']) == n0 + 1 and fm['bench']['part']['meadow'] == 27); shot('gear')
    T('bench-ups').click(); pg.wait_for_timeout(300); T('bn-up-tower').click(); pg.wait_for_timeout(300); T('bn-up-tank').click(); pg.wait_for_timeout(300); fm = farm(); ok('upgrades', fm['bench']['up']['tower'] == 1 and fm['pond']['more'] == 1); ok('what helps the hunt is listed', 'พลังทีม' in T('bn-buffs').inner_text()); shot('ups')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
    if T('hall-page').count(): pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    # garden: a rare seed pays
    pg.reload(); pg.wait_for_timeout(2500); app.goto(pg, 'play', 'all'); T('rpg-tab-play').click(); pg.wait_for_timeout(500)
    # the harness keeps its data in memory only: the farm is as at the start again
    act(pg, 'garden'); pg.wait_for_timeout(1200); keys = set((farm().get('herb') or {}).get('plots', {})); fiat = pg.evaluate("import('/src/store.js').then((m) => JSON.stringify((m.useStore || m.default).getState().items.rpg.data.wallet || {}))")
    beds = T('garden-plant')
    if not beds.count():
        for i in range(3):
            q = T(f'bed-{i}')
            if q.count(): q.click(); pg.wait_for_timeout(200)
            if T('garden-plant').count(): break
    if T('garden-plant').count():
        T('garden-plant').click(); pg.wait_for_timeout(300); T('seed-rare').click(); pg.wait_for_timeout(200); ok('a rare seed makes planting free', 'ฟรี' in T('seed-picker').inner_text()); shot('garden'); n = farm()['bench']['it']['seed']; pg.locator('[data-testid^="seed-"]:not([data-testid="seed-picker"]):not([data-testid="seed-rare"]):not([data-testid="seed-close"])').first.click(); pg.wait_for_timeout(500); (T('ghand-skip').click(), pg.wait_for_timeout(500)) if T('ghand-skip').count() else None; ok('the seed is used', farm()['bench']['it']['seed'] == n - 1)
    else: ok('an empty bed to plant', False)
    T('garden-green').click(); pg.wait_for_timeout(600); pg.locator('[data-testid="green"] >> text=ผสมพันธุ์').first.click(); pg.wait_for_timeout(400); ok('two crossing tables', T('gh-t-1').count() == 1)
    for t in (0, 1):
        T(f'gh-t-{t}').click(); pg.wait_for_timeout(200); c = pg.locator('[data-testid^="gh-p-"]'); c.nth(0).click(); c.nth(1).click(); T('gh-go').click(); pg.wait_for_timeout(300)
    h = farm()['herb']; ok('both grow at once', bool(h.get('cross')) and bool(h.get('cross2'))); shot('green')
    pg.reload(); pg.wait_for_timeout(2500); app.goto(pg, 'play', 'all'); T('rpg-tab-play').click(); pg.wait_for_timeout(500); act(pg, 'fish'); pg.wait_for_timeout(1200)
    T('bait-magic').scroll_into_view_if_needed(); T('bait-magic').click(); pg.wait_for_timeout(200); shot('fish'); n = farm()['bench']['it']['bait']; T('fish-cast').first.click(); pg.wait_for_timeout(700); fm = farm(); ok('magic bait is used', fm['bench']['it']['bait'] == n - 1 or bool((fm['pond'].get('pity') or {}).get('z0', {}).get('on')))
    pg.reload(); pg.wait_for_timeout(2500)
    pg.evaluate("import('/src/components/guideStore.jsx').then((m) => Object.values(m).find((x) => x.setState).setState({ open: true }))"); pg.wait_for_timeout(1500); i = T('game-guide').locator('input').first; i.fill('คลังช่าง'); pg.wait_for_timeout(500); shot('guide'); ok('the guide knows the workshop', 'Workshop' in T('guide-body').inner_text())
    ok(f'no page errors {errs[:3]}', not errs); b.close()
print('FAILED ' + str(bad) if bad else 'ALL OK'); sys.exit(1 if bad else 0)
