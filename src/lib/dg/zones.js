/**
 * What can be reached with the machines as they stand, and which one to touch next (regions 5 to 8). A map is cut into
 * zones: floor one can walk without a ride, for each time (region 6) and each set of open doors (region 7). Rides join
 * zones, levers and mirrors change which rides and doors there are, the watch changes the time. Searched breadth first,
 * so the arrow always points at the first of the fewest steps. Pure; the tests walk the same graph for traps.
 */
import { build, walkable, MAPS } from './maps.js'
import { rides, isFast } from './works.js'
import { light, doorGates } from './light.js'

const S = 16, memo = new Map()
export const hasMachines = (id) => !!(MAPS[id].belts?.some((b) => b.fast) || MAPS[id].mirrors || MAPS[id].twin)
const openKey = (m, st) => (m.doors ? [...light(m, st).open].join('') : '')
/** zones of a map at a time and with the doors as they are: { of(x, y) → number or 0, n } */
export function zones(id, era = 1, st = {}, gates = []) {
  const m = build(id, era), k = `${id}|${era}|${openKey(m, st)}|${gates.map((g) => g.id || `${g.x},${g.y}`).join()}`; if (memo.has(k)) return memo.get(k)
  const W = m.w * 2, H = m.h * 2, z = new Int16Array(W * H), shut = [...gates, ...doorGates(m, st)], ok = new Uint8Array(W * H); let n = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const px = x * S + 8, py = y * S + 12; ok[y * W + x] = walkable(m, px, py, shut) && !(m.belts && isFast(m, px, py)) ? 1 : 0 }
  for (let i = 0; i < z.length; i++) { if (!ok[i] || z[i]) continue; n++; const q = [i]; z[i] = n; while (q.length) { const c = q.pop(), x = c % W; for (const j of [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, c - W, c + W]) if (j >= 0 && j < z.length && ok[j] && !z[j]) { z[j] = n; q.push(j) } } }
  const near = (x, y) => { const a = Math.floor(x / S), b = Math.floor((y - 4) / S); for (let r = 0; r < 4; r++) { let best = null; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r || a + i < 0 || a + i >= W || b + j < 0 || b + j >= H) continue; const v = z[(b + j) * W + a + i], d = Math.hypot(i, j); if (v && (!best || d < best[1])) best = [v, d] } if (best) return best[0] } return 0 }
  const out = { z, W, H, n, of: near, m }; if (memo.size > 400) memo.clear(); memo.set(k, out); return out
}
/** where one may flip the time: cells free in both, as pairs of zones → a list of places */
const flips = new Map()
function flipOf(id, gates) {
  const a = zones(id, 1, {}, gates), b = zones(id, 0, {}, gates), k = `${id}|${gates.map((g) => g.id || `${g.x},${g.y}`).join()}`; if (flips.has(k)) return flips.get(k)
  const out = new Map(); for (let i = 0; i < a.z.length; i++) if (a.z[i] && b.z[i]) { const p = `${a.z[i]}>${b.z[i]}`; if (!out.has(p)) out.set(p, []); out.get(p).push([(i % a.W) * S + 8, Math.floor(i / a.W) * S + 12]) }
  flips.set(k, out); return out
}
const wheels = (m) => (m.levers || []).map((l) => [l.at[0] * 32, l.at[1] * 32 + 14]).concat((m.mirrors || []).map((q) => [q[0] * 32 + 16, q[1] * 32 + 40]))
const flick = (m, st, i) => ({ ...st, [i]: m.mirrors ? ((st[i] ?? m.mirrors[i][2]) + 1) % 2 : st[i] ? 0 : 1 })
/**
 * the states one can come to from a place: breadth first. can: { turn, flip }. stop(node) ends it. Each node: { era, st, zone,
 * first: what to do first, depth }.
 */
export function explore(id, { era = 1, st = {}, from, gates = [], can = { turn: true, flip: true }, stop = null, max = 6000, only = null }) {
  const m0 = MAPS[id], num = (s) => (m0.levers || m0.mirrors || []).map((_, i) => (s[i] ?? (m0.mirrors ? m0.mirrors[i][2] : 0)) % 2).join(''), start = { era, st, zone: zones(id, era, st, gates).of(...from), first: null, depth: 0 }, key = (n) => `${n.era}|${num(n.st)}|${n.zone}`, seen = new Map([[key(start), start]]), q = [start], links = []
  const add = (p, n, act) => { n.first = p.first || act; n.depth = p.depth + 1; n.from = p; n.act = act; const k = key(n); if (n.zone) links.push([key(p), k]); if (n.zone && !seen.has(k)) { seen.set(k, n); q.push(n) } }
  for (let i = 0; i < q.length && seen.size < max; i++) {
    const p = q[i]; if (!p.zone) continue; if (stop?.(p)) return { hit: p, seen, links }
    const Z = zones(id, p.era, p.st, gates), m = Z.m
    if (m.belts) for (const r of rides(m, p.st, gates)) if (Z.of(...r.at) === p.zone) add(p, { era: p.era, st: p.st, zone: Z.of(...r.to) }, { kind: 'ride', at: r.at, d: r.d, to: r.to, ride: r })
    if (can.turn) wheels(m).forEach((w, k) => { if ((only && !only.includes(k)) || Z.of(...w) !== p.zone) return; const st2 = flick(m, p.st, k); add(p, { era: p.era, st: st2, zone: zones(id, p.era, st2, gates).of(...w) }, { kind: 'turn', i: k, at: w }) })
    if (m.twin && can.flip) for (const [pair, list] of flipOf(id, gates)) { const [a, b] = pair.split('>').map(Number); if ((p.era ? a : b) === p.zone) add(p, { era: p.era ? 0 : 1, st: p.st, zone: p.era ? b : a }, { kind: 'flip', list }) }
  }
  return { hit: null, seen, links }
}
/** the first thing to do on the way from a to b, or null when he can simply walk (or there is no way) */
export function hint(id, { era = 1, st = {}, from, to, gates = [], can, want = null }) {
  if (!hasMachines(id)) return null
  const goal = (n) => (want == null || n.era === want) && (() => { const Z = zones(id, n.era, n.st, gates), t = Z.of(...to); return !!t && t === n.zone })()
  const r = explore(id, { era, st, from, gates, can, stop: goal }), a = r.hit?.first; if (!a) return null
  if (a.kind === 'flip') { const p = a.list.reduce((b, q) => { const d = Math.hypot(q[0] - from[0], q[1] - from[1]); return !b || d < b[1] ? [q, d] : b }, null); return { ...a, at: p[0], far: p[1] } }
  if (a.kind === 'ride') { const m = build(id, era), Z = zones(id, era, st, gates), me = Z.of(...from), end = Z.of(...a.to), L = rides(m, st, gates).filter((q) => Z.of(...q.at) === me && Z.of(...q.to) === end).sort((p, q) => Math.hypot(p.at[0] - from[0], p.at[1] - from[1]) - Math.hypot(q.at[0] - from[0], q.at[1] - from[1])); return { ...a, ...L[0], kind: 'ride' } }
  return a
}
/** the rides one after the other from a to b with the machines as they stand: a tap goes there by itself. null = not without a lever */
export function ridePlan(id, { era = 1, st = {}, from, to, gates = [] }) {
  const Z = zones(id, era, st, gates), a = Z.of(...from), b = Z.of(...to); if (!a || !b) return null; if (a === b) return []
  const r = explore(id, { era, st, from, gates, can: {}, stop: (n) => n.zone === b }); if (!r.hit) return null
  const out = []; for (let n = r.hit; n.from; n = n.from) out.unshift({ at: n.act.at, d: n.act.d, to: n.act.to }); return out
}
/** where he stands after the change: here, or a step beside (at most `r` px) that is free in both times and that he can reach; null = no */
export function flipSpot(id, era, x, y, gates = [], r = 30) {
  const a = build(id, era), b = build(id, era ? 0 : 1), ok = (p, q) => walkable(b, p, q, gates); if (ok(x, y)) return [x, y]
  for (let d = 4; d <= r; d += 2) for (let k = 0; k < 16; k++) { const i = Math.cos((k * Math.PI) / 8), j = Math.sin((k * Math.PI) / 8), p = x + i * d, q = y + j * d; if (!ok(p, q)) continue; let free = true; for (let n = 2; n <= d && free; n += 2) free = walkable(a, x + i * n, y + j * n, gates); if (free) return [p, q] }
  return null
}
