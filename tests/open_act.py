"""Open an activity the way he does: the five weekly jobs are modes on their game's page; garden and fishing are his land (a full page, the hall closes first), the missions in the camp,
the trader and the ticket shop in Town › Market Stall."""
MODE = {'siege': 'fort', 'boss': 'brawl', 'tourney': 'brawl', 'trail': 'delve', 'craft': 'blade'}
FULL = {'ring': 'fling', 'sky': 'sky', 'pinball': 'pinball'}
PLACE = {'merchant': 'gh-stall', 'shop': 'gh-stall', 'board': 'gh-camp'}


def act(pg, i):
    T = lambda x: pg.locator(f'[data-testid="{x}"]:visible').first
    if pg.locator('[data-testid=hall-page]').count() and not (i in MODE and pg.locator(f'[data-testid="stage-{MODE[i]}"]').count()):
        T('hall-close').click()
        pg.wait_for_timeout(400)
    if i in ('garden', 'fish'):
        pg.evaluate("(i) => import('/src/lib/openAct.js').then((m) => m.openAct(i))", i)
        pg.wait_for_timeout(2500)
    elif i in PLACE:
        if not pg.locator(f'[data-testid="door-{i}"]:visible').count():
            if not pg.locator(f'[data-testid="{PLACE[i]}"]:visible').count():
                T('rpg-tab-play').click()
                pg.wait_for_timeout(500)
            T(PLACE[i]).click()
            pg.wait_for_timeout(500)
        T(f'door-{i}').click()
    elif i == 'hall':
        pass  # the page itself is the hall now
    elif i in FULL:
        T(f'hall-{FULL[i]}').click()
    elif i in MODE:
        if not pg.locator(f'[data-testid="stage-{MODE[i]}"]').count():
            T(f'hall-{MODE[i]}').click()
            pg.wait_for_timeout(400)
        T('bn-tab-events').click()
        pg.wait_for_timeout(200)
        T(f'mode-{i}').scroll_into_view_if_needed()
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
    elif pg.locator('[data-testid=bn-tab-stages]').count():
        T('bn-tab-stages').click()
    pg.wait_for_timeout(300)


def home(pg, g):
    pg.locator(f'[data-testid="{"ring-close" if g == "fling" else "hall-close"}"]').first.click()
    pg.wait_for_timeout(400)
