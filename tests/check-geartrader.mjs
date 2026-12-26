// The Sunday gear trader: 2 to 5 different pieces, the number really drawn each Sunday, rarity 62/30/8, only from the given maps, price 130 to 180%.
import { createServer } from 'vite'
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const E = await vite.ssrLoadModule('/src/lib/equip.js'), { MAPS } = await vite.ssrLoadModule('/src/lib/farmData.js')
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m) } }
const suns = [...Array(2000)].map((_, i) => new Date(Date.parse('2026-12-27') + i * 7 * 864e5).toISOString().slice(0, 10))
for (const k of [1, 4, MAPS.length]) {
  const open = MAPS.slice(0, k), ids = new Set(open.map((m) => m.id)), cnt = {}, rar = [0, 0, 0]
  let same = 0, last = 0, run = 0, longest = 0, epic = 0, gap = 0, wait = 0, rules = true, all = 0, lo = 9, hi = 0
  for (const d of suns) {
    const l = E.merchantStock(d, open)
    rules &&= l.length >= 2 && l.length <= 5 && new Set(l.map((x) => x.item.b)).size === l.length && l.every((x) => ids.has(E.EQ_BY_ID[x.item.b].map) && x.item.r <= 2 && !x.item.o.length) && JSON.stringify(E.merchantStock(d, open)) === JSON.stringify(l)
    for (const x of l) { rar[x.item.r]++; all++; const q = x.price / E.valueOf(x.item); lo = Math.min(lo, q); hi = Math.max(hi, q) }
    cnt[l.length] = (cnt[l.length] || 0) + 1; same += l.length === last; run = l.length === last ? run + 1 : 1; longest = Math.max(longest, run); last = l.length
    const e = l.some((x) => x.item.r === 2); epic += e; gap = e ? 0 : gap + 1; wait = Math.max(wait, gap)
  }
  ok(rules, `${k} maps: 2 to 5 different pieces from open maps, at most Epic, the same on every device`)
  for (const c of [2, 3, 4, 5]) ok(Math.abs(cnt[c] / suns.length - 0.25) < 0.04, `${k} maps: ${c} pieces on ${(cnt[c] / 20).toFixed(1)}% of Sundays`)
  ok(Math.abs(same / suns.length - 0.25) < 0.04, `${k} maps: the number repeats on ${(same / 20).toFixed(0)}% of Sundays (chance 25%)`); ok(longest <= 8, `${k} maps: longest run of one number ${longest}`)
  E.MERCHANT_RARITY.forEach((p, i) => ok(Math.abs(rar[i] / all * 100 - p) < 2.5, `${k} maps: rarity ${i} ${(rar[i] / all * 100).toFixed(1)}%`))
  ok(epic / suns.length > 0.21 && epic / suns.length < 0.29, `${k} maps: an Epic on ${(epic / 20).toFixed(0)}% of Sundays`); ok(lo > 1.2 && hi < 1.9, `price ${lo.toFixed(2)} to ${hi.toFixed(2)}`)
  console.log(`${k} maps: numbers ${JSON.stringify(cnt)}, rarity ${rar.map((x) => (x / all * 100).toFixed(1)).join('/')}, repeats ${(same / 20).toFixed(0)}%, longest run ${longest}, Epic ${(epic / 20).toFixed(0)}% of Sundays, longest wait ${wait}`)
}
console.log('next:', suns.slice(0, 14).map((d) => E.merchantStock(d, MAPS).length).join(' '))
ok(E.merchantStock('2026-12-27', []).length === 0, 'no map won, no goods')
await vite.close(); console.log(`${n - bad}/${n} checks passed`); process.exit(bad ? 1 : 0)
