import sys, json, re, os, shutil; sys.path.insert(0, '/tmp/pw')
from app import boot, goto
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
W, H = int(sys.argv[1]), int(sys.argv[2]); tag = sys.argv[3]; mode = sys.argv[4] if len(sys.argv) > 4 else 'hold'
frames = f'/tmp/act/fr_{tag}'; shutil.rmtree(frames, ignore_errors=True); os.makedirs(frames)
k = [0]
def shot(pg, name=None):
    pg.screenshot(path=f'{frames}/{k[0]:04d}.png'); k[0] += 1
    if name: pg.screenshot(path=f'/tmp/act/fish_{tag}_{name}.png')
with sync_playwright() as p:
    b, pg, errs = boot(p, W, H)
    pg.evaluate("localStorage.setItem('vault:act','fish'); localStorage.setItem('vault:fishMode', '%s')" % mode)
    goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    act(pg, 'fish'); pg.wait_for_timeout(800)
    shot(pg, 'idle')
    pg.locator('[data-testid=bait-stable]').click()
    pg.locator('[data-testid=fish-cast]').click()
    for i in range(30):
        pg.wait_for_timeout(120); shot(pg)
        if pg.locator('[data-testid=fish-hook]').count(): break
    shot(pg, 'bite')
    if mode == 'assist':
        z = pg.evaluate("""() => { const d = document.querySelector('[data-testid=fish-hook] .bg-emerald-600'); return parseFloat(d.style.left) + parseFloat(d.style.width)/2 }""")
        spot = min(range(3), key=lambda i: abs([25,50,75][i] - z)); pg.locator(f'[data-testid=assist-hook-{spot}]').click()
    else:
        for i in range(200):
            inz = pg.evaluate("""() => { const h = document.querySelector('[data-testid=fish-hook]'); if (!h) return null; const z = h.querySelector('.bg-emerald-600'), m = h.querySelector('.bg-slate-900'); const zl = parseFloat(z.style.left), zw = parseFloat(z.style.width); const ml = parseFloat(m.style.left.match(/calc\\(([\\d.]+)%/)[1]); return ml >= zl + zw*0.2 && ml <= zl + zw*0.8 }""")
            if inz is None: break
            if inz: pg.keyboard.press('Space'); break
            pg.wait_for_timeout(15)
    pg.wait_for_timeout(300); shot(pg, 'hooked')
    held = False; reel = pg.locator('[data-testid=fish-reel]')
    for i in range(160):
        pg.wait_for_timeout(90)
        if pg.locator('[data-testid=act-result]').count(): break
        t = pg.locator('[data-testid=fish-tension]')
        if not t.count(): continue
        T = int(t.get_attribute('data-t')); band = pg.locator('[data-testid=fish-tension] .bg-emerald-400\\/80').evaluate("e => [parseFloat(e.style.left), parseFloat(e.style.left)+parseFloat(e.style.width)]")
        mid = (band[0]+band[1])/2
        if mode == 'assist':
            pv = pg.locator('[data-testid=fish-assist] button').all_inner_texts()
            best = None
            for j, txt in enumerate(pv):
                m = re.search(r'ตึง (\d+)', txt); caught = 'จับได้' in txt; bad = 'สายขาด' in txt or 'หลุด' in txt
                if bad: continue
                sc = (0 if caught else 1, abs(int(m.group(1)) - mid) if m else 99)
                if best is None or sc < best[0]: best = (sc, j)
            pg.locator('[data-testid=fish-assist] button').nth(best[1] if best else 2).click()
        elif mode == 'toggle':
            want = T < mid
            on = 'กำลังดึง' in pg.locator('[data-testid=fish-toggle]').inner_text()
            if want != on: pg.keyboard.press('Space')
        else:
            want = T < mid
            box = reel.bounding_box()
            if want and not held: pg.mouse.move(box['x']+box['width']/2, box['y']+box['height']/2); pg.mouse.down(); held = True
            if not want and held: pg.mouse.up(); held = False
        if i % 2 == 0: shot(pg)
        if i == 10: shot(pg, 'reel')
    if held: pg.mouse.up()
    pg.wait_for_timeout(600); shot(pg, 'result')
    res = pg.locator('[data-testid=act-result]').inner_text() if pg.locator('[data-testid=act-result]').count() else 'no result'
    pg.locator('[data-testid=fish-again]').click() if pg.locator('[data-testid=fish-again]').count() else None
    pg.locator('[data-testid=act-tab-upgrade]').click(); pg.wait_for_timeout(300); shot(pg, 'upgrade')
    pg.locator('[data-testid=act-tab-collection]').click(); pg.wait_for_timeout(300); shot(pg, 'book')
    print(tag, mode, json.dumps(res, ensure_ascii=False)[:300], errs[:3])
    b.close()
