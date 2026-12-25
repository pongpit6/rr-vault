"""The Games page as every account sees it: with and without the owner's Digital Gate card, with and without jobs under way, at five widths.
25 Dec 2026: the gate card asked for two columns and split the whole page on his phone; no test save had that card. python3 tests/games-home-ui.py"""
import sys, json, os, datetime; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
bad = []; TAG = os.environ.get('TAG', '')
def ok(c, m): print('ok  ' if c else 'FAIL', m, flush=True); (None if c else bad.append(m))
day = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=7)).date().isoformat()
SEEN = """() => { const g = document.querySelector('.gmh'), G = g.getBoundingClientRect(), k = [...g.children].map((c) => [c.dataset.testid || c.className || c.tagName, c.getBoundingClientRect()]), out = []
  const cols = getComputedStyle(g).gridTemplateColumns.split(' ').length; if (cols !== 1) out.push(`${cols} columns`)
  for (const [n, r] of k) if (Math.abs(r.width - G.width) > 2 && r.width < G.width - 2 && n !== 'gh-foot') out.push(`${n} is ${Math.round(r.width)} of ${Math.round(G.width)}`)
  k.forEach(([n, r], i) => { const p = k[i - 1]; if (p && r.top < p[1].bottom - 1) out.push(`${n} lies over ${p[0]}`) })
  for (const b of g.querySelectorAll('button b')) if (b.getBoundingClientRect().right > innerWidth + 1) out.push(`${b.textContent} leaves the screen`)
  if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways'); return out }"""
def gate(route):
    r = route.fetch(); t = r.text(); assert 'setOk(v)' in t; route.fulfill(response=r, body=t.replace('useState(false)', 'useState(true)').replace('setOk(v)', 'setOk(true)'))
with sync_playwright() as p:
    for owner in (True, False):
        for hot in (True, False):
            d = json.load(open('/tmp/fx/rpg.json')); f = d['farm']; f['camps'] = {}; f['pond'] = {**(f.get('pond') or {}), 'day': {'d': day, 'n': 2 if hot else 0}}; app.data = d
            b, pg, errs = app.boot(p, 390, 844)
            if owner: pg.route('**/DigitalGateTile.jsx*', gate)
            app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').first.click(); pg.wait_for_timeout(900)
            ok(pg.locator('[data-testid=game-tile-gate]').count() == int(owner) and pg.locator('[data-testid=continue-list]').count() == int(hot), f'the page is in the wanted state (gate {owner}, jobs {hot})')
            for w, h in ((320, 700), (393, 852), (430, 932), (820, 1180), (1920, 1000)):
                pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(350); r = pg.evaluate(SEEN); ok(not r, f'gate {owner}, jobs {hot}, {w} wide {r}')
                if owner and hot and w in (393, 1920): pg.screenshot(path=f'/tmp/act/home{TAG}_{w}.png', full_page=False)
            ok(not errs, f'no page errors {errs[:2]}'); b.close()
print('FAILS', bad); sys.exit(1 if bad else 0)
