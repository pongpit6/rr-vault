"""The arcade inside the boards: real-time arena match, leaving the ring, the shop rush, practice with a saved record,
and a language word that boosts the run. python3 tests/act-arcade-ui.py W H tag"""
import sys, json, os; sys.path.insert(0, '/tmp/pw'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import app
from arcade_bot import play
from playwright.sync_api import sync_playwright
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; os.makedirs('/tmp/act', exist_ok=True); bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m); (None if c else bad.append(m))
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].pop('camps', None); data['farm']['campLast'] = {}; data['farm'].setdefault('act', {}).pop('runs', None); app.data = data
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]'); shot = lambda n: pg.screenshot(path=f'/tmp/act/arc_{tag}_{n}.png')
    def tile(i): app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(500); T(f'game-tile-{i}').click(); pg.wait_for_timeout(900)
    def leave(): T('act-exit').click(); T('act-exit-yes').click(); pg.wait_for_timeout(400)
    pg.evaluate("['siege','duel','shop'].forEach(g => localStorage.setItem('arc:taught:' + g, '1'))") # the lessons have their own test (arcade-touch-ui.py)
    for i in ('tourney', 'merchant', 'siege'): pg.evaluate(f"localStorage.setItem('vault:act','{i}')")
    tile('tourney'); T('practice-duel').click(); g, q = play(pg, f'duel_{tag}'); ok(g == 'duel' and q > 0.5, 'practice round is played'); ok('สถิติ' in T('practice-duel').inner_text(), 'practice keeps the record')
    T('tn-start').click(); pg.wait_for_timeout(500); shot('ring'); T('tn-rt').click(); g, q = play(pg); pg.wait_for_timeout(500); shot('result'); ok(q > 0.5 and 'ชนะ' in T('act-result').inner_text(), 'a real-time win is the match result'); leave() if not T('act-result').count() else (T('act-result').locator('button').last.click(), pg.wait_for_timeout(300), leave())
    tile('merchant'); T('mk-rush').click(); g, q = play(pg, f'shop_{tag}'); ok(T('mk-rushed').count() == 1 and T('mk-rush').count() == 0, 'the shop rush is once a day'); leave()
    # touch: a player's own input moves the hero, pause and leave give the plain result
    tile('siege'); T('practice-siege').click(); pg.wait_for_timeout(400); T('arc-start').click(); pg.wait_for_timeout(2600); y0 = pg.evaluate("performance.now()"); (pg.keyboard.press('ArrowDown')); pg.keyboard.press('KeyJ'); pg.wait_for_timeout(400); shot('hand'); pg.keyboard.press('Escape'); pg.wait_for_timeout(200); ok(T('arc-paused').count() == 1, 'Esc pauses the game, not the board'); T('arc-quit').click(); pg.wait_for_timeout(200); ok(T('arcade').count() == 0 and T('act-siege').count() == 1, 'leaving goes back to the board'); leave()
    # the lens: only learned words; a duel never rests, so its word comes before the start and the fight waits for it
    LEARN = '''async (n) => { const V = await import('/src/lib/vocab.js'); const S = (await import('/src/store.js')).useStore; const bank = await V.loadBank('en'); const cards = Object.fromEntries(bank.slice(50, 50 + n).map((w) => [w.id, { box: 2, seen: 2, due: '2099-01-01', last: '2026-12-01' }]));
      S.getState().put('vocab', { ...(S.getState().items.vocab?.data || {}), id: 'vocab', cards, prefs: { gameLang: { lang: 'en', kind: 'word' } } }); return Object.fromEntries(bank.map((w) => [w.w, w.id in cards])) }'''
    app.goto(pg, 'adv', 'hunt', 1200); pg.evaluate(LEARN, 0); pg.wait_for_timeout(700); T('lens-chip').first.click(); pg.wait_for_timeout(400); ok(T('lens-none').count() == 1, 'nothing learned: the sheet says to learn first'); shot('lens0')
    known = pg.evaluate(LEARN, 20); pg.wait_for_timeout(900); ok(T('lens-none').count() == 0, 'learned words are counted'); shot('lens'); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    tile('tourney'); asked = []
    for i in range(5):
        T('practice-duel').click(); pg.wait_for_timeout(700); T('arc-start').click(); pg.wait_for_selector('[data-testid=arc-word]', timeout=5000); pg.wait_for_timeout(500); w = pg.locator('[data-testid=arc-word] b').first.inner_text(); asked.append(w); shot('word') if not i else None
        if not i: ok(pg.locator('[data-word]').count() == 3, 'three meanings')
        pg.locator('[data-word][data-ok="1"]').click(); pg.wait_for_selector('[data-testid=arcade][data-phase=play]', timeout=6000); pg.keyboard.press('Escape'); pg.wait_for_timeout(200); T('arc-quit').click(); pg.wait_for_timeout(500)
    print(asked); ok(all(known.get(w) for w in asked), 'only learned words are asked'); ok(len(set(asked)) == 5, 'five runs, five different words')
    ok(not errs, f'no page errors {errs[:3]}'); print('FAILS', len(bad)); b.close(); sys.exit(1 if bad else 0)
