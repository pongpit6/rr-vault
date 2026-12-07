// Weekly features: town policy, merchant requests, route buff (weekly.js). Fixtures only. Run: node tests/check-weekly.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const W = await s.ssrLoadModule('/src/lib/weekly.js'), T = await s.ssrLoadModule('/src/lib/town.js'), D = await s.ssrLoadModule('/src/lib/farmData.js')
  // every policy has a cost (no free lunch) and a gain
  for (const p of W.POLICIES) ok((p.income < 0 || p.happy < 0) && (p.income > 0 || p.happy > 0 || p.raid > 0 || p.xp > 0), `policy ${p.id} has a gain and a cost`)
  const wk = T.weekKey()
  ok(W.policyNow({ policy: { week: wk, id: 'trade' } }, wk)?.id === 'trade' && !W.policyNow({ policy: { week: '2000-01-03', id: 'trade' } }, wk), 'policy only counts in its own week')
  const base = { town: { hall: 1 }, farm: {} }, t0 = T.computeTown(base)
  const t1 = T.computeTown({ ...base, town: { hall: 1, policy: { week: wk, id: 'fest' } } })
  ok(t1.happyRaw - t0.happyRaw === 6, `festival policy happiness +6 (${t1.happyRaw - t0.happyRaw})`)
  // merchant requests: same for everyone in a week, 30/20/15, +20%, never a rare material or shard asked
  const a = W.merchantRequests('2026-12-07', D.MAPS.slice(0, 3)), b = W.merchantRequests('2026-12-07', D.MAPS.slice(0, 3))
  ok(JSON.stringify(a) === JSON.stringify(b) && a.length === 3, 'requests are the same on every device')
  ok(a.map((r) => r.qty).join() === '30,20,15', 'quota 30/20/15')
  ok(a.every((r) => !['shard', 'star', 'page', 'ink', 'mcrystal', 'crystal'].includes(r.k)), 'never asks for rare materials')
  ok(a[1].k.startsWith('t:') && D.MAPS.slice(0, 3).some((m) => m.mons.some((x) => 't:' + x.id === a[1].k)), 'trophy request comes from an open map')
  for (const r of a) { const unit = r.k.startsWith('t:') ? D.trophyPrice(D.MON_BY_ID[r.k.slice(2)]) : D.MATS[r.k].price; ok(r.fiat === Math.ceil(r.qty * unit * 1.2), `request pays sale price +20% (${r.k})`) }
  ok(!W.merchantRequests('2026-12-07').some((r) => Object.keys(r.bonus).some((k) => k === 'shard' || k === 'star')), 'bonus never gold shards or stars')
  // across 52 weeks: requests vary, route covers several maps
  const routes = new Set(Array.from({ length: 52 }, (_, i) => W.routeOfWeek(`w${i}`)))
  ok(routes.size >= 5, `route buff visits many maps (${routes.size})`)
  ok(W.ROUTE_XP === 10, 'route EXP +10%')
} finally { await s.close() }
console.log(`check-weekly: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
