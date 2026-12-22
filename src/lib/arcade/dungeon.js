/** Explore a dark ruin: the lantern burns down, three relic shards unlock the clue, ghosts hunt whoever walks into their sight. */
import { base, emit, addCombo, clamp } from './kit.js'

export const W = 19, H = 15
/** a maze with some walls knocked out, so there is always more than one way round */
function carve(r) {
  const g = Array.from({ length: H }, () => Array(W).fill(1)), st = [[1, 1]]; g[1][1] = 0
  while (st.length) { const [x, y] = st.at(-1), n = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([a, b]) => g[y + b]?.[x + a] === 1 && x + a > 0 && x + a < W - 1 && y + b > 0 && y + b < H - 1); if (!n.length) { st.pop(); continue } const [a, b] = r.pick(n); g[y + b / 2][x + a / 2] = 0; g[y + b][x + a] = 0; st.push([x + a, y + b]) }
  for (let i = 0; i < 26; i++) { const x = 1 + r.int(W - 2), y = 1 + r.int(H - 2); if (g[y][x] && ((g[y][x - 1] === 0 && g[y][x + 1] === 0) || (g[y - 1]?.[x] === 0 && g[y + 1]?.[x] === 0))) g[y][x] = 0 }
  return g
}
export function dist(g, sx, sy) { const d = Array.from({ length: H }, () => Array(W).fill(-1)), q = [[sx, sy]]; d[sy][sx] = 0; while (q.length) { const [x, y] = q.shift(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g[y + b]?.[x + a] === 0 && d[y + b][x + a] < 0) { d[y + b][x + a] = d[y][x] + 1; q.push([x + a, y + b]) } } return d }
export function init(seed, { hard = 0 } = {}) {
  const s = Object.assign(base(seed, 90), { oil: 60, hits: 0, inv: 0, shards: 0, x: 1.5, y: 1.5, face: 1, open: false, hard }); s.g = carve(s.r)
  const d = dist(s.g, 1, 1), free = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (d[y][x] > 6) free.push({ x: x + 0.5, y: y + 0.5, d: d[y][x] })
  const far = (n, gap, min = 0) => { const out = []; let guard = 0; while (out.length < n && guard++ < 900) { const p = s.r.pick(free); if (p.d >= min && out.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > gap) && !(s.used || []).some((o) => o.x === p.x && o.y === p.y)) out.push({ ...p }) } s.used = [...(s.used || []), ...out]; return out }
  s.exit = far(1, 0, Math.max(...free.map((f) => f.d)) * 0.6)[0]; s.items = [...far(3, 5).map((p) => ({ ...p, k: 'shard' })), ...far(3, 4).map((p) => ({ ...p, k: 'oil' })), ...far(4, 3).map((p) => ({ ...p, k: 'coin' }))]
  s.spikes = far(4 + hard, 3).map((p, i) => ({ ...p, ph: i * 0.7 })); s.ghosts = far(2 + hard, 5, 9).map((p) => ({ ...p, hx: p.x, hy: p.y, dx: 0, dy: 0, t: 0, hunt: 0 }))
  return s
}
const free = (g, x, y) => g[Math.floor(y)]?.[Math.floor(x)] === 0
const slide = (s, o, dx, dy, r = 0.28) => { if (dx && free(s.g, o.x + dx + Math.sign(dx) * r, o.y - r) && free(s.g, o.x + dx + Math.sign(dx) * r, o.y + r)) o.x += dx; if (dy && free(s.g, o.x - r, o.y + dy + Math.sign(dy) * r) && free(s.g, o.x + r, o.y + dy + Math.sign(dy) * r)) o.y += dy }
/** the way to a tapped spot (the nearest floor cell if it is a wall) */
function route(s, go) {
  let gx = clamp(Math.floor(go.x), 1, W - 2), gy = clamp(Math.floor(go.y), 1, H - 2)
  if (s.g[gy][gx]) { let best = null; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (!s.g[y][x]) { const q = Math.hypot(x + 0.5 - go.x, y + 0.5 - go.y); if (!best || q < best.q) best = { q, x, y } } gx = best.x; gy = best.y }
  const d = dist(s.g, gx, gy), path = []; let x = Math.floor(s.x), y = Math.floor(s.y); if (d[y]?.[x] == null || d[y][x] < 0) return
  while (d[y][x] > 0) { const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => d[y + b]?.[x + a] === d[y][x] - 1); if (!n) break; x += n[0]; y += n[1]; path.push({ x: x + 0.5, y: y + 0.5 }) }
  if (path.length) { const c = { x: Math.floor(s.x) + 0.5, y: Math.floor(s.y) + 0.5 }, turn = Math.abs(path[0].x - s.x) > 0.15 && Math.abs(path[0].y - s.y) > 0.15; s.path = turn ? [c, ...path] : path } else s.path = [{ x: gx + 0.5, y: gy + 0.5 }]
}
export const spikeUp = (s, p) => (s.t + p.ph) % 2.2 > 1.35
export const light = (s) => 2.1 + 2.5 * clamp(s.oil / 60, 0, 1)
const ouch = (s) => { if (s.inv > 0) return; s.inv = 1.5; s.hits++; s.oil -= 9; s.combo = 0; emit(s, 'ouch', { x: s.x, y: s.y }) }
export function step(s, inp, dt) {
  if (s.over) return
  s.t += dt; s.oil -= dt; s.inv = Math.max(0, s.inv - dt)
  let { x, y } = inp; if (inp.drag) { const a = inp.drag.x - 0.5, b = (inp.drag.y - 0.5) * (inp.ar || 1), l = Math.hypot(a, b); if (l > 0.03) { x = a / l; y = b / l } }
  if (inp.go) route(s, inp.go); if (x || y) s.path = null
  if (s.path?.length) { // a tap on the map: walk there by the shortest way, waiting for spikes to go down
    const p = s.path[0], a = p.x - s.x, b = p.y - s.y, d = Math.hypot(a, b), sp = s.spikes.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.4)
    if (d < 0.12) s.path.shift(); else if (!(sp && d > 0.55 && ((s.t + sp.ph) % 2.2 > 0.95))) { x = a / d; y = b / d }
  }
  const l = Math.hypot(x, y) || 1, v = 3.8 * (inp.hold.a && s.oil > 5 ? 1.5 : 1); if (inp.hold.a && (x || y)) s.oil -= dt * 0.8
  if (x || y) { slide(s, s, (x / Math.max(1, l)) * v * dt, (y / Math.max(1, l)) * v * dt); if (x) s.face = Math.sign(x); s.stepT = (s.stepT || 0) + dt; if (s.stepT > 0.3) { s.stepT = 0; emit(s, 'step') } s.walk = true } else s.walk = false
  for (const i of s.items) if (!i.got && Math.hypot(i.x - s.x, i.y - s.y) < 0.6) { i.got = true; addCombo(s); if (i.k === 'shard') { s.shards++; s.score += 100; if (s.shards === 3) { s.open = true; emit(s, 'open', { x: s.exit.x, y: s.exit.y }) } } else if (i.k === 'oil') { s.oil = Math.min(60, s.oil + 18); s.score += 20 } else s.score += 30; emit(s, 'get', { x: i.x, y: i.y, i: i.k }) }
  for (const p of s.spikes) if (spikeUp(s, p) && Math.hypot(p.x - s.x, p.y - s.y) < 0.55) ouch(s)
  for (const h of s.ghosts) {
    const d = Math.hypot(h.x - s.x, h.y - s.y); if (d < 3.4 && h.hunt <= 0 && s.inv <= 0) { h.hunt = 2.6; emit(s, 'spot', { x: h.x, y: h.y }) }
    h.hunt = Math.max(0, h.hunt - dt); h.t -= dt
    if (h.hunt > 0) { const k = (2.15 + 0.2 * s.hard) * dt; h.x += ((s.x - h.x) / Math.max(0.01, d)) * k; h.y += ((s.y - h.y) / Math.max(0.01, d)) * k } else { const bx = h.hx - h.x, by = h.hy - h.y, b = Math.hypot(bx, by); if (h.t <= 0) { h.t = 1.2 + s.r(); const a = s.r() * 6.28; h.dx = Math.cos(a); h.dy = Math.sin(a) } h.x += (h.dx * 0.8 + (b > 2 ? bx / b : 0)) * dt; h.y += (h.dy * 0.8 + (b > 2 ? by / b : 0)) * dt }
    if (d < 0.6) { ouch(s); h.hunt = 0 }
  }
  if (s.open && Math.hypot(s.exit.x - s.x, s.exit.y - s.y) < 0.6) { s.found = true; s.over = true; s.score += 300 + Math.round(s.oil * 5); emit(s, 'win') } else if (s.oil <= 0) { s.over = true; emit(s, 'dark') }
}
export const boost = (s) => { s.oil = Math.min(60, s.oil + 25); s.reveal = s.t + 6 }
export function result(s) { return { q: clamp(s.found ? 0.7 + 0.2 * clamp(s.oil / 30, 0, 1) + (s.hits ? 0 : 0.1) : s.shards * 0.15, 0, 1), score: s.score, lines: [s.found ? 'พบเบาะแสและออกมาได้' : 'ตะเกียงดับก่อน', `ชิ้นส่วน ${s.shards}/3 · โดนจับ ${s.hits}`] } }
export function bot(s, skill, rnd) {
  const goal = s.open ? s.exit : s.items.filter((i) => !i.got && (i.k === 'shard' || (i.k === 'oil' && s.oil < 30))).map((i) => ({ i, d: dist(s.g, Math.floor(i.x), Math.floor(i.y))[Math.floor(s.y)][Math.floor(s.x)] })).sort((a, b) => a.d - b.d)[0]?.i; if (!goal) return {}
  const d = dist(s.g, Math.floor(goal.x), Math.floor(goal.y)), cx = Math.floor(s.x), cy = Math.floor(s.y), here = d[cy][cx]
  if (rnd() < (1 - skill) * 0.02) s.lost = s.t + 1.2; if (s.lost > s.t) return { x: Math.sin(s.t * 3), y: Math.cos(s.t * 2) }
  const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => ({ a, b, d: d[cy + b]?.[cx + a] ?? -1 })).filter((p) => p.d >= 0 && p.d < here)[0], tx = n ? cx + n.a + 0.5 : goal.x, ty = n ? cy + n.b + 0.5 : goal.y
  const sp = s.spikes.find((p) => Math.hypot(p.x - tx, p.y - ty) < 0.7); if (sp && skill > 0.4 && (s.t + sp.ph) % 2.2 > 0.85 && Math.hypot(sp.x - s.x, sp.y - s.y) > 0.62) return {}
  const offx = cx + 0.5 - s.x, offy = cy + 0.5 - s.y; if (n && n.a && Math.abs(offy) > 0.12) return { y: Math.sign(offy) }; if (n && n.b && Math.abs(offx) > 0.12) return { x: Math.sign(offx) }
  return { x: clamp((tx - s.x) * 6, -1, 1), y: clamp((ty - s.y) * 6, -1, 1), hold: { a: skill > 0.7 && s.oil > 30 } }
}
