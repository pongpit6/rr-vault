# Local only: needs the private packs. The feel of the Gate (owner 24 Dec 2026): he stands where he stood, nothing blocks a way, nobody walks through a house.
import sys, os, importlib.util
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
sp = importlib.util.spec_from_file_location('w', os.path.join(here, 'dg-world-ui.py')); w = importlib.util.module_from_spec(sp); sp.loader.exec_module(w)
from playwright.sync_api import sync_playwright
T, ok = w.T, w.ok
LOTS = ('smith', 'kitchen', 'tailor', 'shop', 'yard', 'clock', 'stage')
with sync_playwright() as p:
    m = w.owner(step=22, res=[f'R{i}' for i in range(1, 15)], lots=LOTS); m.save['game']['timing'] = False
    g = w.Game(p, m, w.W, w.H); pg = g.pg; g.open(); g.talk(); at = lambda: pg.evaluate('()=>window.__dw.at()')
    jump = lambda k, x, y: (pg.evaluate('(a)=>window.__dw.jump(...a)', [k, x, y]), pg.wait_for_timeout(1300))
    # 1. his place is kept
    jump('town', 9.5, 14.5); a = at(); pg.wait_for_timeout(1200)
    for t in ('book', 'devices', 'acom'):
        pg.locator(T(f'dg-tab-{t}')).click(); pg.wait_for_timeout(600); pg.locator(T('dg-tab-game')).click(); pg.wait_for_selector(T('dw')); pg.wait_for_timeout(700); b = at(); ok(g.map() == 'town' and abs(a['x'] - b['x']) < 3 and abs(a['y'] - b['y']) < 3, f'back from {t}: same place {b}')
    jump('edge', 14, 12); a = at(); pg.wait_for_timeout(1300); pg.locator(T('dg-tab-book')).click(); pg.wait_for_timeout(500); pg.locator(T('dg-tab-game')).click(); pg.wait_for_selector(T('dw')); pg.wait_for_timeout(700); ok(g.map() == 'edge' and abs(at()['x'] - a['x']) < 60, 'and on the same map'); c = at(); pg.wait_for_timeout(1200); g.open(); ok(g.map() == 'edge', f'also after a reload ({g.map()})')
    # 2. everything can be reached on every map, high and low water
    keys = pg.evaluate("async()=>{const m=await import('/src/lib/dg/maps.js');return Object.keys(m.MAPS).map(k=>{const e=m.build(k).exits[0],[x,y]=m.exitSpot(m.build(k),e);return [k,(x+(e.side==='W'?30:e.side==='E'?-30:0))/32,(y+(e.side==='N'?30:e.side==='S'?-30:0))/32]})}")
    for k, x, y in keys:
        jump(k, x, y); g.talk()
        if pg.locator(T('dg-battle')).count(): g.fight()
        # what is out of reach only because of things that stand in the way (water is a puzzle of its own)
        shut = "()=>{const o=window.__dw.reach(true);return window.__dw.reach().filter(k=>!o.includes(k))}"; bad = pg.evaluate(shut)
        if k in ('dune', 'flats', 'grotto', 'cape', 'port'): pg.evaluate('()=>window.__dw.turn()'); pg.wait_for_timeout(1500); bad += pg.evaluate(shut); pg.evaluate('()=>window.__dw.turn()'); pg.wait_for_timeout(1000)
        ok(not bad, f'{k}: every thing can be reached {bad}')
    # the ice, with real keys, taps and a finger that stays
    pg.evaluate("()=>window.__dw.jump('lake',16,22)"); pg.wait_for_timeout(1500); K = lambda t, k: pg.evaluate("(a)=>document.body.dispatchEvent(new KeyboardEvent(a[0],{code:a[1],bubbles:true}))", [t, k]); cell = lambda: (lambda a: (int(a['x'] // 32), int((a['y'] - 5) // 32)))(at())
    K('keydown', 'ArrowLeft'); pg.wait_for_timeout(2600); a = cell(); pg.wait_for_timeout(500); ok(a[0] < 5 and cell() == a, f'he slides west and stays there while the key is held {a}'); K('keyup', 'ArrowLeft'); pg.wait_for_timeout(100); g.shot('ice')
    ok(pg.locator(T('dw-shore')).count() == 1, 'the way back is offered'); pg.locator(T('dw-shore')).click(); pg.wait_for_timeout(1600); ok(cell()[0] >= 12 and not pg.locator(T('dw-shore')).count(), f'and takes him ashore {cell()}')
    box = pg.locator(T('dw-map')).bounding_box(); me = lambda: pg.evaluate("()=>{const r=document.querySelector('[data-testid=dw-hero] .dw-hero').getBoundingClientRect();return [r.left+r.width/2,r.bottom-6]}")
    pg.evaluate("()=>window.__dw.hop(12.5,21.8)"); pg.wait_for_timeout(900); x, y = me(); pg.mouse.click(x - 90, y); pg.wait_for_timeout(2200); b = cell(); ok(b[0] < 12, f'a tap on the ice sends him over it {b}')
    if b[0] < 12:
        x, y = me(); pg.mouse.move(x, y + 110); pg.mouse.down(); pg.wait_for_timeout(2200); c = cell(); pg.wait_for_timeout(600); ok(c[1] > b[1] and cell() == c, f'a finger that stays pushes once {c}'); pg.mouse.up()
    # 3. nobody walks through a house
    sx = pg.evaluate("async()=>(await import('/src/lib/dg/maps.js')).build('town').lots.smith[0]"); jump('town', sx, 11); pg.evaluate("()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowUp',bubbles:true}))"); pg.wait_for_timeout(1500); y = at()['y'] / 32; pg.evaluate("()=>document.body.dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowUp',bubbles:true}))"); ok(y > 7.5, f'the smith\'s carriage stops him (y {y:.1f})')
    ok(not g.errs, f'no errors {g.errs[:3]}'); g.b.close()
print('FAILS', len(w.fails)); sys.exit(1 if w.fails else 0)
