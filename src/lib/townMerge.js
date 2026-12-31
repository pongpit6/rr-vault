/**
 * The plots of the town on two devices that built apart. Each plot counts by itself, so a house here and a farm there both stand; on the same plot the newer device is right,
 * and what the other one had paid for it comes back. A plot remembers what it cost (f FIAT, g GOLD, all levels together). Pure.
 */
import { BUILDINGS } from './town'
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), num = (v) => +v || 0
export function mergePlots(base, l, r, out, localNewer) {
  const B = base?.town?.plots || [], a = l?.town?.plots, b = r?.town?.plots; if (!Array.isArray(a) || !Array.isArray(b) || same(a, b) || !out?.town) return out
  let fiat = 0, gold = 0; const back = (x, was) => { if (!x) return; const o = was && was.type === x.type && was.at === x.at ? was : null; fiat += Math.max(0, num(x.f) - num(o?.f)); gold += Math.max(0, num(x.g) - num(o?.g)) }
  const plots = Array.from({ length: Math.max(a.length, b.length) }, (_, i) => { const w = B[i] ?? null, x = a[i] ?? null, y = b[i] ?? null; if (same(x, y) || same(w, y)) return x; if (same(w, x)) return y; const [keep, lose] = localNewer ? [x, y] : [y, x]; back(lose, w); return keep })
  // never more of a kind than there may be: the last ones that came go again
  for (const [type, T] of Object.entries(BUILDINGS)) { const mine = plots.map((p, i) => [p, i]).filter(([p, i]) => p?.type === type && B[i]?.at !== p.at).sort((p, q) => String(q[0].at).localeCompare(String(p[0].at))); let n = plots.filter((p) => p?.type === type).length; for (const [p, i] of mine) if (n > T.max) { back(p, null); plots[i] = null; n-- } }
  // the same sum gone on both sides was counted once already (gameMerge.js)
  if (same(l.fiat, r.fiat)) fiat = 0; if (same(l.gold, r.gold)) gold = 0
  if (same(plots, out.town.plots) && !fiat && !gold) return out
  return { ...out, town: { ...out.town, plots }, ...(fiat ? { fiat: num(out.fiat) + fiat } : {}), ...(gold ? { gold: num(out.gold) + gold } : {}) }
}
