/**
 * Two devices earned and spent while they could not see each other (gameMerge.js). Numbers alone cannot tell "the same reward twice" from "two rewards", receipts can:
 * the receipts both sides added since their shared copy are put into one list, each once, and paid again from the shared copy by the same rules as in play
 * (progress.js grant, missions.js claimTickets). What a side changed without a receipt (an older version of the app) is added on top.
 */
import { MILESTONES, grant, levelOf, spentOn } from './activities/progress'
import { TICKET_WEEK, claimTickets, settleTickets } from './missions'

const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b)
export const num = (x) => (typeof x === 'number' ? x : 0)
/** two changes of one stock number that nothing explains: the same direction may be the same thing seen twice, so the larger one; opposite ones add up */
export const stock = (dl, dr) => (Math.sign(dl) === Math.sign(dr) ? (Math.abs(dl) > Math.abs(dr) ? dl : dr) : dl + dr)

/** one period of an activity on two devices: 'local' | 'remote' = take that one whole, null = the same run, put it together day by day */
export function oneRun(l, r, localNewer) {
  if (l.id !== r.id) return String(l.id) > String(r.id) ? 'local' : 'remote' // a new week or month here, the old one there
  const al = l.actions || [], ar = r.actions || [], more = al.length !== ar.length ? (al.length > ar.length ? 'local' : 'remote') : localNewer ? 'local' : 'remote'
  if (l.run && r.run && (!same(l.run, r.run) || l.startDay !== r.startDay)) return more // begun twice with other choices: a result of one never counts in the other
  if (String(l.id).startsWith('boss')) return null // every day of the boss stands alone
  const at = new Map(al.filter((x) => x?.u).map((x) => [x.u, x])); return ar.some((x) => x?.u && at.has(x.u) && !same(at.get(x.u), x)) ? more : null // the same day ended in two ways: the later days hang on it
}
/** which side's receipt counts for a run: the side whose run stays */
function sideOf(id0, g, l, r, localNewer) {
  const id = g === 'boss' ? `boss_${id0}` : id0
  const L = l.runs?.[g], R = r.runs?.[g], a = !!L && L.id === id, z = !!R && R.id === id, sl = l.settled?.[id], sr = r.settled?.[id]
  if (sl && !sr) return 'local'; if (sr && !sl) return 'remote'; if (sl && sr) return 'more'; if (a && z) return oneRun(L, R, localNewer); return a ? 'local' : z ? 'remote' : null
}

/** EXP and tokens of every activity */
export function mergeProgress(b, l, r, out, localNewer) {
  for (const g of Object.keys(out.progress || {})) {
    const B = b.progress?.[g], L = l.progress?.[g], R = r.progress?.[g]; if (!L || !R) continue
    const fresh = (x) => Object.keys(x.paid || {}).filter((k) => !(B?.paid || {})[k]), whole = (x, k) => Array.isArray(x.paid?.[k]) && x.paid[k].length > 3, nl = fresh(L), nr = fresh(R), blind = nl.some((k) => R.paid?.[k] && !(whole(L, k) && whole(R, k)))
    const base = { progress: B ? { [g]: B } : {}, week: b.week?.[g] ? { [g]: b.week[g] } : {} }, order = (a) => a.sort((p, q) => String(p[1][2]).localeCompare(String(q[1][2]))), run = (a) => order(a).reduce((act, [k, x]) => grant(act, g, k, x[3], x[2]).act, base)
    const own = (x, ks) => run(ks.filter((k) => whole(x, k)).map((k) => [k, x.paid[k]])), union = []
    // two claimed ends of one run: the better one, as a whole
    const total = (x, id) => Object.entries(x.paid || {}).reduce((a, [k, v]) => a + (k.split(':')[1] === id && Array.isArray(v) ? v[3] : 0), 0)
    for (const k of new Set([...nl, ...nr])) {
      const a = whole(L, k) && nl.includes(k) ? L.paid[k] : null, z = whole(R, k) && nr.includes(k) ? R.paid[k] : null, id = k.split(':')[1]; let side = sideOf(id, g, l, r, localNewer); if (side === 'more') side = total(L, id) >= total(R, id) ? 'local' : 'remote'
      const gone = side && ((side === 'local' && !nl.includes(k)) || (side === 'remote' && !nr.includes(k))); if (gone) continue
      const x = a && z ? [...(side ? (side === 'local' ? a : z) : localNewer ? a : z)] : a || z; if (!x) continue; if (a && z) x[2] = [a[2], z[2]].sort()[0]; union.push([k, x])
    }
    const all = run(union), A = all.progress[g] || {}, ol = own(L, nl).progress[g] || {}, or = own(R, nr).progress[g] || {}, prog = { ...out.progress[g], paid: { ...out.progress[g].paid, ...(A.paid || {}) } }, join = blind ? stock : (x, y) => x + y
    const cost = (x) => spentOn(x?.tracks) - spentOn(B?.tracks)
    prog.xp = Math.max(0, num(A.xp) + join(num(L.xp) - num(ol.xp), num(R.xp) - num(or.xp)))
    prog.tokens = Math.max(0, num(A.tokens) + join(num(L.tokens) - num(ol.tokens) + cost(L), num(R.tokens) - num(or.tokens) + cost(R)) - cost(out.progress[g])) // every rank that is there is paid for once
    if (union.length) { prog.lifetimeStats = { ...prog.lifetimeStats, ...(A.lifetimeStats || {}) }; const w = out.week?.[g], x = all.week[g]; if (x) out = { ...out, week: { ...out.week, [g]: blind && w?.wk === x.wk ? { ...x, xp: Math.max(x.xp, w.xp), tk: Math.max(x.tk, w.tk) } : x } } }
    prog.unlocks = [...new Set([...(L.unlocks || []), ...(R.unlocks || []), ...MILESTONES.filter((m) => m.lv <= levelOf(prog.xp)).map((m) => `lv${m.lv}`)])]
    out = { ...out, progress: { ...out.progress, [g]: prog } }
  }
  return out
}

/** the ticket receipts both sides added: each once, the oldest week first, what is earned before what is spent. One that both have in different sizes: the larger */
function events(b, l, r) {
  const has = new Set(b?.done || []), fresh = (x) => (x?.done || []).filter((k) => !has.has(k)), nl = fresh(l), nr = fresh(r), at = (x, k) => (x?.amt?.[k]?.w ? x.amt[k] : null), order = (a) => a.sort((p, q) => String(p[1].w).localeCompare(String(q[1].w)) || (p[1].n < 0) - (q[1].n < 0))
  const own = (x, ks) => order(ks.filter((k) => at(x, k)).map((k) => [k, at(x, k)])), L = own(l, nl), R = own(r, nr), all = new Map(L)
  for (const [k, z] of R) { const a = all.get(k); all.set(k, !a ? z : { ...(z.n > a.n ? z : a), w: [a.w, z.w].sort()[0] }) }
  return { L, R, all: order([...all]), keys: [...new Set([...nl, ...nr])], blind: nl.some((k) => nr.includes(k) && !(at(l, k) && at(r, k))) }
}
export function mergeTickets(b, l, r, out) {
  const week = [b.week, l.week, r.week].filter(Boolean).sort().at(-1); if (!week) return out
  const E = events(b, l, r)
  const run = (a) => { const paid = {}; for (const [, x] of a) if (x.g) paid[x.g] = Math.min(paid[x.g] ?? Infinity, x.u - x.n)
    return settleTickets(a.reduce((t, [k, x]) => { if (x.n < 0) return { ...t, bal: num(t.bal) + x.n }; let n = x.n; if (x.g) { n = Math.max(0, x.u - paid[x.g]); paid[x.g] = Math.max(paid[x.g], x.u) } return claimTickets(t, n, x.w, k, !!x.k).tickets }, b), week) }
  const A = run(E.all), L = settleTickets(l, week), R = settleTickets(r, week), ol = run(E.L), or = run(E.R), rest = (f) => (E.blind ? stock : (x, y) => x + y)(num(L[f]) - num(ol[f]), num(R[f]) - num(or[f]))
  let bal = num(A.bal) + rest('bal'), got = num(A.got) + rest('got'); const known = new Set(E.all.map(([k]) => k)), pend = new Map((A.pend || []).map((p) => [p.key, p]))
  for (const p of [...(L.pend || []), ...(R.pend || [])]) if (!known.has(p.key) && !pend.has(p.key) && !(b.pend || []).some((q) => q.key === p.key)) pend.set(p.key, p) // owed by an older version of the app
  if (got > TICKET_WEEK) { const n = got - TICKET_WEEK, k = `merge:${week}:${E.keys.length}`; got -= n; bal -= n; pend.set(k, { key: k, at: Date.now(), n }) }
  const amt = { ...(b.amt || {}) }; for (const [k, x] of E.all) amt[k] = x
  return { ...out, week, done: [...(b.done || []), ...E.keys].slice(-300), amt: Object.fromEntries(Object.entries(amt).slice(-300)), pend: [...pend.values()], bal: Math.max(0, bal), got: Math.max(0, got) }
}
/** things in the bag that came with ticket receipts: every receipt's things once; whatever else changed as before (stock) */
export function mergeGoods(b, l, r, out) {
  const E = events(b?.tickets, l?.tickets, r?.tickets), sum = (a) => { const o = {}; for (const [, x] of a) for (const [k, n] of Object.entries(x.b || {})) o[k] = (o[k] || 0) + n; return o }, all = sum(E.all); if (!Object.keys(all).length) return out
  const gl = sum(E.L), gr = sum(E.R), bag = { ...(out.bag || {}) }; let eq = out.eq
  for (const k of Object.keys(all)) { const get = k === '#shards' ? (x) => num(x?.eq?.shards) : (x) => num(x?.bag?.[k]), b0 = get(b), v = Math.max(0, b0 + all[k] + stock(get(l) - b0 - (gl[k] || 0), get(r) - b0 - (gr[k] || 0))); if (k === '#shards') eq = { ...eq, shards: v }; else if (v) bag[k] = v; else delete bag[k] }
  return { ...out, bag, ...(eq ? { eq } : {}) }
}
const RANK = { bronze: 1, silver: 2, gold: 3 }
/** of two medals for the same thing the better one */
export const bestMedal = (a, z) => ((RANK[a] || 0) >= (RANK[z] || 0) ? a : z)
