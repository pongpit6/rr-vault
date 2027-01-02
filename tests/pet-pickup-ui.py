"""A paid victory, a run, a return and the inventory on a phone or desktop."""
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

W, H = map(int, sys.argv[1:3])
sys.path.insert(0, '/tmp/pw')
sys.argv = ['x']
import app

app.data = json.load(open('/tmp/fx/rpg.json'))
app.data.setdefault('owned', {})['pet_cat'] = True
app.data.setdefault('equip', {})['pet'] = 'pet_cat'
farm = app.data['farm']
app.data.setdefault('unlocked', {}).pop('glow_first', None)
farm['glowDex'] = {}
farm.update(mxp={k:40000 for k in ('knight','mage','ranger','healer')}, walk={'level':'even'}, petTrain={'pet_cat':2})
farm['bag'] = {}
farm['eq'] = dict(bag=[dict(u='test-sword', b='eq_forest_sword', r=1, o=[])], worn={})
Path('/tmp/wk').mkdir(exist_ok=True)
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H)
    T = lambda name: pg.locator(f'[data-testid="{name}"]')
    def shot(name):
        assert not T('moment').count(), f'celebration obscured {name}'
        pg.screenshot(path=f'/tmp/wk/pet{W}_{name}.png')
    def menu():
        T('walk-bag').click()
        T('bag-battle').click()
    def close():
        T('walk-sheet-x').click()
        T('walk-sheet-x').wait_for(state='detached')
    def pose(test, name):
        # Hold one frame so screenshot latency cannot turn the run into a picture of an empty field.
        pg.wait_for_function('''()=>{const s=window.__walk.s, pet=s.loot.pet
          if(s.fight || !pet || !(''' + test + ''')) return false
          s.paused=true; s.safe=99; s.packs=[]; return true
        }''', timeout=30000)
        pg.wait_for_timeout(80)
        shot(name)
        pg.evaluate('()=>{window.__walk.s.paused=false}')
    app.goto(pg,'adv','hunt',1500)
    app.goto(pg,'adv','hunt',2000)
    pg.emulate_media(reduced_motion='no-preference')
    pg.evaluate("()=>{localStorage.removeItem('wk_pet_pickup');localStorage.removeItem('vault:actMotion')}")
    T('walk-town').click()
    pg.wait_for_function("""()=>window.__walk?.s.loot.pet?.id==='pet_cat' && !window.__walk.s.paused""")
    pg.wait_for_timeout(1700)
    assert pg.evaluate('()=>window.__walk.s.loot.pet.enabled && window.__walk.s.loot.pet.tier===2')
    pg.keyboard.down('ArrowRight')
    pg.wait_for_timeout(500)
    shot('walk')
    pg.keyboard.up('ArrowRight')
    menu()
    switch = T('walk-pet-pickup')
    assert switch.get_attribute('aria-pressed') == 'true'
    switch.click()
    pg.wait_for_function("()=>localStorage.getItem('wk_pet_pickup')==='0' && !window.__walk.s.loot.pet.enabled")
    close()
    menu()
    assert switch.get_attribute('aria-pressed') == 'false'
    switch.click()
    pg.wait_for_function("()=>localStorage.getItem('wk_pet_pickup')==='1' && window.__walk.s.loot.pet.enabled")
    shot('menu')
    close()
    pg.evaluate("()=>window.__walk.enter('f1',{x:15.6,y:30})")
    pg.wait_for_timeout(1600)
    # A glowing wolf always drops its trophy. Use the normal win and receipt, with a one-HP opponent.
    pg.evaluate("""()=>{
      const w=window.__walk,s=w.s,px=s.me.x+80,py=s.me.y
      s.packs=[];s.safe=99
      w.meet.current({kind:'pack',key:'f1:pet',id:'w:f1:pet:0',mons:['wolf'],glow:[true],
        px,py,mobs:[{id:'wolf',glow:true,x:px,y:py,d:-1,f:0}]},'us')
      const u=w.FT.unit(w.F.current,'f0');u.hp=1;u.sh=0;u.slip=false
    }""")
    T('cmd-attack').click()
    pg.wait_for_function("()=>!!window.__walk.R.current.farm.walk.rc?.['w:f1:pet:0']")
    earned = pg.evaluate("()=>window.__walk.R.current.farm.bag")
    assert earned['t:wolf'] > 0
    pose("pet.phase==='run' && pet.moving && pet.x>s.me.x", 'run')
    pose("pet.phase==='take' && pet.cargo.length>0", 'take')
    pose("pet.phase==='back' && pet.moving && pet.cargo.length>0", 'return')
    pose("s.loot.l.some(q=>q.st==='fly' && q.bag && q.t>.1)", 'flight')
    pg.wait_for_function('''n=>{
      const line=document.querySelectorAll('[data-pickup="item:t:wolf"]')
      return line.length===1 && line[0].textContent.trim().endsWith('+'+n)
    }''', arg=earned['t:wolf'])
    pg.wait_for_function("()=>!window.__walk.s.loot.l.length")
    pg.wait_for_timeout(200)
    shot('arrived')
    assert pg.evaluate("()=>window.__walk.R.current.farm.bag") == earned
    T('walk-bag').click()
    T('bag-part-mat').click()
    wolf = pg.locator('[data-testid="mat"][data-item="t:wolf"]')
    assert int(wolf.locator('em').inner_text()) == earned['t:wolf']
    wolf.click()
    shot('bag')
    close()
    # The medal should still play once the bag and pickup counts are clear.
    pg.locator('[data-testid="moment"][data-kind="medal"]').wait_for(timeout=15000)
    T('moment').wait_for(state='detached')
    # The same path as pressing Gather, with the operating system requesting reduced motion.
    pg.emulate_media(reduced_motion='reduce')
    pg.wait_for_timeout(700)
    pg.evaluate("""()=>{const s=window.__walk.s,e=s.ents.find(o=>o.gather===0)
      s.safe=99; s.packs=[]; s.me.x=e.x; s.me.y=e.y+19; s.me.path=null; s.me.hold=null}""")
    pg.wait_for_function("()=>window.__walk.R.current.farm.walk.gt?.['f1:0']?.g===1")
    pg.wait_for_function("()=>!window.__walk.s.loot.l.length")
    assert pg.evaluate("""()=>{const w=window.__walk
      return !w.s.loot.pet.moving && w.s.loot.pet.y<w.s.me.y &&
        Object.keys(w.R.current.farm.walk.rc).filter(k=>k.startsWith('g:f1:0:')).length===1}""")
    shot('gather')
    # Replay delivery pictures for an upgrade and two stacks, without touching the paid bag.
    pg.evaluate("""()=>{const w=window.__walk,s=w.s
      const sword=w.R.current.farm.eq.bag.find(q=>q.u==='test-sword')
      s.cb.onPick({k:'eq',id:sword,n:1,rare:true})}""")
    T('walk-found').wait_for(state='visible')
    pg.evaluate("""()=>{const s=window.__walk.s
      s.loot.spill(s,[{k:'item',id:'wood',n:2},{k:'item',id:'ink',n:1,rare:true}],s.me.x+80,s.me.y)}""")
    for item, count in [('wood',2),('ink',1)]:
        line=pg.locator(f'[data-pickup="item:{item}"]')
        line.filter(has_text=f'+{count}').wait_for(state='visible')
        assert not T('walk-found').count() and len(line.inner_text().strip())>2
        shot('after-gear-'+item)
    T('walk-found').wait_for(state='visible')
    shot('wear')
    b.close()
    assert not errs, errs
    print('pet pickup, receipt, bag, switch and reduced motion ok', W, H)
