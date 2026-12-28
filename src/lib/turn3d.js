/**
 * A flat pixel picture becomes a solid thing that turns (owner 28 Dec 2026: "2D → 3D, like the cards"). Own code, no library.
 * Every pixel gets a half depth from the outline (KINDS); the body is drawn as thin slices, across the depth when it is seen from the front and
 * across the width when it is seen from the side, so there are no gaps at any angle. Colours are the picture's own, darker on the sides.
 */
export const KINDS = {
  thin: { min: 0.7, grow: 0.55, max: 1.9 }, // blades, bows, staffs, medals: a thin edge, a little belly
  soft: { min: 0.8, grow: 0.85, max: 5 }, // clothes, trophies: full in the middle
  coin: { min: 1.7, grow: 0, max: 1.7 }, slab: { min: 3.4, grow: 0, max: 3.4 }, // the same depth everywhere: a medal, a pack of cards
  box: { min: 8, grow: 0, max: 8 }, // a chest
  round: { round: 0.86, min: 1.2 }, // towers, jars: as deep as they are wide
}
/** half depth of every pixel (0 = nothing there). a = alpha 0…255, row by row */
export function depths(a, w, h, kind = 'soft') {
  const K = KINDS[kind] || KINDS.soft, d = new Float32Array(w * h), on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[y * w + x] > 100
  const Z = Math.max(1, Math.max(w, h) / 32) // a bigger picture is a deeper thing
  if (K.round) { for (let y = 0; y < h; y++) for (let x = 0; x < w;) { if (!on(x, y)) { x++; continue } let e = x; while (on(e, y)) e++; const R = (e - x) / 2, c = x + R - 0.5; for (let i = x; i < e; i++) d[y * w + i] = Math.max(K.min, Math.sqrt(Math.max(0, R * R - (i - c) ** 2)) * K.round); x = e } return d }
  // steps to the outline (two passes, 4 neighbours)
  const s = new Int16Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s[y * w + x] = on(x, y) ? 1 + Math.min(x ? s[y * w + x - 1] : 0, y ? s[(y - 1) * w + x] : 0) : 0
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (s[i]) s[i] = Math.min(s[i], 1 + (x < w - 1 ? s[i + 1] : 0), 1 + (y < h - 1 ? s[i + w] : 0)); if (s[i]) d[i] = Math.min(K.max * Z, K.min * (K.grow ? 1 : Z) + (s[i] - 1) * K.grow) }
  // loose bits (sparks, coins on the ground) stay thin, or they would become long bars
  const seen = new Uint8Array(w * h); for (let i = 0; i < d.length; i++) { if (!d[i] || seen[i]) continue; const l = [i]; seen[i] = 1; for (let q = 0; q < l.length; q++) { const X = l[q] % w; for (const n of [X ? l[q] - 1 : -1, X < w - 1 ? l[q] + 1 : -1, l[q] - w, l[q] + w]) if (n >= 0 && n < d.length && d[n] && !seen[n]) { seen[n] = 1; l.push(n) } } if (l.length < w * h * 0.03) for (const n of l) d[n] = Math.min(d[n], 0.8) }
  return d
}
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const paint = (w, h, at) => { const c = cv(w, h), g = c.getContext('2d'), m = g.createImageData(w, h); let any = false; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = at(x, y); if (!p) continue; any = true; const o = (y * w + x) * 4, k = p[1]; m.data[o] = Math.min(255, p[0][0] * k); m.data[o + 1] = Math.min(255, p[0][1] * k); m.data[o + 2] = Math.min(255, p[0][2] * k); m.data[o + 3] = 255 } g.putImageData(m, 0, 0); return any ? c : null }
/** the solid: { w, h, D, z: slices across the depth, x: slices across the width }. src = canvas or image holding only the thing */
export function solidOf(src, kind) {
  const w = src.width, h = src.height, g0 = cv(w, h), q = g0.getContext('2d', { willReadFrequently: true }); q.drawImage(src, 0, 0); const px = q.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3]
  const d = depths(a, w, h, kind); let D = 0; for (const v of d) D = Math.max(D, v); D = Math.ceil(D); const rgb = (i) => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]], z = [], x = []
  // the dark outline would make black sides: a side takes the colour that lies just inside it
  const lum = (i) => px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11, inner = (i) => { if (lum(i) > 62) return rgb(i); const X = i % w, Y = (i / w) | 0; let b = i, v = lum(i); for (let R = 1; R <= 3 && v < 62; R++) for (let q = -R; q <= R; q++) for (const [e, f] of [[q, -R], [q, R], [-R, q], [R, q]]) { const x2 = X + e, y2 = Y + f, n = y2 * w + x2; if (x2 >= 0 && y2 >= 0 && x2 < w && y2 < h && d[n] && lum(n) > v) { b = n; v = lum(n) } } return rgb(b) }
  // the light falls from the upper left: a pixel whose left or upper neighbour is thinner is a little brighter
  const lit = (X, Y) => { const i = Y * w + X, l = X ? d[i - 1] : 0, u = Y ? d[i - w] : 0, r = X < w - 1 ? d[i + 1] : 0; return 1 + Math.max(-0.16, Math.min(0.16, (d[i] - l) * 0.05 + (d[i] - u) * 0.04 - (d[i] - r) * 0.05)) }
  for (let k = 0; k < D; k++) { const inn = (X, Y) => d[Y * w + X] > k; z.push({ lit: paint(w, h, (X, Y) => (inn(X, Y) ? (d[Y * w + X] <= k + 1 || k === D - 1 ? [rgb(Y * w + X), lit(X, Y)] : [inner(Y * w + X), 0.66]) : null)), side: paint(w, h, (X, Y) => (inn(X, Y) ? [inner(Y * w + X), 0.66] : null)) }) }
  for (let X = 0; X < w; X++) x.push(paint(2 * D, h, (Z, Y) => { const i = Y * w + X, t = Math.abs(Z + 0.5 - D); return d[i] > t - 0.5 && d[i] ? [inner(i), 0.78 - 0.2 * (t / D)] : null }))
  return { w, h, D, z, x }
}
/** draws it turned by yaw with its middle at (cx, cy), S screen pixels for one art pixel */
export function drawSolid(g, o, yaw, cx, cy, S) {
  const c = Math.cos(yaw), s = Math.sin(yaw), { w, h, D } = o, top = cy - (h * S) / 2; g.imageSmoothingEnabled = false
  if (Math.abs(c) >= Math.abs(s) * 0.7) { // seen from the front or the back: from the far slice to the near one
    const far = c > 0 ? 1 : -1, n = Math.max(1, Math.ceil(Math.abs(s) * S)), W2 = w * S * Math.abs(c)
    for (let j = -D * n; j < D * n; j++) { const Z = ((j + 0.5) / n) * far, k = Math.min(D - 1, Math.floor(Math.abs(Z))), L = o.z[k], last = (j + 1) % n === 0 || j === D * n - 1, im = j >= 0 && last ? L.lit : L.side; if (!im) continue; const x = cx + Z * s * S; g.save(); g.translate(x, top); if (c < 0) g.scale(-1, 1); g.drawImage(im, -W2 / 2, 0, W2, h * S); g.restore() }
  } else { const near = s > 0 ? -1 : 1, n = Math.max(1, Math.ceil(Math.abs(c) * S)), W2 = 2 * D * S * Math.abs(s); for (let q = 0; q < w; q++) { const X = near > 0 ? q : w - 1 - q, im = o.x[X]; if (!im) continue; for (let j = 0; j < n; j++) { const xx = X - w / 2 + (near > 0 ? j / n : 1 - (j + 1) / n) + 0.5 / n; g.save(); g.translate(cx + xx * c * S, top); if (s < 0) g.scale(-1, 1); g.drawImage(im, -W2 / 2, 0, W2, h * S); g.restore() } } }
}
/** only the thing itself, without the empty border, and at most `max` pixels high (big pictures are made smaller so they stay pixels) */
export function cropOf(im, box = null, max = 72) {
  const B = box || { x: 0, y: 0, w: im.naturalWidth || im.width, h: im.naturalHeight || im.height }, c = cv(B.w, B.h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, B.x, B.y, B.w, B.h, 0, 0, B.w, B.h)
  const a = g.getImageData(0, 0, B.w, B.h).data; let x0 = B.w, y0 = B.h, x1 = -1, y1 = -1; for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) if (a[(y * B.w + x) * 4 + 3] > 100) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  if (x1 < 0) return null; const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.min(1, max / Math.max(w, h)), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)), o = cv(W, H), q = o.getContext('2d'); q.imageSmoothingEnabled = false; q.drawImage(c, x0, y0, w, h, 0, 0, W, H); return o
}
