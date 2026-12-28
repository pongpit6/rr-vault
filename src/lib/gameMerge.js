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
import { MILESTONES, PAY, levelOf } from './activities/progress'
import { TICKET_WEEK, settleTickets } from './missions'
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x)
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b)
/** paths matched per level ('*' = any key) */
export const SUM = ['fiat', 'gold']
export const STOCK = ['farm.bag.*', 'farm.potions', 'farm.eq.shards', 'farm.camp.sup', 'farm.hourly.bank', 'farm.meals', 'farm.tickets.bal', 'farm.fishing.pts', 'farm.duel.coin', 'farm.duel.dust', 'farm.duel.cards.*', 'farm.herb.inv.*', 'farm.pond.pts', 'farm.bench.it.*', 'farm.bench.part.*', 'farm.bench.pot.*']
const hit = (list, path) => list.some((p) => { const a = p.split('.'), b = path.split('.'); return a.length === b.length && a.every((x, i) => x === '*' || x === b[i]) })

/** receipts one side added since the common copy */
const added = (b, x) => Object.keys(x || {}).filter((k) => !(b || {})[k])
const num = (x) => (typeof x === 'number' ? x : 0)
/** EXP and tokens of an activity, put together receipt by receipt (progress.js grant: paid[key] = [xp, tokens]): a day both devices were paid for counts once,
 *  every other day counts, inside the week's cap. What was spent or came without a receipt is added from both sides */
function earned(b, l, r, out) {
  for (const g of Object.keys(out.progress || {})) {
    const B = b.progress?.[g], L = l.progress?.[g], R = r.progress?.[g]; if (!L || !R) continue
    const nl = added(B?.paid, L.paid), nr = added(B?.paid, R.paid); if (!nl.length || !nr.length || [...nl, ...nr].some((k) => !Array.isArray((L.paid || {})[k] || (R.paid || {})[k]))) continue
    const all = [...new Set([...nl, ...nr])], pay = (k) => L.paid?.[k] || R.paid[k], sum = (ks, i) => ks.reduce((a, k) => a + pay(k)[i], 0)
    const wl = l.week?.[g], wr = r.week?.[g], same0 = wl && wr && wl.wk === wr.wk, wb = same0 && b.week?.[g]?.wk === wl.wk ? b.week[g] : null, prog = { ...out.progress[g] }, week = same0 ? { ...out.week[g] } : null
    for (const [f, w, cap, i] of [['xp', 'xp', PAY[g]?.capXp, 0], ['tokens', 'tk', PAY[g]?.capTk, 1]]) {
      const v0 = num(B?.[f]), rest = (x, ks) => num(x[f]) - v0 - sum(ks, i); let v = v0 + rest(L, nl) + rest(R, nr) + sum(all, i)
      if (week) { const w0 = num(wb?.[w]), at = Math.max(w0 + sum(all, i), num(wl[w]), num(wr[w])), over = cap ? Math.max(0, at - cap) : 0; v -= over; week[w] = at - over } prog[f] = Math.max(0, v)
    }
    prog.unlocks = [...new Set([...(L.unlocks || []), ...(R.unlocks || []), ...MILESTONES.filter((m) => m.lv <= levelOf(prog.xp)).map((m) => `lv${m.lv}`)])]
    out = { ...out, progress: { ...out.progress, [g]: prog }, ...(week ? { week: { ...out.week, [g]: week } } : {}) }
  }
  return out
}
/** tickets the same way (missions.js: amt[key] = [paid, keeps the rest?]): the shared copy is settled into the week first, each receipt is paid once, and what a
 *  one-time reward has over the week's cap waits for the next week */
function ticketsOf(b0, l0, r0, out) {
  const week = [b0.week, l0.week, r0.week].filter(Boolean).sort().at(-1); if (!week) return out
  const [b, l, r] = [b0, l0, r0].map((x) => settleTickets(x, week)), has = new Set(b.done || []), nl = (l.done || []).filter((k) => !has.has(k)), nr = (r.done || []).filter((k) => !has.has(k)), all = [...new Set([...nl, ...nr])], both = nl.filter((k) => nr.includes(k))
  const done = [...new Set([...(b.done || []), ...all])].slice(-300), amt = (k) => l.amt?.[k] || r.amt?.[k]; if (both.some((k) => !amt(k))) return { ...out, done } // paid before receipts had amounts: the larger one, as before
  const paid = (x, ks) => ks.reduce((a, k) => a + (x.amt?.[k]?.[0] || 0), 0), rest = (x, ks, f) => num(x[f]) - num(b[f]) - paid(x, ks); let bal = num(b.bal) + rest(l, nl, 'bal') + rest(r, nr, 'bal'), got = num(b.got) + rest(l, nl, 'got') + rest(r, nr, 'got')
  const wait = new Map([...(b.pend || []), ...(l.pend || []), ...(r.pend || [])].map((p) => [p.key, p])), more = {}
  for (const k of all) { const a = amt(k); if (!a) continue; const p = wait.get(k), owed = a[0] + (p?.n || 0), give = Math.max(0, Math.min(owed, TICKET_WEEK - got)); bal += give; got += give; more[k] = [give, a[1]]; if (owed > give && a[1]) wait.set(k, { key: k, at: p?.at || Date.now(), n: owed - give }); else wait.delete(k) }
  if (got > TICKET_WEEK) { const n = got - TICKET_WEEK, k = `merge:${week}`; got -= n; bal -= n; wait.set(k, { key: k, at: Date.now(), n }); all.push(k) } // paid by an older version, without amounts
  const left = [...wait.values()].filter((p) => all.includes(p.key) || (b.pend || []).some((q) => q.key === p.key) || !has.has(p.key))
  return { ...out, week, done, amt: { ...(b.amt || {}), ...more }, bal: Math.max(0, bal), got: Math.max(0, got), pend: left }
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
