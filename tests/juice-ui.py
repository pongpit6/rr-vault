"""The reactions every game shares (components/play/juice.js, arcade/paint.js die/gv/coins): each game is played by the bot with the shows on, and the
page is watched for the entrance of the boss, foes that die in the way of their kind, the stamp, the red edge and the end card.
python3 tests/juice-ui.py W H tag [game]"""
import sys, json, os, time; sys.path.insert(0, '/tmp/pw'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import app
from play_bot import BOT
from open_act import stages
from playwright.sync_api import sync_playwright
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; only = sys.argv[4].split(',') if len(sys.argv) > 4 else None; os.makedirs('/tmp/act', exist_ok=True); bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m, flush=True); (None if c else bad.append(m))
GAMES = {'delve': ('intro', 'die', 'stamp', 'gv', 'near', 'chest', 'bar', 'lag', 'come', 'weather'), 'fling': ('intro', 'die', 'stamp', 'gv', 'bar', 'lag', 'weather'), 'fort': ('intro', 'die', 'gv', 'half', 'bar', 'lag', 'gate', 'weather'), 'keep': ('die', 'gv', 'coin', 'bar', 'lag', 'gate', 'weather'), 'brawl': ('intro', 'gv', 'bar', 'lag', 'half'), 'blade': ('gv', 'weather'), 'ride': ('coin', 'gv', 'weather'), 'pot': ('gv',)}
# counts what the games show, frame by frame, and keeps the first moments of each kind for a picture
WATCH = """() => { window.__seen = {}; window.__want = null; const f = () => { const r = window.__run?.(); if (r) { const V = r.V, add = (k) => { __seen[k] = (__seen[k] || 0) + 1 }; if (V.intro) add('intro'); if (V.stamp) add('stamp'); for (const p of V.fx.l) { if (p.t < 0) continue; if (p.k === 'die') { add('die'); add('die:' + p.st) } if (p.k === 'coin') add('coin'); if (p.k === 'still') add('chest'); if (p.k === 'rays') add('rays'); if (p.k === 'sheet' && p.name === 'gv/shieldshatter') add('half'); if (p.k === 'sheet' && String(p.name).startsWith('gv/')) add('gv') } if (V.nearT > 0 && V.t - V.nearT < 0.3) add('near'); if (V.lb?.size) add('bar'); if (V.lb && [...V.lb.values()].some((q) => q.v > q.p + 0.02)) add('lag'); if (V.wx?.length) add('weather'); if (Object.values(V.arr || {}).some((q) => V.t - q.t > 0.2 && V.t - q.t < 0.6)) add('come'); if (V.gt > 0.5) add('gate'); const lo = r.view.low?.(r.s); if (lo > 0 && lo <= 0.34) add('low') } window.__raf = requestAnimationFrame(f) }; f() }"""
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]:visible').first
    for g, want in GAMES.items():
        if only and g not in only: continue
        app.goto(pg, 'play', 'games'); app.goto(pg, 'play', 'games', 800); stages(pg, 'fort' if g == 'keep' else g); T('bn-play' if g == 'keep' else 'bn-free').click(); pg.wait_for_selector('[data-testid=play] canvas', timeout=9000); pg.wait_for_timeout(900)
        if pg.locator('.pl-gift').count(): pg.locator('.pl-gift').first.click(); pg.wait_for_timeout(300)
        pg.evaluate(WATCH); pg.evaluate(BOT, {'speed': 3, 'skill': 0.9}); pg.evaluate('window.__play.show = 1'); (pg.evaluate("() => { const s = __run().s, x = s.x, y = s.y - 1; s.hp = s.max = 40; s.walls = s.walls.filter((w) => w !== y * 12 + x); if (!s.items.some((q) => q.x === x && q.y === y)) s.items.push({ id: 9999, k: 'chest', x, y }) }") if g == 'delve' else None); shots, t0, slow = {}, time.time(), 0
        while time.time() - t0 < 75:
            st = pg.evaluate("() => { const r = __run(), V = r.V, L = V.fx.l.filter((p) => p.t > 0.12); return { intro: V.intro && V.intro.t > 0.55, stamp: V.stamp && V.stamp.t > 0.2 && V.stamp.t < 0.9, die: L.some((p) => p.k === 'die' && p.st !== 'boss'), boss: L.some((p) => p.k === 'die' && p.st === 'boss' && p.t > 0.4), low: (r.view.low?.(r.s) ?? 1) <= 0.34, near: V.nearT > 0 && V.t - V.nearT < 0.3, chest: L.some((p) => p.k === 'still'), half: L.some((p) => p.name === 'gv/shieldshatter'), come: Object.values(V.arr || {}).some((q) => V.t - q.t > 0.25 && V.t - q.t < 0.55) || (r.view.id === 'fling' && r.s.foes.some((f) => r.s.t - f.born > 0.1 && r.s.t - f.born < 0.3)), over: r.s.over, seen: __seen } }")
            for k in ('intro', 'stamp', 'die', 'boss', 'low', 'near', 'chest', 'half', 'come'):
                if st[k] and shots.get(k, 0) < 2: shots[k] = shots.get(k, 0) + 1; pg.screenshot(path=f'/tmp/act/jz_{tag}_{g}_{k}{shots[k]}.png')
            if st['over'] or pg.locator('[data-testid=pl-over], [data-testid=pl-end]').count(): break
            if all(st['seen'].get(k) for k in want) and shots.get('intro', 0) >= (2 if 'intro' in want else 0) and time.time() - t0 > 40: break
            pg.wait_for_timeout(60)
        seen = pg.evaluate('__seen'); print('   ', g, seen); 
        for k in want: ok(seen.get(k), f'{g}: shows {k}')
        pg.evaluate("window.__play = undefined; cancelAnimationFrame(__raf)"); pg.evaluate('__run().s.over = true'); pg.wait_for_timeout(2600)
        if pg.locator('[data-testid=pl-over], [data-testid=pl-end]').count(): pg.screenshot(path=f'/tmp/act/jz_{tag}_{g}_end.png')
        ok(not errs, f'{g}: no page errors {errs[:2]}'); pg.reload(); pg.wait_for_timeout(2500)
    for g in ('sky', 'pinball'):
        if only and g not in only: continue
        app.goto(pg, 'play', 'games'); app.goto(pg, 'play', 'games', 800); stages(pg, g); T('bn-free').click(); pg.wait_for_timeout(600); pg.evaluate('window.__arcAuto = { skill: 0.95, speed: 8, show: 1 }'); T('arc-start').click(); seen, shots, t0 = set(), {}, time.time()
        while time.time() - t0 < 110 and not pg.locator('[data-testid=arc-end]').count():
            st = pg.evaluate("() => { const J = window.__arcJ, L = (J?.fx.l || []).filter((p) => p.t > 0.1); return { half: L.some((p) => p.name === 'gv/shieldshatter'), intro: !!J?.intro && J.intro.t > 0.55, die: L.some((p) => p.k === 'die' && p.st !== 'boss'), boss: L.some((p) => p.k === 'die' && p.st === 'boss' && p.t > 0.4) } }")
            for k, v in st.items():
                if v and shots.get(k, 0) < 2: seen.add(k); shots[k] = shots.get(k, 0) + 1; pg.screenshot(path=f'/tmp/act/jz_{tag}_{g}_{k}{shots[k]}.png')
            if {'intro', 'boss'} <= seen: break
            pg.wait_for_timeout(50)
        ok('intro' in seen, f'{g}: the boss comes in'); ok('half' in seen, f'{g}: the armour of the boss bursts at half its life'); print('   ', g, sorted(seen)); (ok('die' in seen, f'{g}: foes die in the way of their kind') if g == 'sky' else None)
        pg.evaluate("window.__arcAuto = { skill: 0.2, speed: 30 }"); pg.wait_for_selector('[data-testid=arc-end]', timeout=150000); pg.evaluate('delete window.__arcAuto'); pg.wait_for_timeout(700); pg.screenshot(path=f'/tmp/act/jz_{tag}_{g}_end.png'); ok(not errs, f'{g}: no page errors {errs[:2]}'); pg.reload(); pg.wait_for_timeout(2500)
    b.close()
print('FAILED' if bad else 'all fine', bad); sys.exit(1 if bad else 0)
