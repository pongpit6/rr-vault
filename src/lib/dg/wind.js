/**
 * The city on the roofs (owner 29 Dec 2026: every land plays its own way): between the roofs there is nothing but air.
 * Fans blow a straight lane of wind over the gap; whoever steps off into it hangs on his kite and is carried along, and
 * steers sideways. Out of the wind he sinks and stands again where he stepped off: nothing is ever lost.
 * Pure: the map draws it, the tests fly it. No clock, no chance, no React.
 *
 * A map has `fans: [{ at: [x, y], n: first lane, lanes: [{ d: [dx, dy], r: [x, y, w, h] }] }]` (the hand wheel turns it to
 * the next lane) and `vents: [{ at, d, r }]`, pipes that always blow. `posts: [[x, y]]` stand in the air and push aside.
 */
import { walkable, cellAt, findPath } from './maps.js'

export const WIND = { v: 138, side: 112, slow: 0.62, fast: 1.18, post: 20, edge: 11 }
/** what blows now: every pipe, and every fan in the direction it is turned to */
export const lanesOf = (m, turned = {}) => [...(m.vents || []).map((v, i) => ({ ...v, key: `v${i}` })), ...(m.fans || []).map((f, i) => ({ at: f.at, ...f.lanes[(turned[i] ?? f.n ?? 0) % f.lanes.length], key: `f${i}`, fan: i }))]
export const isVoid = (m, x, y) => { const [a, b] = cellAt(x, y); return m.g[b]?.[a] === 'v' }
const inside = (l, x, y) => { const [a, b, w, h] = l.r, c = x / 32, d = (y - 5) / 32; return c >= a && c < a + w && d >= b && d < b + h }
const off = (m, x, y) => x < 0 || y < 5 || x > m.px || y > m.py

/** he stands at the edge and pushes on: the lane he would step into, or null */
export function takeOff(m, lanes, x, y, dx, dy) {
  const n = Math.hypot(dx, dy); if (!n) return null
  const h = Math.abs(dx) >= Math.abs(dy), d = h ? [Math.sign(dx), 0] : [0, Math.sign(dy)]
  for (const reach of [14, 20, 26]) { const px = x + d[0] * reach, py = y + d[1] * (reach - (d[1] > 0 ? 6 : 0)); if (off(m, px, py) || !isVoid(m, px, py)) continue; const l = lanes.findIndex((q) => inside(q, px, py) && q.d[0] * d[0] + q.d[1] * d[1] >= 0); return l < 0 ? null : { lane: l, x: px, y: py, from: [x, y] } }
  return null
}
/** is there air and no wind where he pushes? (to say so once) */
export const atEdge = (m, x, y, dx, dy) => { const h = Math.abs(dx) >= Math.abs(dy), px = x + (h ? Math.sign(dx) * 20 : 0), py = y + (h ? 0 : Math.sign(dy) * 18); return !off(m, px, py) && isVoid(m, px, py) }
/** a flight begins: { x, y, lane, vx, vy, from, out, t } */
export const begin = (t) => ({ x: t.x, y: t.y, lane: t.lane, vx: 0, vy: 0, from: t.from, out: 0, t: 0, lift: 1 })
/**
 * One piece of a flight. input = [x, y] of length 0 to 1, where he leans. Returns what happened: null (still in the air),
 * 'land', 'fall'; s.bump and s.swap are set in the piece in which a post was touched or another wind took over.
 */
export function glide(m, lanes, s, input, dt, solid = []) {
  s.bump = s.swap = false
  let left = dt; const top = WIND.v * WIND.fast * s.lift + WIND.side
  while (left > 1e-6) {
    const q = Math.min(left, 4 / top); left -= q; s.t += q
    let l = lanes[s.lane]; const [ix, iy] = input
    // where two winds cross, leaning into the other one is enough to change over
    if (!s.held || s.t - s.held > 0.35) for (let i = 0; i < lanes.length; i++) if (i !== s.lane && inside(lanes[i], s.x, s.y) && lanes[i].d[0] * ix + lanes[i].d[1] * iy > 0.55 && l.d[0] * ix + l.d[1] * iy < 0.5) { s.lane = i; s.swap = true; s.held = s.t; s.out = 0; l = lanes[i]; break }
    const along = l.d[0] * ix + l.d[1] * iy, v = WIND.v * s.lift * (along < -0.35 ? WIND.slow : along > 0.6 ? WIND.fast : 1), w = [l.d[1] ? ix : 0, l.d[0] ? iy : 0], tx = l.d[0] * v + w[0] * WIND.side, ty = l.d[1] * v + w[1] * WIND.side, k = Math.min(1, q * 7)
    s.vx += (tx - s.vx) * k; s.vy += (ty - s.vy) * k; s.x += s.vx * q; s.y += s.vy * q
    for (const [a, b] of m.posts || []) { const ex = s.x - a * 32, ey = (s.y - b * 32) * 1.2, e = Math.hypot(ex, ey); if (e < WIND.post) { const sx = l.d[1] ? (ex < 0 ? -1 : 1) : 0, sy = l.d[0] ? (ey < 0 ? -1 : 1) : 0; s.x += sx * 1.6 + (e ? (ex / e) * 0.6 : 0); s.y += sy * 1.6; s.vx += sx * 14; s.vy += sy * 14; if (!s.hit || s.t - s.hit > 0.5) { s.hit = s.t; s.bump = true } } }
    if (off(m, s.x, s.y)) return 'fall'
    if (!isVoid(m, s.x, s.y)) { if (walkable(m, s.x, s.y, solid)) return 'land'; s.over = true; continue }
    if (inside(l, s.x, s.y)) { s.out = 0; continue }
    const o = lanes.findIndex((z) => inside(z, s.x, s.y)); if (o >= 0) { s.lane = o; s.swap = true; s.held = s.t; s.out = 0; continue }
    s.out += Math.hypot(s.vx, s.vy) * q; if (s.out > WIND.edge + (s.over ? 10 : 0)) return 'fall'
  }
  return null
}

/* ---------- which roof leads where ---------- */
const S = 16
/** every place one can walk, by the roof it belongs to: a number for each 16 px square, 0 = no footing */
export function roofsOf(m) {
  if (m.roofNo) return m.roofNo
  const W = m.w * 2, H = m.h * 2, no = Array.from({ length: H }, () => Array(W).fill(0)), ok = (x, y) => walkable(m, x * S + 8, y * S + 12); let n = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (no[y][x] || !ok(x, y)) continue; n++; const q = [[x, y]]; no[y][x] = n; while (q.length) { const [a, b] = q.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (no[b + j]?.[a + i] === 0 && ok(a + i, b + j)) { no[b + j][a + i] = n; q.push([a + i, b + j]) } } }
  m.roofNo = no; return no
}
export function roofAt(m, x, y) { const no = roofsOf(m), a = Math.floor(x / S), b = Math.floor((y - 4) / S); for (const [i, j] of [[0, 0], [0, -1], [0, 1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 2], [2, 0], [-2, 0], [0, -2]]) { const v = no[b + j]?.[a + i]; if (v) return v } return 0 }
/** leaning towards a point, the way a finger on the screen does */
export const lean = (s, to) => { const x = to[0] - s.x, y = to[1] - s.y, n = Math.hypot(x, y); return n < 10 ? [0, 0] : [x / n, y / n] }
/** the same along a list of points: the next one as soon as he is near, or in the wind that blows through it */
export function follow(s, list, lanes) { s.i ??= 0; while (s.i < list.length - 1 && Math.hypot(list[s.i][0] - s.x, list[s.i][1] - s.y) < 26) s.i++; const to = list[s.i], l = lanes[s.lane]; if (s.i < list.length - 1) { const v = lean(s, to); return l.d[0] ? [0, Math.abs(to[1] - s.y) < 8 ? 0 : v[1] < 0 ? -1 : 1] : [Math.abs(to[0] - s.x) < 8 ? 0 : v[0] < 0 ? -1 : 1, 0] } return lean(s, to) }
/** fly it: from a place, pushing off in a direction, leaning towards the points of `to` one after the other (or not at all). How it ends */
export function fly(m, lanes, x, y, dx, dy, to, dt = 1 / 60, solid = []) {
  const t = takeOff(m, lanes, x, y, dx, dy); if (!t) return null
  const s = begin(t); for (let i = 0; i < 12 / dt; i++) { const r = glide(m, lanes, s, to ? follow(s, to, lanes) : [0, 0], dt, solid); if (r) return { end: r, x: s.x, y: s.y, t: s.t, s } }
  return null
}
/** all lanes a flight that starts in lane i can come into, i first: what else blows does not matter to it */
function kin(lanes, i) {
  const near = (p, q) => p.r[0] <= q.r[0] + q.r[2] && q.r[0] <= p.r[0] + p.r[2] && p.r[1] <= q.r[1] + q.r[3] && q.r[1] <= p.r[1] + p.r[3], out = [lanes[i]]
  for (let k = 0; k < out.length; k++) for (const l of lanes) if (!out.includes(l) && near(out[k], l)) out.push(l)
  return out
}
const nameL = (l) => `${l.key}:${l.d}:${l.r}`
/**
 * The ways through the air as the wind blows now: [{ from, to, at, d, aim: points to lean to, s: seconds }]. Only those that
 * work from most places along the edge. `full` (the tests) tries every place and a slow phone as well; the game three places.
 */
export function ways(m, turned = {}, full = false) { const it = reckon(m, turned, full); let r; do r = it.next(); while (!r.done); return r.value }
/** the same, lane by lane, so that a phone can do it between two pictures */
function* reckon(m, turned, full) {
  const lanes = lanesOf(m, turned), store = (m.waysOf ??= {}), id = `${full}|${lanes.map(nameL).join('|')}`; if (store[id]) return store[id]
  const no = roofsOf(m), W = m.w * 2, H = m.h * 2, out = []
  // the edges where one can step into each lane, by roof and direction: found once for each lane
  const edges = (l) => (store[`e${nameL(l)}`] ??= (() => { const G = new Map(), [a, b, w, h] = l.r; for (let y = Math.max(0, b * 2 - 3); y < Math.min(H, (b + h) * 2 + 3); y++) for (let x = Math.max(0, a * 2 - 3); x < Math.min(W, (a + w) * 2 + 3); x++) { const r = no[y][x]; if (!r) continue; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (no[y + dy]?.[x + dx] === r || !takeOff(m, [l], x * S + 8, y * S + 12, dx, dy)) continue; const k = `${r}:${dx},${dy}`; if (!G.has(k)) G.set(k, { from: r, d: [dx, dy], at: [] }); G.get(k).at.push([x * S + 8, y * S + 12]) } } return [...G.values()] })())
  const mids = (store.mids ??= [...new Set(no.flat().filter(Boolean))].map((r) => { let sx = 0, sy = 0, c = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (no[y][x] === r) { sx += x; sy += y; c++ } return [r, [(sx / c) * S + 8, (sy / c) * S + 12], c] }).filter((q) => q[2] > 12))
  for (let i = 0; i < lanes.length; i++) {
    const l0 = lanes[i], K = kin(lanes, i), key = `${full}#${K.map(nameL).join('|')}`
    if (!store[key]) {
      // where to lean: the edge a lane points at, straight or by the place where two winds cross; and roofs it only passes by
      const aims = [], res = []
      for (const l of K) { const [a, b, w, h] = l.r, ex = (a + w / 2) * 32 + l.d[0] * (w * 16 + 26), ey = (b + h / 2) * 32 + 5 + l.d[1] * (h * 16 + 26), r = !off(m, ex, ey) && roofAt(m, ex, ey); if (!r) continue; aims.push([r, [[ex, ey]]]); for (const o of K) { if (o === l) continue; const x0 = Math.max(a, o.r[0]), x1 = Math.min(a + w, o.r[0] + o.r[2]), y0 = Math.max(b, o.r[1]), y1 = Math.min(b + h, o.r[1] + o.r[3]); if (x1 > x0 && y1 > y0) aims.push([r, [[(x0 + x1) * 16, (y0 + y1) * 16 + 5], [ex, ey]]]) } }
      for (const [r, p] of mids) if (K.some((l) => p[0] / 32 > l.r[0] - 7 && p[0] / 32 < l.r[0] + l.r[2] + 7 && p[1] / 32 > l.r[1] - 7 && p[1] / 32 < l.r[1] + l.r[3] + 7)) aims.push([r, [p]])
      for (const st of edges(l0)) {
        const n = st.at.length, tries = full || n < 4 ? st.at : [st.at[Math.floor(n * 0.2)], st.at[Math.floor(n / 2)], st.at[Math.floor(n * 0.8)]], best = new Map(), go = (p, aim, dt) => { const f = fly(m, K, ...p, ...st.d, aim, dt); return f?.end === 'land' ? [roofAt(m, f.x, f.y), f.t] : [0, 0] }
        for (const [r, aim] of aims) { if (r === st.from) continue; let ok = 0, all = 0, t = 0, at = null; for (const p of [st.at[Math.floor(n / 2)], ...tries]) for (const dt of full ? [1 / 60, 0.05] : [1 / 30]) { yield; all++; const [q, s] = go(p, aim, dt); if (q === r) { ok++; t += s; at ??= p } } if (at && ok / all >= 0.6 && (!best.has(r) || best.get(r).s > t / ok)) best.set(r, { from: st.from, to: r, at, d: st.d, aim, s: t / ok }) }
        res.push(...best.values())
      }
      store[key] = res
    }
    out.push(...store[key])
    yield
  }
  return (store[id] = out)
}
/** are the ways known as the fans stand now? */
export const ready = (m, turned = {}) => !!m.primed || !!m.waysOf?.[`false|${lanesOf(m, turned).map(nameL).join('|')}`]
/** work out all positions of the fans a little at a time: call until it says true. The hint is asked for only then */
export function prime(m, ms = 5) {
  if (m.primed) return true
  m.primer ??= (function* () { let all = [[]]; for (const f of m.fans || []) all = all.flatMap((t) => f.lanes.map((_, k) => [...t, k])); for (const t of all) yield* reckon(m, t, false) })()
  const t = performance.now(); while (performance.now() - t < ms) if (m.primer.next().done) return (m.primed = true)
  return false
}
/** the flights from one place to another as the wind blows now: [] on the same roof, null = not this way */
export function trip(m, turned, from, to) {
  const a = roofAt(m, ...from), b = roofAt(m, ...to); if (!a || !b) return null; if (a === b) return []
  const W = ways(m, turned), was = new Map([[a, null]]), q = [a]
  while (q.length) { const r = q.shift(); if (r === b) { const out = []; let k = b; while (was.get(k)) { out.unshift(was.get(k)); k = was.get(k).from } return out } for (const w of W) if (w.from === r && !was.has(w.to)) { was.set(w.to, w); q.push(w.to) } }
  return null
}
/** he pointed into the air: the flight from his roof that passes there, or null */
export function wayBy(m, turned, from, to) {
  const a = roofAt(m, ...from); let best = null
  for (const w of ways(m, turned)) { if (w.from !== a) continue; let p = w.at; for (const q of w.aim) { const x = q[0] - p[0], y = q[1] - p[1], k = Math.max(0, Math.min(1, ((to[0] - p[0]) * x + (to[1] - p[1]) * y) / (x * x + y * y || 1))), d = Math.hypot(to[0] - p[0] - x * k, to[1] - p[1] - y * k); if (d < 62 && (!best || d + w.s < best[1])) best = [w, d + w.s]; p = q } }
  return best?.[0] || null
}
/** which fan to turn next to get there: the fewest turns and flights over all positions of the fans. { fan } or null */
export function fanHint(m, turned, from, to) {
  const F = m.fans || [], a = roofAt(m, ...from), b = roofAt(m, ...to), at = F.map((f) => roofAt(m, f.at[0] * 32, f.at[1] * 32 + 12)), t0 = F.map((f, i) => (turned[i] ?? f.n ?? 0) % f.lanes.length); if (!a || !b) return null
  const q = [[a, t0, null]], seen = new Set([`${a}:${t0}`])
  for (let n = 0; q.length && n < 6000; n++) { const [r, t, first] = q.shift(); if (r === b) return first; for (const w of ways(m, t)) if (w.from === r) { const k = `${w.to}:${t}`; if (!seen.has(k)) { seen.add(k); q.push([w.to, t, first || { way: w }]) } } for (let i = 0; i < F.length; i++) if (at[i] === r && F[i].lanes.length > 1) { const u = [...t]; u[i] = (u[i] + 1) % F[i].lanes.length; const k = `${r}:${u}`; if (!seen.has(k)) { seen.add(k); q.push([r, u, first || { fan: i }]) } } }
  return null
}
/** on foot to the place he steps off */
export const walkTo = (m, from, w, solid) => findPath(m, from, w.at, solid, 5000)
