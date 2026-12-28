/**
 * Three-way merge of the game document (item "rpg") when two devices changed it since they last agreed with the server.
 * base = the copy both started from (kept on each device after every successful pull/push), local = this device, remote = the server.
 *
 * Rules (per field, recursively):
 * - only one side changed it → take that side;
 * - FIAT/GOLD adjustments (data.fiat, data.gold: only changed by the player's own buys/rewards, may be negative)
 *   → base + both changes, so FIAT spent on one phone and earned on the other both count;
 * - farm stock (bag items, potions, shards, supplies, meals, hourly bank): both devices may replay the same idle hours,
 *   so changes in the SAME direction take the larger one (no double loot), opposite directions add up (spent here, earned there);
 *   never below 0;
 * - any other number changed on both sides (kills, dex, XP, counters, levels, ranks) → the larger one, so progress is never lost;
 * - both changed an object → merge its keys the same way (a key added on either side is kept);
 * - both changed a string/boolean/array (choices, logs, settings) → the side with the newer rev.
 * A key is removed only if one side removed it and the other did not change it.
 */
import { MILESTONES, grant, levelOf } from './activities/progress'
import { TICKET_WEEK, claimTickets, settleTickets } from './missions'
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x)
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b)
/** paths matched per level ('*' = any key) */
export const SUM = ['fiat', 'gold']
export const STOCK = ['farm.bag.*', 'farm.potions', 'farm.eq.shards', 'farm.camp.sup', 'farm.hourly.bank', 'farm.meals', 'farm.tickets.bal', 'farm.fishing.pts', 'farm.duel.coin', 'farm.duel.dust', 'farm.duel.cards.*', 'farm.herb.inv.*', 'farm.pond.pts', 'farm.bench.it.*', 'farm.bench.part.*', 'farm.bench.pot.*']
const hit = (list, path) => list.some((p) => { const a = p.split('.'), b = path.split('.'); return a.length === b.length && a.every((x, i) => x === '*' || x === b[i]) })

/** receipts one side added since the common copy */
const added = (b, x) => Object.keys(x || {}).filter((k) => !(b || {})[k])
const num = (x) => (typeof x === 'number' ? x : 0)
/** new receipts of both sides, one entry a key, oldest week first. Of a day both were paid for the newer device's receipt counts (its result is the one that stays), in the earlier week */
function both(nl, nr, L, R, wkAt, localNewer) {
  const out = []; for (const k of new Set([...nl, ...nr])) { const a = L[k], z = R[k], x = a && z ? [...(localNewer ? a : z)] : [...(a || z)]; if (a && z) x[wkAt] = [a[wkAt], z[wkAt]].sort()[0]; out.push([k, x]) } return out.sort((p, q) => String(p[1][wkAt]).localeCompare(String(q[1][wkAt])))
}
/** EXP and tokens of an activity: the receipts of both devices are granted again from the shared copy, week by week, so a day counts once and the caps hold.
 *  What a device changed without a receipt (tokens it spent) is what it has more or less than its own receipts explain */
function earned(b, l, r, out, localNewer) {
  for (const g of Object.keys(out.progress || {})) {
    const B = b.progress?.[g], L = l.progress?.[g], R = r.progress?.[g]; if (!L || !R) continue
    const nl = added(B?.paid, L.paid), nr = added(B?.paid, R.paid), whole = (x, k) => Array.isArray(x.paid?.[k]) && x.paid[k].length > 3; if (!nl.length || !nr.length || !nl.every((k) => whole(L, k)) || !nr.every((k) => whole(R, k))) continue
    const base = { progress: { [g]: B || {} }, week: b.week?.[g] ? { [g]: b.week[g] } : {} }, run = (l1) => l1.reduce((act, [k, x]) => grant(act, g, k, x[3], x[2]).act, base), own = (x, ks) => run(both(ks, [], x.paid, {}, 2)).progress[g], all = run(both(nl, nr, L.paid, R.paid, 2, localNewer)), A = all.progress[g], ol = own(L, nl), or = own(R, nr), prog = { ...out.progress[g], lifetimeStats: { ...out.progress[g].lifetimeStats, ...A.lifetimeStats }, paid: { ...out.progress[g].paid, ...A.paid } }
    for (const f of ['xp', 'tokens']) prog[f] = Math.max(0, num(A[f]) + (num(L[f]) - num(ol[f])) + (num(R[f]) - num(or[f])))
    prog.unlocks = [...new Set([...(L.unlocks || []), ...(R.unlocks || []), ...MILESTONES.filter((m) => m.lv <= levelOf(prog.xp)).map((m) => `lv${m.lv}`)])]
    out = { ...out, progress: { ...out.progress, [g]: prog }, week: { ...out.week, [g]: all.week[g] } }
  }
  return out
}
/** tickets the same way (missions.js: amt[key] = [worth, keeps the rest?, week]): claimed again from the shared copy, so a receipt pays once, last week's debt is settled once
 *  and what a one-time reward has over the week's cap waits for the next week */
function ticketsOf(b, l, r, out, localNewer) {
  const week = [b.week, l.week, r.week].filter(Boolean).sort().at(-1); if (!week) return out
  const has = new Set(b.done || []), fresh = (x) => (x.done || []).filter((k) => !has.has(k)), nl = fresh(l), nr = fresh(r), known = (x) => (k) => Array.isArray(x.amt?.[k]) && x.amt[k].length > 2
  if (!nl.every(known(l)) || !nr.every(known(r))) return { ...out, done: [...new Set([...(b.done || []), ...nr, ...nl])].slice(-300) } // paid by an older version: the larger balance, as before
  const run = (l1) => settleTickets(l1.reduce((t, [k, x]) => claimTickets(t, x[0], x[2], k, !!x[1]).tickets, b), week), A = run(both(nl, nr, l.amt || {}, r.amt || {}, 2, localNewer)), at = (x) => settleTickets(x, week), L = at(l), R = at(r), ol = run(both(nl, [], l.amt || {}, {}, 2)), or = run(both(nr, [], r.amt || {}, {}, 2)), rest = (f) => num(L[f]) - num(ol[f]) + (num(R[f]) - num(or[f]))
  return { ...out, week, done: A.done || out.done, amt: A.amt || {}, pend: A.pend || [], bal: Math.max(0, num(A.bal) + rest('bal')), got: Math.max(0, Math.min(TICKET_WEEK, num(A.got) + rest('got'))) }
}
/** one period of an activity on two devices: 'local' | 'remote' = take that one whole, null = the same run, put it together */
function oneRun(l, r, localNewer) {
  if (l.id !== r.id) return String(l.id) > String(r.id) ? 'local' : 'remote' // a new week or month here, the old one there
  if (!l.run || !r.run || (same(l.run, r.run) && l.startDay === r.startDay)) return null
  const n = (x) => (x.actions || []).length; return n(l) !== n(r) ? (n(l) > n(r) ? 'local' : 'remote') : localNewer ? 'local' : 'remote' // started twice with other choices: results of one never count in the other
}
function merge3(base, local, remote, path, localNewer) {
  if (same(local, remote)) return local
  if (same(base, local)) return remote
  if (same(base, remote)) return local
  if (typeof local === 'number' && typeof remote === 'number') {
    const b = typeof base === 'number' ? base : 0, dl = local - b, dr = remote - b
    if (hit(SUM, path)) return b + dl + dr
    if (hit(STOCK, path)) return Math.max(0, b + (Math.sign(dl) === Math.sign(dr) ? (Math.abs(dl) > Math.abs(dr) ? dl : dr) : dl + dr))
    return Math.max(local, remote)
  }
  // a new week or month on one device, the old run on the other: or the same week begun twice with other choices: two runs are never mixed
  if (/^farm\.act\.runs\.\w+$/.test(path) && isObj(local) && isObj(remote) && local.id && remote.id) { const w = oneRun(local, remote, localNewer); if (w) return w === 'local' ? local : remote }
  if (isObj(local) && isObj(remote)) {
    const b = isObj(base) ? base : {}, out = {}
    for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const p = path ? `${path}.${k}` : k
      if (!(k in local)) { if (!(k in b) || !same(b[k], remote[k])) out[k] = remote[k]; continue } // deleted here and untouched there → stays deleted
      if (!(k in remote)) { if (!(k in b) || !same(b[k], local[k])) out[k] = local[k]; continue }
      out[k] = merge3(b[k], local[k], remote[k], p, localNewer)
    }
    if (path === 'farm.act') return earned(b, local, remote, out, localNewer)
    if (path === 'farm.tickets') return ticketsOf(b, local, remote, out, localNewer)
    return out
  }
  // the game ledger: keep every entry from both devices (by id, or time+text for old entries), oldest first
  if (path === 'econLog' && Array.isArray(local) && Array.isArray(remote)) {
    const key = (e) => e.id || `${e.at}|${e.text}|${e.fiat || 0}|${e.gold || 0}`, seen = new Map()
    for (const e of [...remote, ...local]) seen.set(key(e), e)
    return [...seen.values()].sort((a, b) => String(a.at).localeCompare(String(b.at))).slice(-300)
  }
  // the days of an activity (activities/modes.js): one entry a day. Both devices' days are kept; of the same day the newer device's
  if (/^farm\.act\.runs\.\w+\.(actions|paid)$/.test(path) && Array.isArray(local) && Array.isArray(remote)) {
    const [a, b] = localNewer ? [local, remote] : [remote, local], has = new Set(a.map((x) => x?.u ?? JSON.stringify(x)))
    const l = [...a, ...b.filter((x) => (path.endsWith('.paid') || x?.u) && !has.has(x?.u ?? JSON.stringify(x)))]
    return path.endsWith('.paid') ? l : l.map((x, i) => [x, i]).sort((x, y) => (x[0].d ?? x[0].k ?? 0) - (y[0].d ?? y[0].k ?? 0) || x[1] - y[1]).map((x) => x[0])
  }
  if (local === undefined) return remote
  if (remote === undefined) return local
  return localNewer ? local : remote
}
/** merged data + whether it differs from what the server has (then it must be pushed) */
export function mergeGame3(base, local, remote) {
  const data = merge3(base, local.data, remote.data, '', local.rev > remote.rev)
  return { data, push: !same(data, remote.data) }
}
