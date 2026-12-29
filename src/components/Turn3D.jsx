/* A thing that was just opened, standing there as a solid: drag it round, or let it be. Lists, grids and hands stay flat pictures.
   src = a picture · px = an icon of the atlas · strip = { n, f } one frame of a strip · box = a part of the picture. The flat picture shows until the solid is ready, and stays when it fails. */
import { useEffect, useRef, useState } from 'react'
import { atlasCell } from './px'
import { motionOn } from '../lib/juice'

const cache = new Map() // the last few solids
const load = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src })
async function build({ src, px, strip, box: part, kind }) {
  const key = `${src || px}|${strip?.f ?? ''}|${part ? `${part.x},${part.y}` : ''}|${kind}`; if (cache.has(key)) return cache.get(key)
  const m = await import('../lib/turn3d'), cell = px ? atlasCell(px) : null, im = await load(cell ? cell.src : src), box = cell?.box || part || (strip ? { x: (strip.f || 0) * (im.naturalWidth / strip.n), y: 0, w: im.naturalWidth / strip.n, h: im.naturalHeight } : null), c = m.cropOf(im, box); if (!c) throw new Error('empty')
  const it = { m, o: m.solidOf(c, kind) }; cache.set(key, it); if (cache.size > 10) cache.delete(cache.keys().next().value); return it
}
export default function Turn3D({ src, px, strip, box = null, kind = 'soft', size = 104, color = '#fde047', name = '', back = null, testid = 'turn3d', plain = false, free = true }) {
  const ref = useRef(null), [ok, setOk] = useState(false), key = `${src || px}|${strip?.f ?? ''}|${box ? `${box.x},${box.y}` : ''}|${kind}|${size}`
  useEffect(() => {
    const cv = ref.current; if (!cv) return; let live = true, raf = 0, it = null, yaw = 0, spin = 0, goal = null, drag = null, t0 = 0, last = 0, seen = true, drawn = null; const calm = !motionOn().full, R = Math.min(3, window.devicePixelRatio || 1); cv.width = cv.height = Math.round(size * R); setOk(false); const g = cv.getContext('2d')
    const put = (y) => { const o = it.o, W = cv.width, foot = W * 0.93, S = Math.min((W * 0.8) / o.h, (W * 0.86) / Math.max(o.w, o.D * 2)), lift = plain ? 0 : W * 0.02; g.clearRect(0, 0, W, W); if (!plain) { g.fillStyle = 'rgba(0,0,0,.3)'; const r = (Math.abs(Math.cos(y)) * o.w + Math.abs(Math.sin(y)) * o.D * 2) * S * 0.46; g.beginPath(); g.ellipse(W / 2, foot, r, W * 0.035, 0, 0, 7); g.fill() } it.m.drawSolid(g, o, y, W / 2, foot - lift - (o.h * S) / 2, S)
      // one band of light runs over it as it turns
      const f = ((y / Math.PI) % 1 + 1) % 1; if (f > 0.02 && f < 0.98) { g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.2; g.fillStyle = '#fff'; g.translate(f * W * 1.5 - W * 0.25, 0); g.transform(1, 0, -0.35, 1, 0, 0); g.fillRect(0, 0, W * 0.12, W * 1.1); g.restore() } cv.dataset.yaw = y.toFixed(2) }
    const tick = (now) => { raf = requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!it || !seen || document.hidden) return; let y
      if (!t0) t0 = now; const a = (now - t0) / 1000
      if (!calm && !drag && !spin && goal == null && a < 1.15) { const u = a / 1.15; y = (1 - (1 - (1 - u) ** 3)) * -Math.PI * 2; yaw = 0 } // it comes in with one turn
      else { if (goal != null) { yaw += (goal - yaw) * Math.min(1, dt * 8); if (Math.abs(goal - yaw) < 0.004) { yaw = goal; goal = null } } else if (!drag && spin) { yaw += spin * dt; spin *= Math.exp(-dt * 1.5); if (Math.abs(spin) < 0.5) { spin = 0; goal = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2 } } y = yaw + (calm || drag || spin || goal != null ? 0 : Math.sin(a * 0.9) * 0.42) }
      if (drawn != null && Math.abs(drawn - y) < 0.004) return; drawn = y; put(y) }
    build({ src, px, strip, box, kind }).then((r) => { if (!live) return; it = r; put(0); setOk(true); raf = requestAnimationFrame(tick) }).catch(() => {})
    const down = (e) => { drag = { x: e.clientX, y: yaw, t: e.timeStamp, v: 0, lx: e.clientX }; goal = null; spin = 0; t0 = t0 || 1; try { cv.setPointerCapture(e.pointerId) } catch { /* old browser */ } }, move = (e) => { if (!drag) return; const n = drag.y + ((e.clientX - drag.x) * 3.2) / size; drag.v = (n - yaw) / Math.max(0.008, (e.timeStamp - drag.t) / 1000); drag.t = e.timeStamp; yaw = n }
    const up = () => { if (!drag) return; const v = drag.v; drag = null; t0 = performance.now() - 2000; if (Math.abs(v) > 2 && !calm) spin = Math.max(-13, Math.min(13, v)); else goal = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2 }
    const keyd = (e) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); spin = 0; goal = (goal ?? yaw) + (e.key === 'ArrowLeft' ? -1 : 1) * (Math.PI / 4); t0 = t0 || 1 }
    if (free) cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('keydown', keyd); const io = new IntersectionObserver((e) => { seen = e[0].isIntersecting }); io.observe(cv)
    return () => { live = false; cancelAnimationFrame(raf); io.disconnect(); cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); cv.removeEventListener('keydown', keyd) }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return <span className={`t3 ${plain ? 't3-plain' : ''}`} style={{ width: size, height: size, '--t3': color }}>{!ok && back}<canvas ref={ref} tabIndex={free ? 0 : -1} role="img" aria-hidden={free ? undefined : true} aria-label={free ? `${name || 'ของชิ้นนี้'} ลากซ้ายขวาเพื่อหมุนดู` : undefined} data-testid={testid} data-ready={ok ? 1 : 0} style={{ width: size, height: size, opacity: ok ? 1 : 0, pointerEvents: free ? undefined : 'none' }} /></span>
}
/** how deep a piece of equipment is, by its kind */
export const eqDepth = (b) => { const k = String(b).split('_').pop(); return ['sword', 'bow', 'staff2', 'staff1', 'acc'].includes(k) ? 'thin' : 'soft' }
