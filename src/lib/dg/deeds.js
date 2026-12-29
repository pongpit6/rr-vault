/**
 * What each land asks of him (owner 29 Dec 2026: every land plays its own way). Forest: read the tracks of a beast to its
 * den and come from behind. Coast: fetch a crate the sea left, turning the tide to get there and back. Snow: carry fire
 * over the ice before the torch burns down. Roofs: catch the tail of a lost kite out of the wind while he glides. Factory:
 * pick gear parts off a running belt before the furnace has them. Village: find the place of an old photograph and take it
 * again, in its own time. Library: one beam through three crystals. Train: three suitcases to the lamp of their colour
 * while the car leans. One of each waits every four hours, nothing piles up, nothing is owed: it is
 * there when he walks by. Now and then the partner digs something up. Everything stays inside the Gate (no FIAT, no GOLD).
 * What a deed brings is written once (its key goes into the ledger: two devices, one reward).
 */
import { build, walkable, findPath, midOf, iceReach, MAPS, PEOPLE_AT } from './maps.js'
import { lanesOf, isVoid } from './wind.js'
import { light, way } from './light.js'
import { LANDS } from './lands/index.js'
import { FOES, roll, pickRare, give, gearChance, partOf } from './world.js'

export const SPAN = 4 * 3600e3, DIG = 20 * 60e3
const slot = (now) => Math.floor(now / SPAN), copy = (g) => structuredClone(g), add = (o, k, n) => { o[k] = (o[k] || 0) + n }
/** from: the step of the story that opens it */
export const DEEDS = {
  hunt: { from: 6, region: 1, th: 'รอยเท้าใหม่', icon: '🐾' },
  crate: { from: 16, region: 2, th: 'ลังลอยน้ำ', icon: '📦' },
  fire: { from: 28, region: 3, th: 'โคมน้ำแข็ง', icon: '🔥' },
  tail: { from: 35, region: 4, th: 'หางว่าวที่หลุดลอย', icon: '🪁' },
  parts: { from: 46, region: 5, th: 'ชิ้นส่วนบนสายพาน', icon: '⚙️' },
  photo: { from: 53, region: 6, th: 'รูปถ่ายใบเก่า', icon: '📷' },
  stars: { from: 62, region: 7, th: 'ดาวสามดวง', icon: '⭐' },
  bags: { from: 71, region: 8, th: 'กระเป๋าสามสี', icon: '🧳' },
}
export const deedReady = (g, k, now = Date.now()) => g.w.step >= DEEDS[k].from && !((g.w.nodes[`deed:${k}`] || 0) > now)
export const deedKey = (k, now = Date.now()) => `deed:${k}:${slot(now)}`
const close = (g, k, now) => { g.w.nodes[`deed:${k}`] = Math.max(g.w.nodes[`deed:${k}`] || 0, (slot(now) + 1) * SPAN) }
/** a deed begun is finished as the one it was, also when the next four hours have started: `t` = when he began. It waits as long again, then the land has moved on */
export const since = (x, now = Date.now()) => (x?.t && now - x.t < SPAN && slot(now) !== slot(x.t) ? x.t : now)
/** too old to be finished: what he carries is gone, the land has something new */
export const expired = (x, now = Date.now()) => !!x?.t && slot(now) !== slot(x.t) && now - x.t >= SPAN
const rng = (seed) => { let s = (Math.imul(seed, 2654435761) ^ 0x9e3779b9) >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 } }

/* ---------- forest: tracks ---------- */
const BEAST = { edge: ['F2', 'F3'], stream: ['F3', 'F4'], fork: ['F5', 'F2'], deep: ['F7', 'F9'] }
export const huntMap = (g, now = Date.now()) => { const L = ['edge', 'stream', 'fork', ...(g.w.step >= 12 ? ['deep'] : [])]; return L[Math.floor(rng(slot(now) + 5)() * L.length)] }
const plans = new Map()
/** three signs and the den; from the second on a false one lies well off the way the prints point. [x, y] in cells */
export function huntPlan(id, now = Date.now()) {
  const n = slot(now), key = `${id}:${n}`; if (plans.has(key)) return plans.get(key)
  const m = build(id), M = MAPS[id], busy = [...(M.nodes || []).map((q) => [q[1], q[2]]), ...(M.chests || []).map((q) => [q[1], q[2]]), ...(M.props || []).map((q) => [q[1], q[2]]), ...(PEOPLE_AT[id] || []), ...(M.gates || []).filter((q) => q.prop).map((q) => [q.x, q.y])], shut = (M.gates || []).filter((q) => q.skill)
  const e = m.exits[0], home = [e.side === 'W' ? 1.6 : e.side === 'E' ? m.w - 1.6 : e.at + 1, e.side === 'N' ? 2 : e.side === 'S' ? m.h - 2 : e.at + 1], clear = (x, y) => [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.6], [0, -0.7]].every(([a, b]) => walkable(m, (x + a) * 32, (y + b) * 32)) && !busy.some(([a, b]) => Math.hypot(a - x, b - y) < 1.9) && '.,'.includes(m.g[Math.floor(y)]?.[Math.floor(x)])
  const go = (a, b) => findPath(m, [a[0] * 32, a[1] * 32], [b[0] * 32, b[1] * 32], shut, 3000), turn = (a, b, c) => { const p = Math.atan2(b[1] - a[1], b[0] - a[0]), q = Math.atan2(c[1] - a[1], c[0] - a[0]); return Math.abs(Math.atan2(Math.sin(p - q), Math.cos(p - q))) }
  for (let t = 0; t < 60; t++) {
    const r = rng(n * 61 + t * 7 + id.length * 977), at = () => [+(2.5 + r() * (m.w - 5)).toFixed(1), +(3.2 + r() * (m.h - 5)).toFixed(1)], pts = [], off = []
    const find = (test) => { for (let i = 0; i < 260; i++) { const p = at(); if (clear(...p) && test(p)) return p } return null }
    const far = (p, d) => [...pts, ...off].filter(Boolean).every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) >= d)
    const first = find((p) => { const d = Math.hypot(p[0] - home[0], p[1] - home[1]); return d > 4 && d < 11 && go(home, p) }); if (!first) continue
    pts.push(first)
    while (pts.length < 4) {
      const a = pts.at(-1), p = find((q) => { const d = Math.hypot(q[0] - a[0], q[1] - a[1]); return d > 5.5 && d < 12 && far(q, 4.4) && go(a, q) }); if (!p) break
      pts.push(p); if (pts.length < 4) off[pts.length - 1] = find((q) => { const d = Math.hypot(q[0] - a[0], q[1] - a[1]); return d > 4.5 && d < 11 && turn(a, p, q) > 1.3 && far(q, 4) && go(a, q) })
      else off[3] = null
    }
    if (pts.length === 4 && off[1] && off[2]) { const k = Math.floor(r() * 4), out = { map: id, pts, off, look: [0, 1, 2, 3].map((i) => 1 + ((i + k) % 4)), foe: BEAST[id][Math.floor(r() * BEAST[id].length)] }; plans.set(key, out); return out }
  }
  plans.set(key, null); return null
}
/** a quarry in its den: tougher than its kind, and it has more on it. Added to what the win already gave */
export const DEN = { hp: 1.35, atk: 1.08 }
export function denMore(g, id, rnd = Math.random, now = Date.now()) {
  const out = { m_shard: 3, coins: 5 }; add(g.bag, 'm_shard', 3); g.coins += 5; close(g, 'hunt', now)
  let gear = null; if (rnd() * 100 < Math.min(60, gearChance(g, id, now) + 20)) gear = give(g, roll(FOES[id].gear[1][Math.floor(rnd() * FOES[id].gear[1].length)], pickRare([35, 42, 20, 3], rnd), rnd), now)
  return { got: out, gear }
}

/* ---------- coast: the crate ---------- */
/** where the sea leaves it: map, cell. All of them need the tide turned on the way */
export const CRATES = [['flats', 22.6, 12.4], ['flats', 14.4, 19.2], ['dune', 6.4, 18.4]], DEPOT = ['port', 12, 11.6]
export const crateAt = (now = Date.now()) => CRATES[Math.floor(rng(slot(now) + 11)() * CRATES.length)]
/* ---------- snow: the fire ---------- */
export const BOWL = ['lake', 14.9, 22.2], LANTERNS = [[8.8, 10.9], [23.2, 10.9], [3.6, 11.8], [28.4, 17.8], [16.6, 14.7]]
export const lanternsAt = (now = Date.now()) => { const r = rng(slot(now) + 23), a = Math.floor(r() * LANTERNS.length); return [a, (a + 1 + Math.floor(r() * (LANTERNS.length - 1))) % LANTERNS.length] }
/** the fewest slides from one place to within reach of another; null = no way */
export function slidesTo(m, from, to, extra = []) {
  const seen = iceReach(m, from[0] * 32, from[1] * 32, extra); let best = null
  for (const [j, v] of seen) { const [x, y] = midOf(j % m.w, Math.floor(j / m.w)); if (Math.hypot(x - to[0] * 32, y - to[1] * 32) < 44) { const n = v?.[4] || 0; if (best == null || n < best) best = n } }
  return best
}
/** how many slides a torch lasts tonight: the shorter order, and two to spare */
export function torchLasts(list, extra = []) {
  const m = build('lake'), B = BOWL.slice(1), [a, b] = list.map((i) => LANTERNS[i]), way = (p, q) => { const x = slidesTo(m, B, p, extra), y = slidesTo(m, p, q, extra); return x == null || y == null ? null : x + y }
  const n = [way(a, b), way(b, a)].filter((v) => v != null); return n.length ? Math.min(...n) + 2 : null
}
/* ---------- roofs: the tail of a kite ---------- */
/** where the wind may carry a piece: map, then cells in the lanes. Five are out, of these, every four hours */
export const TAIL_MAPS = ['eaves', 'lines'], TAILS = 5
const airs = new Map()
/** five places in the air of tonight's map, spread over its winds. [x, y] in cells */
export function tailsAt(now = Date.now()) {
  const n = slot(now); if (airs.has(n)) return airs.get(n)
  const r = rng(n + 37), id = TAIL_MAPS[Math.floor(r() * TAIL_MAPS.length)], m = build(id), all = [...(m.fans || []).flatMap((f) => f.lanes), ...m.vents], pts = []
  for (let t = 0; pts.length < TAILS && t < 400; t++) { const l = all[Math.floor(r() * all.length)], [a, b, w, h] = l.r, x = +(a + 0.7 + r() * (w - 1.4)).toFixed(1), y = +(b + 0.7 + r() * (h - 1.4)).toFixed(1); if (isVoid(m, x * 32, y * 32 + 5) && !pts.some((p) => Math.hypot(p[0] - x, p[1] - y) < 2.4) && !(m.posts || []).some((p) => Math.hypot(p[0] - x, p[1] - y) < 1.4)) pts.push([x, y]) }
  const out = { map: id, pts }; airs.set(n, out); return out
}
/** is this piece in a wind that blows now? */
export const tailUp = (m, turned, [x, y]) => lanesOf(m, turned).some((l) => x >= l.r[0] && x < l.r[0] + l.r[2] && y >= l.r[1] && y < l.r[1] + l.r[3])
/* ---------- factory: parts on the belt ---------- */
export const PARTS = 5, PART_MAP = 'dock'
/** where part i is when the clock of the map says clk: it rides one of the two slow belts, falls, comes again. null = in the furnace */
export function partAt(i, clk, now = Date.now()) {
  const m = MAPS[PART_MAP], n = slot(now), b = m.belts[(i + n) % 2], [x, y, w] = b.r, t = (clk + i * 1.37 + (n % 5) * 0.4) % 6.2, u = t * 84; if (u > w * 32 - 10) return null
  return { x: (b.d[0] > 0 ? x * 32 + 6 + u : (x + w) * 32 - 6 - u), y: (y + 0.72 + ((i * 7 + n) % 3) * 0.42) * 32 }
}
/* ---------- village: the photograph ---------- */
/** places somebody took a picture of, long ago: map, then where he stood */
export const VIEWS = [['lane', 27, 8.4], ['lane', 17.4, 16.2], ['square', 11.4, 9.6], ['square', 26.4, 9.2], ['paddy', 5, 17.6], ['paddy', 31, 8.2], ['school', 13.4, 14.4], ['school', 26, 22]]
export const viewAt = (now = Date.now()) => VIEWS[Math.floor(rng(slot(now) + 41)() * VIEWS.length)]
/* ---------- library: one beam, three crystals ---------- */
export const STAR_MAP = 'hall', skies = new Map()
/** three cells one beam can touch all at once, but does not as the mirrors stand at first */
export function starsAt(now = Date.now()) {
  const n = slot(now); if (skies.has(n)) return skies.get(n)
  const m = build(STAR_MAP), r = rng(n + 53), R = m.rays[1], one = { ...m, rays: [R], stars: [], doors: [] }; let out = null
  const path = (st) => { const L = light({ ...one }, st), turns = L.hit.size, C = [...L.cells].map((c) => c.split(',').map(Number)).filter(([x, y]) => !m.mirrors.some((q) => q[0] === x && q[1] === y)); return { turns, C } }
  for (let t = 0; t < 300 && !out; t++) {
    const st = Object.fromEntries(m.wing.map((i) => [i, r() < 0.5 ? 1 : 0])), { turns, C } = path(st); if (turns < 3) continue
    const far = C.filter(([x, y]) => m.g[y][x] === '.' && Math.hypot(x - R.at[0], y - R.at[1]) > 3), pts = []; for (let k = 0; k < 60 && pts.length < 3; k++) { const c = far[Math.floor(r() * far.length)]; if (c && pts.every((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) > 2.4 && p[0] !== c[0] || (Math.hypot(p[0] - c[0], p[1] - c[1]) > 2.4 && p[1] !== c[1]))) pts.push(c) }
    if (pts.length < 3) continue
    if (light({ ...one }, {}, pts).lit.size === 3) continue
    out = pts
  }
  skies.set(n, out); return out
}
export const wayOf = way
/* ---------- train: three suitcases ---------- */
export const CASE_MAP = 'bags', CASES = [[6.4, 9.4], [21, 11], [36.6, 5.8]], LAMPS = [[12.8, 11.4], [29, 11.2], [46, 9.2]]
/** which lamp belongs to which colour tonight: red, blue, yellow */
export const lampsAt = (now = Date.now()) => { const r = rng(slot(now) + 67), L = [0, 1, 2]; for (let i = 2; i; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]] } return L.map((k) => LAMPS[k]) }
const PAYS = { crate: { coins: 10, mats: [['m_shell', 2], ['m_drift', 2], ['m_salt', 2]], shard: 4, gear: ['w_tide', 'a_tide', 'c_tide'] }, fire: { coins: 12, mats: [['m_frost', 2], ['m_wool', 2], ['m_coal', 2]], shard: 5, gear: ['w_snow', 'a_snow', 'c_snow', 'c_ember'] }, tail: { coins: 14, mats: [['m_ribbon', 2], ['m_wire', 2], ['m_feather', 2]], shard: 6, gear: ['w_kite', 'a_kite', 'c_kite', 'c_post'] },
  ...Object.fromEntries(['parts', 'photo', 'stars', 'bags'].map((k, i) => { const l = LANDS[i], [a, b] = Object.keys(l.sets); return [k, { coins: 16 + i * 2, mats: Object.values(l.nodes).map((n) => [n.give, 2]), shard: 7 + i, gear: [`w_${a}`, `a_${a}`, `c_${a}`, `c_${b}`] }] })) }
/** the crate is opened, the lanterns burn: { g, got } */
export function deedDone(g0, k, rnd = Math.random, now = Date.now()) {
  if (!deedReady(g0, k, now)) return null
  const g = copy(g0), P = PAYS[k], got = { coins: P.coins, m_shard: P.shard }; g.coins += P.coins; add(g.bag, 'm_shard', P.shard)
  for (const [id, n] of P.mats) { add(g.bag, id, n); got[id] = n }
  if (rnd() < 0.35) got.gear = give(g, roll(P.gear[Math.floor(rnd() * P.gear.length)], pickRare([40, 40, 18, 2], rnd), rnd), now)
  close(g, k, now); return { g, got }
}

/* ---------- the partner digs ---------- */
const UNDER = [['m_chip', 'm_vine', 'm_dew', 'm_rail'], ['m_drift', 'm_shell', 'm_salt'], ['m_coal', 'm_frost', 'm_wool'], ['m_ribbon', 'm_wire', 'm_feather'], ...LANDS.map((l) => Object.values(l.nodes).map((n) => n.give))]
export const digReady = (g, now = Date.now()) => g.w.step >= 5 && !((g.w.nodes.dig || 0) > now)
export const digKey = (now = Date.now()) => `dig:${Math.floor(now / DIG)}`
export function dig(g0, map, rnd = Math.random, now = Date.now()) {
  if (!digReady(g0, now)) return null
  const g = copy(g0), L = UNDER[(MAPS[map].region || 1) - 1], got = {}; for (let i = 0; i < 2; i++) add(got, L[Math.floor(rnd() * L.length)], 1); if (rnd() < 0.5) got.m_shard = 1; if (rnd() < 0.2) got.coins = 3
  for (const k in got) if (k === 'coins') g.coins += got[k]; else add(g.bag, k, got[k])
  g.w.nodes.dig = (Math.floor(now / DIG) + 1) * DIG; return { g, got }
}
/** what waits where. `at`: when a deed already begun was begun (it stays where it was) */
export const openDeeds = (g, now = Date.now(), at = {}) => Object.keys(DEEDS).map((k) => [k, at[k] ?? now]).filter(([k, t]) => DEEDS[k].region <= partOf(g) && deedReady(g, k, t)).map(([k, t]) => ({ k, ...DEEDS[k], map: k === 'hunt' ? huntMap(g, t) : k === 'crate' ? crateAt(t)[0] : k === 'tail' ? tailsAt(t).map : k === 'parts' ? PART_MAP : k === 'photo' ? 'square' : k === 'stars' ? STAR_MAP : k === 'bags' ? CASE_MAP : 'lake' }))
