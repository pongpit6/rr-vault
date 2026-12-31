/**
 * What he did on his land in the last second or so, applied to the newest save in one go (components/land collects them, lib/rpg.js saves and pays). Pure.
 * op = { k, x, y, … , t }. Materials and herbs of the game's own bags go through the receipts of the walk (walk/receipts.js), so two devices never pay one stump twice.
 */
import { anewId, settle } from '../walk/receipts'
import { takeOf } from '../walk/need'
import { HERB, HERB_SELL_WEEK, FISH_SELL_WEEK, quotaLeft, soldMore } from '../herbFish'
import * as L0 from './land'
import { VEG_BY_ID } from './crops'
import { HOUSE, LOTS, ROUGH, THING } from './things'
import { DISH, cook } from './kitchen'
import { benchOf } from '../bench'
import { canHand, orderOf, REST } from './orders'
export const COMPOST_OF = 4 // vegetables, fish or everyday remains for two sacks
const bagAdd = (m) => Object.fromEntries(Object.entries(m).map(([k, n]) => [`bag.${k}`, n]))
/** everyday remains of any land, the most plentiful first: { 't:wolf': n } */
export const scraps = (f, normal) => Object.entries(f.bag || {}).filter(([k, n]) => k.startsWith('t:') && n > 0 && normal(k.slice(2))).sort((a, b) => b[1] - a[1])
/** c = { B: boons, purse: FIAT he has, uid: () => id, wk: week, today, best: sale price of a herb…, normal: is it an everyday monster } → { f, fiat, out: what each deed gave (null = could not), text } */
export function deeds(f0, ops, c) {
  let f = f0, fiat = 0; const out = [], bill = {}
  const pay = (n, what) => { fiat += n; bill[what] = (bill[what] || 0) + n }, can = (n) => c.purse + fiat >= n
  /** the land as it is after a deed that moved no goods */
  const land = (L) => { f = { ...f, land: L } }
  /** a deed that moves something: what the land gains and loses (L now → next), more = other places of the save, o = { fiat, q, y }. All of it under one number, or nothing */
  const deal = (id, L, next, more = {}, o = {}) => {
    const add = { ...more }; for (const r of ['g', 'n']) for (const k of new Set([...Object.keys(L[r]), ...Object.keys(next[r])])) { const d = (next[r][k] || 0) - (L[r][k] || 0); if (d) add[`land.${r}.${k}`] = d }
    if (!Object.keys(add).length && !o.fiat) { land(next); return true }
    const n = settle(f, anewId(f, id), { add, t: c.now, ...o }); if (!n) return false
    f = { ...n, land: { ...next, g: Object.fromEntries(Object.entries(n.land?.g || {}).filter(([, q]) => q > 0)), n: n.land?.n || {} } }; return true
  }
  for (const o of ops) { const L = L0.landOf(f), now = o.t, at = `${o.x}:${o.y}`; let r = null
    if (o.k === 'clear') { const k = L0.roughAt(L, o.x, o.y), n = L0.clear(L, o.x, o.y, now); if (n) { const seed = L0.roll(`cs:${o.x}:${o.y}`) < 0.12 ? 'radish' : null; if (deal(`ld:c:${at}`, L, seed ? L0.add(n, { [`s:${seed}`]: 2 }) : n, bagAdd(ROUGH[k].give))) r = { k, give: ROUGH[k].give, seed } } }
    else if (o.k === 'till' || o.k === 'level' || o.k === 'compost') { const n = L0[o.k](L, o.x, o.y, now), m = L.c[at]?.m; if (n && deal(o.k === 'level' ? `ld:l:${at}:${m}` : `ld:m:${at}:${now}`, L, n)) r = {} }
    else if (o.k === 'water') { const n = L0.water(L, o.x, o.y, now, c.B); if (n) { land(n); r = {} } }
    else if (o.k === 'care') { const n = L0.care(L, o.x, o.y, now, c.B); if (n) { land(n); r = {} } }
    else if (o.k === 'plant') {
      const n = L0.seedOpen(L, o.s) && (!HERB[o.s] || c.tier(HERB[o.s].rarity)) && L0.plant(L, o.x, o.y, o.s, now, c.fed), rare = !!(n?.fiat && o.rare && HERB[o.s] && benchOf(f).it.seed > 0), cost = rare ? 0 : n?.fiat || 0
      if (n && (!cost || can(cost)) && deal(`ld:p:${at}:${now}`, L, n.L, rare ? { 'bench.it.seed': -1 } : {}, cost ? { fiat: -cost } : {})) { if (cost) pay(-cost, 'seed'); r = { friend: n.friend, fiat: cost, rare } }
    }
    else if (o.k === 'pick') { const n = L0.harvest(L, o.x, o.y, now, c.B); if (n && deal(`ld:h:${n.id}`, L, n.L, n.herb ? { [`herb.inv.${n.k}`]: n.n } : {})) { r = { ...n }; delete r.L; if (n.herb) { const id = n.k, fd = f.herb?.found?.[id] || { at: null, planted: 1, harvested: 0, best: 0 }; r.first = !fd.at; f = { ...f, herb: { plots: {}, inv: {}, ...f.herb, found: { ...(f.herb?.found || {}), [id]: { ...fd, at: fd.at || c.today, harvested: (fd.harvested || 0) + 1, best: Math.max(fd.best || 0, n.n) } } } } } } }
    else if (o.k === 'gift') { const n = o.d === c.today ? L0.takeGift(L, o.d, o.i) : null; if (n && deal(`ld:g:${o.d}:${o.i}`, L, n.L, bagAdd(n.bag))) r = { give: n.bag, seed: n.seed } }
    else if (o.k === 'lot') { const q = LOTS[o.id]; if (q && !L.lots[o.id] && can(q.fiat) && deal(`ld:f:${o.id}`, L, { ...L, lots: { ...L.lots, [o.id]: 1 } }, {}, { fiat: -q.fiat })) { pay(-q.fiat, 'lot'); r = {} } }
    else if (o.k === 'build') { const T = THING[o.s]; if (T && L0.offered(L, o.s) && can(T.fiat) && !L.b[o.id]) { const id = T.one ? T.id : o.id, need = takeOf(T.need, f.bag || {}), n = { ...L, b: { ...L.b, [id]: { k: o.s, t: now } } }, next = o.x == null ? n : L0.put(n, id, o.x, o.y, now); if (need && next && deal(`ld:b:${id}`, L, next, need, T.fiat ? { fiat: -T.fiat } : {})) { if (T.fiat) pay(-T.fiat, 'build'); r = { id } } } }
    else if (o.k === 'move') { const n = L0.put(L, o.id, o.x, o.y, now); if (n) { land(n); r = {} } }
    else if (o.k === 'store') { const n = L0.store(L, o.id, now); if (n) { land(n); r = {} } }
    else if (o.k === 'house') { const lv = L0.lvOf(L), H = HOUSE[lv + 1], need = H && takeOf(H.need, f.bag || {}); if (need && can(H.fiat) && deal(`ld:f:h${lv + 1}`, L, { ...L, lv: lv + 1 }, need, { fiat: -H.fiat })) { pay(-H.fiat, 'house'); r = { lv: lv + 1 } } }
    else if (o.k === 'cook') { const n = cook(f, L, o.s, o.n, L0.lvOf(L) >= 2 ? 2 : 1); if (n && standing(L, 'kitchen') && deal(c.uid('ld:k'), L, { ...n.L, n: { ...n.L.n, dishes: (n.L.n.dishes || 0) + n.kit } }, { ...Object.fromEntries(Object.entries(n.herbs).map(([k, v]) => [`herb.inv.${k}`, v])), [`walk.kit.${o.s}`]: n.kit })) r = { n: n.kit } }
    else if (o.k === 'rot') {
      const n = Math.max(1, Math.floor(o.n || 1)), need = COMPOST_OF * n, add = {}; let from = null
      if (!standing(L, 'bin')) from = null
      else if (o.s === 'scrap') { let left = need; for (const [k, v] of scraps(f, c.normal)) { const t = Math.min(left, v); if (t) { add[`bag.${k}`] = -t; left -= t } } if (!left) from = L }
      else if ((VEG_BY_ID[o.s] || o.s === 'fish') && (L.g[o.s] || 0) >= need) from = L0.add(L, { [o.s]: -need })
      if (from && deal(c.uid('ld:r'), L, L0.add(from, { compost: 2 * n }), add)) r = { n: 2 * n }
    }
    else if (o.k === 'sell') {
      const price = VEG_BY_ID[o.s]?.sell || (o.s === 'fish' ? 4 : 0), fish = o.s === 'fish', cat = fish ? 'pond' : 'herb', S = f[cat]?.sold, left = quotaLeft(S, c.wk, fish ? FISH_SELL_WEEK : HERB_SELL_WEEK), n = price ? Math.min(Math.max(1, Math.floor(o.n || 1)), L.g[o.s] || 0, Math.floor(left / price)) : 0, got = n * price
      if (n > 0 && deal(c.uid('ld:s'), L, L0.add(L, { [o.s]: -n }), {}, { fiat: got, q: [cat, c.wk, got] })) { f = { ...f, [cat]: { ...(fish ? { fish: {}, dex: {}, pity: {} } : { plots: {}, inv: {}, found: {} }), ...f[cat], sold: soldMore(S, c.wk, got) } }; pay(got, 'sell'); r = { n, got } }
    }
    else if (o.k === 'hand') {
      const w = orderOf(L, o.npc), w0 = L.o[o.npc] || { n: 0 }; if (w0.n === o.n && canHand(f, L, w)) {
        const g = {}, kit = {}; for (const [k, v] of Object.entries(w.need)) if (DISH[k]) kit[`walk.kit.${k}`] = -v; else g[k] = -v
        const M = L0.add(L, { ...g, [`s:${w.seeds[0]}`]: w.seeds[1], compost: w.compost }); if (deal(`ld:o:${o.npc}:${w.n}`, L, { ...M, o: { ...M.o, [o.npc]: { n: w.n + 1, t: now, at: now + REST } } }, { ...kit, ...bagAdd(w.give), ...(w.heart ? { [`hearts.${o.npc}`]: 1 } : {}) })) r = { ...w }
      }
    }
    else if (o.k === 'swap') { const w0 = L.o[o.npc] || { n: 0 }; if (w0.n === o.n && !((w0.sw || 0) > now)) { land({ ...L, o: { ...L.o, [o.npc]: { ...w0, k: (w0.k || 0) + 1, t: now, sw: now + REST } } }); r = {} } }
    out.push(r)
  }
  return { f, fiat, out, bill }
}
export const standing = (L, k) => Object.values(L.b).some((b) => b.k === k && b.x != null)
/** the first step on his land: what the old garden still grows comes along, what he had already brought home (fresh fish) stays, the first seeds are given once, on whichever device */
export function arriveOn(f, now, state) {
  // a plot with a broken time still moves: from now, or with the hours its herb needs
  if (Object.values(f.herb?.plots || {}).some((p) => p && !(p.at > 0 && (p.v !== 3 || p.readyAt > 0)))) f = { ...f, herb: { ...f.herb, plots: Object.fromEntries(Object.entries(f.herb.plots).map(([k, p]) => { if (!p || !HERB[p.herb]) return [k, null]; const at = p.at > 0 ? p.at : now; return [k, { ...p, at, ...(p.v === 3 && !(p.readyAt > 0) ? { readyAt: at + HERB[p.herb].hours * 36e5 } : {}) }] })) } }
  const plots = Object.values(f.herb?.plots || {}).filter((p) => p?.at && HERB[p.herb]), old = { ...(f.land?.old || {}), ...Object.fromEntries(plots.map((p) => [p.at, 1])) }, empty = { inv: {}, found: {}, ...f.herb, plots: {} }
  // sown in the old garden by a phone that still had the app of before: the seed comes to him
  if (f.land?.t) { if (!Object.keys(f.herb?.plots || {}).length) return null; let g = f; for (const p of plots) if (!f.land.old?.[p.at]) g = settle(g, `ld:i:${p.at}`, { add: { [`land.g.s:${p.herb}`]: 1 }, t: now }) || g; return { ...g, herb: empty, land: { ...g.land, old } } }
  const was = L0.landOf(f), L = { ...L0.moveIn(f, now, state), g: was.g, n: was.n, old }
  const n = settle({ ...f, land: L, herb: empty }, 'ld:i:0', { add: Object.fromEntries(Object.entries(L0.FIRST).map(([k, v]) => [`land.g.${k}`, v])), t: now }); return n || { ...f, land: L }
}
