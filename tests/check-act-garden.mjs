// Garden V3 engine (spec V3 §11, V2 §9). Imports the production engine; fixtures and a 50-herb care simulation.
// Run: node tests/check-act-garden.mjs
import { createServer } from 'vite'
import { writeFileSync } from 'fs'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const G = await s.ssrLoadModule('/src/lib/activities/garden.js'), HF = await s.ssrLoadModule('/src/lib/herbFish.js')
  const H = 3600000, T0 = Date.parse('2026-12-14T01:00:00Z') // 08:00 Bangkok
  // manifest
  for (const h of HF.HERBS) {
    const t = G.HERB_TRAITS[h.id]
    ok(G.PROFILE[h.eff], `${h.id} has a profile`)
    ok(t.length === (h.rarity === 'rare' || h.rarity === 'epic' ? 2 : 1), `${h.id} trait count`)
    ok(!(t.includes('drought') && t.includes('sensitive')) && !(t.includes('pestres') && t.includes('companion')), `${h.id} no banned pair`)
  }
  ok(Object.keys(G.TRAITS).every((k) => Object.values(G.HERB_TRAITS).some((t) => t.includes(k))), 'every trait used')
  // V2 fixture: dry profile W1/L3, water2 light3 nutrients1 pest1 → 60; drain → 75; remove pest → 90 (herb without score-changing traits)
  const plain = HF.HERBS.find((h) => h.eff === 'fast' && !G.HERB_TRAITS[h.id].some((t) => ['drought', 'sensitive', 'night', 'feeder', 'pestres', 'fast'].includes(t)))
  ok(!!plain, 'found a plain dry herb')
  let p = { ...G.plant(plain.id, T0, 0), water: 2, light: 3, nutrients: 1, pest: 1 }
  ok(G.scoreOf(p) === 60, `fixture score 60 (${G.scoreOf(p)})`)
  p = G.care(p, 'drain', T0).plot; ok(G.scoreOf(p) === 75, 'drain → 75')
  p = G.care(p, 'pest', T0).plot; ok(G.scoreOf(p) === 90, 'remove pest → 90')
  ok(!G.care(p, 'water', T0).ok && /ครบ 2/.test(G.care(p, 'water', T0).error), '2 care actions a day')
  // day processing: idempotent, never dies, stops at the ready day, deterministic
  const q = G.plant('h_mentha_spicata', T0, 0)
  const a1 = G.advance(q, T0 + 30 * 24 * H), a2 = G.advance(a1, T0 + 30 * 24 * H)
  ok(JSON.stringify(a1) === JSON.stringify(a2), 'advance twice = once')
  ok(a1.day <= new Date(q.readyAt + 7 * H).toISOString().slice(0, 10), 'stops at the ready day')
  ok(JSON.stringify(G.advance(q, T0 + 5 * 24 * H)) === JSON.stringify(G.advance(G.advance(q, T0 + 2 * 24 * H), T0 + 5 * 24 * H)), 'opening every day or once gives the same plot')
  // offline 1/7/30 days on every herb: harvestable, yield 2–3, nursery 0
  for (const h of HF.HERBS) for (const d of [1, 7, 30]) {
    const pl = G.advance(G.plant(h.id, T0, 0), T0 + d * 24 * H + h.hours * H)
    const r = G.harvest(pl, T0 + d * 24 * H + h.hours * H)
    ok(r.ok && r.yield >= 2 && r.yield <= 3, `${h.id} offline ${d}d yield ${r.yield}`)
    const nu = G.harvest(G.advance(G.plant(h.id, T0, 4), T0 + 9e9), T0 + 9e9)
    ok(nu.ok && nu.yield === 0, `${h.id} nursery yields nothing`)
  }
  ok(G.harvest(q, T0).ok === false, 'no harvest before ready')
  ok(G.plotCount({}) === 3 && G.plotCount({ plots: 2 }) === 4 && G.plotCount({ plots: 4 }) === 5 && G.plotCount({ plots: 5 }) === 6, 'plots 3→6')
  ok(G.plant('h_mentha_spicata', T0, 0, { seed: 5 }).readyAt === G.plant('h_mentha_spicata', T0, 0).readyAt && G.plant('h_mentha_spicata', T0, 4, { seed: 5 }).readyAt < G.plant('h_mentha_spicata', T0, 4).readyAt, 'faster growth only in the nursery')

  // ---- care simulation: every herb, 4 planting days, no-care / suggested twice a day (5 of 7 days) / every day, rank 0 vs 5
  const play = (pol, d) => pol === 'none' ? false : pol === 'casual' ? d % 7 < 5 : true
  const run = (h, start, pol, tr) => {
    let pl = G.plant(h.id, start, 0, tr)
    for (let d = 0; d < 40; d++) {
      const t = start + d * 24 * H + 2 * H; if (t >= pl.readyAt) break
      pl = G.advance(pl, t)
      if (play(pol, d)) for (let k = 0; k < 2; k++) { const sg = G.suggest(pl, t); if (sg) pl = G.care(pl, sg.k, t).plot }
    }
    pl = G.advance(pl, pl.readyAt + 60000)
    return G.harvest(pl, pl.readyAt + 60000)
  }
  const sim = {}
  for (const [tag, tr] of [['r0', {}], ['r5', { irrigation: 5, greenhouse: 5, fertilizer: 5, pest: 5, seed: 5 }]]) for (const pol of ['none', 'casual', 'daily']) {
    let fine = 0, exc = 0, tot = 0, yieldSum = 0
    for (const h of HF.HERBS) for (let w = 0; w < 8; w++) { const r = run(h, T0 + w * 3 * 24 * H, pol, tr); tot++; yieldSum += r.yield; if (r.quality.score >= 60) fine++; if (r.quality.score >= 75) exc++ }
    sim[`${tag}_${pol}`] = { plantings: tot, fineOrBetter: +(fine / tot).toFixed(3), excellentOrBetter: +(exc / tot).toFixed(3), meanYield: +(yieldSum / tot).toFixed(2) }
  }
  writeFileSync('docs/activities-v3/sim-garden.json', JSON.stringify({ herbs: 50, plantingsPerHerb: 8, policies: { none: 'no care', casual: 'suggested care ×2, 5 of 7 days', daily: 'suggested care ×2 every day' }, ...sim }, null, 1))
  console.log(JSON.stringify(sim))
  ok(sim.r0_casual.fineOrBetter >= 0.65, `starter casual Fine+ ≥65% (${sim.r0_casual.fineOrBetter})`)
  ok(sim.r5_casual.fineOrBetter >= 0.99, `full upgrades Fine+ ≈100% (${sim.r5_casual.fineOrBetter})`)
  ok(sim.r5_none.fineOrBetter >= sim.r0_none.fineOrBetter && sim.r5_daily.excellentOrBetter >= sim.r0_daily.excellentOrBetter, 'upgrades never make it worse')
  ok(sim.r0_daily.meanYield <= 3 && sim.r0_none.meanYield >= 2, 'yield stays within the old 2–3')
  // the garden by hand (26 Dec 2026): every work can be finished with one finger, and nothing in it touches the plant
  { const W = await s.ssrLoadModule('/src/components/activity/GardenHand.jsx'); ok(Object.keys(G.CARE).every((k) => W.WORK[k]) && W.WORK.plant && W.WORK.harvest, 'every care has a work of its own')
    for (const k of Object.keys(W.WORK)) { const q = W.freshWork(k); let done = null, c = 0; while (!done && c++ < 40) { const L = c % 2 ? [0, 1] : [1, 0], ev = []; if (k === 'pest') { const b = q.bugs.find((z) => !z.got); ev.push(...W.workTap(q, b?.x ?? 0.5, 0.4, true), ...W.workTap(q, 0.5, 0.4, false)) } else { const a = k === 'shade' ? 0.06 : k === 'sun' ? 0.5 : L[0], b = k === 'shade' ? 0.5 : k === 'sun' ? 1.1 : L[1]; ev.push(...W.workTap(q, a, 0.4, true)); let was = a; for (let i = 0; i <= 30; i++) { const u = a + ((b - a) * i) / 30; ev.push(...W.workAt(q, u, 0.4, true, 0.05, was)); was = u } ev.push(...W.workTap(q, b, 0.4, false)) } done = ev.find((e) => e.k === 'done') } ok(done && c <= 8, `${k}: done after ${c} strokes`) }
    { const q = W.freshWork('harvest'); W.workTap(q, 0, 0, true); const e = W.workAt(q, 1, 0, true, 0.016, 0); ok(e.filter((z) => z.k === 'cut').length === 7 && e.at(-1).perfect, 'one fast sweep cuts the whole row') } }
} finally { await s.close() }
console.log(`check-act-garden: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
