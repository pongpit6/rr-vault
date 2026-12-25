"""The two free-play cabinets: lobby, hands-on lesson with real touches, a bot round, the record and its stars, the weekly mark.
python3 tests/cabinet-ui.py W H"""
import sys, json, os; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
W, H = int(sys.argv[1]), int(sys.argv[2]); os.makedirs('/tmp/act', exist_ok=True); bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m, flush=True); (None if c else bad.append(m))
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]'); shot = lambda n: pg.screenshot(path=f'/tmp/act/cab_{W}_{n}.png')
    fiat0 = None
    for g in ('sky', 'pinball'):
        app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]:visible').first.click(); pg.wait_for_timeout(500); pg.wait_for_timeout(500); act(pg, g); pg.wait_for_timeout(900); shot(f'{g}_lobby'); ok(T(f'stage-{g}').count() == 1, f'{g}: its page opens')
        T('bn-free').click(); pg.wait_for_timeout(500); shot(f'{g}_intro'); T('arc-start').click(); pg.wait_for_timeout(500); ok(T('arc-teach').count() == 1, f'{g}: the first round teaches')
        m = pg.mouse; box = T('arc-canvas').bounding_box(); X = lambda x: box['x'] + box['width'] * x; Y = lambda y: box['y'] + box['height'] * y; step = lambda: pg.evaluate("+(document.querySelector('[data-testid=arc-teach]')?.dataset.step ?? 99)")
        def until(n, act, tries=30):
            for _ in range(tries):
                if step() > n: return True
                if pg.evaluate("document.querySelector('[data-testid=arc-teach]')?.dataset.ok") == '0': act()
                pg.wait_for_timeout(260)
            return step() > n
        def drag(dx):
            dx *= min(1, 460 / W)
            m.move(X(.5), Y(.7)); m.down(); [(m.move(X(.5 + dx * i / 8), Y(.7)), pg.wait_for_timeout(25)) for i in range(9)]; pg.wait_for_timeout(120); m.up()
        if g == 'sky':
            ok(until(0, lambda: drag(.3)), 'drag steers'); ok(until(1, lambda: (drag(-.25), pg.wait_for_timeout(300), drag(.25), pg.wait_for_timeout(300)), 40), 'a charm is caught'); ok(until(2, lambda: (lambda q: (m.move(q['x']+q['width']/2, q['y']+q['height']/2), m.down(), pg.wait_for_timeout(60), m.up()))(T('arc-b-e').bounding_box())), 'the storm button')
            def press(k, ms): q = T(f'arc-b-{k}').bounding_box(); m.move(q['x'] + q['width'] / 2, q['y'] + q['height'] / 2); m.down(); pg.wait_for_timeout(ms); m.up()
            ok(until(3, lambda: press('f', 500)), 'holding the focus'); ok(until(4, lambda: press('b', 60)), 'a bomb')
        else:
            def hold(x): m.move(X(x), Y(.8)); m.down(); pg.wait_for_timeout(450); m.up()
            ok(until(0, lambda: hold(.5)), 'hold and let go shoots'); ok(until(1, lambda: hold(.2)), 'left half = left flipper'); ok(until(2, lambda: hold(.8)), 'right half = right flipper')
            def flick(): m.move(X(.3), Y(.5)); m.down(); [(m.move(X(.3 + .05 * i), Y(.5)), pg.wait_for_timeout(12)) for i in range(9)]; m.up()
            ok(until(3, flick), 'a flick shakes the table')
        pg.wait_for_timeout(2600); ok(T('arcade').get_attribute('data-phase') == 'play', 'then the real round begins')
        pg.evaluate("window.__arcAuto={skill:.8,speed:1}"); 
        for i in range(4): pg.wait_for_timeout(5200 if g == 'sky' else 3000); shot(f'{g}_play{i}'); pg.evaluate("window.__arcAuto={skill:.8,speed:12}"); pg.wait_for_timeout(1500); pg.evaluate("window.__arcAuto={skill:.8,speed:1}") 
        pg.evaluate("window.__arcAuto={skill:.4,speed:25}"); pg.wait_for_selector('[data-testid=arc-end]', timeout=120000); pg.wait_for_timeout(400); shot(f'{g}_end'); pg.evaluate('delete window.__arcAuto'); print('   ', T('arc-end').inner_text().replace(chr(10), ' ')); T('arc-done').click(); pg.wait_for_timeout(700)
        tx = T('bn-free').inner_text(); print('   ', tx.replace(chr(10), ' ')); ok('สถิติ' in tx and any(c in '123456789' for c in tx), f'{g}: record kept'); shot(f'{g}_after')
        if g == 'pinball': T('pin-one').click(); ok(T('pin-one').get_attribute('aria-pressed') == 'true', 'one-finger switch')
        T('hall-close').click(); pg.wait_for_timeout(500)
    over = pg.evaluate('document.documentElement.scrollWidth - innerWidth'); ok(over <= 0, f'no overflow {over}'); ok(not errs, f'no page errors {errs[:3]}'); print('FAILS', len(bad)); b.close(); sys.exit(1 if bad else 0)
