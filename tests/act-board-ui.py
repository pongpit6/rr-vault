import sys, json, os; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].pop('camps', None); data['farm']['missions'] = {}
data['farm']['act'] = {'runs': {'board': {'n': 9, 'missions': json.load(open('/tmp/fx/board_ms.json'))}}}
app.data = data
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H)
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
    pg.evaluate("localStorage.setItem('vault:act','board')")
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    act(pg, 'board'); pg.wait_for_timeout(900); pg.screenshot(path=f'/tmp/act/board_{tag}_alerts.png')
    pg.locator('[data-testid=gb-alerts] button').first.click(); pg.wait_for_timeout(200)
    ev = pg.locator('[data-testid=gb-event]')
    print('event', ev.inner_text().replace('\n', ' | ')[:200] if ev.count() else 'none')
    pg.screenshot(path=f'/tmp/act/board_{tag}_event.png')
    if ev.count(): pg.locator('[data-testid=gb-opt-kit]').first.click() if pg.locator('[data-testid=gb-opt-kit]').count() else pg.locator('[data-testid=gb-opt-safe]').first.click()
    pg.wait_for_timeout(300)
    cl = pg.locator('[data-testid^=gb-claim-]').first; cl.click(); pg.wait_for_timeout(500); pg.screenshot(path=f'/tmp/act/board_{tag}_result.png')
    print(tag, pg.locator('[data-testid=act-result]').inner_text().replace('\n', ' / ')[:240], errs[:3])
    b.close()
