"""The first three lands (29 Dec 2026): the hand car in the forest, bubbles in the wet sand, the snowball, and the wide pictures. W H on the command line. Shots go to OUT."""
import sys, os, importlib.util
here = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('w', here + '/dg-world-ui.py'); w = importlib.util.module_from_spec(sp); sp.loader.exec_module(w)
from playwright.sync_api import sync_playwright
W, H, T, ok = w.W, w.H, w.T, w.ok
OUT = os.environ.get('OUT', '/tmp/dgn'); LOTS = ('smith', 'kitchen', 'tailor', 'shop', 'yard')
def world(p, step, **k): m = w.owner(step=step, res=[f'R{i}' for i in range(1, 25)], lots=LOTS, **k); g = w.Game(p, m, W, H); g.open(); g.talk(); g.pg.wait_for_timeout(500); return m, g
with sync_playwright() as p:
    m, g = world(p, 42); pg = g.pg; J = lambda s, *a: pg.evaluate(s, *a); S = lambda n: pg.screenshot(path=f'{OUT}/{W}_f_{n}.png')
    def jump(*a): J('(a)=>window.__dw.jump(...a)', list(a)); pg.wait_for_timeout(500); J('()=>window.__dw.rest()'); pg.wait_for_timeout(1500); g.talk()
    cart = lambda: J('()=>{const c=window.__dw.cart();return c&&{e:c.e,u:c.u,v:c.v,s:c.s}}')
    pg.set_default_timeout(5000)
    # ---- the hand car
    jump('edge', 4.4, 14); S('halt'); ok(pg.locator(T('dw-use')).count() and 'รถโยก' in pg.locator(T('dw-use')).inner_text(), 'at the halt the button offers the car'); pg.locator(T('dw-use')).click(); pg.wait_for_timeout(400); ok(cart() is not None, 'he stands on the car'); S('car')
    box = pg.locator(T('dw-pump')).bounding_box(); ok(box and box['height'] >= 44 and box['width'] >= 44 and box['y'] + box['height'] <= H, 'the handle is big enough and on the screen')
    pts = 0; rode = 0; pg.keyboard.down('ArrowDown')
    for i in range(26):
        c = cart()
        if not c: break
        rode = max(rode, c['v']); J('()=>window.__dw.pump()'); pg.wait_for_timeout(560)
        n = pg.locator('.dw-points i').count(); 
        if n > pts: S('switch')
        pts = max(pts, n)
    pg.keyboard.up('ArrowDown'); ok(rode > 200, f'pumping makes it fast ({rode:.0f})'); ok(pts == 2, f'before the switch both ways are shown ({pts})')
    a = J('()=>window.__dw.at()'); ok(a['x'] > 25 * 32 and a['y'] > 14 * 32, f'he comes out in the clearing {a}'); S('clearing')
    # ---- the snowball
    jump('pass', 25.4, 17.4); act = pg.locator(T('dw-use')); ok(act.count() and 'หิมะ' in act.inner_text(), 'at the snowball the button offers it'); act.click(); pg.wait_for_timeout(300); ok(pg.locator('.dw-aimhint').count() == 1, 'he aims')
    z = pg.locator('.dw-ball, [data-key=ball0]').first; vb = {'width': W, 'height': H}; b9 = pg.locator('.dw-ent.ball').first.bounding_box(); cx, cy = b9['x'] + b9['width'] / 2, b9['y'] + b9['height'] / 2 # the finger lands on the ball itself
    pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx + 40, cy - 5, steps=4); pg.mouse.move(cx + 110, cy - 12, steps=6); pg.wait_for_timeout(200); ok(pg.locator('.dw-aim i').count() >= 4, 'dots show the way'); S('aim'); pg.mouse.up(); pg.wait_for_timeout(420); S('roll'); ok(J('()=>!!window.__dw.ball()'), 'the ball rolls'); pg.wait_for_timeout(3500); ok(not J('()=>!!window.__dw.ball()'), 'and comes to rest')
    pg.wait_for_timeout(1200); jump('pass', 25.4, 17.4); act.click(); pg.wait_for_timeout(250)
    for k in ['ArrowLeft'] * 6 + ['ArrowUp'] * 3: pg.keyboard.press(k)
    pg.wait_for_timeout(150); ok(pg.locator('.dw-aim i').count() >= 4, 'aimed with the keys'); pg.keyboard.press('Space'); pg.wait_for_timeout(250); ok(J('()=>!!window.__dw.ball()'), 'space lets it go'); pg.wait_for_timeout(2500)
    # ---- the bubbles
    act = pg.locator(T('dw-use')); r = None
    for _ in range(4): # now and then a find of his partner lies nearer than the wheel
        jump('flats', 15.4 + _ * 0.2, 12)
        if act.count() and 'น้ำ' in act.inner_text(): act.click(); pg.wait_for_timeout(900); r = J('()=>window.__dw.rush()')
        if r: break
    r = J('()=>window.__dw.rush()'); ok(bool(r) and len(r['list']) >= 3, f"the sea goes out and bubbles come up ({r and len(r['list'])})"); S('bubbles')
    got = 0
    if r:
        for i in range(len(r['list'])):
            for _ in range(20):
                q = J('()=>window.__dw.rush()')
                if not q or (q['i'] == i and q['t'] < J('()=>window.__dw.clk()')): break
                pg.wait_for_timeout(100)
            q = J('()=>window.__dw.rush()')
            if not q: break
            x, y = q['list'][q['i']][:2]; J('(a)=>window.__dw.walk(...a)', [x, y]); 
            for _ in range(30):
                pg.wait_for_timeout(130); q2 = J('()=>window.__dw.rush()')
                if not q2 or q2['i'] != i: break
            got = max(got, len(q2['got']) if q2 else len(q['got']) + 1)
        ok(got >= 3, f'on foot he is there in time ({got})'); S('dug')
        # up and down again at once: nothing starts while the sea is in; the next round holds only what is there
        pg.wait_for_timeout(1500); J("()=>window.__dw.jump('flats', 15, 12)"); pg.wait_for_timeout(900); J('()=>window.__dw.rest()'); act.click(); pg.wait_for_timeout(500); ok(not J('()=>window.__dw.rush()'), 'none at high tide'); act.click(); pg.wait_for_timeout(200); act.click(); pg.wait_for_timeout(1500); ok(not J('()=>window.__dw.rush()'), 'down and up in a moment: none under water')
        act.click(); pg.wait_for_timeout(1500); r2 = J('()=>window.__dw.rush()'); ok(not r2 or all(q[2] not in [r['list'][n][2] for n in range(got)] for q in r2['list']), 'what was dug does not come twice')
    ok(not g.errs, f'no errors {g.errs[:3]}')
    g.b.close()
    # ---- the wide pictures
    m, g = world(p, 1); pg = g.pg; pg.evaluate('()=>window.__dw.say && window.__dw.say("s1")'); pg.wait_for_timeout(700); ok(pg.locator(T('dw-pic')).count() == 1, 'the forest opens with a wide picture'); pg.screenshot(path=f'{OUT}/{W}_f_pic.png'); g.talk(); ok(pg.locator(T('dw-pic')).count() == 0, 'and it goes with the words')
print('FAILS', len(w.fails)); sys.exit(1 if w.fails else 0)
