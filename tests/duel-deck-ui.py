import sys, json; sys.path.insert(0, '/tmp/pw')
import app
from playwright.sync_api import sync_playwright
def run(p, w, h, tag):
    b, pg, errs = app.boot(p, w, h)
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:200]))
    app.goto(pg, 'play', 'all'); pg.locator('[data-testid=rpg-tab-play]').click(); pg.wait_for_timeout(600)
    pg.locator('[data-testid=game-tile-duel]').click(); pg.wait_for_timeout(1500)
    st = pg.locator('[data-testid^=starter-]')
    if st.count(): st.first.click(); pg.wait_for_timeout(800)
    pg.locator('[data-testid=duel-tab-deck]').click(); pg.wait_for_timeout(400)
    pg.locator('[data-testid^=edit-]').first.click(); pg.wait_for_timeout(600)
    pg.screenshot(path=f'/tmp/act/deck_{tag}_0.png', full_page=False)
    pool = pg.locator('[data-testid^=pool-]')
    box = pool.first.bounding_box()
    print(tag, 'pool', pool.count(), 'card w', round(box['width']), 'deck thumbs', pg.locator('[data-testid^=deck-card-]').count(), pg.locator('[data-testid=deck-count]').inner_text())
    # remove one card from the deck via its card
    pg.locator('[data-testid^=deck-card-]').first.click(); pg.wait_for_timeout(300)
    pg.locator('[data-testid=deck-remove]:visible').click(); pg.wait_for_timeout(200)
    print(' after remove', pg.locator('[data-testid=deck-count]').inner_text(), '|', pg.locator('[data-testid=deck-problems]').inner_text().replace('\n', ' / '))
    if pg.locator('[data-testid=deck-sheet-close]').is_visible(): pg.locator('[data-testid=deck-sheet-close]').click(); pg.wait_for_timeout(200)
    # open a pool card: detail shows rules, nothing added by the tap
    before = pg.locator('[data-testid=deck-count]').inner_text()
    pool.nth(2).click(); pg.wait_for_timeout(300)
    det = pg.locator('[data-testid=deck-detail]:visible')
    print(' tap only opens:', before == pg.locator('[data-testid=deck-count]').inner_text(), '| rules:', det.locator('[data-testid=deck-detail-rules]').inner_text()[:60])
    pg.screenshot(path=f'/tmp/act/deck_{tag}_1.png')
    add = det.locator('[data-testid=deck-add]')
    if add.is_enabled(): add.click(); pg.wait_for_timeout(200)
    else: print(' blocked:', det.locator('[data-testid=deck-block]').inner_text())
    print(' after add', pg.locator('[data-testid=deck-count]').inner_text())
    print(' errs', errs[:3]); b.close()
with sync_playwright() as p:
    run(p, 390, 844, 'm'); run(p, 1280, 860, 'pc')
