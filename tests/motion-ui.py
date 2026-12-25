"""Pages slide, panels grow out of the touched spot, hits buzz (Android), and the living pictures: guild roads, the star orbit, flowing elements. All of it stops with the motion switch.
python3 tests/motion-ui.py [W H]"""
import sys, json, time, copy; sys.path.insert(0, '/tmp/pw')
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 844)
import app
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
bad = []
def ok(c, m): print('ok  ' if c else 'FAIL', m, flush=True); (None if c else bad.append(m))
now = int(time.time() * 1000); DAY = 86400000
def ms(i, frac, **k):
    m = {'v': 3, 'rv': 2, 'id': f'x{i}', 'sub': 'gather', 'env': 'swamp', 'terr': 'water', 'kind': 'forage', 'plan': 'safe', 'who': 'pet_fox', 'fit': False, 'mastery': 0, 'kits': [], 'cargo': None, 'training': False, 'base': 4, 'speed': 1, 'safety': 0, 'yieldM': 1, 'emergMax': 0, 'events': [], 'answers': {}, 'emerg': 0}
    m.update(k); m['startAt'] = int(now - m['base'] * DAY * frac); return m
d = json.load(open('/tmp/fx/rpg.json')); d['farm'].pop('camps', None); d['farm']['missions'] = {}
d['farm']['act'] = {'runs': {'board': {'n': 9, 'missions': {'x0': ms(0, .3), 'x1': ms(1, .8, sub='escort', kind='caravan', env='snow', who='sh_assassin', plan='bal'), 'x2': ms(2, 1.6)}}}}; app.data = d
PAGE = "document.getAnimations().filter(a=>a.id==='page').length"
FORT = "async()=>{const m=await import('/src/components/fortune/FortuneKit.jsx');m.saveFortune(()=>({birth:{date:'1990-05-12',time:'08:30',gender:'m',place:'bkk'}}))}"
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H); T = pg.get_by_test_id
    calm = lambda v: (pg.evaluate(f"localStorage.setItem('vault:actMotion','{json.dumps({'speed': 0 if v == 'off' else 1})}')"), pg.reload(), pg.wait_for_timeout(1500))
    nav = lambda t: pg.locator('[data-testid=app-aside]:visible, nav.ui-nav:visible').first.get_by_text(t, exact=True).click()
    wide = lambda: pg.evaluate('document.documentElement.scrollWidth-innerWidth')
    pg.emulate_media(reduced_motion='no-preference')
    pg.goto('http://127.0.0.1:4173/#home'); calm('full'); nav('เงิน'); ok(pg.evaluate(PAGE) == 1, 'a page slides in'); pg.wait_for_timeout(700); ok(pg.evaluate(PAGE) == 0, 'the slide is over in a moment')
    nav('หน้าแรก'); pg.wait_for_timeout(500)
    pg.evaluate("window.__g=[];const o=Element.prototype.animate;Element.prototype.animate=function(k,t){if(Array.isArray(k)&&/scale\\(.16\\)/.test(k[0].transform||''))window.__g.push(k[0].transform);return o.call(this,k,t)};1")
    pg.locator('button:has-text("บันทึกรายการ"):visible, button[aria-label*="บันทึก"]:visible, nav.ui-nav .fab:visible').first.click(); pg.wait_for_timeout(500); ok(len(pg.evaluate('window.__g')) >= 1, f"a sheet grows out of the touched spot {pg.evaluate('window.__g')[:1]}")
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    calm('off'); nav('เงิน'); ok(pg.evaluate(PAGE) == 0, 'motion off: no slide')
    r = pg.evaluate("""async()=>{const {buzz,BUZZ}=await import('/src/lib/haptic.js');const out=[],mm=window.matchMedia;Object.defineProperty(navigator,'vibrate',{value:(p)=>{out.push(p);return true},configurable:true});
      window.matchMedia=(q)=>q.includes('coarse')?{matches:true}:mm.call(window,q);buzz('crit',true);await new Promise(r=>setTimeout(r,120));buzz('crit',false);buzz('click',true);await new Promise(r=>setTimeout(r,120));buzz('win',true);buzz('hit',true);
      window.matchMedia=mm;return {out,max:Math.max(...Object.values(BUZZ).flat())}}"""); ok(len(r['out']) == 2 and r['max'] <= 60, f"hits buzz, taps do not, the switch is obeyed, two at once are one {r}")
    c = pg.evaluate("async()=>{const d=await import('/src/lib/depth.js');const off=d.camAt(5000,1);localStorage.setItem('vault:actMotion',JSON.stringify({speed:1}));await new Promise(r=>setTimeout(r,600));const on=[0,8000,16000].map(t=>d.camAt(t,0));return {off,on}}"); ok(c['off'] == 0 and len(set(c['on'])) == 3 and max(map(abs, c['on'])) <= 7, f'the view sways, and holds still when motion is off {c}')
    lands = pg.evaluate("async()=>{const d=await import('/src/lib/depth.js');return (await Promise.all(Object.keys(d.MAP_GROUND).map(async k=>[k,(await fetch('./sprites/fg_'+k+'.png')).headers.get('content-type')]))).filter(x=>x[1]!=='image/png')}"); ok(not lands, f'every land has its front strip {lands}')
    # the guild board
    calm('full'); pg.evaluate("localStorage.setItem('vault:act','board')"); app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]:visible').first.click(); pg.wait_for_timeout(500); act(pg, 'board'); pg.wait_for_timeout(1300)
    L = pg.evaluate("[...document.querySelectorAll('.gr-lane')].map(l=>{const t=l.querySelector('.gr-team'),r=l.getBoundingClientRect(),q=t&&t.getBoundingClientRect();return {away:l.dataset.away,home:!!l.querySelector('.gr-team.home'),x:q?(q.x-r.x)/r.width:null,inside:!q||(q.x>=r.x-14&&q.right<=r.right+6),walk:l.querySelector('.gr-fg').dataset.walk}})"); print(L)
    out = [x for x in L if x['walk'] == 'out']; inn = [x for x in L if x['walk'] == 'in']; home = [x for x in L if x['home']]
    ok(out and .3 < out[0]['x'] < .75, 'a team on its way out is on the road'); ok(inn and .15 < inn[0]['x'] < .7, 'a team coming back is on the road'); ok(home and home[0]['x'] < .12, 'a finished team stands at the door'); ok(all(x['inside'] for x in L), 'nobody walks out of the picture'); ok(wide() <= 0, 'board: no sideways scroll')
    sprites = pg.evaluate("[...document.querySelectorAll('.gr img')].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src)"); ok(not sprites, f'every picture is there {sprites}')
    pg.locator('[data-testid^=gb-claim-]').first.click(); pg.wait_for_timeout(500); ok(T('act-result').count() == 1, 'the goods are handed in')
    calm('off'); app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]:visible').first.click(); pg.wait_for_timeout(500); act(pg, 'board'); pg.wait_for_timeout(1000)
    n = pg.evaluate("document.getAnimations().filter(a=>a.animationName?.startsWith('gr')).length"); ok(n == 0, f'motion off: the roads are still ({n})')
    # the stars and the elements
    for mode in ('full', 'off'):
        pg.goto('http://127.0.0.1:4173/#fortune'); calm(mode); pg.evaluate(FORT); pg.wait_for_timeout(500); T('fortune-tab-taksa').click(); pg.wait_for_timeout(900)
        pic = lambda q: pg.evaluate("(q) => document.querySelector(q).toDataURL()", q)
        def moves(q): pg.wait_for_timeout(900); one = pic(q); pg.wait_for_timeout(700); return pic(q) != one
        n = pg.locator('[data-testid=sky-orbit] button').count(); mv = moves('.ftn-room-view canvas'); ok(n == 8 and mv == (mode == 'full'), f'{mode}: eight stars, the sky lives {n} {mv}'); ok(wide() <= 0, 'stars: no sideways scroll')
        if mode == 'full': pg.locator('[data-testid=sky-orbit] button').first.dispatch_event('click'); pg.wait_for_timeout(500); ok(pg.get_by_text('เสวยอายุ').count() > 0, 'a star opens its years'); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
        T('fortune-tab-bazi').click(); pg.wait_for_timeout(900); T('element-wheel').scroll_into_view_if_needed(); pg.wait_for_timeout(3000); f = moves('[data-testid=element-wheel] canvas'); ok(f == (mode == 'full'), f'{mode}: sparks of the elements {f}')
    ok(not errs, f'no errors {errs[:3]}'); b.close()
print('FAILS', len(bad)); sys.exit(1 if bad else 0)
