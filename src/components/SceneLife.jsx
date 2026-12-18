/**
 * Scene life for the activity boards (juice round 5): a light layer over the backdrop so the place feels alive —
 * dust in sun shafts, pollen, falling leaves and petals, butterflies, fireflies, rising embers, wind streaks.
 * Drawn on one canvas behind the characters; nothing here is clickable or changes the game.
 * Off with the motion setting (speed 0) or reduced motion.
 */
import { useEffect, useRef } from 'react'
import { motionOn } from '../lib/juice'

/* per board: [kind, count per 100k px², options]; rays = light shafts over the backdrop, night = darker tint */
export const LIFE = {
  siege: { rays: false, mix: [['ember', 3.5], ['streak', 1.2], ['mote', 1.5, { color: '#fed7aa' }]] },
  boss: { rays: true, mix: [['mote', 2.5], ['leaf', 1.2], ['ember', 1, { color: '#fca5a5' }]] },
  tourney: { rays: true, mix: [['mote', 3], ['petal', 1], ['streak', 0.5]] },
  garden: { rays: true, mix: [['mote', 3, { color: '#fef9c3' }], ['butterfly', 0.5], ['petal', 1.4], ['leaf', 0.8]] },
  craft: { rays: true, mix: [['mote', 5, { color: '#fde68a' }], ['ember', 1.2, { from: 'anvil' }]] },
  trail: { rays: false, mix: [['mote', 2], ['leaf', 1], ['streak', 0.8]] },
  cp: { rays: false, mix: [['mote', 3, { color: '#c4b5fd' }], ['firefly', 1.2, { color: '#a5f3fc' }]] },
  merchant: { rays: true, mix: [['mote', 3.5], ['petal', 0.5]] },
  board: { rays: true, mix: [['mote', 4], ['leaf', 0.6]] },
  fish: { rays: true, mix: [['mote', 2, { color: '#e0f2fe' }], ['firefly', 0.6, { color: '#fef08a' }], ['butterfly', 0.25]] },
  duel: { rays: false, mix: [['mote', 3, { color: '#a5f3fc' }], ['firefly', 1, { color: '#e9d5ff' }]] },
}
const rnd = (a, b) => a + Math.random() * (b - a)
const glowCache = {}
function dot(color) {
  if (glowCache[color]) return glowCache[color]
  const c = document.createElement('canvas'); c.width = c.height = 16
  const x = c.getContext('2d'), g = x.createRadialGradient(8, 8, 0, 8, 8, 8)
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, color); g.addColorStop(1, color + '00'); x.fillStyle = g; x.fillRect(0, 0, 16, 16)
  return (glowCache[color] = c)
}
function make(kind, W, H, o = {}, fresh = false) {
  const p = { kind, t: rnd(0, 10000), seed: Math.random() }
  if (kind === 'mote') Object.assign(p, { x: rnd(0, W), y: rnd(0, H * 0.85), vx: rnd(-6, 6), vy: rnd(-5, 3), r: rnd(1.2, 2.6), color: o.color || '#fff7d6' })
  if (kind === 'ember') { const ax = o.from === 'anvil' ? W * rnd(0.38, 0.58) : rnd(0, W); Object.assign(p, { x: ax, y: fresh ? rnd(H * 0.3, H) : H + rnd(0, 20), vx: rnd(-8, 8), vy: rnd(-45, -18), r: rnd(1.2, 2.4), color: o.color || '#fb923c', life: rnd(3, 7) }) }
  if (kind === 'leaf' || kind === 'petal') Object.assign(p, { x: rnd(-20, W), y: fresh ? rnd(0, H) : rnd(-30, -5), vx: rnd(10, 28), vy: rnd(14, 30), rot: rnd(0, 6), vr: rnd(-2, 2), size: kind === 'leaf' ? rnd(3, 5) : rnd(2, 3.5),
    color: kind === 'leaf' ? ['#65a30d', '#84cc16', '#ca8a04', '#a16207'][Math.floor(rnd(0, 4))] : ['#fbcfe8', '#f9a8d4', '#fff1f2'][Math.floor(rnd(0, 3))] })
  if (kind === 'streak') Object.assign(p, { x: fresh ? rnd(0, W) : -80, y: rnd(H * 0.1, H * 0.85), vx: rnd(260, 420), len: rnd(30, 80) })
  if (kind === 'firefly') Object.assign(p, { x: rnd(0, W), y: rnd(H * 0.3, H * 0.95), vx: rnd(-10, 10), vy: rnd(-8, 8), color: o.color || '#d9f99d' })
  if (kind === 'butterfly') Object.assign(p, { x: rnd(0, W), y: rnd(H * 0.35, H * 0.85), hx: rnd(0, W), hy: rnd(H * 0.35, H * 0.85), color: ['#fde047', '#f9a8d4', '#93c5fd', '#fdba74'][Math.floor(rnd(0, 4))] })
  return p
}

export default function SceneLife({ id }) {
  const cv = useRef(null)
  const cfg = LIFE[id]
  useEffect(() => {
    if (!cfg) return
    const c = cv.current, g = c.getContext('2d')
    let W = 0, H = 0, parts = [], raf = 0, last = performance.now(), alive = true
    const fill = () => {
      parts = []
      for (const [k, d, o] of cfg.mix) { const n = Math.max(1, Math.round((W * H / 100000) * d)); for (let i = 0; i < n; i++) { const p = make(k, W, H, o, true); p.o = o; parts.push(p) } }
    }
    const size = () => { const r = c.parentElement.getBoundingClientRect(); W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height)); c.width = W; c.height = H; fill() }
    const ro = new ResizeObserver(size); ro.observe(c.parentElement); size()
    const loop = (now) => {
      if (!alive) return
      const m = motionOn(), dt = Math.max(0, Math.min(50, now - last)) / 1000; last = now
      g.clearRect(0, 0, W, H)
      if (m.full) {
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i]; p.t += dt * 1000
          if (p.kind === 'mote') {
            p.x += (p.vx + Math.sin(p.t / 1700 + p.seed * 9) * 6) * dt; p.y += (p.vy + Math.cos(p.t / 2100 + p.seed * 5) * 4) * dt
            if (p.x < -10) p.x = W + 10; if (p.x > W + 10) p.x = -10; if (p.y < -10) p.y = H * 0.85; if (p.y > H) p.y = 0
            const a = 0.35 + 0.45 * Math.max(0, Math.sin(p.t / 900 + p.seed * 20)), r = p.r * 3
            g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(dot(p.color), p.x - r, p.y - r, r * 2, r * 2)
          } else if (p.kind === 'ember') {
            p.x += (p.vx + Math.sin(p.t / 400 + p.seed * 7) * 14) * dt; p.y += p.vy * dt; p.life -= dt
            const a = Math.max(0, Math.min(1, p.life / 2)) * (0.6 + 0.4 * Math.sin(p.t / 120))
            g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; const r = p.r * 3; g.drawImage(dot(p.color), p.x - r, p.y - r, r * 2, r * 2)
            if (p.life <= 0 || p.y < -10) parts[i] = Object.assign(make('ember', W, H, p.o), { o: p.o })
          } else if (p.kind === 'leaf' || p.kind === 'petal') {
            p.x += (p.vx + Math.sin(p.t / 600 + p.seed * 9) * 18) * dt; p.y += p.vy * dt; p.rot += p.vr * dt
            g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.9
            g.save(); g.translate(Math.round(p.x), Math.round(p.y)); g.rotate(p.rot); g.scale(1, Math.abs(Math.sin(p.t / 300 + p.seed * 4)) * 0.8 + 0.2)
            g.fillStyle = p.color; g.fillRect(-p.size, -p.size / 2, p.size * 2, p.size); g.restore()
            if (p.y > H + 10 || p.x > W + 20) parts[i] = Object.assign(make(p.kind, W, H, p.o), { o: p.o })
          } else if (p.kind === 'streak') {
            p.x += p.vx * dt
            g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.18; g.strokeStyle = '#ffffff'; g.lineWidth = 1.2
            g.beginPath(); g.moveTo(p.x - p.len, p.y + Math.sin(p.t / 300) * 2); g.lineTo(p.x, p.y); g.stroke()
            if (p.x - p.len > W) parts[i] = Object.assign(make('streak', W, H, p.o), { o: p.o, x: -80 - rnd(0, W) })
          } else if (p.kind === 'firefly') {
            p.x += (p.vx + Math.sin(p.t / 900 + p.seed * 9) * 12) * dt; p.y += (p.vy + Math.cos(p.t / 1100 + p.seed * 3) * 10) * dt
            if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < H * 0.2 || p.y > H) p.vy *= -1
            const a = Math.max(0, Math.sin(p.t / 700 + p.seed * 30)) ** 2
            g.globalCompositeOperation = 'lighter'; g.globalAlpha = a; g.drawImage(dot(p.color), p.x - 7, p.y - 7, 14, 14)
          } else if (p.kind === 'butterfly') {
            const dx = p.hx - p.x, dy = p.hy - p.y
            if (Math.hypot(dx, dy) < 12) { p.hx = rnd(0, W); p.hy = rnd(H * 0.3, H * 0.85) }
            p.x += (dx / (Math.hypot(dx, dy) || 1)) * 34 * dt; p.y += (dy / (Math.hypot(dx, dy) || 1)) * 34 * dt + Math.sin(p.t / 140) * 0.6
            const f = Math.abs(Math.sin(p.t / 70)) * 4 + 1
            g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.95; g.fillStyle = p.color
            g.fillRect(Math.round(p.x - f - 1), Math.round(p.y - 2), Math.round(f), 3); g.fillRect(Math.round(p.x + 1), Math.round(p.y - 2), Math.round(f), 3)
            g.fillStyle = '#1f2937'; g.fillRect(Math.round(p.x) - 1, Math.round(p.y - 2), 2, 4)
          }
        }
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect() }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!cfg) return null
  return (<>
    {cfg.rays && <div className="scene-rays" aria-hidden />}
    <canvas ref={cv} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden data-testid="scene-life" />
  </>)
}
