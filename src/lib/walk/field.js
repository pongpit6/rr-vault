/**
 * Out in the field: which packs stand where, who comes back when, wounds, camp fires, and what a won fight pays. Saved in farm.walk:
 * { at: { map, x, y, hp: { member: share }, camp, t }, camps, open (gates, chests, finds), sp: { 'f1:a': { g: how often beaten, t: when } }, gt (gathered), day: { d, n }, kit, up, miss, q (counters of quests),  idle, hold, load (moves taken along), easy, seen, rc (receipts.js) }
 */
import { MAP_BY_ID, MON_BY_ID, eliteOf, bossOf } from '../farmData'
import { handWin, huntXpOf, bossUp } from '../farm'
import { isNight, isFullMoon, NIGHT } from '../timeOfDay'
import { todayBkk } from '../bkkDate'
import { MAPS, packOf } from './lands'
import { diff, settle, put } from './receipts'

export const MIN = 6e4, BACK = { pack: [25, 35], elite: [40, 50], boss: [40, 40], gather: [360, 360] }
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
export const walkOf = (f) => ({ camps: { town: 1 }, open: {}, sp: {}, gt: {}, kit: {}, up: {}, miss: {}, q: {}, seen: {}, ...(f?.walk || {}) })
/** when something beaten or picked is back: a fixed moment, a little different for each time */
export const backAt = (rec, key, kind) => { if (!rec) return 0; const [a, b] = BACK[kind]; return rec.t + (a + ((hash(key + rec.g) % 1000) / 1000) * (b - a)) * MIN }
export const genOf = (w, key) => w.sp[key]?.g || 0

/** everything that stands on a map now: packs, the elite on its round, the boss in his den */
export function standing(f, id, now = Date.now()) {
  const m = MAPS[id], w = walkOf(f), out = []; if (!m.land) return out; const night = isNight(new Date(now)), odds = NIGHT.glow * (night && isFullMoon(new Date(now)) ? NIGHT.moonMult : 1), glows = (key, n) => night && hash(`${key}glow${n}`) % 10000 < odds * 10000
  for (const p of m.packs) { const key = `${id}:${p[0]}`, g = genOf(w, key); if (backAt(w.sp[key], key, 'pack') > now) continue; const mons = packOf(id, p[0], g); out.push({ key, id: `w:${key}:${g}`, x: p[1], y: p[2], r: p[3], mons, glow: mons.map((_, i) => glows(key + g, i)), sleeps: p[5] === 'sleeps', kind: 'pack' }) }
  if (m.elite) { const key = `${id}:elite`, g = genOf(w, key); if (backAt(w.sp[key], key, 'elite') <= now) out.push({ key, id: `w:${key}:${g}`, x: m.elite[1][0][0], y: m.elite[1][0][1], round: m.elite[1], mons: [eliteOf(MAP_BY_ID[m.land]).id], glow: [glows(key + g, 0)], kind: 'elite' }) }
  if (m.boss) { const key = `${id}:boss`, g = genOf(w, key); if (backAt(w.sp[key], key, 'boss') <= now && bossUp(f, m.land)) out.push({ key, id: `w:${key}:${g}`, x: m.boss[1], y: m.boss[2], r: 0, mons: [bossOf(MAP_BY_ID[m.land]).id], glow: [false], kind: 'boss' }) }
  return out
}
/** the next moment at which something comes back on a map, or null */
export function nextBack(f, id, now = Date.now()) { const w = walkOf(f), m = MAPS[id]; const l = [...(m.packs || []).map((p) => [`${id}:${p[0]}`, 'pack']), ...(m.elite ? [[`${id}:elite`, 'elite']] : []), ...(m.boss ? [[`${id}:boss`, 'boss']] : [])].map(([k, q]) => backAt(w.sp[k], k, q)).filter((t) => t > now); return l.length ? Math.min(...l) : null }

/* ---------- EXP by hand: less and less the longer the day (owner 30 Dec 2026) ---------- */
export const STEPS = [[60, 0.5], [150, 0.25], [Infinity, 0.1]]
export const stepOf = (n) => STEPS.find(([to]) => n < to)[1]
export const killsToday = (w, day = todayBkk()) => (w.day?.d === day ? w.day.n : 0)
/** even fights ("สมน้ำสมเนื้อ"): the strength of the party is held near that of the land, the same drops, half as much EXP again */
export const EVEN = { pack: 0.82, elite: 1.05, boss: 1.4 }, EVEN_XP = 1.5
/** land = the strength of an everyday monster of that land; the numbers come from the simulation (tests/check-walk.mjs) */
export const evenPower = (power, land, kind = 'pack') => Math.min(power, land * EVEN[kind])

/**
 * A won fight. ctx: as for idle fight() plus xpPct and xpOf(mon id) (the same percentages idle uses) and joined. mons: [{ id, glow, gone }] without helpers.
 * Every monster is a kill of its own; the whole pack is one receipt. → { farm, loot: [{ mon, drops, card, eq … }], xp, fiat: from auto-sold pieces } or null when it was paid before.
 */
export function win(f0, enc, mons, ctx, { now = Date.now(), even = false, marks = null } = {}) {
  const w = walkOf(f0), day = todayBkk(new Date(now)), at = new Date(now), night = isNight(at), nm = night && isFullMoon(at) ? NIGHT.moonMult : 1; if (w.rc?.[enc.id]) return null
  const g = { ...f0, bag: { ...f0.bag }, dex: { ...f0.dex }, eq: f0.eq && { ...f0.eq } }, loot = []; let raw = w.xr || 0, n = killsToday(w, day), first = true
  for (const m of mons) {
    const mon = MON_BY_ID[m.id]; if (m.gone) continue
    const l = handWin(g, mon, ctx, { glow: m.glow, night, nm }), x = huntXpOf(mon, m.glow) * (ctx.xpOf?.(mon.id) || 1) * (ctx.xpPct || 1) * stepOf(n) * (even ? EVEN_XP : 1); n++; raw += x; loot.push({ mon: mon.id, glow: m.glow, xp: x, ...l })
  }
  const xp = Math.floor(raw); if (xp > 0) { g.mxp = { ...(g.mxp || {}) }; for (const id of new Set(['knight', ...(ctx.joined || [])])) g.mxp[id] = (g.mxp[id] || 0) + xp }
  const add = { ...diff(f0, g), ...(marks ? marks(loot) : {}), [`walk.sp.${enc.key}.g`]: 1 }, eq = loot.filter((l) => l.eq?.act === 'keep').map((l) => g.eq.bag.find((x) => x.u === l.eq.u))
  // the piece itself, cards and books come with the copy; the numbers with the receipt
  const num = (k) => f0.eq?.[k] || 0; let out = { ...f0, eq: g.eq && { ...g.eq, shards: num('shards'), pend: num('pend'), sold: num('sold') } }; for (const k of ['cards', 'glowCards', 'cardSpare', 'glowSpare', 'cardPity', 'glowPity']) if (g[k] !== f0[k]) out[k] = g[k]
  if (ctx.today) { const h = f0.huntXp; out.huntXp = { date: ctx.today, day: (h?.date === ctx.today ? h.day || 0 : 0) + xp, total: (h?.total || 0) + xp } }
  loot.forEach((l, i) => { if (!out) return; out = first ? settle(out, enc.id, { add, eq: eq[0] || null, day, t: now }) : settle(out, `${enc.id}+${i}`, { add: {}, eq: eq[i] || null, day, t: now }); first = false })
  if (!out) return null
  const W = out.walk, seen = { ...(W.seen || {}) }; for (const l of loot) seen[l.mon] = 1
  return { farm: { ...out, walk: { ...W, xr: raw - xp, seen, sp: { ...W.sp, [enc.key]: { ...W.sp[enc.key], t: now } } } }, loot, xp }
}
/** pick something up in the wild: 1 to 2 of a common material, back after six hours */
export function gather(f, map, i, now = Date.now()) {
  const node = MAPS[map].gather?.[i], w = walkOf(f), key = `${map}:${i}`; if (!node || backAt(w.gt[key], key, 'gather') > now) return null
  const g = w.gt[key]?.g || 0, n = 1 + (hash(`${key}${g}`) % 2), out = settle(f, `g:${key}:${g}`, { add: { [`bag.${node[1]}`]: n, [`walk.gt.${key}.g`]: 1 }, t: now }); return out && { farm: put(out, `walk.gt.${key}.t`, now), k: node[1], n }
}
/** a chest of the forest: once in a life, crafted things */
export const CHESTS = { c1: { mist: 2, trap: 1 }, c2: { bandage: 2, tonic: 1, smoke: 1 }, c3: { plate: 1, bread: 2, recall: 1 } }
export function openChest(f, id, now = Date.now()) { if (!CHESTS[id] || walkOf(f).open[id]) return null; const out = settle(f, `c:${id}`, { add: Object.fromEntries(Object.entries(CHESTS[id]).map(([k, n]) => [`walk.kit.${k}`, n])), t: now }); return out && { farm: put(out, `walk.open.${id}`, 1), got: CHESTS[id] } }
export const useKit = (f, id, uid, now = Date.now()) => (walkOf(f).kit[id] > 0 ? settle(f, uid, { add: { [`walk.kit.${id}`]: -1 }, t: now }) : null)
/** a won fight gives everybody a breath: this share of HP back */
export const BREATH = 0.12
/** the last camp fire he lit; the town is always one */
export const homeCamp = (w) => { const id = w.at?.camp || 'town'; for (const [map, m] of Object.entries(MAPS)) for (const c of m.camps || []) if (c[0] === id) return { id, map, x: c[1], y: c[2] + 1 }; return { id: 'town', map: 'town', x: 18, y: 15.6 } }
export const allCamps = () => Object.entries(MAPS).flatMap(([map, m]) => (m.camps || []).map((c) => ({ id: c[0], map, x: c[1], y: c[2] + 1, th: m.th })))
