/**
 * The hand car on the old rails of the forest (29 Dec 2026). Pure: where the rails run, how the car gathers speed when he pumps,
 * where it goes at a switch, what it breaks and what throws it back. The screen only draws it.
 * A ride: { e: edge, u: px along it, s: +1 / -1, v: px/s, b: seconds since the handle went down }.
 */
export const TOP = 430, BEATS = 0.62, GOOD = 0.17, PUSH = 84, BEST = 126, BRAKE = 560
/** how fast the car has to be to go through; every knock loosens the heap */
export const NEED = { logs: 185, rubble: 290 }
const R = 30 // round corners, px
const cache = new Map()
/** the rails of a map as fine lines: edges { a, b, p: [[x, y]...], l: [length up to each], len, step } */
export function railsOf(m) {
  if (!m.rails) return null; if (cache.has(m.id)) return cache.get(m.id)
  const px = ([x, y]) => [x * 32, y * 32], N = m.rails.n.map(px)
  const E = m.rails.e.map(([a, b, mid, step]) => {
    const q = [N[a], ...mid.map(px), N[b]], p = [q[0]]
    for (let i = 1; i < q.length - 1; i++) { const [A, B, C] = [q[i - 1], q[i], q[i + 1]], d1 = Math.hypot(A[0] - B[0], A[1] - B[1]), d2 = Math.hypot(C[0] - B[0], C[1] - B[1]), r = Math.min(R, d1 / 2, d2 / 2), s = [B[0] + ((A[0] - B[0]) * r) / d1, B[1] + ((A[1] - B[1]) * r) / d1], e = [B[0] + ((C[0] - B[0]) * r) / d2, B[1] + ((C[1] - B[1]) * r) / d2]; for (let k = 0; k <= 8; k++) { const t = k / 8, w = 1 - t; p.push([w * w * s[0] + 2 * w * t * B[0] + t * t * e[0], w * w * s[1] + 2 * w * t * B[1] + t * t * e[1]]) } }
    p.push(q.at(-1)); const l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { a, b, p, l, len: l.at(-1), step }
  })
  const T = { N, E, at: m.rails.at, halts: m.rails.halts, heaps: (m.rails.heaps || []).map(([k, x, y], i) => { const [e, u] = near(E, x * 32, y * 32); return { k, e, u, i } }) }; cache.set(m.id, T); return T
}
function near(E, x, y) { let best = [0, 0, 1e9]; E.forEach((g, e) => { for (let i = 1; i < g.p.length; i++) { const [a, b] = g.p[i - 1], [c, d] = g.p[i], L = (c - a) ** 2 + (d - b) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / L)), D = Math.hypot(a + (c - a) * t - x, b + (d - b) * t - y); if (D < best[2]) best = [e, g.l[i - 1] + t * Math.sqrt(L), D] } }); return best }
/** the nearest place on the rails: [edge, u, how far off] */
export const nearRail = (T, x, y) => near(T.E, x, y)
/** place and direction (as the edge runs) */
export function spotAt(T, e, u) { const g = T.E[e], v = Math.max(0, Math.min(g.len, u)); let i = 1; while (i < g.l.length - 1 && g.l[i] < v) i++; const [a, b] = g.p[i - 1], [c, d] = g.p[i], L = g.l[i] - g.l[i - 1] || 1, t = (v - g.l[i - 1]) / L; return { x: a + (c - a) * t, y: b + (d - b) * t, dx: (c - a) / L, dy: (d - b) / L } }
/** where an edge goes from a point, seen a few steps on */
export const leave = (T, e, n) => { const g = T.E[e], out = g.a === n, q = spotAt(T, e, out ? 118 : g.len - 118), [x, y] = T.N[n], d = Math.hypot(q.x - x, q.y - y) || 1; return [(q.x - x) / d, (q.y - y) / d] }
export const shut = (T, e, step) => T.E[e].step != null && step <= T.E[e].step
/** where one can go on from a point, coming in by `from`: [{ e, d }], the straightest first */
export function ways(T, n, from, dir, step = 99) { return T.E.map((g, e) => ({ e, g })).filter(({ e, g }) => e !== from && (g.a === n || g.b === n) && !shut(T, e, step)).map(({ e }) => { const d = leave(T, e, n); return { e, d, dot: d[0] * dir[0] + d[1] * dir[1] } }).filter((w) => w.dot > -0.55).sort((a, b) => b.dot - a.dot) }
/** the way he points at, or straight on */
export function choose(list, want) { if (!list.length) return null; if (!want) return list[0]; const n = Math.hypot(...want) || 1; return list.reduce((a, b) => (b.d[0] * want[0] + b.d[1] * want[1] > a.d[0] * want[0] + a.d[1] * want[1] + 0.12 * n ? b : a)) }
/** on at the place where the car stands; from a dead end it can only go one way */
export function board(T, at, step = 99) { const g = T.E[at.e]; if (shut(T, at.e, step)) return null; return { e: at.e, u: at.u, s: at.u > g.len - 4 ? -1 : 1, v: 0, b: BEATS } }
/** one push of the handle: better on the beat. Returns 'good' | 'ok' */
export function pump(c) { if (c.back) return 'early'; const good = Math.abs(c.b - BEATS) < GOOD, early = c.b < BEATS * 0.45; c.b = 0; if (early) return 'early'; c.v = Math.min(TOP, c.v + (good ? BEST : PUSH) * (c.v > 300 ? 0.7 : 1)); return good ? 'good' : 'ok' }
/** is `want` (a direction) against the way the car runs? */
export const against = (T, c, want) => { const q = spotAt(T, c.e, c.u), n = Math.hypot(...want) || 1; return ((q.dx * want[0] + q.dy * want[1]) * c.s) / n < -0.6 }
export const turnBack = (c) => { c.s *= -1; c.v = 0; c.b = BEATS; c.back = 0 }
/**
 * On for dt seconds. heaps: those still lying there. want: where he points. Returns what happened:
 * { smash: heap } | { bump: heap } | { end: point } | { turn: point } | {}
 */
export function roll(T, c, dt, { heaps = [], want = null, step = 99, brake = false } = {}) {
  if (shut(T, c.e, step)) return {} // never over a bridge that is not there
  c.b += dt; c.v = Math.max(0, c.v - (brake ? BRAKE : c.back ? 190 : 28 + c.v * 0.14) * dt)
  if (c.back && !c.v) { c.back = 0; c.s *= -1; c.b = 0 } // thrown back he has room for another run
  let left = c.v * dt, out = {}
  for (let n = 0; left > 0 && n < 6; n++) {
    const g = T.E[c.e], to = c.s > 0 ? g.len : 0, h = heaps.filter((q) => q.e === c.e && (q.u - c.u) * c.s > -2 && (q.u - 20 * c.s - c.u) * c.s <= left).sort((a, b) => (a.u - b.u) * c.s)[0]
    if (h) { if (c.v >= NEED[h.k] * 0.6 ** (c.loose?.[h.i] || 0)) { c.v *= 0.86; out = { smash: h }; heaps = heaps.filter((q) => q !== h); continue } c.u = Math.max(0, Math.min(g.len, h.u - 21 * c.s)); c.s *= -1; c.v = 270; c.back = 1; c.loose = { ...c.loose, [h.i]: (c.loose?.[h.i] || 0) + 1 }; return { bump: h } }
    const room = Math.abs(to - c.u); if (room > left) { c.u += left * c.s; break }
    const q = spotAt(T, c.e, to), P = c.s > 0 ? g.b : g.a, w = choose(ways(T, P, c.e, [q.dx * c.s, q.dy * c.s], step), want); left -= room
    if (!w) { c.u = to; c.v = 0; if (c.back) { c.back = 0; c.s *= -1; c.b = 0; return out } return { ...out, end: P } }
    const o = T.E[w.e]; c.e = w.e; c.s = o.a === P ? 1 : -1; c.u = o.a === P ? 0 : o.len; out = { ...out, turn: P }
  }
  return out
}
/** the next switch ahead of him: { x, y, ways, pick } or null */
export function ahead(T, c, want, step = 99, far = 210) { const g = T.E[c.e], to = c.s > 0 ? g.len : 0; if (Math.abs(to - c.u) > far) return null; const q = spotAt(T, c.e, to), P = c.s > 0 ? g.b : g.a, w = ways(T, P, c.e, [q.dx * c.s, q.dy * c.s], step); return w.length > 1 ? { x: q.x, y: q.y, ways: w, pick: choose(w, want).e } : null }
