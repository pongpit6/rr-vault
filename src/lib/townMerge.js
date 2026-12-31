/**
 * The plots of the town on two devices that built apart. Each plot counts by itself, so a house here and a farm there both stand and are both paid; on the same plot the newer
 * device is right, and what the other one had paid for it comes back. A plot remembers what it cost (f FIAT, g GOLD, all levels together), the log of the town what a
 * demolition gave (r). Pure.
 */
import { BUILDINGS } from './town'
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), num = (v) => +v || 0
export function mergePlots(base, l, r, out, localNewer) {
  const B = base?.town?.plots || [], a = l?.town?.plots, b = r?.town?.plots; if (!Array.isArray(a) || !Array.isArray(b) || !out?.town) return out
  const old = (base?.town?.log || []).map((x) => JSON.stringify(x)), razed = (d, i) => (d?.town?.log || []).filter((x) => x.i === i && x.lv === 0 && x.r && !old.includes(JSON.stringify(x))).at(-1) // the demolition of this plot since the shared copy
  let fiat = 0, gold = 0; const spent = (x, w) => { const o = w && x && w.type === x.type && w.at === x.at ? w : null; return x ? [Math.max(0, num(x.f) - num(o?.f)), Math.max(0, num(x.g) - num(o?.g))] : [0, 0] }, put = ([f, g], k) => { fiat += k * f; gold += k * g }
  // the same sum gone on both sides was counted once (gameMerge.js): what the other device paid for its own plots is taken as well
  const oneF = same(l.fiat, r.fiat) && !same(base?.fiat, l.fiat), oneG = same(l.gold, r.gold) && !same(base?.gold, l.gold)
  const plots = Array.from({ length: Math.max(a.length, b.length) }, (_, i) => {
    const w = B[i] ?? null, x = a[i] ?? null, y = b[i] ?? null
    if (same(x, y)) { if (w && !x && !oneF) { const p = razed(l, i), q = razed(r, i); if (p && q) fiat -= Math.min(num(p.r), num(q.r)) } return x } // pulled down twice, paid once
    if (!same(w, y)) { const [f, g] = spent(y, w), z = y ? null : razed(r, i); if (oneF) fiat += (z ? num(z.r) : 0) - f; if (oneG) gold -= g }
    if (same(w, y)) return x; if (same(w, x)) return y
    const [keep, lose, dl] = localNewer ? [x, y, r] : [y, x, l]; if (lose) put(spent(lose, w), 1); else fiat -= num(razed(dl, i)?.r); return keep
  })
  // never more of a kind than there may be, and nothing that both together could not pay: the last ones that came go again
  const mine = () => plots.map((p, i) => [p, i]).filter(([p, i]) => p && B[i]?.at !== p.at && num(p.f) + num(p.g) > 0).sort((p, q) => String(q[0].at).localeCompare(String(p[0].at))), drop = ([p, i]) => { put(spent(p, null), 1); plots[i] = null }
  for (const [type, T] of Object.entries(BUILDINGS)) { let n = plots.filter((p) => p?.type === type).length; for (const q of mine().filter(([p]) => p.type === type)) if (n > T.max) { drop(q); n-- } }
  for (let q = mine()[0]; q && (num(out.fiat) + fiat < 0 || num(out.gold) + gold < 0); q = mine()[0]) drop(q)
  if (same(plots, out.town.plots) && !fiat && !gold) return out
  return { ...out, town: { ...out.town, plots }, ...(fiat ? { fiat: num(out.fiat) + fiat } : {}), ...(gold ? { gold: num(out.gold) + gold } : {}) }
}
