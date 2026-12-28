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

const RUNS = new Set(['siege', 'boss', 'tourney', 'trail', 'craft']) // their days hang together; a mission and a puzzle stand alone
/** EXP and tokens of every activity */
export function mergeProgress(b, l, r, out, localNewer) {
  for (const g of Object.keys(out.progress || {})) {
    const B = b.progress?.[g], L = l.progress?.[g], R = r.progress?.[g]; if (!L || !R) continue
    const fresh = (x) => Object.keys(x.paid || {}).filter((k) => !(B?.paid || {})[k]), full = (v) => (Array.isArray(v) && v.length > 3 ? v : null), nl = fresh(L), nr = fresh(R)
    if (![...nl.map((k) => L.paid[k]), ...nr.map((k) => R.paid[k])].every(full)) continue // an older app was here
    const base = { progress: B ? { [g]: B } : {}, week: b.week?.[g] ? { [g]: b.week[g] } : {} }, order = (a) => a.sort((p, q) => String(p[1][2]).localeCompare(String(q[1][2]))), run = (a) => order(a).reduce((act, [k, x]) => grant(act, g, k, x[3], x[2]).act, base)
    const ol = run(nl.map((k) => [k, L.paid[k]])).progress[g] || {}, or = run(nr.map((k) => [k, R.paid[k]])).progress[g] || {}; if (num(L.xp) !== num(ol.xp) || num(R.xp) !== num(or.xp)) continue
    // two claimed ends of one run: the better one, as a whole
    const union = [], more = (v) => num(v[0]) * 1000 + num(v[1]); let whole = true; const total = (x, id) => Object.entries(x.paid || {}).reduce((a, [k, v]) => a + (k.split(':')[1] === id && Array.isArray(v) ? v[3] : 0), 0)
    for (const k of new Set([...nl, ...nr])) {
      const a = nl.includes(k) ? L.paid[k] : null, z = nr.includes(k) ? R.paid[k] : null, id = k.split(':')[1]; let side = sideOf(id, g, l, r, localNewer); if (side === 'more') side = total(L, id) >= total(R, id) ? 'local' : 'remote'
      if ((side === 'local' && !a) || (side === 'remote' && !z)) { whole = false; continue }
      let x = a || z; if (a && z) {
        const one = (side ? side === 'local' : localNewer) ? a : z, best = more(a) === more(z) ? null : more(a) > more(z) ? a : z
        if (a[3] === z[3]) x = best || (a[2] < z[2] ? a : z) // the same result claimed on both sides of Monday: the week in which it brought more
        else if (a[2] !== z[2] || !RUNS.has(g)) x = best || one // two results in two weeks, or of a mission or a puzzle: one receipt as it is, never the result of one with the week of the other
        else { x = one; whole = false } // two results in one week: the run that stays
      }
      union.push([k, x])
    }
    const all = run(union), A = all.progress[g] || {}, prog = { ...out.progress[g], paid: { ...out.progress[g].paid, ...(A.paid || {}) } }, cost = (x) => spentOn(x?.tracks) - spentOn(B?.tracks)
    const least = (f) => (whole ? Math.max(num(A[f]), num(ol[f]), num(or[f])) : num(A[f])), wks = [l.week?.[g], r.week?.[g]], now = [...wks.map((w) => w?.wk), all.week[g]?.wk].filter(Boolean).sort().at(-1), at = now ? (all.week[g]?.wk === now ? all.week[g] : { wk: now, xp: 0, tk: 0 }) : null // never less than one device alone had
    if (at) all.week = { ...all.week, [g]: at }
    if (whole && at) for (const w of wks) if (w?.wk === at.wk) all.week[g] = { ...all.week[g], xp: Math.max(num(all.week[g].xp), num(w.xp)), tk: Math.max(num(all.week[g].tk), num(w.tk)) }
    prog.xp = least('xp'); prog.tokens = Math.max(0, least('tokens') + stock(num(L.tokens) - num(ol.tokens) + cost(L), num(R.tokens) - num(or.tokens) + cost(R)) - cost(out.progress[g])) // every rank that is there is paid for once
    if (union.length) prog.lifetimeStats = { ...prog.lifetimeStats, ...(A.lifetimeStats || {}) }
    prog.unlocks = [...new Set([...(L.unlocks || []), ...(R.unlocks || []), ...MILESTONES.filter((m) => m.lv <= levelOf(prog.xp)).map((m) => `lv${m.lv}`)])]
    out = { ...out, progress: { ...out.progress, [g]: prog }, ...(all.week[g] ? { week: { ...out.week, [g]: all.week[g] } } : {}) }
  }
  return out
}

// ---- tickets and everything that came or went with them: the balance, things in the bag, equipment shards, FIAT and GOLD, cosmetics, the limits of the shop, the ledger
const T = (x) => x?.farm?.tickets || {}, owes = (t) => num(t.bal) + (t.pend || []).reduce((a, p) => a + num(p.n), 0), slot = (x) => `${x.i}|${x.l}`
const sumOf = (a, f) => { const o = {}; for (const [, x] of a) for (const [k, n] of Object.entries(x[f] || {})) o[k] = (o[k] || 0) + n; return o }
/** Order: first what is earned, the oldest week first (rewards without a second chance before the others, so those are the ones that wait over the cap), then the purchases as they were made */
const cls = (x) => (x.n < 0 || x.no ? 2 : x.k ? 1 : 0), wk = (x) => (cls(x) === 2 ? '~' : String(x.w)), order = (a) => a.sort((p, q) => (wk(p[1]) < wk(q[1]) ? -1 : wk(p[1]) > wk(q[1]) ? 1 : cls(p[1]) - cls(q[1]) || (p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0)))
/** what a receipt brought where it was claimed (minus = spent) */
const brought = (x) => (x.no ? 0 : num(x.a ?? x.n)), earned = (E) => E.reduce((s, [, x]) => s + (x.n > 0 ? brought(x) : 0), 0)
/** the receipts a document has that the shared copy has not; null = one without its amount: an older app */
function freshOf(b, x) {
  const seen = new Set((b?.farm?.msLog || []).map((e) => e.at)); if ((x?.farm?.msLog || []).some((e) => !e.rid && !seen.has(e.at))) return null // a mission brought home by an older app: over the cap it leaves no trace in the tickets
  const has = new Set(T(b).done || []), t = T(x), a = []; for (const k of t.done || []) if (!has.has(k)) { const e = t.amt?.[k]; if (!e?.w) return null; a.push([k, e]) } return order(a)
}
/** the receipts of both sides, each once; one that both have in different sizes (a mission answered in two ways, or cut by the cap here and not there): the larger number of everything in it */
const most = (p, q) => { if (!p || !q) return p || q; const o = { ...p }; for (const [k, n] of Object.entries(q)) o[k] = Math.max(num(o[k]), n); return o }
function union(L, R) {
  const all = new Map(L); for (const [k, z] of R) {
    const a = all.get(k); if (!a) { all.set(k, z); continue }
    const x = { ...(z.n > a.n ? z : a), w: brought(a) === brought(z) ? [a.w, z.w].sort()[0] : brought(a) > brought(z) ? a.w : z.w }; if (x.a != null) x.a = Math.max(brought(a), brought(z)); for (const f of ['b', 'c']) if (a[f] || z[f]) x[f] = most(a[f], z[f]); all.set(k, x)
  }
  return order([...all])
}
/** one side knows everything the other does: its tickets are right as they are */
const knows = (R, L) => { const m = new Map(R); return L.every(([k, x]) => same(m.get(k), x)) }
/** what each device alone had already: `all` = what its receipts brought, `free` = tickets it could spend, `got` = this week's count. The merge never leaves less */
const spent = (E) => E.reduce((s, [, x]) => s - (x.n < 0 && !x.no ? x.n : 0), 0)
const floor = (b, l, r, EL, ER, week) => { const L = settleTickets(T(l), week), R = settleTickets(T(r), week); return { wks: opened(b, l, r), all: Math.max(earned(EL), earned(ER)), free: Math.max(num(L.bal) + spent(EL), num(R.bal) + spent(ER)), got: Math.max(0, ...[l, r].map((x) => (T(x).week === week ? num(T(x).got) : 0))) } }
/** the weeks a device was open in since the shared copy: in each of them something that waited was paid */
const opened = (b, ...ds) => [...new Set(ds.flatMap((d) => [...(T(d).wks || []), T(d).week]))].filter((w) => w && !(w <= T(b).week)).sort()
const turn = (t, week, wks) => { for (const w of wks) if (w < week && !(w <= t.week)) t = settleTickets(t, w); return !t.week || t.week < week ? settleTickets(t, week) : t }
/** the rewards of a list from the shared copy on, up to `week` */
function earn(b, wins, week, min) {
  const paid = {}, got = {}; for (const [, x] of wins) if (x.g) paid[x.g] = Math.min(paid[x.g] ?? Infinity, x.u - x.n)
  let t = { ...T(b) }; for (const [k, x] of wins) {
    let n = x.n; if (x.g) { n = Math.max(0, x.u - paid[x.g]); paid[x.g] = Math.max(paid[x.g], x.u) } if (!x.k) n = Math.min(n, brought(x)) // what the cap once cut is gone
    const c = claimTickets(turn(t, x.w, min.wks), n, x.w, k, !!x.k); t = c.tickets; got[k] = c.added + c.pending
  }
  t = turn(t, week, min.wks); let short = min.all - Object.values(got).reduce((s, n) => s + n, 0) // the same reward in two weeks must not push out another one that was paid
  for (const [k, x] of wins) if (short > 0 && !x.k && got[k] < brought(x)) { const n = Math.min(short, brought(x) - got[k]), now = Math.min(n, Math.max(0, TICKET_WEEK - num(t.got))); got[k] += n; short -= n; t = { ...t, bal: num(t.bal) + now, got: num(t.got) + now, pend: n > now ? [...(t.pend || []), { key: k, n: n - now, at: Date.now() }] : t.pend } }
  return { t, got }
}
/** what a device could spend already does not wait, and what it counted this week is counted (an older app notes no weeks) */
function lift(t, free, got) {
  let miss = free - num(t.bal), now = 0; const pend = []; for (const p of t.pend || []) { const n = Math.max(0, Math.min(miss, p.n)); miss -= n; now += n; if (p.n > n) pend.push({ ...p, n: p.n - n }) }
  return { ...t, bal: num(t.bal) + now, pend, got: Math.max(Math.min(TICKET_WEEK, num(t.got) + now), got) }
}
/** play receipts from the shared copy on. With `off` a purchase that the tickets do not pay or the shop does not allow is left out and noted there */
function play(b, list, week, min, off = null) {
  const buys = list.filter(([, x]) => x.n < 0 && !x.no), wins = list.filter(([, x]) => x.n >= 0 && !x.no), cnt = {}
  const e = earn(b, wins, week, min); let t = lift(e.t, min.free, min.got)
  for (const [k, x] of buys) {
    if (x.l) cnt[slot(x)] ??= b?.farm?.exch?.[x.i]?.key === x.l ? num(b.farm.exch[x.i].n) : 0
    if (off && (num(t.bal) + x.n < 0 || (x.l && cnt[slot(x)] >= x.m))) { off.push(k); continue }
    if (x.l) cnt[slot(x)]++; t = { ...t, bal: num(t.bal) + x.n }
  }
  return { t, cnt, got: e.got }
}
/** another version of a receipt that a document has already: whatever it brought changes with it. x.no = a purchase taken back as a whole, for good: the tickets return, what it gave goes */
const GONE = (x) => ({ n: 0, w: x.w, no: 1 })
function rewrite(d, k, x) {
  const t = T(d), v = t.amt?.[k]; if (!v || same(v, x)) return d
  const dt = brought(x) - brought(v), amt = { ...t.amt, [k]: x }, farm = { ...d.farm, tickets: { ...t, bal: num(t.bal) + dt, amt, ...(v.n > 0 && t.week === v.w ? { got: Math.max(0, Math.min(TICKET_WEEK, num(t.got) + dt)) } : {}) } }, o = { ...d, farm }
  for (const i of new Set([...Object.keys(v.b || {}), ...Object.keys(x.b || {})])) { const n = num(x.b?.[i]) - num(v.b?.[i]); if (!n) continue; if (i === '#shards') farm.eq = { ...farm.eq, shards: Math.max(0, num(farm.eq?.shards) + n) }; else { farm.bag = { ...farm.bag, [i]: num(farm.bag?.[i]) + n }; if (farm.bag[i] <= 0) delete farm.bag[i] } }
  for (const f of ['fiat', 'gold']) { const n = num(x.c?.[f]) - num(v.c?.[f]); if (n) o[f] = num(o[f]) + n }
  if (!x.no) return o
  if (v.l && farm.exch?.[v.i]?.key === v.l) farm.exch = { ...farm.exch, [v.i]: { ...farm.exch[v.i], n: Math.max(0, num(farm.exch[v.i].n) - 1) } }
  if (v.s && o.cosmetics?.[v.s] && !Object.values(amt).some((y) => y.s === v.s)) { o.cosmetics = { ...o.cosmetics }; delete o.cosmetics[v.s] }
  if (Array.isArray(o.econLog)) o.econLog = o.econLog.filter((e) => e.rid !== k)
  return o
}
/**
 * Before anything is merged: a purchase is one deal. It stands when the tickets of both devices together can pay it and the shop still allows it, else all of it is undone, on every copy.
 * → { b, l, r, deal }: deal = the receipts to play (mergeDeals), or null when an older app changed tickets on one side.
 */
export function agree(b, l, r) {
  const A = [b, l, r].map((d) => T(d).amt || {}), put = (k, x) => { b = rewrite(b, k, x); l = rewrite(l, k, x); r = rewrite(r, k, x) }, all = (ks) => { for (const k of ks) { const x = [b, l, r].map((d) => T(d).amt?.[k]).find((y) => y && !y.no); if (x) put(k, GONE(x)) } }
  // what an earlier merge has settled about a receipt holds on every copy: taken back, or cut by a cap that the devices share
  all(new Set([...Object.entries(A[1]), ...Object.entries(A[2])].filter(([, x]) => x.no).map(([k]) => k)))
  for (const [k, x] of Object.entries(A[0])) { const now = [A[1][k], A[2][k]].filter((y) => y && !same(y, x)).sort((p, q) => (JSON.stringify(p) < JSON.stringify(q) ? -1 : 1))[0]; if (now && !x.no && !now.no) put(k, now) }
  const week = [b, l, r].map((x) => T(x).week).filter(Boolean).sort().at(-1), EL = freshOf(b, l), ER = freshOf(b, r); if (!week || !EL || !ER) return { b, l, r, deal: null }
  const mine = (x, E) => owes(T(b)) + E.reduce((s, [, y]) => s + brought(y), 0) === owes(T(x)); if (!mine(l, EL) || !mine(r, ER)) return { b, l, r, deal: null }
  const off = []; if (!knows(EL, ER) && !knows(ER, EL)) play(b, union(EL, ER), week, floor(b, l, r, EL, ER, week), off); if (!off.length) return { b, l, r, deal: { week, EL, ER } }
  all(off); return { b, l, r, deal: { week, EL: freshOf(b, l), ER: freshOf(b, r) } }
}
/** out = the documents merged field by field; tickets and what the receipts explain are played again from the shared copy */
export function mergeDeals(b, l, r, out, deal) {
  const tb = T(b), tl = T(l), tr = T(r); if (!out.farm?.tickets || same(tl, tr)) return out
  const done = [...new Set([...(tb.done || []), ...(tl.done || []), ...(tr.done || [])])].slice(-300), amt = Object.fromEntries(Object.entries({ ...tb.amt, ...tl.amt, ...tr.amt }).slice(-300)), farm = { ...out.farm }
  if (!deal) { // the old rule: the larger change of the balance; no receipt and nothing that waits for next week is forgotten
    const week = [tb.week, tl.week, tr.week].filter(Boolean).sort().at(-1); if (!week) return out
    const pend = new Map(), was = new Map((tb.pend || []).map((p) => [p.key, p])), of = (t, k) => (t.pend || []).find((p) => p.key === k)
    for (const [x, y] of [[tl, tr], [tr, tl]]) for (const p of x.pend || []) { const q = of(y, p.key); if (!q && (was.has(p.key) || (y.done || []).includes(p.key))) continue; pend.set(p.key, q && (was.has(p.key) ? q.n < p.n : q.n > p.n) ? q : p) } // paid on the other device already: it does not wait here
    farm.tickets = { ...farm.tickets, week, wks: [...new Set([...(tl.wks || []), ...(tr.wks || [])])].sort().slice(-12), done, ...(tl.amt || tr.amt ? { amt } : {}), pend: [...pend.values()], bal: Math.max(0, num(tb.bal) + stock(num(tl.bal) - num(tb.bal), num(tr.bal) - num(tb.bal))), got: Math.max(...[tl, tr].filter((t) => t.week === week).map((t) => num(t.got)), 0) }
    return { ...out, farm }
  }
  const { week, EL, ER } = deal, E = union(EL, ER), min = floor(b, l, r, EL, ER, week), all = [[r, ER, EL], [l, EL, ER]].filter(([d, a, z]) => knows(a, z) && opened(b, d).length === min.wks.length).map(([d]) => T(d))[0], A = play(b, E, week, min); for (const [k, x] of E) amt[k] = all || x.no || x.n < 0 ? x : { ...x, a: A.got[k] }
  if (all) A.t = lift(all, min.free - spent(E), min.got)
  farm.tickets = { ...farm.tickets, week, wks: [...new Set([...(tb.wks || []), ...min.wks])].slice(-12), done, amt, pend: A.t.pend || [], bal: Math.max(0, num(A.t.bal)), got: num(A.t.got) }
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
