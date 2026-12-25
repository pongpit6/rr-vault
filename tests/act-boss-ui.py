import sys, json, os, shutil, time; sys.path.insert(0, '/tmp/pw')
import app
import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__))))
from arcade_bot import play
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].pop('camps', None); data['farm']['campLast'] = {}
app.data = data
frames = f'/tmp/act/fr_b{tag}'; shutil.rmtree(frames, ignore_errors=True); os.makedirs(frames); k=[0]
def shot(pg, name=None):
    pg.screenshot(path=f'{frames}/{k[0]:04d}.png'); k[0]+=1
    if name: pg.screenshot(path=f'/tmp/act/boss_{tag}_{name}.png')
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H)
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
    pg.evaluate("localStorage.setItem('vault:act','boss')")
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    act(pg, 'boss'); pg.wait_for_timeout(900); shot(pg, 'preview')
    pg.keyboard.press('Enter'); pg.wait_for_timeout(600); shot(pg, 'started')
    pg.keyboard.press('Digit7'); pg.locator('[data-testid=bs-act-volley]').click(); pg.locator('[data-testid=bs-act-strike]').click(); pg.wait_for_timeout(200); shot(pg, 'queued')
    print('pv', pg.locator('[data-testid=bs-preview]').inner_text())
    pg.locator('[data-testid=bs-go]').click(); pg.wait_for_timeout(300)
    miss = len(sys.argv) > 4 and sys.argv[4] == 'skip'
    play(pg, f'boss_{tag}', skip=miss)
    for i in range(10): pg.wait_for_timeout(160); shot(pg, 'act' if i == 2 else 'dmg' if i == 7 else None)
    pg.wait_for_timeout(900); shot(pg, 'result')
    print(tag, pg.locator('[data-testid=act-result]').inner_text().replace('\n', ' / ')[:300], errs[:3])
    pg.locator('[data-testid=bs-ok]').click(); pg.wait_for_timeout(200); shot(pg, 'done')
    pg.locator('[data-testid=act-tab-collection]').click(); pg.wait_for_timeout(200); shot(pg, 'book')
    b.close()
