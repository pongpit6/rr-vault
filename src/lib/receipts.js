/**
 * Two devices earned and spent while they could not see each other (gameMerge.js). Numbers alone cannot tell "the same reward twice" from "two rewards", receipts can:
 * the receipts both sides added since their shared copy are put into one list, each once, and paid again from the shared copy by the same rules as in play
 * (progress.js grant, missions.js claimTickets). Only when a side has nothing but receipts since the shared copy: one that an older version of the app wrote on
 * (tickets or EXP that no receipt explains) is merged by the old rules of gameMerge.js as a whole, never half and half.
 */
import { MILESTONES, PAY, grant, levelOf, spentOn } from './activities/progress'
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
    const fresh = (x) => Object.keys(x.paid || {}).filter((k) => !(B?.paid || {})[k]), full = (v) => (Array.isArray(v) && v.length > 3 ? v : null), nl = fresh(L), nr = fresh(R)
    if (![...nl.map((k) => L.paid[k]), ...nr.map((k) => R.paid[k])].every(full)) continue // an older app was here
    const base = { progress: B ? { [g]: B } : {}, week: b.week?.[g] ? { [g]: b.week[g] } : {} }, order = (a) => a.sort((p, q) => String(p[1][2]).localeCompare(String(q[1][2]))), run = (a) => order(a).reduce((act, [k, x]) => grant(act, g, k, x[3], x[2]).act, base)
    const ol = run(nl.map((k) => [k, L.paid[k]])).progress[g] || {}, or = run(nr.map((k) => [k, R.paid[k]])).progress[g] || {}; if (num(L.xp) !== num(ol.xp) || num(R.xp) !== num(or.xp)) continue
    // two claimed ends of one run: the better one, as a whole
    const union = [], total = (x, id) => Object.entries(x.paid || {}).reduce((a, [k, v]) => a + (k.split(':')[1] === id && Array.isArray(v) ? v[3] : 0), 0)
    for (const k of new Set([...nl, ...nr])) {
      const a = nl.includes(k) ? L.paid[k] : null, z = nr.includes(k) ? R.paid[k] : null, id = k.split(':')[1]; let side = sideOf(id, g, l, r, localNewer); if (side === 'more') side = total(L, id) >= total(R, id) ? 'local' : 'remote'
      if ((side === 'local' && !a) || (side === 'remote' && !z)) continue
      const x = [...(a && z ? ((side ? side === 'local' : localNewer) ? a : z) : a || z)]; if (a && z) x[2] = [a[2], z[2]].sort()[0]; union.push([k, x])
    }
    const all = run(union), A = all.progress[g] || {}, prog = { ...out.progress[g], paid: { ...out.progress[g].paid, ...(A.paid || {}) } }, cost = (x) => spentOn(x?.tracks) - spentOn(B?.tracks)
    prog.xp = num(A.xp); prog.tokens = Math.max(0, num(A.tokens) + stock(num(L.tokens) - num(ol.tokens) + cost(L), num(R.tokens) - num(or.tokens) + cost(R)) - cost(out.progress[g])) // every rank that is there is paid for once
    if (union.length) prog.lifetimeStats = { ...prog.lifetimeStats, ...(A.lifetimeStats || {}) }
    prog.unlocks = [...new Set([...(L.unlocks || []), ...(R.unlocks || []), ...MILESTONES.filter((m) => m.lv <= levelOf(prog.xp)).map((m) => `lv${m.lv}`)])]
    out = { ...out, progress: { ...out.progress, [g]: prog }, ...(all.week[g] ? { week: { ...out.week, [g]: all.week[g] } } : {}) }
  }
  return out
}

// ---- tickets and everything that came or went with them: the balance, things in the bag, equipment shards, FIAT and GOLD, cosmetics, the limits of the shop, the ledger
const T = (x) => x?.farm?.tickets || {}, owes = (t) => num(t.bal) + (t.pend || []).reduce((a, p) => a + num(p.n), 0), slot = (x) => `${x.i}|${x.l}`
const sumOf = (a, f) => { const o = {}; for (const [, x] of a) for (const [k, n] of Object.entries(x[f] || {})) o[k] = (o[k] || 0) + n; return o }
/** Order: the oldest week, then what is earned (rewards without a second chance last, so they are the ones that wait over the cap), then purchases in the order they were made */
const cls = (x) => (x.n < 0 || x.no ? 2 : x.k ? 1 : 0), order = (a) => a.sort((p, q) => String(p[1].w).localeCompare(String(q[1].w)) || cls(p[1]) - cls(q[1]) || (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0))
/** the receipts a document has that the shared copy has not; null = one without its amount: an older app */
function freshOf(b, x) {
  const seen = new Set((b?.farm?.msLog || []).map((e) => e.at)); if ((x?.farm?.msLog || []).some((e) => !e.rid && !seen.has(e.at))) return null // a mission brought home by an older app: over the cap it leaves no trace in the tickets
  const has = new Set(T(b).done || []), t = T(x), a = []; for (const k of t.done || []) if (!has.has(k)) { const e = t.amt?.[k]; if (!e?.w) return null; a.push([k, e]) } return order(a)
}
/** the receipts of both sides, each once; one that both have in different sizes (a mission answered in two ways): the larger number of everything in it */
const most = (p, q) => { if (!p || !q) return p || q; const o = { ...p }; for (const [k, n] of Object.entries(q)) o[k] = Math.max(num(o[k]), n); return o }
function union(L, R) { const all = new Map(L); for (const [k, z] of R) { const a = all.get(k); if (!a) { all.set(k, z); continue } const x = { ...(z.n > a.n ? z : a), w: [a.w, z.w].sort()[0] }; for (const f of ['b', 'c']) if (a[f] || z[f]) x[f] = most(a[f], z[f]); all.set(k, x) } return order([...all]) }
/** play receipts from the shared copy on. With `off` a purchase that the tickets do not pay or the shop does not allow is left out and noted there */
function play(b, list, week, off = null) {
  const paid = {}, cnt = {}, got = {}; for (const [, x] of list) if (x.g) paid[x.g] = Math.min(paid[x.g] ?? Infinity, x.u - x.n)
  let t = { ...T(b) }; for (const [k, x] of list) {
    if (x.no) continue; t = settleTickets(t, x.w) // a purchase of a new week can be paid with what waited for it
    if (x.n < 0) { if (x.l) cnt[slot(x)] ??= b?.farm?.exch?.[x.i]?.key === x.l ? num(b.farm.exch[x.i].n) : 0; if (off && (num(t.bal) + x.n < 0 || (x.l && cnt[slot(x)] >= x.m))) { off.push(k); continue } if (x.l) cnt[slot(x)]++; t = { ...t, bal: num(t.bal) + x.n }; continue }
    let n = x.n; if (x.g) { n = Math.max(0, x.u - paid[x.g]); paid[x.g] = Math.max(paid[x.g], x.u) } const c = claimTickets(t, n, x.w, k, !!x.k); t = c.tickets; got[k] = c.added + c.pending
  }
  return { t: settleTickets(t, week), cnt, got }
}
/** a purchase taken back as a whole: the tickets return, what it gave goes, and the receipt says so for good */
function undo(d, k) {
  const x = T(d).amt?.[k]; if (!x || x.no || !(x.n < 0)) return d
  const t = T(d), amt = { ...t.amt, [k]: { n: 0, w: x.w, no: 1 } }, farm = { ...d.farm, tickets: { ...t, bal: num(t.bal) - x.n, amt } }, o = { ...d, farm }
  if (x.b) { farm.bag = { ...farm.bag }; for (const [i, n] of Object.entries(x.b)) if (i === '#shards') farm.eq = { ...farm.eq, shards: Math.max(0, num(farm.eq?.shards) - n) }; else { const v = num(farm.bag[i]) - n; if (v > 0) farm.bag[i] = v; else delete farm.bag[i] } }
  for (const [f, n] of Object.entries(x.c || {})) o[f] = num(o[f]) - n
  if (x.l && farm.exch?.[x.i]?.key === x.l) farm.exch = { ...farm.exch, [x.i]: { ...farm.exch[x.i], n: Math.max(0, num(farm.exch[x.i].n) - 1) } }
  if (x.s && o.cosmetics?.[x.s] && !Object.values(amt).some((y) => y.s === x.s)) { o.cosmetics = { ...o.cosmetics }; delete o.cosmetics[x.s] }
  if (Array.isArray(o.econLog)) o.econLog = o.econLog.filter((e) => e.rid !== k)
  return o
}
/**
 * Before anything is merged: a purchase is one deal. It stands when the tickets of both devices together can pay it and the shop still allows it, else all of it is undone, on every copy.
 * → { b, l, r, deal }: deal = the receipts to play (mergeDeals), or null when an older app changed tickets on one side.
 */
export function agree(b, l, r) {
  const gone = (d) => Object.entries(T(d).amt || {}).filter(([, x]) => x.no).map(([k]) => k), all = (ks) => { for (const k of new Set(ks)) { b = undo(b, k); l = undo(l, k); r = undo(r, k) } }
  all([...gone(l), ...gone(r)])
  const week = [b, l, r].map((x) => T(x).week).filter(Boolean).sort().at(-1), EL = freshOf(b, l), ER = freshOf(b, r); if (!week || !EL || !ER) return { b, l, r, deal: null }
  const mine = (x, E) => owes(T(b)) + E.reduce((s, [, y]) => s + (y.no ? 0 : num(y.a ?? y.n)), 0) === owes(T(x)); if (!mine(l, EL) || !mine(r, ER)) return { b, l, r, deal: null }
  const off = []; if (EL.length && ER.length) play(b, union(EL, ER), week, off); if (!off.length) return { b, l, r, deal: { week, EL, ER } }
  all(off); return { b, l, r, deal: { week, EL: freshOf(b, l), ER: freshOf(b, r) } }
}
/** out = the documents merged field by field; tickets and what the receipts explain are played again from the shared copy */
export function mergeDeals(b, l, r, out, deal) {
  const tb = T(b), tl = T(l), tr = T(r); if (!out.farm?.tickets || same(tl, tr)) return out
  const done = [...new Set([...(tb.done || []), ...(tl.done || []), ...(tr.done || [])])].slice(-300), amt = Object.fromEntries(Object.entries({ ...tb.amt, ...tl.amt, ...tr.amt }).slice(-300)), farm = { ...out.farm }
  if (!deal) { // the old rule: the larger change of the balance; no receipt and nothing that waits for next week is forgotten
    const week = [tb.week, tl.week, tr.week].filter(Boolean).sort().at(-1); if (!week) return out
    const B = settleTickets(tb, week), L = settleTickets(tl, week), R = settleTickets(tr, week), pend = new Map(); for (const [x, y] of [[L, R], [R, L]]) for (const p of x.pend || []) if (!(y.done || []).includes(p.key) || (y.pend || []).some((q) => q.key === p.key)) pend.set(p.key, pend.get(p.key)?.n > p.n ? pend.get(p.key) : p) // paid there already: it does not wait here
    farm.tickets = { ...farm.tickets, week, done, ...(tl.amt || tr.amt ? { amt } : {}), pend: [...pend.values()], bal: Math.max(0, num(B.bal) + stock(num(L.bal) - num(B.bal), num(R.bal) - num(B.bal))), got: Math.max(num(L.got), num(R.got)) }
    return { ...out, farm }
  }
  const { week, EL, ER } = deal, E = union(EL, ER), A = play(b, E, week); for (const [k, x] of E) amt[k] = x.no || x.n < 0 ? x : { ...x, a: A.got[k] }
  farm.tickets = { ...farm.tickets, week, done, amt, pend: A.t.pend || [], bal: Math.max(0, num(A.t.bal)), got: num(A.t.got) }
  // things: every receipt's things once; whatever else changed as before
  const goods = sumOf(E, 'b'), gl = sumOf(EL, 'b'), gr = sumOf(ER, 'b'), bag = { ...farm.bag }
  for (const k of Object.keys(goods)) { const get = k === '#shards' ? (x) => num(x?.farm?.eq?.shards) : (x) => num(x?.farm?.bag?.[k]), b0 = get(b), v = Math.max(0, b0 + goods[k] + stock(get(l) - b0 - (gl[k] || 0), get(r) - b0 - (gr[k] || 0))); if (k === '#shards') farm.eq = { ...farm.eq, shards: v }; else if (v) bag[k] = v; else delete bag[k] }
  farm.bag = bag
  for (const [, x] of E) if (x.l && !(farm.exch?.[x.i]?.key > x.l)) farm.exch = { ...farm.exch, [x.i]: { key: x.l, n: A.cnt[slot(x)] } } // the shop's counters
  const o = { ...out, farm }, cash = sumOf(E, 'c'), cl = sumOf(EL, 'c'), cr = sumOf(ER, 'c'), keys = (a) => a.filter(([, x]) => x.c).map(([k, x]) => k + JSON.stringify(x.c)).sort().join()
  if (keys(EL) !== keys(ER)) for (const f of ['fiat', 'gold']) if (cash[f]) { const b0 = num(b?.[f]); o[f] = b0 + cash[f] + (num(l[f]) - b0 - (cl[f] || 0)) + (num(r[f]) - b0 - (cr[f] || 0)) } // the same receipts on both sides: field by field was right
  return o
}
const RANK = { bronze: 1, silver: 2, gold: 3 }
/** of two medals for the same thing the better one */
export const bestMedal = (a, z) => ((RANK[a] || 0) >= (RANK[z] || 0) ? a : z)
