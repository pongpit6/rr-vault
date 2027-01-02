/** No account or network. Exercise the actual field geometry, game state and battle units. */
import assert from 'node:assert/strict'
import { createServer } from 'vite'
const v = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
})
const load = (name) => v.ssrLoadModule('/src/' + name + '.js')
try {
  const X = await load('lib/walk/expedition'),
    L = await load('lib/walk/lands'),
    G = await load('lib/walk/grid')
  const { addRoutes, cross } = await load('components/walk/routes'),
    F = await load('components/walk/fieldSkills')
  const { firstWalkBooks, mergeGame3 } = await load('lib/gameMerge'),
    FT = await load('lib/walk/fight')
  const { todayBkk } = await load('lib/bkkDate')
  const kinds = new Set()
  let echoes = 0,
    targets = 0
  assert.deepEqual(Object.keys(X.ROUTES).sort(), [...L.CHAIN].sort())
  for (const id of L.CHAIN) {
    const m = L.build(id),
      shut = L.shutOf(id),
      a = L.arrive(id),
      from = G.near(m, a.x * 32, a.y * 32, shut, 300)
    const s = {
      m,
      shut,
      me: { x: from[0], y: from[1] },
      let() {
        this.me.path = null
      },
    }
    let w = {},
      ents = []
    addRoutes(s, id, w, ents, [], [])
    assert.equal(s.points.length, 5, id)
    assert.equal(ents.length, 4)
    for (const p of s.points) {
      const route = G.findPath(m, from, [p.x, p.y], shut)
      assert.ok(G.walkable(m, p.x, p.y, shut) && route, id)
      assert.deepEqual(route.at(-1), [p.x, p.y], id)
      targets++
    }
    assert.equal(X.progress(w, id), 0)
    for (const [i, k] of X.STAMPS.entries()) {
      w = { ...w, ...X.mark(w, id, k) }
      assert.equal(X.progress(w, id), (i + 1) * 25)
      assert.deepEqual(X.mark(w, id, k).atlas, w.atlas)
    }
    addRoutes(s, id, w, (ents = []), [], [])
    assert.ok(ents.some((e) => e.route === 'back') && !ents.some((e) => e.route === 'find'))
    Object.assign(s.me, s.points[0])
    const dest = s.points[1]
    s.shut = [...shut, { x: dest.x / 32, y: (dest.y - 4) / 32, w: 1, h: 1 }]
    assert.equal(cross(s, 0), false)
    s.shut = shut
    assert.ok(cross(s, 0) && s.me.x === dest.x && cross(s, 1) && s.me.y === s.points[0].y)
    for (let d = 1; d <= 6; d++) {
      const date = Date.UTC(2027, 0, d, 5),
        day = todayBkk(new Date(date)),
        q = X.eventOf(id, {}, day)
      kinds.add(q.kind)
      if (!m.land) assert.ok(!['fight', 'either'].includes(q.kind))
      const accepted = { questTrail: { kind: q.kind, map: id, key: q.key } }
      assert.equal(X.activeEvent(accepted, id, day).key, q.key)
      assert.ok(!X.finishEvent(accepted, id, q, todayBkk(new Date(date + 86400000))))
      if (['fight', 'either'].includes(q.kind)) {
        assert.equal(X.finishEvent(accepted, id, q, day), null)
        const patch = X.trailWin(accepted, id, date)
        assert.ok(patch.questTrail.ready)
        assert.ok(!X.trailWin(accepted, id === 'm1' ? 'f1' : 'm1', date).questTrail)
      }
      const done = X.finishEvent({ questTrail: { ...accepted.questTrail, ready: true } }, id, q, day)
      assert.ok(X.has(done, id, 'event'))
      assert.ok(!X.eventOf(id, done, day).available && !X.finishEvent(done, id, q, day))
      const chain5 = { ...done, trailRun: { n: 5 } },
        next = X.eventOf(id, chain5, day)
      assert.notEqual(next.kind, q.kind)
      assert.ok(next.available && !X.finishEvent(chain5, id, q, day))
      const twice = X.finishEvent({ ...chain5, questTrail: { kind: next.kind, key: next.key, ready: true } }, id, next, day)
      assert.ok(!X.eventOf(id, { ...chain5, ...twice }, day).available)
    }
    for (const tier of [8, 10, 15]) {
      const o = X.echo(id, tier)
      if (!m.land) {
        assert.equal(o, null)
        continue
      }
      const S = FT.begin({ power: 1000, foes: [o.mon], party: [{ id: 'knight', lv: 30, pts: {} }], named: o, seed: 5 })
      const u = FT.unit(S, 'f0')
      assert.ok(u.max > 0 && u.named && u.name === o.name)
      assert.equal(u.kind, tier === 8 ? 'normal' : tier === 10 ? 'elite' : 'boss')
      echoes++
    }
  }
  assert.equal(kinds.size, 6)
  let w = {}
  for (let n = 1; n <= 16; n++) {
    w = X.trailWin(w, 'm1', n)
    assert.equal(X.chain(w), Math.min(15, n))
  }
  assert.deepEqual(X.chainPatch(w, false, 18).trailRun, { n: 0, best: 15, t: 18 })
  const copy = (key, n, t) => ({ farm: { walk: { atlas: { [key]: 1 }, trailRun: { n, best: n, t } } } })
  const one = copy('m1:view', 10, 1),
    two = copy('m2:find', 0, 2)
  const merged = mergeGame3({}, { data: one, rev: 1 }, { data: two, rev: 2 }).data
  assert.deepEqual(firstWalkBooks(one, two).farm.walk.atlas, { 'm1:view': 1, 'm2:find': 1 })
  assert.deepEqual(merged.farm.walk.trailRun, { n: 0, t: 2, best: 10 })
  assert.equal(X.climate(L.MAPS.w2, 0).trace, true)
  assert.ok(X.climate(L.MAPS.s1, 0).sight < 1)
  const m = L.build('m1'),
    [p] = X.sites('m1')
  const s = {
    m,
    me: { ...p },
    shut: [],
    safe: 0,
    t: 1,
    packs: [],
    cb: {
      onTouch: (p, side, attack) => {
        s.touch = { side, attack }
      },
    },
    let() {},
  }
  const o = { id: 'foo', px: p.x + 40, py: p.y, d: 1, kind: 'pack', mons: ['boar'] }
  s.packs = [o]
  assert.equal(F.fieldTarget(s), o)
  assert.ok(F.ambush(s, o))
  assert.ok(F.strike(s, o.id))
  assert.deepEqual(s.touch, { side: 'us', attack: 'perfect' })
  assert.ok(!F.strike(s, o.id))
  s.safe = 0
  assert.equal(F.fieldTarget({ ...s, packs: [{ ...o, kind: 'boss' }] }), null)
  for (const mon of ['boar', 'wolf', 'mushroom', 'snake', 'rabbit', 'sword']) {
    const p = { ...o, mons: [mon], seen: true, hx: o.px, t: 0, vx: 0, vy: 0, saw: 0.9 }
    F.fieldAI({ ...s, ents: [] }, p, 0.016, 100)
    assert.ok(p.style)
    if (mon === 'boar') assert.ok(p.rush.start > s.t)
    if (mon === 'mushroom') assert.ok(p.cloud)
  }
  console.log(
    'Expedition OK:',
    L.CHAIN.length,
    'maps,',
    targets,
    'destinations,',
    echoes,
    'echo encounters,',
    kinds.size,
    'events'
  )
} finally {
  await v.close()
}
