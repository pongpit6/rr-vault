import sys, json, os, shutil; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].pop('camps', None); data['farm']['campLast'] = {}
app.data = data
frames = f'/tmp/act/fr_x{tag}'; shutil.rmtree(frames, ignore_errors=True); os.makedirs(frames); k=[0]
def shot(pg, name=None):
    pg.screenshot(path=f'{frames}/{k[0]:04d}.png'); k[0]+=1
    if name: pg.screenshot(path=f'/tmp/act/trail_{tag}_{name}.png')
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H)
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
    pg.evaluate("localStorage.setItem('vault:act','trail')")
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    pg.locator('[data-testid=game-tile-trail]').click(); pg.wait_for_timeout(900); shot(pg, 'preview')
    pg.keyboard.press('Enter'); pg.wait_for_timeout(600); shot(pg, 'started')
    # walk to the first reachable node via the list, confirm, then inspect if possible
    go = pg.locator('[data-testid^=tr-go-]').first; go.click(); pg.wait_for_timeout(150); shot(pg, 'ask')
    pg.locator('[data-testid=tr-ask-yes]').click()
    for i in range(3): pg.wait_for_timeout(130); shot(pg, 'walk' if i == 1 else None)
    if pg.locator('[data-testid=tr-inspect]').is_enabled():
        pg.keyboard.press('KeyI'); pg.wait_for_timeout(400)
        if pg.locator('[data-testid=trail-search]').count():
            # search by lantern: move the light onto the mark, then tap it
            sc = pg.locator('[data-testid=search-scene]').bounding_box(); m = pg.locator('[data-testid=search-mark][data-ok="1"]')
            x = sc['x'] + sc['width'] * float(m.get_attribute('data-x')) / 100; y = sc['y'] + sc['height'] * float(m.get_attribute('data-y')) / 100
            pg.mouse.move(x - 60, y - 40); pg.wait_for_timeout(150); pg.mouse.move(x, y, steps=6); pg.wait_for_timeout(200); pg.screenshot(path=f'/tmp/act/trail_{tag}_search.png')
            pg.mouse.click(x, y); pg.wait_for_timeout(300); print('search', pg.locator('[data-testid=search-end]').inner_text().replace('\n', ' ')); pg.wait_for_timeout(1100)
    else:
        go = pg.locator('[data-testid^=tr-go-]').nth(1); go.click(); pg.locator('[data-testid=tr-ask-yes]').click()
    pg.wait_for_timeout(500); shot(pg, 'after')
    print(tag, pg.locator('[data-testid=tr-notebook]').inner_text().replace('\n', ' | ')[:160], '| AP', pg.locator('[data-testid=tr-ap]').inner_text() if pg.locator('[data-testid=tr-ap]').count() else '-', errs[:3])
    # leak check: no node carries the answer
    html = pg.locator('[data-testid=act-scene]').inner_html()
    print('leak-scan', 'target' in html or 'answer' in html)
    pg.locator('[data-testid=act-tab-howto]').click(); pg.wait_for_timeout(150); shot(pg, 'howto')
    b.close()
