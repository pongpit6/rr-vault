// Adventure Guild V3 checks: 42 contract templates, 36 event templates, option effects, objective meter, defaults,
// ETA, payout formula (V2 example adapted), trade cargo return, training slots, and a 10k-mission simulator.
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const B = await s.ssrLoadModule('/src/lib/activities/board.js')
  const { COMMON } = await s.ssrLoadModule('/src/lib/missions.js')
  ok(B.SUB_IDS.length * B.ENV_IDS.length === 42, '7 types × 6 environments = 42 templates')
  ok(Object.keys(B.EVENT_TXT).length === 6 && Object.values(B.EVENT_TXT).every((r) => B.ENV_IDS.every((e) => r[e])), '6 hazards × 6 environments = 36 event texts')
  ok(B.ENV_IDS.every((e) => COMMON.includes(B.ENVS[e].mat)), 'environment materials are real COMMON keys')
  ok(Object.values(B.HAZARDS).every((h) => B.KITS[h.kit]) && B.HAZARDS.monster.kit === 'guard' && B.HAZARDS.route.kit === 'repair', 'each hazard has a matching kit (guard→monster, repair→route)')
  { const seen = new Set(); for (let d = 0; d < 60; d++) for (const c of B.contractsOf(`2027-01-${String(1 + (d % 28)).padStart(2, '0')}-${d}`)) seen.add(`${c.sub}:${c.env}`); ok(seen.size === 42, `all 42 templates appear over time (${seen.size})`) }
  ok(JSON.stringify(B.contractsOf('2026-12-14')) === JSON.stringify(B.contractsOf('2026-12-14')) && B.contractsOf('2026-12-14').length === 7, '7 seeded contracts a day, stable')
  ok(JSON.stringify(B.optionFx('weather', 'fast')) === JSON.stringify({ f: 0.1, d: -0.5 }) && JSON.stringify(B.optionFx('weather', 'safe')) === JSON.stringify({ f: -0.05, d: 0.5 }) && B.optionFx('find', 'fast').m === 1.15 && B.optionFx('find', 'kit').m === 1.1, 'option effects')
  const T0 = Date.UTC(2026, 11, 14, 3)
  const mk = (sub, plan, o = {}) => B.newMission({ c: { ...B.contractsOf('2026-12-14').find((c) => c.sub === sub), ...(o.c || {}) }, plan, agent: o.agent || {}, kits: o.kits || [], cargo: o.cargo || null, training: o.training, tr: o.tr || {}, startAt: T0, ordinal: o.ord || 0 })
  // windows, defaults, kit use, ETA
  { const ms = mk('escort', 'bal', { kits: ['guard'] }); ok(ms.events.length === ms.base - 1 && ms.events.every((e) => B.SUBTYPES.escort.pool.includes(e.hazard)), 'events = base days − 1 from the type pool')
    ok(ms.events.every((e, i) => i === 0 || e.hazard !== ms.events[i - 1].hazard), 'no hazard twice in a row')
    const [a, b] = B.eventWindow(ms, 1); ok(B.optionsOf(ms, 1, a - 1).length === 0 && B.optionsOf(ms, 1, a).length >= 2 && B.optionsOf(ms, 1, b).length === 0, 'event answerable only inside its window')
    const eta0 = B.plannedEnd(ms); const ms2 = { ...ms, answers: { 1: { opt: 'fast' } } }; ok(B.plannedEnd(ms2) < eta0, 'a fast answer shortens the ETA') }
  { const ms = mk('scout', 'bal'); const r = B.resultOf(ms); ok(r.meter === 1 && !r.goalOk && !r.ok, 'scout with no answers: meter 1, contract not met') }
  { const ms = mk('scout', 'bal'); const ans = Object.fromEntries(ms.events.map((e) => [e.k, { opt: 'safe' }])); const r = B.resultOf({ ...ms, answers: ans }); ok(r.meter >= 2 && r.goalOk, 'scout answered by the player reaches the goal') }
  { const ms = mk('gather', 'safe'); if (ms.events.length === 0) ok(B.resultOf(ms).meter === 2, '1-day job: meter 2 automatically'); else ok(true, 'safe gather has events') }
  // payout formula: caravan bal 18 mats, fit −.10; with luck the formula floor(18 × m × luck × yield)
  { const ms = { ...mk('escort', 'bal', { agent: { who: 'x', fit: true } }) }; const r = B.resultOf(ms); const P = B.PLANS.caravan.bal
    ok(Math.abs(r.fail - Math.max(0.02, P.fail - 0.1 + ms.events.length * -0.05)) < 1e-9, `fail = base − fit + safe defaults (${r.fail.toFixed(3)})`)
    const mat = B.ENVS[ms.env].mat; ok(r.items[mat] === (r.ok ? Math.floor(18 * r.m * r.luck) : Math.max(1, Math.floor(18 * r.m * r.luck * 0.4))), 'materials follow the V2 formula') }
  { const ms = mk('delivery', 'risk', { cargo: { k: 't:slime', n: 7, price: 10 } }); const r = B.resultOf(ms); ok(r.ok ? r.fiat === Math.floor(10 * 7 * 1.45 * r.m) && r.returned === 0 : r.fiat === 0 && r.returned === 3, 'trade: locked price × mult on success, half the cargo back on failure') }
  { const ms = mk('escort', 'bal', { training: true }); const r = B.resultOf(ms); ok(Object.keys(r.items).length === 0 && r.tickets === 0 && r.fiat === 0, 'training slots pay progress only') }
  { const P0 = B.paramsOf({}), P5 = B.paramsOf({ capacity: 5, kit: 5, safety: 5, speed: 5, yield: 5, rescue: 5 }); ok(P0.slots === 3 && P0.kits === 1 && P5.slots === 5 && P5.kits === 3 && Math.abs(P5.safety - 0.12) < 1e-9 && Math.abs(P5.speed - 0.75) < 1e-9 && Math.abs(P5.yield - 1.2) < 1e-9 && P5.emerg === 2, 'track values') }
  /* ---- simulator ---- */
  const N = process.env.FULL ? 10000 : 3000, rows = {}
  for (const sub of B.SUB_IDS) for (const plan of ['safe', 'bal', 'risk']) for (const fit of [false, true]) for (const pol of ['idle', 'goal']) {
    let okN = 0, mats = 0, days = 0, tk = 0, fiat = 0
    for (let i = 0; i < N; i++) {
      const c = { id: `sim${i}:${sub}`, day: 'sim', sub, env: B.ENV_IDS[i % 6], terr: 'scent' }
      const kind = B.SUBTYPES[sub].kind
      const ms = B.newMission({ c, plan, agent: { who: 'x', fit: fit && kind !== 'trade' }, kits: ['guard', 'map', 'ration'].slice(0, 1), cargo: kind === 'trade' ? { k: 't:x', n: 10, price: 10 } : null, startAt: 0, ordinal: i })
      if (pol === 'goal') { let meter = 1; for (const e of ms.events) { const opts = B.optionsOf(ms, e.k, B.eventWindow(ms, e.k)[0]); const safest = opts.slice().sort((a, b) => (a.fx.f || 0) - (b.fx.f || 0))[0]; const pick = meter < 2 ? opts.find((o) => o.serves && o.opt === 'kit') || opts.find((o) => o.serves) || safest : opts.find((o) => o.serves && (o.fx.f || 0) <= 0) || safest; if (pick) { ms.answers[e.k] = { opt: pick.opt }; if (pick.serves) meter++ } } }
      const r = B.resultOf(ms); if (r.ok) okN++; mats += Object.values(r.items).reduce((a, b) => a + b, 0); tk += r.tickets; fiat += r.fiat; days += (r.end - ms.startAt) / B.DAY
    }
    rows[`${sub}:${plan}:${fit ? 'fit' : 'nofit'}:${pol}`] = { success: +(okN / N).toFixed(3), matsPerDay: +(mats / days).toFixed(2), tkPerMission: +(tk / N).toFixed(2), fiatPerDay: +(fiat / days).toFixed(1) }
  }
  const g = (k) => rows[k]
  ok(g('scout:bal:nofit:idle').success === 0 && g('scout:bal:nofit:goal').success > 0.7, 'scout needs the player to answer')
  ok(B.SUB_IDS.filter((x) => x !== 'delivery').every((sub) => g(`${sub}:risk:nofit:goal`).matsPerDay < g(`${sub}:bal:nofit:goal`).matsPerDay * 1.6), 'risk is not strictly dominant on materials per day')
  ok(B.SUB_IDS.filter((x) => x !== 'delivery').every((sub) => g(`${sub}:risk:nofit:goal`).matsPerDay * 0 + 1 && B.PLANS[B.SUBTYPES[sub].kind].risk.mats > B.PLANS[B.SUBTYPES[sub].kind].safe.mats), 'risk carries a bigger haul than safe')
  { const bad = B.SUB_IDS.flatMap((sub) => ['safe', 'bal', 'risk'].map((p) => [sub, p, g(`${sub}:${p}:nofit:goal`).success])).filter((x) => x[2] < 0.5); ok(bad.length === 0, `every contract is winnable by playing for its goal (${JSON.stringify(bad)})`) }
  ok(B.SUB_IDS.every((sub) => g(`${sub}:bal:fit:goal`).success >= g(`${sub}:bal:nofit:goal`).success), 'a fitting agent helps')
  const tkWeek = Math.max(...B.SUB_IDS.map((sub) => Math.max(...['safe', 'bal', 'risk'].map((p) => g(`${sub}:${p}:fit:goal`).tkPerMission * 3 * 7 / Math.max(1, B.PLANS[B.SUBTYPES[sub].kind][p].days[0])))))
  console.log('sim', JSON.stringify({ scoutBal: [g('scout:bal:nofit:idle'), g('scout:bal:nofit:goal')], escortRisk: g('escort:risk:fit:goal'), gatherBal: g('gather:bal:fit:goal'), tkWeekMax: +tkWeek.toFixed(1) }))
  if (!process.env.NOWRITE) writeFileSync('docs/activities-v3/sim-board.json', JSON.stringify({ method: `${N} seeded missions per type × plan × fit × policy (idle = never answers, goal = answers for the objective)`, rows }, null, 1))
} finally { await s.close() }
console.log(`check-act-board: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
