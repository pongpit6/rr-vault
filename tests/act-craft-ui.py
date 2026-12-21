import sys, json, os, shutil, time; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
inject = len(sys.argv) > 4
data = json.load(open('/tmp/fx/rpg.json'))
data['farm'].pop('camps', None); data['farm']['campLast'] = {}
if inject:
    day = lambda ms: time.strftime('%Y-%m-%d', time.gmtime((ms + 7*3600000)/1000))
    start = day(time.time()*1000 - 4*86400000)
    data['farm']['act'] = {'runs': {'craft': {'run': {'v':3,'seed':'craft:v3:demo:0','order':'sword','client':'standard','days':3,'apDay':2,'maxD':8,'startD':6,'tr':{'hammer':0,'forge':0,'polish':0,'precision':0},'famRank':0}, 'actions': [{'d':0,'cmd':'shape','timing':'perfect'},{'d':0,'cmd':'heat'},{'d':1,'cmd':'shape'},{'d':1,'cmd':'heat'},{'d':2,'cmd':'quench'},{'d':2,'cmd':'polish'}], 'startDay': start, 'period': 'w', 'id': 'craft_demo'}}}
app.data = data
frames = f'/tmp/act/fr_c{tag}'; shutil.rmtree(frames, ignore_errors=True); os.makedirs(frames); k=[0]
def shot(pg, name=None):
    pg.screenshot(path=f'{frames}/{k[0]:04d}.png'); k[0]+=1
    if name: pg.screenshot(path=f'/tmp/act/craft_{tag}_{name}.png')
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H)
    pg.evaluate("localStorage.setItem('vault:act','craft')")
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    pg.locator('[data-testid=game-tile-craft]').click(); pg.wait_for_timeout(900); shot(pg, 'preview')
    if inject:
        pg.locator('[data-testid=craft-claim]').click(); pg.wait_for_timeout(700); shot(pg, 'result')
        print(tag, pg.locator('[data-testid=act-result]').inner_text().replace('\n', ' / ')[:300], errs[:2]); b.close(); sys.exit()
    pg.keyboard.press('Enter'); pg.wait_for_timeout(600); shot(pg, 'started')
    pg.keyboard.press('Digit2'); pg.wait_for_timeout(450); shot(pg)
    # the anvil: a bot strikes the glowing spot when the hammer ring closes
    pg.wait_for_selector('[data-testid=forge-strike]'); shot(pg, 'anvil')
    n = pg.evaluate('''() => new Promise((res) => { let n = 0, last = null; const iv = setInterval(() => {
      if (document.querySelector('[data-testid=forge-end]')) { clearInterval(iv); res(n) }
      const s = document.querySelector('[data-testid^=forge-spot-][data-ok="1"]'); if (!s) return
      const r = s.querySelector('.forge-ring'); if (!r) return
      const sc = parseFloat(r.style.transform.match(/scale\(([\d.]+)/)[1]), key = s.dataset.testid + ':' + document.querySelector('[data-testid=forge-strike] .lq-chip').textContent
      if (sc <= 0.64 && key !== last) { last = key; n++; s.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })) }
    }, 5) })''')
    shot(pg, 'timing'); print('forge strikes', n, pg.locator('[data-testid=forge-end]').inner_text().replace('\n', ' '))
    pg.wait_for_timeout(1300)
    pg.wait_for_timeout(250); shot(pg, 'struck')
    pg.locator('[data-testid=cmd-heat]').click(); pg.wait_for_timeout(100); shot(pg)
    pg.locator('[data-testid=craft-confirm]').click(); pg.wait_for_timeout(500); shot(pg, 'day1')
    print(tag, pg.locator('[data-testid=craft-gauges]').inner_text().replace('\n', ' ')[:200], '|', pg.locator('[data-testid=craft-log]').inner_text(), errs[:2])
    pg.locator('[data-testid=act-tab-upgrade]').click(); pg.wait_for_timeout(200); shot(pg, 'upgrade')
    b.close()
