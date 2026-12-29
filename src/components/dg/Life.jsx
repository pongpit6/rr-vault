/**
 * What lives on a map besides the actors (owner 24 Dec 2026: it must feel like a game): shadows of clouds, falling
 * leaves, butterflies, gulls over the sea, fireflies in the dark, snow in the north (thick while the storm lasts). Pixel dots on one canvas over the land, nothing to touch.
 * The map's own loop calls api.current(t, dt, camera) every frame.
 */
import { useEffect, useRef } from 'react'
import { motionOn } from '../../lib/juice'

const WING = ['#fde047', '#f9a8d4', '#93c5fd', '#fdba74']
let puff = null
/** one soft shadow of a cloud, made of blocks */
function cloud() {
  if (puff) return puff
  puff = document.createElement('canvas'); puff.width = 60; puff.height = 30; const x = puff.getContext('2d'); x.fillStyle = '#000'
  for (let j = 0; j < 30; j++) for (let i = 0; i < 60; i++) { const d = Math.min(Math.hypot((i - 20) / 18, (j - 17) / 11), Math.hypot((i - 38) / 20, (j - 14) / 13)); if (d < 1) { x.globalAlpha = d > 0.82 ? 0.45 : 1; x.fillRect(i, j, 1, 1) } }
  return puff
}
export default function Life({ m, size, night, api, storm, lanes = null }) {
  const cv = useRef(null), W0 = useRef(null); W0.current = lanes
  useEffect(() => {
    const c = cv.current, g = c.getContext('2d'), rnd = (a, b) => a + Math.random() * (b - a), sea = m.set === 'sand', snow = m.set === 'snow', dark = m.dark || m.dim || night, open = !m.dark && !m.dim && !['works', 'glass', 'train'].includes(m.set), mk = (n, f) => Array.from({ length: n }, (_, i) => f(i))
    const clouds = open && !night ? mk(3, (i) => ({ x: rnd(0, m.px), y: (i + 0.5) * m.py / 3, v: rnd(9, 15), k: rnd(5, 8) })) : []
    const inside = ['works', 'glass', 'train'].includes(m.set), then = m.twin && !m.high, flies = m.set !== 'roof' && !inside && (!m.twin || then) && !sea && !snow && open && !night ? mk(6, (i) => ({ x: rnd(80, m.px - 80), y: rnd(80, m.py - 80), a: rnd(0, 6), c: WING[i % 4], p: rnd(0, 9) })) : []
    const roof = m.set === 'roof', leaves = !roof && !inside && !sea && !snow && m.id !== 'tunnel' && !m.dark ? mk(then ? 26 : 9, () => ({ x: rnd(0, m.px), y: rnd(0, m.py), h: rnd(20, 150), p: rnd(0, 9), c: then ? ['#f9a8d4', '#fbcfe8', '#ffffff'][Math.floor(Math.random() * 3)] : m.twin ? ['#a8a29e', '#78716c'][Math.floor(Math.random() * 2)] : m.set === 'deep' ? '#5eead4' : ['#a3e635', '#65a30d', '#facc15'][Math.floor(Math.random() * 3)] })) : []
    const lights = roof ? mk(26, () => ({ x: rnd(0, m.px), y: rnd(0, m.py), p: rnd(0, 9), c: Math.random() < 0.8 ? '#fde68a' : '#fca5a5' })).filter((o) => m.g[o.y >> 5]?.[o.x >> 5] === 'v' && m.g[(o.y >> 5) - 1]?.[o.x >> 5] === 'v' && m.g[(o.y >> 5) - 2]?.[o.x >> 5] === 'v') : []
    const puffs = new Map() // the streaks of every lane, kept while it blows
    const gulls = sea ? mk(3, (i) => ({ x: rnd(0, m.px), y: rnd(60, m.py - 40), v: rnd(46, 70) * (i % 2 ? -1 : 1), p: rnd(0, 9) })) : []
    const flakes = snow ? mk(storm ? 230 : 80, (i) => ({ x: Math.random(), y: Math.random(), s: i % 7 === 0 ? 3 : i % 3 === 0 ? 2 : 1, p: rnd(0, 9) })) : []; let gust = 0
    // factory: steam out of the grid and sparks over the pit · library: dust in the light
    const steam = m.set === 'works' ? mk(10, () => ({ x: rnd(0, m.px), y: rnd(80, m.py), a: rnd(0, 1), v: rnd(0.22, 0.42) })) : [], sparks = m.set === 'works' ? mk(34, () => ({ x: rnd(0, m.px), y: rnd(0, m.py), a: rnd(0, 1), v: rnd(0.2, 0.5), p: rnd(0, 9) })).filter((o) => m.g[o.y >> 5]?.[o.x >> 5] === 'v') : [], motes = m.set === 'glass' ? mk(34, () => ({ x: rnd(0, m.px), y: rnd(0, m.py), p: rnd(0, 9) })) : []
    const glows = dark && !snow && !inside ? mk(m.dark ? 16 : 12, () => ({ x: rnd(20, m.px - 20), y: rnd(20, m.py - 20), p: rnd(0, 9), a: rnd(0, 6) })) : []
    api.current = (t, dt, { ox, oy, K, fight, hx, hy }) => {
      g.clearRect(0, 0, c.width, c.height); const calm = !motionOn().full; if (calm && !W0.current) return
      const W = c.width, H = c.height, X = (x) => Math.round(x * K + ox), Y = (y) => Math.round(y * K + oy), q = Math.max(2, Math.round(K)), dot = (x, y, w, h, col) => { if (x > -40 && y > -40 && x < W + 40 && y < H + 40) { g.fillStyle = col; g.fillRect(x, y, w * q, h * q) } }
      g.imageSmoothingEnabled = false
      if (W0.current && !fight) {
        // the wind: streaks that run the way it blows; with motion off, arrows that stand still
        for (const o of lights) { if (Math.sin(t / 900 + o.p * 5) < -0.86) continue; dot(X(o.x), Y(o.y), 1, 1, o.c) }
        const live = new Set()
        for (const l of W0.current) {
          const [a, b, w, h] = l.r, [dx, dy] = l.d, id = `${l.key}${dx},${dy}`, len = (dx ? w : h) * 32, wide = (dx ? h : w) * 32, x0 = a * 32, y0 = b * 32; live.add(id)
          if (X(x0 + w * 32) < -20 || Y(y0 + h * 32) < -20 || X(x0) > W + 20 || Y(y0) > H + 20) continue
          const at = (u, v) => [x0 + (dx ? (dx > 0 ? u : len - u) : v), y0 + (dy ? (dy > 0 ? u : len - u) : v)]
          if (calm) { g.globalAlpha = 0.7; for (let u = 14; u < len; u += 26) for (let v = 16; v < wide; v += 32) { const [x, y] = at(u, v); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const px = dx ? x - dx * i * 2 : x + s * i * 2, py = dy ? y - dy * i * 2 : y + s * i * 2; dot(X(px), Y(py), 1, 1, '#e0f2fe') } } g.globalAlpha = 1; continue }
          let P = puffs.get(id); if (!P) puffs.set(id, (P = Array.from({ length: Math.round((len * wide) / 900) + 4 }, () => ({ u: rnd(-20, len), v: rnd(5, wide - 5), n: rnd(12, 34), k: rnd(0.8, 1.35), p: rnd(0, 9), c: 0, b: Math.random() < 0.4 }))))
          for (const o of P) {
            o.u += 150 * o.k * dt; o.c = Math.min(1, o.c + dt * 2); if (o.u > len + 6) { o.u = -o.n; o.v = rnd(5, wide - 5); o.c = 0 }
            for (let i = 0; i < o.n; i += 3) { const u = o.u - i; if (u < 0 || u > len) continue; const v = o.v + Math.sin((u + o.p * 30) / 17) * 2.6, [x, y] = at(u, v), f = Math.min(1, u / 14, (len + 10 - u) / 14); g.globalAlpha = Math.max(0, f * o.c * (1 - (i / o.n) * 0.8)); dot(X(x), Y(y), dx ? 2 : o.b ? 1.5 : 1, dy ? 2 : o.b ? 1.5 : 1, '#f0f9ff') }
          }
          g.globalAlpha = 1
        }
        for (const k of puffs.keys()) if (!live.has(k)) puffs.delete(k)
      }
      if (calm) return
      if (!fight) { g.globalAlpha = snow ? 0.05 : 0.11; for (const o of clouds) { o.x += o.v * dt; if (o.x > m.px + 60) { o.x = -520; o.y = rnd(0, m.py) } g.drawImage(cloud(), X(o.x), Y(o.y), 60 * o.k * K, 30 * o.k * K) } g.globalAlpha = 1 }
      for (const o of leaves) { o.h -= 15 * dt; o.x += (Math.sin(t / 700 + o.p) * 15 + 9) * dt; if (o.h < 0) { if (o.h < -26) { o.h = rnd(90, 170); o.x = rnd(0, m.px); o.y = rnd(0, m.py) } } const flat = o.h <= 0, sway = Math.sin(t / 260 + o.p) > 0; g.globalAlpha = flat ? Math.max(0, 1 + o.h / 26) * 0.8 : 0.95; if (!flat) { dot(X(o.x), Y(o.y), 1, 1, 'rgba(0,0,0,.22)') } dot(X(o.x), Y(o.y - Math.max(0, o.h)), sway || flat ? 2 : 1, sway || flat ? 1 : 2, o.c) }
      g.globalAlpha = 1
      for (const o of flies) { o.a += rnd(-3, 3) * dt; o.x += Math.cos(o.a) * 24 * dt; o.y += Math.sin(o.a) * 17 * dt; if (o.x < 40 || o.x > m.px - 40 || o.y < 40 || o.y > m.py - 40) o.a += Math.PI * dt * 3; const up = Math.floor(t / 110 + o.p) % 2, x = X(o.x), y = Y(o.y - 18 - Math.sin(t / 300 + o.p) * 5); dot(x, Y(o.y), 2, 1, 'rgba(0,0,0,.18)'); if (up) { dot(x - 2 * q, y - q, 2, 2, o.c); dot(x + q, y - q, 2, 2, o.c) } else { dot(x - q, y - q, 1, 3, o.c); dot(x + q, y - q, 1, 3, o.c) } dot(x, y, 1, 2, '#1f2937') }
      for (const o of gulls) { o.x += o.v * dt; if (o.x < -90 || o.x > m.px + 90) { o.v *= -1; o.y = rnd(60, m.py - 40) } const b = Math.floor(t / 190 + o.p) % 4, x = X(o.x), y = Y(o.y - 120), wy = b === 0 ? -2 : b === 2 ? 1 : -1; g.globalAlpha = 0.16; dot(x - 3 * q, Y(o.y), 7, 2, '#000'); g.globalAlpha = 1; dot(x - q, y, 3, 2, '#fff'); dot(x - 4 * q, y + wy * q, 3, 1, '#fff'); dot(x + 2 * q, y + wy * q, 3, 1, '#fff'); dot(x - 6 * q, y + (wy + (b === 0 ? 1 : 0)) * q, 2, 1, '#94a3b8'); dot(x + 5 * q, y + (wy + (b === 0 ? 1 : 0)) * q, 2, 1, '#94a3b8'); dot(x + (o.v > 0 ? 2 : -2) * q, y, 1, 1, '#f59e0b') }
      if (snow) {
        const full = storm ? 1 : 0; gust += (((storm ? 330 : 34) + Math.sin(t / 2300) * (storm ? 170 : 26)) - gust) * Math.min(1, dt * 1.4)
        for (const o of flakes) { const v = (storm ? 190 : 46) * (0.6 + o.s * 0.25); o.y += (v * dt) / H; o.x += ((Math.sin(t / 700 + o.p) * 14 - gust * (0.6 + o.s * 0.2)) * dt) / W; if (o.y > 1.02) { o.y = -0.02; o.x = Math.random() * 1.3 } if (o.x < -0.03) o.x += 1.06; if (o.x > 1.35) o.x -= 1.3; const x = Math.round((((o.x * W + ox * 0.9 * o.s / 3) % W) + W) % W), y = Math.round((((o.y * H + oy * 0.9 * o.s / 3) % H) + H) % H), k = o.s === 3 ? q + 1 : o.s === 2 ? q : Math.max(2, q - 1); g.globalAlpha = o.s === 1 ? 0.6 : 0.92; g.fillStyle = '#ffffff'; g.fillRect(x, y, full ? k * 2 : k, k) }
        if (storm) { const r = Math.max(W, H) * 0.72, G = g.createRadialGradient((hx * K + ox) || W / 2, (hy * K + oy) || H / 2, 70 * K, W / 2, H / 2, r); G.addColorStop(0, 'rgba(226,238,250,0)'); G.addColorStop(0.55, 'rgba(222,235,248,.62)'); G.addColorStop(1, 'rgba(214,229,244,.95)'); g.globalAlpha = fight ? 0.35 : 0.9 + Math.sin(t / 900) * 0.08; g.fillStyle = G; g.fillRect(0, 0, W, H) }
      }
      for (const o of steam) { o.a += o.v * dt; if (o.a > 1) { o.a = 0; o.x = rnd(0, m.px); o.y = rnd(80, m.py) } const h = o.a * 70, w = 4 + o.a * 9; g.globalAlpha = Math.sin(o.a * Math.PI) * 0.2; dot(X(o.x + Math.sin(o.a * 7) * 5) - (w * q) / 2, Y(o.y - h), w, w * 0.7, '#e7e5e4'); dot(X(o.x + 6) - (w * q) / 3, Y(o.y - h - 7), w * 0.6, w * 0.5, '#e7e5e4') }
      for (const o of sparks) { o.a += o.v * dt; if (o.a > 1) o.a = 0; g.globalAlpha = Math.sin(o.a * Math.PI) * 0.9; dot(X(o.x + Math.sin(o.a * 6 + o.p) * 9), Y(o.y - o.a * 54), 1, 1, o.p > 4 ? '#fb923c' : '#fde047') }
      for (const o of motes) { o.y -= 5 * dt; o.x += Math.sin(t / 1300 + o.p) * 6 * dt; if (o.y < 0) { o.y = m.py; o.x = rnd(0, m.px) } g.globalAlpha = 0.18 + 0.4 * Math.max(0, Math.sin(t / 900 + o.p * 2)); dot(X(o.x), Y(o.y), 1, 1, '#fde68a') }
      g.globalAlpha = 1
      for (const o of glows) { o.a += rnd(-2, 2) * dt; o.x += Math.cos(o.a) * 13 * dt; o.y += Math.sin(o.a) * 10 * dt; if (o.x < 10 || o.y < 10 || o.x > m.px - 10 || o.y > m.py - 10) { o.x = rnd(20, m.px - 20); o.y = rnd(20, m.py - 20) } const l = Math.max(0, Math.sin(t / 620 + o.p * 3)), x = X(o.x), y = Y(o.y - 16); g.globalAlpha = l * 0.22; dot(x - 2 * q, y - 2 * q, 5, 5, '#d9f99d'); g.globalAlpha = l * 0.4; dot(x - q, y - q, 3, 3, '#d9f99d'); g.globalAlpha = l; dot(x, y, 1, 1, '#ffffff') }
      g.globalAlpha = 1
    }
    return () => { api.current = null }
  }, [m, night, api, storm])
  return <canvas ref={cv} width={size.w} height={size.h} className="dw-life" aria-hidden="true" />
}
