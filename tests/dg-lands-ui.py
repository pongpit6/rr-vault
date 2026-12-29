# Local only: needs the private packs (/tmp/dgpack, /tmp/dg42). Plays regions 5 to 8 the way a player goes: follow the arrow, tap.
import sys, os, json, importlib.util; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
sp = importlib.util.spec_from_file_location('w', HERE + '/dg-world-ui.py'); w = importlib.util.module_from_spec(sp); sp.loader.exec_module(w)
from playwright.sync_api import sync_playwright
T, ok, Game, owner = w.T, w.ok, w.Game, w.owner; W, H = int(sys.argv[1]), int(sys.argv[2])
LOTS = ['smith', 'kitchen', 'tailor', 'shop', 'yard', 'clock', 'stage', 'onsen', 'lost', 'post', 'loft']
GEAR = {5: ('post', 'kite'), 6: ('core', 'steam'), 7: ('fest', 'straw'), 8: ('star', 'ink')}
HINT = "async ([x,y])=>{const X=await import('/src/lib/dg/wind.js'),M=await import('/src/lib/dg/maps.js'),W=await import('/src/lib/dg/world.js');const m=M.build(document.querySelector('[data-testid=dw-map]').dataset.map),t=window.__dw.fans(),h=window.__dw.at();if(X.roofAt(m,h.x,h.y)===X.roofAt(m,x*32,y*32+12))return {here:1};X.prime(m,1e9);const o=X.fanHint(m,t,[h.x,h.y],[x*32,y*32+12]);return o&&(o.way?{way:[o.way.aim.at(-1)[0]/32,o.way.aim.at(-1)[1]/32]}:{fan:o.fan})}"
def land(p, n):
    from_ = {5: 41, 6: 50, 7: 59, 8: 68}[n]; own = [('rest', 'lab'), ('photo', 'tea'), ('obs', 'books'), ('diner', 'home')]
    m = owner(step=from_, res=[f'R{i}' for i in range(1, 25 + (n - 5) * 5)], lots=LOTS + [k for q in own[:n - 5] for k in q]); sv = m.save['game']; xp = 9000 + (n - 5) * 7000; sv['xp']['0life-aaaa'] = xp; sv['xp']['3life-aaaa'] = xp; a, b = GEAR[n]
    sv['w']['gear'] = {k: {'b': f'{s}_{q}', 'r': 2, 'u': 6, 's': ['hp', .05], 't': 1} for k, s, q in (('a', 'w', a), ('b', 'a', a), ('c', 'c', a), ('d', 'w', b), ('e', 'a', b), ('f', 'c', b))}; sv['w']['eq'] = {'0life-aaaa': {'w': 'a', 'a': 'b', 'c': 'c'}, '3life-aaaa': {'w': 'd', 'a': 'e', 'c': 'f'}}
    g = Game(p, m, W, H); pg = g.pg; g.open(); pg.wait_for_timeout(500); J = lambda s, a=None: pg.evaluate(s, a); st = lambda: J("()=>window.__dw.w()"); q = lambda k: st()['q'].get(k, {}).get('s'); shot = lambda k: g.shot(f'l{n}_{k}')
    L = J("async (n)=>{const {LANDS}=await import('/src/lib/dg/lands/index.js');return LANDS.find(l=>l.id===n)}", n)
    def calm():
        for _ in range(4):
            if pg.locator(T('dg-battle')).count(): g.fight(); pg.wait_for_timeout(300)
            g.talk(); b = pg.get_by_role('button', name='เก็บเข้ากระเป๋า'); b.count() and (b.first.click(), pg.wait_for_timeout(300))
    def still(t=9):
        for _ in range(int(t * 5)):
            pg.wait_for_timeout(200)
            if pg.locator(T('dg-battle')).count() or not J("()=>window.__dw.busy()"): return
    def goto(k):
        for _ in range(14):
            if g.map() == k: return True
            calm(); J("(k)=>window.__dw.leave(k)", k); pg.wait_for_timeout(900); g.talk()
        return g.map() == k
    def over(x, y):
        for _ in range(16):
            calm(); h = J(HINT, [x, y])
            if not h: return False
            if h.get('here'): return True
            if 'fan' in h: was = J("()=>JSON.stringify(window.__dw.fans())"); pg.locator(f"[data-testid=dw-e-fan{h['fan']}]").first.evaluate('e=>e.click()'); any(pg.wait_for_timeout(250) or J("()=>JSON.stringify(window.__dw.fans())") != was or pg.locator(T('dg-battle')).count() for _ in range(40)); continue
            J("([x,y])=>window.__dw.walk(x,y)", h['way'])
            for _ in range(45):
                pg.wait_for_timeout(200)
                if pg.locator(T('dg-battle')).count() or (J(HINT, h['way']) or {}).get('here') and not J("()=>window.__dw.air()"): break
        return False
    def act(h):
        """the one thing the arrow asks for"""
        if h['kind'] == 'turn': was = J("()=>JSON.stringify(window.__dw.fans())"); k = ('mir' if L['id'] == 7 else 'lev') + str(h['i']); pg.locator(f'[data-testid="dw-e-{k}"]').first.evaluate('e=>e.click()'); any(pg.wait_for_timeout(250) or J("()=>JSON.stringify(window.__dw.fans())") != was or pg.locator(T('dg-battle')).count() for _ in range(44))
        elif h['kind'] == 'flip':
            if h['far'] > 12: J("(a)=>window.__dw.walk(a[0]/32,(a[1]-14)/32)", h['at']); any(pg.wait_for_timeout(200) or pg.locator(T('dg-battle')).count() or ((lambda a: abs(a['x'] - h['at'][0]) + abs(a['y'] - h['at'][1]) < 14)(J("()=>window.__dw.at()"))) for _ in range(40)); pg.wait_for_timeout(250)
            calm(); e = J("()=>window.__dw.era()"); pg.locator(T('dw-flip')).count() and pg.locator(T('dw-flip')).evaluate('e=>e.click()'); pg.wait_for_timeout(700); e == J("()=>window.__dw.era()") and J("()=>window.__dw.hop(window.__dw.at().x/32,window.__dw.at().y/32)")
    def do(k, done, n=14, wait=22, at=None):
        for _ in range(n):
            if done(): return True
            calm(); J("()=>window.__dw.rest(12)"); h = J("(a)=>window.__dw.guide(...a)", [k, *(at[:2] if at else [0, 0]), {'now': 1, 'then': 0}.get(at[2]) if at and len(at) > 2 else None])
            if h and h['kind'] != 'ride': act(h); continue
            if h: # the belts: one tap, then wait until he stands again
                pg.locator(f'[data-testid="dw-e-{k}"]').first.evaluate('e=>e.click()'); a = None; same = 0
                for _ in range(70):
                    pg.wait_for_timeout(200); b = J("()=>window.__dw.at()"); same = same + 1 if b == a and not J("()=>window.__dw.busy()") else 0; a = b
                    if same > 5 or pg.locator(f"{T('dg-battle')},{T('dw-talk')},.dg-sheet,{T('dw-toast')}").count(): break
                continue
            if pg.locator(f'[data-testid="dw-e-{k}"]').count(): g.tap(k, wait); still()
            elif not h: pg.wait_for_timeout(500)
            g.talk(); pg.wait_for_timeout(300); calm()
        if not done(): shot('fail'); print('     stood at', J("()=>JSON.stringify([window.__dw.at(),window.__dw.era(),window.__dw.fans(),window.__dw.guide('" + k + "')])"), g.map(), 'step', g.step())
        return done()
    # ---- the road of the story
    bag = {k: 24 for d in L['nodes'].values() for k in [d['give']]}; bag[L['rare']] = 12; bag.update(m_wool=20, m_vine=30, m_chip=30, m_rail=24, m_drift=24, m_persim=24)
    J("(o)=>window.__dw.give(o)", bag); pg.wait_for_timeout(300); goto('town'); names = list(L['maps'])
    for s in range(from_, L['end']):
        S = L['steps'][s - from_]; goto(S['at']); pg.wait_for_timeout(2700); s == from_ and (g.talk(), pg.wait_for_timeout(400)); shot(f'{s}_{S["at"]}'); then = lambda: g.step() > s
        if S['at'] == 'top': over(32, 9)
        if S.get('who'):
            key = S['who']
            if s == from_: # look at the picture that opens the land
                e = J("(k)=>window.__dw.guide(k)", key); g.tap(key, 16); pg.wait_for_timeout(700); shot('pic'); ok(pg.locator(T('dw-pic')).count() == 1, f'{s}: a wide picture opens the land'); g.talk()
            pos = next(([*L['peopleAt'][S['at']][q_[1]], q_[4]] for q_ in L['people'].get(S['at'], []) if q_[0] == key and len(q_) > 4), None); goal = J('()=>JSON.stringify(window.__dw.goal())'); ok(not pos or goal != 'null', f'{s}: the arrow knows the other time {goal}'); ok(do(key, then, at=pos), f'{s}: talk to {key}')
            if s + 1 == L['end']: ok(L['suitEnd'] in st()['suits'], f'part {n} ends with its costume')
        elif S.get('trail'):
            for i in range(3): ok(do(f't{i}', lambda: then() or st()['done'].get(f"{S['trail']}_{i}")), f'{s}: mark {i + 1}'); i == 1 and shot('trail')
            g.talk(); ok(then(), f'{s}: all three')
        elif S.get('gate'): f = L['fix'][S['gate']]; ok(do('lev0' if 'lever' in f else 'ray0' if 'ray' in f else S['gate'], then), f"{s}: {f['key']}")
        else:
            key = J("()=>window.__dw.ents().find(e=>e.mark==='ask'&&(e.type==='wild'))?.key"); ok(key, f'{s}: the foe stands there'); key and ok(do(key, then, 9, 14), f"{s}: won against {S['foe']}")
        g.talk(); pg.wait_for_timeout(500)
    pg.wait_for_timeout(3600)
    # ---- the three stories beside the road
    for k, X in L['side'].items():
        goto(X['at']); pg.wait_for_timeout(500)
        if X['at'] == 'top': over(5, 9)
        ok(do(X['who'], lambda: q(k) in (1, 2)), f'{k}: asked'); pg.wait_for_timeout(300)
        if X['kind'] == 'race':
            pg.wait_for_timeout(3300)
            for i, sp_ in enumerate(X['spots']): J("([x,y])=>window.__dw.hop(x,y)", sp_[1:3]); pg.wait_for_timeout(430)
            pg.wait_for_timeout(1800); g.talk(); pg.wait_for_timeout(500); calm()
        elif X['kind'] == 'spots':
            for i, sp_ in enumerate(X['spots']):
                goto(sp_[0]); pg.wait_for_timeout(400); sp_[0] == 'top' and over(3, 11)
                if len(sp_) > 3 and J("()=>window.__dw.era()") != (sp_[3] == 'now'): J("([x,y])=>window.__dw.hop(x,y)", sp_[1:3]); pg.wait_for_timeout(200); pg.locator(T('dw-flip')).evaluate('e=>e.click()'); pg.wait_for_timeout(700)
                ok(do(f'{k}{i}', lambda: i in st()['q'].get(k, {}).get('got', []), at=sp_[1:]), f'{k}: place {i + 1}')
            goto(X['at']); pg.wait_for_timeout(300); do(X['who'], lambda: q(k) == 2)
        else: do(X['who'], lambda: q(k) == 2)
        ok(q(k) == 2 and X['res'] in st()['res'], f'{k}: done, one more in the town'); pg.wait_for_timeout(2300)
    # ---- the chests
    for c in [c for M in L['maps'] for c in [(M, *x) for x in L['maps'][M].get('chests', [])]]:
        goto(c[0]); pg.wait_for_timeout(300)
        if c[0] == 'top': over(c[2], c[3])
        ok(do(c[1], lambda: st()['done'].get(c[1]), at=c[2:]), f'chest {c[1]} on {c[0]}')
    # ---- what the land asks
    pay = lambda k: st()['nodes'].get(f'deed:{k}', 0) > 0; D = "const D=await import('/src/lib/dg/deeds.js');"
    if n == 5:
        goto('dock'); pg.wait_for_timeout(500); J("()=>window.__dw.rest(99)")
        for _ in range(60):
            if pay('parts'): break
            J("async()=>{%s const c=window.__dw.clk();for(let i=0;i<5;i++){if(!document.querySelector(`[data-testid=dw-e-part${i}]`))continue;const p=D.partAt(i,c+.05);if(p&&p.x>400&&p.x<690){window.__dw.hop(p.x/32,p.y/32);return}}}" % D); pg.wait_for_timeout(160); _ == 6 and shot('deed')
        ok(pay('parts'), 'five parts off the belt')
    if n == 6:
        goto('square'); pg.wait_for_timeout(500); ok(do('g_board', lambda: pg.locator(T('dw-photo')).count() == 1), 'an old photograph'); pg.wait_for_timeout(900); shot('deed'); pg.locator(T('dw-close')).click(); v = J("()=>window.__dw.view()"); goto(v[0]); pg.wait_for_timeout(400); J("([m,x,y])=>window.__dw.hop(x,y)", v); pg.wait_for_timeout(200)
        if J("()=>window.__dw.era()"): pg.locator(T('dw-flip')).evaluate('e=>e.click()'); pg.wait_for_timeout(800)
        ok(do('view', lambda: pay('photo')), 'taken again from the same place')
    if n == 7:
        goto('hall'); pg.wait_for_timeout(500); shot('deed'); way = J("async()=>{const {light,way}=await import('/src/lib/dg/light.js'),{build}=await import('/src/lib/dg/maps.js');const m=build('hall'),S=window.__dw.stars(),w=m.wing;for(let b=0;b<2**w.length;b++){const st={...window.__dw.fans()};w.forEach((i,k)=>st[i]=b>>k&1);const L=light(m,st,S);if([1,2,3].every(i=>L.lit.has(i)))return w.filter((i,k)=>way(m,window.__dw.fans(),i)!==(b>>k&1))}return null}"); ok(way, f'the three crystals can be lit {way}')
        for i in way or []: act({'kind': 'turn', 'i': i}); pg.wait_for_timeout(200); g.talk()
        pg.wait_for_timeout(1800); shot('deed2'); ok(pay('stars'), 'one beam through three crystals')
    if n == 8:
        goto('bags'); pg.wait_for_timeout(500); shot('deed')
        for i in range(3): do(f'case{i}', lambda: pg.locator(T('dw-carry')).count(), 8, 14); ok(do(f'lamp8{i}', lambda: pay('bags') or not pg.locator(f'[data-testid="dw-e-case{i}"]').count() and not pg.locator(T('dw-carry')).count(), 8, 14), f'suitcase {i + 1}')
        pg.wait_for_timeout(1500); ok(pay('bags'), 'three suitcases')
    calm()
    # ---- the hand on the machines
    if n == 5:
        goto('line'); pg.wait_for_timeout(500); J("()=>{window.__dw.rest(99);window.__dw.hop(14.8,22.2)}"); pg.keyboard.down('ArrowLeft'); pg.wait_for_timeout(330); shot('ride'); ok(J("()=>window.__dw.busy()"), 'on the belt'); pg.keyboard.up('ArrowLeft'); still(); a = J("()=>window.__dw.at()"); ok(a['x'] < 10.2 * 32, f'carried to the other side {a}')
        goto('stamp'); pg.wait_for_timeout(500); J("()=>{window.__dw.rest(99);window.__dw.hop(14,23.8);window.__dw.clk(1.7)}"); pg.wait_for_timeout(60); J("()=>window.__dw.hop(14,21.4)"); hit = False
        for _ in range(12): pg.wait_for_timeout(80); hit = hit or pg.locator('.dw-me.flat').count() > 0; _ == 5 and shot('flat')
        ok(hit, 'a hammer flattens'); pg.wait_for_timeout(900); ok(J("()=>window.__dw.at().y") > 22.6 * 32, 'and he is back on firm floor'); g.tap
        J("()=>window.__dw.walk(14,17.8)"); r = any(pg.wait_for_timeout(200) or J("()=>window.__dw.at().y") < 18.8 * 32 for _ in range(60)); ok(r and not pg.locator('.dw-me.flat').count(), 'sent past a hammer he waits for the beat')
    if n == 6:
        goto('paddy'); pg.wait_for_timeout(500); J("()=>{window.__dw.rest(99);window.__dw.hop(25,20.4)}"); pg.wait_for_timeout(200); e = J("()=>window.__dw.era()"); pg.locator(T('dw-flip')).evaluate('e=>e.click()'); pg.wait_for_timeout(500); ok(e == J("()=>window.__dw.era()"), 'no flip into the water'); J("()=>window.__dw.hop(20,20.4)"); pg.keyboard.press('q'); pg.wait_for_timeout(300); shot('flip'); pg.wait_for_timeout(700); ok(e != J("()=>window.__dw.era()"), 'Q flips')
    if n == 8:
        goto('bags'); pg.wait_for_timeout(500); J("()=>{window.__dw.rest(99);window.__dw.hop(9,9.6);window.__dw.clk(3.2)}"); y = J("()=>window.__dw.at().y"); pg.wait_for_timeout(1500); shot('lean'); a = J("()=>window.__dw.at()"); ok(abs(a['y'] - y) > 20 or abs(a['x'] - 9 * 32) > 20, f'the trunk pushes {y} {a}')
        J("()=>window.__dw.walk(47,9)"); r = any(pg.wait_for_timeout(500) or J("()=>window.__dw.at().x") > 45 * 32 for _ in range(90)); ok(r, 'one tap through the whole luggage car')
    # ---- the town
    goto('town'); J("(o)=>window.__dw.give(o)", bag); pg.wait_for_timeout(300)
    for k in own[n - 5]: g.tap(f'lot_{k}', 24); pg.locator(T('dw-build')).click(); pg.wait_for_timeout(3800); ok(st()['lots'].get(k), f'{k} is built'); g.tap(f'lot_{k}', 18); pg.wait_for_timeout(500); shot('lot_' + k); pg.locator(T('dw-snap')).count() and (pg.locator(T('dw-snap')).click(), pg.wait_for_timeout(500), ok(pg.locator(T('dw-snap')).is_disabled(), 'one picture a day')); pg.locator(T('dw-close')).click(); pg.wait_for_timeout(300)
    shot('town')
    for t in ('gear', 'bag', 'wear', 'book', 'story', 'map'):
        if not pg.locator(T('dw-menu-sheet')).count(): pg.locator(T('dw-menu')).click(); pg.wait_for_timeout(300)
        pg.locator(T(f'dw-tab-{t}')).click(); pg.wait_for_timeout(450)
        if t == 'map': pg.locator(T(f'dw-area-{n}')).click(); pg.wait_for_timeout(250)
        if t == 'wear': pg.locator(T('dw-suit-' + L['suitEnd'])).click(); h = [x for x in L['heads'] if x in st()['heads']]; h and pg.locator(T('dw-head-' + h[-1])).click(); pg.wait_for_timeout(300)
        shot('q_' + t); d = J("()=>{const e=document.querySelector('.dg-sheet-in');return e.scrollWidth-e.clientWidth}"); ok(d <= 1, f'{t}: nothing hangs out ({d})')
    ok(not g.errs, f'no errors {g.errs[:3]}'); return g
if __name__ == '__main__':
    what = sys.argv[3] if len(sys.argv) > 3 else 'all'
    with sync_playwright() as p:
        for n in (5, 6, 7, 8):
            if what in ('all', str(n)): print('== region', n, flush=True); land(p, n).b.close()
    print('FAILS', len(w.fails)); sys.exit(1 if w.fails else 0)
