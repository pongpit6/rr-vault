// Activities V3 core + common progression (spec §3, §1.2 of the V2 appendix). Imports the production modules.
// Run: node tests/check-act-core.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const C = await s.ssrLoadModule('/src/lib/activities/core.js'), P = await s.ssrLoadModule('/src/lib/activities/progress.js')
  // seeded numbers are stable and in range
  ok(C.U('a', 'b') === C.U('a', 'b') && C.U('a', 'b') !== C.U('a', 'c'), 'U stable and keyed')
  for (let i = 0; i < 500; i++) { const v = C.I(2, 5, 's', i); ok(v >= 2 && v <= 5, `I in range ${v}`) }
  ok(JSON.stringify(C.shuffle(['x', 'y', 'z', 'w'], 'seed')) === JSON.stringify(C.shuffle(['w', 'z', 'y', 'x'], 'seed')), 'shuffle ignores input order')
  ok(C.round1(8.125) === 8.1 && C.round1(8.15) === 8.2, 'round1')
  // flags: off unless released or listed for dev
  ok(C.ACT_GAMES.every((g) => C.actOn(g.id, '')), 'every game is on for everyone after the release')
  ok(C.ACT_GAMES.length === 10 && C.ACT_RELEASED.length === 10 && C.ACT_GAMES.every((g) => C.ACT_RELEASED.includes(g.id)), 'ten games, all released together')
  // commit is idempotent and never mutates
  const eng = { step: (st, a) => (a.n > 0 ? { ok: true, state: { v: st.v + a.n }, events: [{ kind: 'add', labelTh: `+${a.n}` }] } : { ok: false, error: 'bad' }), result: (st) => ({ over: st.v >= 3 }) }
  const run = C.newRun({ gameId: 'fish', periodId: '2026-12-14', state: { v: 0 } })
  ok(run.runId === 'fish:2026-12-14:0' && run.seed === 'fish:v3:fish:2026-12-14:0', 'run id/seed from period + ordinal')
  const a1 = C.commit(run, eng, { n: 1, actionId: 'x1' })
  ok(a1.ok && a1.run.state.v === 1 && run.state.v === 0 && a1.events[0].eventId === 'x1:0', 'commit applies, keeps input, numbers events')
  const a2 = C.commit(a1.run, eng, { n: 1, actionId: 'x1' })
  ok(a2.replay && a2.run.state.v === 1, 'same actionId twice → no second step')
  const bad = C.commit(a1.run, eng, { n: 0 })
  ok(!bad.ok && bad.run === a1.run, 'invalid action changes nothing')
  const fin = C.commit(a1.run, eng, { n: 2 })
  ok(fin.run.status === 'finished' && !C.commit(fin.run, eng, { n: 1 }).ok, 'finished run takes no more actions')
  // levels
  ok(P.needXP(1) === 0 && P.needXP(5) === 200 && P.needXP(10) === 900 && P.needXP(15) === 2100 && P.needXP(20) === 3800, 'needXP table')
  ok(P.levelOf(0) === 1 && P.levelOf(199) === 4 && P.levelOf(200) === 5 && P.levelOf(3800) === 20 && P.levelOf(99999) === 20, 'levelOf')
  ok(P.value(20, 35, 0) === 20 && P.value(20, 35, 5) === 35 && P.value(0.08, 0.048, 5).toFixed(3) === '0.048', 'value(r)')
  // every game has tracks with rank texts for 0..5 and a pay row
  for (const g of C.ACT_GAMES) {
    ok(P.PAY[g.id] && P.TRACKS[g.id]?.length >= 4, `${g.id} has pay + tracks`)
    for (const tr of P.TRACKS[g.id] || []) for (let r = 0; r <= 5; r++) ok(typeof tr.what(r) === 'string' && tr.what(r).length > 0, `${g.id}.${tr.id} text r${r}`)
    ok(P.fullCost(g.id) === 150 * P.TRACKS[g.id].length, `${g.id} full cost`)
  }
  ok(P.TRACKS.siege.length === 5 && P.TRACKS.tourney.length === 4 && P.fullCost('tourney') === 600, 'track counts per spec')
  // grant: amounts, half on a loss, weekly caps, duplicate key
  let act = {}
  let r = P.grant(act, 'fish', 'cast1', 1, '2026-12-14'); act = r.act
  ok(r.xp === 20 && r.tk === 4, 'fish success 20/4')
  r = P.grant(act, 'fish', 'cast1', 1, '2026-12-14')
  ok(r.dup && r.xp === 0 && r.act === act, 'same receipt pays once')
  r = P.grant(act, 'fish', 'cast2', 0.5, '2026-12-14'); act = r.act
  ok(r.xp === 10 && r.tk === 2, 'played loss pays half')
  ok(P.grant(act, 'fish', 'p', 0, '2026-12-14').xp === 0, 'practice pays nothing')
  for (let i = 3; i < 40; i++) act = P.grant(act, 'fish', `cast${i}`, 1, '2026-12-14').act
  ok(act.week.fish.xp === 180 && act.week.fish.tk === 38, `weekly cap reached exactly (${act.week.fish.xp}/${act.week.fish.tk})`)
  const capped = P.grant(act, 'fish', 'castX', 1, '2026-12-14')
  ok(capped.xp === 0 && capped.over.xp === 20 && capped.over.tk === 4, 'over the cap is reported, not banked')
  const nextWk = P.grant(act, 'fish', 'castY', 1, '2026-12-21')
  ok(nextWk.xp === 20 && nextWk.act.week.fish.wk === '2026-12-21', 'new week resets the cap')
  // upgrade gates: level then tokens; ranks one at a time; max 5
  let a = { progress: { boss: { ...P.emptyProgress(), xp: 0, tokens: 1000 } } }
  ok(P.upgrade(a, 'boss', 'weapon').ok, 'rank 1 needs Lv1 only')
  a = P.upgrade(a, 'boss', 'weapon').act
  ok(!P.upgrade(a, 'boss', 'weapon').ok && /Lv4/.test(P.upgrade(a, 'boss', 'weapon').why), 'rank 2 needs Lv4')
  a.progress.boss.xp = P.needXP(16)
  for (let i = 0; i < 4; i++) a = P.upgrade(a, 'boss', 'weapon').act
  ok(P.rankOf(a.progress.boss, 'weapon') === 5 && a.progress.boss.tokens === 1000 - 150, 'rank 5 costs 150 in all')
  ok(P.canUpgrade(a.progress.boss, 'boss', 'weapon').max, 'max rank stops')
  const poor = { progress: { boss: { ...P.emptyProgress(), xp: 99999, tokens: 5 } } }
  ok(/ตราไม่พอ/.test(P.upgrade(poor, 'boss', 'ring').why), 'not enough tokens says why')
  // milestones unlock once
  let m = { }
  m = P.grant(m, 'craft', 'o1', 1, 'w1').act; m = P.grant(m, 'craft', 'o2', 1, 'w2').act
  ok(m.progress.craft.unlocks.includes('lv5') && P.levelOf(m.progress.craft.xp) === 6, 'Lv5 milestone passed on the way to Lv6 (360 XP)')
  ok(P.visualTier(0) === 'basic' && P.visualTier(3) === 'reinforced' && P.visualTier(4) === 'advanced' && P.visualTier(5) === 'master', 'visual tiers')
  ok(P.contentRank(2) === 0 && P.contentRank(3) === 1 && P.contentRank(7) === 2 && P.contentRank(10) === 3 && P.contentRank(6, 6) === 3, 'content mastery ranks')
  // pacing check from the spec: weeks to max all tracks at the token cap
  const weeks = Object.fromEntries(C.ACT_GAMES.map((g) => [g.id, Math.ceil(P.fullCost(g.id) / P.PAY[g.id].capTk)]))
  ok(weeks.siege === 25 && weeks.boss === 45 && weeks.cp === 20 && weeks.garden === 17 && weeks.merchant === 25, `full-upgrade weeks at cap ${JSON.stringify(weeks)}`)
} finally { await s.close() }
console.log(`check-act-core: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
