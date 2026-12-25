import sys, json, os, shutil; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].pop('cpFight', None); data['farm']['cpTries'] = {}; data['farm']['cpuz'] = {}
app.data = data
frames = f'/tmp/act/fr_p{tag}'; shutil.rmtree(frames, ignore_errors=True); os.makedirs(frames); k=[0]
def shot(pg, name=None):
    pg.screenshot(path=f'{frames}/{k[0]:04d}.png'); k[0]+=1
    if name: pg.screenshot(path=f'/tmp/act/cp_{tag}_{name}.png')
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H)
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
    pg.evaluate("localStorage.setItem('vault:act','cp')")
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    pg.locator('[data-testid=game-tile-duel]').click(); pg.wait_for_timeout(1200)
    if not pg.locator('[data-testid=duel-puzzle]').count(): pg.locator('[data-testid^=starter-]').first.click(); pg.wait_for_timeout(1200)  # the puzzles live inside Crystal Duel
    if pg.locator('[data-testid=pack-open]').count(): pg.keyboard.press('Escape')
    pg.locator('[data-testid=duel-puzzle]').click(); pg.wait_for_timeout(900); shot(pg, 'select')
    pg.locator('[data-testid=cp-st-cp_meadow_2]').click() if pg.locator('[data-testid=cp-st-cp_meadow_2]').is_enabled() else pg.locator('[data-testid=cp-st-cp_meadow_0]').click()
    sid = 'cp_meadow_2' if pg.locator('[data-testid=cp-st-cp_meadow_2]').is_enabled() else 'cp_meadow_0'
    pg.locator('[data-testid=cp-start]').click(); pg.wait_for_timeout(500); shot(pg, 'fight')
    plan = [['X', 'M', 'S'], ['A', 'S']] if sid == 'cp_meadow_2' else [['A', 'S']]
    for t, cards in enumerate(plan):
        for c in cards: pg.locator(f'[data-testid=cp-card-{c}]').click(); pg.wait_for_timeout(80)
        shot(pg, f'queue{t}')
        pg.keyboard.press('Enter'); pg.wait_for_timeout(400); shot(pg)
    pg.wait_for_timeout(2600); shot(pg, 'result')
    print(tag, sid, pg.locator('[data-testid=act-result]').inner_text().replace('\n', ' / ')[:200] if pg.locator('[data-testid=act-result]').count() else 'no result', errs[:3])
    b.close()
