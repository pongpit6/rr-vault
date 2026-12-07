// Economy V2 step 2: town services. Fixtures only, never production data. Run: node tests/check-services.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const S = await s.ssrLoadModule('/src/lib/services.js'), D = await s.ssrLoadModule('/src/lib/farmData.js'), P = await s.ssrLoadModule('/src/lib/power.js'), T = await s.ssrLoadModule('/src/lib/town.js')
  const today = '2026-12-07'
  // training: 7 Bangkok days counting today, then gone
  const f = { train: { stat: 'str', adv: false, from: today, until: '2026-12-13' } }
  ok(S.econFx(f, '2026-12-13').econPower === 3 && S.econFx(f, '2026-12-14').econPower === 0, 'training lasts 7 days')
  ok(S.econFx({ train: { stat: 'wis', adv: true, until: today } }, today).econMana === 3, 'advanced WIS mana +3')
  // every subject stays inside the shared cap even at advanced level
  for (const [k, t] of Object.entries(S.TRAIN)) { const fx = S.econFx({ train: { stat: k, adv: true, until: today } }, today); const cap = { power: 'power', win: 'win', fast: 'kind', proc: 'proc', mat: 'mat', mana: 'mana' }[t.key]; ok(fx.econRaw[t.key] <= S.V2_CAP[cap], `${k} inside the cap`) }
  // the fight engine reads it: power % and fast-monster points
  const mon = D.MON_BY_ID.wolf, slime = D.MON_BY_ID.slime_g
  const p0 = P.powerParts({ level: 20, gear: [], party: [], skills: {}, traces: {}, fx: {} }), p1 = P.powerParts({ level: 20, gear: [], party: [], skills: {}, traces: {}, fx: { econPower: 3 } })
  ok(p1.pctBy.econ === 3 && p1.power > p0.power, `power sheet shows the training (${p0.power} → ${p1.power})`)
  ok(P.winParts(100, mon, { econFast: 3 }).ptsBy.econ === 3 && P.winParts(100, slime, { econFast: 3 }).ptsBy.econ === 0, 'DEX training only against fast monsters')
  // scribe: weekly limit, never profitable to resell
  const wk = '2026-12-07'
  ok(S.scribeLeft({}, 'page', wk) === 4 && S.scribeLeft({ scribe: { week: wk, n: { page: 4 } } }, 'page', wk) === 0 && S.scribeLeft({ scribe: { week: '2026-11-30', n: { page: 4 } } }, 'page', wk) === 4, 'weekly limit resets each week')
  for (const r of S.SCRIBE) { const inputs = Object.entries(r.need).reduce((t, [k, v]) => t + D.MATS[k].price * v, 0); ok(r.fiat + inputs > D.MATS[r.id].price, `${r.id}: making and selling never pays (${r.fiat}+${inputs} > ${D.MATS[r.id].price})`) }
  ok(S.SCRIBE.every((r) => !['star', 'shard', 'mcrystal', 'page'].some((k) => r.need[k])), 'no rare item used as a common ingredient')
  // expedition: common materials only, never crystal/ink/page/star/shard
  ok(!['crystal', 'ink', 'page', 'star', 'shard', 'mcrystal'].some((k) => S.EXPEDITION_MATS.includes(k)), 'expeditions bring common materials only')
  ok(S.EXPEDITION.qty * 3 < S.EXPEDITION.fiat, 'an expedition costs more than its materials sell for (no FIAT loop)')
  // events: the bigger one counts, never both
  const town = { events: { party: { until: '2026-12-10' }, festival: { until: '2026-12-30' } } }
  ok(S.eventHappy(town, today).happy === 15 && S.eventHappy(town, '2026-12-31') === null, 'events do not stack and expire')
  const t0 = T.computeTown({ town: {} }), t1 = T.computeTown({ town: { events: { party: { until: '2999-01-01' } } } })
  ok(t1.happyRaw - t0.happyRaw === 10, 'celebration adds happiness in the town')
  // one-year sink at full use (who buys everything every time): FIAT only, no GOLD, small next to a full player's ~1,800 FIAT/day
  const year = 52 * S.TRAIN_PRICE.adv + 52 * (4 * 100 + 6 * 200) + 52 * S.EXPEDITION.fiat + 12 * S.EVENTS.festival.fiat
  ok(year < 1800 * 365 * 0.25, `full yearly use ${year} FIAT is under a quarter of a full player's income`)
} finally { await s.close() }
console.log(`${n - fails}/${n} services checks passed`)
process.exit(fails ? 1 : 0)
