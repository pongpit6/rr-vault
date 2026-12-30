"""Camping, he walks out all the same; the idle hunt and the camp wait; the count to the boss; the switch on the hunt page.
Local only (needs /tmp/pw/app.py, /tmp/fx and the dev server): python3 tests/hunt-mode-ui.py 390 844"""
import sys; W,H=int(sys.argv[1]),int(sys.argv[2]); sys.path.insert(0,'/tmp/pw'); sys.argv=['x']
import app; from playwright.sync_api import sync_playwright
f=app.data['farm']; f['camp']={**(f.get('camp') or {}),'on':True}; f['mxp']={k:40000 for k in ('knight','mage','ranger','healer')}; f['kills']={'forest':27}; bad=[]
def ok(c,m): print('ok  ' if c else 'FAIL',m); None if c else bad.append(m)
DB="()=>new Promise(res=>{const r=indexedDB.open('keyval-store');r.onsuccess=()=>{const g=r.result.transaction('keyval').objectStore('keyval').get('vault:items');g.onsuccess=()=>res(g.result.rpg.data.farm)}})"
with sync_playwright() as p:
    b,pg,er=app.boot(p,W,H); T=lambda x: pg.locator(f'[data-testid="{x}"]'); shot=lambda n: pg.screenshot(path=f'/tmp/wk/m{W}_{n}.png')
    app.goto(pg,'adv','hunt',1200); app.goto(pg,'adv','hunt',2500); T('hunt-mode').scroll_into_view_if_needed(); pg.wait_for_timeout(300); shot('mode')
    ok(T('mode-camp').get_attribute('aria-pressed')=='true','the camp is on'); ok(T('walk-go').is_enabled(),'the door is open all the same')
    T('keep-boss').click(); pg.wait_for_timeout(300); ok(T('keep-boss').get_attribute('aria-checked') in ('true','false'),'the boss switch answers')
    a=pg.evaluate(DB); T('walk-town').click(); pg.wait_for_timeout(2500); ok(T('walk').count()==1,'he walks while the camp stands'); pg.evaluate("()=>window.__walk.enter('f1',{x:15.6,y:30})"); pg.wait_for_timeout(1500)
    ok('บอสอีก' in T('walk-count').inner_text(),'the count to the boss: '+T('walk-count').inner_text().replace('\n',' · ')); shot('count')
    pg.wait_for_timeout(6000); F=pg.evaluate("()=>window.__walk.R.current.farm"); ok(bool(F['walk'].get('on')),'the clocks wait'); ok(F['kills']==a['kills'],'nobody hunts behind his back')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); 
    if T('walk').count(): pg.locator('[data-testid="walk"] button').last.click() if not T('walk-close').count() else T('walk-close').click()
    pg.wait_for_timeout(1500); ok(T('walk').count()==0,'home again'); ok(T('mode-camp').get_attribute('aria-pressed')=='true','and the camp is still on: no hunt starts by itself'); T('mode-idle').click(); pg.wait_for_timeout(500); ok(T('mode-idle').get_attribute('aria-pressed')=='true','idle only when he says so')
    app.goto(pg,'adv','map',2000); shot('map'); ok(not er,str(er[:3])); b.close()
print('hunt mode', 'ok' if not bad else bad); sys.exit(1 if bad else 0)
