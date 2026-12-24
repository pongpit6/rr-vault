"""Plays the new games (src/components/play) inside the app by the page's own hook window.__play; used by the UI tests."""
BOT = r"""(o) => { const P = (id) => import(`/src/lib/play/${id}.js`); return Promise.all([P('pot'), P('fling'), P('kit')]).then(([pot, fl, kit]) => {
  const potBot = (s) => { if (s.wait > 0 || s.phase !== 'play') return; s.bt = (s.bt || 0) + 1; if (s.bt % 24) return; const b = s.balls.find((q) => pot.wantOf(s, q) >= 0 && q.age > 0.3); if (b) { pot.serve(s, b.id); return } let B = null; for (let c = 10; c <= 90; c += 4) { let t = null; for (const q of s.balls) if (Math.abs(q.x - c) < q.r + 3 && (!t || q.y - q.r < t.y - t.r)) t = q; const v = (t ? t.y - t.r : 152) + (t && t.l === s.cur ? 60 : 0); if (!B || v > B[0]) B = [v, c] } pot.aim(s, B[1]); pot.drop(s) }
  const flBot = (s) => { if (s.phase !== 'aim' || s.pt < 0.15) return; let b = null; for (let i = 0; i < 6; i++) { const a = -Math.PI * Math.random(), c = kit.copy(s); fl.launch(c, a, 1); let k = 0; while (c.phase === 'fly' && k++ < 700) fl.step(c); const v = -c.foes.reduce((x, f) => x + Math.max(0, f.hp), 0); if (!b || v > b[0]) b = [v, a] } if (s.team[s.turn].ch >= s.team[s.turn].need) s.rage = true; fl.launch(s, b[1], 1) }
  window.__play = { speed: o.speed || 6, bot: (s, view) => { if (s.over) return; if (s.phase === 'pick') { view.choose(s, Math.floor(Math.random() * s.offer.length)); return } if (s.phase === 'fork') { view.chooseWay(s, 0); return } if (view.id === 'pot') potBot(s); else if (view.id === 'fling') flBot(s); else view.bot(s, o.skill ?? 0.97) } } }) }"""

def play(pg, shot=None, skill=0.97, speed=6, goal=True, wait=150):
    """plays the open game to its end; returns (game, q or None)"""
    pg.wait_for_selector('[data-testid=play] canvas', timeout=8000); g = pg.get_attribute('[data-testid=play]', 'data-game')
    pg.wait_for_timeout(700)
    if pg.locator('.pl-gift').count(): pg.locator('.pl-gift').first.click(); pg.wait_for_timeout(300) # the first choice of the run (a weapon to forge)
    pg.evaluate(BOT, {'speed': speed, 'skill': skill})
    if shot: pg.wait_for_timeout(2600 // max(1, speed // 3)); pg.screenshot(path=f'/tmp/act/{shot}_play.png')
    end = '[data-testid=pl-end]' if goal else '[data-testid=pl-over]'; pg.wait_for_selector(end, timeout=wait * 1000)
    if shot: pg.wait_for_timeout(250); pg.screenshot(path=f'/tmp/act/{shot}_end.png')
    q = float(pg.get_attribute(end, 'data-q')) if goal else None; pg.evaluate('window.__play = undefined')
    if goal: pg.click('[data-testid=pl-done]')
    pg.wait_for_timeout(500); return g, q

def skip(pg):
    """leaves the open game by the pause card: the plain result"""
    pg.wait_for_selector('[data-testid=play] canvas', timeout=8000); pg.wait_for_timeout(500); pg.keyboard.press('Escape'); pg.wait_for_timeout(200); pg.click('[data-testid=pl-quit]'); pg.wait_for_timeout(400); return None, None
