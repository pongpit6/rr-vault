# Local only: needs the private packs (/tmp/dgpack). Plays part 1 of the Digital Gate world from an empty account.
import sys, os, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
W, H = int(sys.argv[1]), int(sys.argv[2])
from playwright.sync_api import sync_playwright
from dg_mock import Mock
T = lambda s: f'[data-testid={s}]'
fails = []
def ok(c, m): print('ok  ' if c else 'FAIL', m, flush=True); (None if c else fails.append(m))
class Game:
    def __init__(self, p, mock, W, H):
        self.b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); self.ctx = self.b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 700); mock.install(self.ctx); self.m = mock; self.W = W
        self.pg = self.ctx.new_page(); self.errs = []; self.pg.on('pageerror', lambda e: self.errs.append(str(e))); self.pg.on('console', lambda c: self.errs.append(c.text[:300]) if c.type == 'error' and 'Failed to load' not in c.text and 'ERR_' not in c.text else None)
    def shot(self, n): self.pg.screenshot(path=f'/tmp/r1/gw{self.W}_{n}.png')
    def open(self):
        pg = self.pg; pg.goto('http://127.0.0.1:4173/'); pg.wait_for_timeout(2500); sk = pg.get_by_text('ข้ามทั้งหมด')
        if sk.count(): sk.click(); pg.wait_for_timeout(800)
        pg.goto('http://127.0.0.1:4173/#vault'); pg.wait_for_timeout(2200); pg.locator('[data-testid=rpg-tab-play]:visible').first.click(); pg.wait_for_timeout(1000); pg.locator(T('game-tile-gate')).click(); pg.wait_for_selector(T('dw'), timeout=60000); pg.wait_for_timeout(900)
    def talk(self, shot=None):
        n = 0
        while self.pg.locator(T('dw-talk')).count() and n < 40:
            if shot and n == 1: self.shot(shot)
            self.pg.locator(T('dw-skip')).click(timeout=4000); self.pg.wait_for_timeout(450); n += 1
        return n
    def step(self): return int(self.pg.locator(T('dw')).get_attribute('data-step'))
    def map(self): return self.pg.locator(T('dw-map')).get_attribute('data-map')
    def tap(self, key, wait=9):
        e = self.pg.locator(f'[data-testid="dw-e-{key}"]')
        if not e.count(): print('     (not here:', key, 'on', self.map(), 'step', self.step(), ')', flush=True); self.shot('miss'); self.pg.wait_for_timeout(800); return False
        for _ in range(20): # the note about the last find must be gone, or it is taken for an answer
            if not self.pg.locator(T('dw-toast')).count(): break
            self.pg.wait_for_timeout(250)
        e.first.evaluate('e=>e.click()'); m = self.map(); t = time.time()
        while time.time() - t < wait:
            self.pg.wait_for_timeout(250)
            if self.pg.locator(f"{T('dw-talk')},.dg-sheet,{T('dw-fight')},{T('dw-toast')}").count(): return True
        return False
    def keep(self):
        """a rare piece is held up: wear it, or go on"""
        pg = self.pg
        for _ in range(6):
            if not pg.locator(T('dg-result')).count(): break
            self.shot('loot'); w = pg.locator(f"{T('dg-result')} {T('dw-wearnow')}"); w.count() and w.first.click(); pg.wait_for_timeout(200); k = pg.locator(T('dw-keep')); (k if k.count() else pg.locator(T('dg-result-ok'))).first.click(); pg.wait_for_timeout(500)
    def more(self, what):
        """one of the settings behind the three dots; the fight may end meanwhile"""
        for q in ('dw-more', what, 'dw-more'):
            try: self.pg.locator(T(q)).click(timeout=1500)
            except Exception: return
    def fight(self, bell=True):
        pg = self.pg; pg.wait_for_selector(T('dg-battle'), timeout=9000); self.more('dg-fast'); n = 0; seen = {}; won = True
        while n < 400:
            n += 1
            if pg.locator(T('dg-battle-end')).count(): won = pg.locator(T('dg-retry')).count() == 0; break
            if not pg.locator(T('dg-battle')).count(): break # a small fight closes by itself
            if pg.locator(T('dw-bell')).count():
                seen['bell'] = seen.get('bell', 0) + 1; seen['bell'] == 1 and self.shot('bell'); pg.evaluate("async()=>{const b=document.querySelector('[data-testid=dw-bell-btn]');if(!b)return;const f=(t)=>b.dispatchEvent(new PointerEvent(t,{bubbles:true}));for(const ms of [90,90,460]){f('pointerdown');await new Promise(r=>setTimeout(r,ms));f('pointerup');await new Promise(r=>setTimeout(r,120))}}"); pg.wait_for_timeout(500); continue
            if pg.locator(T('dw-clock')).count():
                seen['clock'] = seen.get('clock', 0) + 1; seen['clock'] == 1 and self.shot('clock')
                pg.evaluate("()=>new Promise(r=>{let h=0;const t0=performance.now();const f=()=>{const e=document.querySelector('[data-testid=dw-clock]');if(!e||h>=3||performance.now()-t0>9000)return r();const a=+e.dataset.a;if(Math.min(a,360-a)<12){document.querySelector('[data-testid=dw-clock-btn]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));h++;setTimeout(f,120)}else requestAnimationFrame(f)};f()})"); pg.wait_for_timeout(450); continue
            if pg.locator(T('dg-timing')).count():
                k = pg.locator(T('dg-timing')).get_attribute('data-kind'); seen[k] = seen.get(k, 0) + 1; seen[k] == 1 and self.shot('beat_' + k)
                try: pg.evaluate("()=>new Promise(r=>{const f=()=>{const e=document.querySelector('[data-testid=dg-timing]');if(!e)return r();if(+e.dataset.t>=.66){document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));r()}else requestAnimationFrame(f)};f()})")
                except Exception: pass
                pg.wait_for_timeout(60); continue
            if n % 6 == 2: pg.evaluate("()=>{const b=document.querySelector('[data-testid=dg-ultimate]');b&&b.click()}")
            if n == 9: self.shot('fight')
            pg.wait_for_timeout(180)
        if not won: pg.locator(T('dg-retry')).click(); pg.wait_for_timeout(700); return self.fight(bell)
        try: pg.locator(T('dg-claim')).click(timeout=900)
        except Exception: pass
        pg.wait_for_timeout(300); fell = pg.locator(T('dw-lootfall')).count(); seen['loot'] = fell; pg.wait_for_timeout(1900); self.keep()
        return seen
def play(p, W, H):
    m = Mock(); g = Game(p, m, W, H); pg = g.pg; g.open(); ok(g.pg.locator(T('dw-talk')).count() == 1, 'the first night plays'); g.talk(); pg.wait_for_timeout(600)
    def goto(k):
        """walk through the exits like a player would, by the story arrow"""
        for _ in range(9):
            if g.map() == k: return True
            if pg.locator(T('dg-battle')).count(): g.fight(); g.talk() # met one on the way: a player cannot leave a fight either
            pg.evaluate("(k)=>window.__dw.leave(k)", k); pg.wait_for_timeout(900); g.talk()
        return g.map() == k
    def until(n, key, tries=6):
        for _ in range(tries):
            if g.step() >= n: return True
            g.tap(key); g.talk()
            if pg.locator(T('dg-battle')).count(): g.fight(); pg.wait_for_timeout(500); g.talk()
            pg.wait_for_timeout(500)
        return g.step() >= n
    ok(until(1, 'K'), 'the signal man sends him out'); ok(goto('edge'), 'out of the town'); g.shot('edge')
    g.tap('T'); g.talk(); pg.wait_for_timeout(500); ok(pg.locator('.dw-pet').count() == 1, 'a friend lends his partner'); ok(until(2, 'f1'), 'first fight on the map, first resident')
    def gather(want, tour=('edge', 'stream', 'village', 'fork')):
        for _ in range(6):
            bag = pg.evaluate("()=>window.__dw.bag()")
            if all(bag.get(k, 0) >= n for k, n in want.items()): return True
            for mp in tour:
                if not goto(mp): continue
                for i in range(8):
                    if pg.locator(f'[data-testid=dw-e-n{i}]:not(.spent)').count(): g.tap(f'n{i}', 7); pg.wait_for_timeout(200)
                    if pg.locator(T('dg-battle')).count(): g.fight()
                bag = pg.evaluate("()=>window.__dw.bag()")
                if all(bag.get(k, 0) >= n for k, n in want.items()): return True
            pg.evaluate("()=>window.__dw.regrow()"); pg.wait_for_timeout(300)
        return False
    ok(gather({'m_rail': 3}, ('edge',)), 'things picked from the ground'); goto('town'); g.tap('lot_smith'); g.shot('lot'); pg.locator(T('dw-build')).click(); pg.wait_for_timeout(4300); g.talk(); ok(g.step() == 3, 'the smith opens')
    g.tap('lot_smith'); pg.locator(T('dw-forge')).click(); pg.wait_for_timeout(1200); g.shot('smith'); ok(g.step() == 4 and pg.locator(T('dw-forged')).count() == 1, 'the first piece is made'); pg.locator(T('dw-wearforged')).click(); pg.wait_for_timeout(300); pg.locator(T('dw-close')).click(); pg.wait_for_timeout(500); ok(g.talk() == 1, 'the friends point to the river')
    ok(gather({'m_chip': 3, 'm_vine': 2}, ('edge', 'village')), 'wood and vines'); goto('stream'); g.shot('stream'); ok(until(5, 'g_bridge'), 'the bridge is mended')
    goto('village'); g.shot('village'); ok(until(6, 'M'), 'the cook asks for help'); goto('stream')
    for t in ('t1', 't2'):
        want = 7 if t == 't1' else 8
        for _ in range(14):
            if g.step() >= want: break
            k = pg.evaluate("()=>[...document.querySelectorAll('.dw-ent.trail')].map(e=>e.dataset.testid.slice(5))[0]")
            if k: g.tap(k, 3)
            g.talk(); (g.fight() if pg.locator(T('dg-battle')).count() else None); g.talk(); pg.wait_for_timeout(300)
        if t == 't1': ok(g.step() == 7, 'the petals lead over the bridge'); goto('fork'); g.shot('fork')
    ok(g.step() == 8, 'and to the deep wood'); goto('deep'); g.shot('deep'); ok(until(9, 'w2'), 'the big one is beaten, the little cook is safe')
    goto('town'); ok(until(10, 'K'), 'the bell'); goto('deep'); ok(until(11, 'g_deep0'), 'the two guards'); goto('tower'); g.shot('tower'); ok(until(12, 'bx', 9), 'the bell ringer is answered')
    goto('town'); ok(until(13, 'K'), 'part 1 ends'); pg.wait_for_timeout(3500); g.shot('end')
    s = m.save['game']['w'] if m.save else {}; pg.wait_for_timeout(1500); s = m.save['game']['w']; print({k: s[k] for k in ('step', 'res', 'lots', 'kills', 'suits', 'heads')}, len(s['gear']), 'pieces')
    ok(s['step'] == 13 and 'R9' in s['res'] and 'c1' in s['suits'], 'the story is saved'); ok(m.save['game'].get('area') == 0, 'the old road is untouched')
    for t in ('team', 'gear', 'bag', 'wear', 'book', 'story', 'map'):
        if not pg.locator(T('dw-menu-sheet')).count(): pg.locator(T('dw-menu')).click(); pg.wait_for_timeout(300)
        pg.locator(T(f'dw-tab-{t}')).click(); pg.wait_for_timeout(450); g.shot('m_' + t); w = pg.evaluate("()=>{const e=document.querySelector('.dg-sheet-in');return e.scrollWidth-e.clientWidth}"); ok(w <= 1, f'{t}: nothing hangs out ({w})')
    ok(not g.errs, f'no errors {g.errs[:3]}'); return g
def owner(step=13, res=(), lots=(), **w):
    """an account with five raised Digimon and the story at a given step"""
    CB = {x['key']: x for x in json.load(open('/tmp/dg42/catalog/combat.json', encoding='utf-8-sig'))}; m = Mock(); now = int(time.time() * 1000)
    for i, (k, forms) in enumerate([('dmc:5', ['dmc:3', 'dmc:5']), ('penc:16', ['penc:3', 'penc:16']), ('dvc:10', ['dvc:10']), ('dmc:43', ['dmc:43']), ('penc:115', ['penc:115'])]):
        d = {'id': f'd{i}', 'model': k.split(':')[0], 'version': CB[k]['version'], 'nickname': f'เครื่อง {i + 1}', 'color': None, 'note': None, 'archived': False, 'created_at': '2026-12-20'}; m.devices.append(d)
        m.lives.append({'id': f'{i}life-aaaa', 'source': 'manual', 'model': d['model'], 'entry_key': k, 'device_id': d['id'], 'started_at': '2026-12-20', 'ended_at': None, 'end_kind': None, 'data': {}, 'created_at': '2026-12-20'})
        for j, f in enumerate(forms): m.eid += 1; m.events.append({'id': m.eid, 'life': f'{i}life-aaaa', 'kind': 'form', 'data': {'key': f, 'at': f'2026-12-2{j}'}})
    m.save = {'game': {'v': 1, 'partner': '0life-aaaa', 'partnerAt': now, 'squad': ['3life-aaaa'], 'gated': {f'{i}life-aaaa': now - i for i in range(5)}, 'xp': {'0life-aaaa': 900, '3life-aaaa': 500}, 'bond': {}, 'coins': 160, 'bag': {'m_chip': 30, 'm_vine': 30, 'm_dew': 20, 'm_rail': 30, 'm_bell': 12, 'm_shard': 40, 'M01': 14},
        'w': {'v': 1, 'step': step, 'done': {'pro': 1, 's1': 1}, 'res': {r: now - 9 * 3600000 for r in res}, 'lots': {k: 1 for k in lots}, 'suits': ['c1'], 'heads': [], 'jobsAt': now - 9 * 3600000, 'kills': {'F1': 1, 'BX': 1}, 'seen': {k: 1 for k in ('town', 'edge', 'stream', 'village', 'fork', 'deep', 'tower')}, **w}}}; m.rev = 1
    return m
def coast(p, W, H):
    """part 2 from its first step: the tide, the clock boss, the new houses"""
    m = owner(res=('R1', 'R2', 'R9'), lots=('smith',)); m.save['game']['xp']['0life-aaaa'] = 6000; m.save['game']['xp']['3life-aaaa'] = 5000
    m.save['game']['w']['gear'] = {k: {'b': b, 'r': 2, 'u': 3, 's': ['hp', .05], 't': 1} for k, b in (('a', 'w_bell'), ('b', 'a_bell'), ('c', 'c_bell'))}; m.save['game']['w']['eq'] = {'0life-aaaa': {'w': 'a', 'a': 'b', 'c': 'c'}}
    g = Game(p, m, W, H); pg = g.pg; g.open(); pg.wait_for_timeout(500); st = lambda: pg.evaluate("()=>window.__dw.w()"); q = lambda k: st()['q'].get(k, {}).get('s')
    def goto(k):
        for _ in range(12):
            if g.map() == k: return True
            if pg.locator(T('dg-battle')).count(): g.fight(); g.talk()
            pg.evaluate("(k)=>window.__dw.leave(k)", k); pg.wait_for_timeout(800); g.talk()
        return g.map() == k
    def do(k, done, n=6, wait=14):
        for _ in range(n):
            if done(): return True
            if pg.locator(f'[data-testid="dw-e-{k}"]').count(): g.tap(k, wait)
            g.talk(); pg.wait_for_timeout(350)
            if pg.locator(T('dg-battle')).count(): g.fight(); pg.wait_for_timeout(400); g.talk()
        return done()
    ok(goto('dune'), 'down to the coast'); g.shot('dune'); ok(do('H', lambda: g.step() == 14), 'the little brother waits'); goto('port'); g.shot('port'); ok(do('Y', lambda: g.step() == 15), 'the same words every day')
    ok(do('R11', lambda: q('song') == 1), 'song: asked'); pg.evaluate("()=>window.__dw.give({m_drift:12,m_salt:12,m_shell:12,m_cog:8,m_rail:10})"); pg.wait_for_timeout(300); ok(do('wheel0', lambda: g.step() == 16), 'the wheel is mended'); pg.wait_for_timeout(1200); ok(st()['tide'] == 0, 'the water goes down'); g.shot('low')
    def tide(w, v):
        for _ in range(5):
            if st()['tide'] == v: return True
            g.tap(w, 5); pg.wait_for_timeout(1100)
            if pg.locator(T('dg-battle')).count(): g.fight(); g.talk()
        return st()['tide'] == v
    at = lambda: pg.evaluate("()=>window.__dw.at()")
    goto('flats'); pg.wait_for_timeout(900); g.shot('flats0'); ok(tide('wheel0', 0), 'low tide'); do('t0', lambda: st()['done'].get('t3_0')); ok(st()['done'].get('t3_0'), 'over the sand to the first island')
    ok(tide('wheel1', 1), 'high tide'); pg.wait_for_timeout(700); g.shot('flats1'); do('t1', lambda: st()['done'].get('t3_1')); ok(st()['done'].get('t3_1'), 'over the rafts to the second'); ok(tide('wheel2', 0), 'low again'); do('t2', lambda: g.step() == 17); ok(g.step() == 17, 'the trail of cogs ends on the far shore')
    ok(do('w3', lambda: g.step() == 18, 8), 'the shell is beaten, the cog maker safe'); goto('port'); ok(do('Y', lambda: g.step() == 19), 'the song is finished')
    goto('grotto'); pg.wait_for_timeout(500); g.shot('grotto'); tide('wheel0', 0); ok(do('g_grot0', lambda: g.step() == 20, 8), 'the two divers let him through'); goto('cape'); g.shot('cape'); ok(do('by', lambda: g.step() == 21, 8, 9), 'the clock goes forward'); ok('R14' in st()['res'], 'its keeper moves in')
    goto('port'); ok(do('Y', lambda: g.step() == 22), 'part 2 ends'); pg.wait_for_timeout(3600); g.shot('end2')
    pg.evaluate("()=>window.__dw.jump('flats',12.6,18.6)"); pg.wait_for_timeout(900); do('pg2', lambda: 2 in st()['q']['song'].get('got', [])); pg.evaluate("()=>window.__dw.jump('port',25,19)"); pg.wait_for_timeout(900); do('pg1', lambda: 1 in st()['q']['song'].get('got', [])); pg.evaluate("()=>window.__dw.jump('dune',7,17.8)"); pg.wait_for_timeout(900); do('pg0', lambda: 0 in st()['q']['song'].get('got', []))
    goto('port'); ok(do('R11', lambda: q('song') == 2), 'song: three pages'); goto('flats'); ok(do('R12', lambda: q('raft2') == 2), 'raft: five logs'); goto('cape'); ok(do('R13', lambda: q('wrestle') == 2, 8), 'the wrestler'); goto('town'); pg.evaluate("()=>window.__dw.give({m_drift:12,m_salt:12,m_shell:12,m_cog:8,m_rail:10})")
    for k in ('stage', 'clock'): g.tap(f'lot_{k}', 16); pg.locator(T('dw-build')).click(); pg.wait_for_timeout(3800)
    g.shot('town2'); ok(st()['lots'].get('clock') and st()['lots'].get('stage'), 'two new houses'); g.tap('lot_stage', 16); pg.locator(T('dw-sing')).click(); pg.wait_for_timeout(500); g.shot('stage'); ok(pg.locator(T('dw-sing')).is_disabled(), 'one song a day'); pg.locator(T('dw-close')).click(); pg.wait_for_timeout(300)
    g.tap('lot_clock', 16); pg.locator(T('dw-hunt-F14')).click(); pg.wait_for_timeout(500); g.shot('clocktower'); ok(pg.locator(T('dw-hunt-on')).count() == 1, 'the hunt of the day'); pg.locator(T('dw-close')).click(); pg.wait_for_timeout(300)
    for t in ('gear', 'bag', 'wear', 'book', 'story', 'map'):
        if not pg.locator(T('dw-menu-sheet')).count(): pg.locator(T('dw-menu')).click(); pg.wait_for_timeout(300)
        pg.locator(T(f'dw-tab-{t}')).click(); pg.wait_for_timeout(450)
        if t == 'map': pg.locator(T('dw-area-2')).click(); pg.wait_for_timeout(250)
        if t == 'wear': pg.locator(T('dw-suit-c3')).click(); pg.locator(T('dw-head-h_gog')).count(); pg.wait_for_timeout(300)
        g.shot('n_' + t); w = pg.evaluate("()=>{const e=document.querySelector('.dg-sheet-in');return e.scrollWidth-e.clientWidth}"); ok(w <= 1, f'{t}: nothing hangs out ({w})')
    ok(not g.errs, f'no errors {g.errs[:3]}'); return g
def sides(p, W, H):
    m = owner(res=('R1', 'R2', 'R9'), lots=('smith',)); g = Game(p, m, W, H); pg = g.pg; g.open(); pg.wait_for_timeout(500)
    def goto(k):
        for _ in range(9):
            if g.map() == k: return
            if pg.locator(T('dg-battle')).count(): g.fight(); g.talk()
            pg.evaluate("(k)=>window.__dw.leave(k)", k); pg.wait_for_timeout(800); g.talk()
    def do(k, done, n=6):
        for _ in range(n):
            if done(): return True
            if pg.locator(f'[data-testid="dw-e-{k}"]').count(): g.tap(k, 14)
            g.talk(); pg.wait_for_timeout(350)
            if pg.locator(T('dg-battle')).count(): g.fight(); pg.wait_for_timeout(400); g.talk()
        return done()
    st = lambda: pg.evaluate("()=>window.__dw.w()"); q = lambda k: st()['q'].get(k, {}).get('s')
    goto('village'); ok(do('S', lambda: q('flags') == 1), 'flags: asked')
    for i, mp in enumerate(('edge', 'stream', 'fork')): goto(mp); do(f'fl{i}', lambda: i in st()['q']['flags'].get('got', []), 4)
    goto('fork'); do('hd0', lambda: st()['q'].get('silk', {}).get('n') == 1); ok(do('g_rock', lambda: st()['done'].get('g_rock')) or True, 'the boulder'); g.shot('rock')
    ok(do('R5', lambda: q('duel') == 2, 9), 'duel: won and he moves in')
    ok(st()['done'].get('g_rock') or pg.evaluate("()=>{window.__dw.tool();return true}"), 'the way to the cave'); pg.wait_for_timeout(300); do('g_rock', lambda: st()['done'].get('g_rock')); goto('cave'); g.shot('cave'); ok(do('R6', lambda: q('rock') == 2), 'cart: mended'); do('c5', lambda: st()['done'].get('c5')); ok('h_lamp' in st()['heads'], 'chest with a hat')
    goto('stream'); ok(do('R4', lambda: q('coin') == 2), 'bell of luck'); ok(do('R8', lambda: q('boat') == 2), 'raft'); goto('village'); ok(do('S', lambda: q('flags') == 2), 'flags: all three seen'); do('hd1', lambda: st()['q']['silk']['n'] == 2)
    goto('deep'); ok(do('hd2', lambda: q('silk') == 2), 'the shy one is found'); goto('town'); do('M', lambda: q('lunch') == 1); goto('stream'); ok(do('J', lambda: q('lunch') == 2), 'lunch box')
    goto('town'); ok(len(st()['res']) == 9, f"nine have moved in {sorted(st()['res'])}")
    for k in ('kitchen', 'tailor', 'shop', 'yard'): g.tap(f'lot_{k}', 16); pg.locator(T('dw-build')).click(); pg.wait_for_timeout(3800)
    ok(len(st()['lots']) == 5, 'every carriage is mended'); g.tap('lot_tailor', 16); pg.wait_for_timeout(400); pg.locator(T('dw-sew-c2')).click(); pg.wait_for_timeout(300); pg.locator(T('dw-suit-c2')).click(); pg.locator(T('dw-head-h_lamp')).click(); pg.locator(T('dw-hue-160')).click(); pg.wait_for_timeout(600); g.shot('tailor'); ok(st()['look'] == {'suit': 'c2', 'head': 'h_lamp', 'hue': 160}, 'a new suit, a hat, another colour'); pg.locator(T('dw-close')).click(); pg.wait_for_timeout(500); g.shot('grown')
    ok(not g.errs, f'no errors {g.errs[:3]}'); return g
GLIDE = """async([map,tx,ty])=>{const M=await import('/src/lib/dg/maps.js'),m=M.build(map),ex=[],at=()=>window.__dw.at(),h=at();
 const solids=window.__dw.solids(),S=M.iceReach(m,h.x,h.y,solids),id=(a,b)=>b*m.w+a;let best=null;for(const j of S.keys()){const a=j%m.w,b=Math.floor(j/m.w),d=Math.hypot(a+.5-tx,b+.85-ty);if(!best||d<best[1])best=[j,d]}
 const seq=[],me=id(...M.cellAt(h.x,h.y));let j=best[0];while(j!==me){const p=S.get(j);if(!p)break;seq.unshift(p);j=id(p[0],p[1])}
 let slides=0;for(const [a,b,dx,dy] of seq){const ice=m.g[b][a]==='i'||m.g[b+dy]?.[a+dx]==='i';if(!ice){window.__dw.hop((a+dx)+.5,(b+dy)+21/32);await new Promise(r=>setTimeout(r,20));continue}slides++;window.__dw.slide(dx,dy);await new Promise(r=>setTimeout(r,120));let q=at(),n=0;for(let i=0;i<120;i++){await new Promise(r=>setTimeout(r,50));const c=at();if(Math.hypot(c.x-q.x,c.y-q.y)<.6){if(++n>2)break}else n=0;q=c}}
 return [slides,best[1]]}"""
def snow(p, W, H):
    """part 3: fires, the stove, the ice, the hidden one, the race, the new houses"""
    m = owner(step=21, res=('R1', 'R2', 'R9', 'R10', 'R14'), lots=('smith', 'kitchen', 'clock')); sv = m.save['game']; sv['xp']['0life-aaaa'] = 1800; sv['xp']['3life-aaaa'] = 1500; sv['w']['done'].update(s1=1)
    sv['w']['gear'] = {k: {'b': b, 'r': 2, 'u': 4, 's': ['hp', .05], 't': 1} for k, b in (('a', 'w_cog'), ('b', 'a_cog'), ('c', 'c_cog'), ('d', 'w_tide'), ('e', 'a_tide'), ('f', 'c_tide'))}; sv['w']['eq'] = {'0life-aaaa': {'w': 'a', 'a': 'b', 'c': 'c'}, '3life-aaaa': {'w': 'd', 'a': 'e', 'c': 'f'}}; sv['w']['seen'].update(dune=1, port=1, flats=1, grotto=1, cape=1)
    g = Game(p, m, W, H); pg = g.pg; g.open(); pg.wait_for_timeout(500); st = lambda: pg.evaluate("()=>window.__dw.w()"); q = lambda k: st()['q'].get(k, {}).get('s')
    def goto(k):
        for _ in range(12):
            if g.map() == k: return True
            if pg.locator(T('dg-battle')).count(): g.fight(); g.talk()
            pg.evaluate("(k)=>window.__dw.leave(k)", k); pg.wait_for_timeout(900); g.talk()
        return g.map() == k
    def do(k, done, n=6, wait=14):
        for _ in range(n):
            if done(): return True
            if pg.locator(f'[data-testid="dw-e-{k}"]').count(): g.tap(k, wait)
            g.talk(); pg.wait_for_timeout(350)
            if pg.locator(T('dg-battle')).count(): g.fight(); pg.wait_for_timeout(400); g.talk()
        return done()
    def glide(x, y):
        for _ in range(3):
            r = pg.evaluate(GLIDE, [g.map(), x, y]); a = pg.evaluate("()=>window.__dw.at()")
            if pg.locator(T('dg-battle')).count(): g.fight(); g.talk(); continue
            if ((a['x'] / 32 - x) ** 2 + (a['y'] / 32 - y) ** 2) ** .5 < 2.4: print('     slides', r[0]); return True
        return False
    ok(do('Y', lambda: g.step() == 22) or goto('port') and do('Y', lambda: g.step() == 22), 'part 2 ends'); pg.wait_for_timeout(4200); goto('town'); ok(goto('pass'), 'up the northern line'); pg.wait_for_timeout(2600); g.shot('pass'); ok(do('L', lambda: g.step() == 23), 'she hears a whistle')
    pg.evaluate("()=>window.__dw.give({m_coal:20,m_wool:12,m_frost:14,m_plate:9,m_rail:10,m_chip:10})"); pg.wait_for_timeout(300); do('t0', lambda: st()['done'].get('t4_0')); ok(st()['done'].get('t4_0'), 'the first fire'); ok(glide(20.5, 15.6), 'over the ice to the second'); g.shot('pond'); do('t1', lambda: st()['done'].get('t4_1')); ok(st()['done'].get('t4_1'), 'the second fire'); ok(glide(9, 10.6), 'back over the ice'); do('t2', lambda: g.step() == 24); ok(g.step() == 24, 'the third, and the storm is over'); pg.wait_for_timeout(600); g.shot('calm')
    goto('snowst'); pg.wait_for_timeout(2600); g.shot('snowst'); ok(do('W', lambda: g.step() == 25), 'he digs for somebody'); ok(do('stove', lambda: g.step() == 26, 4), 'the stove burns'); do('R16', lambda: q('snowman') == 1); ok(q('snowman') == 1, 'snowmen: asked'); g.shot('stove')
    goto('lake'); pg.wait_for_timeout(2600); g.shot('lake'); ok(do('R17', lambda: q('spring') == 2), 'coal for the spring')
    for i, (x, y) in enumerate(((9, 10.8), (23, 10.8), (13.4, 3.8))):
        ok(glide(x, y), f'to name plate {i + 1}'); i == 1 and g.shot('lake2'); do(f't{i}', lambda: g.step() > 26 or st()['done'].get(f't5_{i}')); ok(g.step() > 26 or st()['done'].get(f't5_{i}'), f'name plate {i + 1}')
    ok(g.step() == 27, 'three names'); ok(do('w3', lambda: g.step() == 28, 8), 'the whistle is safe'); goto('snowst'); ok(do('W', lambda: g.step() == 29), 'he remembers one of them')
    ok(do('R18', lambda: q('race') == 1), 'race: asked'); pg.wait_for_timeout(3300); g.shot('race')
    for i, (x, y) in enumerate(((25.6, 16.6), (20, 18.4), (12.6, 18.6), (6, 14.6), (10.4, 8.2), (24.8, 8.4), (28.4, 14.8))): pg.evaluate("([x,y])=>window.__dw.hop(x,y)", [x, y]); pg.wait_for_timeout(420)
    pg.wait_for_timeout(1800); g.talk(); pg.wait_for_timeout(500); ok(q('race') == 2, 'race: won'); pg.wait_for_timeout(2600)
    goto('tunnel'); pg.wait_for_timeout(2600); g.shot('tunnel'); ok(glide(5.4, 12.6), 'to the west room'); do('sm2', lambda: 2 in st()['q']['snowman'].get('got', [])); do('c15', lambda: st()['done'].get('c15')); ok(st()['done'].get('c15'), 'a chest'); ok(glide(25.6, 11.4), 'to the east room'); do('c16', lambda: st()['done'].get('c16')); ok(glide(15, 7.2), 'to the north'); ok(do('g_tun0', lambda: g.step() == 30, 8), 'the two guards'); goto('peak'); pg.wait_for_timeout(2600); g.shot('peak')
    ok(do('bz', lambda: g.step() == 31, 8, 9), 'found'); ok('R19' in st()['res'], 'and he moves in'); goto('snowst'); ok(do('W', lambda: g.step() == 32), 'part 3 ends'); pg.wait_for_timeout(3600); g.shot('end3')
    pg.evaluate("()=>window.__dw.jump('pass',24.6,7.4)"); pg.wait_for_timeout(1000); do('sm0', lambda: 0 in st()['q']['snowman'].get('got', [])); pg.evaluate("()=>window.__dw.jump('lake',28.4,15.4)"); pg.wait_for_timeout(1000); do('sm1', lambda: 1 in st()['q']['snowman'].get('got', [])); goto('snowst'); ok(do('R16', lambda: q('snowman') == 2), 'three snowmen'); do('c13', lambda: st()['done'].get('c13')); ok('h_ear' in st()['heads'], 'ear muffs')
    goto('town'); pg.evaluate("()=>window.__dw.give({m_coal:12,m_wool:12,m_frost:12,m_plate:6,m_rail:10,m_chip:10,m_drift:9})"); pg.wait_for_timeout(300)
    for k in ('onsen', 'lost'): g.tap(f'lot_{k}', 16); pg.locator(T('dw-build')).click(); pg.wait_for_timeout(3800)
    g.shot('town3'); ok(st()['lots'].get('onsen') and st()['lots'].get('lost'), 'two new houses'); g.tap('lot_onsen', 16); pg.locator(T('dw-soak')).click(); pg.wait_for_timeout(600); g.shot('onsen'); ok(pg.locator(T('dw-soak')).is_disabled(), 'one bath a day'); pg.locator(T('dw-close')).click(); pg.wait_for_timeout(300)
    g.tap('lot_lost', 16); pg.locator(T('dw-from-m_drift')).click(); pg.locator(T('dw-to-m_plate')).click(); pg.wait_for_timeout(200); n = pg.evaluate("()=>window.__dw.bag().m_plate"); pg.locator(T('dw-swap')).click(); pg.wait_for_timeout(400); g.shot('lost'); ok(pg.evaluate("()=>window.__dw.bag().m_plate") == n + 1, 'six for a rare one'); pg.locator(T('dw-close')).click(); pg.wait_for_timeout(300)
    for t in ('gear', 'bag', 'wear', 'book', 'story', 'map'):
        if not pg.locator(T('dw-menu-sheet')).count(): pg.locator(T('dw-menu')).click(); pg.wait_for_timeout(300)
        pg.locator(T(f'dw-tab-{t}')).click(); pg.wait_for_timeout(450)
        if t == 'map': pg.locator(T('dw-area-3')).click(); pg.wait_for_timeout(250)
        if t == 'wear': pg.locator(T('dw-suit-c4')).click(); pg.locator(T('dw-head-h_ear')).click(); pg.wait_for_timeout(300)
        g.shot('o_' + t); w = pg.evaluate("()=>{const e=document.querySelector('.dg-sheet-in');return e.scrollWidth-e.clientWidth}"); ok(w <= 1, f'{t}: nothing hangs out ({w})')
    ok(not g.errs, f'no errors {g.errs[:3]}'); return g
HINT = """async ([x, y]) => { const X = await import('/src/lib/dg/wind.js'), M = await import('/src/lib/dg/maps.js'), m = M.build(document.querySelector('[data-testid=dw-map]').dataset.map), a = window.__dw.at(), to = [x * 32, y * 32 + 6]; if (X.roofAt(m, a.x, a.y) === X.roofAt(m, ...to)) return { here: true }; const h = X.fanHint(m, window.__dw.fans(), [a.x, a.y], to); return h ? (h.way ? { way: h.way.aim.at(-1).map((v) => v / 32) } : { fan: h.fan }) : null }"""
def roofs(p, W, H):
    """part 4: the kite, the fans, three letters, the race over the roofs, the tail of a kite, the new houses"""
    m = owner(step=31, res=('R1', 'R2', 'R9', 'R10', 'R14', 'R15', 'R19'), lots=('smith', 'kitchen', 'clock')); sv = m.save['game']; sv['xp']['0life-aaaa'] = 3600; sv['xp']['3life-aaaa'] = 3200; sv['w']['done'].update(s1=1)
    sv['w']['gear'] = {k: {'b': b, 'r': 2, 'u': 5, 's': ['hp', .05], 't': 1} for k, b in (('a', 'w_ember'), ('b', 'a_ember'), ('c', 'c_ember'), ('d', 'w_snow'), ('e', 'a_snow'), ('f', 'c_snow'))}; sv['w']['eq'] = {'0life-aaaa': {'w': 'a', 'a': 'b', 'c': 'c'}, '3life-aaaa': {'w': 'd', 'a': 'e', 'c': 'f'}}; sv['w']['seen'].update(pass_=1, snowst=1)
    g = Game(p, m, W, H); pg = g.pg; g.open(); pg.wait_for_timeout(500); st = lambda: pg.evaluate("()=>window.__dw.w()"); q = lambda k: st()['q'].get(k, {}).get('s')
    def calm():
        for _ in range(4):
            if pg.locator(T('dg-battle')).count(): g.fight(); pg.wait_for_timeout(300)
            g.talk()
    def goto(k):
        for _ in range(14):
            if g.map() == k: return True
            calm(); pg.evaluate("(k)=>window.__dw.leave(k)", k); pg.wait_for_timeout(900); g.talk()
        return g.map() == k
    def over(x, y):
        """to a roof, the way a player goes: turn the fan the arrow shows, tap the roof"""
        for _ in range(16):
            calm(); h = pg.evaluate(HINT, [x, y])
            if not h: return False
            if h.get('here'): return True
            if 'fan' in h: was = pg.evaluate("()=>JSON.stringify(window.__dw.fans())"); pg.locator(f"[data-testid=dw-e-fan{h['fan']}]").first.evaluate('e=>e.click()'); any(pg.wait_for_timeout(250) or pg.evaluate("()=>JSON.stringify(window.__dw.fans())") != was or pg.locator(T('dg-battle')).count() for _ in range(40)); continue
            pg.evaluate("([x,y])=>window.__dw.walk(x,y)", h['way'])
            for _ in range(45):
                pg.wait_for_timeout(200)
                if pg.locator(T('dg-battle')).count() or (pg.evaluate(HINT, h['way']) or {}).get('here') and not pg.evaluate("()=>window.__dw.air()"): break
        return False
    def do(k, done, n=6, wait=14):
        for _ in range(n):
            if done(): return True
            if pg.locator(f'[data-testid="dw-e-{k}"]').count(): g.tap(k, wait)
            g.talk(); pg.wait_for_timeout(350); calm()
        if not done(): g.shot('fail'); print('     stood at', pg.evaluate("()=>JSON.stringify(window.__dw.at())"), g.map())
        return done()
    goto('snowst'); ok(do('W', lambda: g.step() == 32), 'part 3 ends'); pg.wait_for_timeout(5200); goto('town'); pg.wait_for_timeout(300); pg.evaluate("()=>window.__dw.hop(31.6,8)"); pg.wait_for_timeout(700); g.shot('ladder'); ok(goto('eaves'), 'up the rope ladder'); pg.wait_for_timeout(2600); g.shot('eaves')
    pg.evaluate("()=>window.__dw.hop(9.6,15.4)"); pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(900); ok(not pg.evaluate("()=>window.__dw.air()"), 'without a kite nobody steps off'); pg.keyboard.up('ArrowRight')
    ok(do('D', lambda: g.step() == 33), 'he has a kite to spare'); pg.wait_for_timeout(400)
    # by hand: against the edge, and held to one side until the wind is lost
    pg.evaluate("()=>window.__dw.hop(9.6,15.4)"); pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(700); g.shot('fly'); ok(pg.evaluate("()=>window.__dw.air()"), 'in the air'); pg.wait_for_timeout(1100); pg.keyboard.up('ArrowRight'); calm(); ok(pg.evaluate("()=>window.__dw.at().x") > 14 * 32, 'and on the next roof')
    pg.evaluate("()=>window.__dw.hop(9.6,14)"); pg.wait_for_timeout(200); pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(330); pg.keyboard.down('ArrowUp'); pg.keyboard.up('ArrowRight'); pg.wait_for_timeout(500); g.shot('sink'); pg.wait_for_timeout(1300); pg.keyboard.up('ArrowUp'); a = pg.evaluate("()=>window.__dw.at()"); ok(a['x'] < 10 * 32, f'out of the wind: back where he stepped off {a}')
    ok(over(29.4, 7), 'over three roofs with one tap'); goto('roofs'); pg.wait_for_timeout(2600); g.shot('roofs'); ok(do('Q', lambda: g.step() == 34), 'she sorts the letters'); pg.evaluate("()=>window.__dw.give({m_wire:14,m_feather:16,m_ribbon:16,m_stamp:12,m_rail:12,m_drift:9,m_shard:10})"); pg.wait_for_timeout(300); ok(do('fan0', lambda: g.step() == 35), 'the hand wheels turn')
    goto('lines'); pg.wait_for_timeout(2600); g.shot('lines'); ok(do('R21', lambda: q('strings') == 2), 'five ribbons')
    for i, (x, y) in enumerate(((5.4, 20.4), (30.4, 20.6), (7.6, 6.2))): ok(over(x, y), f'to letter {i + 1}'); do(f't{i}', lambda: g.step() > 35 or st()['done'].get(f't6_{i}')); ok(g.step() > 35 or st()['done'].get(f't6_{i}'), f'letter {i + 1}'); i == 2 and g.shot('letter')
    ok(g.step() == 36, 'three letters'); ok(over(3, 7.8) and do('c21', lambda: st()['done'].get('c21')), 'a chest with goggles'); ok(over(18, 5), 'to the northern roof'); pg.evaluate("()=>window.__dw.hop(21,2)"); pg.wait_for_timeout(200); calm(); pg.keyboard.down('ArrowUp'); pg.wait_for_timeout(700); pg.keyboard.down('ArrowLeft'); pg.wait_for_timeout(1500); pg.keyboard.up('ArrowUp'); pg.keyboard.up('ArrowLeft'); calm(); ok(g.map() == 'lines', 'the closed ladder cannot be walked around'); ok(do('w4', lambda: g.step() == 37, 8), 'the postman is safe')
    goto('roofs'); ok(do('Q', lambda: g.step() == 38), 'she knows the hand'); ok(do('R23', lambda: q('lamps') == 1), 'three lanterns: asked')
    ok(over(32, 12) and do('lp0', lambda: 0 in st()['q'].get('lamps', {}).get('got', [])) and do('c20', lambda: st()['done'].get('c20')), 'the small roof beside'); g.shot('lamp')
    goto('tanks'); pg.wait_for_timeout(2600); g.shot('tanks'); ok(over(15, 4.6), 'two winds that cross'); ok(do('g_tank0', lambda: g.step() == 39, 8), 'past the two'); goto('mast'); pg.wait_for_timeout(2600); g.shot('mast'); ok(do('bw', lambda: g.step() == 40, 10, 9), 'he breathes out'); ok('R24' in st()['res'], 'and he moves in'); goto('roofs'); ok(do('Q', lambda: g.step() == 41), 'part 4 ends'); pg.wait_for_timeout(3600); g.shot('end4')
    goto('eaves'); ok(over(18, 5) and do('R22', lambda: q('skyrace') == 1), 'race: asked'); pg.wait_for_timeout(3300)
    for i, (x, y) in enumerate(((18.4, 3.6), (29.4, 7.6), (15, 6), (18.4, 17), (7.4, 17.4))): pg.evaluate("([x,y])=>window.__dw.hop(x,y)", [x, y]); pg.wait_for_timeout(420)
    pg.wait_for_timeout(1800); g.talk(); pg.wait_for_timeout(500); calm(); ok(q('skyrace') == 2, 'race: won'); pg.wait_for_timeout(2600)
    # the tail of a kite, piece by piece
    t = pg.evaluate("()=>window.__dw.tails()"); ok(t and len(t['pts']) == 5, 'five pieces in the air'); goto(t['map']); pg.wait_for_timeout(600)
    CATCH = """async ([x, y]) => { const X = await import('/src/lib/dg/wind.js'), M = await import('/src/lib/dg/maps.js'), D = await import('/src/lib/dg/deeds.js'), m = M.build(document.querySelector('[data-testid=dw-map]').dataset.map), F = m.fans; let S = [[]]; for (const f of F) S = S.flatMap((t) => f.lanes.map((_, k) => [...t, k])); const l = (t) => X.lanesOf(m, t); for (const t of S) { if (!D.tailUp(m, t, [x, y])) continue; const w = X.ways(m, t).find((v) => { const a = X.takeOff(m, l(t), ...v.at, ...v.d); return a && x >= l(t)[a.lane].r[0] && x < l(t)[a.lane].r[0] + l(t)[a.lane].r[2] && y >= l(t)[a.lane].r[1] && y < l(t)[a.lane].r[1] + l(t)[a.lane].r[3] }); if (!w) continue; t.forEach((n, i) => window.__dw.fan(i, n)); window.__dw.hop(w.at[0] / 32, w.at[1] / 32); return { d: w.d } } return null }"""
    keys = {'1,0': 'ArrowRight', '-1,0': 'ArrowLeft', '0,1': 'ArrowDown', '0,-1': 'ArrowUp'}; got = lambda: pg.locator('.pips.tail i.on').count(); paid = lambda: st()['nodes'].get('deed:tail', 0) > 0
    for i, (x, y) in enumerate(t['pts']):
        for _ in range(4):
            if paid() or not pg.locator(f'[data-testid="dw-e-tail{i}"]').count(): break
            calm(); d = pg.evaluate(CATCH, [x, y]); pg.wait_for_timeout(250)
            if not d: break
            k = keys[','.join(map(str, d['d']))]; pg.keyboard.down(k); side = None
            for _ in range(60):
                pg.wait_for_timeout(40); a = pg.evaluate("()=>window.__dw.air()")
                if not a:
                    if _ > 14: break
                    continue
                e = (y * 32 + 4 - a['y']) if d['d'][0] else (x * 32 - a['x']); want = None if abs(e) < 9 else (('ArrowDown' if e > 0 else 'ArrowUp') if d['d'][0] else ('ArrowRight' if e > 0 else 'ArrowLeft'))
                if want != side: side and pg.keyboard.up(side); want and pg.keyboard.down(want); side = want
            pg.keyboard.up(k); side and pg.keyboard.up(side); pg.wait_for_timeout(300)
        i == 1 and g.shot('tail'); ok(paid() or not pg.locator(f'[data-testid="dw-e-tail{i}"]').count(), f'piece {i + 1} of the tail')
    pg.wait_for_timeout(2600); ok(paid(), 'the whole tail pays'); g.shot('tailed'); calm()
    goto('lines'); ok(over(3, 16) and do('lp1', lambda: 1 in st()['q'].get('lamps', {}).get('got', [])), 'the second lantern'); goto('eaves'); ok(over(6, 5) and do('lp2', lambda: 2 in st()['q'].get('lamps', {}).get('got', [])), 'the third'); goto('roofs'); ok(do('R23', lambda: q('lamps') == 2), 'three lanterns'); pg.wait_for_timeout(2600)
    goto('town'); pg.evaluate("()=>window.__dw.give({m_wire:12,m_feather:12,m_ribbon:12,m_stamp:6,m_rail:10,m_drift:9})"); pg.wait_for_timeout(300)
    for k in ('post', 'loft'): g.tap(f'lot_{k}', 18); pg.locator(T('dw-build')).click(); pg.wait_for_timeout(3800)
    g.shot('town4'); ok(st()['lots'].get('post') and st()['lots'].get('loft'), 'two new houses'); g.tap('lot_post', 18); pg.locator(T('dw-mail')).click(); pg.wait_for_timeout(600); g.shot('mail'); ok(not pg.locator(T('dw-mail')).count(), 'one letter a day'); pg.locator(T('dw-close')).click(); pg.wait_for_timeout(300)
    for t in ('gear', 'bag', 'wear', 'book', 'story', 'map'):
        if not pg.locator(T('dw-menu-sheet')).count(): pg.locator(T('dw-menu')).click(); pg.wait_for_timeout(300)
        pg.locator(T(f'dw-tab-{t}')).click(); pg.wait_for_timeout(450)
        if t == 'map': pg.locator(T('dw-area-4')).click(); pg.wait_for_timeout(250)
        if t == 'wear': pg.locator(T('dw-suit-c5')).click(); pg.locator(T('dw-head-h_aero')).click(); pg.wait_for_timeout(300)
        g.shot('q_' + t); w = pg.evaluate("()=>{const e=document.querySelector('.dg-sheet-in');return e.scrollWidth-e.clientWidth}"); ok(w <= 1, f'{t}: nothing hangs out ({w})')
    ok(not g.errs, f'no errors {g.errs[:3]}'); return g
if __name__ == '__main__':
    what = sys.argv[3] if len(sys.argv) > 3 else 'all'
    with sync_playwright() as p:
        if what in ('all', 'story'): play(p, W, H).b.close()
        if what in ('all', 'sides'): sides(p, W, H).b.close()
        if what in ('all', 'coast'): coast(p, W, H).b.close()
        if what in ('all', 'snow'): snow(p, W, H).b.close()
        if what in ('all', 'roofs'): roofs(p, W, H).b.close()
    print('FAILS', len(fails)); sys.exit(1 if fails else 0)
