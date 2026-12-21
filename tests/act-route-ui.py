import sys, json; sys.path.insert(0, '/tmp/pw'); W=int(sys.argv[1]); H=int(sys.argv[2]); LENS=len(sys.argv)>3; sys.argv=sys.argv[:1]
from playwright.sync_api import sync_playwright
import app
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].pop('missions', None); app.data = data
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H)
    pg.evaluate("localStorage.setItem('vault:act','board')")
    if LENS:
        app.goto(pg, 'adv', 'hunt', 1500); pg.locator('[data-testid=lens-chip]').first.click(); pg.wait_for_timeout(500); pg.locator('[data-testid=lens-lang-ja]').click(); pg.wait_for_timeout(500); pg.keyboard.press('Escape'); pg.wait_for_timeout(800)
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    pg.locator('[data-testid=game-tile-board]').click(); pg.wait_for_timeout(900)
    cs = pg.locator('[data-testid^=gb-c-]'); print('contracts', cs.count())
    for i in range(cs.count()):
        cs.nth(i).click(); pg.wait_for_timeout(250)
        if pg.locator('[data-testid^=gb-agent-]').count(): pg.locator('[data-testid^=gb-agent-]').first.click(); pg.wait_for_timeout(150)
        if pg.locator('[data-testid=gb-send]').is_enabled(): break
    print('send enabled', pg.locator('[data-testid=gb-send]').is_enabled())
    pg.locator('[data-testid=gb-send]').click(); pg.wait_for_timeout(500)
    print('call', pg.locator('.forge-call').inner_text() if pg.locator('.forge-call').count() else '-'); print('route', pg.locator('[data-testid=route-draw]').count(), 'lanes', pg.locator('[data-testid^=gb-ms-]').count()); pg.screenshot(path='/tmp/lc/route_dbg.png')
    mp = pg.locator('[data-testid=route-map]').bounding_box(); wps = pg.locator('[data-testid=route-wp]')
    pts = sorted([(int(wps.nth(i).get_attribute('data-order')), float(wps.nth(i).get_attribute('data-x')), float(wps.nth(i).get_attribute('data-y'))) for i in range(wps.count())])
    pg.mouse.move(mp['x'] + 8, mp['y'] + mp['height'] / 2); pg.mouse.down()
    for o, x, y in pts: pg.mouse.move(mp['x'] + mp['width'] * x / 100, mp['y'] + mp['height'] * y / 100, steps=8); pg.wait_for_timeout(60)
    pg.screenshot(path=f'/tmp/lc/route_{W}{"_lens" if LENS else ""}.png'); pg.mouse.up(); pg.wait_for_timeout(300)
    print('end', pg.locator('[data-testid=route-end]').inner_text().replace('\n', ' ') if pg.locator('[data-testid=route-end]').count() else 'none'); pg.wait_for_timeout(1300)
    print('lanes', pg.locator('[data-testid^=gb-ms-]').count(), errs[:3]); b.close()
