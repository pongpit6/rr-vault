"""A land that opens, town talk, the evening feast, a quest handed in, Moonlight Heist: by touch. python3 tests/life-ui.py 390 844 ph"""
import sys, json, re, datetime; sys.path.insert(0, '/tmp/pw')
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; sys.argv = sys.argv[:1]
import app
from playwright.sync_api import sync_playwright
bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m); (None if c else bad.append(m))
d = json.load(open('/tmp/fx/rpg_full.json')); f = d['farm']; f['mxp'] = {k: 400000 for k in ('knight', 'mage', 'ranger', 'healer')}
day = (datetime.datetime.now(datetime.UTC) + datetime.timedelta(hours=7)).strftime('%Y-%m-%d'); f['today'] = {'d': day, 'games': 4, 'quests': 2}; f['day'] = {'date': day, 'runs': 12, 'mana': 0}; f['hearts'] = {'npc_farmer': 14}; f['feastSeen'] = day
for x in re.findall(r"id: '([a-z_]+)'", open('src/lib/farmData.js').read()): f['bag'][f't:{x}'] = 60; f['bag'][x] = 99
for x in ('slime_g', 'rabbit', 'king_slime', 'treant'): f['bag'][f't:{x}'] = 60
for x in 'herb fruit wood fiber stone iron crystal hide feather cloth dye star'.split(): f['bag'][x] = 99
d['landsSeen'] = ['meadow', 'forest', 'mine', 'swamp', 'desert', 'snow', 'volcano', 'shadow']; app.data = d; phone = W < 700
SHOT = lambda pg, n: pg.screenshot(path=f'/tmp/act/lu_{n}_{tag}.png')
CLOCK = "(() => { const D = Date, off = (() => { const n = new D(D.now() + 7 * 36e5); return ((20 - n.getUTCHours()) * 36e5) })(); const N = () => D.now() + off; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(N()) } static now() { return N() } } })()"
with sync_playwright() as p:
    L = p.chromium.launch
    def launch(**k):
        b = L(**k); N = b.new_context
        def ctx(**q):
            c = N(**q, **(dict(has_touch=True, is_mobile=True, device_scale_factor=2) if phone else {})); c.add_init_script(CLOCK); return c
        b.new_context = ctx; return b
    p.chromium.launch = launch; b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]'); hit = lambda l: l.tap() if phone else l.click()
    app.goto(pg, 'market', 'town'); app.goto(pg, 'market', 'town', 2200)
    # a new land
    pg.evaluate("() => __moment({ kind: 'land', map: 'snow', name: 'ภูเขาหิมะนิรันดร์' })"); pg.wait_for_timeout(1300); SHOT(pg, 'land1'); ok(T('moment').get_attribute('data-kind') == 'land' and T('moment').locator('canvas').count() == 1, 'the land has a scene of its own'); pg.wait_for_timeout(2700)
    px = pg.evaluate("() => { const c = document.querySelector('.mo-land'), g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data, s = new Set(); for (let i = 0; i < d.length; i += 4001 * 4) s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return s.size }"); ok(px > 20, f'and a picture ({px} colours)'); SHOT(pg, 'land2'); pg.wait_for_timeout(3200); ok(T('moment').count() == 0, 'then it leaves by itself')
    # talk: letter by letter, a tap ends the line, the next tap goes on
    t = T('town-talk').first; t.scroll_into_view_if_needed(); hit(t); pg.wait_for_timeout(120); hit(t); pg.wait_for_timeout(60); hit(t); pg.wait_for_timeout(300); ok(t.locator('.talk-mood').count() == 1, 'a feeling over the head'); pg.wait_for_timeout(200); SHOT(pg, 'talk')
    w = [t.locator('.opacity-0').count()]; [(pg.wait_for_timeout(150), w.append(t.locator('.opacity-0').count())) for _ in range(40)]; ok(1 in w and 0 in w, 'a line is written out')
    # the feast
    door = T('feast-door').first; ok(door.count() == 1 and T('feast').count() == 0, 'the door is there at eight, seen once it does not open by itself'); hit(door); pg.wait_for_timeout(700); k0 = int(T('feast').get_attribute('data-k')); pg.wait_for_timeout(5600); ok(k0 == 0 and T('feast-ok').count() == 1, 'the day is counted, then the feast'); SHOT(pg, 'feast'); tx = T('feast').inner_text(); ok('4' in tx and '฿' not in tx, 'what he did, no money'); r = T('feast-ok').bounding_box(); ok(r['y'] + r['height'] <= H and r['height'] >= 48, 'the button lies on the screen'); hit(T('feast-ok')); pg.wait_for_timeout(300); ok(T('feast').count() == 0, 'good night')
    # a quest handed in, a full heart, a gift
    app.goto(pg, 'quests', 'weekly'); app.goto(pg, 'quests', 'weekly', 1500); T('friends').scroll_into_view_if_needed(); ok(T('friends').locator('button').count() == 6, 'six villagers and their hearts'); hit(T('quest-tab-story')); hit(T('quest-sq_meadow_e').locator('.font-semibold').first); pg.wait_for_timeout(500); hit(T('quest-go')); pg.wait_for_timeout(500); k1 = int(T('rite').get_attribute('data-k')); pg.wait_for_timeout(1700); SHOT(pg, 'rite'); ok(k1 < 2 and T('rite-stamp').count() == 1, 'the things are taken one by one, then the stamp'); pg.wait_for_timeout(3000); ok(T('rite-hearts').get_attribute('data-n') == '5' and T('rite-get').count() == 1 and T('rite-next').count() == 1, 'heart, reward, the next sheet')
    hit(T('rite-open')); pg.wait_for_timeout(700); ok(T('rite-gift').count() == 1, 'a full heart gives a gift'); SHOT(pg, 'gift'); hit(T('rite-ok')); pg.wait_for_timeout(500); ok(T('rite').count() == 0 and T('quest-sq_meadow_e').get_attribute('data-state') == 'done' and T('friend-npc_farmer').get_attribute('data-ready') == '0', 'handed in once, given once')
    hit(T('quest-sq_meadow_b').locator('.font-semibold').first); pg.wait_for_timeout(400); hit(T('quest-go')); pg.wait_for_timeout(500); pg.mouse.click(W / 2, 40) if not phone else pg.touchscreen.tap(W / 2, 40); pg.wait_for_timeout(250); ok(T('rite-ok').count() == 1, 'a tap goes to the end'); hit(T('rite-ok'))
    # the heist
    app.goto(pg, 'play', 'all'); app.goto(pg, 'play', 'all', 1500); c = T('hall-sneak'); c.scroll_into_view_if_needed(); hit(c); pg.wait_for_timeout(700); ok(T('heist-page').locator('.heist-maps button:not([disabled])').count() == 8, 'eight dens'); r = T('heist-go').bounding_box(); ok(r['y'] + r['height'] <= H, 'SNEAK IN without scrolling'); SHOT(pg, 'page'); hit(T('heist-meadow')); hit(T('heist-go')); pg.wait_for_timeout(2600)
    S = lambda: pg.evaluate('() => { const { s } = __run(); return { x: s.x, y: s.y, mv: s.mv, still: s.still, coins: s.coins, t: s.t, gw: s.gw, gh: s.gh, phase: s.phase, over: s.over, won: s.won } }'); a = S(); ok((a['gw'], a['gh']) == ((13, 21) if phone else (25, 17)), f"the floor fits the screen ({a['gw']}x{a['gh']})"); box = T('play').locator('canvas.pl-c').bounding_box(); cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] * 0.6
    if phone:
        cdp = pg.context.new_cdp_session(pg); ev = lambda k, x=0, y=0: cdp.send('Input.dispatchTouchEvent', {'type': k, 'touchPoints': [] if k == 'touchEnd' else [{'x': x, 'y': y}]})
        ev('touchStart', cx, cy); [ev('touchMove', cx - i * 4, cy) for i in range(1, 6)]; pg.wait_for_timeout(500); soft = S(); [ev('touchMove', cx - 20 - i * 8, cy) for i in range(1, 6)]; pg.wait_for_timeout(300); hard = S(); SHOT(pg, 'run'); ev('touchEnd'); pg.wait_for_timeout(700); rest = S(); ok(0.1 < soft['mv'] <= 0.62 < hard['mv'] and rest['mv'] == 0 and rest['still'] > 0.28, f"a little = tiptoe, far = run, let go = hide ({soft['mv']:.2f} {hard['mv']:.2f})"); SHOT(pg, 'hide'); pg.touchscreen.tap(cx, cy - 100)
    else:
        pg.keyboard.down('a'); pg.wait_for_timeout(400); soft = S(); pg.keyboard.down('Shift'); pg.wait_for_timeout(250); hard = S(); pg.keyboard.up('Shift'); pg.keyboard.up('a'); pg.wait_for_timeout(700); rest = S(); ok(0.1 < soft['mv'] <= 0.62 < hard['mv'] and rest['mv'] == 0 and rest['still'] > 0.28, f"A = tiptoe, Shift = run, let go = hide ({soft['mv']:.2f} {hard['mv']:.2f})"); SHOT(pg, 'hide'); pg.mouse.click(cx, cy - 100)
    pg.wait_for_timeout(300); ok(S()['coins'] == rest['coins'] - 1, 'a tap on the floor throws a coin'); pg.evaluate("() => { window.__play = { speed: 6, bot: (s, v) => v.bot(s, 1) } }"); T('pl-end').wait_for(timeout=90000); pg.wait_for_timeout(1500); SHOT(pg, 'end'); won = S()['won']; pg.evaluate('() => { window.__play = undefined }'); hit(T('pl-done')); pg.wait_for_timeout(900); ok(not won or T('rite').count() == 1, 'the owner says thanks'); 
    if won: pg.wait_for_timeout(3600); SHOT(pg, 'thanks'); hit(T('rite-ok')); pg.wait_for_timeout(300)
    ok(T('heist-page').count() == 1, 'back on the page'); hit(T('heist-back')); pg.wait_for_timeout(300); ok(T('heist-page').count() == 0 and not errs, f'no page errors {errs[:2]}')
    # without motion everything stands at its end at once
    pg.emulate_media(reduced_motion='reduce'); app.goto(pg, 'market', 'town', 1500); hit(T('feast-door').first); pg.wait_for_timeout(350); ok(T('feast-ok').count() == 1, 'calm: the feast opens at its end'); SHOT(pg, 'calm'); hit(T('feast-ok')); ok(not errs, 'no page errors'); b.close()
print('life-ui', tag, 'FAILED' if bad else 'passed', len(bad)); sys.exit(1 if bad else 0)
