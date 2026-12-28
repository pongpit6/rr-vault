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
import { PAY } from './activities/progress'
import { TICKET_WEEK } from './missions'
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x)
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b)
/** paths matched per level ('*' = any key) */
export const SUM = ['fiat', 'gold']
export const STOCK = ['farm.bag.*', 'farm.potions', 'farm.eq.shards', 'farm.camp.sup', 'farm.hourly.bank', 'farm.meals', 'farm.tickets.bal', 'farm.fishing.pts', 'farm.duel.coin', 'farm.duel.dust', 'farm.duel.cards.*', 'farm.herb.inv.*', 'farm.pond.pts', 'farm.bench.it.*', 'farm.bench.part.*', 'farm.bench.pot.*']
const hit = (list, path) => list.some((p) => { const a = p.split('.'), b = path.split('.'); return a.length === b.length && a.every((x, i) => x === '*' || x === b[i]) })

/** receipts one side added since the common copy */
const added = (b, x) => Object.keys(x || {}).filter((k) => !(b || {})[k])
const apart = (l, r) => l.length > 0 && r.length > 0 && !l.some((k) => r.includes(k))
const num = (x) => (typeof x === 'number' ? x : 0)
/** EXP and tokens of an activity: two devices that were paid for DIFFERENT days both keep what they earned (inside the week's cap); the same day counts once */
function earned(b, l, r, out) {
  for (const g of Object.keys(out.progress || {})) {
    const B = b.progress?.[g], L = l.progress?.[g], R = r.progress?.[g]; if (!L || !R || !apart(added(B?.paid, L.paid), added(B?.paid, R.paid))) continue
    const wb = b.week?.[g], wl = l.week?.[g], wr = r.week?.[g], P = PAY[g], sameWk = wl && wr && wl.wk === wr.wk, wk0 = sameWk && wb?.wk === wl.wk ? wb : null, prog = { ...out.progress[g] }, week = sameWk ? { ...out.week[g] } : null
    for (const [f, w, cap] of [['xp', 'xp', P?.capXp], ['tokens', 'tk', P?.capTk]]) {
      let v = num(B?.[f]) + (num(L[f]) - num(B?.[f])) + (num(R[f]) - num(B?.[f])); if (sameWk) { const sum = num(wk0?.[w]) + (num(wl[w]) - num(wk0?.[w])) + (num(wr[w]) - num(wk0?.[w])), over = cap ? Math.max(0, sum - cap) : 0; v -= over; week[w] = sum - over } prog[f] = Math.max(0, v)
    }
    out = { ...out, progress: { ...out.progress, [g]: prog }, ...(week ? { week: { ...out.week, [g]: week } } : {}) }
  }
  return out
}
/** tickets: every receipt is kept; two devices that were paid for different things both keep theirs, never more than the week allows */
function ticketsOf(b, l, r, out) {
  const set = (x) => Object.fromEntries((x?.done || []).map((k) => [k, 1])), B = set(b), al = added(B, set(l)), ar = added(B, set(r)); if (!al.length && !ar.length) return out
  const done = [...new Set([...(b.done || []), ...(r.done || []), ...(l.done || [])])].slice(-300); if (!apart(al, ar) || l.week !== r.week) return { ...out, done }
  const b0 = b.week === l.week ? b : {}, got = num(b0.got) + (num(l.got) - num(b0.got)) + (num(r.got) - num(b0.got)), over = Math.max(0, got - TICKET_WEEK), pend = new Map([...(r.pend || []), ...(l.pend || [])].map((x) => [x.key, x]))
  return { ...out, done, got: got - over, bal: Math.max(0, num(b.bal) + (num(l.bal) - num(b.bal)) + (num(r.bal) - num(b.bal)) - over), ...(l.pend || r.pend ? { pend: [...pend.values()] } : {}) }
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
  // a new week or month on one device, the old run on the other: two different runs are never mixed, the later one stays
  if (/^farm\.act\.runs\.\w+$/.test(path) && isObj(local) && isObj(remote) && local.id && remote.id && local.id !== remote.id) return String(local.id) > String(remote.id) ? local : remote
  if (isObj(local) && isObj(remote)) {
    const b = isObj(base) ? base : {}, out = {}
    for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const p = path ? `${path}.${k}` : k
      if (!(k in local)) { if (!(k in b) || !same(b[k], remote[k])) out[k] = remote[k]; continue } // deleted here and untouched there → stays deleted
      if (!(k in remote)) { if (!(k in b) || !same(b[k], local[k])) out[k] = local[k]; continue }
      out[k] = merge3(b[k], local[k], remote[k], p, localNewer)
    }
    if (path === 'farm.act') return earned(b, local, remote, out)
    if (path === 'farm.tickets') return ticketsOf(b, local, remote, out)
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
