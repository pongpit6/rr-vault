/**
 * The plots of the town on two devices that built apart. Every building has a number of its own and one account: what it cost (f FIAT, g GOLD, all levels together) stays on
 * the plot while it stands; when it is pulled down the account is closed and kept in town.gone (f, g, r = what came back, x = when), so the same building can never give
 * its stones back twice, and a house built and pulled down in one afternoon is still paid for. Two houses on one plot: the later one stands, the other was never built
 * (v) and costs nothing. A closed account beats an open one: pulled down here and raised there = pulled down, and the raising is not charged.
 * The accounts are taken out of all three copies before anything else is merged and put on again once, so they are never mixed up with a sale, a reward or an equal sum
 * elsewhere (gameMerge.js counts equal changes once). Nothing here asks which device is newer, so the order of the meetings does not matter. Pure.
 */
import { BUILDINGS } from './town'
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null), num = (v) => +v || 0
/** the number of a building; the ones from before had none: plot, kind and time say it */
export const bidOf = (p, i) => p.u || `${i}:${p.type}:${p.at || ''}`
/** the account is closed: what goes into town.gone when plot i is pulled down */
export const goneWith = (town, p, i, r, x) => ({ ...(town.gone || {}), [bidOf(p, i)]: { f: num(p.f), g: num(p.g), r: num(r), x } })
const later = (p, q) => String(p.x || '').localeCompare(String(q.x || '')) || num(p.f) - num(q.f) || num(p.r) - num(q.r)
const close = (p, q) => (!p ? q : !q ? p : p.v ? q : q.v ? p : later(p, q) >= 0 ? p : q)
/** what all houses of a copy have cost. The app of PR #154 may leave a house standing that is closed as well: that one is paid as it stands */
const sum = (plots, gone, k) => { const stand = new Set(plots.map((p, i) => p && bidOf(p, i))); return plots.reduce((s, p) => s + num(p?.[k]), 0) + Object.entries(gone).reduce((s, [id, q]) => s + (q.v || stand.has(id) ? 0 : num(q[k]) - (k === 'f' ? num(q.r) : 0)), 0) }
const logKey = (q) => q.b || JSON.stringify(q)
export function plotMoney(base, l, r) {
  const B = base?.town?.plots || [], a = l?.town?.plots, b = r?.town?.plots; if (!Array.isArray(a) || !Array.isArray(b)) return null
  const old = new Set((base?.town?.log || []).map(logKey)), N = Math.max(a.length, b.length, B.length)
  /** the closed accounts of a copy. An app from before #155 only wrote the stones into the log: its account is closed here */
  const goneOf = (d) => {
    const out = { ...(d.town.gone || {}) }, stand = new Set(d.town.plots.map((p, i) => p && bidOf(p, i)))
    for (const q of d.town.log || []) { if (q.lv !== 0 || !q.r || q.b || old.has(logKey(q))) continue; const w = B[q.i], id = w && bidOf(w, q.i), own = id && !stand.has(id); if (own && out[id] && (out[id].x || '') === (q.at || '')) continue; const k = own && !out[id] ? id : `old:${q.i}:${q.at || ''}`; out[k] ??= { f: k === id ? num(w.f) : 0, g: k === id ? num(w.g) : 0, r: num(q.r), x: q.at || '' } }
    return out
  }
  const [G0, Gl, Gr] = [base?.town ? base.town.gone || {} : {}, goneOf(l), goneOf(r)]
  const bare = (d, plots, gone) => { const f = sum(plots, gone, 'f'), g = sum(plots, gone, 'g'); return f || g ? { ...d, fiat: num(d.fiat) + f, gold: num(d.gold) + g } : d }
  return {
    b: base && bare(base, B, G0), l: bare(l, a, Gl), r: bare(r, b, Gr),
    /** the plots of both, and their price */
    settle(out) {
      if (!out?.town) return out; const gone = {}; for (const G of [G0, Gl, Gr]) for (const [k, q] of Object.entries(G)) gone[k] = close(gone[k], q)
      const lost = (p, i) => { const k = bidOf(p, i); if (!gone[k]) gone[k] = { v: 1 } }
      const plots = Array.from({ length: N }, (_, i) => {
        const [x, y] = [a[i], b[i]].map((p) => (p && !gone[bidOf(p, i)] ? p : null)); if (!x || !y) { const p = x || y; return p && B[i] && same(p, B[i]) && !(x ? b : a)[i] ? null : p } // gone on one device without an account: a very old app
        if (bidOf(x, i) === bidOf(y, i)) return (num(x.lv) - num(y.lv) || num(x.f) - num(y.f) || String(x.up || '').localeCompare(String(y.up || ''))) >= 0 ? x : y
        const win = (String(x.at || '').localeCompare(String(y.at || '')) || bidOf(x, i).localeCompare(bidOf(y, i))) >= 0 ? x : y; lost(win === x ? y : x, i); return win
      })
      // never more of a kind than there may be: the last ones that came go again
      for (const [type, T] of Object.entries(BUILDINGS)) { let n = plots.filter((p) => p?.type === type).length; for (const [p, i] of plots.map((p, i) => [p, i]).filter(([p, i]) => p?.type === type && !(B[i] && bidOf(B[i], i) === bidOf(p, i)) && num(p.f) + num(p.g) > 0).sort((p, q) => String(q[0].at).localeCompare(String(p[0].at)) || bidOf(...q).localeCompare(bidOf(...p)))) if (n > T.max) { lost(p, i); plots[i] = null; n-- } }
      const f = sum(plots, gone, 'f'), g = sum(plots, gone, 'g'), log = [...new Map([...(r.town.log || []), ...(l.town.log || [])].map((q) => [q.b ? `${q.b}:${q.lv}` : JSON.stringify(q), q])).values()].map((q, i) => [q, i]).sort((p, q) => String(p[0].d || '').localeCompare(String(q[0].d || '')) || p[1] - q[1]).map((q) => q[0]).slice(-60)
      return { ...out, town: { ...out.town, plots, ...(Object.keys(gone).length ? { gone } : {}), ...(log.length ? { log } : {}) }, ...(f ? { fiat: num(out.fiat) - f } : {}), ...(g ? { gold: num(out.gold) - g } : {}) }
    },
  }
}
