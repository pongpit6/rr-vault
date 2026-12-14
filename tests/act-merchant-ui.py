import sys, json, os; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
data = json.load(open('/tmp/fx/rpg.json'))
data['farm']['merchant'] = {'xp': 30000}
bag = data['farm'].get('bag', {})
print('trophies in fixture', len([k for k in bag if k.startswith('t:')]))
app.data = data
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H)
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
    pg.evaluate("localStorage.setItem('vault:act','merchant')")
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    pg.locator('[data-testid=game-tile-merchant]').click(); pg.wait_for_timeout(900); pg.screenshot(path=f'/tmp/act/merch_{tag}_market.png')
    # pick the first buyer that has stock
    started = False
    for i in range(3):
        pg.locator(f'[data-testid=mk-buyer-{i}]').click(); pg.wait_for_timeout(150)
        if pg.locator('[data-testid=mk-start]').is_enabled(): pg.locator('[data-testid=mk-start]').click(); started = True; break
    pg.wait_for_timeout(300); pg.screenshot(path=f'/tmp/act/merch_{tag}_deal.png')
    if started:
        pg.keyboard.press('Digit1'); pg.wait_for_timeout(250); pg.screenshot(path=f'/tmp/act/merch_{tag}_after1.png')
        if pg.locator('[data-testid=mk-act-acceptCounter]').count() and pg.locator('[data-testid=mk-act-acceptCounter]').is_enabled(): pg.locator('[data-testid=mk-act-acceptCounter]').click(); pg.wait_for_timeout(250)
        pg.screenshot(path=f'/tmp/act/merch_{tag}_confirm.png')
        if pg.locator('[data-testid=mk-sell]').count(): pg.locator('[data-testid=mk-sell]').click()
        elif pg.locator('[data-testid=mk-return]').count(): pg.locator('[data-testid=mk-return]').click()
        pg.wait_for_timeout(400); print(tag, 'deal:', pg.locator('[data-testid=act-result]').inner_text().replace('\n', ' / ')[:200] if pg.locator('[data-testid=act-result]').count() else 'none')
        if pg.locator('[data-testid=mk-ok]').count(): pg.locator('[data-testid=mk-ok]').click()
    pg.locator('[data-testid=mk-tab-shop]').click(); pg.wait_for_timeout(150)
    adds = pg.locator('[data-testid=mk-shop] button:has-text("+ ")')
    for i in range(min(2, adds.count())): pg.locator('[data-testid=mk-shop] button:has-text("+ ")').first.click(); pg.wait_for_timeout(80)
    pg.screenshot(path=f'/tmp/act/merch_{tag}_shop.png')
    if pg.locator('[data-testid=mk-open]').is_enabled(): pg.locator('[data-testid=mk-open]').click(); pg.wait_for_timeout(400)
    print(tag, 'shop:', pg.locator('[data-testid=act-result]').inner_text().replace('\n', ' / ')[:200] if pg.locator('[data-testid=act-result]').count() else 'none', errs[:3])
    pg.screenshot(path=f'/tmp/act/merch_{tag}_shopres.png')
    b.close()
