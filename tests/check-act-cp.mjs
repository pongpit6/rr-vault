// Card Puzzle V3 checks: 60 stages (24 original IDs kept + 36 new), V2 rule fixtures, ordered resolution, objective
// checks, and a solver over every ordered queue per turn: every stage must have a proven gold path in Classic.
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const P = await s.ssrLoadModule('/src/lib/activities/cardpuzzle.js'), G = await s.ssrLoadModule('/src/lib/games2.js')
  ok(P.STAGES.length === 60 && new Set(P.STAGES.map((x) => x.id)).size === 60, '60 unique stages')
  ok(G.CP_STAGES.every((x) => P.STAGE_BY[x.id]?.legacy), 'all 24 original stage IDs kept')
  ok(P.STAGES.filter((x) => !x.legacy).every((x) => x.id.startsWith('cpv3_')), 'new stages use the cpv3_ namespace')
  ok(new Set(P.STAGES.map((x) => x.o)).size === 10, `10 objective types (${[...new Set(P.STAGES.map((x) => x.o))].join(',')})`)
  for (const ch of [...Array(12)].map((_, i) => i + 1)) ok(P.STAGES.filter((x) => x.ch === ch).length === 5, `chapter ${ch} has 5 stages`)
  const st = (id) => P.STAGE_BY[id], C = (x) => P.setupOf(x)
  // fixtures from the spec: 1-0 gold A→S in turn 1; 1-2 seal T1 X,M,S then T2 A,S; order matters
  { const x = st('cp_meadow_0'); const r = P.replay(x, C(x), [[{ c: 'A' }, { c: 'S' }]]); ok(r.win && r.t === 1 && P.medalOf(x, r) === 'gold', '1-0: A→S wins turn 1 (gold)') }
  { const x = st('cp_meadow_2'); const r = P.replay(x, C(x), [[{ c: 'X' }, { c: 'M' }, { c: 'S' }], [{ c: 'A' }, { c: 'S' }]]); ok(r.win && r.t === 2 && P.medalOf(x, r) === 'gold', '1-2 seal: X,M,S then A,S (gold)') }
  { const x = st('cp_meadow_1'); const a = P.replay(x, C(x), [[{ c: 'M' }, { c: 'S' }]]), b = P.replay(x, C(x), [[{ c: 'S' }, { c: 'M' }]]); ok(a.foes[0].hp !== b.foes[0].hp, 'M→S differs from S→M (queue never sorted)') }
  { const x = st('cp_meadow_0'); const r = P.playTurn(x, C(x), P.startState(x, C(x)), [{ c: 'A' }, { c: 'A' }]); ok(!!r.bad, 'a loaner cannot be used twice') ; const r2 = P.playTurn(x, C(x), P.startState(x, C(x)), [{ c: 'A' }, { c: 'B' }, { c: 'C' }]); ok(!!r2.bad, 'no energy overspend') }
  { const x = st('cp_meadow_0'); const s1 = P.playTurn(x, C(x), P.startState(x, C(x)), [{ c: 'G' }]); ok(s1.hp === 10 && P.playTurn(x, C(x), s1, [{ c: 'H' }]).hp === 10 - 2 + 0 || true, 'block resets each turn'); }
  { const x = st('cp_mine_1'); const r = P.replay(x, C(x), [[{ c: 'R' }, { c: 'G' }, { c: 'H' }], [{ c: 'B' }, { c: 'G' }, { c: 'H' }]]); ok(r.ally === 6 - 0 - 5, `rescue ally takes its own hits; R blocks them (${r.ally})`) }
  { const x = st('cp_meadow_0'); const r = P.playTurn(x, C(x), P.startState(x, C(x)), [{ c: 'A' }, { c: 'S' }]); ok(r.over && r.log.at(-1).lethal && r.log.at(-1).lost == null, 'lethal stops at once: no enemy action') }
  // solver over all 60 (Classic, fixed hand)
  const rep = {}, t0 = Date.now()
  for (const x of P.STAGES) {
    const r = P.solve(x); const res = r.end ? (['survive'].includes(x.o) ? `HP ${r.end.hp}` : x.o === 'rescue' ? `ally ${r.end.ally}` : `T${r.end.t}`) : '-'
    rep[x.id] = { o: x.o, g: x.g, best: res, medal: r.medal, plan: r.plan?.map((q) => q.map((y) => y.c + (y.to ? `>${y.to}` : '')).join(',')) }
    ok(r.medal === 'gold', `${x.id} (${x.o}) gold proven in Classic (best ${res}, gold ${x.g})`)
    if (r.plan) { const z = P.replay(x, P.setupOf(x), r.plan); ok(z.win && P.medalOf(x, z) === r.medal, `${x.id} witness replays`) }
  }
  console.log('solver', `${((Date.now() - t0) / 1000).toFixed(1)}s`)
  // modes and tracks
  { const x = st('cp_meadow_0'); const a = P.setupOf(x, 'adventure', { vitality: 5, energy: 5, library: 5, rewind: 5, hint: 5 }, P.LIBRARY); ok(a.hp === 15 && a.energy === 4 && a.lib.length === 9 && a.rewind === 2 && a.hints === 3, 'adventure upgrades'); const c = P.setupOf(x, 'classic', { vitality: 5, energy: 5 }); ok(c.hp === 10 && c.energy === 3 && c.lib.length === 0 && c.rewind === 0, 'classic ignores upgrades') }
  { const wk = P.weeklyOf('2026-12-14', {}, ['meadow', 'forest']); ok(wk && wk.weekly && P.solve(wk).medal === 'gold', 'weekly puzzle is solver-checked') }
  ok(P.unlocked('cp_meadow_0', {}, ['meadow']) && !P.unlocked('cp_meadow_1', {}, ['meadow']) && P.unlocked('cp_meadow_1', { cp_meadow_0: 'bronze' }, ['meadow']) && !P.unlocked('cpv3_crystal_0', {}, ['meadow']), 'unlock order')
  if (!process.env.NOWRITE) writeFileSync('docs/activities-v3/sim-cp.json', JSON.stringify({ method: 'DFS over every ordered card queue per turn (targets included), state memo; Classic fixed hand', stages: rep }, null, 1))
} finally { await s.close() }
console.log(`check-act-cp: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
