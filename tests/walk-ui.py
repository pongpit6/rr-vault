"""The walking hunt through the screen: door, town, talk, hand in, craft, forest, plants, chest, thorn, escort, a won and a lost fight, the ordinary pages.
Local only (needs /tmp/pw/app.py, /tmp/fx and the dev server): python3 tests/walk-ui.py 390 844"""
import sys, json, time; W,H=int(sys.argv[1]),int(sys.argv[2]); sys.path.insert(0,'/tmp/pw'); sys.argv=['x']
import app; from playwright.sync_api import sync_playwright
d=json.load(open('/tmp/fx/rpg.json')); f=d['farm']; bad=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m); None if c else bad.append(m)
f['mxp']={k:40000 for k in ('knight','mage','ranger','healer')}; f['bag'].update({'wood':40,'stone':30,'herb':30,'fruit':20,'fiber':30,'hide':20,'iron':12,'ink':9,'t:wolf':30,'t:rabbit':12,'t:slime':12,'t:bandit':9,'t:ent':5}); f['kills']={'forest':90}; f['bossKills']={'forest':0}; f['walk']={'kit':{'bait':1,'notes':1,'bread':1}}; app.data=d
with sync_playwright() as p:
    b,pg,errs=app.boot(p,W,H); T=lambda x: pg.locator(f'[data-testid="{x}"]')
    def shot(n): pg.screenshot(path=f'/tmp/wk/u{W}_{n}.png')
    farm=lambda: pg.evaluate("()=>window.__walk.R.current.farm"); put=lambda x,y: (pg.evaluate("([x,y])=>{const a=window.__walk.s.me;a.x=x*32;a.y=y*32;a.path=null;a.hold=null}",[x,y]),pg.wait_for_timeout(800))
    def go(m,x,y): pg.evaluate("([m,x,y])=>window.__walk.enter(m,{x,y})",[m,x,y]); pg.wait_for_timeout(1300)
    def quiet(): pg.evaluate("()=>{const s=window.__walk.s;s.packs=[];s.safe=99}")
    app.goto(pg,'adv','hunt',1500); app.goto(pg,'adv','hunt',2000)
    # Keep this walk manual. pet-pickup-ui covers the default. check-walk covers races with the hero.
    pg.evaluate("()=>localStorage.setItem('wk_pet_pickup','0')")
    T('walk-town').click(); pg.wait_for_timeout(2300); ok(T('walk').get_attribute('data-map')=='town','the door leads to the town')
    x0=pg.evaluate("()=>window.__walk.s.me.x"); pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(600); pg.keyboard.up('ArrowRight'); ok(pg.evaluate("()=>window.__walk.s.me.x")>x0+30,'arrows walk')
    y0=pg.evaluate("()=>window.__walk.s.me.y"); bx=T('walk-canvas').bounding_box(); (pg.touchscreen.tap if W<700 else pg.mouse.click)(bx['x']+bx['width']*.5,bx['y']+bx['height']*.5-150); pg.wait_for_timeout(900); ok(pg.evaluate("()=>window.__walk.s.me.y")<y0-20,'a tap on the ground walks there')
    T('walk-sheet-x').click() if T('walk-sheet-x').count() else None; put(22,27.8); pg.wait_for_timeout(600); shot('smith'); ok(T('walk-use').count()==1,'the smith can be spoken to'); T('walk-use').click(); pg.wait_for_timeout(300); shot('talk'); T('talk-quest').click() if T('talk-quest').count() else None; w=farm()['bag']['wood']; T('q-go-sm1').click(); pg.wait_for_timeout(500); g=farm(); ok(g['walk']['open'].get('g_bridge') and g['bag']['wood']==w-12,'handing in repairs the bridge'); ok(T('q-go-sm1').count()==0,'and only once'); shot('handed')
    T('rite').click(position={'x':W/2,'y':H-60}); pg.wait_for_timeout(600); shot('rite'); ok(T('rite-extra').count()==1,'the reward is shown'); T('rite-ok').click(); pg.wait_for_timeout(300); ok(T('rite').count()==0,'the ceremony of the hand-in closes')
    T('talk-craft').click() if T('talk-craft').count() else None; pg.wait_for_timeout(200); T('craft-go-trap').click(); pg.wait_for_timeout(1500); ok(farm()['walk']['kit'].get('trap',0)==3,'a craft at the smith (2 from the quest, 1 made)'); shot('craft'); T('walk-sheet-x').click()
    go('f1',23,26); quiet(); put(23,22.4); pg.keyboard.down('ArrowUp'); pg.wait_for_timeout(2600); pg.keyboard.up('ArrowUp'); ok(pg.evaluate("()=>window.__walk.s.me.y")/32<17,'over the repaired bridge')
    k=pg.evaluate("()=>window.__walk.s.ents.find(e=>e.gather===0)"); put(k['x']/32,k['y']/32+.6); T('walk-use').click(); pg.wait_for_timeout(300); ok(any(x.startswith('g:f1:0') for x in farm()['walk']['rc']),'a plant is picked')
    k=pg.evaluate("()=>window.__walk.s.ents.find(e=>e.chest)"); put(k['x']/32,k['y']/32+.9); T('walk-use').click(); pg.wait_for_timeout(400); ok(farm()['walk']['open'].get(k['chest'])==1,'a chest opens')
    k=pg.evaluate("()=>window.__walk.s.ents.find(e=>e.camp)"); put(k['x']/32,k['y']/32+1); T('walk-use').click(); pg.wait_for_timeout(700); ok(farm()['walk']['camps'].get(k['camp'])==1,'a camp fire is lit'); shot('camp')
    pg.evaluate("(c)=>{const R=window.__walk.R.current;window.__walk.hp.current={knight:.3,healer:.3,mage:.3,ranger:.3};R.walkSave({lit:{[c]:[Date.now()+1200,null]}})}",k['camp']); pg.wait_for_timeout(2600); w0=farm()['bag'].get('wood',0); T('walk-use').click(); pg.wait_for_timeout(400); ok(T('fire-choice').count()==1 and farm()['bag'].get('wood',0)==w0,'the fire is out: he chooses what to burn'); T('fire-wood').click(); pg.wait_for_timeout(600); ok(farm()['bag'].get('wood',0)==w0-2 and min(pg.evaluate("()=>Object.values(window.__walk.hp.current)"))==1,'two pieces of wood, and all are well')
    T('walk-shortcuts').click(); T('walk-rack').wait_for()
    T('zoom-out').click(); ok(pg.evaluate("()=>window.__walk.s.zoom")==0,'farther'); T('zoom-in').click(); ok(pg.evaluate("()=>window.__walk.s.zoom")==1,'nearer'); T('walk-bag').click(); pg.wait_for_timeout(500)
    for t in ('menu-gear','menu-growth','bag-battle','menu-bag'): T(t).click(); pg.wait_for_timeout(700); ok(T(t).get_attribute('aria-selected')=='true',f'menu: {t}')
    T('walk-sheet-x').click(); pg.wait_for_timeout(200)
    T('walk-bag').click(); T('use-notes').click(); pg.wait_for_timeout(200); ok(farm()['walk']['up'].get('notes')==1,'the notebook is ready for the next fight'); T('walk-sheet-x').click() if T('walk-sheet-x').count() else None
    go('f2',27.6,13.8); quiet(); T('walk-use').click(); pg.wait_for_timeout(900); ok(farm()['walk']['open'].get('g_thorn')==1,'Pyre burns the thorns'); shot('thorn')
    ok(pg.evaluate("""() => {
        const s = window.__walk.s, c = s.cv.getBoundingClientRect()
        const messages = [...document.querySelectorAll('.wk-toasts > span')].map(e => e.getBoundingClientRect()).filter(r => r.height)
        return s.doors.filter(o => o.box).every(o => {
            const [l,t,r,b] = o.box.map(n => n / s.dpr)
            return messages.every(m => c.left+r <= m.left || c.left+l >= m.right || c.top+b <= m.top || c.top+t >= m.bottom)
        })
    }"""),'the thorn message leaves the exit and its tap area clear')
    # a won fight
    def meet(first,hp=None):
        pg.evaluate("([first,hp])=>{const w=window.__walk; if(hp) w.hp.current={knight:hp,healer:hp,mage:hp,ranger:hp}; const p=w.s.packs.filter(q=>q.kind==='pack').sort((a,b)=>a.mons.length-b.mons.length)[0]; w.s.me.x=p.px-60; w.s.me.y=p.py; w.meet.current(p,first)}",[first,hp]); pg.wait_for_timeout(700)
    def fight(lazy=False):
        t=time.time(); a=0
        while time.time()-t<150:
            if T('walk-win').count() or T('walk-lose').count() or not T('walk-panel').count(): break
            if T('walk-won').count(): pg.wait_for_timeout(500); shot('won'); pg.mouse.click(W/2,H-60); pg.wait_for_timeout(400); continue
            k=pg.evaluate("()=>document.querySelector('[data-testid=walk-pad]')?.dataset.k||null")
            if k=='hold': pg.mouse.move(W/2,H-60); pg.mouse.down(); pg.wait_for_timeout(560); pg.mouse.up(); pg.wait_for_timeout(80); continue
            if k: pg.wait_for_timeout(330); pg.mouse.click(W/2,H-60); pg.wait_for_timeout(80); continue
            if T('walk-relay').count(): pg.locator('[data-testid^="relay-"]').first.click(); pg.wait_for_timeout(150); continue
            if pg.evaluate("()=>document.querySelector('.wk').dataset.busy")=='1': pg.wait_for_timeout(50); continue
            if T('cmd-attack').count() and T('cmd-attack').is_enabled():
                if lazy or a%2: T('cmd-attack').click()
                else:
                    T('cmd-skill').click(); pg.wait_for_timeout(60); q=pg.locator('.wk-acts button:not([data-off]):not(.back)')
                    if q.count(): q.nth(a//2%q.count()).click()
                    else: T('cmd-back').click(); T('cmd-defend').click()
                a+=1; pg.wait_for_timeout(100)
            if pg.locator('.wk-team button[data-aim]').count(): pg.locator('.wk-team button[data-aim]').first.click()
        return a
    go('f1',15.6,30); k0=farm()['kills']['forest']; meet('us'); shot('fight'); T('walk-fast').click(); a=fight(); pg.wait_for_timeout(300); shot('win'); ok(not T('walk-lose').count() and farm()['kills']['forest']>k0,f'a fight is won with {a} presses'); L=pg.evaluate('()=>window.__walk.s.loot.l.length'); shot('ground'); pg.evaluate("()=>{const s=window.__walk.s;s.safe=99}")
    for _ in range(16):
        if not pg.evaluate("()=>{const s=window.__walk.s,p=s.loot.l.find(p=>p.st==='lie');if(p) s.me.path=[[p.x,p.y]];return s.loot.l.length}"): break
        pg.wait_for_timeout(450)
    ok(pg.evaluate('()=>window.__walk.s.loot.l.length')==0,f'{L} things lay on the ground and were walked over'); T('walk-ok').click() if T('walk-ok').count() else None; pg.wait_for_timeout(400); ok(not farm()['walk'].get('up',{}).get('notes'),'the notebook is used up')
    # a lost one costs nothing
    bag=json.dumps(farm()['bag'],sort_keys=True); meet('foe',0.1); pg.evaluate("()=>{const S=window.__walk.F.current;for(const u of S.units) if(u.side==='us') u.hp=Math.min(u.hp,3); else {u.hp=u.max=u.max*50}}"); fight(True); ok(T('walk-lose').count()==1,'a fight can be lost'); nb=farm()['bag']; ob=json.loads(bag); df={k:(ob.get(k,0),nb.get(k,0)) for k in {*ob,*nb} if ob.get(k,0)>nb.get(k,0)}; ok(not df,f'and nothing is taken {df}'); shot('lose'); T('walk-back').click(); pg.wait_for_timeout(1500); ok(all(abs(v-.5)<.01 for v in pg.evaluate("()=>Object.values(window.__walk.hp.current)")),'he wakes at the camp fire with half of it '+pg.evaluate("()=>JSON.stringify([window.__walk.hp.current,document.querySelector('.wk').dataset.map])"))
    T('walk-map').click(); pg.wait_for_timeout(300); T('map-world').click(); pg.wait_for_timeout(300); shot('road'); T('land-town').click(); pg.wait_for_timeout(300); T('go-town').click(); pg.wait_for_timeout(1500); ok(T('walk').get_attribute('data-map')=='town','the road map leads home')
    put(36.1,21.6); T('walk-use').click(); pg.wait_for_timeout(300); T('talk-quest').click() if T('talk-quest').count() else None; T('q-start-gu3').click(); pg.wait_for_timeout(500); ok(pg.evaluate("()=>window.__walk.s.mates.includes('scout')"),'the scout walks along'); T('walk-sheet-x').click() if T('walk-sheet-x').count() else None
    go('f3',16,30); quiet(); shot('escort'); ok(pg.evaluate("()=>{const m=window.__walk.s.ms.scout;return !!m && isFinite(m.x+m.y)}"),'and is seen'); k=pg.evaluate("()=>window.__walk.s.ents.find(e=>e.camp)"); put(k['x']/32,k['y']/32+1); T('walk-use').click(); pg.wait_for_timeout(500); ok(farm()['walk']['q'].get('escort')==1 and not pg.evaluate("()=>window.__walk.s.mates.includes('scout')"),'the scout arrives')
    # the ways out: seen on the round map, walked through with the arrows, by a tap on the sign, back again; a closed land says why
    m0=T('walk').get_attribute('data-map'); go('town',30,26.4); ok(T('walk-mini').count()==1,'the round map is there'); shot('mini'); bb=T('walk-mini').bounding_box(); ok(bb['x']+bb['width']>W-30 and bb['y']<200,'at the top right')
    pg.keyboard.down('ArrowLeft'); t=time.time()
    while time.time()-t<14 and T('walk').get_attribute('data-map')=='town': pg.wait_for_timeout(100)
    pg.keyboard.up('ArrowLeft'); pg.wait_for_timeout(1500); ok(T('walk').get_attribute('data-map')=='m1','walking left leads to the meadow'); quiet(); shot('m1'); ok(pg.evaluate("()=>window.__walk.s.doors.length")==2,'its ways out are named')
    pg.evaluate("()=>{const s=window.__walk.s;s.toDoor(s.doors.find(d=>d.e.to==='town'))}"); t=time.time()
    while time.time()-t<14 and T('walk').get_attribute('data-map')!='town': pg.wait_for_timeout(100)
    pg.wait_for_timeout(1300); ok(T('walk').get_attribute('data-map')=='town','a tap on the sign leads home'); T('walk-mini').click(); pg.wait_for_timeout(300); ok(T('walk-here').count()==1,'the round map opens the big one'); shot('here'); T('walk-sheet-x').click()
    put(25.2,29.3); T('walk-use').click(); n=0; t=time.time()
    while time.time()-t<16 and (n<5 or pg.evaluate("()=>window.__walk.s.paused")):
        k=pg.evaluate("()=>document.querySelector('[data-testid=walk-pad]')?.dataset.k||null")
        if k=='hold': pg.mouse.move(W/2,H-60); pg.mouse.down(); pg.wait_for_timeout(560); pg.mouse.up(); n+=1
        elif k: pg.wait_for_timeout(330); pg.mouse.click(W/2,H-60); n+=1
        pg.wait_for_timeout(120)
    pg.wait_for_timeout(900); ok(n>=5 and not pg.evaluate("()=>window.__walk.s.paused"),'the training post gives five beats and lets go')
    put(25.2,29.3); T('walk-use').click(); pg.wait_for_timeout(420); T('walk-map').click(); pg.wait_for_timeout(300); ok(T('walk-practice').count()==0 and T('walk-here').count()==1,'opening the map ends the practice'); T('walk-sheet-x').click(); pg.wait_for_timeout(200); ok(not pg.evaluate("()=>window.__walk.s.paused"),'and he can walk on'); pg.wait_for_timeout(900); ok(T('walk-practice').count()==0,'nothing goes on behind it')
    # the same by keyboard: E begins, Space keeps the beat and lets go of the long one; a page put away ends it
    put(25.2,29.3); pg.keyboard.press('KeyE'); got=pg.evaluate("()=>{window.__g=[];const j=window.__walk.J.current,f=j.down;j.down=(...a)=>{const b=j.on;f(...a);if(b)window.__g.push(b.hold?'hold':b.r)};return 1}"); t=time.time()
    while time.time()-t<16 and (pg.evaluate("()=>window.__walk.s.paused") or time.time()-t<2):
        k=pg.evaluate("()=>document.querySelector('[data-testid=walk-pad]')?.dataset.k||null")
        if k: pg.wait_for_timeout(300); pg.keyboard.down('Space'); pg.wait_for_timeout(520 if k=='hold' else 30); pg.keyboard.up('Space')
        pg.wait_for_timeout(120)
    g=pg.evaluate("()=>window.__g"); ok(len(g)>=5 and 'hold' in g,f'Space keeps the beat {g}')
    put(25.2,29.3); pg.keyboard.press('KeyE'); pg.wait_for_timeout(500); pg.evaluate("()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden}"); pg.wait_for_timeout(300); ok(T('walk-practice').count()==0 and not pg.evaluate("()=>window.__walk.s.paused||!!window.__walk.J.current.on"),'a page put away ends the practice')
    go(m0,16,30)
    T('walk-close').click(); pg.wait_for_timeout(700); ok(T('walk').count()==0,'closed'); T('walk-go').click(); pg.wait_for_timeout(2200); ok(T('walk').get_attribute('data-map')=='f3','and he goes on where he stood'); T('walk-close').click(); pg.wait_for_timeout(500)
    over=pg.evaluate("()=>document.documentElement.scrollWidth-innerWidth"); ok(over<=0,f'no sideways scroll {over}')
    for t,s,n in (('quests','weekly','questbook'),('market','craft','makers')):
        app.goto(pg,t,s,1800); c=T('quest-book' if n=='questbook' else 'makers'); ok(c.count()>=1,f'{n} on the ordinary page'); 
        if c.count(): c.first.scroll_into_view_if_needed(); pg.wait_for_timeout(300)
        shot(n)
    ok(not errs,f'no page errors {errs[:3]}'); b.close()
print('BAD',bad) if bad else print('all fine')
