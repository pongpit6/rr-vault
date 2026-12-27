/** A land that opens (moments.js, kind "land"): over the world map to its place, the fog bursts, then who lives there steps up as dark shapes, the boss last. */
import { useEffect, useRef } from 'react'
import { MAP_BY_ID, normalsOf, eliteOf, bossOf } from '../lib/farmData'
import { MH, MW, ROADS } from '../lib/worldLife'
import { actor, cover, img } from './arcade/paint'
import { sfx, rise } from '../lib/sfx'

export const BURST = 1.5, NEXT = 2.7, LAND_MS = 6400
const ease = (u) => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x) }
export default function LandReveal({ map, calm = false }) {
  const cv = useRef(null)
  useEffect(() => {
    const M = MAP_BY_ID[map] || MAP_BY_ID.meadow, n = normalsOf(M), who = [n[2], n[5], n[8], eliteOf(M)].filter(Boolean).map((x) => x.id), boss = bossOf(M).id, c = cv.current, g = c.getContext('2d'), [px, py] = (ROADS[map] || ROADS.meadow).at(-1); let raf = 0, t0 = performance.now(), done = {}, ready = false; const once = (k, fn) => { if (!done[k]) { done[k] = 1; if (!calm) fn() } }
    for (const id of ['world_map', `map_${map}`, 'am_mist']) img(id)
    const frame = (now) => {
      const d = Math.min(2, window.devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) { raf = requestAnimationFrame(frame); return } if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d) } g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingEnabled = false
      const wm = img('world_map'); if (!ready) { if (!wm && now - t0 < 1500) { raf = requestAnimationFrame(frame); return } ready = true; t0 = now } const t = calm ? 9 : (now - t0) / 1000, sc = Math.max(w / MW, h / MH)
      g.fillStyle = '#0b1220'; g.fillRect(0, 0, w, h)
      if (t < NEXT + 0.35 && wm) {
        const u = ease(t / 1.25), z = sc * (1 + u * 1.25), hw = w / 2 / z, hh = h / 2 / z, cx = Math.max(hw, Math.min(MW - hw, MW / 2 + (px - MW / 2) * u)), cy = Math.max(hh, Math.min(MH - hh, MH / 2 + (py - MH / 2) * u)), sh = t > BURST && t < BURST + 0.3 ? (Math.random() - 0.5) * 14 : 0; g.save(); g.translate(w / 2 + sh, h / 2 + sh); g.scale(z, z); g.translate(-cx, -cy); g.drawImage(wm, 0, 0, MW, MH)
        const b = Math.max(0, (t - BURST) / 0.8), mi = img('am_mist'); if (mi && b < 1) for (let i = 0; i < 22; i++) { const a = i * 2.4, r = (i % 6) * 26 + b * b * 560, q = 190 + (i % 5) * 34; g.globalAlpha = (1 - b) * 0.8; g.drawImage(mi, px + Math.cos(a) * r - q / 2 + Math.sin(t + i) * 8, py + Math.sin(a) * r * 0.7 - q / 2, q, q * 0.85) } g.globalAlpha = 1; g.restore()
        if (t > BURST) { once('b', () => { sfx('boom'); sfx('perfect') }); const u2 = (t - BURST) / 0.7; if (u2 < 1) { g.globalAlpha = (1 - u2) * 0.85; g.fillStyle = '#fff7cf'; g.beginPath(); g.arc(w / 2, h / 2, u2 * Math.max(w, h) * 0.6, 0, 7); g.lineWidth = 26 * (1 - u2); g.strokeStyle = '#fde047'; g.stroke(); if (u2 < 0.18) g.fill(); g.globalAlpha = 1 } } else { once('w', () => sfx('whoosh')); if (t > 1) once('r', () => sfx('rumble')) }
      }
      if (t > NEXT) {
        const a = Math.min(1, (t - NEXT) / 0.35), gy = h * 0.72, m = Math.min(1.5, Math.max(0.85, w / 460)); g.globalAlpha = a; cover(g, `map_${map}`, 0, 0, w, h, { ay: 0.75, dark: 0.18 }); const q = g.createLinearGradient(0, h * 0.5, 0, h); q.addColorStop(0, 'rgba(11,18,32,0)'); q.addColorStop(1, 'rgba(11,18,32,.88)'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.globalAlpha = 1
        const show = (id, x, y, z, at, isBoss) => { const u = (t - at) / 0.28; if (u <= 0) return; once(`m${id}`, () => (isBoss ? sfx('roar') : rise(3 + who.indexOf(id) * 3, 0.1))); const k = Math.min(1, u), lit = calm || t > at + (isBoss ? 1.3 : 1.15); actor(g, `mon:${id}`, x, y - Math.sin(k * Math.PI) * 16, z * (0.6 + k * 0.4), { t: t + z, face: x < w / 2 ? 1 : -1 }); if (!lit) for (let i = 0; i < 6; i++) actor(g, `mon:${id}`, x, y - Math.sin(k * Math.PI) * 16, z * (0.6 + k * 0.4), { t: t + z, face: x < w / 2 ? 1 : -1, tint: '#05070f', shadow: false }) }
        show(boss, w / 2, gy - 22 * m, 170 * m, NEXT + 1.35, true); const sp = Math.min(w * 0.23, 150 * m); who.forEach((id, i) => show(id, w / 2 + (i - 1.5) * sp + (i < 2 ? -1 : 1) * 14 * m, gy + 26 * m + (i % 2) * 12, 78 * m, NEXT + 0.35 + i * 0.2, false))
      }
      if (!calm) raf = requestAnimationFrame(frame); else raf = setTimeout(() => frame(performance.now()), 300)
    }
    raf = requestAnimationFrame(frame); return () => { cancelAnimationFrame(raf); clearTimeout(raf) }
  }, [map, calm])
  return <canvas ref={cv} className="mo-land" aria-hidden />
}
