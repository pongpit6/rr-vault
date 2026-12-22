/** One living tank on a canvas: fish swim, turn, school a little, chase food and come to a finger; decorations can be dragged in edit mode. */
import { useEffect, useRef } from 'react'
import { fishCanvas } from './art'
import { img } from '../arcade/paint'
import { DECOR, morphOf } from '../../lib/aqua'
import { FISH_LOOK } from '../../lib/aquaLook'
import { sfx } from '../../lib/sfx'

const WATER = { z0: ['#8fd3b0', '#2f7d6a', '#c8a873'], z1: ['#8ed8ec', '#2a7fa8', '#d9c9a0'], z2: ['#c8c070', '#5d6a2e', '#8d6b45'], z3: ['#9cdcf5', '#2b6fb8', '#e2c793'], z4: ['#bfe3f0', '#3f86a8', '#c9ced2'] }
export default function TankView({ zid, fish, decor, edit, onDecor, onFish, food = 0, calm }) {
  const cv = useRef(null), W = useRef({ f: {}, food: [], bub: [], hand: null, decor }), P = useRef({}); P.current = { fish, decor, edit, onDecor, onFish, calm }
  if (!W.current.drag) W.current.decor = decor
  useEffect(() => { if (!food) return; for (let i = 0; i < 14; i++) W.current.food.push({ x: 0.2 + Math.random() * 0.6, y: -0.02 - Math.random() * 0.12, v: 0.05 + Math.random() * 0.04 }) }, [food])
  useEffect(() => {
    const c = cv.current, g = c.getContext('2d'), S = W.current; let raf = 0, last = performance.now(), t = 0
    const loop = (now) => {
      raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000) * (P.current.calm ? 0.35 : 1); last = now; t += dt
      const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = r.width, h = r.height; if (!w) return; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d) }
      g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingEnabled = false; const C = WATER[zid] || WATER.z1, gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, C[0]); gr.addColorStop(1, C[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h)
      g.save(); g.globalAlpha = 0.13; g.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const x = w * (0.1 + i * 0.21) + Math.sin(t * 0.4 + i) * 20; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w * 0.07, 0); g.lineTo(x + w * 0.01, h); g.lineTo(x - w * 0.12, h); g.fill() } g.restore()
      const gy = h * 0.88; g.fillStyle = C[2]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 12) g.lineTo(x, gy + Math.sin(x * 0.02 + 1) * 6); g.lineTo(w, h); g.fill(); g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 40; i++) g.fillRect(((i * 79) % 100) * w * 0.01, gy + 8 + ((i * 13) % 100) * (h - gy) * 0.009, 4, 3)
      for (let i = 0; i < 7; i++) { const x = ((i * 157 + 40) % 100) * w * 0.01, n = 6 + (i % 4) * 2; for (let k = 0; k < n; k++) { g.fillStyle = k % 2 ? '#3f9b57' : '#2f7d46'; g.fillRect(x + Math.sin(t * 1.3 + k * 0.5 + i) * k * 0.9, gy + 8 - k * 9, 7, 10) } }
      const sz = Math.min(h * 0.34, w * 0.24, 150); for (const [i, q] of S.decor.entries()) { const im = img(DECOR[q.k]?.art); if (!im) continue; const x = w * q.x * 0.01, hh = sz * (im.naturalHeight > 40 ? 1.1 : 0.9), ww = (hh * im.naturalWidth) / im.naturalHeight; g.drawImage(im, x - ww / 2, gy + 12 - hh, ww, hh); if (P.current.edit) { g.strokeStyle = S.drag?.i === i ? '#fde047' : '#fff'; g.lineWidth = 2; g.setLineDash([5, 4]); g.strokeRect(x - ww / 2, gy + 12 - hh, ww, hh); g.setLineDash([]) } }
      // fish
      const L = P.current.fish; for (const u in S.f) if (!L.some((x) => x.u === u)) delete S.f[u]
      const unit = Math.min(w, h * 1.7)
      for (const [i, x] of L.entries()) {
        const f = S.f[x.u] || (S.f[x.u] = { x: 0.2 + ((i * 0.37) % 0.6), y: 0.25 + ((i * 0.23) % 0.45), vx: i % 2 ? 0.05 : -0.05, vy: 0, tx: Math.random(), ty: 0.3 + Math.random() * 0.4, tt: 0, ph: i * 1.7 }), look = FISH_LOOK[x.sp], m = morphOf(x)
        f.tt -= dt; const meal = S.food.filter((q) => q.y > 0).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y))[0]
        if (S.hand && t < S.hand.until) { f.tx = S.hand.x + Math.cos(i * 2.4) * 0.1; f.ty = S.hand.y + Math.sin(i * 2.4) * 0.09 } else if (meal) { f.tx = meal.x; f.ty = meal.y } else if (f.tt <= 0) { f.tt = 2 + Math.random() * 4; f.tx = 0.08 + Math.random() * 0.84; f.ty = (look.body === 'cat' || look.body === 'eel' ? 0.55 : 0.16) + Math.random() * (look.body === 'cat' ? 0.25 : 0.5) }
        const dx = f.tx - f.x, dy = f.ty - f.y, D = Math.hypot(dx, dy) || 1, sp = (meal || (S.hand && t < S.hand.until) ? 0.26 : 0.075) * (1.25 - look.size * 0.5); f.vx += ((dx / D) * sp - f.vx) * dt * 2; f.vy += ((dy / D) * sp * 0.7 - f.vy) * dt * 2; if (D > 0.03) { f.x += f.vx * dt; f.y += f.vy * dt } f.y = Math.max(0.08, Math.min(0.84, f.y)); f.x = Math.max(0.05, Math.min(0.95, f.x))
        if (meal && Math.hypot(meal.x - f.x, meal.y - f.y) < 0.05) { S.food.splice(S.food.indexOf(meal), 1); f.eat = 0.4; S.bub.push({ x: f.x, y: f.y, heart: true, t: 0 }) } f.eat = Math.max(0, (f.eat || 0) - dt)
        if (Math.abs(f.vx) > 0.012) f.face = f.vx > 0 ? -1 : 1; f.turn = (f.turn ?? f.face ?? 1) + ((f.face ?? 1) - (f.turn ?? 1)) * Math.min(1, dt * 7)
        const im = fishCanvas(x.sp, m), fw = unit * (0.13 + look.size * 0.13) * (f.eat ? 1.12 : 1), fh = (fw * im.height) / im.width, X = f.x * w, Y = f.y * h + Math.sin(t * 2 + f.ph) * 3; f.box = [X, Y, fw, fh]
        g.save(); g.translate(X, Y); g.rotate(Math.max(-0.35, Math.min(0.35, f.vy * 4)) * (f.vx > 0 ? 1 : -1)); g.scale((Math.abs(f.turn) < 0.15 ? 0.15 * Math.sign(f.turn || 1) : f.turn), 1); if (m.p === 'glow') { g.shadowColor = '#a5f3fc'; g.shadowBlur = 12 } const cut = Math.round(im.width * 0.62), wag = Math.sin(t * (5 + Math.abs(f.vx) * 60) + f.ph)
        g.drawImage(im, 0, 0, cut, im.height, -fw / 2, -fh / 2, (fw * cut) / im.width, fh); g.save(); g.translate(-fw / 2 + (fw * cut) / im.width, 0); g.scale(0.88 + 0.16 * wag, 1); g.drawImage(im, cut, 0, im.width - cut, im.height, 0, -fh / 2, (fw * (im.width - cut)) / im.width, fh); g.restore(); g.restore()
      }
      for (const q of S.food) { q.y += q.v * dt; q.x += Math.sin(t * 3 + q.v * 99) * 0.0006; g.fillStyle = '#b45309'; g.fillRect(q.x * w - 3, q.y * h - 3, 6, 6) } S.food = S.food.filter((q) => q.y < 0.88)
      if (Math.random() < dt * 1.6) S.bub.push({ x: 0.08 + Math.random() * 0.84, y: 0.86, t: 0 }); for (const b of S.bub) { b.t += dt; b.y -= dt * 0.13; if (b.heart) { g.globalAlpha = Math.max(0, 1 - b.t); g.fillStyle = '#fb7185'; const X = b.x * w, Y = b.y * h - 20; g.fillRect(X - 6, Y - 4, 5, 5); g.fillRect(X + 1, Y - 4, 5, 5); g.fillRect(X - 6, Y, 12, 4); g.fillRect(X - 3, Y + 4, 6, 3); g.globalAlpha = 1 } else { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.5; g.beginPath(); g.arc(b.x * w + Math.sin(b.t * 4) * 4, b.y * h, 3 + (b.x * 10) % 3, 0, 7); g.stroke() } } S.bub = S.bub.filter((b) => b.y > 0.02 && (!b.heart || b.t < 1))
      g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 14; i++) g.fillRect(((i * 71 + t * 16) % (w + 60)) - 30, 3 + (i % 3) * 3, 30, 2)
    }
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf)
  }, [zid])
  const at = (e) => { const r = cv.current.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, w: r.width, h: r.height } }
  return <canvas ref={cv} className="aq-tank" data-testid="aq-tank" data-n={fish.length}
    onPointerDown={(e) => {
      const p = at(e), S = W.current; e.currentTarget.setPointerCapture?.(e.pointerId)
      if (edit) { let best = -1, bd = 0.09; S.decor.forEach((d, i) => { const q = Math.abs(d.x / 100 - p.x); if (q < bd) { bd = q; best = i } }); if (best >= 0) { S.drag = { i: best }; S.decor = S.decor.map((d) => ({ ...d })) } return }
      const hit = fish.find((x) => { const b = S.f[x.u]?.box; return b && Math.abs(b[0] - p.x * p.w) < b[2] * 0.55 && Math.abs(b[1] - p.y * p.h) < Math.max(16, b[3] * 0.6) }); if (hit) { onFish?.(hit); sfx('tap'); return }
      S.hand = { x: p.x, y: p.y, until: 1e9 }; sfx('plop')
    }}
    onPointerMove={(e) => { const p = at(e), S = W.current; if (S.drag) S.decor[S.drag.i].x = Math.max(4, Math.min(96, p.x * 100)); else if (S.hand && S.hand.until === 1e9) { S.hand.x = p.x; S.hand.y = p.y } }}
    onPointerUp={() => { const S = W.current; if (S.drag) { S.drag = null; onDecor?.(S.decor.map((d) => ({ k: d.k, x: Math.round(d.x) }))) } if (S.hand) S.hand = null }} onPointerCancel={() => { W.current.drag = null; W.current.hand = null }} />
}
