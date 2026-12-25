import sys, json, os; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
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
    act(pg, 'merchant'); pg.wait_for_timeout(900); pg.screenshot(path=f'/tmp/act/merch_{tag}_market.png')
    # pick the first buyer that has stock
    started = False
    for i in range(3):
        pg.locator(f'[data-testid=mk-buyer-{i}]').click(); pg.wait_for_timeout(150)
        if pg.locator('[data-testid=mk-start]').is_enabled(): pg.locator('[data-testid=mk-start]').click(); started = True; break
    pg.wait_for_timeout(300); pg.screenshot(path=f'/tmp/act/merch_{tag}_deal.png')
    if started:
        pg.keyboard.press('Digit1'); pg.wait_for_timeout(500)
        # the offer opens "read the buyer": a bot locks the price while the face still smiles (😄/🙂)
        pg.wait_for_selector('[data-testid=haggle]'); pg.screenshot(path=f'/tmp/act/merch_{tag}_haggle.png')
        got = pg.evaluate('''() => new Promise((res) => { let best = null; const t0 = Date.now(); const iv = setInterval(() => {
          const m = document.querySelector('[data-testid=haggle-face]')?.dataset.mood, p = +document.querySelector('[data-testid=haggle-price]')?.textContent.replace(/[^0-9]/g, '')
          if ((m === 'ok' && Date.now() - t0 > 400) || (m === 'glad' && Date.now() - t0 > 1600)) { clearInterval(iv); document.querySelector('[data-testid=haggle-go]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); res([m, p]) }
          if (Date.now() - t0 > 6000) { clearInterval(iv); document.querySelector('[data-testid=haggle-close]').click(); res(['timeout', p]) }
        }, 10) })''')
        print('haggle', got); pg.wait_for_timeout(900); pg.screenshot(path=f'/tmp/act/merch_{tag}_after1.png')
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
