/**
 * Small pixel pictures of the 50 fish, 50 herbs and the crossed flowers, drawn from lib/aquaLook.js — stand-ins until the
 * PixelLab pictures exist (backlog §5): put the ids into HAS and `fish_<id>.png` / `herb_<id>.png` are used by name instead.
 */
import { FISH_LOOK, HERB_LOOK } from '../../lib/aquaLook'

const HAS = new Set() // e.g. 'f_danio_rerio' once ./sprites/fish_f_danio_rerio.png exists
export const FW = 48, FH = 30, HW = 28, HH = 32
const cache = new Map()
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
const mixC = (a, b, t) => { const A = hex(a), B = hex(b); return `#${A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join('')}` }
const TINT = { gold: ['#fbbf24', '#b45309', '#fef3c7'], red: ['#ef4444', '#991b1b', '#fecaca'], blue: ['#3b82f6', '#1e3a8a', '#bfdbfe'], white: ['#f1f5f9', '#cbd5e1', '#ffffff'], black: ['#334155', '#0f172a', '#64748b'] }
const RB = ['#f87171', '#fb923c', '#fde047', '#4ade80', '#60a5fa', '#a78bfa']

function grid(w, h) { const p = new Array(w * h).fill(null); return { w, h, set: (x, y, c) => { x = Math.round(x); y = Math.round(y); if (c && x >= 0 && y >= 0 && x < w && y < h) p[y * w + x] = c }, get: (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? p[y * w + x] : null) } }
/** put the grid on a canvas with a dark outline, like the rest of the pixel art */
function toCanvas(G, line = '#1a1523') {
  const c = document.createElement('canvas'); c.width = G.w; c.height = G.h; const g = c.getContext('2d')
  for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) { let v = G.get(x, y); if (!v && line && (G.get(x - 1, y) || G.get(x + 1, y) || G.get(x, y - 1) || G.get(x, y + 1))) v = line; if (v) { g.fillStyle = v; g.fillRect(x, y, 1, 1) } }
  return c
}
/* body: [length, half height, where it is tallest] */
const SHAPE = { slim: [26, 4.2, 0.4], std: [27, 6, 0.4], deep: [25, 8.2, 0.45], disc: [22, 10.5, 0.5], angel: [20, 9.5, 0.5], cat: [29, 5.4, 0.28], eel: [35, 4, 0.35], pike: [33, 4.6, 0.45], knife: [33, 6, 0.3], knife2: [33, 5.4, 0.35] }
function fishGrid(look, m) {
  const G = grid(FW, FH), S = look, t = TINT[m.c], [L, D, pk] = SHAPE[S.body] || SHAPE.std, x0 = 5, cy = 15
  const base = t ? t[0] : S.base, back = t ? t[1] : S.back, belly = t ? t[2] : S.belly, fin = t ? mixC(t[0], S.fin, 0.35) : S.fin, pc = S.pc || back
  const half = (u) => { const a = u < pk ? Math.sin((u / pk) * 1.5708) ** 0.62 : Math.cos(((u - pk) / (1 - pk)) * 1.36) ** 0.75; return Math.max(0.9, D * a) } // head at u = 0
  const tx = x0 + L, F2 = mixC(fin, '#ffffff', 0.25)
  // tail (behind the body), fins first so the body covers their roots
  const tl = S.tail
  if (tl !== 'none') { const n = tl === 'long' ? 13 : tl === 'fan' ? 10 : 8, sp = tl === 'long' ? 8 : tl === 'fan' ? 7.5 : tl === 'round' ? 4.6 : 6.4; for (let i = 0; i < n; i++) { const k = i / (n - 1), h2 = tl === 'round' ? sp * Math.sin(0.5 + k * 2) : 1.4 + sp * k, cut = tl === 'fork' || tl === 'redtail' ? k * k * 4.6 : 0; for (let y = -h2; y <= h2; y += 0.5) if (Math.abs(y) >= cut) G.set(tx - 2 + i, cy + y, (Math.round(y) + i) % 3 === 0 ? F2 : tl === 'redtail' && !t ? '#e0402f' : fin) } }
  const dors = (a, b, h, dir) => { for (let u = a; u <= b; u += 1 / L / 1.5) { const k = (u - a) / (b - a), hh = h * Math.sin(Math.min(1, k * 1.6 + 0.35) * 2.2); for (let j = 0; j <= hh; j++) G.set(x0 + u * L + j * 0.35, cy + dir * (half(u) + j - 0.5), j % 3 === 2 ? F2 : fin) } }
  if (S.body === 'angel') { dors(0.35, 0.8, 9, -1); dors(0.4, 0.85, 9, 1) } else if (S.body === 'knife') dors(0.2, 0.98, 2.6, 1); else if (S.body === 'knife2') { dors(0.55, 0.96, 3, -1); dors(0.45, 0.96, 3.2, 1) } else if (S.pat === 'finlets') { for (let i = 0; i < 7; i++) { const u = 0.25 + i * 0.1; for (let j = 0; j < 3; j++) G.set(x0 + u * L + j, cy - half(u) - j, fin) } } else if (S.body === 'eel' || S.body === 'pike') { dors(0.68, 0.94, 3.6, -1); dors(0.7, 0.94, 3.2, 1) } else { dors(0.3, tl === 'long' ? 0.92 : 0.7, tl === 'long' ? 7 : S.body === 'slim' ? 3 : 4.4, -1); dors(0.62, 0.88, tl === 'long' ? 7 : 3.2, 1) }
  // body with a dark back and a light belly
  for (let x = 0; x <= L; x++) { const u = x / L, h = half(u); for (let y = -Math.round(h); y <= Math.round(h); y++) { const v = y / h; let c = v < -0.45 ? back : v > 0.42 ? belly : base; if (m.c === 'rainbow') c = mixC(RB[Math.floor(((u * 6 + v + 1) % 6 + 6) % 6)], v < -0.45 ? '#000000' : '#ffffff', v < -0.45 ? 0.22 : v > 0.42 ? 0.5 : 0.08); G.set(x0 + x, cy + y, c) } }
  // the species' own marks
  const P = (x, y, c = pc) => { if (G.get(Math.round(x0 + x), Math.round(cy + y))) G.set(x0 + x, cy + y, c) }, at = (u, v) => [u * L, v * half(u)]
  const k = S.pat, own = t ? mixC(pc, t[1], 0.5) : pc
  if (k === 'band') for (let x = 4; x <= L; x++) { P(x, 0, own); P(x, 1, own) }
  if (k === 'lines') for (const r of [-0.45, -0.05, 0.35]) for (let x = 6; x <= L; x++) P(x, r * half(x / L), own)
  if (k === 'bars') for (let i = 0; i < 5; i++) { const x = 6 + i * (L - 7) / 5; for (let y = -12; y < 12; y++) { P(x, y, own); if (i % 2) P(x + 1, y, own) } }
  if (k === 'bar1') for (let y = -9; y < 9; y++) { P(L * 0.5, y, own); P(L * 0.5 + 1, y, own) }
  if (k === 'scale') for (let x = 6; x < L; x += 3) for (let y = -8; y < 9; y += 2) P(x + ((y / 2) & 1), y, own)
  if (k === 'dots') for (let i = 0; i < 20; i++) P(5 + ((i * 7) % (L - 6)), ((i * 5) % 11) - 5, own)
  if (k === 'dots2') for (const u of [0.5, 0.94]) for (const d of [0, 1]) { P(u * L + d, 0, own); P(u * L + d, 1, own) }
  if (k === 'dotsrow') for (let i = 0; i < 5; i++) for (const d of [0, 1]) { P(L * 0.45 + i * 3.4 + d, 0, own); P(L * 0.45 + i * 3.4 + d, 1, own) }
  if (k === 'spot1') for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) P(L * (S.body === 'deep' ? 0.3 : 0.9) + a, b, own)
  if (k === 'marble') for (let i = 0; i < 26; i++) P(4 + ((i * 11) % (L - 5)), ((i * 7) % 15) - 7, own)
  if (k === 'neon' || k === 'neonfull') for (let x = 3; x <= L; x++) { P(x, -1, t ? t[2] : S.base); P(x, 0, t ? t[2] : S.base); if (k === 'neonfull' || x > L * 0.45) { P(x, 1, own); P(x, 2, own) } }
  if (k === 'rainbowband') for (let x = 6; x <= L; x++) { P(x, 0, own); P(x, 1, mixC(own, '#ffffff', 0.3)); if (x % 3 === 0) { P(x, -3, '#2c3a34'); P(x + 1, -4, '#2c3a34') } }
  // a bred pattern on top
  if (m.p === 'spot') for (let i = 0; i < 12; i++) { const [x, y] = at(0.2 + ((i * 0.27) % 0.72), ((i * 0.61) % 1.5) - 0.75), c = m.c === 'black' ? '#fde68a' : '#1f2937'; P(x, y, c); P(x + 1, y, c) }
  if (m.p === 'marble') for (let i = 0; i < 46; i++) P(3 + ((i * 13) % (L - 3)), ((i * 9) % 19) - 9, i % 3 ? '#ffffff' : mixC(back, '#000000', 0.2))
  if (m.p === 'glow') for (let i = 0; i < 16; i++) { const [x, y] = at(0.12 + ((i * 0.31) % 0.8), ((i * 0.47) % 1.4) - 0.7); P(x, y, i % 2 ? '#fffbeb' : '#a5f3fc') }
  // face: gill, eye, mouth, whiskers, side fin
  for (let y = -2; y <= 2; y++) P(L * 0.24, y, mixC(back, base, 0.4)); const ey = -Math.max(1, half(0.13) * 0.3); G.set(x0 + L * 0.12, cy + ey, '#ffffff'); G.set(x0 + L * 0.12 + 1, cy + ey, '#ffffff'); G.set(x0 + L * 0.12, cy + ey + 1, '#ffffff'); G.set(x0 + L * 0.12 + 1, cy + ey + 1, '#0b1020'); G.set(x0, cy + 1, mixC(back, '#000000', 0.3))
  if (S.body === 'cat') for (const [a, b] of [[1, 3], [0, 4], [-1, 5], [-2, 5], [2, -3], [0, -4], [-1, -4]]) G.set(x0 + a, cy + b, mixC(back, '#000000', 0.2))
  for (let i = 0; i < 4; i++) for (let j = 0; j <= i * 0.7; j++) P(L * 0.32 + i, 2 + j, fin)
  return G
}
function leaf(G, x, y, a, n, w, c) { const d = mixC(c, '#000000', 0.22), l = mixC(c, '#ffffff', 0.25); for (let i = 0; i < n; i++) { const k = i / (n - 1), ww = w * Math.sin(k * 2.7 + 0.35); for (let j = -ww; j <= ww; j += 0.5) G.set(x + Math.cos(a) * i - Math.sin(a) * j, y + Math.sin(a) * i + Math.cos(a) * j, Math.abs(j) < 0.4 ? l : j > 0 ? d : c) } }
const stem = (G, x, y0, y1, c) => { for (let y = y1; y <= y0; y++) G.set(x, y, c) }
const dot = (G, x, y, r, c, c2) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r + 0.6) G.set(x + a, y + b, c2 && a + b < 0 ? c2 : c) }
function herbGrid(L) {
  const G = grid(HW, HH), c = L.leaf, d = mixC(c, '#000000', 0.3), f = L.col, f2 = mixC(f, '#ffffff', 0.45), cx = 14, by = 30
  if (L.form === 'bush') { for (const x of [9, 14, 19]) stem(G, x, by, 12, d); for (const [x, y, a] of [[9, 25, 3.7], [19, 25, -0.6], [14, 23, 3.5], [14, 22, -0.35], [9, 19, 3.8], [19, 19, -0.7], [14, 16, 3.7], [14, 16, -0.6], [9, 14, 4.2], [19, 14, -1.1], [14, 12, 4.7]]) leaf(G, x, y, a, 8, 2.6, c); for (const [x, y] of [[14, 4], [8, 7], [20, 7]]) dot(G, x, y, 1, f, f2) }
  if (L.form === 'grass') { for (let i = 0; i < 9; i++) { const a = -1.57 + (i - 4) * 0.2; for (let k = 0; k < 26; k++) { const b = a + (i - 4) * 0.012 * k * 0.5, x = cx + (i - 4) * 0.7 + Math.cos(b) * k, y = by + Math.sin(b) * k; G.set(x, y, i % 2 ? c : d); G.set(x + 1, y, mixC(c, '#ffffff', i % 2 ? 0.2 : 0)) } } dot(G, 14, 3, 2, f, f2) }
  if (L.form === 'spike') { for (const [x, h] of [[8, 10], [14, 4], [20, 9]]) { stem(G, x, by, h, d); for (let y = h; y < h + 13; y += 2) { dot(G, x - 1, y, 1, f, f2); dot(G, x + 1, y + 1, 1, f) } leaf(G, x, 27, 3.8, 7, 1.8, c); leaf(G, x, 27, -0.7, 7, 1.8, c) } }
  if (L.form === 'umbel') { stem(G, cx, by, 8, d); for (let i = -4; i <= 4; i++) { for (let k = 0; k < 8; k++) G.set(cx + (i * k) / 5, 14 - k + Math.abs(i) * 0.4, d); dot(G, cx + i * 2.2, 6 + Math.abs(i) * 0.6, 1, i % 2 ? f : f2, f2) } for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { G.set(cx + s * i, 26 - i * 0.7, c); for (let j = 1; j < 4; j++) { G.set(cx + s * i + s * j * 0.6, 26 - i * 0.7 - j, c); G.set(cx + s * i + s * j * 0.6, 26 - i * 0.7 + j, c) } } }
  if (L.form === 'daisy') for (const [x, y] of [[8, 10], [19, 8], [14, 17]]) { stem(G, x, by, y, d); for (let i = 0; i < 8; i++) dot(G, x + Math.cos(i * 0.785) * 3.4, y + Math.sin(i * 0.785) * 3.4, 1, f, '#ffffff'); dot(G, x, y, 2, '#f2b91e', '#fde047'); leaf(G, x, 27, 3.7, 5, 1.2, c); leaf(G, x, 27, -0.6, 5, 1.2, c) }
  if (L.form === 'vine') { for (let y = 3; y <= by; y++) G.set(cx + Math.sin(y * 0.35) * 4, y, d); for (let i = 0; i < 7; i++) { const y = 27 - i * 3.8, x = cx + Math.sin(y * 0.35) * 4, s = i % 2 ? 1 : -1; dot(G, x + s * 4, y, 3, c, mixC(c, '#ffffff', 0.25)); G.set(x + s * 4, y + 4, c); G.set(x + s * 4, y - 2, d) } for (let i = 0; i < 6; i++) dot(G, 21, 14 + i * 2, 1, f, f2) }
  if (L.form === 'root') { stem(G, cx, 22, 6, d); for (const [y, a] of [[20, 3.9], [18, -0.8], [14, 4], [12, -0.95], [8, 4.4], [8, -1.3]]) leaf(G, cx, y, a, 13, 2.6, c); for (const [x, y, r] of [[14, 26, 3], [9, 27, 2], [19, 27, 2], [6, 25, 1], [22, 25, 1]]) dot(G, x, y, r, f, f2) }
  if (L.form === 'bulb') { for (const [x, y] of [[8, 9], [14, 5], [20, 10]]) { stem(G, x, by, y, c); stem(G, x + 1, by, y, d); for (let i = 0; i < 10; i++) G.set(x + Math.cos(i * 0.63) * 4, y + Math.sin(i * 0.63) * 4, f); dot(G, x, y, 3, f, f2) } }
  if (L.form === 'bloom') { stem(G, cx, by, 12, d); leaf(G, cx, 26, 3.7, 10, 2.8, c); leaf(G, cx, 24, -0.55, 10, 2.8, c); leaf(G, cx, 20, 3.6, 8, 2.3, c); for (let i = 0; i < 6; i++) leaf(G, cx, 9, i * 1.047 + 0.3, 8, 2.6, f); dot(G, cx, 9, 2, '#fde047', '#ffffff') }
  if (L.form === 'tree') { for (let y = 18; y <= by; y++) { G.set(13, y, '#7a5230'); G.set(14, y, '#8f6238'); G.set(15, y, '#5f3f24') } dot(G, 14, 11, 8, c, mixC(c, '#ffffff', 0.18)); dot(G, 7, 15, 4, d, c); dot(G, 21, 15, 4, d, c); for (const [x, y] of [[9, 10], [15, 7], [19, 12], [12, 15], [6, 15], [21, 16]]) dot(G, x, y, 1, f, f2) }
  return G
}
const FC = { white: '#ffffff', red: '#e8384f', yellow: '#fcd22d', blue: '#4a78ee', pink: '#f78fc0', orange: '#fb8b28', purple: '#a35be8' }
function flowerGrid(c, form) {
  const G = grid(HW, HH), cx = 14, cy = 11, n = form === 'star' ? 5 : 8, col = (i) => (c === 'rainbow' ? RB[i % 6] : FC[c])
  stem(G, cx, 24, 13, '#3f8f45'); leaf(G, cx, 22, 3.6, 8, 2, '#4fae4a'); leaf(G, cx, 20, -0.5, 8, 2, '#4fae4a')
  if (form === 'double') for (let i = 0; i < n; i++) leaf(G, cx, cy, i * 0.785 + 0.39, 10, 2.6, mixC(col(i), '#000000', 0.18))
  for (let i = 0; i < n; i++) leaf(G, cx, cy, (i * 6.283) / n - 1.57, form === 'star' ? 10 : form === 'double' ? 7 : 8.5, form === 'star' ? 1.9 : 2.5, col(i))
  dot(G, cx, cy, 2, c === 'yellow' ? '#a8641e' : '#fde047', '#fff7d6'); for (let y = 24; y < 32; y++) for (let x = 7 + (y > 26 ? 1 : 0); x < 22 - (y > 26 ? 1 : 0); x++) G.set(x, y, y < 27 ? '#c8743c' : x < 12 ? '#b8622f' : '#a04f22')
  return G
}
const NAT = { c: 'n', p: 'n' }
const make = (k, fn) => { if (!cache.has(k)) cache.set(k, fn()); return cache.get(k) }
export const fishCanvas = (sp, m = NAT) => make(`f:${sp}:${m.c}:${m.p}`, () => { if (HAS.has(sp) && m.c === 'n' && m.p === 'n') { const i = new Image(); i.src = `./sprites/fish_${sp}.png`; return i } return toCanvas(fishGrid(FISH_LOOK[sp], m)) })
export const herbCanvas = (id) => make(`h:${id}`, () => { if (HAS.has(id)) { const i = new Image(); i.src = `./sprites/herb_${id}.png`; return i } return toCanvas(herbGrid(HERB_LOOK[id])) })
export const flowerCanvas = (key) => make(`w:${key}`, () => toCanvas(flowerGrid(...key.split('|'))))
const url = (k, c) => make(`u:${k}`, () => (c.toDataURL ? c.toDataURL() : c.src))
export const fishUrl = (sp, m = NAT) => url(`f:${sp}:${m.c}:${m.p}`, fishCanvas(sp, m))
export const herbUrl = (id) => url(`h:${id}`, herbCanvas(id))
export const flowerUrl = (k) => url(`w:${k}`, flowerCanvas(k))
