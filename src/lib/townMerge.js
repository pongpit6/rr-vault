/**
 * The plots of the town on two devices that built apart. Each plot counts by itself, so a house here and a farm there both stand and are both paid; on the same plot the newer
 * device is right, and only what stands is paid. A plot remembers what it cost (f FIAT, g GOLD, all levels together), the log of the town what a demolition gave (r).
 * The money of the plots is taken out of both copies before anything else is merged and put on again once, so it is never mixed up with a sale, a reward or an equal sum
 * elsewhere (gameMerge.js counts equal changes once). Pure.
 */
import { BUILDINGS } from './town'
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), num = (v) => +v || 0
export function plotMoney(base, l, r) {
  const B = base?.town?.plots || [], a = l?.town?.plots, b = r?.town?.plots; if (!Array.isArray(a) || !Array.isArray(b)) return null
  const old = new Set((base?.town?.log || []).map((x) => JSON.stringify(x))), N = Math.max(a.length, b.length, B.length)
  /** what a device has paid for a plot since the shared copy: [FIAT, GOLD], less than nothing when it was pulled down */
  const paid = (d, i) => { const w = B[i] ?? null, x = d.town.plots[i] ?? null; if (same(w, x)) return [0, 0]; const o = w && x && w.type === x.type && w.at === x.at ? w : null, back = o ? 0 : (d.town.log || []).filter((q) => q.i === i && q.lv === 0 && q.r && !old.has(JSON.stringify(q))).reduce((s, q) => s + num(q.r), 0); return [(x ? Math.max(0, num(x.f) - num(o?.f)) : 0) - back, x ? Math.max(0, num(x.g) - num(o?.g)) : 0] }
  const P = [l, r].map((d) => Array.from({ length: N }, (_, i) => paid(d, i))), bare = (d, p) => { const f = p.reduce((s, q) => s + q[0], 0), g = p.reduce((s, q) => s + q[1], 0); return f || g ? { ...d, fiat: num(d.fiat) + f, gold: num(d.gold) + g } : d }
  return {
    l: bare(l, P[0]), r: bare(r, P[1]),
    /** the plots of both, and their price */
    settle(out, localNewer) {
      if (!out?.town) return out; let cost = []; const plots = Array.from({ length: N }, (_, i) => { const w = B[i] ?? null, x = a[i] ?? null, y = b[i] ?? null, mine = same(x, y) || same(w, y) || (!same(w, x) && localNewer); cost[i] = mine ? P[0][i] : P[1][i]; return mine ? x : y })
      // never more of a kind than there may be: the last ones that came go again
      for (const [type, T] of Object.entries(BUILDINGS)) { let n = plots.filter((p) => p?.type === type).length; for (const [, i] of plots.map((p, i) => [p, i]).filter(([p, i]) => p?.type === type && B[i]?.at !== p.at && num(p.f) + num(p.g) > 0).sort((p, q) => String(q[0].at).localeCompare(String(p[0].at)))) if (n > T.max) { plots[i] = null; cost[i] = [0, 0]; n-- } }
      const f = cost.reduce((s, q) => s + q[0], 0), g = cost.reduce((s, q) => s + q[1], 0); return { ...out, town: { ...out.town, plots }, ...(f ? { fiat: num(out.fiat) - f } : {}), ...(g ? { gold: num(out.gold) - g } : {}) }
    },
  }
}
