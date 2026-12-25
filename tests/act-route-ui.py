import sys, json; sys.path.insert(0, '/tmp/pw'); W=int(sys.argv[1]); H=int(sys.argv[2]); LENS=len(sys.argv)>3; sys.argv=sys.argv[:1]
from playwright.sync_api import sync_playwright
import app
import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__))))
from arcade_bot import play
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].pop('missions', None); app.data = data
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H)
    pg.evaluate("localStorage.setItem('vault:act','board')")
    if LENS:
        app.goto(pg, 'adv', 'hunt', 1500); pg.locator('[data-testid=lens-chip]').first.click(); pg.wait_for_timeout(500); pg.locator('[data-testid=lens-lang-ja]').click(); pg.wait_for_timeout(500); pg.keyboard.press('Escape'); pg.wait_for_timeout(800)
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    act(pg, 'board'); pg.wait_for_timeout(900)
    cs = pg.locator('[data-testid^=gb-c-]'); print('contracts', cs.count())
    for i in range(cs.count()):
        cs.nth(i).click(); pg.wait_for_timeout(250)
        if pg.locator('[data-testid^=gb-agent-]').count(): pg.locator('[data-testid^=gb-agent-]').first.click(); pg.wait_for_timeout(150)
        if pg.locator('[data-testid=gb-send]').is_enabled(): break
    print('send enabled', pg.locator('[data-testid=gb-send]').is_enabled())
    pg.locator('[data-testid=gb-ride]').click(); pg.wait_for_timeout(500)
    play(pg, f'board_{W}')
    print('lanes', pg.locator('[data-testid^=gb-ms-]').count(), errs[:3]); b.close()
