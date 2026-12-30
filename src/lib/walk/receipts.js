/**
 * Everything the walking hunt pays or takes is one receipt: { t: when, add: { path in farm: number }, no?: 1 (undone) … }, see settle().
 * A receipt is applied once, by its id (a pack that came back has a new number), so two devices that hunted apart keep both, and the same pack is paid once.
 * mergeWalk() puts both devices together: what the receipts explain is added up from the shared copy, the rest follows the old rules of gameMerge.js.
 * A craft or a gift that the things of both devices together cannot pay is undone as a whole.
 */
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x), num = (x) => (typeof x === 'number' ? x : 0)
export const KEEP = 260
/** 'bag.t:wolf' → its value; ids may hold dots nowhere, so a plain split is enough */
export const at = (f, path) => path.split('.').reduce((o, k) => (isObj(o) ? o[k] : undefined), f)
/** a copy of farm with a number put at a path */
export function put(f, path, v) { const [k, ...r] = path.split('.'); return { ...f, [k]: r.length ? put(isObj(f?.[k]) ? f[k] : {}, r.join('.'), v) : v } }
const addTo = (f, path, n) => { const v = num(at(f, path)) + n; return put(f, path, Math.round(v * 1000) / 1000) }
export const paid = (f, id) => !!f.walk?.rc?.[id]
/** newest first out, the rest forgotten */
const trim = (rc) => { const l = Object.entries(rc); return l.length <= KEEP ? rc : Object.fromEntries(l.sort((a, b) => b[1].t - a[1].t).slice(0, KEEP)) }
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
 * add = numbers by path · x, w, day = EXP of every monster, who gets it, the day · eq = the pieces of equipment that came · fiat = paid at once for pieces sold (lib/rpg.js pays it) · i = something that works for days
 */
export function settle(f, id, { add = {}, eq = null, day = null, x = null, w = null, fiat = 0, i = null, t = Date.now() }) {
  if (paid(f, id)) return null; let out = f
  for (const [p, n] of Object.entries(add)) { if (n < 0 && num(at(out, p)) + n < 0) return null; out = addTo(out, p, n) }
  const st = stOf(f), rec = { t, add, ...(eq?.length ? { eq } : {}), ...(x ? { x, w, day, n0: st.d === day ? st.n : 0 } : {}), ...(fiat ? { fiat } : {}), ...(i ? { i } : {}) }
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
export function mergeWalk(base, local, remote, out) {
  const B = base?.farm || {}, L = local?.farm || {}, R = remote?.farm || {}, rb = B.walk?.rc || {}, rl = L.walk?.rc || {}, rr = R.walk?.rc || {}
  if (!out?.farm || (!L.walk && !R.walk)) return out
  const fresh = (rc) => Object.keys(rc).filter((k) => !rb[k] && !rc[k].no), fl = fresh(rl), fr = fresh(rr); let f = { ...out.farm }
  const ids = [...new Set([...fl, ...fr])].filter((k) => !(rl[k]?.no || rr[k]?.no)), one = (k) => (!rl[k] ? rr[k] : !rr[k] ? rl[k] : rl[k].t <= rr[k].t ? rl[k] : rr[k]), all = ids.map((k) => [k, one(k)]).sort((a, b) => a[1].t - b[1].t || (a[0] < b[0] ? -1 : 1))
  const paths = new Set([...fl.map((k) => rl[k]), ...fr.map((k) => rr[k])].flatMap((x) => Object.keys(x.add))), sum = (l, rc, p) => l.reduce((a, k) => a + num(rc[k].add[p]), 0), run = {}, off = []
  for (const p of paths) { const b = num(at(B, p)), dl = num(at(L, p)) - b - sum(fl, rl, p), dr = num(at(R, p)) - b - sum(fr, rr, p), e = 1e-6, q = (v) => (Math.abs(v) < e ? 0 : v); run[p] = b + (STOCK.test(p) ? stock(q(dl), q(dr)) : Math.max(q(dl), q(dr))) }
  for (const [k, x] of all) { if (Object.entries(x.add).some(([p, n]) => n < 0 && run[p] + n < 0)) { off.push(k); continue } for (const [p, n] of Object.entries(x.add)) run[p] += n }
  for (const p of paths) f = put(f, p, Math.max(0, Math.round(run[p] * 1000) / 1000))
  const rc = { ...rb, ...rr, ...rl }; for (const [k, x] of all) rc[k] = x
  // a receipt both already shared, that another device has settled differently since: the changed one is what the numbers follow
  for (const k of Object.keys(rb)) if (rl[k] && rr[k] && rl[k].t !== rr[k].t) rc[k] = rl[k].t === rb[k].t ? rr[k] : rr[k].t === rb[k].t ? rl[k] : one(k)
  for (const k of off) rc[k] = { t: one(k).t, add: {}, no: 1 }; for (const k of Object.keys(rc)) if (rl[k]?.no || rr[k]?.no) rc[k] = { t: rc[k].t, add: {}, no: 1 }
  // the same pack on both devices: one result counts, with its pieces and its money; the other's go
  const lost = fl.filter((k) => rr[k] && fr.includes(k)).map((k) => [one(k), one(k) === rl[k] ? rr[k] : rl[k]]), gone = new Set(); for (const [w, o] of lost) for (const e of o.eq || []) if (!w.eq?.some((y) => y.u === e.u)) gone.add(e.u)
  // money for pieces sold at once: taken out of what gameMerge.js added up, and put back once for every pack
  const cash = (l, rc) => l.reduce((a, k) => a + num(rc[k].fiat), 0), cl = cash(fl, rl), cr = cash(fr, rr), add2 = (a, b) => (a === b ? a : a + b), dfl = num(local?.fiat) - num(base?.fiat), dfr = num(remote?.fiat) - num(base?.fiat), fiat = cl || cr ? num(out.fiat) - add2(dfl, dfr) + add2(dfl - cl, dfr - cr) + all.reduce((a, [, x]) => a + num(x.fiat), 0) : out.fiat
  // pieces of equipment that one device found stay, whichever bag was taken
  const bag = f.eq?.bag; if (Array.isArray(bag)) { const has = new Set(bag.map((x) => x.u)), worn = new Set(Object.values(f.eq.worn || {}).flatMap((x) => Object.values(x || {}))), more = all.flatMap(([k, x]) => (x.eq || []).filter((e) => !has.has(e.u) && [[rl, L], [rr, R]].every(([r, d]) => !r[k] || d.eq?.bag?.some((y) => y.u === e.u)))), less = bag.filter((x) => !gone.has(x.u) || worn.has(x.u)); if (more.length || less.length < bag.length) f = { ...f, eq: { ...f.eq, bag: [...less, ...more] } } }
  // EXP and kills of the day: counted again from the shared copy, in the order of the clock, so two devices do not both get the high step
  if (all.some(([, x]) => x.x)) {
    const st = stOf(B), cl = count(st, fl.map((k) => rl[k]).sort((a, b) => a.t - b.t)), cr = count(st, fr.map((k) => rr[k]).sort((a, b) => a.t - b.t)), c = count(st, all.map(([, x]) => x)), more = (p, l, r) => Math.max(0, num(at(L, p)) - num(at(B, p)) - l, num(at(R, p)) - num(at(B, p)) - r)
    for (const id of new Set([cl, cr, c].flatMap((q) => Object.keys(q.by)))) f = put(f, `mxp.${id}`, num(at(B, `mxp.${id}`)) + more(`mxp.${id}`, num(cl.by[id]), num(cr.by[id])) + num(c.by[id]))
    const hl = L.huntXp, hr = R.huntXp, h = !hl ? hr : !hr ? hl : hl.date >= hr.date ? hl : hr, b0 = B.huntXp?.date === h?.date ? num(B.huntXp.day) : 0, part = (x, q) => (x?.date === h.date ? Math.max(0, num(x.day) - b0 - num(q.day[h.date])) : 0)
    if (h) f = { ...f, huntXp: { date: h.date, day: b0 + Math.max(part(hl, cl), part(hr, cr)) + num(c.day[h.date]), total: num(B.huntXp?.total) + more('huntXp.total', cl.total, cr.total) + c.total } }
    f = { ...f, walk: { ...f.walk, day: { d: c.d, n: c.n }, xr: c.raw } }
  }
  const days = all.filter(([, x]) => x.i); if (days.length) f = { ...f, walk: { ...f.walk, idle: days.reduce((cur, [, x]) => lengthen(cur, x.i, x.t), B.walk?.idle) } }
  return { ...out, ...(fiat !== out.fiat ? { fiat } : {}), farm: { ...f, walk: { ...f.walk, rc: trim(rc) } } }
}
