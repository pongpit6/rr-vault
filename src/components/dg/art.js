/**
 * About 1,150 private images of the black-and-white devices come with a solid white sheet behind them (all stills).
 * In a scene that shows as a white box, so the sheet is removed on this device: flood from the border, keep the white
 * inside the body, and leave a one-pixel white edge so black line art still reads on dark ground. Files are untouched.
 */
import { useEffect, useState } from 'react'

const done = new Map() // sha → data URL
const tops = new Map() // sha → how much of the picture is empty above the head (0 to 1)
export const artTop = (sha) => tops.get(sha) ?? 0.1
const raw = (b64) => `data:image/gif;base64,${b64}`

/** d: RGBA bytes, changed in place; false when there is no white sheet */
export function cutSheet(d, w, h) {
  const white = (i) => d[i * 4 + 3] === 255 && d[i * 4] === 255 && d[i * 4 + 1] === 255 && d[i * 4 + 2] === 255
  if ([0, w - 1, (h - 1) * w, h * w - 1].filter(white).length < 3) return false
  const out = new Uint8Array(w * h), q = []
  const go = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = y * w + x; if (!out[i] && white(i)) { out[i] = 1; q.push(i) } }
  for (let x = 0; x < w; x++) { go(x, 0); go(x, h - 1) }
  for (let y = 0; y < h; y++) { go(0, y); go(w - 1, y) }
  while (q.length) { const i = q.pop(), x = i % w, y = (i / w) | 0; go(x + 1, y); go(x - 1, y); go(x, y + 1); go(x, y - 1) }
  for (let i = 0; i < out.length; i++) {
    if (!out[i]) continue
    const x = i % w, y = (i / w) | 0
    let edge = false
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < w && Y < h && !out[Y * w + X]) edge = true }
    if (!edge) d[i * 4 + 3] = 0
  }
  return true
}
async function cut(sha, b64) {
  const im = new Image(); im.src = raw(b64); await im.decode()
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0)
  const px = x.getImageData(0, 0, c.width, c.height)
  const sheet = cutSheet(px.data, c.width, c.height)
  let top = 0; scan: for (; top < c.height; top++) for (let i = 0; i < c.width; i++) if (px.data[(top * c.width + i) * 4 + 3] > 40) break scan
  tops.set(sha, top / c.height)
  if (sheet) { x.putImageData(px, 0, 0); done.set(sha, c.toDataURL()) } else done.set(sha, raw(b64))
}
/** the picture of a sha that a screen has already shown, or null */
export const artOf = (sha) => done.get(sha) || null
/** the image to show for a sha (undefined while it is being prepared) */
export function useArt(sha, img) {
  const [, again] = useState(0), b64 = sha && img[sha]
  useEffect(() => {
    if (!b64 || done.has(sha)) return
    let live = true
    cut(sha, b64).catch(() => done.set(sha, raw(b64))).then(() => live && again((n) => n + 1))
    return () => { live = false }
  }, [sha, b64])
  return b64 ? done.get(sha) || null : undefined
}
