/**
 * Machines that move (regions 5 and 8, 29 Dec 2026): belts, steam hammers on one beat, a car that leans, trunks that slide.
 * Pure. `st` = how the levers stand ({ i: 0 | 1 }), nothing of it is saved. `clk` = seconds that have run on this map; the
 * clock stands still while he talks, fights or reads. Whoever a hammer or a trunk catches is set back on the last firm
 * floor and has lost nothing.
 */
import { cellAt, midOf, walkable } from './maps.js'

export const SLOW = 60, FAST = 175, BEAT = 2.6, STRIKE = 2, FALL = 0.6, WARN = 0.5
/** which belt runs under a foot, or -1 */
export const beltAt = (m, x, y) => { const [a, b] = cellAt(x, y); return m.belt?.[b]?.[a] ?? -1 }
/** the way belt i runs now: every lever that has been thrown and belongs to it turns it round once */
export function beltDir(m, st, i) { const B = m.belts[i]; let s = 1; (m.levers || []).forEach((l, k) => { if (st?.[k] && l.b.includes(i)) s = -s }); return [B.d[0] * s, B.d[1] * s] }
export const isFast = (m, x, y) => { const i = beltAt(m, x, y); return i >= 0 && !!m.belts[i].fast }
/** a floor that neither moves nor gets struck: here he is set down again */
export const firm = (m, x, y) => beltAt(m, x, y) < 0 && !(m.hammers || []).some((h) => under(h, x, y, 16)) && !(m.trunks || []).some((t) => Math.abs(x - t[0] * 32) < 52)
/** where a ride ends that starts on cell (cx, cy): the first cell past the belt, or null (into the pit, or round and round) */
export function rideEnd(m, st, cx, cy, extra = []) {
  let x = cx, y = cy, n = 0
  for (; n < 200; n++) { const i = m.belt[y]?.[x] ?? -1; if (i < 0 || !m.belts[i].fast) break; const [dx, dy] = beltDir(m, st, i); x += dx; y += dy }
  return n && n < 200 && walkable(m, ...midOf(x, y), extra) ? { x, y, n } : null
}
/** one frame on a fast belt: carried along, drawn to the middle of his row. end: 'pit' or 'floor' once the belt is behind him */
export function rideStep(m, st, x, y, dt, was = [0, 0]) {
  const i = beltAt(m, x, y)
  if (i >= 0 && m.belts[i].fast) { const d = beltDir(m, st, i), [mx, my] = midOf(...cellAt(x, y)), k = Math.min(1, dt * 7); return { x: x + d[0] * FAST * dt + (d[0] ? 0 : (mx - x) * k), y: y + d[1] * FAST * dt + (d[1] ? 0 : (my - y) * k), d, end: null } }
  const [a, b] = cellAt(x + was[0] * 6, y + was[1] * 6); if (m.g[b]?.[a] === 'v') return { x, y, d: was, end: 'pit' }
  const n = [x + was[0] * 12, y + was[1] * 12]; return { x: walkable(m, ...n) ? n[0] : x, y: walkable(m, ...n) ? n[1] : y, d: was, end: 'floor' }
}
/** every place where a fast belt can be stepped on: { at: [x, y] where he stands, d: step onto it, to: [x, y] } in px */
export function rides(m, st, extra = []) {
  const out = []
  if (!m.belts) return out
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const i = m.belt[y][x]; if (i < 0 || !m.belts[i].fast) continue
    for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x - d[0], b = y - d[1], j = m.belt[b]?.[a]; if (j === undefined || (j >= 0 && m.belts[j].fast)) continue; const at = midOf(a, b); if (!walkable(m, ...at, extra)) continue; const e = rideEnd(m, st, x, y, extra); if (e && !(e.x === a && e.y === b)) out.push({ at, d, to: midOf(e.x, e.y), n: e.n, belt: i }) }
  }
  return out
}

/* ---------- hammers ---------- */
/** half the plate, px */
export const PLATE = [24, 20]
export const under = (h, x, y, more = 0) => Math.abs(x - h[0] * 32) < PLATE[0] + more && Math.abs(y - (h[1] * 32 - 6)) < PLATE[1] + more
/** up, shaking, or down; and how long until it strikes */
export function hammerAt(h, clk) { const t = (((clk + h[2]) % BEAT) + BEAT) % BEAT; return { s: t < STRIKE - WARN ? 'up' : t < STRIKE ? 'shake' : 'down', left: t < STRIKE ? STRIKE - t : 0, t } }
export const struck = (m, x, y, clk) => (m.hammers || []).find((h) => under(h, x, y) && hammerAt(h, clk).s === 'down') || null
/** px/s on foot; how fast he comes to it; up and down the picture he covers a little less */
export const PACE = 214, PICK = 9, DOWN = 0.88
/**
 * May he set out now? The whole way is walked in advance, as the loop of the map walks it: from his speed now (`v`) to a run,
 * against or with the slow belts, then along a fast one if `ride` (the step onto it) is given. Nothing may come down on him,
 * with `margin` seconds to spare on both sides.
 */
export function clear(m, st, from, pts, { ride = null, swift = 1, v: v0 = 0, margin = 0.14, dt = 1 / 30 } = {}, clk = 0) {
  if (!m.hammers && !m.trunks) return true
  const hit = (x, y, c) => [-margin, 0, margin].some((e) => c + e >= clk && (struck(m, x, y, c + e) || (m.trunks && inTrunk(m, x, y, c + e) >= 0)))
  let [x, y] = from, v = v0, t = 0, i = 0, d = null, was = [0, 0]
  const target = pts.map((p) => [...p]); if (ride && !target.length) target.push([from[0] + ride[0] * 40, from[1] + ride[1] * 40])
  while (t < 9) {
    t += dt
    if (ride && isFast(m, x, y)) { const q = rideStep(m, st, x, y, dt, was); if (q.end) return true; ({ x, y } = q); was = q.d } else if (was[0] || was[1]) return true
    else {
      const p = target[i]; if (!p) return true
      const vx = p[0] - x, vy = p[1] - y, l = Math.hypot(vx, vy); if (l < 6) { i++; if (i >= target.length && !ride) return true; if (i >= target.length) target.push([x + ride[0] * 40, y + ride[1] * 40]); t -= dt; continue }
      v += (PACE * swift - v) * Math.min(1, dt * PICK); x += (vx / l) * v * dt; y += (vy / l) * v * DOWN * dt
      const b = beltAt(m, x, y); if (b >= 0 && !m.belts[b].fast) { d = beltDir(m, st, b); x += d[0] * SLOW * dt; y += d[1] * SLOW * dt }
    }
    if (hit(x, y, clk + t)) return false
  }
  return true
}

/* ---------- the car leans ---------- */
export const CURVE = 11, LEAN = 74, TW = 27
const PLAN = [[0, 3], [3, 3.9, 'warn', 1], [3.9, 5.5, 'lean', 1], [5.5, 8.5], [8.5, 9.4, 'warn', -1], [9.4, 11, 'lean', -1]]
/** lean: -1 up, 0, 1 down · warn: the bell rings for it · p: where the trunks lie, 0 = up, 1 = down */
export function sway(clk) {
  const t = ((clk % CURVE) + CURVE) % CURVE, q = PLAN.find(([a, b]) => t >= a && t < b), lean = q[2] === 'lean' ? q[3] : 0, k = lean ? Math.min(1, (t - q[0]) / 0.75) : 1, ease = k * k * (3 - 2 * k)
  const down = t >= 3.9 && t < 9.4; return { lean, warn: q[2] === 'warn' ? q[3] : 0, tilt: lean * Math.sin(Math.min(1, (t - q[0]) / 1.6) * Math.PI), p: down ? (lean === 1 ? ease : 1) : lean === -1 ? 1 - ease : 0, moving: !!lean && k < 1 }
}
/** the box a trunk fills now, px: x0, x1, y0, y1 for a foot */
export function trunkBox(t, clk) { const y = (t[1] + (t[2] - t[1]) * sway(clk).p) * 32, h = (t[3] || 1) * 32 + (t[3] > 1 ? 14 : 6); return { x: t[0] * 32, y, x0: t[0] * 32 - TW - 9, x1: t[0] * 32 + TW + 9, y0: y - h, y1: y + 6 } }
export const inTrunk = (m, x, y, clk) => (m.trunks || []).findIndex((t) => { const b = trunkBox(t, clk); return x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 })
