/**
 * While he walks and hunts himself, nothing else moves (owner 30 Dec 2026: "ถ้าผมเข้าไปเล่นเอง ระบบล่า idle ต้องไม่ทำงาน"): the idle hunt, the rest and the work of the camp stand still,
 * and go on afterwards as if that time had not been. Saved in farm.walk.on = { id: who walks (one per open page), from, to, t, rec }.
 * It is a lease: it ends by itself (to), so a closed app never stops the idle hunt for ever. Put away = three minutes left, open = renewed in time.
 * rec = { date, stam, runs } the stamina of the day he started in: what was left over at midnight becomes supplies, as in camp.
 */
import { bkkDayOf } from '../bkkDate'
import { rollSupplies } from '../camp'
export const LEASE = 30 * 6e4, RENEW = 15 * 6e4, AWAY = 3 * 6e4
const ms = (v) => (typeof v === 'number' ? v : v ? new Date(v).getTime() : 0), iso = (v) => new Date(v).toISOString()
export const walking = (f, now = Date.now()) => { const o = f?.walk?.on; return !!o && now >= o.from - 6e4 && now < o.to }
/** clocks that stood still go on: the idle clock, the rest, every worker. d = how long, end = when it ended */
function shift(f, from, end) {
  const d = end - from; if (d <= 0) return f; const c = f.camp, later = (v, cap = end) => { const t = ms(v); return t && t < end ? iso(Math.min(cap, Math.max(t, 0) + d)) : v }
  const out = { ...f, ...(f.idleAt ? { idleAt: later(f.idleAt) } : {}) }
  if (c?.on) out.camp = { ...c, restAt: later(c.restAt || c.since), wt: Object.fromEntries(Object.entries(c.wt || {}).map(([m, w]) => [m, { ...w, next: iso(ms(w.next) + d) }])) }
  return out
}
/** put an ended lease (or the one that ends now) into the clocks. stamina = of one day. → farm (the same one when there is nothing to do) */
export function settle(f, now = Date.now(), stamina = 0, end = null) {
  const o = f?.walk?.on; if (!o) return f; const at = Math.min(now, end ?? o.to); if (end == null && now < o.to) return f
  let g = shift(f, o.from, Math.max(o.from, at)); const day = bkkDayOf(at)
  if (!g.camp?.on && o.rec && o.rec.date < day) { const c = rollSupplies({ sup: g.camp?.sup || 0, rec: o.rec }, day, stamina || o.rec.stam, 0); if (c.sup > (g.camp?.sup || 0)) g = { ...g, camp: { ...(g.camp || {}), sup: c.sup } } }
  return { ...g, walk: { ...g.walk, on: null } }
}
/** begin or go on. Somebody else's lease that still runs is ended first: only one walks, the one who came last */
export function take(f, id, now = Date.now(), { stamina = 0, runs = 0 } = {}) {
  const o = f.walk?.on; if (o?.id === id && now < o.to) return o.to - now > RENEW ? f : { ...f, walk: { ...f.walk, on: { ...o, to: now + LEASE, t: now } } }
  const g = settle(f, now, stamina, o && now < o.to ? now : null); return { ...g, walk: { ...(g.walk || {}), on: { id, from: now, to: now + LEASE, t: now, rec: { date: bkkDayOf(now), stam: stamina, runs } } } }
}
/** the page is put away: a few minutes, then everything goes on without him */
export const away = (f, id, now = Date.now()) => { const o = f.walk?.on; return o?.id === id && o.to > now + AWAY ? { ...f, walk: { ...f.walk, on: { ...o, to: now + AWAY, t: now } } } : f }
/** he has come home; an old page never ends the walk of a newer one */
export const leave = (f, id, now = Date.now(), stamina = 0) => (f.walk?.on?.id === id ? settle(f, now, stamina, Math.min(now, f.walk.on.to)) : f)
/** two copies: the walk that was touched last. An ended one (null) counts when the other knows nothing newer than what was shared */
export const mergeOn = (base, l, r) => { if (l && r) return (l.t || 0) >= (r.t || 0) ? l : r; const x = l || r; return x && base && x.id === base.id && (x.t || 0) <= (base.t || 0) ? null : x || null }
