/**
 * What he did on his land in the last second or so, applied to the newest save in one go (components/land collects them, lib/rpg.js saves and pays). Pure.
 * op = { k, x, y, … , t }. Materials and herbs of the game's own bags go through the receipts of the walk (walk/receipts.js), so two devices never pay one stump twice.
 */
import { settle } from '../walk/receipts'
import { takeOf } from '../walk/need'
import { HERB, HERB_SELL_WEEK, FISH_SELL_WEEK, quotaLeft } from '../herbFish'
import * as L0 from './land'
import { VEG_BY_ID } from './crops'
import { HOUSE, LOTS, ROUGH, THING } from './things'
import { DISH, cook } from './kitchen'
import { useItem } from '../bench'
import { canHand, orderOf, REST } from './orders'
export const COMPOST_OF = 4 // vegetables, fish or everyday remains for two sacks
const bagAdd = (m) => Object.fromEntries(Object.entries(m).map(([k, n]) => [`bag.${k}`, n]))
/** everyday remains of any land, the most plentiful first: { 't:wolf': n } */
export const scraps = (f, normal) => Object.entries(f.bag || {}).filter(([k, n]) => k.startsWith('t:') && n > 0 && normal(k.slice(2))).sort((a, b) => b[1] - a[1])
/** c = { B: boons, purse: FIAT he has, uid: () => id, wk: week, today, best: sale price of a herb…, normal: is it an everyday monster } → { f, fiat, out: what each deed gave (null = could not), text } */
export function deeds(f0, ops, c) {
  let f = f0, fiat = 0; const out = [], bill = {}
  const land = (L) => { f = { ...f, land: L } }, pay = (n, what) => { fiat += n; bill[what] = (bill[what] || 0) + n }, can = (n) => c.purse + fiat >= n
  const box = (id, add) => { const n = settle(f, id, { add, t: c.now }); if (n) f = n; return !!n }
  for (const o of ops) { const L = L0.landOf(f), now = o.t; let r = null
    if (o.k === 'clear') { const k = L0.roughAt(L, o.x, o.y), n = L0.clear(L, o.x, o.y, now); if (n) { const seed = L0.roll(`cs:${o.x}:${o.y}`) < 0.12 ? 'radish' : null; land(seed ? L0.add(n, { [`s:${seed}`]: 2 }) : n); box(`ld:c:${o.x}:${o.y}`, bagAdd(ROUGH[k].give)); r = { k, give: ROUGH[k].give, seed } } }
    else if (o.k === 'till' || o.k === 'level' || o.k === 'compost') { const n = L0[o.k](L, o.x, o.y, now); if (n) { land(n); r = {} } }
    else if (o.k === 'water') { const n = L0.water(L, o.x, o.y, now, c.B); if (n) { land(n); r = {} } }
    else if (o.k === 'care') { const n = L0.care(L, o.x, o.y, now, c.B); if (n) { land(n); r = {} } }
    else if (o.k === 'plant') { const n = L0.seedOpen(L, o.s) && (!HERB[o.s] || c.tier(HERB[o.s].rarity)) && L0.plant(L, o.x, o.y, o.s, now, c.fed), rare = n?.fiat && o.rare && HERB[o.s] ? useItem(f, 'seed') : null; if (n && (rare || !n.fiat || can(n.fiat))) { if (rare) f = rare.f; land(n.L); if (n.fiat && !rare) pay(-n.fiat, 'seed'); r = { friend: n.friend, fiat: rare ? 0 : n.fiat, rare: !!rare } } }
    else if (o.k === 'pick') { const n = L0.harvest(L, o.x, o.y, now, c.B); if (n) { land(n.L); r = n; if (n.herb) { const id = n.k, fd = f.herb?.found?.[id] || { at: null, planted: 1, harvested: 0, best: 0 }; r = { ...n, first: !fd.at }; if (box(`ld:h:${n.id}`, { [`herb.inv.${id}`]: n.n })) f = { ...f, herb: { plots: {}, inv: {}, ...f.herb, found: { ...(f.herb?.found || {}), [id]: { ...fd, at: fd.at || c.today, harvested: (fd.harvested || 0) + 1, best: Math.max(fd.best || 0, n.n) } } } } } delete r.L } }
    else if (o.k === 'gift') { const n = L0.takeGift(L, o.d, o.i); if (n) { land(n.L); if (Object.keys(n.bag).length) box(`ld:g:${o.d}:${o.i}`, bagAdd(n.bag)); r = { give: n.bag, seed: n.seed } } }
    else if (o.k === 'lot') { const q = LOTS[o.id]; if (q && !L.lots[o.id] && can(q.fiat)) { land({ ...L, lots: { ...L.lots, [o.id]: 1 } }); if (settleFiat(o.id, -q.fiat)) { pay(-q.fiat, 'lot'); r = {} } } }
    else if (o.k === 'build') { const T = THING[o.s]; if (T && L0.offered(L, o.s) && can(T.fiat) && !L.b[o.id]) { const id = T.one ? T.id : o.id, need = takeOf(T.need, f.bag || {}), n = { ...L, b: { ...L.b, [id]: { k: o.s, t: now } } }, at = o.x == null ? n : L0.put(n, id, o.x, o.y, now); if (need && at) { land(at); box(c.uid(`ld:b`), need); if (T.fiat) pay(-T.fiat, 'build'); r = { id } } } }
    else if (o.k === 'move') { const n = L0.put(L, o.id, o.x, o.y, now); if (n) { land(n); r = {} } }
    else if (o.k === 'store') { const n = L0.store(L, o.id, now); if (n) { land(n); r = {} } }
    else if (o.k === 'house') { const lv = L0.lvOf(L), H = HOUSE[lv + 1], need = H && takeOf(H.need, f.bag || {}); if (need && can(H.fiat)) { land({ ...L, lv: lv + 1 }); if (settleFiat(`h${lv + 1}`, -H.fiat, need)) { pay(-H.fiat, 'house'); r = { lv: lv + 1 } } } }
    else if (o.k === 'cook') { const n = cook(f, L, o.s, o.n, L0.lvOf(L) >= 2 ? 2 : 1); if (n && standing(L, 'kitchen')) { land({ ...n.L, n: { ...n.L.n, dishes: (n.L.n.dishes || 0) + n.kit } }); box(c.uid('ld:k'), { ...Object.fromEntries(Object.entries(n.herbs).map(([k, v]) => [`herb.inv.${k}`, v])), [`walk.kit.${o.s}`]: n.kit }); r = { n: n.kit } } }
    else if (o.k === 'rot') { const n = o.n || 1, need = COMPOST_OF * n; if (standing(L, 'bin')) { if (o.s === 'scrap') { const add = {}; let left = need; for (const [k, v] of scraps(f, c.normal)) { const t = Math.min(left, v); if (t) { add[`bag.${k}`] = -t; left -= t } } if (!left && box(c.uid('ld:r'), add)) { land(L0.add(L0.landOf(f), { compost: 2 * n })); r = { n: 2 * n } } } else if ((VEG_BY_ID[o.s] || o.s === 'fish') && (L.g[o.s] || 0) >= need) { land(L0.add(L, { [o.s]: -need, compost: 2 * n })); r = { n: 2 * n } } } }
    else if (o.k === 'sell') { const price = VEG_BY_ID[o.s]?.sell || (o.s === 'fish' ? 4 : 0), fish = o.s === 'fish', S = fish ? f.pond?.sold : f.herb?.sold, left = quotaLeft(S, c.wk, fish ? FISH_SELL_WEEK : HERB_SELL_WEEK), n = price ? Math.min(o.n || 1, L.g[o.s] || 0, Math.floor(left / price)) : 0; if (n > 0) { const got = n * price, sold = { wk: c.wk, fiat: (S?.wk === c.wk ? S.fiat : 0) + got }; land(L0.add(L, { [o.s]: -n })); f = fish ? { ...f, pond: { fish: {}, dex: {}, pity: {}, ...f.pond, sold } } : { ...f, herb: { plots: {}, inv: {}, found: {}, ...f.herb, sold } }; pay(got, 'sell'); r = { n, got } } }
    else if (o.k === 'hand') { const w = orderOf(L, o.npc), at = L.o[o.npc] || { n: 0 }; if (at.n === o.n && canHand(f, L, w) && L0.lvOf(L) >= 1) { const g = {}, kit = {}; for (const [k, v] of Object.entries(w.need)) if (DISH[k]) kit[`walk.kit.${k}`] = -v; else g[k] = -v; if (box(`ld:o:${o.npc}:${w.n}`, { ...kit, ...bagAdd(w.give) })) { const M = L0.add(L0.landOf(f), { ...g, [`s:${w.seeds[0]}`]: w.seeds[1], compost: w.compost }); land({ ...M, o: { ...M.o, [o.npc]: { n: w.n + 1, t: now, at: now + REST } }, rc: { ...M.rc, [`o:${o.npc}:${w.n}`]: [now, { ...g, [`s:${w.seeds[0]}`]: w.seeds[1], compost: w.compost }] } }); if (w.heart) f = { ...f, hearts: { ...(f.hearts || {}), [o.npc]: (f.hearts?.[o.npc] || 0) + 1 } }; r = { ...w } } } }
    else if (o.k === 'swap') { const at = L.o[o.npc] || { n: 0 }; if (at.n === o.n && !((at.sw || 0) > now)) { land({ ...L, o: { ...L.o, [o.npc]: { ...at, k: (at.k || 0) + 1, t: now, sw: now + REST } } }); r = {} } }
    out.push(r)
  }
  return { f, fiat, out, bill }
  /** a piece of land and a floor of the house cost FIAT once, whichever device pays first */
  function settleFiat(id, n, add = {}) { const x = settle(f, `ld:f:${id}`, { add, fiat: n, t: c.now }); if (x) f = x; return !!x }
}
export const standing = (L, k) => Object.values(L.b).some((b) => b.k === k && b.x != null)
