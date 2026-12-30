/**
 * Everything the walking hunt pays or takes is one receipt: { t: when, add: { path in farm: number }, no?: 1 (undone) … }, see settle().
 * A receipt is applied once, by its id (a pack that came back has a new number), so two devices that hunted apart keep both, and the same pack is paid once.
 * mergeWalk() puts both devices together: what the receipts explain is added up from the shared copy, the rest follows the old rules of gameMerge.js.
 * A craft or a gift that the things of both devices together cannot pay is undone as a whole.
 */
import { addCard } from '../cards'
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x), num = (x) => (typeof x === 'number' ? x : 0)
export const KEEP = 260, limit = { keep: KEEP }
/** 'bag.t:wolf' → its value; ids may hold dots nowhere, so a plain split is enough */
export const at = (f, path) => path.split('.').reduce((o, k) => (isObj(o) ? o[k] : undefined), f)
/** a copy of farm with a number put at a path */
export function put(f, path, v) { const [k, ...r] = path.split('.'); return { ...f, [k]: r.length ? put(isObj(f?.[k]) ? f[k] : {}, r.join('.'), v) : v } }
const addTo = (f, path, n) => { const v = num(at(f, path)) + n; return put(f, path, Math.round(v * 1000) / 1000) }
export const paid = (f, id) => !!f.walk?.rc?.[id]
/** newest first out, the rest forgotten */
const trim = (rc) => { const l = Object.entries(rc); return l.length <= limit.keep ? rc : Object.fromEntries(l.sort((a, b) => b[1].t - a[1].t).slice(0, limit.keep)) }
/** EXP by hand gets less the longer the day (owner 30 Dec 2026): kills of the day so far → share */
export const STEPS = [[60, 0.5], [150, 0.25], [Infinity, 0.1]]
export const stepOf = (n) => STEPS.find(([to]) => n < to)[1]
/** EXP and kills of the day of some receipts, one after the other. st = { d, n: kills that day, raw: the rest below 1 }. x = EXP of every monster before the step, w = who gets it */
export function count(st, list) {
  let { d = '', n = 0, raw = 0 } = st; const by = {}, day = {}; let total = 0
  for (const r of list) {
    if (!r.x) continue; if (r.day > d) { d = r.day; n = 0 } let k = r.day === d ? n : r.n0 || 0
    for (const e of r.x) { raw += e * stepOf(k); k++ } if (r.day === d) n = k
    const xp = Math.floor(raw + 1e-9); raw = Math.max(0, raw - xp); if (!xp) continue; total += xp; day[r.day] = (day[r.day] || 0) + xp; for (const id of r.w || []) by[id] = (by[id] || 0) + xp
  }
  return { d, n, raw: Math.round(raw * 1e4) / 1e4, by, day, total }
}
const stOf = (f) => ({ d: f.walk?.day?.d || '', n: num(f.walk?.day?.n), raw: num(f.walk?.xr) })
/** something that works for days: the same again makes it longer, another one takes its place */
export const lengthen = (cur, i, t) => ({ id: i.id, to: (cur?.id === i.id && cur.to > t ? cur.to : t) + i.days * 864e5 })
/**
 * apply a receipt: → new farm, or null when it was paid before or would take what is not there.
 * add = numbers by path · x, w, day = EXP of every monster, who gets it, the day · eq = the pieces of equipment that came · fiat = paid at once for pieces sold (lib/rpg.js pays it) · i = something that works for days · c = cards ('n:wolf', glowing 'g:wolf', for the hundredth win 'pn:', 'pg:')
 */
export function settle(f, id, { add = {}, eq = null, day = null, x = null, w = null, fiat = 0, i = null, c = null, t = Date.now() }) {
  if (paid(f, id)) return null; let out = f
  for (const [p, n] of Object.entries(add)) { if (n < 0 && num(at(out, p)) + n < 0) return null; out = addTo(out, p, n) }
  const st = stOf(f), rec = { t, add, ...(eq?.length ? { eq } : {}), ...(x ? { x, w, day, n0: st.d === day ? st.n : 0 } : {}), ...(fiat ? { fiat } : {}), ...(i ? { i } : {}), ...(c?.length ? { c } : {}) }
  if (x) {
    const c = count(st, [rec]), h = out.huntXp; out = put(put(out, 'walk.day', { d: c.d, n: c.n }), 'walk.xr', c.raw); for (const [k, v] of Object.entries(c.by)) out = addTo(out, `mxp.${k}`, v)
    out = { ...out, huntXp: { date: day, day: (h?.date === day ? num(h.day) : 0) + c.total, total: num(h?.total) + c.total } }
  }
  if (i) out = put(out, 'walk.idle', lengthen(out.walk?.idle, i, t))
  return { ...out, walk: { ...out.walk, rc: trim({ ...(out.walk?.rc || {}), [id]: rec }) } }
}
/** what changed between two farms in the places a win touches, as receipt lines */
export function diff(a, b, roots = ['bag', 'dex', 'glowDex', 'kills', 'bossKills', 'eq.shards']) {
  const out = {}; for (const r of roots) { const x = at(a, r), y = at(b, r); if (typeof y === 'number') { if (y !== num(x)) out[r] = y - num(x) } else for (const k of Object.keys(y || {})) if (typeof y[k] === 'number' && y[k] !== num(x?.[k])) out[`${r}.${k}`] = y[k] - num(x?.[k]) } return out
}
const STOCK = /^(bag\.|walk\.kit\.|eq\.shards$)/
const stock = (l, r) => (Math.sign(l) === Math.sign(r) ? (Math.abs(l) > Math.abs(r) ? l : r) : l + r)
/** a pack of the field: 'w:f1:a:3' → its place and which time it stood there */
const packId = (k) => { const m = /^w:(.+):(\d+)$/.exec(k); return m && [m[1], +m[2]] }
export function mergeWalk(base, local, remote, out) {
  const B = base?.farm || {}, L = local?.farm || {}, R = remote?.farm || {}, rb = B.walk?.rc || {}, l0 = L.walk?.rc || {}, r0 = R.walk?.rc || {}
  if (!out?.farm || (!L.walk && !R.walk)) return out
  // receipts all copies shared, that one device has undone or settled differently since: taken out of the shared copy and counted like new ones
  const moved = Object.keys(rb).filter((k) => !rb[k].no && [l0[k], r0[k]].some((x) => x && (x.no || x.t !== rb[k].t))), old = Object.fromEntries(moved.map((k) => [k, rb[k]])), rl = { ...old, ...l0 }, rr = { ...old, ...r0 }, isNew = (k) => !rb[k] || !!old[k]
  const fresh = (rc) => Object.keys(rc).filter((k) => isNew(k) && !rc[k].no), fl = fresh(rl), fr = fresh(rr), all0 = [...new Set([...fl, ...fr])]
  // of the same pack the earlier result counts, but a piece of equipment he kept goes before one that was sold at once
  const one = (k) => { const a = rl[k], b = rr[k]; if (!a || !b) return a || b; if (!!a.eq !== !!b.eq && a.x) return a.eq ? a : b; return a.t <= b.t ? a : b }
  // a pack that the other device knows as long gone (its receipt is no longer kept) was paid already
  const closed = (k) => { const p = packId(k); return !!p && [[rl, L], [rr, R]].some(([rc, d]) => !rc[k] && num(d.walk?.sp?.[p[0]]?.g) > p[1]) }
  const shut = new Set(all0.filter(closed)), ids = all0.filter((k) => !rl[k]?.no && !rr[k]?.no && !shut.has(k)), byTime = (a, b) => a[1].t - b[1].t || (a[0] < b[0] ? -1 : 1), all = ids.map((k) => [k, one(k)]).sort(byTime); let f = { ...out.farm }
  const recs = [...moved.map((k) => rb[k]), ...fl.map((k) => rl[k]), ...fr.map((k) => rr[k])], paths = new Set(recs.flatMap((x) => Object.keys(x.add))), sum = (l, rc, p) => l.reduce((a, k) => a + num(rc[k].add[p]), 0), run = {}, off = [], e6 = (v) => (Math.abs(v) < 1e-6 ? 0 : v)
  for (const p of paths) { const b = num(at(B, p)) - sum(moved, rb, p), dl = e6(num(at(L, p)) - b - sum(fl, rl, p)), dr = e6(num(at(R, p)) - b - sum(fr, rr, p)); run[p] = b + (STOCK.test(p) ? stock(dl, dr) : Math.max(dl, dr)) }
  for (const [k, x] of all) { if (Object.entries(x.add).some(([p, n]) => n < 0 && run[p] + n < 0)) { off.push(k); continue } for (const [p, n] of Object.entries(x.add)) run[p] += n }
  for (const p of paths) f = put(f, p, Math.max(0, Math.round(run[p] * 1000) / 1000))
  const rc = { ...rb, ...r0, ...l0 }; for (const k of shut) delete rc[k]; for (const [k, x] of all) rc[k] = x
  for (const k of new Set([...off, ...Object.keys(rc).filter((q) => rl[q]?.no || rr[q]?.no)])) rc[k] = { t: (one(k) || rc[k]).t, add: {}, no: 1 }
  // pieces of equipment: those that one device found stay, whichever bag was taken; those of a result that does not count go
  const kept = new Set(all.flatMap(([, x]) => (x.eq || []).map((e) => e.u))), gone = new Set(recs.flatMap((x) => (x.eq || []).map((e) => e.u)).filter((u) => !kept.has(u))), bag = f.eq?.bag
  if (Array.isArray(bag)) {
    const has = new Set(bag.map((x) => x.u)), had = (r, k, e) => r[k]?.eq?.some((y) => y.u === e.u), more = all.flatMap(([k, x]) => (x.eq || []).filter((e) => !has.has(e.u) && isNew(k) && !old[k] && [[rl, L], [rr, R]].every(([r, d]) => !had(r, k, e) || d.eq?.bag?.some((y) => y.u === e.u))))
    if (more.length || bag.some((x) => gone.has(x.u))) f = { ...f, eq: { ...f.eq, bag: [...bag.filter((x) => !gone.has(x.u)), ...more], worn: Object.fromEntries(Object.entries(f.eq.worn || {}).map(([m, l]) => [m, Object.fromEntries(Object.entries(l || {}).filter(([, u]) => !gone.has(u)))])) } }
  }
  // what follows is counted for receipts that are new to the shared copy only
  const news = (l) => l.filter((k) => !old[k]), nl = news(fl), nr = news(fr), na = all.filter(([k]) => !old[k])
  // money for pieces sold at once: taken out of what gameMerge.js added up, and put back once for every pack
  const cash = (l, r) => l.reduce((a, k) => a + num(r[k].fiat), 0), ml = cash(nl, rl), mr = cash(nr, rr), add2 = (a, b) => (a === b ? a : a + b), dfl = num(local?.fiat) - num(base?.fiat), dfr = num(remote?.fiat) - num(base?.fiat), fiat = ml || mr ? num(out.fiat) - add2(dfl, dfr) + add2(dfl - ml, dfr - mr) + na.reduce((a, [, x]) => a + num(x.fiat), 0) : out.fiat
  // cards: gameMerge.js keeps the larger number of the two; the ones the other device found in packs of its own are added
  const cardsOf = (l, r, o) => l.filter((k) => !shut.has(k) && !(o[k] && !o[k].no)).flatMap((k) => r[k].c || []), cl = cardsOf(nl, rl, rr), cr = cardsOf(nr, rr, rl)
  for (const key of new Set(cl)) { const n = Math.min(cl.filter((c) => c === key).length, cr.filter((c) => c === key).length), [how, id] = key.split(':'); if (how[0] !== 'p') for (let i = 0; i < n; i++) addCard(f, id, how === 'g') }
  // EXP and kills of the day: when both hunted, counted again in the order of the clock, so they do not both get the high step
  const xs = (l, r) => l.filter((k) => r[k].x).map((k) => [k, r[k]]).sort(byTime).map(([, x]) => x), xl = xs(nl, rl), xr = xs(nr, rr)
  if (xl.length || xr.length) {
    const st = stOf(B), el = count(st, xl), er = count(st, xr), dl = L.walk?.day || {}, dr = R.walk?.day || {}, d = [st.d, dl.d || '', dr.d || ''].sort().at(-1), rest = Math.max(0, ...[[dl, el], [dr, er]].map(([q, c]) => (q.d === d ? num(q.n) - (c.d === d ? c.n : 0) : 0)))
    const c = xl.length && xr.length || shut.size ? count({ ...st, d, n: (st.d === d ? st.n : 0) + rest }, na.map(([, x]) => x)) : xl.length ? { ...el, d: dl.d, n: num(dl.n), raw: num(L.walk?.xr) } : { ...er, d: dr.d, n: num(dr.n), raw: num(R.walk?.xr) }
    const more = (p, l, r) => Math.max(0, num(at(L, p)) - num(at(B, p)) - l, num(at(R, p)) - num(at(B, p)) - r)
    for (const id of new Set([el, er, c].flatMap((q) => Object.keys(q.by)))) f = put(f, `mxp.${id}`, num(at(B, `mxp.${id}`)) + more(`mxp.${id}`, num(el.by[id]), num(er.by[id])) + num(c.by[id]))
    const hl = L.huntXp, hr = R.huntXp, h = !hl ? hr : !hr ? hl : hl.date >= hr.date ? hl : hr, b0 = B.huntXp?.date === h?.date ? num(B.huntXp.day) : 0, part = (x, q) => (x?.date === h.date ? Math.max(0, num(x.day) - b0 - num(q.day[h.date])) : 0)
    if (h) f = { ...f, huntXp: { date: h.date, day: b0 + Math.max(part(hl, el), part(hr, er)) + num(c.day[h.date]), total: num(B.huntXp?.total) + more('huntXp.total', el.total, er.total) + c.total } }
    f = { ...f, walk: { ...f.walk, day: { d: c.d, n: c.n }, xr: c.raw } }
  }
  const days = na.filter(([k, x]) => x.i && !off.includes(k)); if (days.length) f = { ...f, walk: { ...f.walk, idle: days.reduce((cur, [, x]) => lengthen(cur, x.i, x.t), B.walk?.idle) } }
  return { ...out, ...(fiat !== out.fiat ? { fiat } : {}), farm: { ...f, walk: { ...f.walk, rc: trim(rc) } } }
}
