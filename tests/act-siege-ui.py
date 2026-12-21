import sys, json, os, shutil, time; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
mode = sys.argv[4] if len(sys.argv) > 4 else 'play'
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].pop('camps', None); data['farm']['campLast'] = {}
if mode == 'claim':
    day = lambda ms: time.strftime('%Y-%m-%d', time.gmtime((ms + 7*3600000)/1000))
    data['farm']['act'] = {'runs': {'siege': {'run': {'v':3,'seed':'siege:v3:x','week':'2026-12-14','camp':'goblin','diff':'normal','rot':0,'mirror':0,'tr':{},'um':{},'shadow':False,'mons':None}, 'actions': [], 'startDay': day(time.time()*1000 - 5*86400000), 'period': 'w', 'id': 'siege_demo'}}}
app.data = data
frames = f'/tmp/act/fr_s{tag}'; shutil.rmtree(frames, ignore_errors=True); os.makedirs(frames); k=[0]
def shot(pg, name=None):
    pg.screenshot(path=f'{frames}/{k[0]:04d}.png'); k[0]+=1
    if name: pg.screenshot(path=f'/tmp/act/siege_{tag}_{name}.png')
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H)
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
    pg.evaluate("localStorage.setItem('vault:act','siege')")
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    pg.locator('[data-testid=game-tile-siege]').click(); pg.wait_for_timeout(900); shot(pg, 'preview')
    if mode == 'claim':
        pg.locator('[data-testid=sg-claim]').click(); pg.wait_for_timeout(700); shot(pg, 'result')
        print(tag, pg.locator('[data-testid=act-result]').inner_text().replace('\n', ' / ')[:260], errs[:3]); b.close(); sys.exit()
    pg.locator('[data-testid=sg-diff-hard]').click(); pg.locator('[data-testid=sg-start]').click(); pg.wait_for_timeout(700); shot(pg, 'plan')
    print('pv0', [pg.locator(f'[data-testid=sg-lanepv-{l}]').inner_text() for l in range(3)])
    # move mage to centre front by tap: unit then slot; build a wall on the left via palette+lane
    pg.locator('[data-testid=sg-unit-mage]').click(); pg.locator('[data-testid=sg-slot-2]').click(); pg.wait_for_timeout(150)
    pg.keyboard.press('Digit4'); pg.keyboard.press('ArrowLeft'); pg.keyboard.press('ArrowDown')
    pg.locator('[data-testid=sg-build-wall]').click(); pg.locator('[data-testid=sg-lane-0]').click(); pg.wait_for_timeout(150); shot(pg, 'drafted')
    print('pv1', [pg.locator(f'[data-testid=sg-lanepv-{l}]').inner_text() for l in range(3)])
    pg.locator('[data-testid=sg-go1]').click()
    for i in range(8): pg.wait_for_timeout(180); shot(pg, 'clash' if i == 3 else None)
    pg.wait_for_timeout(600); shot(pg, 'mid')
    pg.locator('[data-testid=sg-em-reinforce]').click(); pg.locator('[data-testid=sg-lane-1]').click(); pg.wait_for_timeout(150); shot(pg, 'emerg')
    pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
    if pg.locator('[data-testid=siege-volley]').count():
        # the archers' volley: a bot shoots each attacker once it is a third of the way down
        shot(pg, 'volley')
        pg.evaluate('''() => new Promise((res) => { const iv = setInterval(() => { if (document.querySelector('[data-testid=volley-end]')) { clearInterval(iv); res(1) }
          document.querySelectorAll('[data-testid=volley-foe][data-ok="1"]').forEach((e) => { if (+e.dataset.y > 0.3 && !e.dataset.shot) { e.dataset.shot = 1; e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })) } }) }, 30) })''')
        print('volley', pg.locator('[data-testid=volley-end]').inner_text().replace('\n', ' ')); pg.wait_for_timeout(1400)
    pg.keyboard.press('Space'); pg.wait_for_timeout(300); shot(pg, 'wait')
    print(tag, pg.locator('[data-testid=sg-hp]').inner_text(), '|', pg.locator('[data-testid=sg-log]').inner_text(), errs[:3])
    pg.locator('[data-testid=act-tab-collection]').click(); pg.wait_for_timeout(200); shot(pg, 'book')
    b.close()
