"""The end of a treasure trail by hand (DigHand.jsx): dig, crack the rocks, see the chest; an empty hole; a seal under its stone. The action
runs once, only when the work is done; leaving spends nothing. python3 tests/dig-ui.py W H tag (needs the dev server and /tmp/pw/app.py)"""
import sys, json, subprocess, os; sys.path.insert(0, '/tmp/pw'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import app
from open_act import act
from playwright.sync_api import sync_playwright
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; bad = 0
runs = json.loads(subprocess.check_output(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dig-runs.mjs')], cwd=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'), stdin=subprocess.DEVNULL)); base = json.load(open('/tmp/fx/rpg.json'))
def ok(v, m):
    global bad; print(('ok   ' if v else 'FAIL ') + m); bad += not v
LEFT = "()=>document.querySelector('[data-testid=tr-ap]')?.innerText||'-'"
with sync_playwright() as p:
    for name in ['treasure', 'empty', 'seal', 'nest', 'relic']:
        r = runs[name]; ok(bool(r), f'{name}: a run to test with')
        if not r: continue
        d = json.loads(json.dumps(base)); f = d['farm']; f.pop('camps', None); f['campLast'] = {}; f.setdefault('act', {}).setdefault('runs', {})['trail'] = r; app.data = d
        b, pg, errs = app.boot(p, W, H); app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').first.click() if pg.locator('[data-testid=rpg-tab-play]').count() else None; pg.wait_for_timeout(700); act(pg, 'trail'); pg.wait_for_timeout(900)
        ap0 = pg.evaluate(LEFT); pg.locator('[data-testid=tr-final]').click(); pg.wait_for_timeout(200); pg.locator('[data-testid=tr-ask-yes]').click(); pg.wait_for_selector('[data-testid=dig-hand]'); pg.wait_for_timeout(600)
        if name == 'treasure':
            pg.locator('[data-testid=dig-cancel]').click(); pg.wait_for_timeout(200); ok(pg.locator('[data-testid=dig-hand]').count() == 0 and pg.evaluate(LEFT) == ap0, 'leaving costs nothing'); pg.locator('[data-testid=tr-final]').click(); pg.wait_for_timeout(200); pg.locator('[data-testid=tr-ask-yes]').click(); pg.wait_for_timeout(700)
        kind = pg.locator('[data-testid=dig-hand]').get_attribute('data-kind'); r0 = pg.evaluate("()=>{const c=document.querySelector('[data-testid=dig-canvas]').getBoundingClientRect();return [c.width,c.height]}"); Z = min(1.7, r0[0] / 1100, r0[1] / 560) if r0[0] > 900 else 1; w0, h0 = r0[0] / Z, r0[1] / Z
        w = min(560 if kind == 'dig' else 380, w0 - 40); h = min(w * (.74 if kind == 'dig' else .86), h0 * .5); x0, y0 = (w0 - w) / 2, h0 / 2 - h / 2; P = lambda u, v: ((x0 + w * u) * Z, (y0 + h * v) * Z)
        pg.screenshot(path=f'/tmp/act/dig_{tag}_{name}0.png'); S = "()=>window.__dig&&({done:__dig.done,rocks:__dig.rocks.filter(r=>r.hp>0&&__dig.d[r.c]>0).map(r=>r.c),spot:__dig.spots[__dig.hit]||null,n:__dig.d.reduce((a,b)=>a+b,0)})"
        if kind == 'dig':
            for k in range(5):
                if pg.evaluate(S)['done']: break
                pg.mouse.move(*P(.05, .12)); pg.mouse.down()
                for j in range(4):
                    for i in range(13): pg.mouse.move(*P((i if j % 2 == 0 else 12 - i) / 12 * .94 + .03, .125 + j * .25)); pg.wait_for_timeout(12)
                pg.mouse.up()
                if k == 0: pg.wait_for_timeout(200); pg.screenshot(path=f'/tmp/act/dig_{tag}_{name}1.png')
                for c in pg.evaluate(S)['rocks']:
                    for _ in range(3): pg.mouse.click(*P(((c % 6) + .5) / 6, (c // 6 + .5) / 4)); pg.wait_for_timeout(90)
        else:
            for _ in range(5):
                q = pg.evaluate(S); pg.mouse.click(*P(*q['spot'])); pg.wait_for_timeout(120)
                if _ == 2: pg.screenshot(path=f'/tmp/act/dig_{tag}_{name}1.png')
        pg.wait_for_timeout(1100); pg.screenshot(path=f'/tmp/act/dig_{tag}_{name}2.png'); e = pg.locator('[data-testid=dig-hand] > b'); t = e.inner_text() if e.count() else ''; print('    ', name, t)
        ok(t in {'treasure': ['เจอหีบสมบัติ!'], 'empty': ['หลุมเปล่า ไม่ใช่ที่นี่'], 'seal': ['ผนึกเปิดแล้ว!'], 'nest': ['เจอรังแล้ว!'], 'relic': ['แท่นเปิดแล้ว!']}[name], f'{name}: the end tells the truth'); pg.wait_for_timeout(2300)
        ok(pg.locator('[data-testid=dig-hand]').count() == 0, f'{name}: it closes by itself'); ok((pg.locator('[data-testid=tr-claim]').count() > 0) == (name not in ('empty', 'seal')), f'{name}: the trail goes on or is over'); ok(not errs, f'{name}: no page errors {errs[:2]}'); b.close()
print('bad', bad); sys.exit(1 if bad else 0)
