"""Every new game by touch on a phone: opened from the hall, ten seconds of taps, holds, drags and flicks, a pause and a way out; nothing breaks
and the game answers the finger. python3 tests/play-touch-ui.py [W H]"""
import sys, json; sys.path.insert(0, '/tmp/pw')
import app
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act, stages, home  # noqa
from playwright.sync_api import sync_playwright
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 844); bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m); (None if c else bad.append(m))
app.data = json.load(open('/tmp/fx/rpg.json'))
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); cd = pg.context.new_cdp_session(pg); cd.send('Emulation.setTouchEmulationEnabled', {'enabled': True}); T = lambda x: pg.locator(f'[data-testid="{x}"]')
    t = lambda k, *q: cd.send('Input.dispatchTouchEvent', {'type': k, 'touchPoints': [{'x': x, 'y': y} for x, y in q]})
    def swipe(x, y, dx, dy, hold=30):
        t('touchStart', (x, y))
        for i in range(1, 6): t('touchMove', (x + dx * i / 5, y + dy * i / 5)); pg.wait_for_timeout(12)
        pg.wait_for_timeout(hold); t('touchEnd')
    app.goto(pg, 'play', 'all'); T('rpg-tab-play').click(); pg.wait_for_timeout(500); pg.wait_for_timeout(900)
    for g in ('ride', 'delve', 'fort', 'brawl', 'blade', 'fling', 'pot'):
        stages(pg, g); T('bn-play').click(); pg.wait_for_selector('[data-testid=play] canvas'); pg.wait_for_timeout(900); a = pg.evaluate('JSON.stringify({...__run().s, t: 0})')
        for i in range(26):
            if pg.locator('[data-testid=pl-over]').count(): break
            if pg.locator('.pl-gift').count(): pg.wait_for_timeout(400); pg.locator('.pl-gift').first.click(); pg.wait_for_timeout(200)
            swipe(80 + (i * 53) % (W - 160), H * (0.35 + 0.1 * (i % 5)), [0, 110, -90, 0, 60][i % 5], [-110, 0, 20, 100, -60][i % 5], [30, 30, 500, 30, 30][i % 5]); t('touchStart', (W * (0.2 + 0.15 * (i % 5)), H * 0.92)); pg.wait_for_timeout(50); t('touchEnd'); pg.wait_for_timeout(120)
        pg.screenshot(path=f'/tmp/act/pt_{g}.png'); ok(pg.evaluate('JSON.stringify({...__run().s, t: 0})') != a and not errs, f'{g}: answers the finger, no page errors {errs[:2]}')
        for _ in range(14): # whatever is on the screen: the end card, a gift, a fork, or the run itself
            if not pg.locator('[data-testid=play]').count(): break
            for k in ('pl-done', 'pl-quit'):
                if T(k).count(): T(k).first.click(); break
            else:
                if pg.locator('.pl-gift').count(): pg.wait_for_timeout(400); pg.locator('.pl-gift').first.click()
                else: pg.keyboard.press('Escape')
            pg.wait_for_timeout(450)
        pg.wait_for_timeout(500); ok(pg.locator('[data-testid=play]').count() == 0, f'{g}: a way out'); home(pg, g)
    print('FAILS', len(bad)); b.close(); sys.exit(1 if bad else 0)
