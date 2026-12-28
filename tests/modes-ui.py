"""One game, one door: the five jobs on their games' pages, the hunt led by hand, the best moments after time away and the things that turn.
python3 tests/modes-ui.py 390 844"""
import sys, os, json, datetime
sys.path.insert(0, '/tmp/pw'); W, H = int(sys.argv[1]), int(sys.argv[2]); sys.argv = sys.argv[:1]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import app
from playwright.sync_api import sync_playwright
from open_act import act
bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m, flush=True); (None if c else bad.append(m))
now = datetime.datetime.now(datetime.timezone.utc)
d = json.load(open('/tmp/fx/rpg_full.json')); f = d['farm']; f['mxp'] = {k: 400000 for k in ('knight', 'mage', 'ranger', 'healer')}; f['bossKills'] = {m: 2 for m in ('meadow', 'forest', 'mine', 'swamp', 'desert', 'snow', 'volcano', 'shadow')}
f['bag']['t:ent'] = 3; f['act'] = {**(f.get('act') or {}), 'runs': {}, 'settled': {}}; f['campLast'] = {}; f['camps'] = {}
f['away'] = {'from': (now - datetime.timedelta(hours=7)).isoformat().replace('+00:00', 'Z'), 'to': 'x', 'n': 14, 'wins': 12, 'eq': 1, 'drops': {'herb': 4}, 'stam': {'hour': 8, 'happy': 1, 'tarot': 0}, 'cards': [], 'night': 0, 'glow': [], 'best': [{'mon': 'wolf', 'map': 'forest', 'win': True, 'why': 'CLEAN WIN', 'drops': {}}, {'mon': 'ent', 'map': 'forest', 'win': True, 'why': 'BOSS DOWN', 'drops': {}}]}
app.data = d
PLAY = {'siege': 'fort', 'boss': 'brawl', 'tourney': 'brawl', 'trail': 'delve', 'craft': 'blade'}
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); V = lambda x: pg.locator(f'[data-testid="{x}"]:visible'); vis = lambda x: V(x).count() > 0
    def fits(m): r = pg.evaluate("() => [...document.querySelectorAll('button,b,span')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.top < innerHeight && r.bottom > 0 && r.right > innerWidth + 1 && getComputedStyle(e).position !== 'absolute' && !e.closest('[style*=overflow],.overflow-x-auto,.moment,canvas') }).length"); ok(pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'{m}: nothing pushes the page sideways ({r})')
    app.goto(pg, 'play', 'all', 900); app.goto(pg, 'play', 'all', 900); fits('games page'); ok(vis('hall-swarm') and vis('gh-town') and vis('gh-camp'), 'games page: Swarm is a card, the places have their links')
    for i, g in PLAY.items():
        act(pg, i); ok(pg.locator(f'[data-testid=stage-{g}]').count() == 1 and vis(f'mode-{i}'), f'{i}: it is on the page of {g}'); fits(i)
        V(f'md-play-{i}').click(); pg.wait_for_timeout(2300); ok(vis('pl-stage') or pg.locator('.pl canvas, [data-testid^=pl-] canvas, [data-testid=play-game] canvas').count() > 0, f'{i}: START opens the real game')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(350); V('pl-quit').click(); pg.wait_for_timeout(700)
        if V('pl-quit').count(): V('pl-quit').click(); pg.wait_for_timeout(500)
        ok(vis(f'md-play-{i}'), f'{i}: left in the middle, it can be started again'); t = V(f'md-team-{i}')
        if t.count():
            t.click(); pg.wait_for_timeout(200); V(f'md-team-{i}').click(); pg.wait_for_timeout(800); ok(vis('md-res'), f'{i}: the team went, the result is told'); ok(vis('md-wait') or vis(f'md-claim-{i}') or vis('md-done') or i == 'craft', f'{i}: the day is closed')
        if V(f'md-claim-{i}').count():
            V(f'md-claim-{i}').click(); pg.wait_for_timeout(700); ok(pg.locator('[data-testid=act-result]').count() == 1, f'{i}: the reward is shown'); pg.locator('[data-testid=act-result] button').last.click(); pg.wait_for_timeout(500); ok(V(f'md-claim-{i}').count() == 0, f'{i}: paid once')
        V('hall-close').click(); pg.wait_for_timeout(400)
    for i in ('garden', 'board', 'merchant', 'shop'):
        app.goto(pg, 'play', 'all', 700); act(pg, i); pg.wait_for_timeout(900); ok(pg.locator('[data-board], [data-testid=act-board], .act-room, [role=dialog], [data-testid^=ex-], [data-testid=ticket-shop]').count() > 0, f'{i}: opens from its place'); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    # today: the tiles carry the game's name
    app.goto(pg, 'status', 'today', 900); n = pg.locator('[data-testid^=today-next-]'); ok(n.count() > 0, f'today: {n.count()} tiles')
    if n.count(): txt = n.first.inner_text(); n.first.click(); pg.wait_for_timeout(900); ok(pg.locator('[data-testid=hall-page], [data-board], [role=dialog]').count() > 0, f'today: a tile opens its game ({txt.splitlines()[:2]})')
    # the hunt
    app.goto(pg, 'adv', 'hunt', 600); app.goto(pg, 'adv', 'hunt', 1200); ok(vis('away-reel') or pg.locator('[data-testid=away-card]').get_attribute('data-reel') == 'end', 'hunt: the best moments play'); fits('hunt')
    if vis('away-skip'): V('away-skip').click(); pg.wait_for_timeout(400)
    ok(vis('away-again') and pg.locator('[data-testid=hunt-tap]').count() == 1 and not vis('raid-door') and not vis('swarm-open'), 'hunt: after the reel the figures; one button to step in')
    V('hunt-tap').scroll_into_view_if_needed(); V('hunt-tap').click(); pg.wait_for_timeout(1500); ok('AUTO' in V('hf-state').inner_text(), 'full screen: the team hunts by itself')
    for k in ('hf-hit', 'hf-jump', 'hf-hit', 'hf-hit'): V(k).click(); pg.wait_for_timeout(260)
    ok('YOU' in V('hf-state').inner_text(), 'full screen: a button and he leads the hero'); pg.wait_for_timeout(10500); ok('AUTO' in V('hf-state').inner_text(), 'full screen: hands off, the team goes on'); V('hunt-full-close').click(); pg.wait_for_timeout(400); ok(not vis('hunt-full'), 'full screen: closes')
    # the small hunt of the home and its full screen are one hunt too: a fight that runs is not lost
    app.goto(pg, 'status', 'today', 1500); m = V('hunt-mini'); ok(m.count() > 0, 'small hunt: it is on the home of the game')
    if m.count():
        STATE = "(box, set) => { const c = document.querySelector(`[data-testid=${box}] canvas`), k = Object.keys(c).find((x) => x.startsWith('__reactFiber')); let f = c[k]; while (f) { let h = f.memoizedState; while (h) { const v = h.memoizedState?.current; if (v && Array.isArray(v.dmg) && Array.isArray(v.queue)) { if (set) v.mark = set; return v.mark || 0 } h = h.next } f = f.return } return -1 }"
        look = lambda box, n=0: pg.evaluate(f"([b, n]) => ({STATE})(b, n)", [box, n]); m.first.scroll_into_view_if_needed(); look('hunt-mini', 7); V('hunt-full-open').first.click(); pg.wait_for_timeout(700); a1 = look('hunt-full'); V('hunt-full-close').click(); pg.wait_for_timeout(500); ok(a1 == 7 and look('hunt-mini') == 7, f'small hunt: the same hunt in full screen and back ({a1}, {look("hunt-mini")})')
    # things that turn
    def turns(t, m): c = V(t).first; c.evaluate("(e) => e.scrollIntoView({ block: 'center' })"); pg.wait_for_timeout(1500); r = c.get_attribute('data-ready'); y0 = float(c.get_attribute('data-yaw') or 0); q = c.bounding_box(); pg.mouse.move(q['x'] + 20, q['y'] + q['height'] / 2); pg.mouse.down(); pg.mouse.move(q['x'] + q['width'] - 10, q['y'] + q['height'] / 2, steps=6); y1 = float(c.get_attribute('data-yaw') or 0); pg.mouse.up(); ok(r == '1' and abs(y1 - y0) > 0.6, f'{m}: turns under the finger ({y0} → {y1})')
    app.goto(pg, 'bag', 'items', 900); app.goto(pg, 'bag', 'items', 700); V('bag-trophies-t_ent').click(); turns('item-turn', 'a trophy')
    app.goto(pg, 'party', 'gear', 900); V('eq-item').first.click(); turns('eq-turn', 'a piece of equipment')
    app.goto(pg, 'play', 'all', 700); V('hall-fort').click(); pg.wait_for_timeout(500); V('bn-tab-stages').click(); V('bn-slot-book').click(); turns('tower-turn', 'a tower')
    ok(not errs, f'no page errors {errs[:3]}'); b.close()
print('FAILS', bad); sys.exit(1 if bad else 0)
