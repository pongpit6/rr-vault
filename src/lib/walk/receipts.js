/**
 * Everything the walking hunt pays or takes is one receipt: { t: when, add: { path in farm: number }, eq?: piece of equipment, day?: the kill counted for that Bangkok day, no?: 1 }.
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
/** apply a receipt: → new farm, or null when it was paid before or would take what is not there */
export function settle(f, id, { add = {}, eq = null, day = null, t = Date.now() }) {
  if (paid(f, id)) return null; let out = f
  for (const [p, n] of Object.entries(add)) { if (n < 0 && num(at(out, p)) + n < 0) return null; out = addTo(out, p, n) }
  if (day) { const d = out.walk?.day; out = put(out, 'walk.day', d?.d === day ? { d: day, n: num(d.n) + 1 } : d?.d > day ? d : { d: day, n: 1 }) }
  return { ...out, walk: { ...out.walk, rc: trim({ ...(out.walk?.rc || {}), [id]: { t, add, ...(eq ? { eq } : {}), ...(day ? { day } : {}) } }) } }
}
/** what changed between two farms in the places a win touches, as receipt lines */
export function diff(a, b, roots = ['bag', 'dex', 'glowDex', 'kills', 'bossKills', 'mxp', 'eq.shards', 'eq.pend', 'eq.sold']) {
  const out = {}; for (const r of roots) { const x = at(a, r), y = at(b, r); if (typeof y === 'number') { if (y !== num(x)) out[r] = y - num(x) } else for (const k of Object.keys(y || {})) if (typeof y[k] === 'number' && y[k] !== num(x?.[k])) out[`${r}.${k}`] = y[k] - num(x?.[k]) } return out
}
const STOCK = /^(bag\.|walk\.kit\.|eq\.(shards|pend)$)/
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
  // pieces of equipment that one device found stay, whichever bag was taken
  const bag = f.eq?.bag; if (Array.isArray(bag)) { const has = new Set(bag.map((x) => x.u)), more = all.filter(([k, x]) => x.eq && !has.has(x.eq.u) && [[rl, L], [rr, R]].every(([r, d]) => !r[k] || d.eq?.bag?.some((y) => y.u === x.eq.u))).map(([, x]) => x.eq); if (more.length) f = { ...f, eq: { ...f.eq, bag: [...bag, ...more] } } }
  // kills of the day: the newer day; in the same day every receipt once
  const dl = L.walk?.day, dr = R.walk?.day; let day = !dl ? dr : !dr ? dl : dl.d > dr.d ? dl : dr
  if (dl && dr && dl.d === dr.d) { const b = B.walk?.day?.d === dl.d ? num(B.walk.day.n) : 0, c = (l, r) => l.filter((k) => r[k].day === dl.d).length; day = { d: dl.d, n: b + Math.max(0, num(dl.n) - b - c(fl, rl), num(dr.n) - b - c(fr, rr)) + all.filter(([, x]) => x.day === dl.d).length } }
  return { ...out, farm: { ...f, walk: { ...f.walk, rc: trim(rc), ...(day ? { day } : {}) } } }
}
