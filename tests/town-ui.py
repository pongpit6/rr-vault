"""The Town pages (Stage.jsx): scenes, picking, buying; every price on a button is what leaves the wallet. python3 tests/town-ui.py W H tag [theme] [still]"""
import sys, json, os, re; sys.path.insert(0, '/tmp/pw'); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; theme = sys.argv[4] if len(sys.argv) > 4 else ''; still = len(sys.argv) > 5; sys.argv = ['x', str(W), str(H)]
import app
from playwright.sync_api import sync_playwright
bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m, flush=True); (None if c else bad.append(m))
d = json.load(open('/tmp/fx/rpg.json')); f = d['farm']; d.update(fiat=60000, gold=50); f['xp'] = {'knight': 400000}; f['mxp'] = {'knight': 400000}
mats = ['herb', 'fruit', 'wood', 'fiber', 'stone', 'hide', 'feather', 'iron', 'cloth', 'dye', 'crystal', 'ink', 'page']; f['bag'] = {**f['bag'], **{k: 300 for k in mats}}; f.pop('train', None); d['town']['plots'] += [None]
now = '2026-12-26T06:00:00Z'; f['eq']['stall'] = [{'item': {'b': 'eq_forest_body', 'r': 1, 'o': [], 'u': 's1'}, 'price': 90, 'at': now, 'chk': now}]; f['eq']['sales'] = [{'b': 'eq_forest_acc', 'r': 0, 'price': 50, 'net': 45, 'buyer': 'มีรา นักธนูหน้าใหม่', 'at': now}]
app.data = d; DATA = "import('/src/store.js').then((m) => (m.useStore || m.default).getState().items.rpg.data)"
num = lambda t: int(re.sub(r'[^\d]', '', t) or 0)
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = lambda x: pg.locator(f'[data-testid="{x}"]').first
    pg.clock.install(time='2026-12-26T06:00:00Z'); pg.set_default_timeout(8000)
    def settle():
        for _ in range(4): pg.mouse.click(4, H * .5); pg.wait_for_timeout(250)
        if theme: pg.evaluate("t => document.documentElement.setAttribute('data-theme', t)", theme)
        if still: pg.evaluate("import('/src/lib/juice.js').then(m => m.setMotionPref && m.setMotionPref({ speed: 0 }))")
    def go(t, s): app.goto(pg, t, s); settle(); pg.wait_for_timeout(500)
    def fit(n):
        o = pg.evaluate("document.documentElement.scrollWidth - innerWidth"); cut = pg.evaluate("""() => [...document.querySelectorAll('.tn-go, .tn-tabs span, .tn-pick-txt, .tn-say, .tn-rail em')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline').concat([...document.querySelectorAll('.tn-tabs button')].filter(b => { const r = b.getBoundingClientRect(); return [...b.querySelectorAll('span')].some(x => x.getBoundingClientRect().right > r.right + 1 || x.getBoundingClientRect().left < r.left - 1) })).map(e => e.innerText.slice(0, 30))""")
        img = pg.evaluate("[...document.querySelectorAll('.tn-card img')].filter(i => i.complete && !i.naturalWidth).map(i => i.src)"); ok(o <= 0 and not cut and not img, f'{n}: fits, every picture found {o} {cut[:3]} {img[:3]}')
        pg.screenshot(path=f'/tmp/au/tu_{tag}_{n}.png', full_page=False)
    data = lambda: pg.evaluate(DATA)
    def pay(n, el, gold=False):
        """press a button that shows its price: the wallet falls by that price"""
        a = data(); el.scroll_into_view_if_needed(); cost = num(el.locator('.tn-money').first.inner_text()); el.click(); pg.wait_for_timeout(450); c = data(); ok(a['fiat'] - c['fiat'] == cost > 0, f'{n}: paid {a["fiat"] - c["fiat"]}, the button said {cost}'); return a, c
    go('market', 'npcs'); go('market', 'npcs'); T('svc-tab-train').click(); T('train-pick-vit' if T('train-pick-vit').count() else 'train-pick-VIT').click(); fit('train')
    _, c = pay('training', pg.locator('.tn-two .tn-go').first); ok(c['farm']['train']['stat'].lower() == 'vit', 'the picked subject is being trained')
    T('svc-tab-scribe').click(); fit('scribe'); a, c = pay('scriptorium', T('scribe-page')); ok(c['farm']['bag']['page'] == a['farm']['bag']['page'] + 1, 'one page made')
    T('svc-tab-exp').click(); m = pg.locator('[data-testid^=exp-map-]'); m.last.click(); pg.locator('[data-testid^=exp-mat-]').last.click(); fit('exp'); _, c = pay('expedition', T('exp-go')); ok(c['farm']['expedition']['map'] == m.last.get_attribute('data-testid')[8:] if m.count() else True, f'the team left for {c["farm"]["expedition"]["map"]} to find {c["farm"]["expedition"]["mat"]}'); ok(T('exp-claim').is_disabled(), 'nothing to collect before it is back'); fit('exp-away')
    T('svc-tab-party').click(); _, c = pay('party', T('event-party')); ok(T('event-party').is_disabled(), 'the party is running'); fit('party')
    go('market', 'shop'); T('shop-item-pet_owl').click(); own = T('shop-go').inner_text(); fit('shop'); a, c = pay('a pet', T('shop-go')); ok('pet_owl' in c['owned'] and 'pet_owl' not in a['owned'], 'the owl is his'); ok(c['equip'].get('pet') == 'pet_owl', 'the owl walks with him')
    T('shop-tab-skin').click(); T('shop-item-skin_ninja').click(); ok('skin_ninja_idle' in pg.locator('.tn-model').get_attribute('style'), 'the hero tries the outfit on before paying'); ok('skin_ninja' not in data()['owned'], 'trying on costs nothing'); fit('skins')
    go('market', 'craft'); T('npc-tab-npc_alchemist').click(); T('recipe-potion').click(); a = data(); T('craft-make').click(); pg.wait_for_timeout(500); c = data(); ok(c['farm']['potions'] == a['farm']['potions'] + 1 and c['farm']['bag']['herb'] == a['farm']['bag']['herb'] - 3, 'a potion for 3 herbs'); T('npc-tab-npc_smith').click(); fit('craft')
    go('market', 'stall'); fit('stall'); ok(T('stall-row').count() == 1 and T('market-sale').count() == 1 and pg.locator('.tn-guest').count() == 1, 'the goods, the sale and the shopper are there'); T('stall-unlist').click(); pg.wait_for_timeout(300); ok(not data()['farm']['eq'].get('stall'), 'taken back to the bag'); ok(T('market-days').is_visible(), 'on Saturday the Sunday Market is closed')
    go('market', 'exchange'); T('exchange-pick-2').click(); fit('exchange'); a, c = pay('exchange', T('exchange-2')); ok(c['gold'] == a['gold'] + 2, '2 GOLD received'); ok(T('exchange-2').is_disabled(), 'the weekly limit holds')
    go('market', 'decor'); T('decor-item-bench').click(); ok(T('decor-ghost').is_visible(), 'the bench stands in the street first'); fit('decor'); a, c = pay('decor', T('decor-buy')); ok('bench' in str(c['town']), 'the bench is placed')
    go('market', 'buildings'); fit('buildings'); T('plot-3').click(); pg.wait_for_timeout(400); ok(pg.locator('[data-testid^=build-]').count() > 3, 'an empty lot opens the list of houses'); pg.keyboard.press('Escape'); ok(pg.locator('[data-testid^=project-build-]').is_disabled(), 'a project waits for the town level')
    ok(pg.locator('[data-testid=today-sunday]').count() == 0, 'no market note on a Saturday')
    pg.clock.install(time='2026-12-27T05:00:00Z'); go('status', 'today'); ok(T('today-sunday').is_visible(), 'Sunday: the note on Today'); T('today-sunday').click(); pg.wait_for_timeout(900); ok(T('sunday-market').is_visible(), 'it leads to the market'); settle()
    fit('gear'); a, c = pay('the gear trader', T('merchant-buy')); ok(len(c['farm']['eq']['bag']) == len(a['farm']['eq']['bag']) + 1 and pg.locator('.tn-it.sold').count() == 1, 'in the bag, SOLD on the shelf'); ok(T('merchant-buy').is_disabled(), 'not twice')
    T('sunday-cards').click(); pg.wait_for_timeout(300); ok(pg.locator('.tn-cd.up').count() == 0, 'the cards lie face down'); n = pg.locator('[data-testid^=card-turn-]').count()
    for i in range(n): T(f'card-turn-{i}').click(); pg.wait_for_timeout(200)
    ok(pg.locator('.tn-cd.up').count() == n == 5, 'all five turned'); pg.wait_for_timeout(600); fit('cards'); a, c = pay('the card merchant', T(f'card-buy-{n - 1}')); ok(c['farm']['cardShop']['bought'] == [n - 1], 'the bought card is SOLD')
    go('collection', 'cards'); ok(T('card-shop').is_visible() and pg.locator('.tn-cd.up').count() == 5, 'the same stall in the album, cards still turned')
    ok(not errs, f'no page errors {errs[:3]}'); b.close()
print('FAILS', bad); sys.exit(1 if bad else 0)
