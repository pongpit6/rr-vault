"""His land through the screen: moving in, sowing, watering, cares, picking, clearing, tilling, building, paths, kitchen, orders, selling, buying land, fishing, the way to the town and back, saves.
Local only (needs /tmp/pw/app.py, /tmp/fx and the dev server): python3 tests/land-ui.py 390 844"""
import sys, json; W,H=int(sys.argv[1]),int(sys.argv[2]); sys.path.insert(0,'/tmp/pw'); sys.argv=['x']
import app; from playwright.sync_api import sync_playwright
d=json.load(open('/tmp/fx/rpg.json')); f=d['farm']; bad=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m); None if c else bad.append(m)
now=__import__('time').time()*1000; H1='h_mentha_spicata'; f['bag'].update({'wood':40,'stone':40,'fiber':30,'cloth':6,'iron':12,'herb':12,'fruit':12,'t:wolf':30}); f['herb']={'plots':{'p0':{'v':3,'herb':H1,'idx':0,'at':now-20*36e5,'readyAt':now+4*36e5,'plantDay':'2026-12-30','day':'2026-12-31','water':2,'light':2,'nutrients':2,'pest':0,'ap':0,'careDay':'2026-12-31','sum':0,'n':0,'tr':{},'mastery':0,'nursery':False,'log':[]}},'inv':{H1:3},'found':{H1:{'at':'2026-12-01','planted':2,'harvested':1,'best':2}}}; app.data=d
with sync_playwright() as p:
    b,pg,errs=app.boot(p,W,H); T=lambda x: pg.locator(f'[data-testid="{x}"]'); shot=lambda n: pg.screenshot(path=f'/tmp/wk/l{W}_{n}.png'); J=lambda s,a=None: pg.evaluate(s,a); wait=pg.wait_for_timeout
    land=lambda: J("()=>window.__land.land()"); put=lambda x,y: (J("([x,y])=>{const a=window.__land.s.me;a.x=x*32;a.y=y*32;a.path=null;a.hold=null;window.__land.s.cam=null}",[x,y]),wait(900)); saved=lambda: J("import('/src/store.js').then(m=>m.useStore.getState().items.rpg.data)")
    def cell(x,y): r=J("([x,y])=>window.__land.s.toScreen(x*32+16,y*32+18)",[x,y]); q=T('land-canvas').bounding_box(); return q['x']+r['x'],q['y']+r['y']
    def drag(l):
        pg.mouse.move(*cell(*l[0])); pg.mouse.down()
        for c in l[1:]: pg.mouse.move(*cell(*c),steps=6); wait(30)
        pg.mouse.up()
    idle=lambda n=180: [wait(100) for _ in range(n) if J("()=>window.__land.s.jobs.length>0||!!window.__land.s.swing")]
    grow=lambda: (J("()=>{const L=window.__land,f=L.R.current.farm;const c={...f.land.c};for(const k in c)if(c[k].p)c[k]={...c[k],p:{...c[k].p,g:1e12}};L.R.current.setFarm({land:{...f.land,c}})}"),wait(900))
    app.goto(pg,'adv','hunt',1500); app.goto(pg,'adv','hunt',2000); T('land-door').click(); wait(3000); ok(T('land-hello').count()==1,'the first visit says hello'); L=land(); ok(not any(c.get('p') for c in L['c'].values()),'what grew in the old garden is gone'); ok(not saved()['farm']['herb'].get('plots'),'the old plots are empty'); shot('hello'); T('hello-ok').click(); wait(500)
    put(16.5,12.7); T('tool-seed').click(); wait(300); ok(T(f'seed-{H1}').count()==1,'a herb he knows stands among the vegetables'); T(f'seed-{H1}').click(); wait(500); drag([(15,10)]); idle(); ok(land()['c']['15:10'].get('p',{}).get('k')==H1,'a herb is sown like a vegetable'); T('tool-seed').click(); wait(300); T('seed-radish').click(); wait(500); drag([(16,10),(17,10)]); idle(); ok(land()['c']['17:10'].get('p',{}).get('k')=='radish','a finger over the squares sows them'); shot('sown'); T('land-whole').click(); idle(); wait(1300); s=saved()['farm']['land']; ok(all(s['c'][k].get('p') for k in ('15:11','16:11','17:11')),'one button does the rest of the bed, and it is saved'); wet=J("()=>window.__land.LD.wetNow({w:0},Date.now())"); (None if wet else T('land-whole').click()); idle(); wait(500); ok(wet or all(c['p']['w']>now for k,c in land()['c'].items() if c.get('p')),'watered, by him or by the rain')
    grow(); shot('ripe'); ok('เก็บ' in T('land-whole').inner_text(),'ripe'); T('land-whole').click(); idle(); wait(1500); s=saved()['farm']; ok(s['land']['g'].get('radish',0)>=5 and s['herb']['inv'][H1]>=4,f"picked: {s['land']['g']} herbs {s['herb']['inv']}"); ok(s['act']['progress']['garden']['xp']>0,'garden EXP'); shot('picked')
    T('tool-hoe').click(); wait(300); drag([(15,12),(18,12)]); idle(); wait(200); ok(land()['c'].get('18:12',{}).get('s')==1,'the hoe makes new beds'); shot('hoe'); T('tool-hand').click(); r=J("()=>{const L=window.__land.land(),LD=window.__land.LD;for(let y=12;y<16;y++)for(let x=13;x<26;x++)if(LD.roughAt(L,x,y)==='stump'||LD.roughAt(L,x,y)==='rock')return [x,y]}"); put(r[0]+0.5,r[1]+2); pg.mouse.click(*cell(*r)); idle(); wait(300); ok(land()['c'].get(f'{r[0]}:{r[1]}'),'a tap clears a stump or a rock'); shot('clear')
    put(20.5,10.6); T('tool-build').click(); wait(400); shot('build'); T('make-kitchen').click(); wait(500); ok(T('land-ghost').count()==1,'he carries the kitchen'); shot('ghost'); T('ghost-ok').click(); wait(1500); ok(land()['b'].get('kitchen',{}).get('x') is not None,'the kitchen stands'); w0=saved()['farm']['bag']['wood']
    T('tool-build').click(); wait(300); T('build-way').click(); T('make-path').click(); wait(400); y=13; J("()=>window.__land.R.current.setFarm({land:{...window.__land.R.current.farm.land,day:{d:new Date(Date.now()+252e5).toISOString().slice(0,10),i:{0:1,1:1,2:1,3:1,4:1,5:1}},c:{...window.__land.R.current.farm.land.c,...Object.fromEntries([13,14,15,16,17,18].map(x=>[x+':13',{t:1}]))}}})"); wait(500); put(16,14.7); drag([(13,13),(18,13)]); idle(); wait(1200); ok(sum(1 for q in saved()['farm']['land']['b'].values() if q['k']=='path')==6,'six stones of a path'); shot('path'); T('lay-done').click(); wait(200)
    J("()=>{const L=window.__land,f=L.R.current.farm;L.R.current.setFarm({land:{...f.land,g:{...f.land.g,lettuce:20,radish:30,fish:20,kangkong:20}}})}"); wait(500); k=land()['b']['kitchen']; put(k['x']+1.5,k['y']+2); ok('ทำอาหาร' in T('land-use').inner_text(),'beside the kitchen'); T('land-use').click(); wait(400); shot('kitchen'); T('cook-salad').click(); wait(500); ok(saved()['farm']['walk']['kit']['salad']==1,'a salad in the bag of the hunt'); T('land-sheet-x').click()
    T('land-orders-btn').click(); wait(400); shot('orders'); h=pg.locator('[data-testid^=hand-]:not([disabled])'); ok(h.count()>0,'an order can be handed in'); h.first.click(); wait(600); ok(len(saved()['farm']['land']['o'])==1,'handed in'); T('land-sheet-x').click(); T('land-bag').click(); wait(300); shot('bag'); T('land-sheet-x').click()
    put(24.4,8.8); T('land-use').click(); wait(300); fi=saved().get('fiat',0); T('sellall-radish').click(); wait(500); ok(saved().get('fiat',0)>fi,'sold'); shot('sell'); T('land-sheet-x').click(); put(14.9,9); T('land-use').click(); wait(900); shot('house'); ok(T('upgrade-tree').count()==2,'the house has both skill trees'); T('land-sheet-x').click()
    put(31.5,12); T('land-use').click(); wait(300); shot('lot'); T('lot-buy').click(); wait(700); ok(land()['lots'].get('c')==1,'a new piece of land')
    # fishing
    n0=(saved()['farm'].get('pond') or {}).get('day',{}).get('n',0); put(39,10.95); ok(T('land-use').inner_text().startswith('ตกปลา'),'at the landing'); T('land-use').click(); wait(1500); shot('fish0'); ok(J("()=>window.__land.s.rod.fish.length")==3,'three shadows'); T('fish-pad').dispatch_event('pointerdown'); wait(250); pg.mouse.up()
    for i in range(90):
        if T('fishing').get_attribute('data-say')=='dive': break
        wait(60)
    shot('fish1'); T('fish-pad').dispatch_event('pointerdown'); wait(150); ok(J("()=>window.__land.s.rod.mode")=='reel','struck in time'); shot('fish2')
    J("()=>{const F=window.__land.s.rod;window.__bot=setInterval(()=>{if(!F.S){clearInterval(window.__bot);return}F.hold=!F.S.run&&F.S.T<.8},40)}"); wait(4000); shot('fish3')
    for i in range(400):
        if T('fishing').get_attribute('data-say')=='done': break
        wait(100)
    wait(600); shot('fish4'); ok(T('fish-card').count()==1,'caught'); q=saved()['farm']['pond']; ok(q['day']['n']==n0+1 and len(q['dex'])>=1,'in the book'); T('fish-again').click(); wait(500); T('fish-bookbtn').focus(); pg.keyboard.press('Enter'); wait(900); ok(J("()=>window.__land.s.rod.mode")=='look' and pg.locator('.bk').count()>0,'Enter on the book button opens the book, no cast'); pg.keyboard.press('Space'); wait(300); ok(J("()=>window.__land.s.rod.mode")=='look','no cast under the book'); pg.keyboard.press('Escape'); wait(600); ok(pg.locator('.bk').count()==0 and T('fishing').count()==1,'Escape closes the book only'); T('fish-leave').click(); wait(500); ok(J("()=>window.__land.s.rod")==None,'and home again')
    # the waters of the walked lands
    def water():
        for m,x,y in (('town',44,44.6),('f1',16,21),('m2',19,10),('s2',16,24),('d2',17,10),('w2',17,27)):
            J("([m,x,y])=>window.__walk.enter?.(m,{x:x+.5,y:y+.6},true)",[m,x,y]); wait(2600); J("()=>{const s=window.__walk.s;s.packs=[];s.mons=[]}"); wait(400); u=T('walk-use'); t=u.inner_text() if u.count() else ''; ok('ตกปลา' in t,f'{m}: a place to fish ({t!r})')
            if 'ตกปลา' not in t: shot(f'w_{m}'); continue
            u.click(); wait(1500)
            if T('fishing').count(): shot(f'w_{m}'); ok(J("()=>window.__walk.s.rod.fish.length")==3,f'{m}: three shadows'); T('fish-leave').click(); wait(600); ok(J("()=>!window.__walk.s.rod"),f'{m}: and on he walks')
            else: shot(f'w_{m}'); print('     ',m,'not open yet')
        J("()=>window.__walk.enter('town',{x:30,y:46},true)"); wait(2600)
    # out to the town and back, and closing keeps everything
    put(21,2.2); pg.keyboard.down('ArrowUp'); wait(900); pg.keyboard.up('ArrowUp'); wait(2600); ok(T('walk').count()==1 and T('walk').get_attribute('data-map')=='town','the gate leads to the town'); shot('town'); water(); J("()=>{const a=window.__walk.s.me;a.x=30*32;a.y=48.9*32;a.path=null}"); wait(500); pg.keyboard.down('ArrowDown'); wait(1600); pg.keyboard.up('ArrowDown'); wait(2500); ok(T('land').count()==1,'and back'); T('land-close').click(); wait(700); ok(T('land').count()==0,'closed'); ok(not errs,f'no page errors {errs[:3]}'); b.close()
print('all fine' if not bad else f'{len(bad)} FAILED: {bad}')
