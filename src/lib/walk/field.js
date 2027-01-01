/**
 * Out in the field: which packs stand where, who comes back when, wounds, camp fires, and what a won fight pays. Saved in farm.walk:
 * { at: { map, x, y, hp: { member: share }, camp, t }, camps, open (gates, chests, finds), sp: { 'f1:a': { g: how often beaten, t: when } }, gt (gathered), day: { d, n }, kit, up, miss, q (counters of quests),  idle, hold, load (moves taken along), easy, seen, rc (receipts.js) }
 */
import { SIGN, STAMP } from './mons'
import { PIECES } from './parts'
import { LAND_CROP } from '../land/crops'
import { MAP_BY_ID, MON_BY_ID, eliteOf, bossOf } from '../farmData'
import { handWin, huntXpOf, bossUp } from '../farm'
import { isNight, isFullMoon, NIGHT } from '../timeOfDay'
import { todayBkk } from '../bkkDate'
import { MAPS, packOf } from './lands'
import { diff, settle, put, packId } from './receipts'
export { STEPS, stepOf } from './receipts'

export const MIN = 6e4, BACK = { pack: [25, 35], elite: [40, 50], boss: [40, 40], gather: [360, 360] }
/** an elite he beat comes back sooner to one who goes on hunting: after so many wins in that land, by hand and idle together, but not before ten minutes. sp[key].k = the count of the land when it fell */
export const ELITE_AFTER = 15, ELITE_MIN = 10 * MIN
export const eliteLeft = (f, land, key) => { const r = f.walk?.sp?.[key]; return r ? Math.max(0, ELITE_AFTER - ((f.kills?.[land] || 0) - (r.k || 0))) : 0 }
export const eliteAt = (f, land, key) => { const r = f.walk?.sp?.[key]; if (!r) return 0; const t = backAt(r, key, 'elite'); return eliteLeft(f, land, key) ? t : Math.min(t, r.t + ELITE_MIN) }
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
export const walkOf = (f) => ({ camps: { town: 1 }, open: {}, sp: {}, gt: {}, kit: {}, up: {}, miss: {}, q: {}, seen: {}, ...(f?.walk || {}) })
/** when something beaten or picked is back: a fixed moment, a little different for each time */
export const backAt = (rec, key, kind) => { if (!rec) return 0; const [a, b] = BACK[kind]; return rec.t + (a + ((hash(key + rec.g) % 1000) / 1000) * (b - a)) * MIN }
export const genOf = (w, key) => w.sp[key]?.g || 0

/** more = what cards add to the chance of glowing ones, percent, the same as in the idle hunt */
/** everything that stands on a map now: packs, the elite on its round, the boss in his den */
export function standing(f, id, now = Date.now(), more = 0) {
  const m = MAPS[id], w = walkOf(f), out = []; if (!m.land) return out; const night = isNight(new Date(now)), odds = NIGHT.glow * (night && isFullMoon(new Date(now)) ? NIGHT.moonMult : 1) * (1 + more / 100), glows = (key, n) => night && hash(`${key}glow${n}`) % 10000 < odds * 10000
  for (const p of m.packs) { const key = `${id}:${p[0]}`, g = genOf(w, key); if (backAt(w.sp[key], key, 'pack') > now) continue; const mons = packOf(id, p[0], g); out.push({ key, id: `w:${key}:${g}`, x: p[1], y: p[2], r: p[3], mons, glow: mons.map((_, i) => glows(key + g, i)), sleeps: p[5] === 'sleeps', kind: 'pack' }) }
  if (m.elite) { const key = `${id}:elite`, g = genOf(w, key); if (eliteAt(f, m.land, key) <= now) out.push({ key, id: `w:${key}:${g}`, x: m.elite[1][0][0], y: m.elite[1][0][1], round: m.elite[1], mons: [eliteOf(MAP_BY_ID[m.land]).id], glow: [glows(key + g, 0)], kind: 'elite' }) }
  if (m.boss) { const key = `${id}:boss`, g = genOf(w, key); if (backAt(w.sp[key], key, 'boss') <= now && bossUp(f, m.land)) out.push({ key, id: `w:${key}:${g}`, x: m.boss[1], y: m.boss[2], r: 0, mons: [bossOf(MAP_BY_ID[m.land]).id], glow: [glows(key + g, 0)], kind: 'boss' }) }
  return out
}
/** the next moment at which something comes back on a map, or null */
export function nextBack(f, id, now = Date.now()) { const w = walkOf(f), m = MAPS[id]; const l = [...(m.packs || []).map((p) => [`${id}:${p[0]}`, 'pack']), ...(m.elite ? [[`${id}:elite`, 'elite']] : []), ...(m.boss ? [[`${id}:boss`, 'boss']] : [])].map(([k, q]) => backAt(w.sp[k], k, q)).filter((t) => t > now); return l.length ? Math.min(...l) : null }

export const killsToday = (w, day = todayBkk()) => (w.day?.d === day ? w.day.n : 0)
/** even fights ("สมน้ำสมเนื้อ"): the strength of the party is held near that of the land, the same drops, half as much EXP again */
export const EVEN = { pack: 0.82, elite: 1.05, boss: 1.4 }, EVEN_XP = 1.5
/** land = the strength of an everyday monster of that land; the numbers come from the simulation (tests/check-walk.mjs) */
export const evenPower = (power, land, kind = 'pack') => Math.min(power, land * EVEN[kind])

/** a pack that has come back since, beaten on another device meanwhile: this one was paid */
const gone = (w, enc) => { const p = packId(enc.id); return !!p && p[0] === enc.key && genOf(w, p[0]) > p[1] }
/** the same pack gives the same things on every device: chance is drawn from its number */
function seeded(id, go) { const was = Math.random; let a = hash(id); Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }; try { return go() } finally { Math.random = was } }
/**
 * A won fight. ctx: as for idle fight() plus xpPct and xpOf(mon id) (the same percentages idle uses) and joined. mons: [{ id, glow, gone }] without helpers.
 * The whole pack is one receipt: things, EXP of every monster, pieces of equipment, FIAT for pieces sold by his rules. → { farm, loot: [{ mon, drops, card, eq … }], xp, fiat, sold } or null when it was paid before.
 */
/** what a land gives for his own (lib/land/crops.js, herd.js): seeds of its plant now and then, always from an elite or a boss; the first elite of the forest and of the snow is followed home by an animal. The same on every device */
const FOLLOWS = { forest: 'pheasant', snow: 'goat' }
export function farFinds(f, enc, mons) {
  const land = MON_BY_ID[mons[0]?.id]?.map, crop = LAND_CROP[land], kind = enc.key.split(':')[1], add = {}, got = []; if (!crop) return { add, got }
  const n = kind === 'boss' ? 3 : kind === 'elite' ? 2 : hash(`far:${enc.id}`) % 100 < (f.land?.n?.[crop] > 0 ? 8 : 16) ? 1 : 0; if (n) { add[`land.g.s:${crop}`] = n; got.push({ seed: crop, n }) }
  const pet = kind === 'elite' && FOLLOWS[land]; if (pet && !(f.land?.n?.[`f:${pet}`] > 0)) { add[`land.n.f:${pet}`] = 1; got.push({ beast: pet, n: 1 }) }
  return { add, got }
}
export function win(f0, enc, mons, ctx, { now = Date.now(), even = false, marks = null, keeps = [], right = {} } = {}) {
  const w = walkOf(f0), day = todayBkk(new Date(now)), at = new Date(now), night = isNight(at), nm = night && isFullMoon(at) ? NIGHT.moonMult : 1; if (w.rc?.[enc.id] || gone(w, enc)) return null
  const g = { ...f0, bag: { ...f0.bag }, dex: { ...f0.dex }, eq: f0.eq && { ...f0.eq, pend: 0, sold: 0 } }, loot = [], x = [], eq = []
  seeded(enc.id, () => mons.forEach((m, i) => {
    const mon = MON_BY_ID[m.id]; if (m.gone) return; const l = handWin(g, mon, ctx, { glow: m.glow, night, nm })
    if (l.eq) { const u = `w${hash(`${enc.id}+${i}`).toString(36)}`; if (l.eq.act === 'keep') { const e = { ...g.eq.bag.find((q) => q.u === l.eq.u), u }; g.eq = { ...g.eq, bag: g.eq.bag.map((q) => (q.u === l.eq.u ? e : q)) }; eq.push(e) } l.eq = { ...l.eq, u } }
    x.push(huntXpOf(mon, m.glow) * (ctx.xpOf?.(mon.id) || 1) * (ctx.xpPct || 1) * (even ? EVEN_XP : 1)); loot.push({ mon: mon.id, glow: m.glow, ...l })
  })); if (!loot.length) return null
  const far = farFinds(f0, enc, mons), add = { ...diff(f0, g), ...(marks ? marks(loot) : {}), ...far.add, [`walk.sp.${enc.key}.g`]: 1 }, fiat = g.eq?.pend || 0, sold = g.eq?.sold || 0
  for (const key of keeps) if (!w.keeps?.[key] && loot.some((l) => l.mon === PIECES[key]?.mon)) add[`walk.keeps.${key}`] = 1
  // A page holds at most three distinct answers. Two copies of one encounter have the same keys.
  for (const [mon, n] of Object.entries(right)) if (SIGN[mon] && mons.some((m) => m.id === mon)) {
    const left = STAMP - Object.keys(w.reads?.[mon] || {}).length
    for (let j = 0; j < Math.min(n, left); j++) add[`walk.reads.${mon}.${enc.id}:${j}`] = 1
  }
  // pieces, cards and books come with the copy; the numbers with the receipt
  let out = { ...f0, eq: g.eq && { ...g.eq, shards: f0.eq?.shards || 0, pend: f0.eq?.pend || 0, sold: f0.eq?.sold || 0 } }; for (const k of ['cards', 'glowCards', 'cardSpare', 'glowSpare', 'cardPity', 'glowPity']) if (g[k] !== f0[k]) out[k] = g[k]
  out = settle(out, enc.id, { add, eq, day, x, w: [...new Set(['knight', ...(ctx.joined || [])])], fiat, c: loot.flatMap((l) => [l.card && `n:${l.card.id}`, l.glowCard && `g:${l.glowCard.id}`, ...(l.pity || []).map((q) => `p${q.glow ? 'g' : 'n'}:${q.id}`)].filter(Boolean)), t: now }); if (!out) return null
  const W = out.walk, seen = { ...(W.seen || {}) }; for (const l of loot) seen[l.mon] = 1
  return { farm: { ...out, walk: { ...W, seen, sp: { ...W.sp, [enc.key]: { ...W.sp[enc.key], t: now, ...(enc.key.endsWith(':elite') ? { k: out.kills?.[MON_BY_ID[mons[0].id].map] || 0, l: MON_BY_ID[mons[0].id].map } : {}) } } } }, loot, xp: (out.huntXp?.total || 0) - (f0.huntXp?.total || 0), fiat, sold, far: far.got }
}
/** a pack that ran away to the last one: gone, nothing paid */
export const ranAway = (f, enc, now = Date.now()) => { const out = gone(walkOf(f), enc) ? null : settle({ ...f, walk: walkOf(f) }, enc.id, { add: { [`walk.sp.${enc.key}.g`]: 1 }, t: now }); return out && put(out, `walk.sp.${enc.key}.t`, now) }
/** pick something up in the wild: 1 to 2 of a common material, back after six hours */
export function gather(f, map, i, now = Date.now(), marks = {}) {
  const node = MAPS[map].gather?.[i], w = walkOf(f), key = `${map}:${i}`; if (!node || backAt(w.gt[key], key, 'gather') > now) return null
  const g = w.gt[key]?.g || 0, n = 1 + (hash(`${key}${g}`) % 2), out = settle(f, `g:${key}:${g}`, { add: { [`bag.${node[1]}`]: n, [`walk.gt.${key}.g`]: 1, ...marks }, t: now }); return out && { farm: put(out, `walk.gt.${key}.t`, now), k: node[1], n }
}
/** a chest of the forest: once in a life, crafted things */
export const CHESTS = { c1: { mist: 2, trap: 1 }, c2: { bandage: 2, tonic: 1, smoke: 1 }, c3: { plate: 1, bread: 2, recall: 1 },
  c4: { bread: 2, bandage: 1 }, c5: { mist: 1, bait: 2 }, c6: { trap: 1, stew: 1, whistle: 1 }, c7: { bandage: 2, notes: 1 }, c8: { plate: 1, trap: 2 }, c9: { tonic: 1, smoke: 1, recall: 1 }, c10: { antidote: 2, bread: 2 }, c11: { antidote: 2, tonic: 1 }, c12: { mist: 2, plate: 1 },
  c13: { bread: 3, frame: 1 }, c14: { tonic: 2, whistle: 1 }, c15: { smoke: 2, notes: 2 }, c16: { stew: 2, bandage: 2 }, c17: { trap: 2, frame: 1 }, c18: { plate: 2, tonic: 1 }, c19: { mist: 2, bait: 2 }, c20: { smoke: 2, plate: 1 }, c21: { tonic: 2, recall: 1 }, c22: { notes: 2, antidote: 2 }, c23: { tonic: 2, plate: 1 }, c24: { banner: 1, feast: 1 } }
export function openChest(f, id, now = Date.now()) { if (!CHESTS[id] || walkOf(f).open[id]) return null; const out = settle(f, `c:${id}`, { add: Object.fromEntries(Object.entries(CHESTS[id]).map(([k, n]) => [`walk.kit.${k}`, n])), t: now }); return out && { farm: put(out, `walk.open.${id}`, 1), got: CHESTS[id] } }
export const useKit = (f, id, uid, now = Date.now()) => (walkOf(f).kit[id] > 0 ? settle(f, uid, { add: { [`walk.kit.${id}`]: -1 }, t: now }) : null)
/** the last camp fire he lit; the town is always one */
export const homeCamp = (w) => { const id = w.at?.camp || 'town'; for (const [map, m] of Object.entries(MAPS)) for (const c of m.camps || []) if (c[0] === id) return { id, map, x: c[1], y: c[2] + 1 }; return { id: 'town', map: 'town', x: 18, y: 15.6 } }
export const allCamps = () => Object.entries(MAPS).flatMap(([map, m]) => (m.camps || []).map((c) => ({ id: c[0], map, x: c[1], y: c[2] + 1, th: m.th })))
