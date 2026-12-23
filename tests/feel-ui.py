"""Forge, set bonus, pet yard and the shadow army. Local only (needs /tmp/pw/app.py and /tmp/fx): python3 tests/feel-ui.py 390 844"""
import sys, json; W,H=int(sys.argv[1]),int(sys.argv[2]); sys.path.insert(0,'/tmp/pw'); sys.argv=['x']
import app; from playwright.sync_api import sync_playwright
d=json.load(open('/tmp/fx/rpg.json')); f=d['farm']; bad=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m); None if c else bad.append(m)
eq=f.setdefault('eq',{}); eq['bag']=[{'u':f'e{i}','b':f'eq_mine_{k}','r':1,'o':[]} for i,k in enumerate(['sword','body','pants','cloak','boots','headTop'])]+[{'u':'L1','b':'eq_shadow_sword','r':3,'o':[]}]; eq['worn']={'knight':{'body':'e1','pants':'e2','cloak':'e3','boots':'e4'}}; eq['shards']=900
f['bag'].update(mcrystal=60,fruit=9); d['bonusFiat']=0; d['collectLast']='2026-12-18'
app.data=d
with sync_playwright() as p:
    b,pg,errs=app.boot(p,W,H); T=lambda x: pg.locator(f'[data-testid="{x}"]')
    def shot(n): pg.screenshot(path=f'/tmp/r1/f_{W}_{n}.png')
    app.goto(pg,'party','gear',1500); app.goto(pg,'party','gear',1200); ok(T('eq-set').count()==1,'set bonus row'); T('eq-set').scroll_into_view_if_needed(); print(T('eq-set').inner_text()); shot('set')
    T('gear-sub-life').click(); pg.wait_for_timeout(500); T('enh-weapon').click(); pg.wait_for_timeout(400); T('gear-sheet').get_by_role('button',name='ตีบวก').last.click(); pg.wait_for_timeout(300); ok(T('forge').count()==1,'enhancing uses the forge'); T('forge-skip').click(); pg.wait_for_timeout(1400); print(T('forge-result').inner_text()); shot('enh'); T('forge-done').click()
    app.goto(pg,'party','pets',1500); T('pet-field').scroll_into_view_if_needed(); bx=T('pet-field').bounding_box(); shot('pet0')
    T('pet-pat').dispatch_event('pointerdown'); pg.wait_for_timeout(300); shot('pet1')
    for r in range(7):
        pg.mouse.click(bx['x']+bx['width']*(.55+.05*(r%6)), bx['y']+bx['height']*.35); pg.wait_for_timeout(500)
        if r==1: shot('pet2')
        for _ in range(40):
            pg.wait_for_timeout(100)
            if pg.evaluate("()=>getComputedStyle(document.querySelector('.pty-ball')).opacity")=='0': break
        j=T('pet-joy').inner_text()
        if 'ทั้งวัน' in j: break
    ok('ทั้งวัน' in T('pet-joy').inner_text(),'heart bar fills by playing: '+j); shot('pet3'); print(T('pet-perk').inner_text())
    T('pet-tool-snack').click(); n0=T('pet-tool-snack').inner_text(); pg.mouse.click(bx['x']+bx['width']*.6, bx['y']+60); pg.wait_for_timeout(1500); ok(T('pet-tool-snack').inner_text()!=n0,'a snack is used')
    app.goto(pg,'adv','hunt',2500); c=T('farm-scene').first; c.scroll_into_view_if_needed(); ok(T('army-call').count()==0,'the small scene has nothing to press'); shot('hunt0')
    T('hunt-tap').click(); pg.wait_for_timeout(1500); ok(T('hunt-full').count()==1,'full screen opens'); c=T('hunt-full').locator('[data-testid=farm-scene]').first; cb=c.bounding_box(); shot('hunt1')
    for k in range(260):
        pg.mouse.click(cb['x']+cb['width']*.8, cb['y']+cb['height']*.6); pg.wait_for_timeout(45)
        if k in (12,24,40): c.screenshot(path=f'/tmp/r1/f_{W}_sk{k}.png')
        if T('army-call').first.get_attribute('data-full')=='1': break
    c.screenshot(path=f'/tmp/r1/f_{W}_skir.png'); ok(T('army-call').first.get_attribute('data-full')=='1','taps fill the gauge'); shot('army0'); T('army-call').first.click()
    for k in range(26): pg.wait_for_timeout(110); c.screenshot(path=f'/tmp/r1/f_{W}_arm{k}.png')
    ok(not errs,f'errors {errs[:2]}'); b.close()
print('fails',len(bad))
sys.exit(1 if bad else 0)
