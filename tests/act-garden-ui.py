import sys, json, os, shutil, time; sys.path.insert(0, '/tmp/pw')
import app
import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__))))
from arcade_bot import play
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
W, H, tag = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
up = len(sys.argv) > 4
data = json.load(open('/tmp/fx/rpg.json'))
now = int(time.time()*1000); at = now - 30*3600000
day = lambda ms: time.strftime('%Y-%m-%d', time.gmtime((ms + 7*3600000)/1000))
data['farm']['herb'] = {'plots': {'p1': {'v':3,'herb':'h_mentha_spicata','idx':1,'at':at,'readyAt':at+24*3600000,'plantDay':day(at),'day':day(at),'water':2,'light':2,'nutrients':2,'pest':0,'ap':0,'careDay':day(at),'sum':0,'n':0,'firstCare':None,'tr':{'irrigation':0,'greenhouse':0,'fertilizer':0,'pest':0,'seed':0},'mastery':0,'nursery':False,'log':[]}}, 'inv': {}, 'found': {'h_mentha_spicata': {'at': None, 'planted': 1, 'harvested': 0, 'best': 0}}}
if up: data['farm']['act'] = {'progress': {'garden': {'xp': 2200, 'tokens': 40, 'tracks': {'plots': 5, 'greenhouse': 3, 'irrigation': 3, 'pest': 3}}}}
json.dump(data, open('/tmp/fx/rpg_g.json','w'))
app.data = data
frames = f'/tmp/act/fr_g{tag}'; shutil.rmtree(frames, ignore_errors=True); os.makedirs(frames); k=[0]
def shot(pg, name=None):
    pg.screenshot(path=f'{frames}/{k[0]:04d}.png'); k[0]+=1
    if name: pg.screenshot(path=f'/tmp/act/garden_{tag}_{name}.png')
with sync_playwright() as p:
    b, pg, errs = app.boot(p, W, H)
    pg.evaluate("localStorage.setItem('vault:act','garden')")
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    act(pg, 'garden'); pg.wait_for_timeout(900); shot(pg, 'open')
    pg.locator('[data-testid=garden-plant]').click(); pg.wait_for_timeout(300); shot(pg, 'seeds')
    pg.locator('[data-testid^=seed-h_]').first.click(); pg.wait_for_timeout(500); shot(pg, 'hand'); assert pg.locator('[data-testid=garden-hand]').get_attribute('data-kind') == 'plant'; pg.locator('[data-testid=ghand-skip]').click(); pg.wait_for_timeout(500); shot(pg, 'planted')
    sc0 = pg.locator('[data-testid=garden-score]').inner_text()
    pg.keyboard.press('KeyW'); pg.wait_for_timeout(100); shot(pg); pg.keyboard.press('Enter'); pg.wait_for_timeout(300); shot(pg)
    pg.locator('[data-testid=garden-rush]').click(); play(pg, f'garden_{tag}'); print('rushed', pg.locator('[data-testid=garden-rushed]').count(), pg.locator('[data-testid=garden-score]').inner_text())
    btns = pg.locator('[data-testid=care-buttons] button:not([disabled])')
    if btns.count(): btns.first.click(); pg.wait_for_timeout(300); pg.locator('[data-testid=ghand-skip]').click(); pg.wait_for_timeout(300)
    shot(pg, 'cared'); sc1 = pg.locator('[data-testid=garden-score]').inner_text()
    dis = pg.locator('[data-testid=care-buttons] button[disabled]').count()
    pg.locator('[data-testid=bed-1]').click(); pg.wait_for_timeout(300); shot(pg, 'ready')
    pg.locator('[data-testid=garden-harvest]').click(); pg.wait_for_timeout(300); pg.locator('[data-testid=ghand-skip]').click(); pg.wait_for_timeout(1300); shot(pg, 'result')
    r = pg.locator('[data-testid=act-result]').inner_text() if pg.locator('[data-testid=act-result]').count() else 'none'
    pg.locator('[data-testid=garden-ok]').click() if pg.locator('[data-testid=garden-ok]').count() else None
    pg.locator('[data-testid=act-tab-upgrade]').click(); pg.wait_for_timeout(300); pg.locator('[data-testid=track-greenhouse]').click(); pg.wait_for_timeout(200); shot(pg, 'upgrade')
    print(tag, sc0, '|', sc1, '| disabled after 2 cares:', dis, '|', r.replace('\n',' / ')[:200], errs[:2])
    b.close()
