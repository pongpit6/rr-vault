# Local only: needs the private packs (/tmp/dgpack). Plays the Digital Gate game from an empty account.
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
W, H = int(sys.argv[1]), int(sys.argv[2])
from playwright.sync_api import sync_playwright
from dg_mock import Mock
T = lambda s: f'[data-testid={s}]'
fails = []
def ok(c, m): print('ok  ' if c else 'FAIL', m); (None if c else fails.append(m))
m = Mock()
STAR = next(x['name'] for x in json.load(open('/tmp/dg42/catalog/combat.json')) if x['model'] == 'dmc' and x['stage'] == 'VI+' and 'Ver.1' in str(x['version']) and x['mode'] == 'battle')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=W < 700); m.install(ctx)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda c: errs.append(c.text) if c.type == 'error' and 'Failed to load' not in c.text and 'ERR_' not in c.text else None)
    shot = lambda n: pg.screenshot(path=f'/tmp/lc/dgg_{n}_{W}.png')
    def openit():
        pg.goto('http://127.0.0.1:4173/'); pg.wait_for_timeout(2500)
        sk = pg.get_by_text('ข้ามทั้งหมด')
        if sk.count(): sk.click(); pg.wait_for_timeout(1000)
        pg.goto('http://127.0.0.1:4173/#vault'); pg.wait_for_timeout(2500); pg.locator('[data-testid=rpg-tab-play]:visible').first.click(); pg.wait_for_timeout(1200)
        pg.locator(T('game-tile-gate')).click()
    def add(model, ver, nick):
        pg.locator(T('dg-tab-devices')).click(); pg.wait_for_timeout(200)
        if pg.locator(T('dg-back')).count(): pg.locator(T('dg-back')).click()
        pg.locator(T('dg-add-device')).click(); pg.locator(T('dg-f-model')).select_option(model); pg.wait_for_timeout(150)
        if ver: pg.locator(T('dg-f-version')).select_option(ver)
        pg.locator(T('dg-f-nick')).fill(nick); pg.locator(T('dg-f-save')).click(); pg.wait_for_timeout(600)
    def plug(i, name, way=0):
        pg.locator(T('dg-tab-game')).click(); pg.locator(T('dg-plug')).click(); pg.wait_for_timeout(200)
        d = pg.locator(T('dg-gate-dev'));
        if d.count() > 1: d.nth(i).click()
        pg.locator(T('dg-gate-search')).fill(name); pg.wait_for_timeout(150); pg.locator(T('dg-gate-form')).first.click(); pg.wait_for_timeout(300)
        n = pg.locator(T('dg-gate-way')).count(); pg.locator(T('dg-gate-way')).nth(min(way, n - 1)).click(); return n
    def story():
        while pg.locator(T('dg-story-ok')).count(): pg.locator(T('dg-story-ok')).click(); pg.wait_for_timeout(250)
    def battle(want=True):
        pg.wait_for_selector(T('dg-battle'), timeout=8000); pg.locator(T('dg-fast')).click()
        beats['fights'] += 1; hand = beats['fights'] <= 2 or want == 'boss'
        if not hand and pg.locator(T('dg-timing-on')).get_attribute('class').endswith(' on'): pg.locator(T('dg-timing-on')).click()
        if hand and not pg.locator(T('dg-timing-on')).get_attribute('class').endswith(' on'): pg.locator(T('dg-timing-on')).click()
        n = asked = 0
        while True:
            pg.wait_for_function("document.querySelector('[data-testid=dg-battle-end],[data-testid=dg-answers],[data-testid=dg-feed],[data-testid=dg-normal],[data-testid=dg-timing]')", timeout=30000)
            if pg.locator(T('dg-battle-end')).count(): break
            if pg.locator(T('dg-timing')).count():
                k = pg.locator(T('dg-timing')).get_attribute('data-kind'); beats[k] += 1
                if beats[k] == 1: shot('beat_' + k)
                try: pg.evaluate("()=>new Promise(r=>{const f=()=>{const e=document.querySelector('[data-testid=dg-timing]');if(!e)return r();if(+e.dataset.t>=.66){document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true}));r()}else requestAnimationFrame(f)};f()})")
                except Exception: pass
                pg.wait_for_timeout(80); continue
            n += 1
            if pg.locator(T('dg-poise')).count() and pg.locator('.dg-poise.broken').count(): beats['broken'] += 1
            if pg.locator(T('dg-answers')).count():
                asked += 1; asked == 1 and shot('warn'); pg.locator('[data-ok="1"]').click(force=True)
            elif n == 4 and not beats.get('shot'): beats['shot'] = 1; shot('battle'); pg.locator(T('dg-help')).click(); pg.wait_for_timeout(200); shot('rules'); pg.locator(T('dg-rules')).locator('.dg-close').click()
            elif n == 6 and not hand: pg.locator(T('dg-auto')).click()
            elif pg.locator(T('dg-feed')).count(): pg.locator(T('dg-feed')).click(force=True)
            else:
                for t in ['dg-ultimate', 'dg-special', 'dg-normal']:
                    if pg.evaluate("(t)=>{const b=document.querySelector(`[data-testid=${t}]`);if(b&&!b.disabled){b.click();return true}}", t): break
            pg.wait_for_timeout(60)
        won = pg.locator(T('dg-claim')).count() == 1
        if won: pg.wait_for_timeout(300); pg.locator(T('dg-claim')).click(); pg.wait_for_selector(T('dg-result')); 
        return won, n, asked
    pos = lambda: pg.evaluate("(()=>{const e=document.querySelector('[data-testid=dg-hero]');if(!e)return -1;const m=e.style.transform.match(/3d\\(([-\\d.]+)px/);const h=document.querySelector('[data-testid=dg-walk]').clientHeight;return m[1]/(h/420)})()")
    def task():
        k = pg.locator(T('dg-task')).get_attribute('data-type'); shot('task' + k)
        if k == '0':
            pg.wait_for_function("document.querySelector('[data-testid=dg-task]').innerText.includes('ตาคุณ')", timeout=9000)
            i = world['cur']; [ (pg.locator(T('dg-light')).nth(x).click(), pg.wait_for_timeout(80)) for x in AREAS[i]['pattern'] ]
        elif k == '1':
            for _ in range(3):
                pg.evaluate("""()=>new Promise(r=>{const b=document.querySelector('[data-testid=dg-needle]');const z=+b.dataset.zone;const f=()=>{const x=parseFloat(b.querySelector('.n').style.left);if(Math.abs(x-z)<4){b.click();r()}else requestAnimationFrame(f)};f()})"""); pg.wait_for_timeout(120)
        else:
            for i in range(3):
                while not pg.locator(T('dg-task-done')).count() and pg.locator(T('dg-arrow')).nth(i).get_attribute('data-v') != '0': pg.locator(T('dg-arrow')).nth(i).click()
                if pg.locator(T('dg-task-done')).count(): break
        pg.wait_for_selector(T('dg-task-done')); pg.locator(T('dg-task-close')).click()
    beats = {'fights': 0, 'parry': 0, 'strike': 0, 'broken': 0}
    AREAS = json.load(open('/tmp/dg42/stage/world.json')); world = {'cur': 0}
    def walk(jobs=True):
        """walk right through one area: jump for the floating crystal, fight what is met, do the job, use the exit"""
        did = False; fights = 0; pg.wait_for_selector(T('dg-walk'))
        for _ in range(400):
            if pg.locator(T('dg-battle')).count():
                w = battle(); fights += 1; ok(w[0], f'won a field fight in {w[1]} choices'); shot('result') if fights == 1 else None; pg.locator(T('dg-result-ok')).click(); pg.wait_for_timeout(300); story(); continue
            x = pos()
            if x < 0: pg.wait_for_timeout(100); continue
            near = pg.locator(T('dg-use'))
            if jobs and not did and abs(x - 930) < 45 and near.count():
                pg.keyboard.up('ArrowRight'); near.click(); pg.wait_for_timeout(200); task(); did = True; pg.wait_for_timeout(150); continue
            if x > 1550:
                pg.keyboard.up('ArrowRight'); left = pg.locator(T('dg-xtal')).count(); ok(left == 0, f'all crystals picked up (left {left})'); near.click(); return fights
            pg.keyboard.down('ArrowRight')
            if 742 < x < 775: pg.locator(T('dg-jump')).dispatch_event('pointerdown')
            pg.wait_for_timeout(45)
        raise Exception('never reached the gate')
    openit(); pg.wait_for_selector(T('dg-solo'), timeout=90000); pg.wait_for_timeout(500); shot('closed')
    ok(pg.locator(T('dg-hub')).count() == 0, 'an empty account: no partner hub yet'); ok(pg.locator(T('dg-area')).count() == 5 and not pg.locator(T('dg-area')).nth(4).is_disabled(), 'but chapter 1 can be walked alone')
    pg.locator(T('dg-plug')).click(); ok(pg.locator(T('dg-gate-register')).count() == 1, 'asks to register a device first'); pg.locator(T('dg-gate-register')).click()
    add('dmc', 'Ver.1', 'DMC เหลือง'); n = plug(0, STAR.lower()); print('ways', n); shot('gate')
    ok(n > 1, 'more than one possible lineage: the owner picks the real one')
    pg.locator(T('dg-gate-go')).click(); pg.wait_for_selector(T('dg-story')); pg.wait_for_timeout(300); shot('open')
    keys = [e['data'] for e in m.events]; ok(len(keys) >= 4 and all(k['note'] == 'เติมจากผัง' for k in keys[:-1]) and not keys[-1]['note'], f'lineage saved in the book, filled steps marked ({len(keys)})')
    story(); pg.wait_for_timeout(1600); shot('hub'); ok(STAR in pg.locator(T('dg-partner-name')).inner_text(), 'the finished one is the partner')
    ok(pg.locator(T('dg-chapter')).count() == 1 and pg.locator('.dg-chapter.locked').count() == 1 and pg.locator(T('dg-secret')).count() == 0, 'only chapter 1 is known; the rest is hidden')
    ok(pg.locator(T('dg-area')).nth(1).is_disabled(), 'the next area waits')
    pg.locator(T('dg-go')).click(); pg.wait_for_timeout(300); shot('ch1'); story(); pg.wait_for_timeout(400); shot('walk')
    pg.locator(T('dg-use')).count()
    total = 0
    for i in range(5):
        world['cur'] = i; total += walk(); pg.wait_for_timeout(300)
    print('fights on the way', total)
    ok(pg.locator(T('dg-battle')).count() == 1, 'chapter boss'); w = battle('boss'); shot('bosswin'); ok(w[0], f'boss beaten, {w[1]} choices, {w[2]} warnings answered')
    pg.locator(T('dg-result-ok')).click(); pg.wait_for_timeout(300); shot('ending'); story(); pg.wait_for_timeout(1500)
    ok(pg.locator(T('dg-chapter')).count() == 2, 'chapter 2 opened'); g = m.save['game']; ok(g['clear'] == 1 and g['area'] == 5 and g['coins'] >= 24, f"saved online: clear {g['clear']} coins {g['coins']} xp {list(g['xp'].values())}")
    ok(beats['parry'] > 0 and beats['strike'] > 0, f'strike and parry timing used {beats}')
    pg.locator(T('dg-view-power')).click(); pg.wait_for_timeout(300); a0 = int(pg.locator(T('dg-stat-atk')).inner_text()); pg.locator(T('dg-add-atk')).click(); pg.locator(T('dg-add-atk')).click(); pg.locator(T('dg-add-atk')).click(); pg.wait_for_timeout(150)
    ok(int(pg.locator(T('dg-stat-atk')).inner_text()) > a0, 'training points raise ATK'); mk = pg.locator(T('dg-chip-make')).first
    if mk.is_enabled(): mk.click(); pg.wait_for_timeout(100); pg.locator(T('dg-chip-wear')).first.click(); ok(True, 'made and wore a chip')
    if pg.locator(T('dg-heir')).count(): pg.locator(T('dg-heir')).first.click()
    pg.locator(T('dg-tryout')).click(); pg.wait_for_selector(T('dg-lab')); print('try-out', pg.locator(T('dg-lab')).inner_text().replace(chr(10), ' ')); shot('power'); pg.screenshot(path=f'/tmp/lc/dgg_powerfull_{W}.png')
    pg.locator(T('dg-view-bag')).click(); pg.wait_for_timeout(200); shot('bag'); c = pg.locator(T('dg-craft-medal'))
    if c.is_enabled(): c.click(); ok(True, 'crafted a medal')
    pg.locator(T('dg-view-ask')).click(); pg.wait_for_timeout(200); shot('ask'); ok(pg.locator(T('dg-ask')).count() == 5, 'five weekly requests')
    add('penc', None, 'Pendulum'); k = next(x['name'] for x in json.load(open('/tmp/dg42/catalog/combat.json')) if x['model'] == 'penc' and x['stage'] == 'V' and x['mode'] == 'battle')
    plug(1, k.lower()); shot('gate2'); pg.locator(T('dg-gate-go')).click(); pg.wait_for_timeout(2500); story()
    ok(pg.locator(T('dg-partner-name')).inner_text() == k, f'new partner {k}'); pg.locator(T('dg-view-town')).click(); pg.wait_for_timeout(900); shot('town')
    ok(pg.locator(T('dg-resident')).count() == 1, 'the old partner walks in the town'); pg.locator('.dg-minis button').first.click(); pg.wait_for_timeout(200); shot('resident'); pg.locator(T('dg-talk')).click(); pg.wait_for_timeout(200)
    pg.locator(T('dg-call')).click(); pg.wait_for_timeout(1500); ok(STAR in pg.locator(T('dg-partner-name')).inner_text(), 'called back as partner'); ok(len(m.lives) == 2, 'two lives, none duplicated')
    pg.locator(T('dg-tab-devices')).click(); pg.wait_for_timeout(200); 
    if pg.locator(T('dg-back')).count(): pg.locator(T('dg-back')).click()
    pg.locator(T('dg-device')).first.click(); pg.wait_for_timeout(300); shot('device'); pg.wait_for_timeout(1200)
    before = json.dumps(m.save['game']['xp'], sort_keys=True); openit(); pg.wait_for_selector(T('dg-shell')); pg.wait_for_timeout(1500); pg.locator(T('dg-tab-game')).click(); pg.wait_for_selector(T('dg-hub'), timeout=60000)
    ok(json.dumps(m.save['game']['xp'], sort_keys=True) == before and STAR in pg.locator(T('dg-partner-name')).inner_text(), 'reload keeps everything')
    ok(pg.evaluate('document.documentElement.scrollWidth<=innerWidth') and pg.evaluate("(()=>{const e=document.querySelector('.dg-body');return e.scrollWidth<=e.clientWidth+1})()"), 'no sideways scroll')
    ok(not errs, f'no page errors {errs[:4]}'); b.close()
print('FAILS', len(fails)); sys.exit(1 if fails else 0)
