// Craft V3 engine (spec V3 §9, V2 §7). Production engine; exhaustive DP over every order × client × material-grade
// sequence with starter gear and no timing bonus: bronze must always be reachable, gold in ≥60% of grade sequences.
// Run: node tests/check-act-craft.mjs
import { createServer } from 'vite'
import { writeFileSync } from 'fs'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const C = await s.ssrLoadModule('/src/lib/activities/craft.js')
  ok(C.ORDERS.length === 18 && Object.keys(C.FAMILY).every((f) => C.ORDERS.filter((o) => o.fam === f).length === 3), '18 orders, 3 per family')
  for (const f of Object.values(C.FAMILY)) ok(f.cp.length === 3 && f.cp.every(([c]) => C.CMDS.includes(c)) && C.CMDS.every((c) => f.alias[c]), `${f.th} checkpoints map to command ids`)
  // V2 fixture: sword H2 g? forge ideal → P+5 (4 + perk) Q+1 D0 H1; next forge cold → P+2 D−1 H0
  const run = { ...C.newOrder({ week: 'w' }), order: 'sword', client: 'standard', days: 3 }
  let st = C.startState(run)
  const e1 = C.effect(run, st, 'shape'); ok(e1.dP === 5 && e1.dQ === 1 && e1.dD === 0 && e1.H === 1, `sword ideal forge ${JSON.stringify(e1)}`)
  st = C.apply(run, st, 'shape'); const e2 = C.effect(run, st, 'shape'); ok(e2.dP === 2 && e2.dD === -1 && e2.H === 0, 'next forge cold')
  ok(C.effect(run, { ...st, H: 2 }, 'quench').H === 0 && !C.effect(run, { ...st, H: 1 }, 'quench').ok, 'quench needs H≥2, sets 0')
  ok(C.effect(run, st, 'shape', 'perfect').dQ === e2.dQ + 1, 'timing +1 quality only')
  ok(!C.apply(run, C.apply(run, st, 'heat'), 'heat'), 'only 2 actions a day')
  ok(C.judgeTiming(run, 0.5) === 'perfect' && C.judgeTiming(run, 0.62) === 'perfect' && C.judgeTiming(run, 0.63) === null, 'timing window ±0.12')
  ok(C.timingWidth({ ...run, tr: { precision: 5 } }) === 0.18, 'precision widens ×1.5')
  // replay = stepping
  const acts = [{ d: 0, cmd: 'shape' }, { d: 0, cmd: 'heat' }, { d: 1, cmd: 'shape' }]
  ok(C.state(run, acts, 1).P === C.apply(run, C.nextDay(run, C.apply(run, C.apply(run, C.startState(run), 'shape'), 'heat')), 'shape').P, 'state() replays apply()')
  ok(C.state(run, [...acts, { d: 1, cmd: 'submit' }], 2).submitted === 1, 'submit ends the run')
  // ---- exhaustive DP (starter gear, no timing)
  const report = {}
  const best = (r, grades) => {
    const key = (x) => [x.day, x.P, x.Q, x.D, x.H, x.used, x.cp, x.repairs, x.minD, x.famBonus].join(',')
    let frontier = new Map([[key(C.startState(r)), C.startState(r)]]), medals = new Set()
    const gr = { ...r, seed: 'fixed' }; const g0 = C.gradeOf
    for (let d = 0; d < r.days; d++) {
      const grun = { ...r, _g: grades[d] }
      const expand = (m) => { const out = new Map(m); for (const x of m.values()) for (const c of C.CMDS) { const y = C.apply({ ...r }, x, c); if (y) out.set(key(y), y) } return out }
      let m = frontier; for (let a = 0; a < r.apDay; a++) m = expand(m)
      for (const x of m.values()) { const done = { ...x, done: x.P >= C.ORDER_BY[r.order].P && x.D > 0 && !x.broken, submitted: d }; const md = C.medalOf(r, done); if (md) medals.add(md) }
      if (d < r.days - 1) { const nx = new Map(); for (const x of m.values()) if (!x.broken) { const y = C.nextDay(r, x); nx.set(key(y), y) } frontier = nx }
    }
    return medals
  }
  // grades come from gradeOf(run, d): test every sequence by forcing the seed's grade function through a stub run per sequence
  // DFS over grade sequences: each day's frontier is computed once per grade prefix (same result as 3^days separate runs)
  const key = (x) => [x.P, x.Q, x.D, x.H, x.used, x.cp, x.repairs, x.minD, x.famBonus].join(',')
  const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null
  for (const O of C.ORDERS) for (const client of Object.keys(C.CLIENTS)) {
    if (ONLY && !ONLY.includes(O.id)) continue
    const days = O.days + (client === 'rush' ? 1 : 0), seqs = 3 ** days
    const rr = { ...C.newOrder({ week: 'w' }), order: O.id, client, days, seed: 'dp', _nolog: true }
    let gold = 0, bronze = 0
    const walk = (d, frontier, medals) => {
      if (d === days) { if (medals.has('gold')) gold++; if (medals.size) bronze++; return }
      for (let g = 1; g <= 3; g++) {
        let m = frontier
        for (let a = 0; a < rr.apDay; a++) { const out = new Map(m); for (const x of m.values()) for (const c of C.CMDS) { const y = C.applyG(rr, x, c, g); if (y) out.set(key(y), y) } m = out }
        const md = new Set(medals)
        for (const x of m.values()) { const done = { ...x, done: x.P >= C.ORDER_BY[rr.order].P && x.D > 0 && !x.broken, submitted: d }; const k = C.medalOf(rr, done); if (k) md.add(k) }
        const nx = new Map(); if (d < days - 1) for (const x of m.values()) if (!x.broken) { const y = C.nextDay(rr, x); nx.set(key(y), y) }
        walk(d + 1, nx, md)
      }
    }
    const s0 = C.startState(rr); walk(0, new Map([[key(s0), s0]]), new Set())
    report[`${O.id}:${client}`] = { seqs, gold: +(gold / seqs).toFixed(2), anyMedal: +(bronze / seqs).toFixed(2) }
  }
  const bad = Object.entries(report).filter(([, v]) => v.anyMedal < 1 || v.gold < 0.6)
  if (!ONLY) writeFileSync('docs/activities-v3/sim-craft.json', JSON.stringify({ method: 'exhaustive DP over all command sequences, starter gear, no timing bonus; grade sequence known per day', report }, null, 1))
  console.log('orders×clients', Object.keys(report).length, 'failing', bad.length, JSON.stringify(bad.slice(0, 12)))
  for (const [k, v] of Object.entries(report)) { ok(v.anyMedal === 1, `${k} medal reachable on every grade sequence`); ok(v.gold >= 0.6, `${k} gold on ≥60% sequences (${v.gold})`) }
} finally { await s.close() }
console.log(`check-act-craft: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
