/**
 * Pictures of the 50 fish, 50 herbs and the crossed flowers (PixelLab, 23 Dec 2026): `fish_<id>.png`, `herb_<id>.png`,
 * `flower_<colour>_<form>.png`. A bred colour is the same picture repainted here, so every one of them keeps its own shape.
 * fishCanvas / flowerCanvas give a canvas at once and fill it when the picture has loaded (`.ready` is the promise).
 */
export const FW = 48, FH = 36, HW = 32, HH = 32
const cache = new Map()
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
const TINT = { gold: ['#fbbf24', '#b45309', '#fef3c7'], red: ['#ef4444', '#991b1b', '#fecaca'], blue: ['#3b82f6', '#1e3a8a', '#bfdbfe'], white: ['#f1f5f9', '#94a3b8', '#ffffff'], black: ['#475569', '#0f172a', '#94a3b8'] }
const RB = ['#f87171', '#fb923c', '#fde047', '#4ade80', '#60a5fa', '#a78bfa']
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t)
const NAT = { c: 'n', p: 'n' }, plain = (m) => (m?.c || 'n') === 'n' && (m?.p || 'n') === 'n'

/** repaint: the dark outline stays, everything else keeps its light and takes the new colour; then the bred pattern */
export function repaint(d, w, h, m) {
  const lum = (i) => (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255, body = []
  let lo = 1, hi = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40) { const l = lum(i); if (l > 0.13) { lo = Math.min(lo, l); hi = Math.max(hi, l); body.push(i) } }
  if (m.c !== 'n') for (const i of body) {
    const x = (i / 4) % w, k = (lum(i) - lo) / Math.max(0.05, hi - lo), t = m.c === 'rainbow' ? [RB[Math.floor((x / w) * 6) % 6], '#4c1d95', '#ffffff'] : TINT[m.c], [b, dk, lt] = t.map(hex), c = k < 0.45 ? mix(dk, b, k / 0.45) : mix(b, lt, ((k - 0.45) / 0.55) * 0.85)
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]
  }
  const put = (i, c, a = 1) => { const q = mix([d[i], d[i + 1], d[i + 2]], hex(c), a); d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2] }
  const inBody = (i) => ((i / 4) % w) > w * 0.2 && ((i / 4) % w) < w * 0.78 // face and tail stay clean
  if (m.p === 'spot') for (const i of body) { const x = (i / 4) % w, y = Math.floor(i / 4 / w); if (inBody(i) && ((x * 7 + (y >> 1) * 13) % 17 < 2 || ((x >> 1) + (y >> 1) * 3) % 7 === 0)) put(i, m.c === 'black' ? '#fde68a' : '#1f2937', 0.85) }
  if (m.p === 'marble') for (const i of body) { const x = (i / 4) % w, y = Math.floor(i / 4 / w), v = Math.sin(x * 0.55 + Math.sin(y * 0.7) * 2.1) + Math.sin(y * 0.8 + x * 0.21); if (inBody(i) && v > 0.75) put(i, '#ffffff', 0.8); else if (inBody(i) && v < -1.1) put(i, '#1f2937', 0.6) }
  if (m.p === 'glow') for (const i of body) { const x = (i / 4) % w, y = Math.floor(i / 4 / w); if ((x * 5 + y * 11) % 23 < 2) put(i, x % 2 ? '#fffbeb' : '#a5f3fc'); else put(i, '#a5f3fc', 0.16) }
  return d
}
function picture(key, src, w, h, m) {
  if (cache.has(key)) return cache.get(key)
  const c = document.createElement('canvas'); c.width = w; c.height = h; cache.set(key, c)
  c.ready = new Promise((ok) => { const i = new Image(); i.onload = () => { c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); if (!plain(m)) { const D = g.getImageData(0, 0, c.width, c.height); repaint(D.data, c.width, c.height, m); g.putImageData(D, 0, 0) } c.loaded = true; ok(c) }; i.onerror = () => { cache.delete(key); ok(c) }; i.src = src })
  return c
}
const fishSrc = (sp) => `./sprites/fish_${sp}.png`, flowerSrc = (k) => `./sprites/flower_${k.split('|').join('_')}.png`
export const fishCanvas = (sp, m = NAT) => picture(`f:${sp}:${m?.c || 'n'}:${m?.p || 'n'}`, fishSrc(sp), 48, 24, m)
export const flowerCanvas = (key) => picture(`w:${key}`, flowerSrc(key), HW, HH, NAT)
/** a picture file, or null when the look is bred and has to be painted (FishPic does that) */
export const fishUrl = (sp, m = NAT) => (plain(m) ? fishSrc(sp) : null)
export const herbUrl = (id) => `./sprites/herb_${id}.png`
export const flowerUrl = (k) => flowerSrc(k)
