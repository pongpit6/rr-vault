/**
 * What each land asks of him (owner 29 Dec 2026: every land plays its own way). Forest: read the tracks of a beast to its
 * den and come from behind. Coast: fetch a crate the sea left, turning the tide to get there and back. Snow: carry fire
 * over the ice before the torch burns down. One of each waits every four hours, nothing piles up, nothing is owed: it is
 * there when he walks by. Now and then the partner digs something up. Everything stays inside the Gate (no FIAT, no GOLD).
 * What a deed brings is written once (its key goes into the ledger: two devices, one reward).
 */
import { build, walkable, findPath, midOf, iceReach, MAPS, PEOPLE_AT } from './maps.js'
import { FOES, roll, pickRare, give, gearChance, partOf } from './world.js'

export const SPAN = 4 * 3600e3, DIG = 20 * 60e3
const slot = (now) => Math.floor(now / SPAN), copy = (g) => structuredClone(g), add = (o, k, n) => { o[k] = (o[k] || 0) + n }
/** from: the step of the story that opens it */
export const DEEDS = {
  hunt: { from: 6, region: 1, th: 'รอยเท้าใหม่', icon: '🐾' },
  crate: { from: 16, region: 2, th: 'ลังลอยน้ำ', icon: '📦' },
  fire: { from: 28, region: 3, th: 'โคมน้ำแข็ง', icon: '🔥' },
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
export const BOWL = ['lake', 16.9, 22.6], LANTERNS = [[8.8, 10.9], [23.2, 10.9], [3.6, 11.8], [28.4, 17.8], [16.6, 14.7]]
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
const PAYS = { crate: { coins: 10, mats: [['m_shell', 2], ['m_drift', 2], ['m_salt', 2]], shard: 4, gear: ['w_tide', 'a_tide', 'c_tide'] }, fire: { coins: 12, mats: [['m_frost', 2], ['m_wool', 2], ['m_coal', 2]], shard: 5, gear: ['w_snow', 'a_snow', 'c_snow', 'c_ember'] } }
/** the crate is opened, the lanterns burn: { g, got } */
export function deedDone(g0, k, rnd = Math.random, now = Date.now()) {
  if (!deedReady(g0, k, now)) return null
  const g = copy(g0), P = PAYS[k], got = { coins: P.coins, m_shard: P.shard }; g.coins += P.coins; add(g.bag, 'm_shard', P.shard)
  for (const [id, n] of P.mats) { add(g.bag, id, n); got[id] = n }
  if (rnd() < 0.35) got.gear = give(g, roll(P.gear[Math.floor(rnd() * P.gear.length)], pickRare([40, 40, 18, 2], rnd), rnd), now)
  close(g, k, now); return { g, got }
}

/* ---------- the partner digs ---------- */
const UNDER = [['m_chip', 'm_vine', 'm_dew', 'm_rail'], ['m_drift', 'm_shell', 'm_salt'], ['m_coal', 'm_frost', 'm_wool']]
export const digReady = (g, now = Date.now()) => g.w.step >= 5 && !((g.w.nodes.dig || 0) > now)
export const digKey = (now = Date.now()) => `dig:${Math.floor(now / DIG)}`
export function dig(g0, map, rnd = Math.random, now = Date.now()) {
  if (!digReady(g0, now)) return null
  const g = copy(g0), L = UNDER[(MAPS[map].region || 1) - 1], got = {}; for (let i = 0; i < 2; i++) add(got, L[Math.floor(rnd() * L.length)], 1); if (rnd() < 0.5) got.m_shard = 1; if (rnd() < 0.2) got.coins = 3
  for (const k in got) if (k === 'coins') g.coins += got[k]; else add(g.bag, k, got[k])
  g.w.nodes.dig = (Math.floor(now / DIG) + 1) * DIG; return { g, got }
}
export const openDeeds = (g, now = Date.now()) => Object.keys(DEEDS).filter((k) => DEEDS[k].region <= partOf(g) && deedReady(g, k, now)).map((k) => ({ k, ...DEEDS[k], map: k === 'hunt' ? huntMap(g, now) : k === 'crate' ? crateAt(now)[0] : 'lake' }))
