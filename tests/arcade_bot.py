"""Plays the arcade game that is open on the page with the game's own bot (window.__arcAuto), or skips it."""
def play(pg, name=None, skill=0.95, skip=False, shot='/tmp/act'):
    pg.wait_for_selector('[data-testid=arcade], [data-testid=play] canvas', timeout=8000)
    if pg.locator('[data-testid=play]').count(): # one of the new games
        import play_bot; g, q = play_bot.skip(pg) if skip else play_bot.play(pg, name, skill); print('play', g, q); return g, q
    pg.wait_for_timeout(350); g = pg.locator('[data-testid=arcade]').get_attribute('data-game')
    if name: pg.screenshot(path=f'{shot}/{name}_intro.png')
    if skip: pg.locator('[data-testid=arc-skip]').click(); pg.wait_for_timeout(300); return g, None
    pg.evaluate(f'window.__arcAuto={{skill:{skill},speed:1}}'); pg.locator('[data-testid=arc-start]').click(); pg.wait_for_timeout(5000)
    if name: pg.screenshot(path=f'{shot}/{name}_play.png')
    pg.evaluate(f'window.__arcAuto={{skill:{skill},speed:25}}'); pg.wait_for_selector('[data-testid=arc-end]', timeout=60000); q = float(pg.locator('[data-testid=arc-end]').get_attribute('data-q'))
    txt = pg.locator('[data-testid=arc-end]').inner_text().replace('\n', ' ')
    if name: pg.wait_for_timeout(400); pg.screenshot(path=f'{shot}/{name}_end.png')
    pg.evaluate('delete window.__arcAuto'); pg.locator('[data-testid=arc-done]').click(); pg.wait_for_timeout(400); print('arcade', g, q, txt); return g, q
