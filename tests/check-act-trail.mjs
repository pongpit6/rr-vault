// Treasure Expedition V3 checks: 12 connected maps with distinct topologies (8–12 nodes), 72 map × objective pairs each
// with ≥3 solver-passing variants (logical play, no upgrades, no pet, ≤10 AP in 5 days), action rules, replay, rewards.
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const T = await s.ssrLoadModule('/src/lib/activities/trail.js')
  ok(T.MAPS.length === 12, '12 map families')
  const topo = new Set()
  for (const m of T.MAPS) {
    ok(m.xy.length >= 8 && m.xy.length <= 12 && m.names.length === m.xy.length, `${m.id}: 8–12 nodes with names (${m.xy.length})`)
    ok(T.connected(m), `${m.id}: connected`)
    ok(m.e.every(([a, b]) => a !== b && a < m.xy.length && b < m.xy.length), `${m.id}: edges valid`)
    const deg = T.adjOf(m).map((x) => x.length).sort().join(''); topo.add(`${m.xy.length}:${m.e.length}:${deg}`)
  }
  ok(topo.size === 12, `12 different topologies, not reskins (${topo.size})`)
  const t0 = Date.now(), report = {}
  for (const m of T.MAPS) for (const o of T.OBJ_IDS) {
    const vs = T.variantsOf(m.id, o); report[`${m.id}:${o}`] = { variants: vs.length, bestDays: vs.map((v) => v.best + 1), ap: vs.map((v) => v.ap) }
    ok(vs.length >= 3, `${m.id} × ${o}: ≥3 solver-passing variants (${vs.length})`)
    for (const v of vs) { const C = T.contentOf({ map: m.id, obj: o, variant: v.v }); ok(!!C && T.solve(m, C) !== null, `${m.id} × ${o} v${v.v} re-solves`) }
  }
  console.log('variants', `${((Date.now() - t0) / 1000).toFixed(1)}s`)
  // V2 baseline graph: targets D (3) and H (7) logically reachable as in the spec's worked examples
  { const f = T.MAP_BY.forest; for (const tgt of [3, 7]) { let found = false; for (let v = 0; v < 60 && !found; v++) { const C = T.contentOf({ map: 'forest', obj: 'treasure', variant: v }); if (C && C.target === tgt && T.solve(f, C)) found = true } ok(found, `forest treasure target ${f.names[tgt]} solvable`) } }
  // actions
  { const run = T.newExpedition({ week: '2026-12-14', pair: { map: 'forest', obj: 'treasure' } }), C = T.contentOf(run); let st = T.startState(run, C)
    ok(T.apply(run, st, { a: 'move', to: 7 }, C) === null, 'move must follow an edge')
    st = T.apply(run, st, { a: 'move', to: 1 }, C); st = T.apply(run, st, { a: 'move', to: 3 }, C); ok(st && st.ap === 0 && T.apply(run, st, { a: 'move', to: 1 }, C) === null, 'AP 2 a day is the cap')
    st = T.endDay(run, st); ok(st.day === 1 && st.ap === 2, 'next day refills AP (no carry)')
    const fnode = C.facts[0].node; const path = []; { const adj = T.adjOf(T.MAP_BY.forest), prev = { [st.node]: -1 }, q = [st.node]; while (q.length) { const x = q.shift(); for (const y of adj[x]) if (!(y in prev)) { prev[y] = x; q.push(y) } } let x = fnode; while (x !== st.node) { path.unshift(x); x = prev[x] } }
    let s2 = st; for (const to of path) { if (s2.ap === 0) s2 = T.endDay(run, s2); s2 = T.apply(run, s2, { a: 'move', to }, C) }
    if (s2.ap === 0) s2 = T.endDay(run, s2)
    const s3 = T.apply(run, s2, { a: 'inspect' }, C); ok(s3 && s3.known.length >= 1, 'inspect reveals the clue here')
    ok(!T.legal(run, s3, C).some((l) => l.a === 'inspect'), 'a clue cannot be inspected twice')
    const wrongNode = C.cands.find((x) => x !== C.target && T.adjOf(T.MAP_BY.forest)[s3.node].includes(x))
    if (wrongNode != null) { let s4 = T.endDay(run, s3); s4 = T.apply(run, s4, { a: 'move', to: wrongNode }, C); s4 = T.endDay(run, s4); s4 = T.apply(run, s4, { a: 'final' }, C); ok(s4 && !s4.done && s4.wrong.includes(wrongNode) && !T.legal(run, s4, C).some((l) => l.a === 'final'), 'a wrong dig is recorded and that spot cannot be dug again') } }
  // replay determinism, reward, rotation, upgrades
  { const run = T.newExpedition({ week: '2026-12-14' }); const a = T.state(run, [{ d: 0, a: 'move', to: T.adjOf(T.MAP_BY[run.map])[0][0] }], 3), b = T.state(run, [{ d: 0, a: 'move', to: T.adjOf(T.MAP_BY[run.map])[0][0] }], 3)
    ok(JSON.stringify({ ...a, C: 0 }) === JSON.stringify({ ...b, C: 0 }) && a.day === 3, 'replay deterministic, missed days pass')
    ok(T.state(run, [], 5).failed, 'after 5 days the expedition ends') }
  ok(T.rewardOf({ done: true, day: 1 }).tickets === 6 && T.rewardOf({ done: true, day: 1 }).medal === 'gold' && T.rewardOf({ done: true, day: 4 }).medal === 'bronze' && T.rewardOf({ done: false, log: [{}] }).tickets === 1 && T.rewardOf({ done: false }).tickets === 0, 'rewards by day (V2: a fail pays 1 only after an action)')
  { const seen = new Set(); const o0 = Math.ceil(T.weekOrdinal('2027-01-04') / 12) * 12; for (let k = 0; k < 12; k++) seen.add(T.pairOf(new Date((o0 + k) * 7 * 86400000 + 4 * 86400000).toISOString().slice(0, 10)).map); ok(seen.size === 12, `12 maps rotate without repeat (${seen.size})`) }
  { const P5 = T.paramsOf({ tr: { map: 5, magnifier: 5, shovel: 5, bag: 5, cipher: 5, compass: 5 }, pets: 1 }); ok(P5.ap === 4 && P5.shortcuts === 1 && P5.finalCost === 1 && P5.pet === 3 && P5.hints === 2 && P5.compass === 2, 'rank 5 values')
    const run = T.newExpedition({ week: '2026-12-14', tr: { compass: 5 }, pair: { map: 'forest', obj: 'treasure' } }), C = T.contentOf(run), cut = T.compassCut(run, C); ok(cut.length === 2 && !cut.includes(C.target), 'compass removes wrong spots only') }
  { // shortcuts never skip the objective: with every upgrade the solver still needs the clues
    let bad = 0; for (const m of T.MAPS) for (const o of T.OBJ_IDS) for (const v of T.variantsOf(m.id, o).slice(0, 2)) { const C = T.contentOf({ map: m.id, obj: o, variant: v.v }); const r = T.solve(m, C, { tr: { map: 5 } }); if (!r) bad++ } ok(bad === 0, `shortcuts keep every pair solvable (${bad})`) }
  const counts = Object.values(report).map((r) => r.variants)
  if (!process.env.NOWRITE) writeFileSync('docs/activities-v3/sim-trail.json', JSON.stringify({ method: 'BFS over (node, day, AP, known facts, consult, seals) with a logical policy (final action only when provable); no upgrades, no pet', pairs: Object.keys(report).length, minVariants: Math.min(...counts), report }, null, 1))
} finally { await s.close() }
console.log(`check-act-trail: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
