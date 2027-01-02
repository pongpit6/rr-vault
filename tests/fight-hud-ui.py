"""Screen walk for both hands. Run like walk-ui.py, with the same temporary save and dev server."""
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
W, H = map(int, sys.argv[1:3])
sys.path.insert(0, '/tmp/pw')
sys.argv = ['x']
import app

app.data = json.load(open('/tmp/fx/rpg.json'))
farm = app.data['farm']
farm.update(mxp={k: 40000 for k in ('knight','mage','ranger','healer')}, kills={'meadow':90}, walk={'kit':{'bandage':2}})
Path('/tmp/wk').mkdir(exist_ok=True)
bad = []
# Compare siblings, then children in each strip. Include the canvas sign in screen coordinates.
measure = """() => {
 const root = document.querySelector('.wk'), s = window.__walk.s, problems = []
 const visible = e => e.getClientRects().length && getComputedStyle(e).visibility === 'visible'
 const list = selector => [...root.querySelectorAll(selector)].filter(visible)
 const rect = e => ({...e.getBoundingClientRect().toJSON(), name:e.dataset.testid || e.className || e.textContent.slice(0,18)})
 function check(boxes, gap=0) {
   for(const [i,r] of boxes.entries()) {
     if(r.x < -.6 || r.y < -.6 || r.right > innerWidth+.6 || r.bottom > innerHeight+.6) problems.push(['off screen',r])
     for(const b of boxes.slice(i+1)) if(Math.min(r.right,b.right)-Math.max(r.x,b.x)> .6-gap &&
       Math.min(r.bottom,b.bottom)-Math.max(r.y,b.y)> .6-gap) problems.push(['collision',r,b])
   }
 }
 const hud=list('.wk-top,.wk-info,.wk-panel,.wk-pad[data-testid],.wk-stamp,.wk-hp,.wk-shortcuts,.wk-floating-weak,.wk-zoom,.wk-mini,.wk-count,.wk-quick,.wk-use,.wk-sit,.wk-found,.wk-toasts > span').map(rect)
 if (s.fight && s.signBox) {
   const {x,y,w,h}=s.signBox, c=rect(root.querySelector('.wk-box')), left=c.x+x, top=c.y+y
   hud.push({name:'sign',x:left,y:top,right:left+w,bottom:top+h})
   for(const v of Object.values(s.fight.V)) {
     const feet = c.y+(v.hy*s.cam.k+s.cam.y)/s.dpr
     if (feet-(v.big?96:54)*s.cam.k/s.dpr < top+h) problems.push(['sign lane',v.u.id])
     if (v.u.side==='foe') {
       const x=c.x+(v.hx*s.cam.k+s.cam.x)/s.dpr, half=Math.max(v.big?54:33,4.5*v.u.shMax)*s.ui
       const leader=s.fight.V.f0
       if (leader.u.parts && leader!==v) {
         const dx=Math.abs(leader.hx-v.hx)*s.cam.k/s.dpr
         if (dx < half + (leader.big?64:42)*s.cam.k/s.dpr) problems.push(['HP over part',v.u.id])
       }
       hud.push({name:'HP '+v.u.id,x:x-half,right:x+half,y:feet+6*s.ui,bottom:feet+26*s.ui})
     }
   }
 }
 if(!s.fight) {
   const hero=s.me, c=s.cam, x=(hero.x*c.k+c.x)/s.dpr, y=(hero.y*c.k+c.y)/s.dpr
   hud.push({name:'walker',x:x-12,right:x+12,y:y-36,bottom:y})
 }
 check(hud)
 for(const group of ['.wk-line,.wk-top button,.wk-top .wk-name,.wk-top .wk-keys','.wk-team,.wk-who,.wk-read','.wk-targets,.wk-cmds,.wk-acts,.wk-back,.wk-items,.wk-duos']) check(list(group).map(rect))
 const buttons = list('button').map(rect)
 check(buttons)
 check(list('.wk-targets button,.wk-panel .wk-acts button,.wk-cmds button,.wk-team button').map(rect),8)
 for (const el of list('.wk-panel button,.wk-team button,.wk-line span,.wk-top button')) {
   const r=rect(el), parent=rect(el.closest('.wk-panel,.wk-team,.wk-top'))
   if (r.x<parent.x-.6 || r.right>parent.right+.6 || r.y<parent.y-.6 || r.bottom>parent.bottom+.6) problems.push(['outside strip',r,parent])
 }
 for(const b of buttons) if (b.width < 43.9 || b.height < 43.9) problems.push(['small',b])
 if (innerWidth < 900) for(const e of list('*')) if([...e.childNodes].some(n=>n.nodeType===3 && n.textContent.trim()) &&
    parseFloat(getComputedStyle(e).fontSize)<12) problems.push(['text',rect(e).name,getComputedStyle(e).fontSize])
 return problems
}"""
with sync_playwright() as p:
    b,pg,errs = app.boot(p,W,H)
    T = lambda x: pg.locator(f'[data-testid="{x}"]')
    wait = pg.wait_for_timeout
    def check(name):
        name += '_left' if T('walk').get_attribute('data-left') else '_right'
        pg.mouse.move(1,1)
        wait(400)
        for theme in ('pixel','pixel-night'):
            pg.evaluate('t=>{document.documentElement.dataset.theme=t}',theme)
            wait(250)
            pg.screenshot(path=f'/tmp/wk/hud{W}_{theme}_{name}.png')
            problems = pg.evaluate(measure)
            print(name,theme,problems or 'ok',flush=True)
            bad.extend(problems)
    def ready():
        pg.wait_for_function("""()=>document.querySelector('[data-testid=cmd-attack]:enabled') &&
           !document.querySelector('.wk-pad,.wk-stamp,.wk-relay') && window.__walk.s.signBox""")
    app.goto(pg,'adv','hunt',1500)
    app.goto(pg,'adv','hunt',2000)
    T('walk-town').click()
    wait(2300)
    pg.evaluate("()=>{const a=window.__walk.s.me;a.x=22*32;a.y=27.8*32;a.path=null;a.hold=null}")
    T('walk-use').wait_for()
    check('town')
    pg.evaluate("()=>window.__walk.enter('m1',{x:16,y:26})")
    wait(1600)
    pg.evaluate("()=>{const s=window.__walk.s;s.safe=99;s.packs=[]}")
    wait(1300)
    check('road')
    def mirror():
        T('walk-bag').click()
        T('bag-battle').click()
        before = T('walk').get_attribute('data-left')
        T('walk-hand').click()
        assert T('walk').get_attribute('data-left') != before
        assert pg.evaluate("()=>document.querySelector('.wk').hasAttribute('data-left') === (localStorage.getItem('wk_hand')==='left')")
        T('walk-sheet-x').click()
        T('walk-sheet-x').wait_for(state='detached')
        wait(350)
    for kind, mons in [('pack',['wolf','spider','wolf']),('elite',['scarecrow']),('boss',['king_slime','slime_g','slime_g'])]:
        mirror()
        if kind=='pack': check('road')
        for hand in range(2):
            if hand: mirror()
            # Give a lit piece one HP, leaving its owner and shield alive for inspection after the hit.
            pg.evaluate("""([kind,mons])=>{
              const w=window.__walk,s=w.s,px=s.me.x+60,py=s.me.y
              s.safe=99
              w.meet.current({kind,mons,px,py,key:'m1:'+kind,id:'w:m1:'+kind+':0',
                mobs:mons.map((id,i)=>({id,x:px,y:py+i*12,d:-1,f:0}))},'us')
              const S=w.F.current,f=w.FT.unit(S,'f0')
              if(kind==='pack'){
                const leader=w.FT.signOf(S)
                leader.hp=leader.max=1e8
              }else{
                for(let i=0;i<60 && !f.parts.some(q=>w.FT.lit(f,q));i++) w.FT.plan(S,f)
                f.parts.find(q=>w.FT.lit(f,q)).hp=1
                f.sh=12
                f.hp=f.max=1e8
              }
            }""",[kind,mons])
            ready()
            check(kind)
            if kind=='pack':
                T('walk-sign').wait_for()
                assert pg.locator('.wk-team [data-mark]').count() >= 1
                assert pg.locator('.wk-targets [data-watch]').count() == 1
                assert pg.locator('.wk-targets [data-watch][aria-pressed="true"]').count() == 1
                assert T('cmd-defend').get_attribute('data-answer') == 'true'
                pg.evaluate("""()=>{const w=window.__walk, f=w.FT.unit(w.F.current,'f1')
                  f.wp=f.wm=true; f.elSeen=true; f.slip=false
                }""")
                T('target-f1').click()
                assert pg.locator('.wk-weak-chip:visible').count() == 1
                assert T('cmd-attack').locator('.wk-hit-weak').is_visible()
                expected=pg.evaluate("""()=>{const w=window.__walk,S=w.F.current
                  return w.FT.hint(S,w.FT.BASE[S.turn],'f1').n
                }""")
                assert T('cmd-attack').locator('[data-damage]').get_attribute('data-damage') == str(expected)
                assert T('target-f1').get_attribute('aria-pressed') == 'true'
                T('cmd-skill').click()
                check('skills')
                T('cmd-back').click()
                assert pg.evaluate("()=>{const w=window.__walk;return w.FT.signOf(w.F.current).plan.answer}")=='defend'
                T('cmd-defend').click()
                pg.wait_for_function("()=>Object.keys(window.__walk.F.current.right).length>0")
            else:
                part = pg.locator('.wk-parts button[data-lit]').first
                assert part.locator('[aria-hidden]').evaluate("e=>getComputedStyle(e).backgroundImage.includes('wk_parts.png')")
                part.click()
                assert part.get_attribute('aria-pressed') == 'true'
                assert pg.evaluate("()=>!!window.__walk.F.current.aim")
                pos=T('cmd-attack').bounding_box()
                pg.mouse.move(pos['x']+pos['width']/2,pos['y']+pos['height']/2)
                pg.mouse.down()
                preview=T('walk-preview').bounding_box()
                assert preview['y']+preview['height'] <= T('walk-panel').bounding_box()['y']
                pg.screenshot(path=f'/tmp/wk/hud{W}_{kind}_preview.png')
                pg.mouse.up()
                # Read the bar while the moving ring is armed, then tap in the command area.
                # Capture the ring, bar and panel on one frame. Keep both rectangles if a check fails.
                beat = pg.wait_for_function('''()=>{
                  const {J,s}=window.__walk, pad=document.querySelector('[data-testid=walk-pad]')
                  if (!J.current.on || s.signBox || !pad) return false
                  const bar=pad.getBoundingClientRect(), panel=document.querySelector('.wk-panel').getBoundingClientRect()
                  const clear=bar.bottom<=panel.y+.5 || bar.right<=panel.x+.5 || bar.x>=panel.right-.5
                  const inside=bar.y>=0 && bar.x>=0 && bar.right<=innerWidth && bar.bottom<=innerHeight
                  return {ring:!!s.rg,clear,inside,bar:bar.toJSON(),panel:panel.toJSON(),problems:(''' + measure + ''')()}
                }''').json_value()
                assert beat['ring'] and beat['clear'] and beat['inside'] and not beat['problems'], beat
                pg.mouse.click(pos['x']+pos['width']/2,pos['y']+pos['height']/2)
                pg.wait_for_function("()=>{const w=window.__walk,S=w.F.current;return S.snaps.length && w.FT.unit(S,'f0').exposed>1}")
            ready()
            check(kind+'-after')
            if kind!='pack':
                assert pg.locator('.wk-parts [data-broken]:disabled').count() == 1
            if kind=='boss' and hand:
                # Finish the last boss. Check the save while the final blow is still playing.
                T('part-body').click()
                pg.evaluate("""()=>{
                  const w=window.__walk, S=w.F.current
                  for(const f of w.FT.alive(S,'foe')) f.hp=f.id==='f0'?1:0
                  w.FT.unit(S,S.turn).blind=false
                }""")
                T('cmd-attack').click()
                pg.wait_for_function("""()=>{
                  const w=window.__walk, S=w.F.current, f=w.R.current.farm
                  return S?.end==='win' && !w.s.fight.won && f.walk.rc?.[S.meta.enc.id] &&
                    f.walk.keeps?.[S.keeps[0]] && f.bag['t:king_slime'] && !f.walk.hold
                }""", timeout=6000)
                T('walk-won').wait_for()
                continue
            T('walk-flee').click()
            T('walk-panel').wait_for(state='detached')
            wait(350)
    b.close()
    assert not bad and not errs, (bad,errs)
