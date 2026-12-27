"""Town Raid, World Map, Expedition letters in the app, by touch. python3 tests/systems-ui.py 390 844 ph"""
import sys, json, datetime; sys.path.insert(0, '/tmp/pw')
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; sys.argv = sys.argv[:1]
import app
from playwright.sync_api import sync_playwright
bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m); (None if c else bad.append(m))
d = json.load(open('/tmp/fx/rpg.json')); f = d['farm']; now = datetime.datetime.now(datetime.UTC) + datetime.timedelta(hours=7); D = lambda n: (now + datetime.timedelta(days=n)).strftime('%Y-%m-%d')
f['expedition'] = {'map': 'meadow', 'mat': 'herb', 'from': D(-3), 'back': D(4)}; f['raids'] = [{'id': 't:1', 'at': (now.replace(hour=0, minute=1)).strftime('%Y-%m-%dT%H:%M'), 'map': 'forest', 'mons': ['wolf', 'goblin', 'bat', 'spider'], 'won': 1, 'drops': {}}]
d.setdefault('town', {})['plots'] = [{'type': 'tower', 'lv': 2}, {'type': 'farm', 'lv': 2}, {'type': 'market', 'lv': 1}, {'type': 'temple', 'lv': 3}]; app.data = d
SHOT = lambda pg, n: pg.screenshot(path=f'/tmp/act/sy_{n}_{tag}.png')
with sync_playwright() as p:
    if W < 700: # a phone: fingers, no mouse
        L = p.chromium.launch; p0 = p
        def launch(**k):
            b = L(**k); N = b.new_context; b.new_context = lambda **q: N(**q, has_touch=True, is_mobile=True, device_scale_factor=2); return b
        p.chromium.launch = launch
    b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]'); app.goto(pg, 'market', 'town'); app.goto(pg, 'market', 'town', 2200)
    S = lambda: pg.evaluate('() => { const { s } = __run(); return { x: s.x, k: s.kills, t: s.t, hp: s.hp, w: s.wave, phase: s.phase, over: s.over, won: s.won, bell: s.bell } }')
    tap = (lambda x, y: pg.touchscreen.tap(x, y)) if W < 700 else (lambda x, y: pg.mouse.click(x, y))
    door = T('raid-door').first; ok(door.get_attribute('data-live') == '1', 'the raid of today waits at the door'); door.scroll_into_view_if_needed(); door.tap() if W < 700 else door.click(); pg.wait_for_timeout(2600)
    c = T('play').locator('canvas.pl-c').bounding_box(); mid = c['x'] + c['width'] / 2; y = c['y'] + c['height'] * 0.8; a = S()
    tap(mid - 90, y); pg.wait_for_timeout(260); b1 = S(); tap(mid + 90, y); tap(mid + 90, y); pg.wait_for_timeout(300); b2 = S(); ok(b1['x'] < a['x'] and b2['x'] > b1['x'], f"left goes left, right goes right ({a['x']:.0f} {b1['x']:.0f} {b2['x']:.0f})"); SHOT(pg, 'raid1')
    t0 = S()['t']; pg.locator('.pl-top .pl-ib').last.click(); pg.wait_for_timeout(500); t1 = S()['t']; pg.wait_for_timeout(500); ok(S()['t'] == t1 and T('pl-resume').count() == 1, 'the pause card stops it'); SHOT(pg, 'pause'); T('pl-resume').click()
    pg.evaluate("() => { window.__play = { speed: 5, show: 1, bot: (s, v) => { if (s.phase !== 'pick') v.bot(s, 0.8) } } }")
    # gifts by hand: with a bot the page does not open them, so it is taken away for a moment
    for _ in range(60):
        if S()['phase'] == 'pick': break
        pg.wait_for_timeout(200)
    pg.evaluate('() => { window.__play = undefined }'); pg.wait_for_timeout(900); ok(pg.locator('.pl-gift').count() == 3, 'three gifts after a wave'); SHOT(pg, 'gift'); pg.locator('.pl-gift').first.click(); pg.wait_for_timeout(500); ok(S()['phase'] == 'play', 'a gift taken, on it goes')
    pg.evaluate("() => { window.__play = { speed: 7, bot: (s, v) => v.bot(s, 0.9) } }"); seen = {'key': 0, 'zone': 0}
    for _ in range(400):
        q = pg.evaluate("() => { const { s } = __run(); return [!!s.key, s.zones.length, s.over] }")
        if q[0] and not seen['key']: pg.evaluate('() => { window.__play.speed = 0.01 }'); pg.wait_for_timeout(200); SHOT(pg, 'clash'); pg.evaluate('() => { window.__play.speed = 7 }'); seen['key'] = 1
        elif q[1] and not seen['zone']: pg.evaluate('() => { window.__play.speed = 0.01 }'); pg.wait_for_timeout(200); SHOT(pg, 'zone'); pg.evaluate('() => { window.__play.speed = 7 }'); seen['zone'] = 1
        if q[2]: break
        pg.wait_for_timeout(60)
    T('pl-end').wait_for(timeout=9000); pg.wait_for_timeout(1500); SHOT(pg, 'end'); won = S()['won']; ok(won and 'NaN' not in T('pl-end').inner_text(), 'the town is saved'); ok(seen['zone'] == 1, 'the leader strikes the ground')
    T('pl-done').click(); pg.wait_for_timeout(900); ok(T('play').count() == 0, 'back in the town'); pg.evaluate('() => { window.__play = undefined }')
    app.goto(pg, 'adv', 'hunt', 1500); app.goto(pg, 'adv', 'hunt', 1500); ok(T('raid-hand').count() >= 1, 'the log says he did it himself')
    app.goto(pg, 'adv', 'map', 2200); w = pg.evaluate('() => [document.documentElement.scrollWidth, innerWidth]'); ok(w[0] <= w[1] + 1, f'the map page fits ({w})')
    T('atlas-town').click(); pg.wait_for_timeout(400); ok(T('atlas-go-exp').count() == 1, 'the letters are on the map'); T('atlas-go-exp').click(); pg.wait_for_timeout(1500); ok(T('services').count() == 1, 'GO opens the town services'); T('svc-tab-exp').click(); pg.wait_for_timeout(400)
    T('letter-pick-1').click(); pg.wait_for_timeout(500); ok(T('letter-reply').count() == 1 and T('letter-next').count() == 1, 'an answer, a reply, the next letter'); T('letter-next').click(); pg.wait_for_timeout(300); ok(T('letter-pick-0').count() == 1, 'and it opens')
    app.goto(pg, 'adv', 'map', 2200); T('atlas-meadow').click(); pg.wait_for_timeout(300); T('atlas-go-hunt').click(); pg.wait_for_timeout(1500); ok(T('farm-battle').count() == 1, 'GO goes hunting')
    ok(not errs, f'no page errors {errs[:3]}'); print('bad', len(bad)); b.close()
