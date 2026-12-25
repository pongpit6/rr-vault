import sys, json, os, shutil; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].pop('camps', None); data['farm']['campLast'] = {}
app.data = data
frames = f'/tmp/act/fr_t{tag}'; shutil.rmtree(frames, ignore_errors=True); os.makedirs(frames); k=[0]
def shot(pg, name=None):
    pg.screenshot(path=f'{frames}/{k[0]:04d}.png'); k[0]+=1
    if name: pg.screenshot(path=f'/tmp/act/tourney_{tag}_{name}.png')
REPLY = {'ฟันเร็ว': 'C', 'ฟันหนัก': 'E', 'ท่าไม้ตาย': 'E', 'ตั้งการ์ด': 'F', 'หลบ': 'F', 'สวนกลับ': 'F', 'รวมสมาธิ': 'Q'}
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H)
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
    pg.evaluate("localStorage.setItem('vault:act','tourney')")
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    act(pg, 'tourney'); pg.wait_for_timeout(900); shot(pg, 'pick')
    pg.locator('[data-testid=tn-st-counter]').click(); pg.locator('[data-testid=tn-start]').click(); pg.wait_for_timeout(700); shot(pg, 'match')
    seen_strike = []
    for t in range(9):
        if pg.locator('[data-testid=act-result]').count(): break
        tell = pg.locator('[data-testid=tn-tell]').inner_text() if pg.locator('[data-testid=tn-tell]').count() else ''
        mv = next((v for kk, v in REPLY.items() if kk in tell), 'G')
        if pg.locator(f'[data-testid=tn-mv-{mv}]').is_disabled(): mv = 'G'
        if pg.locator('[data-testid=tn-mv-U]').is_enabled() and mv in ('Q', 'F'): mv = 'U'
        pg.locator(f'[data-testid=tn-mv-{mv}]').click(); pg.wait_for_timeout(120); shot(pg, 'select' if t == 0 else None)
        pg.keyboard.press('Enter'); pg.wait_for_timeout(150)
        if pg.locator('[data-testid=tourney-strike]').count():
            # strike the opening: a bot presses when the gap is under the glint
            if not seen_strike: seen_strike.append(1); pg.wait_for_timeout(600); shot(pg, 'strike')
            pg.evaluate('''() => new Promise((res) => { const iv = setInterval(() => { const r = document.querySelector('[data-testid=strike-ring]'); if (!r) { clearInterval(iv); res(0) }
              else if (+r.dataset.off <= 6) { clearInterval(iv); document.querySelector('[data-testid=strike-go]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); res(1) } }, 4) })''')
            pg.wait_for_timeout(200); print('strike', pg.locator('[data-testid=strike-end]').inner_text() if pg.locator('[data-testid=strike-end]').count() else '?'); pg.wait_for_timeout(700)
        for i in range(6): pg.wait_for_timeout(170); shot(pg, 'hit' if (t == 1 and i == 1) else 'float' if (t == 1 and i == 3) else None)
        pg.wait_for_timeout(500)
    shot(pg, 'result')
    print(tag, pg.locator('[data-testid=act-result]').inner_text().replace('\n', ' / ')[:200] if pg.locator('[data-testid=act-result]').count() else 'no result', errs[:3])
    if pg.locator('[data-testid=tn-ok]').count(): pg.locator('[data-testid=tn-ok]').click()
    pg.wait_for_timeout(200); shot(pg, 'after')
    b.close()
