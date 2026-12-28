/**
 * Glow effects engine (juice round 5, owner 18 Dec 2026: "ยังให้อารมณ์ภาพตัดแปะ"). One fixed canvas above the app draws
 * light: glowing sparks with streaks, bloom flashes, shock rings, slash arcs, smoke, pixel debris that bounces, light
 * rays, projectiles with trails, and a pixel dissolve that breaks a sprite into its own coloured pixels.
 * Presentation only. Everything follows the activity motion setting (off / reduced = nothing is drawn) and its speed.
 *
 *   spark(at, opt)  glow(at, opt)  ring(at, opt)  slash(at, opt)  smoke(at, opt)  debris(at, opt)  rays(at, opt)
 *   heal(at)  sparkle(at)  impact(at, { power, color, crit })  projectile(from, to, { kind, color, ms, onHit })
 *   dissolve(el, { dir })   break an element (Actor / img) into pixels
 * `at` is an element or { x, y } in viewport pixels.
 */
import { BLOWS, drawWork } from '../components/riseFx'
import { GV } from './gvSheets'
import { motionOn } from './juice'

let cv = null, g = null, dpr = 1, raf = 0, last = 0
let parts = [], shots = []
const MAX = 1100
const pt = (at) => {
  if (!at) return { x: innerWidth / 2, y: innerHeight / 2 }
  if (at.getBoundingClientRect) { const r = at.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height } }
  return at
}
const rnd = (a, b) => a + Math.random() * (b - a)
const pick = (a) => (Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a)

function ensure() {
  if (cv && cv.isConnected) return true
  if (typeof document === 'undefined') return false
  cv = document.createElement('canvas'); cv.className = 'fx-canvas'; cv.setAttribute('aria-hidden', 'true'); cv.dataset.testid = 'fx-canvas'
  document.body.appendChild(cv); g = cv.getContext('2d'); resize()
  addEventListener('resize', resize)
  return true
}
function resize() {
  if (!cv) return
  dpr = Math.min(2, devicePixelRatio || 1)
  cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr)
  cv.style.width = `${innerWidth}px`; cv.style.height = `${innerHeight}px`
}
/** soft round light, cached per colour */
const glowCache = {}
function glowSprite(color) {
  if (glowCache[color]) return glowCache[color]
  const c = document.createElement('canvas'); c.width = c.height = 64
  const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.18, color); gr.addColorStop(0.5, color + '55'); gr.addColorStop(1, color + '00')
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
  return (glowCache[color] = c)
}
const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#fde047')

function add(p) {
  if (parts.length >= MAX) parts.shift()
  p.age = 0; parts.push(p); start()
}
function start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) } }
function tick(now) {
  const m = motionOn()
  const dt = Math.max(0, Math.min(48, now - last)) * (m.speed || 1); last = now
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight)
  const s = dt / 1000
  // projectiles: move along a curve, leave a glowing trail, hit
  shots = shots.filter((q) => {
    q.age += dt; const a = Math.min(1, q.age / q.ms), e = q.ease ? a * a : a
    const x = q.a.x + (q.b.x - q.a.x) * e, y = q.a.y + (q.b.y - q.a.y) * e - Math.sin(e * Math.PI) * q.arc
    const ang = Math.atan2(y - (q.py ?? y), x - (q.px ?? x))
    if (q.kind === 'arrow') {
      g.save(); g.translate(x, y); g.rotate(ang); g.strokeStyle = '#e7e5e4'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-16, 0); g.lineTo(6, 0); g.stroke()
      g.fillStyle = '#f8fafc'; g.beginPath(); g.moveTo(10, 0); g.lineTo(3, -4); g.lineTo(3, 4); g.fill(); g.fillStyle = q.color; g.fillRect(-18, -3, 5, 6); g.restore()
      if (Math.random() < 0.5) add({ kind: 'glow', x, y, vx: 0, vy: 0, life: 180, size: 10, color: q.color })
    } else {
      const r = q.size
      g.globalCompositeOperation = 'lighter'; g.drawImage(glowSprite(q.color), x - r * 2, y - r * 2, r * 4, r * 4); g.globalCompositeOperation = 'source-over'
      for (let i = 0; i < (q.kind === 'bolt' ? 3 : 2); i++) add({ kind: 'glow', x: x + rnd(-3, 3), y: y + rnd(-3, 3), vx: rnd(-30, 30), vy: rnd(-30, 30), life: rnd(160, 320), size: r * rnd(0.6, 1.1), color: q.color })
      if (q.kind === 'bolt' && Math.random() < 0.6) add({ kind: 'spark', x, y, vx: rnd(-160, 160), vy: rnd(-160, 160), life: 160, size: 1.5, color: '#ffffff' })
    }
    q.px = x; q.py = y
    if (a >= 1) { q.onHit?.(); return false }
    return true
  })
  // particles
  parts = parts.filter((p) => (p.age += dt) < p.life)
  for (const p of parts) {
    const k = p.age / p.life, fade = p.fadeIn ? Math.min(1, k / p.fadeIn) * (1 - k) : 1 - k
    p.vx *= 1 - (p.drag || 0) * s; p.vy *= 1 - (p.drag || 0) * s
    p.vy += (p.grav || 0) * s
    const ox = p.x, oy = p.y
    p.x += p.vx * s; p.y += p.vy * s
    if (p.floor != null && p.y > p.floor) { p.y = p.floor; p.vy *= -0.38; p.vx *= 0.7 }
    if (p.kind === 'glow') {
      const r = p.size * (p.grow ? 1 + k * p.grow : 1)
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.max(0, fade) * (p.alpha ?? 1)
      g.drawImage(glowSprite(p.color), p.x - r * 2, p.y - r * 2, r * 4, r * 4)
    } else if (p.kind === 'spark') {
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.max(0, fade)
      g.strokeStyle = p.color; g.lineWidth = p.size; g.lineCap = 'round'
      const L = p.len || 0.035; g.beginPath(); g.moveTo(p.x - p.vx * L, p.y - p.vy * L); g.lineTo(p.x, p.y); g.stroke()
      g.globalAlpha = Math.max(0, fade) * 0.6; g.strokeStyle = '#ffffff'; g.lineWidth = p.size * 0.5; g.beginPath(); g.moveTo(ox, oy); g.lineTo(p.x, p.y); g.stroke()
    } else if (p.kind === 'px') {
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.max(0, Math.min(1, fade * 1.6))
      g.fillStyle = p.color; const z = p.size * (1 - k * 0.3); g.fillRect(Math.round(p.x - z / 2), Math.round(p.y - z / 2), Math.ceil(z), Math.ceil(z))
    } else if (p.kind === 'smoke') {
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.max(0, fade) * (p.alpha ?? 0.55)
      const r = p.size * (1 + k * 1.4); g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill()
    } else if (p.kind === 'ring') {
      const e = 1 - (1 - k) * (1 - k)
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.max(0, 1 - k)
      g.strokeStyle = p.color; g.lineWidth = p.size * (1 - k) + 1; g.beginPath(); g.ellipse(p.x, p.y, p.r * e, p.r * e * (p.flat || 1), 0, 0, 7); g.stroke()
    } else if (p.kind === 'slash') {
      const e = Math.min(1, k * 2.2), a0 = p.ang - 1.3, a1 = a0 + 2.6 * e
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.max(0, 1 - k)
      g.lineCap = 'round'
      for (const [w, c] of [[p.size, p.color], [p.size * 0.45, '#ffffff']]) { g.strokeStyle = c; g.lineWidth = w * (1 - k * 0.6); g.beginPath(); g.ellipse(p.x, p.y, p.r, p.r * 0.55, p.tilt || 0, Math.max(a0, a1 - 1.6), a1); g.stroke() }
    } else if (p.kind === 'rays') {
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.max(0, Math.min(1, k / 0.15)) * (1 - k) * 0.55
      g.save(); g.translate(p.x, p.y); g.rotate(p.age / 2600)
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, p.r); gr.addColorStop(0, p.color); gr.addColorStop(1, p.color + '00'); g.fillStyle = gr
      for (let i = 0; i < p.n; i++) { g.rotate((Math.PI * 2) / p.n); g.beginPath(); g.moveTo(0, 0); g.lineTo(p.r, -p.r * 0.09); g.lineTo(p.r, p.r * 0.09); g.fill() }
      g.restore()
    } else if (p.kind === 'sheet') {
      if (!sheetImg?.complete || !sheetImg.naturalWidth) continue
      if (p.el?.isConnected) { const r = p.el.getBoundingClientRect(); if (r.width) { p.x = r.left + r.width / 2 + p.dx; p.y = r.top + r.height * (p.base ? 1.05 : 0.5) + p.dy } } // the camera may move meanwhile
      const f = Math.min(9, Math.floor(k * 10)), z = p.size; g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = false
      g.save(); g.translate(Math.round(p.x), Math.round(p.y)); if (p.flip) g.scale(-1, 1); g.drawImage(sheetImg, f * 96, p.row * 96, 96, 96, -z / 2, p.base ? -z : -z / 2, z, z); g.restore()
    } else if (p.kind === 'strip') {
      const im = p.img; if (p.age < 0 || !im.complete || !im.naturalWidth) continue
      const f = Math.min(p.n - 1, Math.floor(k * p.n)), z = p.size; g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = false; g.drawImage(im, f * p.w, 0, p.w, p.w, Math.round(p.x - z / 2), Math.round(p.y - z / 2), z, z)
    } else if (p.kind === 'heart') {
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, fade * 3); const z = Math.round(p.size), x = Math.round(p.x), y = Math.round(p.y); g.fillStyle = '#fb7185'; for (const [a, b, w] of [[-2, -1, 2], [1, -1, 2], [-3, 0, 7], [-2, 1, 5], [-1, 2, 3], [0, 3, 1]]) g.fillRect(x + a * z, y + b * z, w * z, z)
    } else if (p.kind === 'crew') {
      if (!p.el.isConnected) { p.life = 0; continue } const u = Math.min(1, p.age / 850); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; drawWork(g, pimg, { u, up: Math.max(0, p.age - 850) / 1000, hit: u < 1 && (u * BLOWS) % 1 < 0.2 }, p.x, p.y, p.size, p.size * 0.5)
    } else if (p.kind === 'plus') {
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.max(0, fade)
      g.fillStyle = p.color; const z = p.size; g.fillRect(p.x - z / 2, p.y - z / 6, z, z / 3); g.fillRect(p.x - z / 6, p.y - z / 2, z / 3, z)
    }
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
  if (parts.length || shots.length) raf = requestAnimationFrame(tick)
  else { raf = 0; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height) }
}
const ok = () => motionOn().full && ensure()
/** pixel attack effects, ten frames each (public/sprites/dw_fx.png); the first ones stand on the ground, dark and boom hang in the air */
const ROWS = ['fire', 'volt', 'boom', 'water', 'ice', 'leaf', 'dark', 'light', 'rock'], AIR = new Set(['boom', 'dark', 'volt'])
let sheetImg = null
export const loadSheet = () => { if (!sheetImg && typeof Image !== 'undefined') { sheetImg = new Image(); sheetImg.src = './sprites/dw_fx.png' } }
export function sheet(at, name, { size = 120, life = 560, flip = false, dx = 0, dy = 0 } = {}) {
  if (!ok()) return; loadSheet(); const row = ROWS.indexOf(name); if (row < 0) return
  const p = pt(at), base = !AIR.has(name); add({ kind: 'sheet', row, base, flip, size, life, dx, dy, el: at?.getBoundingClientRect ? at : null, x: p.x + dx, y: (base ? p.y + (p.h || 0) * 0.55 : p.y) + dy, vx: 0, vy: 0 })
}

const strips = {}
const pimg = (n) => { const im = strips[n] || (strips[n] = Object.assign(new Image(), { src: `./sprites/${n}.png` })); return im.complete && im.naturalWidth ? im : null }
/** builders at work in front of an element for .85 s, then the cloth falls (components/riseFx.js) */
export function crew(at, { h = 110 } = {}) { const el = typeof at === 'string' ? document.querySelector(at) : at; if (!el || !motionOn().full || !ok()) return; pimg('big/scaffold'); pimg('big/mason'); const r = el.getBoundingClientRect(); add({ kind: 'crew', el, x: r.left + r.width / 2, y: r.bottom, size: h, life: 1550, vx: 0, vy: 0 }) }
/** hearts for a new friend */
export function hearts(at, { n = 7 } = {}) { if (!ok() || at === null) return; const c = pt(at); for (let i = 0; i < n; i++) add({ kind: 'heart', x: c.x + rnd(-52, 52), y: c.y + rnd(-26, 22), vx: rnd(-14, 14), vy: rnd(-90, -45), life: rnd(800, 1300), size: rnd(1.8, 3) }) }
/** one of the Pixel Grove strips (lib/gvSheets.js) over the page: strip('.tn-out', 'hammercrush'); at = an element, a point or a selector */
export function strip(at, name, { size = 130, life = 620, delay = 0, dx = 0, dy = 0 } = {}) {
  const S = GV[`gv/${name}`]; if (!S || !motionOn().full) return; const img = strips[name] || (strips[name] = Object.assign(new Image(), { src: `./sprites/gv/${name}.png` }))
  setTimeout(() => { const el = typeof at === 'string' ? document.querySelector(at) : at; if (!el || !ok()) return; const p = pt(el); add({ kind: 'strip', img, n: S.n, w: S.w, size, life, x: p.x + dx, y: p.y + dy, vx: 0, vy: 0 }) }, delay + (img.complete ? 0 : 60))
}
export function spark(at, { n = 16, colors = ['#fde047', '#f59e0b', '#ffffff'], speed = 420, life = 520, gravity = 700, size = 2.5, up = 0.35, len } = {}) {
  if (!ok() || at === null) return
  const c = pt(at)
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2), v = speed * rnd(0.35, 1)
    add({ kind: 'spark', x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * up, grav: gravity, drag: 2.2, life: life * rnd(0.6, 1.1), size: size * rnd(0.7, 1.2), color: pick(colors), len })
  }
}
export function glow(at, { color = '#fde047', r = 46, life = 320, alpha = 1 } = {}) {
  if (!ok() || at === null) return
  const c = pt(at); add({ kind: 'glow', x: c.x, y: c.y, vx: 0, vy: 0, life, size: r / 2, grow: 0.6, color: hex(color), alpha })
}
export function ring(at, { color = '#fde68a', r = 70, life = 420, width = 6, flat = 1 } = {}) {
  if (!ok() || at === null) return
  const c = pt(at); add({ kind: 'ring', x: c.x, y: c.y, vx: 0, vy: 0, life, r, size: width, color, flat })
}
export function slash(at, { color = '#bae6fd', r = 46, ang = 0, tilt = -0.5, life = 260, width = 9 } = {}) {
  if (!ok() || at === null) return
  const c = pt(at); add({ kind: 'slash', x: c.x, y: c.y, vx: 0, vy: 0, life, r, ang, tilt, size: width, color })
}
export function smoke(at, { n = 8, color = '#e2e8f0', r = 10, life = 700, spread = 60, alpha = 0.55, rise = 40 } = {}) {
  if (!ok() || at === null) return
  const c = pt(at)
  for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = spread * rnd(0.4, 1); add({ kind: 'smoke', x: c.x + rnd(-6, 6), y: c.y + rnd(-6, 6), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - rise, drag: 2.5, life: life * rnd(0.7, 1.1), size: r * rnd(0.7, 1.3), color, alpha }) }
}
export function debris(at, { n = 10, colors = ['#78716c', '#a8a29e', '#57534e'], speed = 260, size = 4, floor = 40, life = 900 } = {}) {
  if (!ok() || at === null) return
  const c = pt(at), fl = c.y + (c.h ? c.h / 2 : 0) + (floor - 40)
  for (let i = 0; i < n; i++) { const a = rnd(-Math.PI, 0), v = speed * rnd(0.4, 1); add({ kind: 'px', x: c.x + rnd(-8, 8), y: c.y + rnd(-8, 8), vx: Math.cos(a) * v, vy: Math.sin(a) * v, grav: 1100, drag: 0.6, floor: fl, life: life * rnd(0.7, 1.1), size: size * rnd(0.6, 1.3), color: pick(colors) }) }
}
export function rays(at, { color = '#fde68a', r = 260, n = 14, life = 1600 } = {}) {
  if (!ok() || at === null) return
  const c = pt(at); add({ kind: 'rays', x: c.x, y: c.y, vx: 0, vy: 0, life, r, n, color: hex(color) })
}
/** rising green lights and pluses */
export function heal(at, { color = '#4ade80', n = 12 } = {}) {
  if (!ok() || at === null) return
  const c = pt(at), w = (c.w || 50) * 0.6
  glow(c, { color, r: 60, life: 420, alpha: 0.7 })
  for (let i = 0; i < n; i++) {
    const x = c.x + rnd(-w / 2, w / 2), y = c.y + rnd(-10, 20)
    add(i % 3 ? { kind: 'glow', x, y, vx: 0, vy: rnd(-90, -40), life: rnd(500, 900), size: rnd(3, 6), color, fadeIn: 0.15 } : { kind: 'plus', x, y, vx: 0, vy: rnd(-80, -40), life: rnd(600, 900), size: rnd(7, 10), color: '#bbf7d0', fadeIn: 0.15 })
  }
}
/** twinkling stars around something (a find, a reward) */
export function sparkle(at, { color = '#fde047', n = 10, spread = 50 } = {}) {
  if (!ok() || at === null) return
  const c = pt(at)
  for (let i = 0; i < n; i++) add({ kind: 'glow', x: c.x + rnd(-spread, spread), y: c.y + rnd(-spread * 0.7, spread * 0.5), vx: 0, vy: rnd(-30, -6), life: rnd(400, 900), size: rnd(3, 7), color: hex(color), fadeIn: 0.3 })
}
/** a full hit: bloom, shock ring, sparks, pixel chips; bigger with power, golden burst on a crit */
export function impact(at, { power = 1, color = '#fde047', crit = false, chips = ['#ffffff', '#fde68a', '#f97316'] } = {}) {
  if (!ok() || at === null) return
  const c = pt(at), P = Math.max(0.4, Math.min(2.5, power)) * (crit ? 1.5 : 1)
  glow(c, { color: crit ? '#fde047' : color, r: 40 + 30 * P, life: 260 })
  ring(c, { color: crit ? '#fde68a' : '#ffffff', r: 34 + 34 * P, life: 360, width: 4 + 3 * P })
  spark(c, { n: Math.round(10 + 10 * P), colors: crit ? ['#fde047', '#ffffff', '#f59e0b'] : [color, '#ffffff'], speed: 300 + 180 * P, size: 2 + P })
  debris(c, { n: Math.round(4 + 4 * P), colors: chips, speed: 200 + 80 * P, size: 3 + P })
  if (crit) rays(c, { color: '#fde047', r: 140, n: 10, life: 650 })
}
/**
 * Something flies from one point to another: 'orb' (magic ball), 'bolt' (crackling), 'arrow'. onHit runs on arrival
 * (also at once when effects are off, so callers can chain the hit).
 */
export function projectile(from, to, { kind = 'orb', color = '#a78bfa', ms = 380, arc = 40, size = 9, onHit } = {}) {
  if (!ok()) { onHit?.(); return }
  const a = pt(from), b = pt(to)
  shots.push({ a, b, kind, color: hex(color), ms, arc, size, onHit, age: 0, ease: kind === 'arrow' ? false : true }); start()
}
/**
 * Break an element into its own pixels (the sprite's real colours when it is an Actor or img on this site), then hide it.
 * Returns a promise that resolves when the element is gone. The caller decides what to do with the element afterwards.
 */
export function dissolve(el, { dir = 1, keep = false, gap = 4 } = {}) {
  return new Promise((res) => {
    if (!el) return res()
    const m = motionOn(), box = el
    el = el.matches?.('[data-sprite]') ? el : el.querySelector?.('[data-sprite]') || el
    if (!m.full || !ensure()) { if (!keep) box.style.opacity = '0'; return res() }
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
    const url = (cs.backgroundImage.match(/url\("?(.*?)"?\)/) || [])[1] || (el.tagName === 'IMG' ? el.src : null)
    const burstColors = (colors) => {
      const fl = r.bottom
      for (const q of colors) add({ kind: 'px', x: q.x, y: q.y, vx: dir * rnd(20, 160) + rnd(-40, 40), vy: rnd(-260, -40), grav: 420, drag: 1.2, floor: fl + rnd(-2, 6), life: rnd(500, 1100), size: gap * rnd(0.8, 1.2), color: q.c })
      glow({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, { color: '#ffffff', r: Math.max(r.width, r.height) * 0.7, life: 220, alpha: 0.6 })
    }
    box.animate?.([{ opacity: 1, filter: 'brightness(3)' }, { opacity: 0, filter: 'brightness(3)' }], { duration: 160, fill: 'forwards' })
    if (!keep) setTimeout(() => { box.style.opacity = '0' }, 150)
    const fallback = () => { const out = []; for (let i = 0; i < 40; i++) out.push({ x: rnd(r.left, r.right), y: rnd(r.top, r.bottom), c: pick(['#e2e8f0', '#94a3b8', '#f8fafc']) }); burstColors(out); setTimeout(res, 200) }
    if (!url || !r.width) return fallback()
    const im = new Image(); im.src = url
    im.onerror = fallback
    im.onload = () => {
      try {
        const W = Math.max(1, Math.round(r.width)), H = Math.max(1, Math.round(r.height))
        const c = document.createElement('canvas'); c.width = W; c.height = H
        const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false
        if (el.tagName === 'IMG') x.drawImage(im, 0, 0, W, H)
        else {
          const [bw, bh] = cs.backgroundSize.split(' ').map((v) => parseFloat(v)), [bx, by] = cs.backgroundPosition.split(' ').map((v) => parseFloat(v) || 0)
          const sw = isNaN(bw) ? W : bw, sh = isNaN(bh) ? H : bh
          if (cs.backgroundSize === 'contain') { const k = Math.min(W / im.width, H / im.height); x.drawImage(im, (W - im.width * k) / 2, H - im.height * k, im.width * k, im.height * k) }
          else x.drawImage(im, bx, by, sw, sh)
        }
        const flip = /matrix\(-1/.test(cs.transform), d = x.getImageData(0, 0, W, H).data, out = []
        for (let yy = 0; yy < H; yy += gap) for (let xx = 0; xx < W; xx += gap) {
          const i = (yy * W + xx) * 4; if (d[i + 3] < 120) continue
          out.push({ x: r.left + (flip ? W - xx : xx), y: r.top + yy, c: `rgb(${d[i]},${d[i + 1]},${d[i + 2]})` })
        }
        if (!out.length) return fallback()
        burstColors(out.length > 260 ? out.filter((_, i) => i % Math.ceil(out.length / 260) === 0) : out)
        setTimeout(res, 200)
      } catch { fallback() }
    }
  })
}
export const fxActive = () => parts.length + shots.length
