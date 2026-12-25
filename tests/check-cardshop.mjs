// The Sunday card merchant: 5 different cards, only from maps he can enter, about 15% a slot for one he lacks, and Sundays that do not repeat each other.
import { createServer } from 'vite'
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const C = await vite.ssrLoadModule('/src/lib/cards.js'), { MAPS } = await vite.ssrLoadModule('/src/lib/farmData.js')
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m) } }
const suns = [...Array(2000)].map((_, i) => new Date(Date.parse('2026-12-27') + i * 7 * 864e5).toISOString().slice(0, 10))
for (const k of [1, 4, MAPS.length]) {
  const open = MAPS.slice(0, k), ids = new Set(open.flatMap((m) => m.mons.map((x) => x.id))), cards = {}
  for (const m of open) m.mons.filter((_, i) => i % 2 === 0).forEach((x) => { cards[x.id] = 2 })
  // cards he owns from a map that is closed must not come either
  for (const m of MAPS.slice(k)) cards[m.mons[0].id] = 3
  let fresh = 0, any = 0, same = 0, last = -1, run = 0, longest = 0
  for (const d of suns) {
    const l = C.shopCards(d, open, { cards }), f = l.filter((c) => c.fresh).length
    if (l.length !== 5 || new Set(l.map((c) => c.id + c.glow)).size !== 5 || !l.every((c) => ids.has(c.id))) { ok(false, `${k} maps, ${d}: five different cards from open maps`); break }
    if (JSON.stringify(C.shopCards(d, open, { cards })) !== JSON.stringify(l)) { ok(false, 'the same on every device'); break }
    fresh += f; any += f > 0; same += last === f > 0; run = f ? 0 : run + 1; longest = Math.max(longest, run); last = f > 0
  }
  const p = any / suns.length, rate = fresh / suns.length / 5
  ok(true, 'stock'); ok(Math.abs(rate - C.SHOP_NEW) < 0.03, `${k} maps: ${(rate * 100).toFixed(1)}% a slot is new`); ok(p > 0.5 && p < (k === 1 ? 0.72 : 0.62), // one map: few cards to level, so the rest of the five is new
     `${k} maps: ${(p * 100).toFixed(0)}% of Sundays bring a new one`)
  ok(Math.abs(same / suns.length - (p * p + (1 - p) ** 2)) < 0.05, `${k} maps: a Sunday does not follow the one before`); ok(longest < 16, `${k} maps: longest wait ${longest} Sundays`)
  console.log(`${k} maps: new ${(rate * 100).toFixed(1)}% a slot, ${(p * 100).toFixed(0)}% of Sundays, longest wait ${longest}`)
}
ok(C.shopCards('2026-12-27', MAPS.slice(0, 1), {}).length === 5, 'an empty album still gets five')
await vite.close(); console.log(`${n - bad}/${n} checks passed`); process.exit(bad ? 1 : 0)
