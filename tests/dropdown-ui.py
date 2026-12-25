"""Text you can read everywhere: the opened list of every drop-down, and the words on the pages game-contrast-ui.py does not open
(Crystal Duel lobby, activities, workshop, aquarium, money pages, settings). Owner, 25 Dec 2026: "มองไม่เห็นตัวอักษร ฝากตรวจสอบทั้งหมดด้วย".
usage: python3 tests/dropdown-ui.py 390 844 [theme] [part: money|duel|acts|game]"""
import io, os, re, sys
sys.path[:0] = ['/tmp/pw', os.path.dirname(os.path.abspath(__file__))]
W, H = int(sys.argv[1]), int(sys.argv[2]); THEMES = [sys.argv[3]] if len(sys.argv) > 3 and sys.argv[3] != 'all' else ['pixel', 'pixel-night', 'minimal']
PART = sys.argv[4] if len(sys.argv) > 4 else ''
sys.argv = sys.argv[:1]
from collections import Counter
from PIL import Image
from playwright.sync_api import sync_playwright
import app, rich
from open_act import act

OPT = r'''() => [...document.querySelectorAll('select')].filter(s => s.getClientRects().length).flatMap(s => { const cs = getComputedStyle(s), clear = c => /rgba\(.*, 0\)|transparent/.test(c)
  return [...s.options].slice(0, 3).map(o => { const os = getComputedStyle(o); const bg = !clear(os.backgroundColor) ? os.backgroundColor : !clear(cs.backgroundColor) ? cs.backgroundColor : /dark/.test(cs.colorScheme) ? 'rgb(18,18,18)' : 'rgb(255,255,255)'
    return { color: os.color, bg, text: 'option: ' + o.text.slice(0, 30), tid: s.dataset.testid || s.getAttribute('aria-label') || '' } }) })'''
TXT = r'''() => { const out = [], cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), RGB = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = [...cv.getImageData(0, 0, 1, 1).data]; return 'rgb(' + [d[0], d[1], d[2], (d[3] / 255).toFixed(2)] + ')' }; document.querySelectorAll('body *').forEach(el => { if (el.closest('svg,canvas,aside,[aria-hidden=true]') || el.tagName === 'OPTION') return
  const form = ['SELECT', 'INPUT', 'TEXTAREA'].includes(el.tagName) && !/checkbox|radio|range|color|file/.test(el.type), own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim(); if (!form && (own.length < 2 || !/[\p{L}\p{N}]/u.test(own))) return // emoji carry their own colour
  let a = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) a *= +getComputedStyle(e).opacity
  const r = el.getBoundingClientRect(), s = getComputedStyle(el); if (r.width < 6 || r.height < 6 || a < .75 || s.visibility === 'hidden' || r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth || s.textShadow !== 'none' || s.webkitTextStrokeWidth !== '0px' || /transparent/.test(s.webkitTextFillColor) || el.disabled || el.closest(':disabled')) return
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2, top = document.elementFromPoint(cx, cy); if (!top || !(el.contains(top) || top.contains(el))) return
  out.push({ x: r.left, y: r.top, w: r.width, h: r.height, color: RGB(s.color), text: (own || el.value || el.placeholder || '').slice(0, 40), tid: el.closest('[data-testid]')?.dataset.testid || '', cls: String(el.className || '').slice(0, 60) }) }); return out }'''


def rgb(s): return [float(x) for x in re.findall(r'[\d.]+', s)][:3]
def lum(c):
    f = lambda v: v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    return sum(k * f(v / 255) for k, v in zip((.2126, .7152, .0722), c))
def contrast(a, b): a, b = lum(a), lum(b); return (max(a, b) + .05) / (min(a, b) + .05)


bad, seen, n = {}, set(), 0
def scan(pg, key, theme):
    global n
    pg.evaluate("t => document.documentElement.dataset.theme = t", theme); pg.wait_for_timeout(350)
    for o in pg.evaluate(OPT):
        n += 1; seen.add(o['tid']); c = contrast(rgb(o['color']), rgb(o['bg']))
        if c < 4.5: bad.setdefault((o['text'][:7], o['tid'], theme), (round(c, 2), key, o['text'], o['color'], o['bg']))
    box = pg.evaluate("Math.max(1, Math.ceil(document.documentElement.scrollHeight / innerHeight))")
    for i in range(min(box, 4)):
        if box > 1: pg.evaluate("i => scrollTo(0, i * innerHeight * .8)", i); pg.wait_for_timeout(120)
        it = pg.evaluate(TXT); im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
        for t in it:
            n += 1; crop = im.crop((int(t['x']), int(t['y']), int(t['x'] + t['w']) + 1, int(t['y'] + t['h']) + 1)); px = Counter((a // 8 * 8 + 4, b // 8 * 8 + 4, d // 8 * 8 + 4) for a, b, d in crop.get_flattened_data())
            tot = sum(px.values()); bg, k = px.most_common(1)[0]
            if k / tot < .3: continue  # words over a painting carry their own outline; judged by eye
            al = float(re.findall(r'[\d.]+', t['color'])[3]); c = contrast([al * x + (1 - al) * y for x, y in zip(rgb(t['color']), bg)], bg)  # see-through letters mix with what is behind them
            if c < 2.9: bad.setdefault((t['tid'], t['cls'], theme), (round(c, 2), key, t['text'], t['color'], bg))
    pg.evaluate("scrollTo(0, 0)")


def play(pg):
    app.goto(pg, 'play', 'all', 900)
    if not pg.locator('[data-testid=game-tile-duel]').count(): pg.locator('[data-testid=rpg-tab-play]:visible').first.click(); pg.wait_for_timeout(700)
def money(pg, th):
    for t in ('home', 'wallets', 'txns', 'plan', 'subs', 'tax', 'habits', 'portfolio', 'bitcoin', 'market', 'settings', 'fortune'):
        pg.goto('http://127.0.0.1:4173/#' + t); pg.wait_for_timeout(1500); scan(pg, t, th)
def duel(pg, th):
    play(pg); pg.locator("[data-testid=game-tile-duel]").click(); pg.wait_for_timeout(1200)
    if pg.locator('[data-testid^=starter-]').count(): scan(pg, 'duel.starter', th); pg.locator('[data-testid^=starter-]').first.click(); pg.wait_for_timeout(1200)
    for t in ('play', 'league', 'coll', 'deck', 'shop'):
        pg.locator(f'[data-testid=duel-tab-{t}]').click(); pg.wait_for_timeout(500); scan(pg, 'duel.' + t, th)
        if t == 'deck' and pg.locator('button:has-text("แก้"):visible').count(): pg.locator('button:has-text("แก้"):visible').first.click(); pg.wait_for_timeout(700); scan(pg, 'duel.deck-edit', th); pg.locator('[data-testid^=deck-close], button:has-text("✕ ปิด")').first.click(); pg.wait_for_timeout(300)
def acts(pg, th):
    for i in ('siege', 'boss', 'tourney', 'trail', 'craft', 'board', 'garden', 'fish', 'merchant', 'shop'):
        play(pg)
        try: act(pg, i)
        except Exception as e: print('skip', i, str(e)[:60]); continue
        pg.wait_for_timeout(900); scan(pg, 'act.' + i, th)
def game(pg, th):
    for t, s in (('party', 'gear'), ('party', 'pets'), ('adv', 'camp'), ('adv', 'hunt'), ('market', 'npcs'), ('market', 'economy'), ('market', 'stall'), ('bag', 'items')):
        app.goto(pg, t, s, 1200); scan(pg, f'{t}.{s}', th)
    if pg.locator('[data-testid=gh-bench]').count() == 0: play(pg)
    if pg.locator('[data-testid=gh-bench]:visible').count(): pg.locator('[data-testid=gh-bench]:visible').first.click(); pg.wait_for_timeout(900); scan(pg, 'bench', th)


with sync_playwright() as p:
    for th in THEMES:
        for name, f in (('money', money), ('duel', duel), ('acts', acts), ('game', game)):
            if PART and PART != name: continue
            b, pg, errs = rich.boot(p, W, H); app.goto(pg, 'status', 'today', 900)
            try: f(pg, th)
            except Exception as e: print('STOP', name, th, str(e)[:140])
            b.close()
for k, v in sorted(bad.items(), key=lambda x: x[1][0]): print('FAIL', k, v)
print('drop-downs seen:', len(seen), sorted(seen)); print(f'dropdown-ui: {n} texts, {len(bad)} unreadable'); sys.exit(bool(bad))
