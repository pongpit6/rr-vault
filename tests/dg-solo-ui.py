# Local only (private packs). Walks chapter 1 of the Digital Gate with no partner at all.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
W, H = int(sys.argv[1]), int(sys.argv[2])
from playwright.sync_api import sync_playwright
from dg_mock import Mock
T = lambda s: f'[data-testid={s}]'
fails = []
def ok(c, m): print('ok  ' if c else 'FAIL', m, flush=True); (None if c else fails.append(m))
m = Mock()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 700); m.install(ctx)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('http://127.0.0.1:4173/'); pg.wait_for_timeout(2500)
    if pg.get_by_text('ข้ามทั้งหมด').count(): pg.get_by_text('ข้ามทั้งหมด').click(); pg.wait_for_timeout(1000)
    pg.goto('http://127.0.0.1:4173/#vault'); pg.wait_for_timeout(2500); pg.locator('[data-testid=rpg-tab-play]:visible').first.click(); pg.wait_for_timeout(1200); pg.locator(T('game-tile-gate')).click()
    pg.wait_for_selector(T('dg-solo'), timeout=90000); pg.wait_for_timeout(800); pg.screenshot(path=f'/tmp/lc/dgs_hub_{W}.png')
    def story():
        while pg.locator(T('dg-story-ok')).count(): pg.locator(T('dg-story-ok')).click(); pg.wait_for_timeout(300)
    pos = lambda: pg.evaluate("()=>{const e=document.querySelector('[data-testid=dg-hero]');const w=document.querySelector('[data-testid=dg-walk]');if(!e)return -1;return new DOMMatrix(getComputedStyle(e).transform).m41/(w.clientHeight/420)}")
    pg.locator(T('dg-go')).click(); pg.wait_for_timeout(400); ok(pg.locator(T('dg-story')).count() == 1, 'the prologue plays for a lone traveller'); story(); story()
    pg.wait_for_timeout(400); ok(pg.locator(T('dg-walk')).count() == 1, 'walking'); pg.wait_for_timeout(700); ok(pg.locator('.dg-walk .dg-mon-in > i, [data-testid=dg-walk] .dg-mon-in > i').count() == 0, 'everyone in the first area has a picture, no question marks'); pg.screenshot(path=f'/tmp/lc/dgs_walk_{W}.png')
    def cross(shot=False):
        bumped = False; back = 0
        for _ in range(1600):
            story(); x = pos()
            if x > 1560: pg.keyboard.up('ArrowRight'); return bumped, back
            pg.keyboard.down('ArrowRight')
            if x < back - 25: bumped = True; (pg.screenshot(path=f'/tmp/lc/dgs_bump_{W}.png') if shot else None)
            back = max(back, x)
            if 742 < x < 775 or (bumped and x > 560): pg.locator(T('dg-jump')).dispatch_event('pointerdown')
            pg.wait_for_timeout(40)
        raise Exception('stuck')
    bumped, _ = cross(True); ok(bumped and pg.locator(T('dg-battle')).count() == 0, 'a wild one pushes the hero back, no fight starts')
    pg.keyboard.down('ArrowLeft')
    for _ in range(400):
        if pg.locator(T('dg-xtal')).count() == 0 or pos() < 200: break
        if 742 < pos() < 860: pg.locator(T('dg-jump')).dispatch_event('pointerdown')
        pg.wait_for_timeout(40)
    pg.keyboard.up('ArrowLeft'); left = pg.locator(T('dg-xtal')).count(); ok(left == 0, f'three crystals gathered (left {left})'); pg.wait_for_timeout(1500)
    cross(); pg.locator(T('dg-use')).click(); pg.wait_for_timeout(600); story(); ok(pg.locator(T('dg-walk')).count() == 1, 'the way to the second area is open')
    pg.locator(T('dg-leave')).click(); pg.wait_for_timeout(500); ok(pg.locator('.dg-foebook [data-on="1"]').count() >= 1, 'met ones are written in the book'); pg.screenshot(path=f'/tmp/lc/dgs_after_{W}.png', full_page=True)
    pg.locator(T('dg-area')).nth(4).click(); pg.wait_for_timeout(500); story(); cross(); g = pg.locator(T('dg-use')); g.click(); pg.wait_for_timeout(400); ok(pg.locator(T('dg-battle')).count() == 0 and pg.locator(T('dg-walk')).count() == 1, 'the boss gate stays shut without a partner')
    pg.wait_for_timeout(2500); g = (m.save or {}).get('game') or {}; ok(g.get('bag', {}).get('M01', 0) in (1, 2) and g.get('area') == 1 and not g.get('partner') and g.get('clear') == 0, f"saved: bag {g.get('bag')} area {g.get('area')} partner {g.get('partner')}")
    ok(not errs, f'no errors {errs[:3]}'); b.close()
print('fails', len(fails)); sys.exit(1 if fails else 0)
