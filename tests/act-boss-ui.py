import sys, json, os, shutil, time; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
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
    pg.locator('[data-testid=game-tile-boss]').click(); pg.wait_for_timeout(900); shot(pg, 'preview')
    pg.keyboard.press('Enter'); pg.wait_for_timeout(600); shot(pg, 'started')
    pg.keyboard.press('Digit7'); pg.locator('[data-testid=bs-act-volley]').click(); pg.locator('[data-testid=bs-act-strike]').click(); pg.wait_for_timeout(200); shot(pg, 'queued')
    print('pv', pg.locator('[data-testid=bs-preview]').inner_text())
    pg.locator('[data-testid=bs-go]').click(); pg.wait_for_timeout(300)
    # the parry fight: a bot presses the shown direction when the ring reaches the gold band (miss mode presses late)
    miss = len(sys.argv) > 4 and sys.argv[4] == 'skip'
    if miss: pg.locator('[data-testid=parry-skip]').click()
    else:
        pg.wait_for_selector('[data-testid=parry-fight]'); shot(pg, 'parry')
        n = pg.evaluate('''() => new Promise((res) => { let n = 0, last = -1; const iv = setInterval(() => {
          if (document.querySelector('[data-testid=parry-end]')) { clearInterval(iv); res(n) }
          const t = document.querySelector('[data-testid=parry-tell]'); if (!t || +t.dataset.i === last) return
          const sc = parseFloat(t.querySelector('.parry-ring').style.transform.match(/scale\(([\d.]+)/)[1])
          if (sc <= 0.6) { last = +t.dataset.i; n++; document.body.dispatchEvent(new KeyboardEvent('keydown', { code: { L: 'ArrowLeft', U: 'ArrowUp', R: 'ArrowRight' }[t.dataset.dir], bubbles: true })) }
        }, 5) })''')
        shot(pg, 'parried'); print('parried', n, pg.locator('[data-testid=parry-end]').inner_text().replace('\n', ' '))
        pg.wait_for_timeout(1700)
    for i in range(10): pg.wait_for_timeout(160); shot(pg, 'act' if i == 2 else 'dmg' if i == 7 else None)
    pg.wait_for_timeout(900); shot(pg, 'result')
    print(tag, pg.locator('[data-testid=act-result]').inner_text().replace('\n', ' / ')[:300], errs[:3])
    pg.locator('[data-testid=bs-ok]').click(); pg.wait_for_timeout(200); shot(pg, 'done')
    pg.locator('[data-testid=act-tab-collection]').click(); pg.wait_for_timeout(200); shot(pg, 'book')
    b.close()
