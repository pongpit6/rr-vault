import sys, json; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from open_act import act  # noqa
data = json.load(open('/tmp/fx/rpg.json')); data['farm'].update(json.load(open('tests/fixtures-legacy-runs.json'))); data['farm'].pop('act', None); data['farm'].pop('cpFight', None)
app.data = data
def home(pg):
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(700)
with sync_playwright() as p:
    b, pg, errs = app.boot(p, 390, 844)
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    home(pg); pg.wait_for_timeout(500)
    print('banner:', pg.locator('[data-testid=legacy-retired]').count()); pg.screenshot(path='/tmp/act/force_hub.png')
    for g, start in [('siege', 'sg-start'), ('trail', 'tr-start'), ('craft', 'craft-start'), ('tourney', 'tn-start'), ('boss', 'bs-start'), ('board', None)]:
        pg.reload(); pg.wait_for_timeout(1000); home(pg)
        act(pg, g); pg.wait_for_timeout(800)
        v3 = pg.locator('[data-layout]').count() > 0
        en = pg.locator(f'[data-testid={start}]').is_enabled() if start and pg.locator(f'[data-testid={start}]').count() else None
        extra = ''
        if g == 'boss' and en: pg.locator('[data-testid=bs-start]').click(); pg.wait_for_timeout(500); extra = pg.locator('[data-testid=bs-info]').inner_text().split('\n')[-1][:80]
        if g == 'board':
            extra = 'v1cards=%d claimable=%d' % (pg.locator('[data-testid^=gb-v1-]').count(), pg.locator('[data-testid^=gb-v1claim-]').count())
            if pg.locator('[data-testid^=gb-v1claim-]').count():
                pg.locator('[data-testid^=gb-v1claim-]').first.click(); pg.wait_for_timeout(500); extra += ' | ' + pg.locator('[data-testid=act-result]').inner_text().replace('\n', ' / ')[:120]
            pg.screenshot(path='/tmp/act/force_board.png')
        if g == 'siege': pg.screenshot(path='/tmp/act/force_siege.png')
        print(g, 'V3' if v3 else 'V1', 'start-enabled' if en else en, extra)
    print('errs', errs[:3])
    b.close()
