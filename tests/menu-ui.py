"""Every main page keeps its way out: the app menu can be seen (nothing is painted over it) and pressed, on a phone, a tablet and a PC.
python3 tests/menu-ui.py"""
import sys; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
PAGES = ['home', 'money', 'habits', 'portfolio', 'bitcoin', 'market', 'fortune', 'settings', 'vault']; bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m, flush=True); (None if c else bad.append(m))
# the juice layer is the empty glass for coin bursts; anything else on top counts. pointer-events are switched on for everything first, so a picture that lets clicks through is still seen as covering the menu
SEEN = """()=>{const st=document.createElement('style');st.textContent='*{pointer-events:auto!important}';document.head.append(st);
const bar=[...document.querySelectorAll('[data-testid=app-aside],nav.ui-nav')].find(e=>e.getBoundingClientRect().width>0);if(!bar){st.remove();return ['no menu']}
const out=[];for(const b of bar.querySelectorAll('button')){const r=b.getBoundingClientRect();if(!r.width||r.bottom>innerHeight||r.top<0)continue;const t=document.elementsFromPoint(r.x+r.width/2,r.y+r.height/2).find(e=>!e.closest('.juice-layer'));if(!b.contains(t))out.push((b.innerText||b.title).trim()+' under '+(t?.className||t?.tagName))}
st.remove();return out}"""
with sync_playwright() as p:
    for W, H in ((390, 844), (820, 1180), (1920, 950)):
        b, pg, errs = app.boot(p, W, H)
        for t in PAGES:
            pg.goto(f'http://127.0.0.1:4173/#{t}'); pg.reload(); pg.wait_for_timeout(1800); r = pg.evaluate(SEEN); ok(not r, f'{W} {t}: the menu is in sight {r[:3]}')
        for sub in ('today', 'tarot', 'taksa', 'bazi'):
            pg.goto('http://127.0.0.1:4173/#fortune'); pg.reload(); pg.wait_for_timeout(1500); pg.locator(f'[data-testid=fortune-tab-{sub}]').click(); pg.wait_for_timeout(700); r = pg.evaluate(SEEN); ok(not r, f'{W} fortune {sub}: the menu is in sight {r[:3]}')
            pg.locator('[data-testid=app-aside]:visible, nav.ui-nav:visible').first.get_by_text('หน้าแรก', exact=True).click(); pg.wait_for_timeout(500); ok(pg.evaluate('location.hash') == '#home', f'{W} fortune {sub}: one press goes home')
        b.close()
print('FAILS', len(bad)); sys.exit(1 if bad else 0)
