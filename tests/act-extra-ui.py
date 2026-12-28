import sys, json, time; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].pop('camps', None); data['farm']['campLast'] = {}
data['farm']['merchant'] = {'xp': 30000}
app.data = data
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H)
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    act(pg, 'merchant'); pg.wait_for_timeout(800)
    for i in range(3):
        pg.locator(f'[data-testid=mk-buyer-{i}]').click(); pg.wait_for_timeout(120)
        opts = pg.locator('[data-testid^=mk-pick-]')
        if opts.count() >= 2:
            opts.nth(1).click(); pg.wait_for_timeout(80); break
    pg.locator('[data-testid=mk-picks]').scroll_into_view_if_needed(); pg.screenshot(path=f'/tmp/act/extra_{tag}_multi.png')
    print(tag, 'picks:', pg.locator('[data-testid=mk-picks]').inner_text().replace('\n', ' | ')[-140:])
    if pg.locator('[data-testid=mk-start]').is_enabled(): pg.locator('[data-testid=mk-start]').click(); pg.wait_for_timeout(300)
    print(tag, 'deal:', pg.locator('[data-testid=mk-deal]').inner_text().split('\n')[0][:160] if pg.locator('[data-testid=mk-deal]').count() else 'none', errs[:3])
    pg.screenshot(path=f'/tmp/act/extra_{tag}_deal.png')
    b.close()
