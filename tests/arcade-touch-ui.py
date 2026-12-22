"""One thumb, for real: every arcade game's lesson is finished with the gestures it asks for (tap, hold, drag, flick, card),
then a few seconds of the real round are played by thumb. python3 tests/arcade-touch-ui.py [games]"""
import sys, os, time
from playwright.sync_api import sync_playwright
games = (sys.argv[1] if len(sys.argv) > 1 else 'siege,boss,duel,dungeon,forge,garden,caravan,shop,angler').split(','); W, H, bad = 390, 844, []; os.makedirs('/tmp/act', exist_ok=True)
def ok(c, m): print('ok  ' if c else 'FAIL', m); (None if c else bad.append(m))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); c = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True)
    for g in games:
        pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); m = pg.mouse
        pg.goto(f'http://127.0.0.1:4173/tests/arcade-preview.html?g={g}', timeout=90000); pg.wait_for_selector('[data-testid=arc-intro]', timeout=60000); pg.wait_for_timeout(400); pg.evaluate('window.__arcDebug=1')
        def phase(): return pg.get_attribute('[data-testid=arcade]', 'data-phase')
        def swipe(x, y, dx, dy, end=60):
            m.move(x, y); m.down()
            for i in range(1, 6): m.move(x + dx * i / 5, y + dy * i / 5); pg.wait_for_timeout(8)
            pg.wait_for_timeout(end); m.up()
        pg.click('[data-testid=arc-start]'); pg.wait_for_timeout(400); ok(phase() == 'teach', f'{g}: the first round is a lesson'); seen = []
        t0 = time.time()
        while time.time() - t0 < 60:
            now = pg.evaluate("(() => { const e = document.querySelector('[data-testid=arc-teach]'); return e && [e.dataset.step, e.dataset.ok] })()")
            if not now: break
            step, done = now[0], now[1] == '1'
            if step not in seen: seen.append(step); pg.screenshot(path=f'/tmp/act/touch_{g}_{step}.png')
            if done: pg.wait_for_timeout(250); continue
            h = pg.evaluate('window.__arcHand'); card = pg.locator('.arc-cards[data-hint="1"] button')
            if card.count():
                q = card.first.bounding_box(); m.move(q['x'] + 20, q['y'] + 20); m.down(); m.move(200, 560); m.move(200, 260); pg.wait_for_timeout(60); m.up(); pg.wait_for_timeout(200); continue
            if not h or not h.get('g'): pg.wait_for_timeout(30); continue
            x, y, k = min(370, max(20, h['x'])), min(820, h['y']), h['g']
            if k == 'tap': m.move(x, y); m.down(); pg.wait_for_timeout(45); m.up(); pg.wait_for_timeout(130 if g in ('forge', 'boss') else 300)
            elif k == 'hold': m.move(x, y); m.down(); pg.wait_for_timeout(1500); m.up(); pg.wait_for_timeout(500 if g == 'angler' else 150)
            elif k == 'drag': m.move(60, y); m.down(); [(m.move(60 + i * 14, y), pg.wait_for_timeout(45)) for i in range(20)]; m.up(); pg.wait_for_timeout(200)
            elif k == 'up': swipe(x, y, 0, -130); pg.wait_for_timeout(200)
            elif k == 'side': swipe(x, y, 130, 0); pg.wait_for_timeout(200)
        ok(phase() in ('count', 'play'), f'{g}: every step of the lesson can be done by thumb (reached {seen}, {phase()})'); pg.wait_for_timeout(2600); ok(phase() == 'play', f'{g}: the real round starts after it')
        for i in range(10): # play a little: flicks, taps and holds all over the screen break nothing
            swipe(120 + i * 15, 600, [0, 120, -90, 0][i % 4], [-120, 0, 0, 110][i % 4]); m.click(60 + i * 30, 350 + i * 25); pg.wait_for_timeout(90)
        ok(not errs, f'{g}: no page errors {errs[:2]}'); ok(pg.evaluate("localStorage.getItem('arc:taught:%s')" % g) == '1', f'{g}: the lesson is shown once'); pg.close()
    print('FAILS', len(bad)); b.close(); sys.exit(1 if bad else 0)
