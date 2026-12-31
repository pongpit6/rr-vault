/**
 * His own land (owner 31 Dec 2026): bought piece by piece, cleared, tilled, planted and arranged by himself. Pure rules; lib/rpg.js saves, components/land draws.
 * farm.land = {
 *   lots: { a: 1 },                                     the pieces he has
 *   c: { '14:9': { t, s: 1 tilled, m: 1 compost, p: plant } },   a square he has touched; any record means what lay there is gone
 *   b: { id: { k, x, y, t } },                          everything that stands on the land; no x = it lies in the shed. Nothing is ever lost by moving it
 *   g: { carrot: 3, 's:carrot': 1, fish: 2, compost: 1 },  what he has: produce, seeds, fresh fish, compost. Two devices: both changes count (gameMerge.js)
 *   n: { carrot: 41 }, rc: { id: [t, kind, n] },        picked in all; the last crops picked, so that one plant picked on two devices counts once (merge.js)
 *   o: { npc: { n, t } }, day: { d, i: {} }, lv, sel }
 * plant p = { k, id, g, gt, w, e, q, a }: kind, its number (when it was planted), milliseconds grown at the time gt, wet until w, cares taken, quality points, how often it has borne.
 * Nothing dies. Dry soil: it grows at half the pace. Rain wets everything for an hour.
 */
import { cropOf, friends, CROPS } from './crops'
import { DIG, DIGS } from './herd'
import { HOUSE, LOTS, THING } from './things'
import { RAIN, SPELL, rainAt } from '../walk/sky'
import { paceOf } from './season'
export const WET = 24 * 36e5, RAINWET = 36e5, CARES = [1 / 3, 2 / 3], CELLS_W = 44, CELLS_H = 35
export const key = (x, y) => `${x}:${y}`, xy = (k) => k.split(':').map(Number)
const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0 }
export const roll = (s) => hash(s) / 4294967296
const PARTS = ['lots', 'c', 'b', 'g', 'n', 'o', 'a', 's', 'd', 'q', 'v']
/** the land of a save; what is missing or broken in an old save is empty, never a crash */
export const landOf = (f) => { const L = f?.land && typeof f.land === 'object' ? f.land : {}, o = { ...L }; for (const k of PARTS) if (!o[k] || typeof o[k] !== 'object') o[k] = {}; if (Object.values(o.c).some((c) => !c || typeof c !== 'object')) o.c = Object.fromEntries(Object.entries(o.c).filter(([, c]) => c && typeof c === 'object')); if (Object.values(o.b).some((b) => !b || typeof b !== 'object')) o.b = Object.fromEntries(Object.entries(o.b).filter(([, b]) => b && typeof b === 'object')); return o }
export const lotAt = (x, y) => Object.keys(LOTS).find((k) => { const [a, b, w, h] = LOTS[k].r; return x >= a && y >= b && x < a + w && y < b + h }) || null
export const mine = (L, x, y) => { const l = lotAt(x, y); return !!l && !!L.lots[l] }
export const picked = (L) => CROPS.reduce((a, v) => a + (L.n[v.id] || 0), 0)
export const add = (L, g) => { const o = { ...L.g }; for (const [k, n] of Object.entries(g)) { o[k] = (o[k] || 0) + n; if (o[k] <= 0) delete o[k] } return { ...L, g: o } }
export const holds = (L, need, n = 1) => Object.entries(need).every(([k, v]) => (L.g[k] || 0) >= v * n)

/* ---------- wild ground ---------- */
const WILD = [['weed', 0.12], ['thistle', 0.05], ['branch', 0.05], ['pebbles', 0.045], ['bramble', 0.025], ['stump', 0.022], ['rock', 0.028]]
/** squares nothing may stand on: the way in, the landing at the river, the pond */
export const WAY = (x, y) => (x >= 19 && x <= 22 && y <= 6) || (x >= 34 && y >= 9 && y <= 11) || (x >= 5 && x <= 10 && y >= 19 && y <= 23)
let wild = null
/** what lies where before he comes, the same for everybody; the yard in front of the house has a first clean corner */
export function wildAt(x, y) {
  if (!wild) { wild = {}; for (const [l, q] of Object.entries(LOTS)) { const [a, b, w, h] = q.r; for (let j = b; j < b + h; j++) for (let i = a; i < a + w; i++) { if (WAY(i, j) || (l === 'a' && i >= 13 && i <= 25 && j <= 12)) continue; let r = roll(`wild:${i}:${j}`); for (const [k, p] of WILD) { const v = l === 'a' ? p : p * 1.35; if (r < v) { wild[key(i, j)] = k; break } r -= v } } } }
  return wild[key(x, y)] || null
}
export const roughAt = (L, x, y) => (L.c[key(x, y)] ? null : wildAt(x, y))

/* ---------- time and water ---------- */
const rains = new Map()
/** the hours of rain since a time, as [from, to) with the wet hour after it */
function rainSpans(from, to) {
  const out = []; for (let n = Math.floor((from - RAINWET) / SPELL) - 1; n <= Math.floor(to / SPELL); n++) {
    let r = rains.get(n); if (r === undefined) { r = null; for (let s = 60; s < 1200; s += 60) if (rainAt('town', n * SPELL + s * 1e3) > 0) r = [r ? r[0] : n * SPELL + s * 1e3, n * SPELL + s * 1e3 + RAINWET]; if (rains.size > 6000) rains.clear(); rains.set(n, r) }
    if (r && r[1] > from && r[0] < to) { const l = out.at(-1); if (l && r[0] <= l[1]) l[1] = Math.max(l[1], r[1]); else out.push([...r]) }
  } return out
}
export const raining = (now) => RAIN.town > 0 && rainAt('town', now) > 0
/** milliseconds it has grown by now: whole pace while wet, half while dry */
export function grown(p, now, need = cropOf(p.k)?.ms || 1, fast = 1) {
  if (now <= p.gt || p.g >= need) return Math.min(need, p.g)
  const wetTo = Math.max(p.gt, Math.min(now, p.w || 0)); let wet = wetTo - p.gt
  if (wetTo < now) for (const [a, b] of rainSpans(wetTo, now)) wet += Math.max(0, Math.min(now, b) - Math.max(wetTo, a))
  return Math.min(need, p.g + (wet + (now - p.gt - wet) / 2) * fast)
}
export const wetNow = (p, now) => (p.w || 0) > now || rainSpans(now, now + 1).length > 0
/** ranks of the old garden upgrades (activities/progress.js) and what they do here */
export const boons = (tr = {}, lv = 1) => ({ rich: 0.04 * (tr.plots || 0), wet: WET * (1 + 0.2 * (tr.irrigation || 0)), wide: (tr.irrigation || 0) >= 5 ? 2 : (tr.irrigation || 0) >= 3 ? 1 : 0, fast: 1 + 0.02 * (tr.greenhouse || 0), thrift: 0.1 * (tr.fertilizer || 0), care: 0.05 + 0.01 * (tr.pest || 0), seed: 0.2 + 0.05 * (tr.seed || 0) + (lv >= 3 ? 0.1 : 0) })
/** near a thing that helps (well, scarecrow) */
export const helped = (L, k, x, y) => Object.values(L.b).some((b) => b.k === k && b.x != null && Math.abs(b.x - x) <= THING[k].reach && Math.abs(b.y - y) <= THING[k].reach)
const WANT = ['weed', 'bug', 'prop']
export const WANTS = { weed: 'ถอนหญ้า', bug: 'ไล่แมลง', prop: 'พยุงต้น' }
/** everything one can see of a square: → { rough } | { soil, m, crop, pct, left, dry, want, ripe, stage 0..3 } */
export function look(L, x, y, now, B = boons()) {
  const c = L.c[key(x, y)]; if (!c) { const r = wildAt(x, y); return { rough: r } } if (!c.s) return {}
  const p = c.p; if (!p) return { soil: 1, m: c.m }
  const K = cropOf(p.k); if (!K) return {} // sown by a newer version of the app: left alone, never a crash
  const need = K.ms, fast = B.fast * paceOf(p.k, p.id), well = helped(L, 'well', x, y), g = grown(well ? { ...p, w: now + 1 } : p, now, need, fast), pct = g / need, ripe = g >= need, dry = !ripe && !well && !wetNow(p, now), crow = !p.e && helped(L, 'scarecrow', x, y), e = crow && pct >= CARES[0] ? 1 : p.e || 0
  return { soil: 1, m: c.m, crop: K, p, pct, ripe, dry, want: !ripe && e < 2 && pct >= CARES[e] && !(crow && !e) ? WANT[Math.floor(roll(`${p.id}:${x}:${y}:${e}`) * 3)] : null, left: ripe ? 0 : (need - g) / (dry ? 0.5 : 1) / fast, stage: ripe ? 3 : pct < 0.22 ? 0 : pct < 0.6 ? 1 : 2, stars: starsOf((p.q || 0) + (c.m ? 1 : 0) + (p.f ? 1 : 0) + (crow ? 1 : 0)), e, crow }
}
/** quality: compost, a friend beside it, two cares (the first may be the scarecrow's). 0–1 one, 2–3 two, 4 three pieces */
export const starsOf = (q) => (q >= 4 ? 3 : q >= 2 ? 2 : 1)

/* ---------- deeds on a square: each gives a new land, or null when it cannot be done ---------- */
const cell = (L, x, y, c) => ({ ...L, c: { ...L.c, [key(x, y)]: c } })
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]]
/** a thing over this square, if any */
export function thingAt(L, x, y) { for (const [id, b] of Object.entries(L.b)) { if (b.x == null) continue; const T = THING[b.k]; if (T && x >= b.x && x < b.x + T.w && y <= b.y && y > b.y - T.h) return id } return null }
export const canTill = (L, x, y) => mine(L, x, y) && !WAY(x, y) && !roughAt(L, x, y) && !L.c[key(x, y)]?.s && !thingAt(L, x, y)
export const till = (L, x, y, now) => (canTill(L, x, y) ? cell(L, x, y, { t: now, s: 1 }) : null)
/** a bed becomes grass again; only an empty one */
export const level = (L, x, y, now) => { const c = L.c[key(x, y)]; return c?.s && !c.p ? { ...cell(L, x, y, { t: now }), ...(c.m > 1 ? { g: add(L, { compost: 1 }).g } : {}) } : null }
export const clear = (L, x, y, now) => (mine(L, x, y) && roughAt(L, x, y) ? cell(L, x, y, { t: now }) : null)
/** may it be sown? found = herbs he has picked before (they stay open) */
export const seedOpen = (L, k, found = null) => { const K = cropOf(k); return !!K && (picked(L) >= K.at || !!found?.[k] || (!!K.land && ((L.n[k] || 0) > 0 || (L.g[`s:${k}`] || 0) > 0))) }
/** → { L, fiat: price of the seed when none is left } */
export function plant(L, x, y, k, now, fed = false) {
  const c = L.c[key(x, y)], K = cropOf(k); if (!K || !c?.s || c.p || !mine(L, x, y)) return null
  const own = (L.g[`s:${k}`] || 0) > 0; let out = own ? add(L, { [`s:${k}`]: -1 }) : L, f = 0
  for (const [i, j] of SIDES) { const q = out.c[key(x + i, y + j)]; if (q?.p && friends(q.p.k, k)) { f = 1; if (!q.p.f) out = cell(out, x + i, y + j, { ...q, t: now, p: { ...q.p, f: 1 } }) } }
  return { L: cell(out, x, y, { ...c, t: now, ...(fed && !c.m ? { m: 1 } : {}), p: { k, id: now, g: 0, gt: now, w: 0, e: 0, q: 0, ...(f ? { f } : {}) } }), fiat: own ? 0 : K.seed, friend: f }
}
/** water: the square, and with better irrigation those around it */
export function water(L, x, y, now, B = boons()) {
  const one = (l, i, j) => { const c = l.c[key(i, j)], p = c?.p; if (!p) return null; const v = look(l, i, j, now, B); if (!v.crop || v.ripe || (p.w || 0) > now + B.wet * 0.75) return null; return cell(l, i, j, { ...c, t: now, p: { ...p, g: grown(p, now, v.crop.ms, B.fast * paceOf(p.k, p.id)), gt: now, w: now + B.wet } }) }
  let out = one(L, x, y); if (!out) return null
  if (B.wide) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && (B.wide > 1 || !i || !j)) out = one(out, x + i, y + j) || out
  return out
}
export const compost = (L, x, y, now) => { const c = L.c[key(x, y)]; return c?.s && !c.m && (L.g.compost || 0) > 0 && !(c.p && look(L, x, y, now).ripe) ? cell(add(L, { compost: -1 }), x, y, { ...c, t: now, m: now }) : null }
/** what a plant asks for: a point of quality, and it shoots up a little */
export function care(L, x, y, now, B = boons()) {
  const c = L.c[key(x, y)], v = look(L, x, y, now, B); if (!v.want) return null; const p = c.p, g = Math.min(v.crop.ms, grown(p, now, v.crop.ms, B.fast * paceOf(p.k, p.id)) + v.crop.ms * B.care)
  return cell(L, x, y, { ...c, t: now, p: { ...p, g, gt: now, e: v.e + 1, q: (p.q || 0) + (v.crow ? 2 : 1) } })
}
/** pick it. → { L, k, n, stars, seed, herb, id }: herbs go into the herb bag of the game (lib/rpg.js pays them by receipt) */
export function harvest(L, x, y, now, B = boons()) {
  const kk = key(x, y), c = L.c[kk], v = look(L, x, y, now, B); if (!v.ripe) return null
  const p = c.p, K = v.crop, a = p.a || 0, id = `${kk}:${p.id}:${a}`, stars = v.stars, n = p.n || stars + (roll(`rich:${id}`) < B.rich ? 1 : 0), seed = roll(`seed:${id}`) < (stars === 3 ? 1 : B.seed) ? 1 : 0, keep = c.m && roll(`thrift:${id}`) < B.thrift
  const next = a < K.again ? { t: now, s: 1, ...(c.m ? { m: c.m } : {}), p: { ...p, a: a + 1, g: K.ms * 0.55, gt: now, e: 1, q: 1 } } : { t: now, s: 1, l: p.k, ...(keep ? { m: c.m } : {}) } // l = what grew here, for who sows again
  let out = cell(L, x, y, next); const again = a < K.again, g = { ...(K.herb ? {} : { [p.k]: n }), ...(seed && !again ? { [`s:${p.k}`]: 1 } : {}) }
  out = add(out, g); out = { ...out, n: { ...out.n, [p.k]: (out.n[p.k] || 0) + n } }
  return { L: out, k: p.k, n, stars, seed: seed && !again ? 1 : 0, herb: !!K.herb, id, again }
}

/* ---------- things that stand ---------- */
export const lvOf = (L) => Math.max(1, Math.min(3, L.lv || 1))
export const propOf = (L, k) => (k === 'house' ? HOUSE[lvOf(L)].prop : THING[k].prop)
/** may it stand with its lower left square at x, y? id = the one being moved */
export function fits(L, k, x, y, id = null) {
  const T = THING[k]; for (let j = 0; j < T.h; j++) for (let i = 0; i < T.w; i++) { const X = x + i, Y = y - j, c = L.c[key(X, Y)], o = thingAt(L, X, Y); if (!mine(L, X, Y) || WAY(X, Y) || roughAt(L, X, Y) || c?.s || (o && o !== id)) return false } return true
}
export const shed = (L) => Object.entries(L.b).filter(([, b]) => b.x == null && THING[b.k])
export const countOf = (L, k) => Object.values(L.b).filter((b) => b.k === k).length
export const offered = (L, k) => { const T = THING[k]; return picked(L) >= T.at && !T.given && !T.prize && !(T.one && countOf(L, k)) }
export const put = (L, id, x, y, now) => { const b = L.b[id]; return b && fits(L, b.k, x, y, id) ? { ...L, b: { ...L.b, [id]: { k: b.k, x, y, t: now } } } : null }
export const store = (L, id, now) => { const b = L.b[id]; return b && b.x != null && THING[b.k] && !THING[b.k].given ? { ...L, b: { ...L.b, [id]: { k: b.k, t: now } } } : null }
/** how pretty the land is: every kind of decoration that stands, counted once */
export const grace = (L) => new Set(Object.values(L.b).filter((b) => b.x != null && THING[b.k]?.deco).map((b) => b.k)).size

/* ---------- what the night leaves on his ground ---------- */
export const GIFTS = 5, GIFT = { branch: { wood: 2 }, pebbles: { stone: 2 }, weed: { fiber: 2 }, wildherb: { herb: 2 }, seedbag: null }
/** five small finds a day on open ground of his own: → [{ i, x, y, k }] */
export function gifts(L, day) {
  if (!L.lots.a || (L.day?.d || '') > day) return []; const got = L.day?.d === day ? L.day.i || {} : {}, out = [], ks = Object.keys(GIFT), lots = Object.keys(LOTS).filter((k) => L.lots[k])
  for (let i = 0; i < GIFTS; i++) { if (got[i]) continue; for (let t = 0; t < 14; t++) { const [a, b, w, h] = LOTS[lots[Math.floor(roll(`gl:${day}:${i}:${t}`) * lots.length)]].r, x = a + Math.floor(roll(`gx:${day}:${i}:${t}`) * w), y = b + Math.floor(roll(`gy:${day}:${i}:${t}`) * h); if (WAY(x, y) || roughAt(L, x, y) || L.c[key(x, y)]?.s || thingAt(L, x, y) || out.some((q) => q.x === x && q.y === y)) continue; out.push({ i, x, y, k: ks[Math.floor(roll(`gk:${day}:${i}`) * ks.length)] }); break } }
  return out
}
/** take one: → { L, bag: materials, seed: kind } */
export function takeGift(L, day, i) {
  const q = gifts(L, day).find((x) => x.i === i); if (!q) return null; const was = L.day?.d === day ? L.day.i || {} : {}, open = CROPS.filter((v) => picked(L) >= v.at), k = open[Math.floor(roll(`gs:${day}:${i}`) * open.length)].id
  const out = { ...L, day: { ...(L.day?.d === day ? L.day : {}), d: day, i: { ...was, [i]: 1 } } }; return q.k === 'seedbag' ? { L: add(out, { [`s:${k}`]: 3 }), seed: k, bag: {} } : { L: out, bag: GIFT[q.k] }
}

/** what his pet dug up, the i-th time today: → { L, bag, g, seed: kind } or null */
export function takeDig(L, day, i) {
  if (!(i >= 0 && i < DIGS) || (L.day?.d || '') > day) return null; const D = L.day?.d === day ? L.day : { d: day, i: {} }; if (D.p?.[i]) return null
  const q = DIG[Math.floor(roll(`dig:${day}:${i}`) * DIG.length)], open = CROPS.filter((v) => picked(L) >= v.at), out = { ...L, day: { ...D, p: { ...D.p, [i]: 1 } } }
  if (q.seed) { const k = open[Math.floor(roll(`ds:${day}:${i}`) * open.length)].id; return { L: add(out, { [`s:${k}`]: q.seed }), bag: {}, g: {}, seed: k, n: q.seed } } return { L: q.g ? add(out, q.g) : out, bag: q.bag || {}, g: q.g || {} }
}

/* ---------- the first day ---------- */
export const START = { house: ['house', 13, 7], board: ['board', 18, 7], stall: ['stall', 23, 7] }
export const FIRST = { 's:radish': 6, 's:lettuce': 3 }
export function begin(now) {
  const c = {}; for (let y = 10; y <= 11; y++) for (let x = 15; x <= 17; x++) c[key(x, y)] = { t: now, s: 1 }
  return { lots: { a: 1 }, c, b: Object.fromEntries(Object.entries(START).map(([id, [k, x, y]]) => [id, { k, x, y, t: now }])), g: {}, n: {}, o: {}, lv: 1, t: now }
}
/** the first land. What still grew in the old garden stays behind (owner 31 Dec 2026: "อันที่เล่นค้างไว้เอาออกไปได้เลย"); tank house and greenhouse stand already for who has fish or flowers */
export function moveIn(f, now) {
  const L = begin(now), hb = f.herb || {}, pd = f.pond || {}
  if (Object.keys(pd.fish || {}).length || Object.keys(pd.dex || {}).length) L.b.tank = { k: 'tank', x: 23, y: 11, t: now }
  if (Object.keys(hb.flowers || {}).length || hb.cross || hb.cross2) L.b.green = { k: 'green', x: 19, y: 11, t: now }
  return L
}
