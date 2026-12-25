# Game theme contrast check (local, like the act-*-ui.py tests): every game page and a few sheets in the pixel,
# pixel-night and minimal themes. It measures the real background pixels behind each text, button and field and
# fails on a light patch with weak text (the white boxes the owner saw on 21 Dec 2026: "อ่านต่อ" buttons,
# drop-downs, lore buttons, the debt card, map labels).
# usage: python3 tests/game-contrast-ui.py 390 844 [theme]   (dev server on 127.0.0.1:4173, helper /tmp/pw/app.py, fixture /tmp/fx/rpg.json)
import sys, json, io, os, re
sys.path.insert(0, '/tmp/pw')
W, H = int(sys.argv[1]), int(sys.argv[2])
THEMES = [sys.argv[3]] if len(sys.argv) > 3 else ['pixel', 'pixel-night', 'minimal']
sys.argv = sys.argv[:1]
from collections import Counter
from playwright.sync_api import sync_playwright
from PIL import Image
import app

SUBS = {'status': ['today'], 'adv': ['hunt', 'map', 'camp', 'log'], 'play': ['all'],
        'party': ['members', 'identity', 'skills', 'gear', 'shadows', 'pets'], 'bag': ['items'],
        'market': ['shop', 'craft', 'stall', 'exchange', 'town', 'buildings', 'npcs', 'decor', 'economy'],
        'quests': ['daily', 'weekly', 'monthly', 'story'], 'collection': ['dex', 'cards', 'museum', 'appearance', 'achievements', 'story']}
OK_TID = {'eq-shards', 'guide-sec-start-tabs'}
IMG = ('lq-tile', 'lq-card', 'tabular-nums', 'lq-gain')  # text drawn over pixel art, read through its outline
JS = r'''(rootSel) => {
 const root = document.querySelector(rootSel); if (!root) return []
 const out = []
 const vis = (el) => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.2 }
 root.querySelectorAll('*').forEach(el => {
   if (el.closest('[data-board]') || el.closest('svg') || el.tagName === 'OPTION') return
   const form = ['SELECT', 'INPUT', 'TEXTAREA', 'BUTTON'].includes(el.tagName)
   const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim()
   if (!form && own.length < 2) return
   if (!vis(el)) return
   const r = el.getBoundingClientRect(), s = getComputedStyle(el)
   out.push({ x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, color: s.color, tag: el.tagName, cls: (el.className || '').toString().slice(0, 90), text: (own || el.value || el.innerText || '').trim().slice(0, 50), tid: el.closest('[data-testid]')?.dataset.testid || '' })
 })
 return out }'''

def rgb(s): return [float(x) for x in re.findall(r'[\d.]+', s)][:3]
def lum(c):
    def ch(v):
        v /= 255; return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2])
def contrast(a, b):
    la, lb = lum(a), lum(b); return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)

def scan(pg, key, root, theme, res):
    pg.evaluate("t => document.documentElement.dataset.theme = t", theme)
    pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)")
    pg.evaluate("document.querySelectorAll('.game-read button[aria-expanded=false]').forEach(b => { try { b.click() } catch (e) {} })")
    pg.wait_for_timeout(450)
    items = pg.evaluate(JS, root)
    im = Image.open(io.BytesIO(pg.screenshot(full_page=True))).convert('RGB')
    for it in items:
        if any(t in it['cls'] for t in IMG) or (it['tag'] == 'BUTTON' and it['tid'].startswith(('atlas-', 'museum-spot', 'card-'))): continue
        if it['tid'].startswith('today-next-') or it['tid'] in OK_TID: continue  # checked by eye on 21 Dec 2026: outlined text over art / sampled the glyph, not the panel
        x0, y0 = max(0, int(it['x'])), max(0, int(it['y'])); x1, y1 = min(im.width, int(it['x'] + it['w'])), min(im.height, int(it['y'] + it['h']))
        if x1 - x0 < 3 or y1 - y0 < 3: continue
        crop = im.crop((x0, y0, x1, y1)).resize((max(1, (x1 - x0) // 2), max(1, (y1 - y0) // 2)))
        bg = Counter((p[0] // 8 * 8, p[1] // 8 * 8, p[2] // 8 * 8) for p in crop.get_flattened_data()).most_common(1)[0][0]
        c = contrast(rgb(it['color']), bg)
        if c < 2.6 and sum(bg) > 420: res.append({**it, 'page': key, 'theme': theme, 'bg': bg, 'ratio': round(c, 2)})

res = []
with sync_playwright() as p:
    for theme in THEMES:
        b, pg, errs = app.boot(p, W, H)
        app.goto(pg, 'status', 'today', 1200)
        for t, ss in SUBS.items():
            if t != 'status': # a fresh browser per tab: one page reloaded forty times stops answering
                res += [{'page': 'errors', 'theme': theme, 'tag': '-', 'ratio': 0, 'text': e[:50], 'cls': '', 'tid': ''} for e in errs[:1]]; b.close(); b, pg, errs = app.boot(p, W, H)
            for s in ss:
                app.goto(pg, t, s, 1400); scan(pg, f'{t}.{s}', '.game-read', theme, res)
        # a light app card (the debt card on quests › story) shown inside the game
        app.goto(pg, 'quests', 'story', 1400)
        for _ in range(5): # the app may still be saving the page he was on
            if pg.locator('.game-read [data-testid=game-where]').count(): break
            app.goto(pg, 'quests', 'story', 2500)
        pg.evaluate("""() => { const s = document.createElement('section'); s.className = 'card p-3.5'; s.dataset.testid = 'probe-card'
          s.innerHTML = '<b class="text-sm">หนี้ที่ต้องจ่ายเดือนนี้</b><div class="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs"><div class="text-emerald-700 font-semibold">จ่ายบิลรอบนี้ครบแล้ว</div><div class="text-[11px] text-slate-500">รูดเพิ่มหลังตัดรอบ</div></div><div class="bg-white/80 text-slate-600 px-2">ป้ายโปร่ง</div>'
          document.querySelector('.game-read [data-testid=game-where]').after(s) }""")
        scan(pg, 'probe.card', '[data-testid=probe-card]', theme, res)
        app.goto(pg, 'collection', 'cards', 1400)
        pg.locator('button[data-testid^=card-]').first.click(); pg.wait_for_timeout(700)
        if pg.locator('.ui-sheet').count(): scan(pg, 'sheet.card', '.ui-sheet', theme, res)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        pg.locator('[data-testid=guide-btn]').click(); pg.wait_for_timeout(800); scan(pg, 'guide', '[data-testid=game-guide]', theme, res)
        if errs: res.append({'page': 'errors', 'theme': theme, 'tag': '-', 'ratio': 0, 'text': errs[0][:50], 'cls': '', 'tid': ''})
        b.close()
os.makedirs('test-results', exist_ok=True)
json.dump(res, open(f'test-results/game-contrast-{W}.json', 'w'), ensure_ascii=False, indent=1)
for r in res: print('LOW', r['theme'], r['page'], r['tag'], r['ratio'], r['text'][:30].replace('\n', ' '), r['cls'][:60], r['tid'])
print(f'game contrast {W}x{H}: {len(res)} light patches with weak text ({", ".join(THEMES)})')
sys.exit(1 if res else 0)
