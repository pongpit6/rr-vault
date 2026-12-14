/**
 * ระดับเมือง (Land L1–L5): painted PixelLab town backdrops (400×160, morning/day/evening/night) with moving parts.
 * Layers: backdrop → clouds / airships (sky only) → foreground cut-out (non-sky pixels, so clouds pass behind towers and trees)
 * → swaying edge trees + fluttering flags (1 px warps of the painted art) → windmill → canal shimmer → lamp glow.
 * Coordinates are backdrop pixels; the caller scales ×2.
 */
import { still } from './BattleScene'
import { bkkHour } from '../lib/bkkDate'

export const LW = 400, LH = 160, STREET = 124
const TREES_A = [[0, 0, 100, 60], [318, 22, 82, 44]], TREES_B = [[0, 0, 100, 60], [362, 22, 38, 44]]
/** per-level moving parts (positions read off the painted art) */
export const LAND_FX = {
  1: { lamps: [[55, 94]], trees: TREES_A },
  2: { lamps: [[55, 93]], trees: TREES_A, mill: { clip: 160 } },
  3: { lamps: [[58, 103], [167, 100], [221, 100], [257, 104]], trees: TREES_A, mill: { clip: 78 },
    flags: [[150, 55, 13, 7], [239, 55, 13, 7], [257, 63, 11, 7], [129, 64, 11, 6], [337, 64, 13, 6], [35, 66, 13, 7]] },
  4: { lamps: [[30, 90], [136, 90], [167, 100], [221, 100], [254, 90], [387, 90]], trees: TREES_B, mill: { clip: 78 }, water: 4,
    flags: [[298, 1, 11, 7], [372, 22, 8, 7], [248, 29, 8, 6], [343, 33, 8, 5], [136, 52, 13, 8], [150, 56, 12, 7], [239, 55, 13, 7], [129, 63, 10, 7], [337, 63, 13, 6], [35, 65, 13, 8]] },
  5: { lamps: [[167, 100], [221, 100]], crystals: [[30, 88], [136, 88], [255, 88], [388, 88]], trees: TREES_B, mill: { clip: 78 }, water: 5, airships: true,
    flags: [[298, 1, 11, 7], [135, 51, 14, 8], [150, 56, 11, 8], [239, 56, 13, 7], [129, 63, 8, 6], [337, 63, 13, 8], [35, 65, 13, 7]] },
}
const WATER_RAW = {"4": "197,112 198,112 193,114 194,114 196,114 197,114 198,114 199,114 200,114 201,114 192,115 193,115 194,115 195,115 196,115 197,115 198,115 199,115 200,115 201,115 202,115 203,115 204,115 193,116 194,116 195,116 196,116 197,116 198,116 199,116 200,116 201,116 202,116 203,116 194,117 195,117 196,117 197,117 198,117 199,117 200,117 202,117 196,118 197,118 198,118 199,118 200,118 201,118 192,119 193,119 194,119 195,119 196,119 197,119 198,119 199,119 200,119 201,119 202,119 203,119 204,119 193,120 194,120 195,120 196,120 197,120 198,120 199,120 200,120 201,120 202,120 190,121 192,121 193,121 194,121 195,121 196,121 197,121 198,121 199,121 200,121 201,121 202,121 204,121 207,121 193,122 194,122 195,122 196,122 197,122 198,122 199,122 200,122 201,122 202,122 203,122", "5": "167,108 178,108 212,108 221,108 167,109 178,109 179,109 212,109 221,109 167,110 178,110 212,110 221,110 167,111 197,111 198,111 221,111 167,112 195,112 196,112 197,112 198,112 199,112 200,112 201,112 167,113 193,113 194,113 195,113 196,113 197,113 198,113 199,113 200,113 201,113 215,113 221,113 192,114 193,114 194,114 195,114 196,114 197,114 198,114 199,114 200,114 201,114 202,114 203,114 192,115 193,115 194,115 195,115 196,115 197,115 198,115 199,115 200,115 201,115 202,115 203,115 195,116 196,116 197,116 198,116 199,116 200,116 201,116 202,116 190,117 191,117 192,117 193,117 194,117 195,117 196,117 197,117 198,117 199,117 200,117 201,117 202,117 203,117 204,117 190,118 191,118 192,118 193,118 194,118 195,118 196,118 197,118 198,118 199,118 200,118 201,118 202,118 203,118 204,118 167,119 168,119 187,119 188,119 189,119 190,119 191,119 192,119 193,119 194,119 195,119 196,119 197,119 198,119 199,119 200,119 201,119 202,119 203,119 204,119 205,119 207,119 208,119 221,119 185,120 186,120 187,120 188,120 189,120 190,120 191,120 192,120 193,120 194,120 195,120 196,120 197,120 198,120 199,120 200,120 201,120 202,120 203,120 204,120 205,120 206,120 207,120 208,120 209,120 180,121 184,121 185,121 186,121 187,121 188,121 189,121 190,121 191,121 192,121 193,121 194,121 195,121 196,121 197,121 198,121 199,121 200,121 201,121 202,121 203,121 204,121 205,121 206,121 207,121 208,121 209,121 210,121 211,121 191,122 192,122 193,122 194,122 195,122 196,122 197,122 198,122 199,122"}
const WATER = Object.fromEntries(Object.entries(WATER_RAW).map(([k, s]) => [k, s.split(' ').map((p) => p.split(',').map(Number))]))

export const landTod = (o = {}) => (o.dark ? 'night' : (() => { const h = o.hour ?? bkkHour(); return h >= 19 || h < 5 ? 'night' : h < 10 ? 'morning' : h < 17 ? 'day' : 'evening' })())

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g] }
/** backdrop minus its sky: drawn over clouds so they pass behind buildings */
const fgCache = {}
function cutout(L, tod) {
  const key = `${L}_${tod}`
  if (fgCache[key]) return fgCache[key]
  const bg = still(`land${L}_${tod}`), sky = still(`land${L}_${tod}_sky`)
  if (!bg || !sky) return null
  const [c, g] = mk(LW, LH)
  g.drawImage(bg, 0, 0); g.globalCompositeOperation = 'destination-out'; g.drawImage(sky, 0, 0)
  return (fgCache[key] = c)
}
/** sprites tinted to the time of day (canvas filters are not on every phone) */
const TINT = { morning: 'rgba(255,190,140,.14)', day: null, evening: 'rgba(255,120,50,.28)', night: 'rgba(15,25,70,.58)', grey: 'rgba(100,116,139,.5)', storm: 'rgba(30,41,59,.62)', greynight: 'rgba(15,23,42,.7)' }
const tintCache = {}
function tinted(name, tod) {
  const im = still(name); if (!im) return null
  if (!TINT[tod]) return im
  const key = `${name}_${tod}`
  if (tintCache[key]) return tintCache[key]
  const [c, g] = mk(im.width, im.height)
  g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = TINT[tod]; g.fillRect(0, 0, im.width, im.height)
  return (tintCache[key] = c)
}

/** draw the backdrop and its moving parts. Returns false until the art has loaded. */
export function drawLandBack(g, L, now, { tod = 'day', weather = null, mood = null } = {}) {
  const bg = still(`land${L}_${tod}`)
  if (!bg) return false
  const t = now / 1000, FX = LAND_FX[L] || LAND_FX[1]
  g.drawImage(bg, 0, 0, LW, LH)
  // sky: drifting clouds (the weather layer brings its own deck in rain), airships over the crystal city
  const sky = []
  // fair weather: three light clouds; cloudy / rain / storm / gloom: a heavier grey deck of the same sprites
  const heavy = weather === 'storm' || mood === 'gloom' ? 7 : weather === 'rain' ? 6 : weather === 'cloud' || mood === 'cloudy' ? 5 : 0
  const CL = [['land_cloud_a', 7, 4, 0], ['land_cloud_b', 4.5, 20, 170], ['land_cloud_c', 3, 10, 330], ['land_cloud_a', 5.5, 14, 250], ['land_cloud_c', 6.5, 0, 90], ['land_cloud_b', 3.8, 26, 40], ['land_cloud_a', 4.2, 30, 400]]
  const ct = heavy ? (tod === 'night' ? 'greynight' : weather === 'storm' || mood === 'gloom' ? 'storm' : 'grey') : tod
  CL.slice(0, heavy || 3).forEach(([n, sp, y, o]) => sky.push([n, ((t * sp + o) % (LW + 90)) - 80, y + Math.sin(t / 3 + o) * 1, heavy ? 1 : 0.8, false, ct]))
  if (FX.airships) {
    sky.push(['land_airship_big', ((t * 5 + 60) % (LW + 110)) - 90, 8 + Math.sin(t / 2) * 1.5, 0.7, false, tod]) // nose points right: flies right
    sky.push(['land_airship_small', LW + 40 - ((t * 8 + 200) % (LW + 90)), 30 + Math.sin(t / 1.6 + 1) * 1.5, 0.6, true, tod]) // mirrored: flies left nose first
  }
  for (const [n, x, y, k, flip, tk] of sky) {
    const im = tinted(n, tk); if (!im) continue
    g.save(); g.globalAlpha = n.includes('cloud') && tod === 'night' && !heavy ? 0.45 : 1
    g.translate(Math.round(x), Math.round(y)); if (flip) { g.translate(im.width * k, 0); g.scale(-1, 1) }
    g.drawImage(im, 0, 0, im.width * k, im.height * k); g.restore()
  }
  // foreground cut-out, minus the boxes that sway / flutter (they are redrawn shifted below)
  const fg = cutout(L, tod)
  const flags = tod === 'night' ? [] : FX.flags || []
  if (fg) {
    g.save(); g.beginPath(); g.rect(0, 0, LW, LH)
    for (const [x, y, w, h] of [...FX.trees, ...flags]) g.rect(x + w, y, -w, h) // reversed: holes
    g.clip('evenodd'); g.drawImage(fg, 0, 0); g.restore()
    // edge trees: the top rows sway a pixel in the wind
    for (const [x0, y0, w, h] of FX.trees) for (let y = y0; y < y0 + h; y++) {
      const off = Math.round(Math.sin(t * 1.1 + y * 0.09 + x0) * ((y0 + h - y) / h) * 1.4)
      g.drawImage(fg, x0, y, w, 1, x0 + off, y, w, 1)
    }
    // flags: each column bobs, more toward the free end
    for (const [x0, y0, w, h] of flags) for (let i = 0; i < w; i++) {
      const off = Math.round(Math.sin(t * 7 - i * 0.8 + x0) * Math.min(1, i / 4))
      g.drawImage(fg, x0 + i, y0, 1, h, x0 + i, y0 + off, 1, h)
    }
  }
  // windmill (sails turn), standing behind the town wall
  if (FX.mill) {
    const tw = tinted('land_mill_tower', tod), sl = tinted('land_mill_sails', tod)
    g.save(); g.beginPath(); g.rect(0, 0, LW, FX.mill.clip); g.clip()
    if (tw) g.drawImage(tw, 183 - 12.8, 79 - 29.6, 25.6, 32)
    if (sl) { g.translate(183, 54); g.rotate(t * 0.9); g.drawImage(sl, -20, -20, 40, 40) }
    g.restore()
  }
  // canal shimmer
  const wp = WATER[FX.water]
  if (wp) for (const [x, y] of wp) {
    const s = Math.sin(t * 2.4 + x * 0.55 + y * 1.7)
    if (s > 0.86) { g.fillStyle = `rgba(255,255,255,${tod === 'night' ? 0.35 : 0.7})`; g.fillRect(x, y, s > 0.95 ? 2 : 1, 1) }
  }
  // lamps glow in the evening and at night; the crystal lamps pulse all day
  const glow = (x, y, r, rgb, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2) }
  g.save(); g.globalCompositeOperation = 'lighter'
  if (tod === 'evening' || tod === 'night') (FX.lamps || []).forEach(([x, y], i) => glow(x, y, 11, '255,190,90', (tod === 'night' ? 0.5 : 0.3) + Math.sin(t * 5 + i * 2.1) * 0.06))
  ;(FX.crystals || []).forEach(([x, y], i) => glow(x, y, 12, '120,220,255', (tod === 'night' || tod === 'evening' ? 0.5 : 0.22) + Math.sin(t * 2 + i) * 0.12))
  g.restore()
  return true
}
