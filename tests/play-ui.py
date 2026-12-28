"""The new games inside the app: every activity's short run, leaving by the pause card, the game hall with records, the monster ring,
the puzzles behind Crystal Duel, sending a mission in one tap and riding along, a word before a gift. python3 tests/play-ui.py W H tag"""
import sys, json, os; sys.path.insert(0, '/tmp/pw'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import app
from play_bot import play, skip, BOT
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; os.makedirs('/tmp/act', exist_ok=True); bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m); (None if c else bad.append(m))
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].pop('camps', None); data['farm']['campLast'] = {}; data['farm'].setdefault('act', {}).pop('runs', None); data['farm'].pop('ring', None); app.data = data
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]'); shot = lambda n: pg.screenshot(path=f'/tmp/act/pl_{tag}_{n}.png')
    def tile(i, group='all'): app.goto(pg, 'play', group); k = pg.get_by_text('ข้ามทั้งหมด'); (k.click(), pg.wait_for_timeout(900), app.goto(pg, 'play', group)) if k.count() else None; pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(500); act(pg, i); pg.wait_for_timeout(1000)
    def leave(): T('act-exit').click(); T('act-exit-yes').click(); pg.wait_for_timeout(400)
    for i in ('tourney', 'merchant', 'siege', 'board', 'boss'): pg.evaluate(f"localStorage.setItem('vault:act','{i}')")
    # hall
    tile('hall', 'games'); pg.wait_for_timeout(700); shot('hall'); ok(pg.locator('[data-testid=hall] canvas').count() == 9 and pg.locator('[data-testid=hall] > button').count() == 13, f"one card a game, nine of them moving ({pg.locator('[data-testid=hall] canvas').count()}, {pg.locator('[data-testid=hall] > button').count()})")
    T('hall-ride').click(); pg.wait_for_timeout(500); shot('stage'); T('bn-free').click(); g, _ = play(pg, f'hall_{tag}', skill=0.3, goal=False, speed=8); shot('over'); ok(g == 'ride' and T('pl-again').count() == 1, 'a free run ends with "again"'); T('pl-again').click(); pg.wait_for_timeout(700); ok(pg.locator('[data-testid=pl-over]').count() == 0, 'again starts at once'); pg.keyboard.press('Escape'); pg.wait_for_timeout(300); ok(T('pl-resume').count() == 1 and pg.locator('.pl-gift').count() == 3, 'Esc pauses while a gift is chosen'); T('pl-resume').click(); pg.wait_for_timeout(300); ok(T('pl-resume').count() == 0 and pg.locator('.pl-gift').count() == 3, 'and the gifts are still there'); pg.locator('.pl-gift').first.click(); pg.wait_for_timeout(700); pg.keyboard.press('Escape'); pg.wait_for_timeout(300); shot('pause'); ok(T('pl-resume').count() == 1, 'Esc pauses')
    d0 = pg.evaluate('__run().s.t'); pg.wait_for_timeout(500); ok(pg.evaluate('__run().s.t') == d0, 'the pause card really stops the game'); T('pl-resume').click(); pg.wait_for_timeout(400); ok(pg.evaluate('__run().s.t') > d0, 'and it goes on'); skip(pg); pg.wait_for_timeout(400); ok('สถิติ' in T('bn-free').inner_text(), 'the record stands on the card'); shot('hall2')
    # ring
    tile('ring', 'games'); 
    if T('rg-begin').count(): T('rg-begin').click()
    else: pg.locator('[data-testid=rg-start] button').last.click()
    pg.wait_for_timeout(600); T('rg-tab-arena').click(); pg.wait_for_timeout(300); pg.locator('[data-testid^=rg-stage-], .rg-road button').first.click(); pg.wait_for_timeout(400); shot('versus'); T('rg-go').click(); g, q = play(pg, f'ring_{tag}', speed=5); shot('ringres'); ok(g == 'fling' and q >= 0.6, f'the raised team wins the first arena ({q})'); ok('EXP' in pg.locator('body').inner_text(), 'and gets EXP')
    # duel menu
    tile('duel'); pg.wait_for_timeout(1500); ok(T('game-tile-cp').count() == 0, 'no separate tile for the puzzles')
    if T('duel-puzzle').count() == 0: pg.locator('[data-testid^=starter-]').first.click(); pg.wait_for_timeout(1200)
    shot('duel'); T('duel-puzzle').click(); pg.wait_for_timeout(900); shot('puzzle'); ok(pg.locator('[data-testid^=act-]').count() > 0, 'the puzzles open from the duel menu')
    # board
    tile('board', 'jobs'); shot('board'); pg.locator('[data-testid^=gb-c-forage], [data-testid^=gb-c-]').first.click(); pg.wait_for_timeout(300)
    if pg.locator('[data-testid^=gb-agent-]:not([disabled])').count(): pg.locator('[data-testid^=gb-agent-]:not([disabled])').first.click()
    pg.wait_for_timeout(200); shot('draft')
    ok(T('gb-ride').count() == 0 and T('gb-help').count() == 1, 'the board opens no game of its own, it says which one helps')
    # the five jobs are played in their games, to the end, by the bots
    for g0, i in (('fort', 'siege'), ('brawl', 'boss'), ('brawl', 'tourney'), ('delve', 'trail'), ('blade', 'craft')):
        tile(i); T(f'md-play-{i}').click(); g, q = play(pg, f'{i}_{tag}', speed=6, wait=240); pg.wait_for_timeout(700); shot(f'mode_{i}'); ok(g == g0 and q is not None and T('md-res').count() == 1, f'{i}: a day in {g0} ends in a result on its card (q {q}: {T("md-res").inner_text()[:90] if T("md-res").count() else ""})')
    LEARN = '''async (n) => { const V = await import('/src/lib/vocab.js'); const S = (await import('/src/store.js')).useStore; const bank = await V.loadBank('en'); const cards = Object.fromEntries(bank.slice(50, 50 + n).map((w) => [w.id, { box: 2, seen: 2, due: '2099-01-01', last: '2026-12-01' }]));
      S.getState().put('vocab', { ...(S.getState().items.vocab?.data || {}), id: 'vocab', cards, prefs: { gameLang: { lang: 'en', kind: 'word' } } }); return Object.fromEntries(bank.map((w) => [w.w, w.id in cards])) }'''
    # the lens: a learned word before every gift; the right one adds a fourth gift, only learned words are asked
    known = pg.evaluate(LEARN, 20); pg.wait_for_timeout(900); shot('learn'); tile('hall', 'games'); T('hall-fort').click(); T('bn-free').click(); pg.wait_for_selector('[data-testid=play] canvas'); pg.evaluate(BOT, {'speed': 6, 'skill': 0.97}); pg.evaluate("(() => { const b = window.__play.bot; window.__play.bot = (s, v, V) => { if (s.phase === 'pick') { window.__play = undefined; return } b(s, v, V) } })()"); pg.wait_for_selector('[data-testid=pl-word]', timeout=60000); pg.wait_for_timeout(500); shot('word')
    w = T('pl-word').locator('h2').inner_text(); ok(known.get(w), f'the word "{w}" is a learned one'); pg.locator('[data-testid=pl-word] [data-ok="1"]').click(); pg.wait_for_timeout(1500); shot('gift'); n = pg.evaluate('__run().s.offer?.length'); ok(n == 4, f'the right word gives a fourth gift ({n})'); pg.locator('.pl-gift').first.click(); pg.wait_for_timeout(400); skip(pg)
    ok(not errs, f'no page errors {errs[:3]}'); print('FAILS', len(bad)); b.close(); sys.exit(1 if bad else 0)
