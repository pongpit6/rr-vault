/**
 * While he walks and hunts himself, nothing else moves (owner 30 Dec 2026: "ถ้าผมเข้าไปเล่นเอง ระบบล่า idle ต้องไม่ทำงาน"): the idle hunt, the rest and the work of the camp stand still,
 * and go on afterwards as if that time had not been. Saved in farm.walk.on = { id: who walks (one per open page), from, to, t, rec }.
 * It is a lease: it ends by itself (to), so a closed app never stops the idle hunt for ever. Put away = three minutes left, open = renewed in time.
 * was = the clocks at the start (see clocks()).
 * rec = { date, stam, runs } the stamina of the day he started in: what was left over at midnight becomes supplies, as in camp.
 */
import { bkkDayOf } from '../bkkDate'
import { rollSupplies } from '../camp'
export const LEASE = 30 * 6e4, RENEW = 15 * 6e4, AWAY = 3 * 6e4
const ms = (v) => (typeof v === 'number' ? v : v ? new Date(v).getTime() : 0), iso = (v) => new Date(v).toISOString()
export const walking = (f, now = Date.now()) => { const o = f?.walk?.on; return !!o && now >= o.from - 6e4 && now < o.to }
/** the clocks as they stood when he left. Two devices may each end the same walk: the time out is counted from here, so the longer of the two counts, never both */
const clocks = (f) => ({ i: ms(f.idleAt), r: ms(f.camp?.on ? f.camp.restAt || f.camp.since : 0), w: Object.fromEntries(Object.entries((f.camp?.on && f.camp.wt) || {}).map(([m, w]) => [m, [ms(w.next), w.rid]])) })
/** clocks that stood still go on: the idle clock, the rest, every worker. from, end = the time out, was = clocks() of the start */
function shift(f, from, end, was = null, wrong = null) {
  const d = end - from; if (d < 0 || (!d && wrong == null)) return f; const c = f.camp
  // wrong = the end the other device took it for: a clock that stands exactly there comes back
  // cur = the clock now, w = at the start: moved already for a part of this walk → moved for the whole of it; moved further by something else → left alone. A worker who has other work since then: his clock is a new one, left alone
  const on = (cur, w, cap = Infinity) => { const t = ms(cur); if (!t) return cur; if (!w) return t < end || cap === Infinity ? iso(Math.min(cap, t + d)) : cur; const to = Math.min(cap, w + d); return (t >= w - 1 && t < to) || (wrong != null && t > to && t === Math.min(cap === Infinity ? cap : wrong, w + wrong - from)) ? iso(to) : cur }
  const out = { ...f, ...(f.idleAt ? { idleAt: on(f.idleAt, was?.i, end) } : {}) }
  if (c?.on) out.camp = { ...c, restAt: on(c.restAt || c.since, was?.r, end), wt: Object.fromEntries(Object.entries(c.wt || {}).map(([m, w]) => [m, !was || was.w?.[m]?.[1] === w.rid ? { ...w, next: on(w.next, was?.w[m][0]) } : w])) }
  return out
}
/** put an ended lease (or the one that ends now) into the clocks. stamina = of one day. → farm (the same one when there is nothing to do) */
export function settle(f, now = Date.now(), stamina = 0, end = null) {
  const o = f?.walk?.on; if (!o) return f; const at = Math.min(now, end ?? o.to); if (end == null && now < o.to) return f
  let g = shift(f, o.from, Math.max(o.from, at), o.was); const day = bkkDayOf(at)
  if (!g.camp?.on && o.rec && o.rec.date < day && g.walk.rolled !== day) { const c = rollSupplies({ sup: g.camp?.sup || 0, rec: o.rec }, day, stamina || o.rec.stam, 0); if (c.sup > (g.camp?.sup || 0)) g = { ...g, camp: { ...(g.camp || {}), sup: c.sup } }; g = { ...g, walk: { ...g.walk, rolled: day } } }
  return { ...g, walk: { ...g.walk, on: null, last: mergeLast(g.walk.last, [{ id: o.id, from: o.from, end: Math.max(o.from, at), t: end == null ? o.t || o.from : at, was: o.was || null }]) } }
}
/** begin or go on. Somebody else's lease that still runs is ended first: only one walks, the one who came last */
export function take(f, id, now = Date.now(), { stamina = 0, runs = 0 } = {}) {
  const o = f.walk?.on; if (o?.id === id && now < o.to) return o.to - now > RENEW ? f : { ...f, walk: { ...f.walk, on: { ...o, to: now + LEASE, t: now } } }
  const g = settle(f, now, stamina, o && now < o.to ? now : null); return { ...g, walk: { ...(g.walk || {}), on: { id, from: now, to: now + LEASE, t: now, rec: { date: bkkDayOf(now), stam: stamina, runs }, was: clocks(g) } } }
}
/** the page is put away: a few minutes, then everything goes on without him */
export const away = (f, id, now = Date.now()) => { const o = f.walk?.on; return o?.id === id && o.to > now + AWAY ? { ...f, walk: { ...f.walk, on: { ...o, to: now + AWAY, t: now } } } : f }
/** he has come home; an old page never ends the walk of a newer one */
export const leave = (f, id, now = Date.now(), stamina = 0) => (f.walk?.on?.id === id ? settle(f, now, stamina, Math.min(now, f.walk.on.to)) : f)
/** walk.last = the last walks that ended, [{ id, from, end, t, was }], oldest first. Both devices may end the same walk, each at its own time: the one that heard of him last (t) is right, a copy that only ran out is not */
const KEEP = 8, same = (a, b) => a.id === b.id && a.from === b.from, knows = (a, b) => (a.t || 0) - (b.t || 0) || a.end - b.end
export function mergeLast(l, r) { const out = [...(l || [])]; for (const x of r || []) { const i = out.findIndex((y) => same(x, y)); if (i < 0) out.push(x); else if (knows(x, out[i]) > 0) out[i] = x } return out.sort((a, b) => a.from - b.from || (a.id < b.id ? -1 : 1)).slice(-KEEP) }
/** the merge may have taken the clocks of the device that knew less of the walks: they go through every walk that is news to one of the two, in order. Counted from the clocks at each start, so a clock that is right already stays */
export function settleBoth(out, l, r, base = null) {
  const end = (f, x) => f?.walk?.last?.find((y) => same(x, y))?.end
  for (const x of out?.walk?.last || []) if (x.was && end(base, x) !== x.end && !(end(l, x) === x.end && end(r, x) === x.end)) out = shift(out, x.from, x.end, x.was, [end(l, x), end(r, x)].find((e) => e > x.end) ?? null)
  return out
}
/** two copies: the walk that was touched last. An ended one (null) counts when the other knows nothing newer than what was shared */
export const mergeOn = (base, l, r) => { if (l && r) return (l.t || 0) >= (r.t || 0) ? l : r; const x = l || r; return x && base && x.id === base.id && (x.t || 0) <= (base.t || 0) ? null : x || null }
