"""Look at the new cards: python3 tests/card-look.py out.png 'query' [w h] ; prints page errors and missing pictures"""
import sys
from playwright.sync_api import sync_playwright
out, q = sys.argv[1:3]; w, h = (int(x) for x in sys.argv[3:5]) if len(sys.argv) > 4 else (1300, 900)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); pg = b.new_page(viewport={'width': w, 'height': h}); errs = []; miss = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('response', lambda r: r.status >= 400 and miss.append(r.url.split('/')[-1]))
    pg.goto('http://127.0.0.1:4173/tests/card-preview.html?' + q); pg.wait_for_timeout(4500); pg.screenshot(path=out); print('errs', errs, 'missing', miss); b.close()
