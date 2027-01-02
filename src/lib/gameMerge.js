/**
 * Three-way merge of the game document (item "rpg") when two devices changed it since they last agreed with the server.
 * base = the copy both started from (kept on each device after every successful pull/push), local = this device, remote = the server.
 *
 * Rules (per field, recursively):
 * - only one side changed it → take that side;
 * - FIAT/GOLD adjustments (data.fiat, data.gold: only changed by the player's own buys/rewards, may be negative)
 *   → base + both changes, so FIAT spent on one phone and earned on the other both count;
 * - rewards and purchases with receipts (tickets, activity EXP and tokens, things that came with them): receipts.js pays every receipt once;
 * - farm stock (bag items, potions, shards, supplies, meals, hourly bank): both devices may replay the same idle hours,
 *   so changes in the SAME direction take the larger one (no double loot), opposite directions add up (spent here, earned there);
 *   never below 0;
 * - any other number changed on both sides (kills, dex, XP, counters, levels, ranks) → the larger one, so progress is never lost;
 * - both changed an object → merge its keys the same way (a key added on either side is kept);
 * - both changed a string/boolean/array (choices, logs, settings) → the side with the newer rev.
 * A key is removed only if one side removed it and the other did not change it.
 */
import { meet } from './walk/hurt'
import { agreed, mergeLast, mergeOn } from './walk/lease'
import { STAMP } from './walk/mons'
import { firstWalk, mergeWalk } from './walk/receipts'
import { plotMoney } from './townMerge'
import { landRules, mergeLand, newer as landNewer, WHOLE } from './land/merge'
import { agree, bestMedal, mergeDeals, mergeProgress, oneRun, stock } from './receipts'
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x)
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b)
/** paths matched per level ('*' = any key) */
export const SUM = ['fiat', 'gold']
export const STOCK = ['farm.bag.*', 'farm.potions', 'farm.eq.shards', 'farm.camp.sup', 'farm.hourly.bank', 'farm.meals', 'farm.tickets.bal', 'farm.fishing.pts', 'farm.duel.coin', 'farm.duel.dust', 'farm.duel.cards.*', 'farm.herb.inv.*', 'farm.pond.pts', 'farm.bench.it.*', 'farm.bench.part.*', 'farm.bench.pot.*', 'farm.walk.kit.*', 'farm.land.g.*']
const hit = (list, path) => list.some((p) => { const a = p.split('.'), b = path.split('.'); return a.length === b.length && a.every((x, i) => x === '*' || x === b[i]) })

/** records of one day, week or month, and the field that says which */
const PERIOD = [[/^farm\.(act\.help|merchant\.rush)$/, 'd'], [/^farm\.exch\.[^.]+$/, 'key'], [/^farm\.act\.(week\.\w+|journal)$/, 'wk'], [/^farm\.(herb|pond)\.sold$/, 'wk']]
function merge3(base, local, remote, path, localNewer) {
  if (same(local, remote)) return local
  if (same(base, local)) return remote
  if (same(base, remote)) return local
  // two periods are never mixed: the newer record stays. In the same one, a number that equals last period's is still today's: the shared copy says nothing about it
  const by = isObj(local) && isObj(remote) ? PERIOD.find(([re]) => re.test(path))?.[1] : null; if (by && local[by] && remote[by]) {
    if (path === 'farm.act.journal') { const st = [...new Map([...(remote.stickers || []), ...(local.stickers || [])].map((x) => [x.wk, x])).values()].sort((a, b) => String(a.wk).localeCompare(String(b.wk))); if (!same(st, local.stickers || [])) local = { ...local, stickers: st }; if (!same(st, remote.stickers || [])) remote = { ...remote, stickers: st } }
    if (local[by] !== remote[by]) return local[by] > remote[by] ? local : remote
    if (base?.[by] !== local[by]) base = undefined
  }
  if (typeof local === 'number' && typeof remote === 'number') {
    const b = typeof base === 'number' ? base : 0, dl = local - b, dr = remote - b
    if (hit(SUM, path)) return b + dl + dr
    if (hit(STOCK, path)) return Math.max(0, b + stock(dl, dr))
    return Math.max(local, remote)
  }
  // where the party stands and how it is: one record, the newer one as a whole, never a place from here with the wounds from there
  if (/^farm\.walk\.(at|idle|hold)$/.test(path) && local && remote) return (local.t || local.to || 0) >= (remote.t || remote.to || 0) ? local : remote
  if (WHOLE.test(path) && isObj(local) && isObj(remote)) return landNewer(path, local, remote) // a square of his land, a thing on it: never half from here and half from there
  if (path === 'farm.walk.on') return mergeOn(base, local, remote)
  // the deep of the hunt: tracks read today ('day:n'), gates opened, evenings had: the later and further one
  if (/^farm\.walk\.(qr|ru|fd)\.[^.]+$/.test(path) && typeof local === 'string' && typeof remote === 'string') return local > remote ? local : remote
  if (path === 'farm.walk.trailRun' && local && remote) {
    const latest = local.t > remote.t ? local : remote
    return {...latest, best: Math.max(local.best||0,remote.best||0)}
  }
  if (path === 'farm.walk.questTrail') return localNewer ? local : remote
  if (/^farm\.walk\.visits\.[^.]+$/.test(path) && local && remote) return local.day===remote.day ? (local.done>remote.done?local:remote) : (local.day>remote.day?local:remote)
  if (path === 'farm.walk.last') return mergeLast(local, remote)
  // a new week or month on one device, the old run on the other: or the same week begun twice with other choices: two runs are never mixed
  if (/^farm\.act\.runs\.\w+$/.test(path) && isObj(local) && isObj(remote) && local.id && remote.id) { const w = oneRun(local, remote, localNewer); if (w) return w === 'local' ? local : remote }
  if (/^farm\.cpuz\.[^.]+$/.test(path)) return bestMedal(local, remote)
  if (path === 'farm.cpWeekly' && local && remote) return local.week !== remote.week ? (local.week > remote.week ? local : remote) : { ...local, medal: bestMedal(local.medal, remote.medal) }
  if (isObj(local) && isObj(remote)) {
    const b = isObj(base) ? base : {}, out = {}
    for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const p = path ? `${path}.${k}` : k
      if (!(k in local)) { if (!(k in b) || !same(b[k], remote[k])) out[k] = remote[k]; continue } // deleted here and untouched there → stays deleted
      if (!(k in remote)) { if (!(k in b) || !same(b[k], local[k])) out[k] = local[k]; continue }
      out[k] = merge3(b[k], local[k], remote[k], p, localNewer)
    }
    if (path === 'farm.act') return mergeProgress(b, local, remote, out, localNewer)
    return out
  }
  // the game ledger: keep every entry from both devices (by id, or time+text for old entries), oldest first
  if (path === 'econLog' && Array.isArray(local) && Array.isArray(remote)) {
    const key = (e) => e.id || `${e.at}|${e.text}|${e.fiat || 0}|${e.gold || 0}`, seen = new Map()
    for (const e of [...remote, ...local]) seen.set(key(e), e)
    return [...seen.values()].sort((a, b) => String(a.at).localeCompare(String(b.at))).slice(-300)
  }
  // missions brought home: both devices' entries, the same one once (receipts.js tells an older app by an entry without a receipt)
  if (path === 'farm.msLog' && Array.isArray(local) && Array.isArray(remote)) return [...new Map([...remote, ...local].map((e) => [e.rid || e.at, e])).values()].sort((a, b) => a.at - b.at).slice(-20)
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
/** where every piece of equipment is: in the bag or on the stall, by its number */
const places = (d) => new Map([...(d?.farm?.eq?.bag || []).map((x) => [x.u, { in: 'bag', it: x }]), ...(d?.farm?.eq?.stall || []).map((x) => [x.item?.u, { in: 'stall', it: x.item, x }])])
/**
 * Bag and stall together, piece by piece, so a piece is in one place only: what either device sold or took apart is gone, what either one found stays,
 * and a piece one of them moved (listed, taken back) or worked on (made better, locked) is as that one left it. When both did, the newer device has the word.
 */
function mergeGear(b, l, r, out, localNewer) {
  if (!out?.farm?.eq || same(b?.farm?.eq, l?.farm?.eq) || same(b?.farm?.eq, r?.farm?.eq) || same(l?.farm?.eq, r?.farm?.eq)) return out
  const B = places(b), [N, O] = (localNewer ? [l, r] : [r, l]).map(places), bag = [], stall = []
  for (const u of new Set([...N.keys(), ...O.keys()])) {
    const n = N.get(u), o = O.get(u), was = B.get(u); if (was && (!n || !o)) continue
    const change = (k) => (!n ? o[k] : !o ? n[k] : was && same(n[k], was[k]) ? o[k] : n[k]), it = change('it') // of two, the one that changed
    if (change('in') === 'bag') { bag.push(it); continue }
    const x = n?.x && o?.x ? change('x') : n?.x || o?.x, seen = [n, o].map((q) => (q?.x?.at === x.at ? q.x.checked || '' : '')).sort().at(-1); stall.push({ ...x, item: it, ...(seen ? { checked: seen } : {}) })
  }
  return { ...out, farm: { ...out.farm, eq: { ...out.farm.eq, bag, ...(stall.length || out.farm.eq.stall ? { stall } : {}) } } }
}
/**
 * the clocks of the idle hunt and the camp only go forward: of two copies the one further on counts, whichever device is newer, so what was hunted, rested or worked and paid is not done again.
 * The clock of a worker belongs to his work: never the work of one device with the clock of the other, nor a clock of a camp that was broken since or of work that was given before (wses = since when he is at it).
 */
function clocks(out, l, r) {
  const f = out?.farm, two = [l?.farm, r?.farm], far = (a, b, k) => (a && b ? (new Date(b[k]) > new Date(a[k]) ? b : a) : a || b); if (!f) return out; const c = f.camp, o = { ...f }
  if (f.idleAt) o.idleAt = far(...two.map((x) => x?.idleAt && { t: x.idleAt }), 't')?.t || f.idleAt
  if (c?.on) { const same0 = two.filter((x) => x?.camp?.on && x.camp.since === c.since).map((x) => x.camp), q = far(same0[0], same0[1], 'restAt'), wt = {}
    for (const m of Object.keys(c.work || {})) { const w = far(...[0, 1].map((i) => (same0[i]?.wt?.[m]?.rid === c.work[m] && same0[i].wses?.[m]?.since === c.wses?.[m]?.since ? same0[i].wt[m] : null)), 'next'); if (w) wt[m] = w }
    o.camp = { ...c, ...(q?.restAt ? { restAt: q.restAt, ...(q.restAcc != null ? { restAcc: q.restAcc } : {}), ...(q.restDay ? { restDay: q.restDay } : {}) } : {}), ...(c.wt ? { wt } : {}) } }
  return same(o, f) ? out : { ...out, farm: o }
}
const field = (d, l, r) => { const f = d?.farm && meet(d.farm, l?.farm, r?.farm); return !f || f === d.farm ? d : { ...d, farm: f } }
/** a piece of equipment is worn once: two devices gave it to two of the four, the newer one is right */
function once(out, l, r, localNewer) {
  const worn = out?.farm?.eq?.worn; if (!worn) return out; const all = Object.entries(worn).flatMap(([m, s]) => Object.entries(s || {}).filter(([, u]) => u).map(([k, u]) => ({ m, k, u }))), first = {}, drop = []
  const [a, b] = (localNewer ? [l, r] : [r, l]).map((d) => d?.farm?.eq?.worn || {}); for (const x of all.sort((p, q) => (b[q.m]?.[q.k] === q.u) - (b[p.m]?.[p.k] === p.u)).sort((p, q) => (a[q.m]?.[q.k] === q.u) - (a[p.m]?.[p.k] === p.u))) if (first[x.u]) drop.push(x); else first[x.u] = x
  if (!drop.length) return out; const w = { ...worn }; for (const x of drop) { w[x.m] = { ...w[x.m] }; delete w[x.m][x.k] } return { ...out, farm: { ...out.farm, eq: { ...out.farm.eq, worn: w } } }
}
/** both copies with their clocks as the walks that ended say */
const told = (l, r) => { const last = mergeLast(l?.farm?.walk?.last, r?.farm?.walk?.last); return last.length ? [l, r].map((d) => { const f = agreed(d?.farm, last); return f === d?.farm ? d : { ...d, farm: f } }) : [l, r] }
/** merged data + whether it differs from what the server has (then it must be pushed) */
export function mergeGame3(base, local, remote) {
  const { b: b0, l: l0, r: r0, deal } = agree(base, local.data, remote.data), both = isObj(l0) && isObj(r0) && !same(b0, l0) && !same(b0, r0), T = both ? plotMoney(b0, l0, r0) : null, b = T ? T.b : b0, [l, r] = both ? told(T?.l || l0, T?.r || r0) : [l0, r0], newer = local.rev > remote.rev, out = isObj(l) && isObj(r) ? mergeGear(b, l, r, merge3(b, l, r, '', newer), newer) : merge3(b, l, r, '', newer)
  // the walk and the land: every receipt once, with what the land has to say about it
  const landed = (o) => { const rules = landRules(b, l, r, o); return mergeLand(b, l, r, mergeWalk(b, l, r, o, rules), rules) }
  const whole = both ? field(once(clocks(landed(mergeDeals(b, l, r, out, deal)), l, r), l, r, newer), l, r) : out
  const data = withWalkBooks(T ? T.settle(whole) : whole, b, l, r)
  return { data, push: !same(data, remote.data) }
}

/** On first sync the usual winner keeps its settings. Its walk book also includes
 * the other device's unpaid encounters, before normalizing the permanent pages. */
export function firstWalkBooks(data, other) {
  const farm = firstWalk(data.farm, other.farm)
  return withWalkBooks(farm === data.farm ? data : { ...data, farm }, other)
}

/** Permanent pages survive even a clean pull from an older app. Keep the input object when
 * nothing is missing so a different server key order never triggers another upload. */
export function withWalkBooks(data, ...copies) {
  if (!isObj(data)) return data
  const w = data.farm?.walk, books = [w, ...copies.map((d) => d?.farm?.walk)].filter(Boolean)
  let keeps = w?.keeps, reads = w?.reads, atlas = w?.atlas
  // Different spawns can both have a first break. Their receipts add, the shelf is a set.
  for (const book of books) {
    for (const id of Object.keys(book.atlas || {})) if (book.atlas[id] && atlas?.[id] !== 1) {
      if (atlas === w?.atlas) atlas = {...atlas}
      atlas[id] = 1
    }
    for (const id of Object.keys(book.keeps || {})) if (book.keeps[id] && keeps?.[id] !== 1) {
      if (keeps === w?.keeps) keeps = { ...keeps }
      keeps[id] = 1
    }
    for (const [mon, page] of Object.entries(book.reads || {})) {
      const old = reads?.[mon] || {}, ids = Object.keys({ ...old, ...page }).sort().slice(0, STAMP)
      if (ids.length === Object.keys(old).length && ids.every((id) => old[id])) continue
      if (reads === w?.reads) reads = { ...reads }
      reads[mon] = Object.fromEntries(ids.map((id) => [id, 1]))
    }
  }
  if (atlas === w?.atlas && keeps === w?.keeps && reads === w?.reads) return data
  return { ...data, farm: { ...data.farm, walk: { ...w, ...(atlas && { atlas }), ...(keeps && { keeps }), ...(reads && { reads }) } } }
}
