"""Equipment shards after every run: the end card says what dropped, there is no daily limit, a lost run drops none. python3 tests/drop-ui.py W H tag"""
import sys, json, os; sys.path.insert(0, '/tmp/pw'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import app
from play_bot import BOT
from open_act import act  # noqa
from playwright.sync_api import sync_playwright
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m, flush=True); (None if c else bad.append(m))
d = json.load(open('/tmp/fx/rpg.json')); f = d['farm']; f['bench'] = {'day': {'d': '2099-01-01', 'n': 0}}; f['eq'] = {**(f.get('eq') or {}), 'bag': (f.get('eq') or {}).get('bag', []), 'shards': 100}; app.data = d
FARM = "import('/src/store.js').then((m) => (m.useStore || m.default).getState().items.rpg.data.farm)"
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]'); shot = lambda n: pg.screenshot(path=f'/tmp/act/drop_{tag}_{n}.png')
    app.goto(pg, 'play', 'games'); T('rpg-tab-play').click(); pg.wait_for_timeout(500); act(pg, 'hall'); pg.wait_for_timeout(900)
    T('hall-ride').click(); pg.wait_for_timeout(500); ok('ไม่จำกัด' in T('bn-shards').inner_text(), 'the stage page tells the shards'); T('bn-shards').scroll_into_view_if_needed(); shot('stage'); T('bn-play').click(); have, seen, late = 100, set(), 0
    for i in range(12):
        lose = i in (2, 3); pg.wait_for_selector('[data-testid=play] canvas'); pg.wait_for_timeout(300); pg.evaluate(BOT, {'speed': 12, 'skill': 0.02 if lose else 0.97}); pg.wait_for_selector('[data-testid=pl-end], [data-testid=pl-over]', timeout=90000); pg.wait_for_timeout(1200)
        n = int(T('pl-drop').get_attribute('data-n')); won = 'CLEAR' in T('pl-end').inner_text(); now = pg.evaluate(FARM)['eq']['shards']; ok(now == have + n and (won or n == 0) and n <= 3, f'run {i + 1}: {"won" if won else "lost"}, +{n}, {now} in all'); have = now
        key = 'drop' if n else ('none' if won else 'lost')
        if key not in seen: seen.add(key); shot(key)
        if 'เก็บครบแล้ว' in T('pl-got').inner_text() and won: late += n; seen.add('late'); shot('late')
        pg.evaluate('window.__play = undefined'); T('pl-again').click(); pg.wait_for_timeout(300)
    ok('late' in seen and late > 0, f'after the harvests of the day shards still drop (+{late})'); print('seen', seen); ok(not errs, f'no page errors {errs[:3]}'); b.close()
print('FAILS', bad); sys.exit(1 if bad else 0)
