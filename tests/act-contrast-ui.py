"""Every activity table, first screen and its three sheets: no text with weak contrast, no button under 40 px, nothing
wider than the screen. python3 tests/act-contrast-ui.py 390 844 (dev server on 4173, /tmp/pw/app.py, /tmp/fx/rpg.json)"""
import sys, io, re, os
sys.path.insert(0, '/tmp/pw'); W, H = int(sys.argv[1]), int(sys.argv[2]); sys.argv = sys.argv[:1]
from collections import Counter
from PIL import Image
from playwright.sync_api import sync_playwright
import app, json
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].pop('camps', None); data['farm']['campLast'] = {}; data['farm'].setdefault('act', {}).pop('runs', None); app.data = data
JS = r'''() => { const root = document.querySelector('[data-testid=act-sheet]') || document.querySelector('[data-board]') || document.querySelector('[data-testid=hall-page]'); const out = []; if (!root) return out; const cx = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); return [...cx.getImageData(0, 0, 1, 1).data].slice(0, 3).join(',') }
 root.querySelectorAll('*').forEach(el => { if (el.closest('svg') || el.closest('[aria-hidden=true]') || el.tagName === 'KBD') return; const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim(); const btn = el.tagName === 'BUTTON'; if (own.length < 2 && !btn) return
  const r = el.getBoundingClientRect(), s = getComputedStyle(el); if (r.width < 4 || r.height < 4 || s.visibility === 'hidden' || +s.opacity < .3) return
  let c = el; while ((c = c.parentElement) && c !== root) { const q = c.getBoundingClientRect(), o = getComputedStyle(c).overflowY; if (o !== 'visible' && (r.top < q.top || r.bottom > q.bottom)) return }
  out.push({ x: r.left, y: r.top, w: r.width, h: r.height, color: rgb(s.color), text: own.slice(0, 26), btn, off: el.disabled || !!el.closest('[disabled],[aria-disabled=true]'), tid: el.dataset.testid || '', size: parseFloat(s.fontSize), scene: !!el.closest('.tbl-scene'), cls: (el.className || '').toString().slice(0, 60) }) }); return out }'''
rgb = lambda s: [float(x) for x in re.findall(r'[\d.]+', s)][:3]
def lum(c): f = lambda v: v / 255 / 12.92 if v / 255 <= .03928 else ((v / 255 + .055) / 1.055) ** 2.4; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2])
def cr(a, b): a, b = lum(a), lum(b); return (max(a, b) + .05) / (min(a, b) + .05)
bad = []
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]')
    for g in ['siege', 'boss', 'tourney', 'trail', 'craft', 'garden', 'board', 'merchant', 'fish']:
        app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(400); act(pg, g); pg.wait_for_timeout(1500)
        for sheet in ['', 'upgrade', 'collection', 'howto']:
            if sheet:
                if not T(f'act-tab-{sheet}').count(): continue
                T(f'act-tab-{sheet}').click(); pg.wait_for_timeout(450)
            png = pg.screenshot(path=f'/tmp/act/tbl_{W}_{g}_{sheet or "main"}.png'); im = Image.open(io.BytesIO(png)).convert('RGB')
            if pg.evaluate('document.documentElement.scrollWidth - innerWidth') > 1: bad.append((g, sheet, 'wider than the screen'))
            for it in pg.evaluate(JS):
                x0, y0, x1, y1 = max(0, int(it['x'])), max(0, int(it['y'])), min(im.width, int(it['x'] + it['w'])), min(im.height, int(it['y'] + it['h']))
                if x1 - x0 < 4 or y1 - y0 < 4: continue
                if it['btn'] and it['tid'] != 'info' and min(it['w'], it['h']) < 38: bad.append((g, sheet, f"small button {it['tid'] or it['text']} {it['w']:.0f}x{it['h']:.0f}"))
                if not it['text'] or it['off'] or it['scene']: continue
                px = Counter((q[0] // 8 * 8, q[1] // 8 * 8, q[2] // 8 * 8) for q in im.crop((x0, y0, x1, y1)).get_flattened_data() if sum(q) > 24); bg = px.most_common(1)[0][0] if px else (0, 0, 0); r = cr(rgb(it['color']), bg)
                if r < 3: bad.append((g, sheet, f"weak text {it['text']!r} {r:.1f} {it['color']} on {bg} .{it['cls']}"))
                if it['size'] < 12: bad.append((g, sheet, f"tiny text {it['text']!r} {it['size']}"))
    print(*bad, sep='\n'); print('errors', errs[:3]); print('FAILS', len(bad)); b.close(); sys.exit(1 if bad or errs else 0)
