"""Aquarium, breeding, books, greenhouse and a giant fight in a real browser: python3 tests/act-aqua-ui.py W H tag"""
import sys, json, os, time; sys.path.insert(0, '/tmp/pw'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import app
from arcade_bot import play
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; os.makedirs('/tmp/act', exist_ok=True)
data = json.load(open('/tmp/fx/rpg.json')); cat = json.load(open(os.path.join(os.path.dirname(__file__), '../src/lib/herbFishData.json'))); now = int(time.time() * 1000)
F = cat['fish']; fish = {}; dex = {}
for i, f in enumerate(F[:34]): dex[f['id']] = {'at': '2026-12-01', 'n': 2, 'perfect': 1, 'good': 1, 'maxG': 400 + i * 90}
def add(u, sp, **k): fish[u] = {'sp': sp, 'grade': 'good', 'day': '2026-12-20', 'zone': 'z0', 'src': 'wild', 'weightG': 500, **k}
for i, f in enumerate(F[:8] + F[10:13] + F[20:26] + F[37:38]): add(f'w{i}', f['id'])
add('g1', 'f_carassius_auratus', m={'c': 'red', 'p': 'n'}); add('g2', 'f_carassius_auratus', m={'c': 'blue', 'p': 'marble'}); add('d1', 'f_danio_rerio'); add('d2', 'f_danio_rerio', m={'c': 'gold', 'p': 'n'})
data['farm']['pond'] = {'fish': fish, 'dex': dex, 'pity': {}, 'pts': 0, 'tank': ['w0', 'w1', 'w5'], 'zone': 'z0', 'morphs': {'f_carassius_auratus|red|n': {'at': '2026-12-18', 'n': 1}}, 'feeds': 6}
herbs = [h['id'] for h in cat['herbs']]
data['farm']['herb'] = {'plots': {}, 'inv': {herbs[18]: 3, herbs[21]: 2, herbs[0]: 4, herbs[27]: 2}, 'found': {h: {'at': '2026-12-02', 'planted': 2, 'harvested': 2, 'best': 3, 'bestQ': 88} for h in herbs[:22]}, 'flowers': {'pink|double': {'at': '2026-12-10', 'n': 1}, 'blue|single': {'at': '2026-12-11', 'n': 2}}, 'show': ['pink|double', 'blue|single'], 'cross': {'a': herbs[21], 'b': herbs[2], 'at': now - 3 * 86400000}}
app.data = data; bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m); (None if c else bad.append(m))
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); shot = lambda n: pg.screenshot(path=f'/tmp/act/aqua_{tag}_{n}.png'); T = lambda x: pg.locator(f'[data-testid="{x}"]')
    pg.evaluate("localStorage.setItem('vault:act','fish')"); app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600); act(pg, 'fish'); pg.wait_for_timeout(900); shot('pond')
    T('fish-aqua').click(); pg.wait_for_timeout(1800); shot('tank'); ok(T('aq-tank').get_attribute('data-n') == '3', 'old show tank fish are in their water')
    T('aq-feed').click(); pg.wait_for_timeout(1500); shot('feed'); T('aq-edit').click(); pg.wait_for_timeout(200); T('aq-d-rock').click(); T('aq-d-plant').click(); T('aq-d-shroom').click(); pg.wait_for_timeout(500); shot('decor'); ok('บ้านเห็ด' in T('aq-decor').inner_text(), 'the 7th feeding opens a decoration'); T('aq-edit').click()
    n0 = T('aq-z-z0').inner_text(); T('aqua-tab-box').click(); pg.wait_for_timeout(300); shot('box'); T('fish-w2').click(); T('fish-totank').click(); pg.wait_for_timeout(400); ok(T('fish-w2').count() == 0, 'a fish moves into the tank')
    T('fish-w3').click(); T('fish-sell').click(); T('fish-sure').click(); pg.wait_for_timeout(400); ok(T('fish-w3').count() == 0, 'selling asks once and sells')
    T('aqua-tab-breed').click(); pg.wait_for_timeout(300); shot('breed'); T('breed-f_carassius_auratus').click(); T('parent-g1').click(); T('parent-g2').click(); pg.wait_for_timeout(200); ok(T('aq-odds').count() == 1 and 'รุ้ง' in T('aq-odds').inner_text(), 'the odds are shown, rainbow possible'); shot('pair'); T('breed-go').click(); pg.wait_for_timeout(500); shot('egg'); ok(T('aq-pen').count() == 1, 'eggs are laid'); T('aqua-close').click()
    T('fish-openbook').click(); pg.wait_for_timeout(400); shot('book'); T('fish-book-i-f_betta_splendens').click(); pg.wait_for_timeout(200); shot('page'); ok('ตัวใหญ่สุด' in T('fish-book-detail').inner_text(), 'the page shows the size record')
    if W < 760: pg.locator('.bk-back').click()
    T('fish-book-p-z4').click(); pg.wait_for_timeout(200); pg.locator('[data-testid^=fish-book-i-]').last.click(); pg.wait_for_timeout(200); ok('คำใบ้' in T('fish-book-detail').inner_text(), 'an unknown fish gives a hint'); shot('hint')
    if W < 760: pg.locator('.bk-back').click()
    T('fish-book-p-giant').click(); T('fish-book-i-z0').click(); T('giant-z0').click(); g, q = play(pg, f'giant_{tag}'); pg.wait_for_timeout(500); ok(q > 0.5, 'the giant is landed'); T('fish-book-p-giant').click(); T('fish-book-i-z0').click(); ok('กก.' in T('fish-book-detail').inner_text(), 'the trophy is in the book'); shot('giant'); T('fish-book-close').click()
    T('act-exit').click(); T('act-exit-yes').click(); pg.wait_for_timeout(500)
    act(pg, 'garden'); pg.wait_for_timeout(900); shot('garden'); T('garden-green').click(); pg.wait_for_timeout(400); shot('green'); T('green-tab-cross').click(); T('gh-take').click(); pg.wait_for_timeout(500); shot('flower'); ok(T('gh-got').count() == 1, 'the crossed flower opens'); pg.locator('[data-testid=gh-got] button').click(); pg.wait_for_timeout(300)
    pg.locator('[data-testid^="gh-p-h_"]').nth(0).click(); pg.locator('[data-testid^="gh-p-h_"]').nth(1).click(); shot('cross'); T('gh-go').click(); pg.wait_for_timeout(300); ok(T('gh-go').count() == 0, 'a new cross grows'); T('green-tab-bag').click(); pg.wait_for_timeout(200); shot('bag'); T('green-close').click(); T('garden-openbook').click(); pg.wait_for_timeout(300); shot('herbbook'); T('herb-book-p-uncommon').click(); T('herb-book-i-' + herbs[18]).click(); pg.wait_for_timeout(200); shot('herbpage')
    over = pg.evaluate('document.documentElement.scrollWidth - innerWidth'); ok(over <= 0, 'no sideways overflow'); ok(not errs, f'no page errors {errs[:3]}'); print('FAILS', len(bad)); b.close(); sys.exit(1 if bad else 0)
