"""ลงทุน by hand on a real page: links, tabs, the four charts, tapping the spiral, the game menu, and the pages that load on their own.
Run (dev server on :4173 and the fixture app helper): python3 tests/invest-ui.py 390 844"""
import sys
W, H = int(sys.argv[1]), int(sys.argv[2]); sys.path.insert(0, '/tmp/pw'); sys.argv = ['x']
from app import boot, goto
from playwright.sync_api import sync_playwright
fails = 0
def ok(c, m):
    global fails
    if not c: fails += 1
    print('ok  ' if c else 'FAIL', m, flush=True)
with sync_playwright() as p:
    b, pg, errs = boot(p, W, H); u = 'http://127.0.0.1:4173/#'
    tab = lambda: pg.evaluate("()=>[...document.querySelectorAll('.ui-subtabs .ui-seg-on')].map(e=>e.textContent).join()")
    pg.goto(u + 'tax'); pg.wait_for_timeout(1500); ok(tab() == 'ภาษี', 'the tax link opens tax'); pg.goto(u + 'portfolio'); pg.wait_for_timeout(1800)
    ok(tab() == 'พอร์ต', f'after tax, ลงทุน opens the portfolio (was: the market with no tab lit) → {tab()}')
    pg.goto(u + 'market'); pg.wait_for_timeout(1500); ok(tab() == 'ตลาด', 'the market link'); pg.keyboard.press('1'); pg.wait_for_timeout(600); pg.keyboard.press('4'); pg.wait_for_timeout(1200); ok(tab() == 'พอร์ต', 'number key 4 opens the portfolio')
    pg.click('.ui-subtabs button:has-text("Bitcoin")'); pg.wait_for_selector('[data-testid=btc-spiral] canvas', timeout=20000); pg.wait_for_timeout(1500)
    box = pg.locator('.spiral-box').bounding_box(); side = pg.locator('[data-testid=btc-panel-spiral]').bounding_box(); ok(box['width'] >= (300 if W < 600 else 480) and box['x'] + box['width'] <= side['x'] + side['width'] + 1, f"spiral fills its panel {box['width']:.0f}px")
    read = lambda: pg.locator('[data-testid=spiral-read]').inner_text().split('\n')
    a = read(); ok(a[0] == 'วันนี้' and a[1] == pg.get_attribute('[data-testid=btc-spiral]', 'data-phase'), 'opens on today')
    pg.locator('.spiral-box').scroll_into_view_if_needed(); box = pg.locator('.spiral-box').bounding_box(); cx, cy = box['x'] + box['width'] / 2, box['y'] + box['width'] / 2
    pg.mouse.move(cx + box['width'] * .3, cy - box['width'] * .02); pg.wait_for_timeout(200); c = read(); ok(c[0] != 'วันนี้' and c != a, f'touching the line reads that day: {c[:4]}')
    pg.mouse.move(cx, box['y'] - 40); pg.wait_for_timeout(200)
    pg.click('[data-testid=spiral-c3]'); ok(pg.get_attribute('[data-testid=spiral-c3]', 'aria-pressed') == 'true', 'one cycle alone'); pg.click('[data-testid=spiral-play]'); pg.wait_for_timeout(900); d = read(); ok(d[0].endswith(('2010', '2011', '2012', '2013')), f'replay starts in the early years: {d[0]}'); pg.click('[data-testid=spiral-play]'); pg.wait_for_timeout(200); ok(read()[0] == 'วันนี้', 'stop returns to today')
    for v, sel in (('power', '[data-testid=powerlaw] svg'), ('cycle', '[data-testid=cycle-detail]'), ('fng', 'text=เมื่อวาน'), ('spiral', '[data-testid=btc-spiral]')):
        pg.click(f'[data-testid=btc-view-{v}]')
        try: pg.wait_for_selector(sel, timeout=15000); ok(True, f'chart {v}')
        except Exception: ok(False, f'chart {v}')
    # labels of the Power Law chart never sit on each other
    pg.click('[data-testid=btc-view-power]'); pg.wait_for_timeout(1500)
    hit = pg.evaluate("""()=>{const s=document.querySelector('.pl-chart svg');const t=[...s.querySelectorAll('text')].map(e=>({t:e.textContent,b:e.getBoundingClientRect()}));const o=[];for(let i=0;i<t.length;i++)for(let j=i+1;j<t.length;j++){const a=t[i].b,c=t[j].b;const w=Math.min(a.right,c.right)-Math.max(a.left,c.left),h=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top);if(w>2&&h>4)o.push(t[i].t+' × '+t[j].t)}return o}""")
    ok(not hit, f'Power Law labels are clear of each other {hit[:5]}')
    pg.click('[data-testid=tile-halving]'); pg.wait_for_timeout(700); ok(pg.locator('[data-testid=pl-network]').count() == 1, 'halving opens the network sheet'); pg.keyboard.press('Escape'); pg.wait_for_timeout(300); pg.locator('.ui-sheet button[aria-label="ปิด"]').first.click() if pg.locator('.ui-sheet').count() else None
    ov = pg.evaluate("()=>document.documentElement.scrollWidth-innerWidth"); ok(ov <= 0, f'no sideways scroll ({ov})')
    # the sub-page bar covers what scrolls under it
    al = pg.evaluate("()=>getComputedStyle(document.querySelector('.ui-subtabs')).backgroundColor"); ok('rgba' not in al and '/' not in al, f'solid sub-page bar {al}')
    goto(pg, 'status', None, 1500)
    if W < 768:
        pg.click('[data-testid=game-more-btn]'); pg.wait_for_timeout(300); m = pg.locator('[data-testid=game-more]'); ok(m.locator('[data-testid=game-app-fortune]').count() == 1, 'the game menu leads to ดวงชะตา')
        lum = m.evaluate("e=>{const c=getComputedStyle(e).backgroundImage.match(/\\d+/g).slice(0,3).map(Number);return Math.max(...c)}"); ok(lum < 90, f'the game menu wears the dark skin ({lum})'); pg.screenshot(path='/tmp/r1/more.png'); m.locator('[data-testid=game-app-fortune]').click(); pg.wait_for_timeout(2500); ok(pg.evaluate('()=>location.hash') == '#fortune', 'and opens it')
    ok(not errs, f'no page errors {errs[:3]}'); b.close()
print('fails', fails); sys.exit(1 if fails else 0)
