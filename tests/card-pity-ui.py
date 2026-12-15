import sys, json; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
d = json.load(open('/tmp/fx/rpg.json'))
d['farm']['dex'].update({'wolf': 250, 'king_slime': 60, 'bandit': 98})
d['farm']['glowDex'] = {'pixie': 200}
d['farm']['cards'] = {'wolf': 3}
app.data = d
with sync_playwright() as p:
    b, pg, errs = app.boot(p, 390, 844)
    app.goto(pg, 'adv', 'hunt'); pg.locator('[data-testid=rpg-tab-adv]').click(); pg.wait_for_timeout(1500)
    n = pg.locator('[data-testid=pity-note]')
    print('note', n.count(), n.inner_text().replace('\n', ' | ')[:300] if n.count() else '')
    n.screenshot(path='/tmp/act/pity_note.png') if n.count() else None
    st = pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('keyval-store'); r.onsuccess = () => { const g = r.result.transaction('keyval').objectStore('keyval').get('vault:items'); g.onsuccess = () => { const f = g.result.rpg.data.farm; res({ cards: f.cards, glow: f.glowCards, cp: f.cardPity, gp: f.glowPity }) } } })""")
    print(st)
    # reload: nothing granted twice
    pg.reload(); pg.wait_for_timeout(2500)
    st2 = pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('keyval-store'); r.onsuccess = () => { const g = r.result.transaction('keyval').objectStore('keyval').get('vault:items'); g.onsuccess = () => { const f = g.result.rpg.data.farm; res({ cards: f.cards, n: (f.pityNote || []).length }) } } })""")
    print('after reload', st2)
    print('errs', [e for e in errs if 'nested' not in e and 'descendant' not in e][:3]); b.close()
