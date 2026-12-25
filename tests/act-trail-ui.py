import sys, json, os, shutil; sys.path.insert(0, '/tmp/pw')
import app
import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__))))
from arcade_bot import play
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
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
    act(pg, 'trail'); pg.wait_for_timeout(900); shot(pg, 'preview')
    pg.keyboard.press('Enter'); pg.wait_for_timeout(600); shot(pg, 'started')
    # walk to the first reachable node via the list, confirm, then inspect if possible
    go = pg.locator('[data-testid^=tr-go-]').first; go.click(); pg.wait_for_timeout(150); shot(pg, 'ask')
    pg.locator('[data-testid=tr-ask-yes]').click()
    for i in range(3): pg.wait_for_timeout(130); shot(pg, 'walk' if i == 1 else None)
    if pg.locator('[data-testid=tr-inspect]').is_enabled():
        pg.keyboard.press('KeyI'); pg.wait_for_timeout(400)
        play(pg, f'trail_{tag}')
    else:
        go = pg.locator('[data-testid^=tr-go-]').nth(1); go.click(); pg.locator('[data-testid=tr-ask-yes]').click()
    pg.wait_for_timeout(500); shot(pg, 'after')
    print(tag, pg.locator('[data-testid=tr-notebook]').inner_text().replace('\n', ' | ')[:160], '| AP', pg.locator('[data-testid=tr-ap]').inner_text() if pg.locator('[data-testid=tr-ap]').count() else '-', errs[:3])
    # leak check: no node carries the answer
    html = pg.locator('[data-testid=act-scene]').inner_html()
    print('leak-scan', 'target' in html or 'answer' in html)
    pg.locator('[data-testid=act-tab-howto]').click(); pg.wait_for_timeout(150); shot(pg, 'howto')
    b.close()
