// Merchant Tycoon V3 checks: 12 buyers, 6 scenarios, V2 negotiation fixture, caps (100/week premium, 1.15×/sale),
// shop fill/qty rules, tracks, and a 1,000-week simulator (premium never above 100 a week).
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const T = await s.ssrLoadModule('/src/lib/activities/tycoon.js')
  ok(T.BUYER_IDS.length === 12 && Object.keys(T.SCENARIOS).length === 6, '12 buyers, 6 scenarios')
  { const seen = new Set(), bs = new Set(); for (let d = 0; d < 400; d++) { const m = T.marketOf(`d${d}`); seen.add(m.scenario); m.buyers.forEach((b) => bs.add(b.id)); ok(m.buyers.length === 3 && new Set(m.buyers.map((b) => b.id)).size === 3, `day ${d}: 3 distinct buyers`) } ok(seen.size === 6 && bs.size === 12, 'all scenarios and buyers appear') }
  ok(JSON.stringify(T.marketOf('2026-12-14')) === JSON.stringify(T.marketOf('2026-12-14')), 'market stable for the day')
  { const m = T.marketOf('x'); ok(Object.values(m.demand).every((v) => [0.85, 0.9, 1, 1.1].includes(v)), 'demand levels') }
  // fixture: B=10 qty5 high → ref55, noble willing 63; ask 58 clamps to 57 → accepted; premium remaining 7 → 57, remaining 3 → 53
  { let d = T.startDeal({ buyer: 'noble', B: 10, qty: 5, demand: 1.1 }); ok(d.reference === 55 && d.willing === 63 && d.maxAsk === 57, `noble fixture ref/willing/max (${d.reference}/${d.willing}/${d.maxAsk})`)
    d = T.act(d, 'offer', 58); ok(d.status === 'accepted' && d.ask === 57, 'ask 58 clamps to 57 and is accepted')
    ok(T.capPayout(57, 50, 93).pay === 57 && T.capPayout(57, 50, 97).pay === 53, 'weekly premium cap (remaining 7 → 57, remaining 3 → 53)')
    ok(T.capPayout(45, 50, 100).pay === 45, 'below the normal route is never inflated') }
  { let d = T.startDeal({ buyer: 'adventurer', B: 10, qty: 5, demand: 1 }); const w0 = d.willing; d = T.act(d, 'offer', d.maxAsk); ok(d.status === 'open' && d.patience === 2 && d.counter != null && d.counter <= w0, 'rejection costs patience and shows a counter at or below the budget')
    d = T.act(d, 'acceptCounter'); ok(d.status === 'accepted', 'accept counter') }
  { let d = T.startDeal({ buyer: 'collector', B: 10, qty: 2, demand: 1 }); ok(T.act(d, 'bundle') === null, 'bundle needs ≥3 pieces'); d = T.act(d, 'explain'); ok(d.interest === 1 && d.willing > T.startDeal({ buyer: 'collector', B: 10, qty: 2, demand: 1 }).willing, 'explain raises willingness (quality affinity)') }
  { let d = T.startDeal({ buyer: 'collector', B: 10, qty: 3, demand: 1 }); d = T.act(d, 'explain'); d = T.act(d, 'explain'); ok(d.status === 'failed', 'patience 0 ends the deal'); }
  { let d = T.startDeal({ buyer: 'traveler', B: 10, qty: 5, demand: 1 }); d = T.act(d, 'walkAway'); ok(d.status === 'walked', 'walk away') }
  { const d = T.startDeal({ buyer: 'noble', B: 10, qty: 5, demand: 1.1 }); ok(d.exact === null && d.range[1] - d.range[0] >= 2 && d.willing >= d.range[0] && d.willing < d.range[1], 'only a range of the budget is shown at rank 0')
    const d5 = T.startDeal({ buyer: 'noble', B: 10, qty: 5, demand: 1.1, tr: { market: 5 } }); ok(d5.exact === d5.willing, 'rank 5 reveals the exact budget') }
  { const P = T.paramsOf({ negotiation: 5, trust: 5, market: 2, shop: 5, relationships: 5 }); ok(P.rounds === 5 && P.trust === 2 && P.rangeStep === 0.025 && P.slots === 6 && P.relNeed === 6, 'track values')
    const d = T.startDeal({ buyer: 'adventurer', B: 10, qty: 5, demand: 1, tr: { trust: 5 }, rel: 99 }); ok(d.patience === 5, 'patience never above base + 2') }
  // multi-item deals (up to 3 kinds): priced on the summed normal value
  { const d = T.startDeal({ buyer: 'wholesaler', demand: 1, lines: [{ k: 't:a', qty: 2, B: 10 }, { k: 't:b', qty: 3, B: 20 }] })
    ok(d.qty === 5 && Math.abs(d.base - 80) < 1e-9 && d.maxAsk === Math.floor(80 * 1.15) && d.lines.length === 2, `multi-item base = Σ B×qty (${d.base})`)
    const e = T.act(d, 'bundle'); ok(e && e.interest === 1, 'bundle works on a multi-item deal of ≥3 pieces')
    ok(T.capPayout(d.maxAsk, Math.floor(d.base), 0).pay <= Math.floor(80 * 1.15), 'multi-item sale still capped at 1.15×') }
  // shop
  { const m = { ...T.marketOf('z'), demand: { normal: 1, elite: 1.1, boss: 0.9 }, fillBonus: 0, premiumFill: 0 }
    const r = T.shopSettle('z', m, [{ k: 't:a', qty: 10, mode: 'quick', tag: 'normal', B: 10 }, { k: 't:b', qty: 10, mode: 'fair', tag: 'normal', B: 10 }])
    ok(r[0].sold === 10 && r[0].unit === 9, 'quick sells everything at 0.95')
    ok(r[1].sold >= 7 && r[1].sold <= 9 && r[1].unit === 10 && r[1].proposed === r[1].sold * 10, `fair normal sells ~85% at floor(10.5)=10 (${r[1].sold})`)
    const p = T.shopPreview(m, { qty: 10, mode: 'fair', tag: 'normal', B: 10 }); ok(p.lo === 7 && p.hi === 9, 'preview gives the range, not the jitter') }
  /* ---- 1,000 simulated weeks ---- */
  const strat = { optimal: (d) => (d.counter != null && d.counter >= d.minAsk ? ['acceptCounter'] : d.qty >= 3 && BUY(d).aff === 'bundle' ? ['bundle'] : BUY(d).aff === 'quality' ? ['explain'] : ['offer']), quick: () => ['offer'], random: (d, r) => [['offer', 'explain', 'discount', 'acceptCounter'][Math.floor(r() * 4)]] }
  const BUY = (d) => T.BUYERS[d.buyer]
  const rng = (k) => { let x = (k * 2654435761) >>> 0; return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296 }
  const out = {}
  for (const lv of [0, 5, 10]) for (const inv of ['low', 'high']) for (const st of Object.keys(strat)) {
    let maxPrem = 0, totalPrem = 0, sales = 0, gross = 0
    for (let w = 0; w < 1000; w++) {
      let prem = 0; const r = rng(w * 7 + lv)
      for (let day = 0; day < 7; day++) {
        const m = T.marketOf(`w${w}d${day}`), B = 8 + (w % 13), b = m.buyers[0], qty = Math.min(T.BUYERS[b.id].cap, inv === 'low' ? 2 : 10)
        let d = T.startDeal({ buyer: b.id, B, qty, demand: m.demand[b.tag] })
        d.ask = st === 'optimal' ? d.maxAsk : d.ask
        for (let i = 0; i < 6 && d.status === 'open'; i++) { const [a] = strat[st](d, r); d = T.act(d, a, a === 'offer' ? (st === 'optimal' ? Math.max(d.minAsk, Math.min(d.maxAsk, d.range[0])) : d.ask) : d.ask) || T.act(d, 'offer', d.ask) }
        if (d.status === 'accepted') { const c = T.capPayout(d.ask, d.base, prem); prem += c.premium; gross += c.pay; sales++ }
        if (lv >= 10) { const sl = T.shopSettle(`w${w}d${day}`, m, [{ k: 't:x', qty: inv === 'low' ? 3 : 20, mode: st === 'quick' ? 'quick' : 'premium', tag: 'boss', B }]); for (const x of sl) { const c = T.capPayout(x.proposed, x.base, prem); prem += c.premium; gross += c.pay } }
      }
      maxPrem = Math.max(maxPrem, prem); totalPrem += prem
    }
    out[`lv${lv}:${inv}:${st}`] = { maxPremiumWeek: maxPrem, avgPremiumWeek: +(totalPrem / 1000).toFixed(1), salesPerWeek: +(sales / 1000).toFixed(2) }
    ok(maxPrem <= T.PREMIUM_WEEK, `lv${lv} ${inv} ${st}: premium never above 100 a week (${maxPrem})`)
  }
  console.log('sim', JSON.stringify(out['lv10:high:optimal']), JSON.stringify(out['lv0:low:random']))
  if (!process.env.NOWRITE) writeFileSync('docs/activities-v3/sim-merchant.json', JSON.stringify({ method: '1,000 seeded weeks per level × inventory × strategy; negotiation daily + Lv10 shop daily; shared 100/week premium cap', out }, null, 1))
} finally { await s.close() }
console.log(`check-act-merchant: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
