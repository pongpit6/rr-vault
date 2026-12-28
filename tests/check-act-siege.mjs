// Kingdom Defense V3 checks: V2 fixtures (§2.4), campaign modifiers, replay/auto-day, rewards, and a beam-search solver
// over every campaign × difficulty × rotation × mirror with starter gear and no shadow: bronze must always be reachable,
// gold must be reachable on Normal; full gear must never do worse than starter gear.
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const S = await s.ssrLoadModule('/src/lib/activities/siege.js')
  const base = (o = {}) => ({ ...S.newCampaign({ week: '2026-12-14' }), rv: 2, camp: 'final', rot: 0, mirror: 0, ...o })
  const st0 = (run, o = {}) => ({ ...S.startState(run), place: { ...S.DEFAULT_PLACE }, temp: { trap: [0, 0, 0], tower: [0, 0, 0], medic: [0, 0, 0], reinforce: [0, 0, 0], shadowDef: [0, 0, 0], shadowCut: [0, 0, 0], kind: [null, null, null] }, ...o })
  // fixtures: lane 0, a scout group n=6 gives threat 7
  { const run = base(), g = { t: 'S', n: 6 }
    let st = st0(run, { walls: [1, 0, 0], place: { knight: 0, healer: 5, mage: 3, ranger: 2 } })
    // ranger at slot 2 = C/front (no adjacency bonus: only back rangers help neighbours)
    let r = S.laneResult(run, st, 0, 0, g); ok(r.threat === 7 && r.def === 6 && r.leak === 1, `fixture threat7 wall1+knightFront → def6 leak1 (${r.threat}/${r.def}/${r.leak})`)
    st = st0(run, { walls: [1, 0, 0], place: { knight: 0, healer: 1, mage: 3, ranger: 2 } })
    r = S.laneResult(run, st, 0, 0, g); ok(r.def === 8 && r.leak === 0, `+healer back → def8 leak0 (${r.def}/${r.leak})`)
    st = st0(run, { place: { knight: 4, healer: 1, mage: 3, ranger: 2 } })
    r = S.laneResult(run, st, 0, 0, { t: 'S', n: 4 }); ok(r.threat === 5 && r.def === 2 && r.leak === 2, `healer-only lane threat5 def2 red1 → leak2 (${r.threat}/${r.def}/${r.leak})`)
    st = st0(run, { place: { knight: 4, healer: 2, mage: 5, ranger: 3 } })
    const L = S.laneResult(run, st, 0, 0, { t: 'S', n: 1 }), R = S.laneResult(run, st, 0, 2, { t: 'S', n: 1 })
    ok(R.def === 8, `ranger back centre gives +1 to right too (knight 4 + mage back 3 + 1 = ${R.def})`)
    ok(L.def === 1, `ranger back centre gives +1 to left (${L.def})`)
  }
  { const run = base({ camp: 'final' }); let st = S.startState(run)
    ok(S.applyPlan(run, st, { knight: 0, healer: 0, mage: 1, ranger: 2 }) === null, 'duplicate slot rejected')
    st = S.applyPlan(run, st, S.DEFAULT_PLACE, [{ b: 'wall', lane: 0 }, { b: 'wall', lane: 0 }]); ok(st && st.walls[0] === 2, 'two walls stack')
    const st2 = S.applyMid(run, st, [{ b: 'wall', lane: 0 }]); ok(st2 === null, 'wall max 2 / builds max 2 per day')
    let a = S.startState(run); a = S.applyPlan(run, a, S.DEFAULT_PLACE, [{ b: 'trap', lane: 1 }]); ok(a.subs[0].lanes[1].parts.some((p) => p.includes('กับดัก')), 'trap applies on subwave 1')
    a = S.applyMid(run, a); ok(!a.subs[1].lanes[1].parts.some((p) => p.includes('กับดัก')), 'trap consumed once')
    ok(a.walls.every((w) => w === 0) && a.day === 1 && a.phase === 'plan', 'temp builds vanish, next day starts') }
  // replay + auto day
  { const run = base({ camp: 'goblin' }); const st = S.state(run, [], 5)
    ok(st.over && st.subs.length === 6 && st.subs.every((x) => x.place.knight === S.DEFAULT_PLACE.knight), 'missed days resolve with the default formation')
    const a = [{ d: 0, a: 'plan', place: S.DEFAULT_PLACE, builds: [] }]
    const s1 = S.state(run, a, 0); ok(s1.phase === 'mid' && s1.subs.length === 1, 'plan resolves subwave 1 only')
    const s2 = S.state(run, a, 1); ok(s2.subs.length === 2 && s2.day === 1 && s2.phase === 'plan', 'next day auto-passes the emergency and resolves subwave 2')
    ok(JSON.stringify(S.state(run, a, 1)) === JSON.stringify(s2), 'replay deterministic') }
  // modifiers
  { const w = (camp, i) => S.waveOf(base({ camp }), i)
    ok(w('goblin', 0).every((g) => g.t !== 'S') && w('goblin', 0)[0].n >= 3, 'goblin turns scouts to swarms ≥3')
    ok(w('orc', 0)[0].t === 'B' && w('beast', 0)[0].t === 'F' && w('magel', 0)[0].t === 'C', 'orc/beast/mage replace scouts')
    ok(w('dragon', 4)[1].t === 'E' && w('dragon', 5)[1].t === 'E', 'dragon: day 3 siege in the centre')
    ok(w('twin', 5).filter((g) => g.t === 'E').length === 2 && w('twin', 5).filter((g) => g.t === 'E').every((g) => g.n === 1), 'twin: two siege lanes n=1')
    const fc = S.forecastOf(base({ camp: 'night' }), 0); ok(fc.every((g) => g.hi - g.lo === 2 || g.lo === 1), 'night hides exact n')
    const br = base({ camp: 'broken' }); ok(S.startState(br).walls[1] === 1 && S.buildWhy(br, { ...S.startState(br), temp: { kind: [null, null, null] } }, 'wall', 0).includes('วันแรก'), 'broken: centre wall, no walls on day 1')
    const fr = base({ camp: 'frozen' }); let x = S.applyPlan(fr, { ...S.startState(fr), day: 1 }, S.DEFAULT_PLACE)
    ok(S.emergWhy(fr, x, { id: 'reposition', unit: 'mage', to: 0 }).includes('น้ำแข็ง'), 'frozen: no reposition on day 2')
    const o0 = Math.ceil(S.weekOrdinal('2027-01-04') / 12) * 12, seen = new Set(); for (let k = 0; k < 12; k++) seen.add(S.campaignOf(new Date((o0 + k) * 7 * 86400000 + 4 * 86400000).toISOString().slice(0, 10)))
    ok(seen.size === 12, `12 campaigns rotate without repeat in a cycle (${seen.size})`) }
  // params from tracks
  { const P0 = S.paramsOf(base()), P5 = S.paramsOf(base({ tr: { city: 5, supply: 5, wall: 5, tower: 5, command: 5 } }))
    ok(P0.city === 20 && P0.supply === 2 && P0.wallDef === 2 && P0.emerg === 1, 'rank0 values'); ok(P5.city === 35 && P5.supply === 4 && P5.wallDef === 4 && P5.towerDef === 4 && P5.emerg === 2, 'rank5 values')
    ok(S.paramsOf(base({ diff: 'expert' })).supply === 1, 'expert supply −1') }
  ok(S.medalOf({ town: 16, max: 20 }) === 'gold' && S.medalOf({ town: 15, max: 20 }) === 'silver' && S.medalOf({ town: 9, max: 20 }) === 'bronze' && S.medalOf({ town: 0, max: 20 }) === null, 'medals by HP share')
  ok(S.medalOf({ town: 28, max: 35 }) === 'gold', 'share scales with upgraded HP')

  /* ---- beam-search solver ---- */
  const slots = []; for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) for (let c = 0; c < 6; c++) for (let d = 0; d < 6; d++) if (new Set([a, b, c, d]).size === 4) slots.push({ knight: a, healer: b, mage: c, ranger: d })
  const buildSets = (run, st) => { const P = S.paramsOf(run), one = []; for (const b of Object.keys(S.BUILD)) for (let l = 0; l < 3; l++) one.push({ b, lane: l })
    const out = [[]]; for (const x of one) { out.push([x]); for (const y of one) if (x !== y && one.indexOf(y) > one.indexOf(x) && S.BUILD[x.b].cost + S.BUILD[y.b].cost <= P.supply) out.push([x, y]) } return out }
  const emOpts = (run, st) => { const o = [[]]; for (let l = 0; l < 3; l++) { o.push([{ id: 'reinforce', lane: l }]); o.push([{ id: 'repair', lane: l }]) }
    for (const u of S.UNITS) for (let t = 0; t < 6; t++) o.push([{ id: 'reposition', unit: u, to: t }])
    if (S.paramsOf(run).emerg > 1) { const singles = o.slice(1); for (let i = 0; i < singles.length; i++) for (let j = i + 1; j < singles.length; j++) if (singles[i][0].id !== singles[j][0].id) o.push([singles[i][0], singles[j][0]]) }
    return o }
  function bestDay(run, st) {
    const cand = [], bs = buildSets(run, st)
    for (const p of slots) for (const b of bs) { const a = S.applyPlan(run, st, p, b); if (!a) continue; const pass = a.phase === 'mid' ? S.applyMid(run, a) : a; cand.push({ a, score: pass.town * 10 + pass.walls.reduce((x, y) => x + y, 0) }) }
    cand.sort((x, y) => y.score - x.score)
    const out = []
    for (const { a } of cand.slice(0, 12)) {
      if (a.phase !== 'mid') { out.push(a); continue }
      const left = buildSets(run, a).filter((b) => b.length <= S.MAX_BUILDS - a.builds), ems = emOpts(run, a)
      for (const b of left) for (const e of ems) { const z = S.applyMid(run, a, b, e); if (z) out.push(z) }
    }
    out.sort((x, y) => y.town - x.town || y.walls.reduce((p, q) => p + q, 0) - x.walls.reduce((p, q) => p + q, 0))
    const seen = new Set(), keep = []; for (const z of out) { const k = z.town + '|' + z.walls.join(''); if (!seen.has(k)) { seen.add(k); keep.push(z) } if (keep.length >= 4) break }
    return keep
  }
  function solve(run) { let beam = [S.startState(run)]
    for (let d = 0; d < S.DAYS; d++) { const nx = []; for (const st of beam) { if (st.over) { nx.push(st); continue } nx.push(...bestDay(run, st)) } nx.sort((x, y) => y.town - x.town); beam = nx.slice(0, 4) }
    return beam[0] }
  const report = {}, t0 = Date.now()
  for (const c of S.CAMPAIGNS) for (const diff of Object.keys(S.DIFF)) for (let rot = 0; rot < 3; rot++) for (let mirror = 0; mirror < (process.env.FULL ? 2 : 1); mirror++) {
    const run0 = base({ camp: c.id, diff, rot, mirror }), best0 = solve(run0)
    const k = `${c.id}:${diff}:${rot}${mirror}`
    const idle = S.state(run0, [], 9)
    report[k] = { hp0: best0.town, max0: best0.max, medal0: S.medalOf(best0), idleHp: idle.town, idleMedal: S.medalOf(idle) }
    if (diff === 'normal' && mirror === 0) { const run5 = base({ camp: c.id, diff, rot, mirror, tr: { city: 5, supply: 5, wall: 5, tower: 5, command: 5 } }), b5 = solve(run5); report[k].share5 = +(b5.town / b5.max).toFixed(2); ok(b5.town / b5.max >= best0.town / best0.max, `${k} full gear not worse`) }
    ok(!!report[k].medal0, `${k} bronze reachable with starter gear (hp ${best0.town}/${best0.max})`)
    if (diff === 'normal') ok(report[k].medal0 === 'gold', `${k} gold reachable on Normal (hp ${best0.town}/${best0.max})`)
  }
  const tally = (d) => { const xs = Object.entries(report).filter(([k]) => k.includes(`:${d}:`)).map(([, v]) => v.medal0); return { gold: xs.filter((m) => m === 'gold').length, silver: xs.filter((m) => m === 'silver').length, bronze: xs.filter((m) => m === 'bronze').length, none: xs.filter((m) => !m).length } }
  const summary = { normal: tally('normal'), hard: tally('hard'), expert: tally('expert'), idleNormal: Object.entries(report).filter(([k]) => k.includes(':normal:')).map(([, v]) => v.idleHp) }
  console.log('solver', JSON.stringify(summary), `${((Date.now() - t0) / 1000).toFixed(0)}s`)
  if (!process.env.NOWRITE) writeFileSync('docs/activities-v3/sim-siege.json', JSON.stringify({ method: 'beam search (top-12 plans × every mid option, beam 4) per campaign × difficulty × rotation × mirror; starter gear, no shadow', summary, report }, null, 1))
} finally { await s.close() }
console.log(`check-act-siege: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
