"""Every window of his land read by the pixel, in the night theme too (it comes by itself in the evening): house, seeds, build, kitchen, orders, stable, pond, den, barracks, book, warp.
python3 tests/land-contrast-ui.py 390 844 [theme] (dev server on 4173, helper /tmp/pw/app.py, fixture /tmp/fx/rpg.json). His report of 31 Dec 2026: dark letters on dark cards in the house."""
import sys, os; W, H, TH = int(sys.argv[1]), int(sys.argv[2]), (sys.argv[3] if len(sys.argv) > 3 else 'pixel-night'); sys.argv = ['x']; sys.path[:0] = ['/tmp/pw', os.path.dirname(os.path.abspath(__file__))]
import app, contrast as C; from playwright.sync_api import sync_playwright
out = {}
with sync_playwright() as p:
    b, pg, er = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]'); wait = pg.wait_for_timeout; J = pg.evaluate
    app.goto(pg, 'adv', 'hunt', 2500); app.goto(pg, 'adv', 'hunt', 3500); J("t=>{document.documentElement.dataset.theme=t}", TH); T('land-door').click(); wait(3500)
    if T('hello-ok').count(): T('hello-ok').click(); wait(600)
    C.scan(pg, 'land', '[data-testid=land]', out, most=0); seen = 0
    for k in ('hello', 'seeds', 'build', 'cook', 'orders', 'works', 'sell', 'compost', 'house', 'bag', 'coop', 'barn', 'pond', 'den', 'barracks', 'book', 'warp'):
        J("(k)=>window.__land.open(k)", k); wait(450); seen += pg.locator('.wk-card').count(); C.scan(pg, k, '.wk-card', out); sub = pg.locator('.wk-card nav button, .wk-card .tabs button, .wk-card [data-testid^=track-]')
        for i in range(min(16, sub.count())):
            try: sub.nth(i).click(timeout=600); wait(160); C.scan(pg, f'{k}|{i}', '.wk-card', out, most=4) if pg.locator('.wk-card').count() else J("(k)=>window.__land.open(k)", k)
            except Exception: pass
        if T('land-sheet-x').count(): T('land-sheet-x').click(); wait(120)
    b.close()
C.show(out); print(f'land windows {W}x{H} {TH}: {seen} read, {len(out)} hard to read', er[:2]); sys.exit(1 if out or er or seen < 16 else 0)
