// Mission board, garden, tickets and exchange (missions.js). Fixtures only. Run: node tests/check-missions.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const M = await s.ssrLoadModule('/src/lib/missions.js')
  // tickets: weekly cap across all sources
  let t = {}; const w = '2026-12-07'
  for (let i = 0; i < 10; i++) t = M.addTickets(t, 5, w).tickets
  ok(t.got === 30 && t.bal === 30, `cap 30 a week (${t.got})`)
  const nw = M.addTickets({ ...t, bal: 12 }, 5, '2026-12-14'); ok(nw.tickets.got === 5 && nw.tickets.bal === 17, 'new week resets the cap, balance stays')
  // missions: durations by plan, seeded results, events, safe default
  const mk = (kind, plan, id, fit = false) => ({ id, kind, plan, startAt: 0, fit, days: M.startDays(kind, plan, id, fit), answers: {} })
  const stats = {}
  for (const kind of Object.keys(M.KINDS)) for (const plan of ['safe', 'bal', 'risk']) {
    let mats = 0, tk = 0, failed = 0, days = 0, rare = 0; const N = 4000
    for (let i = 0; i < N; i++) { const ms = mk(kind, plan, `${kind}_${i}`); const r = M.resultOf(ms); days += (M.endsAt(ms) - ms.startAt) / M.DAY; mats += Object.values(r.items)[0]; tk += r.tickets; if (r.failed) failed++; if (Object.keys(r.items).length > 1) rare++ }
    stats[`${kind}.${plan}`] = { days: +(days / N).toFixed(2), mats: +(mats / N).toFixed(1), tk: +(tk / N).toFixed(2), fail: +(failed / N).toFixed(2), rare: +(rare / N).toFixed(2), matsPerDay: +(mats / days).toFixed(1), tkPerDay: +(tk / days).toFixed(2) }
  }
  console.table(stats)
  for (const kind of ['forage', 'caravan']) {
    ok(stats[`${kind}.risk`].mats > stats[`${kind}.safe`].mats * 2, `${kind}: risky brings much more`)
    ok(stats[`${kind}.risk`].fail > stats[`${kind}.safe`].fail, `${kind}: risky fails more`)
    ok(stats[`${kind}.risk`].days > stats[`${kind}.safe`].days, `${kind}: risky takes longer`)
  }
  const a = mk('forage', 'risk', 'x1'); ok(JSON.stringify(M.resultOf(a)) === JSON.stringify(M.resultOf(a)), 'results are seeded')
  const fitR = mk('forage', 'risk', 'x2', true); ok(fitR.days <= mk('forage', 'risk', 'x2').days, 'talent shortens the trip')
  // events: day k opens after k days; unanswered = safe answer
  const ev = mk('caravan', 'risk', 'c1'); ok(M.openEvents(ev, 0).length === 0 && M.openEvents(ev, 2.1 * M.DAY).length === 2, 'events open day by day')
  const alt = { ...ev, answers: { 1: 'b', 2: 'b', 3: 'b', 4: 'b' } }
  ok(M.resultOf(alt).fail > M.resultOf(ev).fail, 'bold answers raise the risk')
  // the planned end never shows a failure in advance
  ok(M.plannedEnd(ev) === M.plannedEnd({ ...ev }) && M.plannedEnd(ev) <= M.endsAt(ev), 'planned end hides a late return')
  // exchange: GOLD once a month, FIAT is small, chest has no GOLD
  ok(M.EXCHANGE_BY_ID.gold.cost === 60 && M.EXCHANGE_BY_ID.gold.limit.per === 'month', 'GOLD 60 tickets, once a month')
  ok(M.EXCHANGE_BY_ID.fiat.give.fiat / M.EXCHANGE_BY_ID.fiat.cost === 10, '10 FIAT per ticket')
  ok(M.CHEST.every((c) => !c.give.gold) && Math.abs(M.CHEST.reduce((t, c) => t + c.p, 0) - 1) < 1e-9, 'chest odds sum to 1, no GOLD')
  const ev2 = M.CHEST.reduce((t, c) => t + c.p * (c.give.fiat || 0), 0); ok(ev2 < 100, `chest FIAT EV ${ev2} below the plain exchange`)
  let gotPage = 0; for (let i = 0; i < 10000; i++) if (M.chestRoll('s' + i).give.items?.page) gotPage++; ok(Math.abs(gotPage / 10000 - 0.08) < 0.01, 'chest rolls follow the odds')
} finally { await s.close() }
console.log(`check-missions: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
