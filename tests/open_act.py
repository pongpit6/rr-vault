"""Open an activity the way he does: กิจกรรม → the game's card → its job; the trader and the ticket shop from เมือง → แผงตลาด."""
GAME = {'siege': 'fort', 'boss': 'brawl', 'tourney': 'brawl', 'trail': 'delve', 'craft': 'blade', 'board': 'ride', 'garden': 'pot'}
FULL = {'fish': 'angler', 'ring': 'fling', 'sky': 'sky', 'pinball': 'pinball'}


def act(pg, i):
    T = lambda x: pg.locator(f'[data-testid="{x}"]:visible').first
    # still on another game's page (a board closes back to it): leave it first
    if pg.locator('[data-testid=hall-page]').count() and not (i in GAME and pg.locator(f'[data-testid="stage-{GAME[i]}"]').count()):
        T('hall-close').click()
        pg.wait_for_timeout(400)
    if i in ('merchant', 'shop'):
        if not pg.locator(f'[data-testid="door-{i}"]').count():
            T('gh-stall').click()
        T(f'door-{i}').click()
    elif i == 'hall':
        pass  # the page itself is the hall now
    elif i in FULL:
        T(f'hall-{FULL[i]}').click()
    elif i in GAME:
        if not pg.locator(f'[data-testid="stage-{GAME[i]}"]').count():
            T(f'hall-{GAME[i]}').click()
        T(f'game-tile-{i}').click()
    else:
        T(f'game-tile-{i}').click()


def stages(pg, g):
    """the page with the stages of a game: its own page, or a door inside the arena and the pond"""
    T = lambda x: pg.locator(f'[data-testid="{x}"]:visible').first
    T(f'hall-{g}').click()
    pg.wait_for_timeout(500)
    if g == 'fling':
        for k in ('rg-begin',):
            if pg.locator(f'[data-testid="{k}"]').count():
                T(k).click()
        if pg.locator('[data-testid=rg-start] button').count():
            pg.locator('[data-testid=rg-start] button').last.click()
        pg.wait_for_timeout(500)
        T('rg-tab-stage').click()
    elif g == 'angler':
        T('door-angler').click()
    pg.wait_for_timeout(300)


def home(pg, g):
    pg.locator(f'[data-testid="{"ring-close" if g == "fling" else "hall-close"}"]').first.click()
    pg.wait_for_timeout(400)
