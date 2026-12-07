// Game ledger (Economy V2 step 1). Fixtures only, never production data. Run: node tests/check-econ.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const L = await s.ssrLoadModule('/src/lib/gameLedger.js'), T = await s.ssrLoadModule('/src/lib/town.js'), M = await s.ssrLoadModule('/src/lib/gameMerge.js')
  // every entry gets an id and a category; old entries fold into the month archive without losing totals
  let d = {}
  const t0 = Date.parse('2026-10-01T05:00:00Z')
  for (let i = 0; i < L.ECON_KEEP + 50; i++) { const r = L.addEcon(d, { icon: i % 2 ? '🛒' : '🧺', text: 'x', fiat: i % 2 ? -10 : 30 }, new Date(t0 + i * 36e5).toISOString()); d = { ...d, ...r } }
  ok(d.econLog.length === L.ECON_KEEP, `detail kept to ${L.ECON_KEEP} (${d.econLog.length})`)
  ok(d.econLog.every((e) => e.id) && new Set(d.econLog.map((e) => e.id)).size === d.econLog.length, 'every entry has its own id')
  const months = L.econMonths(d)
  let inSum = 0, outSum = 0
  for (const m of months) { const x = L.econMonth(d, m); inSum += x.fiatIn; outSum += x.fiatOut }
  const N = L.ECON_KEEP + 50
  ok(inSum === Math.ceil(N / 2) * 30 && outSum === Math.floor(N / 2) * 10, `no FIAT lost when detail rolls off (in ${inSum}, out ${outSum})`)
  const oct = L.econMonth(d, '2026-10')
  ok(oct.byCat.town.fiat > 0 && oct.byCat.shop.fiat < 0, 'categories from icons')
  // shortfall: an undone earning after spending shows 0 but keeps what is owed
  const days = new Map([['2026-12-01', 1]])
  const w = T.computeWallet({ days, txns: [], data: { fiat: -500 }, today: '2026-12-07' })
  ok(w.fiat === 0 && w.owedFiat === 490, `shortfall kept as owed (${w.fiat}, ${w.owedFiat})`)
  const w2 = T.computeWallet({ days: new Map([['2026-12-01', 5], ['2026-12-02', 5]]), txns: [], data: { fiat: -60 }, today: '2026-12-07' })
  ok(w2.fiat === 40 && w2.owedFiat === 0, 'later earnings pay the shortfall back by themselves')
  // two devices each add ledger entries: both are kept
  const base = { econLog: [{ id: 'a', at: '2026-12-01T00:00:00Z', fiat: 5 }] }
  const l = { econLog: [...base.econLog, { id: 'b', at: '2026-12-02T00:00:00Z', fiat: -3 }], fiat: -3 }
  const r = { econLog: [...base.econLog, { id: 'c', at: '2026-12-02T01:00:00Z', fiat: 7 }], fiat: 7 }
  const m = M.mergeGame3({ ...base, fiat: 0 }, { data: l, rev: 2 }, { data: r, rev: 3 }).data
  ok(m.econLog.map((e) => e.id).join() === 'a,b,c' && m.fiat === 4, `ledger entries from both devices kept (${m.econLog.map((e) => e.id)}, fiat ${m.fiat})`)
} finally { await s.close() }
console.log(`${n - fails}/${n} game-ledger checks passed`)
process.exit(fails ? 1 : 0)
