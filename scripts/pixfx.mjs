/**
 * The pixel blow (owner 28 Dec 2026, DECISION_LOG #120): the source of the strips under public/sprites/px. Our own code; nothing of it runs in the app.
 * Everything sits on whole pixels in hard bands of a few colours that cool down; nothing fades by transparency. t = ms since the cut.
 * Bake with: node scripts/bake-px.mjs
 */
export const PAL = {
  fire: ['#fffdf0', '#ffe98a', '#ffb52e', '#f0642a', '#a52a3a', '#3c1534'], ice: ['#ffffff', '#d3fbff', '#7be3ff', '#3a9cf0', '#2b56b8', '#1a1f58'],
  gold: ['#ffffff', '#fff7b0', '#ffe14a', '#e0a11c', '#8a5a18', '#3a2412'],
  void: ['#fff2ff', '#f3b4ff', '#cf6bff', '#8a3ae0', '#4c1fa0', '#1c0d46'], jade: ['#fbfff0', '#d6ff9a', '#7df07a', '#25bf7c', '#14786c', '#0d3540'],
}
const DUST = ['#fff3dc', '#dcc0a0', '#9b7a72', '#4a3646'], TAU = Math.PI * 2
const h1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
const out = (k) => 1 - (1 - k) ** 3, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const px = (g, x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h) }
function tri(g, x0, y0, x1, y1, w, c) { // a tapered splinter: wide at the root, one pixel at the tip
  const L = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))), nx = -(y1 - y0) / L, ny = (x1 - x0) / L
  for (let i = 0; i <= L; i++) { const k = i / L, z = Math.max(0, w * (1 - k)); for (let j = -Math.floor(z); j <= Math.floor(z); j++) px(g, x0 + (x1 - x0) * k + nx * j, y0 + (y1 - y0) * k + ny * j, c) }
}
/** the cut: a sickle whose edge is white, that cools, then breaks from the tail */
export function sickle(g, t, x, y, { r = 46, pal = PAL.fire, tilt = -0.45, flat = 0.62, a0 = -2.5, a1 = 1.35, w = 17, ms = 90, die = 260 } = {}) {
  if (t < 0 || t > ms + die) return
  const head = out(cl(t / ms)), d = cl((t - ms) / die), tail = Math.max(0, head - 0.95) + d * 0.55, cool = Math.floor(d * 4), ct = Math.cos(tilt), st = Math.sin(tilt)
  for (let j = -r - 2; j <= r + 2; j++) for (let i = -r - 2; i <= r + 2; i++) {
    const u = i * ct + j * st, v = (-i * st + j * ct) / flat, q = Math.hypot(u, v); if (q > r || q < r - w - 1) continue
    const a = (Math.atan2(v, u) - a0) / (a1 - a0); if (a < tail || a > head) continue
    const s = (a - tail) / Math.max(0.01, head - tail), th = w * Math.sin(Math.PI * cl(s ** 1.7)) * (1 - d * 0.55); if (r - q > th) continue
    const cell = Math.floor(a * 26), bite = h1(cell * 3.1 + Math.floor((r - q) / 3) * 7.7); if (d > 0.25 && bite < (d - 0.25) * 1.5) continue // whole chunks go, not a haze
    const b = (r - q) / Math.max(1, th), k = b < 0.3 ? 0 : b < 0.5 ? 1 : b < 0.7 ? 2 : b < 0.87 ? 3 : 4; px(g, x + i, y + j, pal[Math.min(5, k + cool)])
  }
}
/** light, splinters and sparks where it lands */
export function burst(g, t, x, y, { r = 40, pal = PAL.fire, n = 13, seed = 1 } = {}) {
  if (t < 0) return
  if (t < 70) { const L = r * (t < 35 ? 1.25 : 0.9), z = (t < 35 ? 5 : 3) * Math.min(1, r / 34); for (const a of [-0.5, -0.5 + Math.PI]) tri(g, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, z, pal[0]); for (const a of [-0.5 + Math.PI / 2, -0.5 - Math.PI / 2]) tri(g, x, y, x + Math.cos(a) * L * 0.55, y + Math.sin(a) * L * 0.55, z, pal[0]); disc(g, x, y, Math.round((t < 35 ? 11 : 7) * Math.min(1, r / 34)), pal[0], pal[1]) }
  const k = cl((t - 30) / 330); if (t > 30 && k < 1) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (h1(i + seed) - 0.5) * 0.4, m = 0.65 + h1(i * 5 + seed) * 0.55, o = out(k), r1 = r * m * o, r0 = r * m * out(cl(k * 1.25 - 0.25)), c = pal[Math.min(5, Math.floor(k * 4.6))]
    if (r1 - r0 > 1.5) tri(g, x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, 2.6 * (1 - k), c)
  }
  for (let i = 0; i < 20; i++) { const s = (t - 40) / 1000, life = 0.35 + h1(i * 9 + seed) * 0.45; if (s < 0 || s > life) continue
    const a = -0.5 + (h1(i * 2 + seed) - 0.5) * 3.6, v = 50 + h1(i * 7 + seed) * 85, q = s / life, z = q < 0.4 ? 2 : 1; px(g, x + Math.cos(a) * v * s * (1 - q * 0.35), y + Math.sin(a) * v * s + 190 * s * s, pal[Math.min(4, Math.floor(q * 5))], z, z) }
}
function disc(g, x, y, r, c, edge) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = Math.hypot(i, j); if (q <= r) px(g, x + i, y + j, q > r - 2 ? edge : c) } }
/** what the ground feels: a low ring in pieces, hot cracks, dust */
export function ground(g, t, x, y, { r = 46, pal = PAL.fire, seed = 3 } = {}) {
  if (t < 0) return
  const c = cl((t - 40) / 1100); if (t > 40 && c < 1) for (let i = 0; i < 7; i++) { // cracks run out, glow, go cold, close from the tip
    const a = (i / 7) * TAU + h1(i + seed) * 0.6, L = r * (0.55 + h1(i * 3 + seed) * 0.5) * out(cl(t / 130)) * (c > 0.7 ? 1 - (c - 0.7) / 0.3 : 1); let qx = x, qy = y
    for (let d = 0; d < L; d++) { const w = Math.sin(d * 0.55 + i * 2) > 0 ? 0.45 : -0.45; qx += Math.cos(a + w); qy += Math.sin(a + w) * 0.34; const hot = c < 0.5 && d < L * (1 - c * 1.7); px(g, qx, qy + 1, '#1d1420', d < L * 0.45 ? 2 : 1, 1); px(g, qx, qy, hot ? pal[Math.min(4, Math.floor(c * 6) + (d > L * 0.5 ? 1 : 0))] : '#2b1c2a', d < L * 0.3 ? 2 : 1, 1) }
  }
  const k = cl((t - 30) / 300); if (t > 30 && k < 1) { const R = r * 1.25 * out(k), n = Math.max(20, Math.round(R * 5)), z = Math.max(1, Math.round(3 * (1 - k))); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, seg = Math.floor((i / n) * 18); if (h1(seg + seed) < k * 0.95) continue; px(g, x + Math.cos(a) * R, y + Math.sin(a) * R * 0.32, pal[Math.min(4, Math.floor(k * 4))], 1, z) } }
}
/** dust: round clumps in four flat tones with a dark rim; they rise, shrink and go one by one */
export function dust(g, t, x, y, { n = 15, r = 46, seed = 5 } = {}) {
  const L = []; for (let i = 0; i < n; i++) { const s = t - 60 - h1(i + seed) * 90, life = 520 + h1(i * 4 + seed) * 380; if (s < 0 || s > life) continue; const q = s / life, side = i % 2 ? 1 : -1, z = (3 + h1(i * 6 + seed) * 4.5) * (q < 0.18 ? 0.5 + q / 0.36 : 1 - ((q - 0.18) / 0.82) ** 1.6); if (z < 1) continue; L.push([x + side * (6 + r * (0.35 + h1(i * 8 + seed) * 0.75) * out(q)), y - 2 - q * (9 + h1(i * 5) * 15), z]) }
  for (const p of [0, 1, 2]) for (const [cx, cy, z] of L) { const R = Math.ceil(z + 1); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const q = Math.hypot(i, j); if (p === 0 ? q <= z + 1 : p === 1 ? q <= z : Math.hypot(i + z * 0.28, j + z * 0.32) <= z * 0.4) px(g, cx + i, cy + j, p === 0 ? DUST[3] : p === 1 ? (j + i * 0.5 > z * 0.35 ? DUST[2] : DUST[1]) : DUST[0]) } }
}
