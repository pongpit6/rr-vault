/**
 * What he did on his land in the last second or so, applied to the newest save in one go (components/land collects them, lib/rpg.js saves and pays). Pure.
 * op = { k, x, y, … , t }. Materials and herbs of the game's own bags go through the receipts of the walk (walk/receipts.js), so two devices never pay one stump twice.
 */
import { anewId, settle } from '../walk/receipts'
import { takeOf } from '../walk/need'
import { HERB, HERB_SELL_WEEK, HERB_TIER, FISH_SELL_WEEK, quotaLeft, soldMore } from '../herbFish'
import * as L0 from './land'
import { VEG_BY_ID } from './crops'
import { HOUSE, LOTS, ROUGH, THING } from './things'
import { DISH, cook } from './kitchen'
import { benchOf } from '../bench'
import { canHand, knows, orderOf, REST } from './orders'
import { RECIPE, BATCH, workNow } from './works'
import { fairOf, judge, placeOf, prizeOf, todayOf } from './fair'
import { beastOpen, BEAST, DEN, GOODS, ROOM, STROKE, beastNow, denOf, giveOf, herdOf, pondNow } from './herd'
import { PAGE, PRIZES, prizesOf } from './book'
import { CROPS } from './crops'
/** a saddle for the monsters of the den: he sews it once */
export const SADDLE = { yarn: 4, hide: 4 }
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
      const n = L0.seedOpen(L, o.s, f.herb?.found) && L0.plant(L, o.x, o.y, o.s, now, c.fed), rare = !!(n?.fiat && o.rare && HERB[o.s] && benchOf(f).it.seed > 0), cost = rare ? 0 : n?.fiat || 0
      if (n && (!cost || can(cost)) && deal(`ld:p:${at}:${now}`, L, n.L, rare ? { 'bench.it.seed': -1 } : {}, cost ? { fiat: -cost } : {})) { if (cost) pay(-cost, 'seed'); r = { friend: n.friend, fiat: cost, rare } }
    }
    else if (o.k === 'pick') { const n = L0.harvest(L, o.x, o.y, now, c.B); if (n && deal(`ld:h:${n.id}`, L, n.L, n.herb ? { [`herb.inv.${n.k}`]: n.n } : {})) { r = { ...n }; delete r.L; if (n.herb) { const id = n.k, fd = f.herb?.found?.[id] || { at: null, planted: 1, harvested: 0, best: 0 }; r.first = !fd.at; f = { ...f, herb: { plots: {}, inv: {}, ...f.herb, found: { ...(f.herb?.found || {}), [id]: { ...fd, at: fd.at || c.today, harvested: (fd.harvested || 0) + 1, best: Math.max(fd.best || 0, n.n) } } } } } } }
    else if (o.k === 'gift') { const n = o.d === c.today ? L0.takeGift(L, o.d, o.i) : null; if (n && deal(`ld:g:${o.d}:${o.i}`, L, n.L, bagAdd(n.bag))) r = { give: n.bag, seed: n.seed } }
    else if (o.k === 'lot') { const q = LOTS[o.id]; if (q && !L.lots[o.id] && can(q.fiat) && deal(`ld:f:${o.id}`, L, { ...L, lots: { ...L.lots, [o.id]: 1 } }, {}, { fiat: -q.fiat })) { pay(-q.fiat, 'lot'); r = {} } }
    else if (o.k === 'build') { const T = THING[o.s]; if (T && L0.offered(L, o.s) && can(T.fiat) && !L.b[o.id]) { const id = T.one ? T.id : o.id, need = takeOf(T.need, f.bag || {}), n = { ...L, b: { ...L.b, [id]: { k: o.s, t: now } } }, next = o.x == null ? n : L0.put(n, id, o.x, o.y, now); if (need && next && deal(`ld:b:${id}`, L, next, need, T.fiat ? { fiat: -T.fiat } : {})) { if (T.fiat) pay(-T.fiat, 'build'); r = { id } } } }
    else if (o.k === 'move') { let n = L0.put(L, o.id, o.x, o.y, now); if (n) { if (n.z && L.b[o.id].k === 'barracks' && L.b[o.id].x == null) n = { ...n, z: { t: now } } /* hours in the shed are not worked */; land(n); r = {} } }
    else if (o.k === 'store') { const n = L0.store(L, o.id, now); if (n) { land(n); r = {} } }
    else if (o.k === 'house') { const lv = L0.lvOf(L), H = HOUSE[lv + 1], need = H && takeOf(H.need, f.bag || {}); if (need && can(H.fiat) && deal(`ld:f:h${lv + 1}`, L, { ...L, lv: lv + 1 }, need, { fiat: -H.fiat })) { pay(-H.fiat, 'house'); r = { lv: lv + 1 } } }
    else if (o.k === 'cook') { const n = cook(f, L, o.s, o.n, L0.lvOf(L) >= 2 ? 2 : 1); if (n && (standing(L, 'kitchen') || o.oven) && deal(c.uid('ld:k'), L, { ...n.L, n: { ...n.L.n, dishes: (n.L.n.dishes || 0) + n.kit, [`d:${o.s}`]: (n.L.n[`d:${o.s}`] || 0) + n.kit } }, { ...Object.fromEntries(Object.entries(n.herbs).map(([k, v]) => [`herb.inv.${k}`, v])), [`walk.kit.${o.s}`]: n.kit })) r = { n: n.kit } }
    else if (o.k === 'rot') {
      const n = Math.max(1, Math.floor(o.n || 1)), need = COMPOST_OF * n, add = {}; let from = null
      if (!standing(L, 'bin')) from = null
      else if (o.s === 'scrap') { let left = need; for (const [k, v] of scraps(f, c.normal)) { const t = Math.min(left, v); if (t) { add[`bag.${k}`] = -t; left -= t } } if (!left) from = L }
      else if (HERB[o.s]) { if ((f.herb?.inv?.[o.s] || 0) >= need) { add[`herb.inv.${o.s}`] = -need; from = L } }
      else if ((VEG_BY_ID[o.s] || o.s === 'fish') && (L.g[o.s] || 0) >= need) from = L0.add(L, { [o.s]: -need })
      if (from && deal(c.uid('ld:r'), L, L0.add(from, { compost: 2 * n }), add)) r = { n: 2 * n }
    }
    else if (o.k === 'sell') {
      const hb = HERB[o.s], price = hb ? HERB_TIER[hb.rarity].sell : VEG_BY_ID[o.s]?.sell || (o.s === 'fish' ? 4 : 0), fish = o.s === 'fish', have = hb ? f.herb?.inv?.[o.s] || 0 : L.g[o.s] || 0, cat = fish ? 'pond' : 'herb', S = f[cat]?.sold, left = quotaLeft(S, c.wk, fish ? FISH_SELL_WEEK : HERB_SELL_WEEK), n = price ? Math.min(Math.max(1, Math.floor(o.n || 1)), have, Math.floor(left / price)) : 0, got = n * price
      if (n > 0 && deal(c.uid('ld:s'), L, hb ? L : L0.add(L, { [o.s]: -n }), hb ? { [`herb.inv.${o.s}`]: -n } : {}, { fiat: got, q: [cat, c.wk, got] })) { f = { ...f, [cat]: { ...(fish ? { fish: {}, dex: {}, pity: {} } : { plots: {}, inv: {}, found: {} }), ...f[cat], sold: soldMore(S, c.wk, got) } }; pay(got, 'sell'); r = { n, got } }
    }
    else if (o.k === 'hand') {
      const w = orderOf(L, o.npc), w0 = L.o[o.npc] || { n: 0 }; if (w0.n === o.n && canHand(f, L, w)) {
        const g = {}, kit = {}; for (const [k, v] of Object.entries(w.need)) if (DISH[k]) kit[`walk.kit.${k}`] = -v; else if (HERB[k]) kit[`herb.inv.${k}`] = -v; else g[k] = -v
        const M = L0.add(L, { ...g, [`s:${w.seeds[0]}`]: w.seeds[1], compost: w.compost }); if (deal(`ld:o:${o.npc}:${w.n}`, L, { ...M, o: { ...M.o, [o.npc]: { n: w.n + 1, t: now, at: now + REST, ...knows(f, L) } } }, { ...kit, ...bagAdd(w.give), ...(w.heart ? { [`hearts.${o.npc}`]: 1 } : {}) })) r = { ...w }
      }
    }
    else if (o.k === 'swap') { const w0 = L.o[o.npc] || { n: 0 }; if (w0.n === o.n && !((w0.sw || 0) > now)) { land({ ...L, o: { ...L.o, [o.npc]: { ...w0, k: (w0.k || 0) + 1, t: now, sw: now + REST, ...knows(f, L) } } }); r = {} } }
    /* ---- animals, the pond, the den, the pet, the soldiers, the book ---- */
    else if (o.k === 'dig') { const n = o.d === c.today ? L0.takeDig(L, o.d, o.i) : null; if (n && deal(`ld:g:${o.d}:p${o.i}`, L, n.L, bagAdd(n.bag))) r = { give: n.bag, goods: n.g, seed: n.seed, n: n.n } }
    else if (o.k === 'beast') { const K = BEAST[o.s]; if (K && !L.a[o.id] && standing(L, K.home) && beastOpen(L, K, L0.picked(L)) && herdOf(L, K.home).length < ROOM && can(K.fiat) && deal(`ld:a:${o.id}`, L, { ...L, a: { ...L.a, [o.id]: { k: o.s, nm: o.nm, b: 0, f: 0, p: 0, t: now } } }, {}, { fiat: -K.fiat })) { pay(-K.fiat, 'beast'); r = { k: o.s } } }
    else if (o.k === 'feed') { const a = L.a[o.id]; if (a && !a.f && L.g.feed > 0 && deal(`ld:e:${o.id}:${a.r || 0}`, L, L0.add({ ...L, a: { ...L.a, [o.id]: { ...a, f: now, t: now } } }, { feed: -1 }))) r = {} }
    else if (o.k === 'gather') { const a = L.a[o.id], K = a && BEAST[a.k]; if (K && beastNow(a, now).ready) { const n = giveOf(a, L0.roll(`gv:${o.id}:${a.r || 0}`)), nk = `a:${a.k}`; if (deal(`ld:j:${o.id}:${a.r || 0}`, L, L0.add({ ...L, a: { ...L.a, [o.id]: { ...a, f: 0, r: (a.r || 0) + 1, b: (a.b || 0) + 1, t: now } }, n: { ...L.n, [nk]: (L.n[nk] || 0) + n } }, { [K.good]: n }))) r = { good: K.good, n } } }
    else if (o.k === 'stroke') { const a = L.a[o.id]; if (a && (a.p || 0) + STROKE <= now) { land({ ...L, a: { ...L.a, [o.id]: { ...a, p: now, b: (a.b || 0) + 2, t: now } } }); r = {} } }
    else if (o.k === 'mash') { const n = Math.max(1, Math.floor(o.n || 1)), hb = HERB[o.s], fib = o.s === 'fiber', have = fib ? f.bag?.fiber || 0 : hb ? f.herb?.inv?.[o.s] || 0 : VEG_BY_ID[o.s] ? L.g[o.s] || 0 : 0; if (have >= n && deal(c.uid('ld:r'), L, L0.add(fib || hb ? L : L0.add(L, { [o.s]: -n }), { feed: fib ? n : 2 * n }), fib ? { 'bag.fiber': -n } : hb ? { [`herb.inv.${o.s}`]: -n } : {})) r = { n: fib ? n : 2 * n } }
    else if (o.k === 'weave') { const n = Math.max(1, Math.floor(o.n || 1)); if (standing(L, 'barn') && (L.g.wool || 0) >= 2 * n && deal(c.uid('ld:r'), L, L0.add(L, { wool: -2 * n }), { 'bag.cloth': n })) r = { n } }
    /* ---- the workshop: filled once, emptied once, like an animal (land.a) ---- */
    else if (o.k === 'brew') {
      const R = RECIPE[o.s], q = R && workNow(L, o.s, now), n = Math.max(1, Math.min(BATCH, Math.floor(o.n || 1))); if (R && !q.busy && standing(L, 'works')) {
        const rd = L.a[o.s]?.r || 0, herbs = {}, g = {}; let left = 0; for (const [k, v] of Object.entries(R.need)) if (k === 'herb') { left = v * n; for (const [h, have] of Object.entries(f.herb?.inv || {}).filter(([x, y]) => HERB[x] && y > 0).sort((a, b) => b[1] - a[1])) { const t = Math.min(left, have); if (t) { herbs[`herb.inv.${h}`] = -t; left -= t } } } else { g[k] = -v * n; if ((L.g[k] || 0) < v * n) left = 1 }
        if (!left && deal(`ld:e:${o.s}:${rd}`, L, L0.add({ ...L, a: { ...L.a, [o.s]: { k: 'work', f: now, n, r: rd, t: now } } }, g), herbs, { m: n })) r = { n }
      }
    }
    else if (o.k === 'brewed') { const q = RECIPE[o.s] && workNow(L, o.s, now), a = L.a[o.s], nk = `w:${o.s}`; if (q?.ready && deal(`ld:j:${o.s}:${a.r || 0}`, L, L0.add({ ...L, a: { ...L.a, [o.s]: { ...a, f: 0, r: (a.r || 0) + 1, t: now } }, n: { ...L.n, [nk]: (L.n[nk] || 0) + q.gives } }, { [q.r.out]: q.gives }), {}, { m: q.n })) r = { good: q.r.out, n: q.gives } }
    /* ---- the fair in the town ---- */
    else if (o.k === 'fair') {
      const kind = o.d === c.today ? fairOf(o.d) : null, was = kind && todayOf(L, o.d, kind), key = `${o.d}:${kind === 'beast' || kind === 'fish' ? o.s : c.uid('v')}`, hb = HERB[o.s]
      const pays = !kind ? null : kind === 'veg' ? (hb ? { more: { [`herb.inv.${o.s}`]: -3 }, ok: (f.herb?.inv?.[o.s] || 0) >= 3 } : { g: { [o.s]: -3 }, ok: !!VEG_BY_ID[o.s] && (L.g[o.s] || 0) >= 3 }) : kind === 'dish' ? { more: { [`walk.kit.${o.s}`]: -1 }, ok: !!DISH[o.s] && (f.walk?.kit?.[o.s] || 0) >= 1 } : kind === 'fish' ? { ok: !!f.pond?.fish?.[o.s] } : { ok: !!L.a[o.s]?.nm }
      if (pays?.ok) {
        const s = judge(f, L, kind, o.s, key), p = placeOf(s), next = { ...L, v: { ...L.v, [kind]: { d: o.d, s: Math.max(was.s, s), p: Math.max(was.p, p), m: Math.max(was.m || 0, s), t: now } } }, won = []
        const eid = c.uid(`ld:u:${kind}:${o.d}`); if (deal(eid, L, pays.g ? L0.add(next, pays.g) : next, { ...pays.more, 'land.n.shows': 1 }, { m: Math.max(1, s) })) {
          for (let i = was.p + 1; i <= p; i++) { const P = prizeOf(L, o.d, kind, i), M = L0.landOf(f), gold = i === 3, first = gold && !(M.n[`fair:${kind}`] > 0), n = L0.add(gold ? { ...M, n: { ...M.n, [`fair:${kind}`]: (M.n[`fair:${kind}`] || 0) + 1 } } : M, P.g); if (deal(c.uid(`ld:v:${kind}:${o.d}:${i}`), M, n, P.heart ? { [`hearts.${P.heart}`]: 1 } : {}, { u: eid, t: c.now + i })) won.push({ i, ...P, first }) }
          const M = L0.landOf(f); if (!M.b.st_fair && ['veg', 'fish', 'dish', 'beast'].every((k) => M.n[`fair:${k}`] > 0) && deal('ld:q:fair:0', M, { ...M, q: { ...M.q, fair0: 1 }, b: { ...M.b, st_fair: { k: 'st_fair', t: now } } }, {}, {})) won.push({ stand: 1 })
          r = { s, p, best: s > was.s, won }
        }
      }
    }
    else if (o.k === 'pondfeed') { const q = pondNow(L, f.pond, now); if (standing(L, 'pond') && q.n && q.hungry && (L.g.feed || 0) >= q.eats && deal(`ld:e:pond:${L.w?.r || 0}`, L, L0.add({ ...L, w: { f: now, n: q.gives, r: L.w?.r || 0, t: now } }, { feed: -q.eats }))) r = {} }
    else if (o.k === 'scoop') { const q = pondNow(L, f.pond, now); if (q.ready && deal(`ld:j:pond:${L.w.r || 0}`, L, L0.add({ ...L, w: { f: 0, r: (L.w.r || 0) + 1, t: now } }, { fish: q.gives }))) r = { good: 'fish', n: q.gives } }
    else if (o.k === 'den') { const own = f.ring?.own?.[o.s], on = !!L.d[o.s]?.on; if (own && (on || (standing(L, 'den') && denOf(L, f.ring).length < DEN))) { land({ ...L, d: { ...L.d, [o.s]: { ...L.d[o.s], on: on ? 0 : 1, t: now } } }); r = { on: !on } } }
    else if (o.k === 'pat') { if (o.d === c.today && denOf(L, f.ring).includes(o.s) && (L.g.feed || 0) >= 1 && !(f.walk?.rc || {})[`ld:y:${o.d}:${o.s}`] && !((L.d[o.s].d || '') >= o.d) && deal(`ld:y:${o.d}:${o.s}`, L, L0.add({ ...L, d: { ...L.d, [o.s]: { ...L.d[o.s], d: o.d, t: now } } }, { feed: -1 }), { [`ring.own.${o.s}.bond`]: 3 })) r = {} }
    else if (o.k === 'saddle') { const got = L.n.saddle > 0; if (!got && standing(L, 'den') && (L.g.yarn || 0) >= SADDLE.yarn && (f.bag?.hide || 0) >= SADDLE.hide && deal('ld:q:saddle:0', L, L0.add({ ...L, q: { ...L.q, saddle0: 1 }, n: { ...L.n, saddle: 1 } }, { yarn: -SADDLE.yarn }), { 'bag.hide': -SADDLE.hide })) r = {} }
    else if (o.k === 'mount') { if (L.n.saddle > 0 && f.ring?.own?.[o.s]) { land({ ...L, sd: { k: L.sd?.k === o.s ? '' : o.s, t: now } }); r = { on: L.sd?.k !== o.s } } }
    else if (o.k === 'crew') { if (standing(L, 'barracks') && (!o.j || c.idle?.(o.s))) { land({ ...L, s: { ...L.s, [o.s]: { j: o.j || '', t: now } }, z: Object.values(L.s).some((q) => q.j) && L.z ? L.z : { t: now } }); r = {} } }
    else if (o.k === 'crewbuy') { land({ ...L, sb: { on: o.on ? 1 : 0, t: now } }); r = {} }
    else if (o.k === 'prize') {
      const p = PAGE[o.s] && prizesOf(f, o.s)[o.i], P = PRIZES[o.i]; if (p?.ok) {
        const tops = CROPS.filter((v) => L0.picked(L) >= v.at).slice(-3), g = { ...(P.g || {}) }; if (P.seeds) for (let i = 0; i < P.seeds; i++) { const s = `s:${tops[i % tops.length].id}`; g[s] = (g[s] || 0) + 1 }
        const st = P.statue && PAGE[o.s].statue; if (deal(`ld:q:${o.s}:${o.i}`, L, L0.add({ ...L, q: { ...L.q, [`${o.s}${o.i}`]: 1 }, ...(st ? { b: { ...L.b, [st]: { k: st, t: now } } } : {}) }, g), Object.fromEntries(Object.entries(P.it || {}).map(([k, v]) => [`bench.it.${k}`, v])))) r = { g, it: P.it, statue: st }
      }
    }
    out.push(r)
  }
  return { f, fiat, out, bill }
}
export const standing = (L, k) => Object.values(L.b).some((b) => b.k === k && b.x != null)
/** the first step on his land: what he had already brought home (fresh fish) stays, the first seeds are given once, on whichever device. What an old plot still grew is gone, also when a phone with the app of before sows one later */
export function arriveOn(f, now) {
  const plots = Object.keys(f.herb?.plots || {}).length, clean = plots ? { ...f, herb: { inv: {}, found: {}, ...f.herb, plots: {} } } : f
  if (f.land?.t) return plots ? clean : null
  const was = L0.landOf(f), L = { ...L0.moveIn(f, now), g: was.g, n: was.n }
  return settle({ ...clean, land: L }, 'ld:i:0', { add: Object.fromEntries(Object.entries(L0.FIRST).map(([k, v]) => [`land.g.${k}`, v])), t: now }) || { ...clean, land: L }
}
export { GOODS }
