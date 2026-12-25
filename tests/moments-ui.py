"""The rewarding seconds, pressed through the real screens: a building, a pack, a habit, saved money, a goal, gear, and the
lesson's dialogue being read aloud. python3 tests/moments-ui.py W H"""
import sys, os; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
W, H = int(sys.argv[1]), int(sys.argv[2]); os.makedirs('/tmp/act', exist_ok=True); bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m, flush=True); (None if c else bad.append(m))
PUT = "async(f)=>{const {useStore}=await import('/src/store.js');const s=useStore.getState();return (new Function('s','return ('+f+')(s)'))(s)}"
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = pg.get_by_test_id; shot = lambda n: pg.screenshot(path=f'/tmp/act/mo_{W}_{n}.png'); store = lambda f: pg.evaluate(PUT, f)
    vis = lambda q: pg.locator(q + ':visible').first
    def tab(id, sub=None):
        app.goto(pg, id, sub); pg.wait_for_timeout(300)
        if not vis(f'[data-testid=rpg-tab-{id}]').count(): T('game-more-btn').click(); pg.wait_for_timeout(300)
        vis(f'[data-testid=rpg-tab-{id}]').click(); pg.wait_for_timeout(500)
        if sub and vis(f'[data-testid=rpg-sub-{sub}]').count(): vis(f'[data-testid=rpg-sub-{sub}]').click(); pg.wait_for_timeout(500)
    # --- a building: the sheet closes, the scene plays with the right pictures, a tap ends it
    store("s=>{const d=s.items.rpg.data;s.put('rpg',{...d,id:'rpg',fiat:900000,cheat:{...(d.cheat||{})}})}"); pg.wait_for_timeout(400)
    tab('market', 'buildings')
    if not pg.locator('[data-testid^=plot-]').count(): pg.get_by_text('Buildings', exact=True).first.click(); pg.wait_for_timeout(600)
    plot = pg.locator('[data-testid^=plot-]:not([data-testid=plot-hall])'); n = plot.count(); done = False
    for i in range(n):
        plot.nth(i).click(); pg.wait_for_timeout(300); go = pg.locator('[data-testid^=build-] button', has_text='สร้าง').locator('visible=true')
        hit = next((go.nth(k) for k in range(go.count()) if go.nth(k).is_enabled()), None)
        if hit: hit.click(); done = True; break
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    if done:
        T('moment').wait_for(timeout=6000); ok(T('moment').get_attribute('data-kind') == 'build', 'a new building stands up'); pg.wait_for_timeout(1900); shot('build')
        ok(pg.evaluate("[...document.querySelectorAll('.moment img')].every(i=>i.complete&&i.naturalWidth>0)"), 'its pictures exist'); pg.mouse.click(W / 2, 8); pg.wait_for_timeout(300); ok(T('moment').count() == 0, 'one tap ends it')
    else: ok(False, f'found a plot to build on ({n})')
    # --- the same event told twice shows once; nothing plays over an open sheet
    pg.evaluate("()=>{window.__lv=0;new MutationObserver(m=>m.forEach(x=>x.addedNodes.forEach(n=>{if(n.dataset?.kind==='level')window.__lv++}))).observe(document.body,{childList:true});for(let i=0;i<2;i++)window.__moment({kind:'level',key:'t:lv',lv:9,name:'x'})}")
    pg.wait_for_timeout(500)
    for _ in range(14): pg.keyboard.press('Shift'); pg.wait_for_timeout(480) # the achievements of the house come first
    ok(pg.evaluate('window.__lv') == 1 and T('moment').count() == 0, f"one event, one moment ({pg.evaluate('window.__lv')})")
    # --- gear: from the bag onto the wearer, the number runs up
    store("s=>{const d=s.items.rpg.data,f=d.farm||{};s.put('rpg',{...d,id:'rpg',farm:{...f,eq:{...(f.eq||{}),bag:[{u:'t1',b:window.__eqb,r:2,o:[]}],worn:{}}}})}") if pg.evaluate("async()=>{const {EQ_ITEMS,WEAPON_OF}=await import('/src/lib/equip.js');window.__eqb=EQ_ITEMS.find(x=>x.kind===WEAPON_OF.knight).id;return 1}") else None
    tab('party', 'gear'); pg.wait_for_timeout(700); T('eq-item').first.click(); pg.wait_for_timeout(400); T('eq-equip').click(); pg.wait_for_timeout(560); shot('gear'); ok(pg.locator('.juice-fly').count() + pg.locator('.juice-text').count() > 0, 'gear flies onto the wearer'); pg.wait_for_timeout(1500); ok(int(T('roll').first.inner_text().replace(',', '')) > 0, 'the set power has run up')
    # --- habits
    pg.goto('http://127.0.0.1:4173/#habits'); pg.reload(); pg.wait_for_timeout(1800); ok(pg.locator('.habit-ico.stamped').count() == 0, 'habits: nothing is stamped just by opening the page')
    T('q-nocarb').click(); pg.wait_for_timeout(420); ok(pg.locator('.habit-ico.stamped').count() == 1, 'habits: the stamp lands'); pg.wait_for_timeout(520); ok(pg.locator('.hab-hero.go').count() == 1, 'habits: its light reaches the hero'); shot('habit')
    # --- money: an entry saved through the form sends coins to the money tab; the toast has the words at once
    store("s=>{s.put('account',{id:'ac1',name:'กระเป๋า',type:'cash',icon:'wallet',color:'#10b981',opening:1000,order:1});s.put('account',{id:'ac2',name:'ออม',type:'saving',icon:'piggy',color:'#10b981',opening:200,order:2});s.put('goal',{id:'g1',name:'ทริป',target:1000,icon:'target',color:'#14b8a6',account:'ac2'});s.setUi({planTab:'goal'})}"); pg.wait_for_timeout(500)
    pg.goto('http://127.0.0.1:4173/#plan'); pg.reload(); pg.wait_for_timeout(2200); bar = T('grow-bar').first; bar.scroll_into_view_if_needed(); pg.wait_for_timeout(400)
    ok(bar.get_attribute('aria-valuenow') == '20', f"goal bar tells the truth ({bar.get_attribute('aria-valuenow')})")
    store("s=>s.put('txn',{id:'t1',kind:'transfer',amount:300,account:'ac1',to:'ac2',category:'cat-transfer',date:new Date().toISOString().slice(0,10),createdAt:new Date().toISOString()})"); pg.wait_for_timeout(120)
    a = bar.locator('div').first.bounding_box()['width']; pg.wait_for_timeout(1300); z = bar.locator('div').first.bounding_box()['width']; ok(z > a * 1.3 and bar.get_attribute('aria-valuenow') == '50', f'goal bar grows from where it was ({a:.0f} → {z:.0f})')
    store("s=>s.put('txn',{id:'t2',kind:'transfer',amount:500,account:'ac1',to:'ac2',category:'cat-transfer',date:new Date().toISOString().slice(0,10),createdAt:new Date().toISOString()})"); T('moment').wait_for(timeout=6000); ok(T('moment').get_attribute('data-kind') in ('goal', 'medal'), 'a goal reached is a moment'); ok('small' in T('moment').get_attribute('class'), 'on a money page it is a small card'); pg.wait_for_timeout(500); shot('goal'); pg.keyboard.press('Shift'); pg.wait_for_timeout(500)
    pg.evaluate("()=>{window.__fly=0;new MutationObserver(m=>m.forEach(x=>x.addedNodes.forEach(n=>{if(n.classList?.contains('juice-fly'))window.__fly++}))).observe(document.body,{childList:true,subtree:true})}")
    vis('[aria-label="บันทึกรายการ"], [data-testid=app-aside] .ui-btn-primary').click(); pg.wait_for_timeout(700)
    for k in '45': (pg.get_by_role('button', name=k, exact=True).first.click() if pg.get_by_role('button', name=k, exact=True).count() else pg.keyboard.type(k))
    pg.get_by_role('button', name='บันทึก', exact=True).last.click(); pg.wait_for_timeout(1200); f = pg.evaluate('window.__fly'); ok(f >= 2, f'a saved entry moves coins ({f})'); shot('money')
    # --- motion off: no scene, the words still come
    pg.evaluate("()=>localStorage.setItem('vault:actMotion',JSON.stringify({speed:0}))"); pg.wait_for_timeout(600); pg.evaluate("()=>window.__moment({kind:'level',lv:3})"); pg.wait_for_timeout(900); ok(T('moment').count() == 0, 'motion off: no scenes'); pg.evaluate("()=>localStorage.removeItem('vault:actMotion')")
    # --- a lesson's dialogue is read aloud, line by line (it was silent until 23 Dec 2026)
    said = pg.evaluate("""async()=>{const said=[];const P=SpeechSynthesis.prototype,o=P.speak;P.speak=function(u){said.push(u.text)};const {playLines}=await import('/src/components/CurriculumKit.jsx');playLines([['A','Hello.',''],['B','Hi there.','']],'en');P.speak=o;return said}"""); ok(said == ['Hello.', 'Hi there.'], f'lesson dialogue speaks {said}')
    ok(not [e for e in errs if 'hydration' not in e and 'nested' not in e], f'no page errors {errs[:2]}'); b.close()
print('FAILS', len(bad)); sys.exit(1 if bad else 0)
