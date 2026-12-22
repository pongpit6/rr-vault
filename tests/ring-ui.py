"""สังเวียนมอน on a real page: starting, feeding, habits, inviting, a lesson with touches, an arena won by the bot, tower and ladder.
python3 tests/ring-ui.py W H"""
import sys, json, os; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
W, H = int(sys.argv[1]), int(sys.argv[2]); os.makedirs('/tmp/act', exist_ok=True); bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m, flush=True); (None if c else bad.append(m))
d = json.load(open('/tmp/fx/rpg.json')); f = d['farm']; f.pop('ring', None); f['dex'] = {**(f.get('dex') or {}), 'boar': 40, 'bee': 25, 'wolf': 12, 'king_slime': 9, 'crow': 3}; f['bag'] = {**(f.get('bag') or {}), 'herb': 30, 'wood': 10, 'fiber': 5}; app.data = d
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]'); shot = lambda n: pg.screenshot(path=f'/tmp/act/ring_{W}_{n}.png'); w = lambda n: pg.wait_for_timeout(n)
    farm = lambda: pg.evaluate("()=>new Promise(r=>{const q=indexedDB.open('keyval-store');q.onsuccess=()=>{const g=q.result.transaction('keyval').objectStore('keyval').get('vault:items');g.onsuccess=()=>r(g.result.rpg.data.farm)}})")
    app.goto(pg, 'play', 'games'); pg.locator('[data-testid=rpg-tab-play]:visible').first.click(); w(500); T('rpg-sub-play-games').click(); w(500); fiat = pg.locator('.lq-pill').first.inner_text(); T('game-tile-ring').click(); w(1500); shot('start'); T('rg-begin').click(); w(900)
    ok(T('rg-slot-0').count() == 1 and pg.locator('.rg-ranch button').count() == 3, 'three starters live here')
    T('rg-mon-slime_g').click(); w(400); shot('mon'); n0 = farm()['bag']['herb']; T('rg-food-herb').click(); w(900); r = farm(); ok(r['bag']['herb'] == n0 - 1 and r['ring']['own']['slime_g']['xp'] > 0, 'a meal uses one herb and gives EXP')
    for _ in range(4): T('rg-food-herb').click(); w(250)
    w(700); ok(T('rg-food-herb').count() == 0, 'five meals a day'); pg.keyboard.press('Escape'); w(300)
    T('rg-tab-invite').click(); w(400); shot('invite'); ok(T('rg-ask-boar').count() == 1 and T('rg-ask-crow').count() == 0, 'only kinds beaten often enough'); T('rg-ask-boar').click(); w(900); ok('boar' in farm()['ring']['team'], 'an invited one joins the free place')
    T('rg-tab-team').click(); w(500); shot('team'); T('rg-tab-arena').click(); w(500); shot('arena'); ok(T('rg-stage-1').is_disabled(), 'the next stage waits'); T('rg-stage-0').click(); w(400); shot('versus'); T('rg-go').click(); w(600)
    T('arc-start').click(); w(600); ok(T('arc-teach').count() == 1, 'the first fight teaches'); m = pg.mouse; box = T('arc-canvas').bounding_box(); up = box['height'] > box['width']; X = box['x'] + box['width'] * (.21 if up else .28); Y = lambda l: box['y'] + box['height'] * ((.2 + .62 / 3 * (l + .5)) if up else (.2 + .66 / 3 * (l + .5))); step = lambda: int(T('arc-teach').get_attribute('data-step')) if T('arc-teach').count() else 99
    def until(k, act):
        for _ in range(40):
            if step() > k: return True
            if T('arc-teach').count() and T('arc-teach').get_attribute('data-ok') == '0': act()
            w(240)
        return step() > k
    def tap(l): m.move(X, Y(l)); m.down(); w(50); m.up()
    ok(until(0, lambda: tap(1)), 'a tap uses the skill')
    def drag(): m.move(X, Y(0)); m.down(); [(m.move(X, Y(0) + (Y(1) - Y(0)) * i / 6), w(25)) for i in range(7)]; m.up()
    ok(until(1, drag), 'a drag trades lanes'); shot('teach'); ok(until(2, lambda: tap(1)), 'a tap on the red ring guards')
    w(2600); pg.evaluate("window.__arcAuto={skill:.9,speed:1}"); w(6000); shot('fight0'); w(3500); shot('fight1'); pg.evaluate("window.__arcAuto={skill:1,speed:20}"); pg.wait_for_selector('[data-testid=arc-end]', timeout=60000); w(300); shot('end'); q = float(T('arc-end').get_attribute('data-q')); T('arc-done').click(); w(1400); shot('reward'); r = farm()['ring']; print('   q', q, r['arena'], {k: v['xp'] for k, v in r['own'].items()}); ok((q > .6) == bool(r['arena'].get('meadow')), 'the arena keeps the result'); pg.keyboard.press('Escape') if T('ring').count() == 0 else None
    w(1500); T('rg-tab-tower').click(); w(400); shot('tower'); T('rg-climb').click(); w(300); T('rg-go').click(); w(400); T('arc-start').click(); pg.evaluate("window.__arcAuto={skill:1,speed:20}"); pg.wait_for_selector('[data-testid=arc-end]', timeout=60000); T('arc-done').click(); w(1200); ok('tower' in farm()['ring'], 'tower floor recorded')
    w(1200); T('rg-tab-ladder').click(); w(400); shot('ladder'); ok(pg.locator('[data-st=now]').count() == 1, 'one rival waits')
    pg.evaluate('delete window.__arcAuto'); over = pg.evaluate("(()=>{const m=document.querySelector('.rg-main');return m.scrollWidth-m.clientWidth})()"); ok(over <= 0, f'no overflow {over}'); T('ring-close').click(); w(600); ok(pg.locator('.lq-pill').first.inner_text() == fiat, 'no FIAT came out of it'); ok(not errs, f'no page errors {errs[:3]}'); print('FAILS', len(bad)); b.close(); sys.exit(1 if bad else 0)
