/* What happens when somebody or something gets better (owner 28 Dec 2026, DECISION_LOG #123): a guardian maiden rises over a hero who gains a level, builders hammer at a
 * tower before it changes. Pictures of our own (big/maiden, big/mason, big/scaffold). Painters only: no rule waits for them. */
import { SHEETS } from '../lib/spriteSheets.js'
Object.assign(SHEETS, { 'big/maiden': { w: 92, h: 92, n: 8 }, 'big/mason': { w: 48, h: 48, n: 6 }, 'big/pennant': { w: 24, h: 24, n: 4 } })

/** which of the eight pictures at u = 0..1, and how high she is (0 at his head, 1 at the top) */
const BEAT = [[0.08, 0], [0.16, 1], [0.24, 2], [0.38, 3], [0.6, 4], [0.72, 5], [0.86, 6], [1.01, 7]]
export const maidenAt = (u) => ({ f: BEAT.find(([e]) => u < e)[1], up: u < 0.3 ? 1 - (1 - u / 0.3) ** 2 : 1 + Math.max(0, u - 0.72) * 1.3 })
/** she rises behind his shoulders: (x, y) = his feet, h = his height, u = 0..1. im = the strip, already loaded */
export function drawMaiden(g, im, u, x, y, h, calm) {
  if (!im?.naturalWidth || u < 0 || u > 1) return; const q = calm ? { f: 3, up: 1 } : maidenAt(u), z = h * 1.55, sway = calm ? 0 : Math.sin(u * 9) * h * 0.04, X = Math.round(x + sway), Y = Math.round(y - h * (0.45 + 0.55 * q.up)), a = Math.min(1, u * 9, (1 - u) * 6)
  g.save(); g.imageSmoothingEnabled = false
  // a quiet light from above, narrow, no rings
  if (!calm) { g.globalAlpha = 0.2 * a; g.fillStyle = '#fef9c3'; g.beginPath(); g.moveTo(x - h * 0.26, y - h * 3); g.lineTo(x + h * 0.26, y - h * 3); g.lineTo(x + h * 0.5, y); g.lineTo(x - h * 0.5, y); g.fill() }
  g.globalAlpha = a; g.drawImage(im, q.f * 92, 0, 92, 92, X - z / 2, Y - z, z, z)
  // feathers come down
  if (!calm && u > 0.3) for (let i = 0; i < 6; i++) { const v = (u - 0.3 - i * 0.05) / 0.6; if (v < 0 || v > 1) continue; const s = Math.max(2, h * 0.045), fx = x + (((i * 37) % 60) / 60 - 0.5) * h * 1.6 + Math.sin(v * 7 + i) * h * 0.14, fy = Y - z * 0.6 + v * (y - Y + z * 0.6); g.globalAlpha = Math.min(1, (1 - v) * 3); g.fillStyle = i % 3 ? '#fff' : '#fde68a'; g.fillRect(Math.round(fx), Math.round(fy), Math.round(s * 2.2), Math.round(s)); g.fillRect(Math.round(fx + s), Math.round(fy - s * 0.7), Math.round(s), Math.round(s)) }
  g.restore()
}

const dyed = {}
/** a pennant in the colour of the step, its pole foot at (x, y), h high */
export function drawPennant(g, im, c, x, y, h, t) {
  if (!im?.naturalWidth) return; let P = dyed[c]; if (!P) { P = dyed[c] = document.createElement('canvas'); P.width = im.naturalWidth; P.height = im.naturalHeight; const q = P.getContext('2d'); q.drawImage(im, 0, 0); q.globalCompositeOperation = 'multiply'; q.fillStyle = c; q.fillRect(0, 0, P.width, P.height); q.globalCompositeOperation = 'destination-in'; q.drawImage(im, 0, 0) }
  g.drawImage(P, (Math.floor(t * 7) % 4) * 24, 0, 24, 24, Math.round(x - h * 0.13), Math.round(y - h), h, h)
}

/** seconds the builders need, how often each of them strikes */
export const WORK = 0.85, BLOWS = 5
/** the picture and the level a tower showed last; the view calls it every time it draws one */
export const seen = (V, t, art) => { const W = V.works?.[t.id]; if (!W || W.t !== t || V.t - W.t0 >= WORK) (V.was ??= {})[t.id] = { art, l: t.l } }
/** the tower t has just gone up a step: they come, hammer, and done() is called when the cloth falls. A second step meanwhile only changes what will stand there */
export function build(V, t, done) {
  const W = V.works?.[t.id]; if (W && W.t === t && V.t - W.t0 < WORK) { W.done = done; return } if (V.calm) { done(); return }
  const was = V.was?.[t.id] || null; for (const id in V.works) if (V.t - V.works[id].t0 > 4) delete V.works[id]; if (V.was && Object.keys(V.was).length > 60) V.was = {}; // of towers that were sold or melted away meanwhile
  (V.works ??= {})[t.id] = { t, t0: V.t, was, done, n: 0 }
}
/** what a tower still looks like while they work, without driving the work on (the picture under his finger) */
export const pending = (V, t) => { const W = V.works?.[t.id]; return W && W.t === t && V.t - W.t0 < WORK ? W.was : null }
/** the work at t now: u = 0..1 while they hammer (the old picture shows), then up = seconds since the cloth fell */
export function workOf(V, t, sfx) {
  const W = V.works?.[t.id]; if (!W) return null; if (W.t !== t) { delete V.works[t.id]; return null } /* a new run may use the number again */ if (V.gain && !W.first) W.t0 = V.t // a new tower is being shown: they start when he looks again
  const u = (V.t - W.t0) / WORK
  if (u < 1) { const n = Math.floor(u * BLOWS); W.hit = n > W.n || (u > 0.04 && !W.first); if (W.hit) { W.n = n; W.first = 1; if (!(V.t - (V.hamT ?? -9) < 0.07)) { V.hamT = V.t; sfx('clash') } } return { u, was: W.was, hit: W.hit, n: W.n } }
  if (W.done) { const f = W.done; W.done = null; f() } const up = V.t - W.t0 - WORK; if (up > 0.7) { delete V.works[t.id]; return null } return { u: 1, up, was: null }
}
/** the scaffold with its cloth and a builder on each side: (x, y) = the foot of the tower, h = its height, k = size of a builder */
export function drawWork(g, img, W, x, y, h, m) {
  const sc = img('big/scaffold'), ms = img('big/mason'); g.save(); g.imageSmoothingEnabled = false; let w = h * 0.62
  if (sc) { const H = h * 1.16, a = W.u < 1 ? Math.min(1, W.u / 0.14) : 0, fall = W.u < 1 ? 0 : Math.min(1, W.up / 0.22), hh = H * (W.u < 1 ? a : 1 - fall); w = Math.max(h * 0.62, (H * sc.naturalWidth) / sc.naturalHeight); if (hh > 1) { const cut = sc.naturalHeight * (hh / H); g.drawImage(sc, 0, 0, sc.naturalWidth, cut, Math.round(x - w / 2 + (W.hit ? 1.5 : 0)), Math.round(y - hh), w, hh) } }
  if (ms) for (const d of [-1, 1]) {
    const p = (W.u * BLOWS + (d > 0 ? 0.45 : 0)) % 1, f = W.u < 1 ? (p < 0.3 ? 2 : p < 0.5 ? 3 : p < 0.75 ? 1 : 0) : 5, hop = W.u < 1 ? 0 : Math.abs(Math.sin(W.up * 13)) * m * 0.12
    g.save(); g.globalAlpha = W.u < 1 ? Math.min(1, W.u * 9) : Math.min(1, (0.7 - W.up) * 4); g.translate(Math.round(x + d * (w / 2 + m * 0.2)), Math.round(y + m * 0.12 - hop)); g.scale(-d, 1); g.drawImage(ms, f * 48, 0, 48, 48, -m / 2, -m, m, m); g.restore()
  }
  g.restore()
}
