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
import { mergeLast, mergeOn, settleBoth } from './walk/lease'
import { mergeWalk } from './walk/receipts'
import { agree, bestMedal, mergeDeals, mergeProgress, oneRun, stock } from './receipts'
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x)
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b)
/** paths matched per level ('*' = any key) */
export const SUM = ['fiat', 'gold']
export const STOCK = ['farm.bag.*', 'farm.potions', 'farm.eq.shards', 'farm.camp.sup', 'farm.hourly.bank', 'farm.meals', 'farm.tickets.bal', 'farm.fishing.pts', 'farm.duel.coin', 'farm.duel.dust', 'farm.duel.cards.*', 'farm.herb.inv.*', 'farm.pond.pts', 'farm.bench.it.*', 'farm.bench.part.*', 'farm.bench.pot.*', 'farm.walk.kit.*']
const hit = (list, path) => list.some((p) => { const a = p.split('.'), b = path.split('.'); return a.length === b.length && a.every((x, i) => x === '*' || x === b[i]) })

/** records of one day, week or month, and the field that says which */
const PERIOD = [[/^farm\.(act\.help|merchant\.rush)$/, 'd'], [/^farm\.exch\.[^.]+$/, 'key'], [/^farm\.act\.(week\.\w+|journal)$/, 'wk']]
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
  if (path === 'farm.walk.on') return mergeOn(base, local, remote)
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
/** the clock of a worker belongs to his work: both from one device, never the work of the one with the clock of the other. The same work on both: the one that moved on, or the newer device */
function crew(out, b, l, r, localNewer) {
  const c = out?.farm?.camp; if (!c?.wt) return out
  const two = (localNewer ? [l, r] : [r, l]).map((d) => d?.farm?.camp?.wt || {}), was = b?.farm?.camp?.wt || {}, wt = {}
  for (const m of new Set(two.flatMap((w) => Object.keys(w)))) { const have = two.map((w) => w[m]).filter((w) => w && w.rid === c.work?.[m]); if (have.length) wt[m] = have.length > 1 && same(have[0], was[m]) ? have[1] : have[0] }
  return same(wt, c.wt) ? out : { ...out, farm: { ...out.farm, camp: { ...c, wt } } }
}
const home = (d, l, r, b) => { const f = d?.farm && settleBoth(d.farm, l.farm, r.farm, b?.farm); return f && f !== d.farm ? { ...d, farm: f } : d }
/** merged data + whether it differs from what the server has (then it must be pushed) */
export function mergeGame3(base, local, remote) {
  const { b, l, r, deal } = agree(base, local.data, remote.data), newer = local.rev > remote.rev, out = isObj(l) && isObj(r) ? mergeGear(b, l, r, merge3(b, l, r, '', newer), newer) : merge3(b, l, r, '', newer)
  const data = isObj(l) && isObj(r) && !same(b, l) && !same(b, r) ? home(crew(mergeWalk(b, l, r, mergeDeals(b, l, r, out, deal)), b, l, r, newer), l, r, b) : out
  return { data, push: !same(data, remote.data) }
}
