// Draws one big card (208×280) in layers and turns the layers into a ply2d volume, so the card has real thickness when it turns.
import * as R from '../../vendor/ply2d'
import { FULL, BACK, BADGE } from './cardArt'

export const W = 208, H = 280
const L = 14, AW = 216, AH = 304
const pics = new Map()
const img = (src) => { if (!pics.has(src)) pics.set(src, new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { pics.delete(src); ok(null) }; i.src = src })); return pics.get(src) }
const FONT = '"IBM Plex Sans Thai", "Inter", sans-serif'
const sheet = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; return [c, g] }
const words = (t) => { try { return [...new Intl.Segmenter('th', { granularity: 'word' }).segment(t)].map((s) => s.segment) } catch { return t.split(/(?<=\s)/) } }

function wrap(g, t, w) {
  const out = ['']
  for (const part of t.split('\n')) {
    if (out[out.length - 1]) out.push('')
    for (const s of words(part)) { const k = out.length - 1; if (out[k] && g.measureText((out[k] + s).trimEnd()).width > w) out.push(s.trimStart()); else out[k] += s }
  }
  return out.filter((x) => x.trim())
}
function outlined(g, t, x, y, fill, edge, w = 3) { g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = edge; g.strokeText(t, x, y); g.fillStyle = fill; g.fillText(t, x, y) }

/** the layers of a card, back to front: scene, base (border + text), mon, plate, badge; plus the flat back */
export async function cardLayers(f) {
  const s = f.set
  try { await Promise.all([document.fonts.load(`700 16px ${FONT}`, 'กA'), document.fonts.load(`600 10px ${FONT}`, 'กA')]) } catch { /* the fallback font is fine */ }
  const [frame, back, scene, pic, mana, atk, hp, gem, on, off] = await Promise.all([FULL(f.border), BACK(s), f.scene, f.pic, f.mana != null && BADGE(`mana_${s}`), f.atk != null && BADGE(`atk_${s}`), f.hp != null && BADGE(`hp_${s}`), f.gem && BADGE(`gem_${f.gem}`), f.pips && './sprites/card_pip_on.png', f.pips && './sprites/card_pip_off.png'].map((u) => (u ? img(u) : null)))
  const [cs, S] = sheet(), [cb, B] = sheet(), [cm, M] = sheet(), [cp, P] = sheet(), [cg, G] = sheet(), [ck, K] = sheet()
  if (scene) { S.imageSmoothingEnabled = true; S.save(); S.beginPath(); S.rect(20, 27, 168, 135); S.clip(); S.drawImage(scene, 12, 14, 184, 160); S.restore() }
  if (pic && f.tarot) { M.imageSmoothingEnabled = true; M.imageSmoothingQuality = 'high'; M.fillStyle = '#1a1024'; M.fillRect(60, 32, 88, 128); M.drawImage(pic, 62, 34, 84, 124) }
  else if (pic) { S.fillStyle = 'rgba(8,4,16,.42)'; S.beginPath(); S.ellipse(104, 156, 48, 5, 0, 0, 7); S.fill(); M.drawImage(pic, 40, 32, 128, 128) }
  if (frame) { B.drawImage(frame, 0, 0); P.drawImage(frame, 24, 160, 160, 24, 24, 160, 160, 24) }
  if (back) K.drawImage(back, 0, 0)
  // name
  for (const g of [B, P, G]) { g.textAlign = 'center'; g.textBaseline = 'alphabetic' }
  let z = 16; do { P.font = `700 ${z}px ${FONT}` } while (P.measureText(f.name).width > (f.border === 'b_elite' ? 112 : 128) && --z > 8)
  outlined(P, f.name, 104, 172 + Math.round(z * .34), '#fff6dc', '#1e1014')
  // type line and ability on the paper; the letters get smaller until everything fits
  B.fillStyle = f.set === 'b' ? '#7a2a1c' : '#6d2b14'; B.font = `700 10px ${FONT}`; B.fillText(f.type, 104, 197, 146)
  const room = f.pips ? 28 : 43; let q = 11, lines
  do { q--; B.font = `600 ${q}px ${FONT}`; lines = wrap(B, f.text, 146) } while (lines.length * (q + 2) > room && q > 7)
  const max = Math.max(1, Math.floor(room / (q + 2))); if (lines.length > max) { lines = lines.slice(0, max); lines[max - 1] = lines[max - 1].slice(0, -2) + '…' }
  const y0 = 200 + (room - lines.length * (q + 2)) / 2 + q; B.fillStyle = '#2c1a10'; lines.forEach((t, i) => B.fillText(t.trim(), 104, Math.round(y0 + i * (q + 2)), 150))
  if (f.pips && on && off) for (let i = 0; i < f.pips.max; i++) B.drawImage(i < f.pips.lv ? on : off, 104 - f.pips.max * 6.5 + i * 13, 231, 12, 12)
  // badges
  G.font = `700 17px ${FONT}`
  if (mana) { G.drawImage(mana, 1, 12); outlined(G, String(f.mana), 17, 34, '#fff', '#140c18', 4) }
  if (atk) { G.drawImage(atk, 1, 240); outlined(G, String(f.atk), 17, 262, '#fff', '#140c18', 4) }
  if (hp) { G.drawImage(hp, 175, 240); outlined(G, String(f.hp), 191, 262, '#fff', '#140c18', 4) }
  if (gem) G.drawImage(gem, 88, 246)
  return { scene: cs, base: cb, mon: cm, plate: cp, badge: cg, back: ck }
}

/** the flat front, for the first moment and for people who prefer no motion */
export function flat(ly) { const [c, g] = sheet(); for (const k of ['scene', 'base', 'mon', 'plate', 'badge']) g.drawImage(ly[k], 0, 0); return c }

const EDGE = { a: [52, 44, 66], b: [176, 122, 60] }
/** y = 0 is the back of the card, y = L-1 is nearest to the viewer */
export function cardVolume(ly, set) {
  const px = Object.fromEntries(Object.entries(ly).map(([k, c]) => [k, c.getContext('2d').getImageData(0, 0, W, H).data]))
  const D = new Uint8Array(W * H * L * 4), row = W * H * 4, edge = EDGE[set]
  const put = (s, y, flip, one) => {
    for (let v = 0; v < H; v++) for (let x = 0; x < W; x++) {
      const i = (v * W + x) * 4; if (s[i + 3] < 128) continue
      const o = y * row + ((H - 1 - v) * W + (flip ? W - 1 - x : x)) * 4
      D[o] = one ? one[0] : s[i]; D[o + 1] = one ? one[1] : s[i + 1]; D[o + 2] = one ? one[2] : s[i + 2]; D[o + 3] = 255
    }
  }
  for (let y = 1; y < 5; y++) { put(px.scene, y, false, edge); put(px.back, y, true, edge) } // solid core
  put(px.back, 0, true); put(px.scene, 5); for (let y = 6; y < 9; y++) put(px.base, y); for (let y = 7; y < 11; y++) put(px.mon, y); put(px.plate, 9); put(px.plate, 10)
  const vol = (d) => R.decodeStripVolume({ width: W * H, height: L, data: d }, { w: W, l: L, h: H, name: 'card' })
  const behind = vol(D.slice()) // from behind, the badges do not stick out past the edge
  for (let y = 10; y < 13; y++) put(px.badge, y)
  return { front: vol(D), behind }
}

/** a renderer for one canvas: draw(volume, yaw, time) */
export function cardStage() {
  const stage = R.createStage(AW, AH), off = document.createElement('canvas'); off.width = AW; off.height = AH
  const og = off.getContext('2d'), im = og.createImageData(AW, AH), px = new Uint32Array(im.data.buffer), light = R.makeLight([-0.4, 0.6, 0.7])
  let lit = 1
  const shadeFn = (r, g, b) => R.packRgba(Math.min(255, r * lit), Math.min(255, g * lit), Math.min(255, b * lit))
  return {
    W: AW, H: AH, canvas: off,
    draw(vol, yaw, t, shine) {
      stage.clearFull(0)
      const M = R.rotAxis('z', yaw), V = Math.cos(yaw) < 0 ? vol.behind : vol.front, p = V.pivot; lit = .74 + .28 * Math.abs(Math.cos(yaw)) + .05 * Math.sin(yaw)
      R.drawVolumeInverse(stage, V, { M, bx: -(M[0] * p[0] + M[1] * p[1]), by: -(M[3] * p[0] + M[4] * p[1]), bz: 0, partId: 1 }, { originX: AW / 2, originY: AH - 16, squash: 0.14, lift: 1, light, shadeFn })
      px.set(stage.buf32)
      if (shine) { // a band of light crosses the border and the bright parts
        const at = ((t / 2600) % 1.7) * (AW + AH * .5) - 40, d = im.data
        for (let y = 0; y < AH; y++) { const x0 = Math.round(at - y * .5); for (let x = Math.max(0, x0); x < Math.min(AW, x0 + 24); x++) { const i = (y * AW + x) * 4; if (!d[i + 3]) continue; const mx = Math.max(d[i], d[i + 1], d[i + 2]); if (mx < 110) continue; const k = .5 * (1 - Math.abs(x - x0 - 12) / 12) * (mx / 255); d[i] += (255 - d[i]) * k; d[i + 1] += (255 - d[i + 1]) * k; d[i + 2] += (245 - d[i + 2]) * k } }
      }
      og.putImageData(im, 0, 0)
    },
  }
}
