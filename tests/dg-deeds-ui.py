# Local only: needs the private packs. What each land asks, played with real touches: tracks, the crate, the fire, the wagon, a house built, a move dragged onto the foe.
import sys, os, json, time, subprocess, importlib.util
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
sp = importlib.util.spec_from_file_location('w', os.path.join(here, 'dg-world-ui.py')); w = importlib.util.module_from_spec(sp); sp.loader.exec_module(w)
from playwright.sync_api import sync_playwright
T, ok = w.T, w.ok
plan = lambda: json.loads(subprocess.check_output(['node', '-e', f"import('{here}/../src/lib/dg/deeds.js').then(D=>{{const g={{w:{{step:32}}}},m=D.huntMap(g);console.log(JSON.stringify({{m,p:D.huntPlan(m),c:D.crateAt(),l:D.lanternsAt().map(i=>D.LANTERNS[i]),b:D.BOWL}}))}})"]))
with sync_playwright() as p:
    m = w.owner(step=32, res=[f'R{i}' for i in range(1, 15)], lots=('smith', 'kitchen', 'tailor', 'shop', 'yard', 'clock')); g = w.Game(p, m, w.W, w.H); pg = g.pg; g.open(); g.talk()
    use = lambda: pg.locator(T('dw-use')); hop = lambda x, y: (pg.evaluate('(a)=>window.__dw.hop(...a)', [x, y]), pg.wait_for_timeout(700)); ev = lambda k: pg.evaluate("(k)=>Object.keys(window.__dw.w().led.ev).filter(q=>q.startsWith(k)).length", k); bag = lambda: pg.evaluate('()=>window.__dw.bag()')
    def jump(k, x, y): pg.evaluate('(a)=>window.__dw.jump(...a)', [k, x, y]); pg.wait_for_timeout(1700); g.talk()
    # the town at work
    n = 0
    for _ in range(60):
        n = max(n, pg.locator('.dw-ent.folk.full').count())
        if n: break
        pg.wait_for_timeout(400)
    g.shot('carry'); ok(n >= 1, f'somebody carries something to the wagon ({n})')
    hop(20.4, 11.4); ok('ขนของลง' in use().inner_text(), 'the wagon comes before the people around it'); a = sum(bag().values()); use().click(); pg.wait_for_timeout(300); ok(pg.locator(T('dw-lootfall')).count() == 1, 'the load falls off the wagon'); b = sum(bag().values()); ok(b > a and ev('job:') >= 1, 'and it was his at once'); pg.wait_for_timeout(5500); ok(pg.evaluate("()=>[...document.querySelectorAll('.dw-loot > span')].filter(e=>e.style.visibility!=='hidden').length") == 0, 'every piece ends in the bag')
    hop(20.4, 11.4); ok(not use().count() or 'ขนของลง' not in use().inner_text(), 'an empty wagon cannot be emptied again')
    pg.evaluate("()=>window.__dw.give({m_drift:9,m_shell:9})"); hop(23.4, 6.3); use().click(); pg.wait_for_timeout(400); pg.locator(T('dw-build')).click(); pg.wait_for_timeout(700); ok(pg.locator('.dw-ent.crew').count() == 2, 'two of them build'); pic = lambda: pg.locator('[data-testid=dw-e-lot_stage] img').get_attribute('src'); ok('b_ruin' in pic() and pg.evaluate('()=>window.__dw.w().lots.stage') == 1, 'the house is his, and shows when the hammers rest'); pg.wait_for_timeout(2600); ok('b_stage' in pic(), 'and then it stands'); g.talk()
    # forest
    P = plan(); q = P['p']; jump(P['m'], q['pts'][0][0] + 2, q['pts'][0][1] + .2); ok(pg.locator('.dw-ent.track').count() == 1, 'one sign to begin with')
    for i in range(3): hop(q['pts'][i][0], q['pts'][i][1] + .1); ok(pg.locator(f'[data-testid=dw-e-paw{i}]').count() == 1, f'sign {i + 1}: the prints point on')
    g.shot('tracks'); hop(q['pts'][3][0] + 2, q['pts'][3][1] + 1.5); ok(pg.locator('.dw-zz').count() == 1, 'read without a mistake it is asleep'); g.shot('den'); hop(q['pts'][3][0] + .6, q['pts'][3][1] + .9); pg.wait_for_timeout(500); ok(pg.locator(T('dg-battle')).count() == 1 and pg.locator('text=AMBUSH!').count() == 1, 'and is caught by surprise')
    # a move is dragged onto the foe, one that cannot be paid is refused and nothing freezes
    pg.wait_for_function("()=>{const e=document.querySelector('[data-testid=dg-timing]');return e&&e.dataset.kind==='strike'&&+e.dataset.t<.3}", timeout=15000); hp = pg.locator(T('dg-foe-hp')).inner_text(); r = pg.locator(T('dg-special')).bounding_box(); f = pg.locator(T('dg-foe')).locator('.dg-mon').bounding_box(); c = lambda b: (b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
    pg.mouse.move(*c(r)); pg.mouse.down(); pg.mouse.move(*c(f), steps=5); pg.wait_for_timeout(40); ok(pg.locator('.dw-drag').count() == 1, 'the move hangs on the finger'); g.shot('drag'); pg.mouse.up(); pg.wait_for_timeout(1500); ok(pg.locator(T('dg-foe-hp')).inner_text() != hp, 'dropped on the foe it is done at once')
    out = pg.evaluate("()=>{const W=innerWidth;return [...document.querySelectorAll('.dw-arena .dg-mon')].map(e=>e.getBoundingClientRect()).filter(r=>r.width&&(r.left<-2||r.right>W+2)).length}"); ok(out == 0, f'everybody is inside the picture ({out} outside)')
    g.more('dw-wait'); t = time.time(); last = ''; turns = 0
    while time.time() - t < 90 and pg.locator(T('dg-battle')).count() and not pg.locator(T('dg-battle-end')).count() and turns < 4:
        if pg.locator(T('dg-timing')).count(): pg.wait_for_timeout(200); continue
        if pg.locator(T('dg-feed')).count(): pg.locator(T('dg-feed')).click(); turns += 1
        else:
            for k in ('dg-ultimate', 'dg-special', 'dg-normal'):
                try: pg.locator(T(k)).click(timeout=1200) # the fight may end between two of them
                except Exception: pass
                pg.wait_for_timeout(60)
        pg.wait_for_timeout(300)
    ok(turns >= 3 or not pg.locator(T('dg-battle')).count(), f'waiting for his word: orders without energy never stop the fight ({turns} turns)')
    if pg.locator(T('dg-battle')).count(): g.more('dw-wait'); (g.fight() if pg.locator(T('dg-battle')).count() else None)
    pg.wait_for_timeout(1500); g.keep(); ok(ev('deed:hunt') == 1, 'the hunt is written once'); ok(pg.locator('.dw-ent.track').count() == 0, 'no more tracks for now')
    # coast
    k, x, y = P['c']; jump(k, x + 1, y + .3); ok(use().inner_text().startswith('ยกลัง'), 'the crate can be lifted'); use().click(); pg.wait_for_timeout(400); ok(pg.locator(T('dw-load')).count() == 1, 'he carries it'); pg.locator(T('dw-putdown')).click(); pg.wait_for_timeout(400); ok(pg.locator('[data-testid=dw-e-crate]').count() == 1 and not pg.locator(T('dw-load')).count(), 'and can put it down'); use().click(); pg.wait_for_timeout(300)
    if pg.locator(T('dg-battle')).count(): g.fight(); jump(k, x + 1, y + .3); use().click()
    jump('port', 13, 12); ok('ส่งลัง' in use().inner_text(), 'the port takes it'); a = bag().get('m_shard', 0); use().click(); pg.wait_for_timeout(2300); g.keep(); ok(bag().get('m_shard', 0) >= a + 4 and ev('deed:crate') == 1, 'the crate pays once')
    # snow
    jump('lake', P['b'][1] + .6, P['b'][2] + .8); use().click(); pg.wait_for_timeout(500); met = lambda: (g.fight(), g.keep()) if pg.locator(T('dg-battle')).count() else None; left = lambda: int(pg.locator(T('dw-torch')).get_attribute('data-left')) if pg.locator(T('dw-torch')).count() else None; n = left(); ok(n and n >= 4, f'the torch lasts {n} slides'); hop(16.2, 21.2); met(); key = lambda k: (pg.keyboard.press(k, delay=260), pg.wait_for_timeout(1400)); key('ArrowUp'); ok(left() == n - 1, f'one slide, one breath ({left()})'); g.shot('torch')
    for i in range(16):
        if left() is None: break
        key(['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowUp'][i % 4]); (g.fight(), g.keep()) if pg.locator(T('dg-battle')).count() else None
    ok(left() is None, 'and then it is out'); jump('lake', P['b'][1] + .6, P['b'][2] + .8); use().click(); pg.wait_for_timeout(400)
    for i, (x, y) in enumerate(P['l']):
        for _ in range(6): # somebody may guard it
            hop(x + .7, y + .3); pg.wait_for_timeout(500)
            if pg.locator(T('dg-battle')).count(): g.fight(); g.keep(); continue
            if use().count() and 'จุดโคม' in use().inner_text(): break
        ok('จุดโคม' in use().inner_text(), f'lantern {i + 1}'); use().click(); pg.wait_for_timeout(500)
    pg.wait_for_timeout(2300); g.keep(); ok(ev('deed:fire') == 1, 'both burn: paid once'); ok(not g.errs, f'no errors {g.errs[:3]}'); g.b.close()
print('FAILS', len(w.fails)); sys.exit(1 if w.fails else 0)
