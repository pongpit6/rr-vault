/**
 * Two devices earned and spent while they could not see each other (gameMerge.js). Numbers alone cannot tell "the same reward twice" from "two rewards", receipts can:
 * the receipts both sides added since their shared copy are put into one list, each once, and paid again from the shared copy by the same rules as in play
 * (progress.js grant, missions.js claimTickets). What a side changed without a receipt (an older version of the app) goes on top, by the old rule (stock).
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
    const fresh = (x) => Object.keys(x.paid || {}).filter((k) => !(B?.paid || {})[k]), full = (v) => (Array.isArray(v) && v.length > 3 ? v : null), nl = fresh(L), nr = fresh(R), al = (k) => full(L.paid?.[k]) || (L.paid?.[k] ? full(R.paid?.[k]) : null), ar = (k) => full(R.paid?.[k]) || (R.paid?.[k] ? full(L.paid?.[k]) : null) // the same day written by an older app: it was paid the same
    const base = { progress: B ? { [g]: B } : {}, week: b.week?.[g] ? { [g]: b.week[g] } : {} }, order = (a) => a.sort((p, q) => String(p[1][2]).localeCompare(String(q[1][2]))), run = (a) => order(a).reduce((act, [k, x]) => grant(act, g, k, x[3], x[2]).act, base)
    const own = (at, ks) => run(ks.filter(at).map((k) => [k, at(k)])), union = []
    // two claimed ends of one run: the better one, as a whole
    const total = (x, id) => Object.entries(x.paid || {}).reduce((a, [k, v]) => a + (k.split(':')[1] === id && Array.isArray(v) ? v[3] : 0), 0)
    for (const k of new Set([...nl, ...nr])) {
      const a = nl.includes(k) ? al(k) : null, z = nr.includes(k) ? ar(k) : null, id = k.split(':')[1]; let side = sideOf(id, g, l, r, localNewer); if (side === 'more') side = total(L, id) >= total(R, id) ? 'local' : 'remote'
      const gone = side && ((side === 'local' && !nl.includes(k)) || (side === 'remote' && !nr.includes(k))); if (gone) continue
      const x = a && z ? [...(side ? (side === 'local' ? a : z) : localNewer ? a : z)] : a || z; if (!x) continue; if (a && z) x[2] = [a[2], z[2]].sort()[0]; union.push([k, x])
    }
    const all = run(union), A = all.progress[g] || {}, OL = own(al, nl), OR = own(ar, nr), ol = OL.progress[g] || {}, or = OR.progress[g] || {}, prog = { ...out.progress[g], paid: { ...out.progress[g].paid, ...(A.paid || {}) } }
    const cost = (x) => spentOn(x?.tracks) - spentOn(B?.tracks)
    // the newest week: what older apps earned in it without amounts goes under the same cap
    const W = [l.week?.[g]?.wk, r.week?.[g]?.wk, all.week[g]?.wk].filter(Boolean).sort().at(-1), wk = (act, f) => (act.week?.[g]?.wk === W ? num(act.week[g][f]) : 0), over = {}
    if (W) { const now = { wk: W }; for (const [f, cap] of [['xp', PAY[g]?.capXp], ['tk', PAY[g]?.capTk]]) { const v = wk(all, f) + stock(Math.max(0, wk(l, f) - wk(OL, f)), Math.max(0, wk(r, f) - wk(OR, f))); over[f] = cap ? Math.max(0, v - cap) : 0; now[f] = v - over[f] } out = { ...out, week: { ...out.week, [g]: now } } }
    prog.xp = Math.max(0, num(A.xp) + stock(num(L.xp) - num(ol.xp), num(R.xp) - num(or.xp)) - (over.xp || 0))
    prog.tokens = Math.max(0, num(A.tokens) + stock(num(L.tokens) - num(ol.tokens) + cost(L), num(R.tokens) - num(or.tokens) + cost(R)) - (over.tk || 0) - cost(out.progress[g])) // every rank that is there is paid for once
    if (union.length) prog.lifetimeStats = { ...prog.lifetimeStats, ...(A.lifetimeStats || {}) }
    prog.unlocks = [...new Set([...(L.unlocks || []), ...(R.unlocks || []), ...MILESTONES.filter((m) => m.lv <= levelOf(prog.xp)).map((m) => `lv${m.lv}`)])]
    out = { ...out, progress: { ...out.progress, [g]: prog } }
  }
  return out
}

/** the ticket receipts both sides added: each once; one that both have in different sizes: the larger. A side whose older app wrote no amounts for a receipt the other side has too was paid the same.
 *  Order: the oldest week, then what is earned (rewards without a second chance last, so they are the ones that wait over the cap), then purchases in the order they were made */
function events(b, l, r) {
  const has = new Set(b?.done || []), fresh = (x) => (x?.done || []).filter((k) => !has.has(k)), nl = fresh(l), nr = fresh(r), sl = new Set(nl), sr = new Set(nr), at = (x, k) => (x?.amt?.[k]?.w ? x.amt[k] : null)
  const cls = (x) => (x.n < 0 || x.no ? 2 : x.k ? 1 : 0), order = (a) => a.sort((p, q) => String(p[1].w).localeCompare(String(q[1].w)) || cls(p[1]) - cls(q[1]) || (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0))
  const L = order(nl.map((k) => [k, at(l, k) || (sr.has(k) ? at(r, k) : null)]).filter((e) => e[1])), R = order(nr.map((k) => [k, at(r, k) || (sl.has(k) ? at(l, k) : null)]).filter((e) => e[1])), all = new Map(L)
  for (const [k, z] of R) { const a = all.get(k); all.set(k, !a ? z : { ...(z.no || (!a.no && z.n > a.n) ? z : a), w: [a.w, z.w].sort()[0] }) }
  return { L, R, all: order([...all]), keys: [...new Set([...nl, ...nr])] }
}
const sumOf = (a, f) => { const o = {}; for (const [, x] of a) for (const [k, n] of Object.entries(x[f] || {})) o[k] = (o[k] || 0) + n; return o }
/**
 * Tickets and everything that came or went with them: the balance, the things in the bag, equipment shards, FIAT and GOLD, cosmetics, the limits of the shop, the ledger. A purchase is one deal:
 * it stands when the tickets of both devices together can pay it and the shop still allows it, else all of it is undone (the ticket stays, the thing does not come).
 */
export function mergeDeals(b, l, r, out) {
  const T = (x) => x?.farm?.tickets || {}, tb = T(b), tl = T(l), tr = T(r), week = [tb.week, tl.week, tr.week].filter(Boolean).sort().at(-1); if (!week || !out.farm || (same(tb, tl) && same(tb, tr))) return out
  const E = events(tb, tl, tr), farm = { ...out.farm }
  // the shop's limits: what is used up already, and what older versions bought without a receipt
  const lim = (x) => `${x.i}|${x.l}`, used = (x, e) => (x?.farm?.exch?.[e.i]?.key === e.l ? num(x.farm.exch[e.i].n) : 0), n0 = {}; for (const [, x] of E.all) if (x.l && n0[lim(x)] == null) { const c0 = used(b, x), own = (s) => s.filter(([, y]) => y.l && !y.no && lim(y) === lim(x)).length; n0[lim(x)] = c0 + Math.max(0, used(l, x) - c0 - own(E.L)) + Math.max(0, used(r, x) - c0 - own(E.R)) }
  const run = (a, start, strict) => {
    const paid = {}, cnt = { ...n0 }, ok = []; for (const [, x] of a) if (x.g) paid[x.g] = Math.min(paid[x.g] ?? Infinity, x.u - x.n)
    let t = { ...tb, bal: num(tb.bal) + start.bal, got: num(tb.got) + start.got }
    for (const [k, x] of a) {
      if (x.no) { ok.push([k, x]); continue }
      if (x.n < 0) { if (strict && (num(t.bal) + x.n < 0 || (x.l && cnt[lim(x)] >= x.m))) { ok.push([k, { n: 0, w: x.w, no: 1 }]); continue } if (x.l) cnt[lim(x)]++; t = { ...t, bal: num(t.bal) + x.n }; ok.push([k, x]); continue }
      let n = x.n; if (x.g) { n = Math.max(0, x.u - paid[x.g]); paid[x.g] = Math.max(paid[x.g], x.u) } t = claimTickets(t, n, x.w, k, !!x.k).tickets; ok.push([k, x])
    }
    return { t: settleTickets(t, week), ok, cnt }
  }
  const zero = { bal: 0, got: 0 }, L = settleTickets(tl, week), R = settleTickets(tr, week), ol = run(E.L, zero).t, or = run(E.R, zero).t, rest = (f) => stock(num(L[f]) - num(ol[f]), num(R[f]) - num(or[f])), more = { bal: rest('bal'), got: 0 }
  const A = run(E.all, more, E.L.length > 0 && E.R.length > 0), pend = new Map((A.t.pend || []).map((p) => [p.key, p])); let bal = num(A.t.bal), got = num(A.t.got) + rest('got')
  // what waits for next week, by its sum (which reward waits depends on the order it was claimed in): an older app wrote no amounts
  const wait = (t) => (t.pend || []).reduce((a, p) => a + num(p.n), 0); let left = stock(wait(L) - wait(ol), wait(R) - wait(or))
  for (const p of [...(L.pend || []), ...(R.pend || [])]) if (left > 0 && !E.all.some(([k]) => k === p.key) && !pend.has(p.key)) { const n = Math.min(left, p.n); left -= n; pend.set(p.key, { ...p, n }) }
  for (const [k, p] of [...pend]) if (left < 0) { const n = Math.min(-left, p.n); left += n; if (p.n > n) pend.set(k, { ...p, n: p.n - n }); else pend.delete(k) }
  if (left > 0) pend.set(`merge:${week}:wait`, { key: `merge:${week}:wait`, at: Date.now(), n: left })
  if (got > TICKET_WEEK) { const n = Math.min(bal, got - TICKET_WEEK), k = `merge:${week}:${E.keys.length}`; got = TICKET_WEEK; bal -= n; if (n > 0) pend.set(k, { key: k, at: Date.now(), n }) }
  const amt = { ...(tb.amt || {}) }; for (const [k, x] of A.ok) amt[k] = x
  for (const t of [tl, tr]) for (const [k, x] of Object.entries(t.amt || {})) if (x.no) amt[k] = x // undone in an earlier merge stays undone
  farm.tickets = { ...farm.tickets, week, done: [...(tb.done || []), ...E.keys].slice(-300), amt: Object.fromEntries(Object.entries(amt).slice(-300)), pend: [...pend.values()], bal: Math.max(0, bal), got: Math.max(0, got) }
  // things: every receipt's things once; whatever else changed as before
  const goods = sumOf(A.ok, 'b'), gl = sumOf(E.L, 'b'), gr = sumOf(E.R, 'b'), bag = { ...(farm.bag || {}) }
  for (const k of new Set([...Object.keys(goods), ...Object.keys(gl), ...Object.keys(gr)])) { const get = k === '#shards' ? (x) => num(x?.farm?.eq?.shards) : (x) => num(x?.farm?.bag?.[k]), b0 = get(b), v = Math.max(0, b0 + (goods[k] || 0) + stock(get(l) - b0 - (gl[k] || 0), get(r) - b0 - (gr[k] || 0))); if (k === '#shards') farm.eq = { ...(farm.eq || {}), shards: v }; else if (v) bag[k] = v; else delete bag[k] }
  farm.bag = bag
  // the shop's counters
  for (const [, x] of A.ok) if (x.l) { const c = farm.exch?.[x.i]; if (!c || c.key <= x.l || !c.key) farm.exch = { ...(farm.exch || {}), [x.i]: { key: x.l, n: A.cnt[lim(x)] } } }
  // money of the game, cosmetics, ledger
  const o = { ...out, farm }, cash = sumOf(A.ok, 'c'), cl = sumOf(E.L, 'c'), cr = sumOf(E.R, 'c')
  for (const f of ['fiat', 'gold']) if (cl[f] || cr[f]) { const b0 = num(b?.[f]), x = num(l[f]) - b0 - (cl[f] || 0), y = num(r[f]) - b0 - (cr[f] || 0); o[f] = b0 + (cash[f] || 0) + (Math.abs(x - y) < 1e-9 ? x : x + y) }
  const off = new Set(Object.entries(amt).filter(([, x]) => x.no).map(([k]) => k)); if (off.size) {
    if (Array.isArray(o.econLog)) o.econLog = o.econLog.filter((e) => !off.has(e.rid))
    const gives = (a, c) => a.some(([, x]) => x.s === c); for (const c of new Set([...E.L, ...E.R].map(([, x]) => x.s).filter(Boolean))) if (!gives(A.ok, c) && !b?.cosmetics?.[c] && !(l.cosmetics?.[c] && !gives(E.L, c)) && !(r.cosmetics?.[c] && !gives(E.R, c))) { o.cosmetics = { ...(o.cosmetics || {}) }; delete o.cosmetics[c] }
  }
  return o
}
const RANK = { bronze: 1, silver: 2, gold: 3 }
/** of two medals for the same thing the better one */
export const bestMedal = (a, z) => ((RANK[a] || 0) >= (RANK[z] || 0) ? a : z)
