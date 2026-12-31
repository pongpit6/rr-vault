"""One measure for every window: the real pixels behind each text against its colour, on light and on dark ground alike, the whole length of a window that scrolls.
Used by tests/walk-contrast-ui.py. (His report of 31 Dec 2026: dark letters on dark cards in the house of his land, seen only in the night theme.)"""
import io, re
from collections import Counter
from PIL import Image
JS = r'''(sel) => { const out = [], roots = [...document.querySelectorAll(sel)], root = roots[roots.length - 1]; if (!root) return out; const cx2 = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), flat = (c) => { cx2.clearRect(0, 0, 1, 1); cx2.fillStyle = c; cx2.fillRect(0, 0, 1, 1); const d = cx2.getImageData(0, 0, 1, 1).data; return `rgba(${d[0]},${d[1]},${d[2]},${d[3] / 255})` }
 for (const el of root.querySelectorAll('*')) { if (el.closest('svg,canvas,option,[aria-hidden=true]')) continue; const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim(); if (!/[\p{L}\p{N}]/u.test(own)) continue
  const s = getComputedStyle(el), g = document.createRange(), t = [...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()); g.selectNodeContents(t); const r = g.getClientRects()[0]; if (!r || r.width < 3 || r.height < 5 || s.visibility === 'hidden') continue
  const cx = r.left + Math.min(r.width / 2, 40), cy = r.top + r.height / 2; if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) continue
  let c = el, seen = true; while ((c = c.parentElement)) { const o = getComputedStyle(c); if (o.overflowY !== 'visible') { const q = c.getBoundingClientRect(); if (r.top < q.top - 1 || r.bottom > q.bottom + 1) seen = false } if (c === root) break } if (!seen) continue
  let op = 1; for (c = el; c; c = c.parentElement) op *= +getComputedStyle(c).opacity
  if ([r.top + 1, cy, r.bottom - 1].some(y => { const top = document.elementsFromPoint(cx, y).find(e => getComputedStyle(e).pointerEvents !== 'none'); return top && !el.contains(top) && !top.contains(el) })) continue
  out.push({ x: r.left, y: r.top, w: r.width, h: r.height, color: flat(s.webkitTextFillColor || s.color), op, sh: s.textShadow !== 'none' || s.webkitTextStrokeWidth !== '0px', off: !!el.closest(':disabled,[data-off],[data-no],[data-lock],[data-dark]'), text: own.slice(0, 34), cls: `${el.tagName.toLowerCase()}.${(el.getAttribute('class') || '').slice(0, 60)}`, tid: el.closest('[data-testid]')?.dataset.testid || '', up: `${el.parentElement?.tagName.toLowerCase()}.${(el.parentElement?.getAttribute('class') || '').slice(0, 40)}` }) }
 return out }'''
SCROLL = r'''(a) => { const [sel, dy] = a, roots = [...document.querySelectorAll(sel)], root = roots[roots.length - 1]; if (!root) return false; const l = [root, ...root.querySelectorAll('*')].filter(e => e.scrollHeight - e.clientHeight > 20 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)).sort((p, q) => q.clientHeight * q.clientWidth - p.clientHeight * p.clientWidth)[0] || (sel === 'body' || root.scrollHeight > innerHeight + 20 ? document.scrollingElement : null); if (!l) return false; if (dy < 0) { l.scrollTop = 0; return true } const was = l.scrollTop; l.scrollTop += Math.max(120, l.clientHeight * .8); return l.scrollTop > was + 4 }'''
def rgb(s): v = [float(x) for x in re.findall(r'[\d.]+(?:e-?\d+)?', s)]; return v[:3], (v[3] if len(v) > 3 else 1)
def lum(c): f = lambda v: v / 255 / 12.92 if v / 255 <= .03928 else ((v / 255 + .055) / 1.055) ** 2.4; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2])
def ratio(a, b): a, b = lum(a), lum(b); return (max(a, b) + .05) / (min(a, b) + .05)
def one(pg, key, sel, out, least=3.0):
    items = pg.evaluate(JS, sel); im = Image.open(io.BytesIO(pg.screenshot(animations='disabled'))).convert('RGB'); k = im.width / pg.viewport_size['width']
    for it in items:
        x0, y0, x1, y1 = [int(v * k) for v in (max(0, it['x'] - 2), max(0, it['y']), it['x'] + it['w'] + 2, it['y'] + it['h'])]; c = im.crop((x0, y0, min(x1, im.width), min(y1, im.height)))
        if c.width < 3 or c.height < 3: continue
        col, a = rgb(it['color']); a *= it['op']; px = Counter((p[0] // 8, p[1] // 8, p[2] // 8) for p in c.getdata()); near = lambda q: sum(abs(q[i] * 8 + 4 - col[i]) for i in range(3)) < 40
        bg = next((q for q, _ in px.most_common(3) if not (near(q) and len(px) > 1 and px.most_common(2)[1][1] > px.most_common(1)[0][1] * .5)), px.most_common(1)[0][0]); bg = [v * 8 + 4 for v in bg]; fg = [col[i] * a + bg[i] * (1 - a) for i in range(3)]; r = ratio(fg, bg)
        need = 2.0 if it['off'] else least
        if r < need and not it['sh']: out.setdefault((key.split('|')[0], it['up'], it['cls'], it['text'][:14]), {**it, 'page': key, 'r': round(r, 2), 'bg': bg, 'fg': [round(v) for v in fg]})
def scan(pg, key, sel, out, least=3.0, most=14):
    pg.evaluate(SCROLL, [sel, -1]); pg.wait_for_timeout(60); one(pg, key, sel, out, least)
    for _ in range(most):
        if not pg.evaluate(SCROLL, [sel, 1]): break
        pg.wait_for_timeout(90); one(pg, key, sel, out, least)
    pg.evaluate(SCROLL, [sel, -1])
def show(out):
    for (k, *_), it in out.items(): print('LOW', it['r'], it['page'], '|', it['text'], '|', it['up'], '>', it['cls'], '|', it['tid'], it['fg'], it['bg'], 'off' if it['off'] else '')
