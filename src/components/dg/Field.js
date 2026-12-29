/**
 * The ground of a fight in the Digital Gate (owner 29 Dec 2026): two canvases in the size of the map's own pixels, one
 * under the fighters, one over them. Every attack leaves its own mark (scorched earth, ice at the feet, claw furrows …),
 * a shot comes across the field and can be sent back, armour breaks off in pieces, a new form is built up from the ground.
 * One event, one picture: no rings, no glow. Looks only; the engine decides everything. Marks, shield and armour: own art.
 */
import { blow, drawPx, nearColour, warmBlow } from '../pixBlow'
import { motionOn } from '../../lib/juice'

const pics = {}, pic = (n) => (pics[n] ??= Object.assign(new Image(), { src: `./sprites/${n}.png` })), ready = (i) => i.complete && i.naturalWidth
const MARK = ['fire', 'water', 'volt', 'ice', 'leaf', 'dark', 'light', 'rock', 'claw']
/** three tones of a style for the shot and the bits that fly */
const TONE = { fire: ['#7c1d0a', '#f97316', '#fde68a'], water: ['#1e40af', '#38bdf8', '#e0f2fe'], volt: ['#a16207', '#fde047', '#ffffff'], ice: ['#0e7490', '#7dd3fc', '#ffffff'], leaf: ['#14532d', '#4ade80', '#d9f99d'], dark: ['#2e1065', '#a855f7', '#e9d5ff'], light: ['#b45309', '#fde68a', '#ffffff'], rock: ['#44403c', '#a8a29e', '#e7e5e4'], claw: ['#7f1d1d', '#fca5a5', '#ffffff'] }
/** how close the camera stands in a fight, and half the width of the field in map pixels */
export const zoomOf = (w) => (w < 700 ? 1.32 : 1.9), halfOf = (w, z) => Math.min(150, Math.floor(w / 2 / zoomOf(w) / z) - 5)
const rnd = (a, b) => a + Math.random() * (b - a)

export default class Field {
  /** W, H in map pixels; the middle of the field is at (W / 2, Y0) */
  constructor(under, over, W, H, Y0) {
    this.W = W; this.H = H; this.Y0 = Y0; this.u = under.getContext('2d'); this.o = over.getContext('2d'); for (const c of [under, over]) { c.width = W; c.height = H } this.u.imageSmoothingEnabled = this.o.imageSmoothingEnabled = false
    this.marks = []; this.px = []; this.bits = []; this.shots = []; this.shields = []; this.evo = null; this.spot = this.aim = this.lane = null; this.last = 0; pic('dg_marks'); pic('dg_bits')
  }
  warm(color) { warmBlow(nearColour(color)) }
  /** one frame: ms since the last, t = clock */
  tick(t) {
    const dt = this.dt = Math.min(50, t - (this.last || t)) / 1000; this.last = t; const { u, o, W, H } = this; if (!this.busy && !this.dirty) return
    u.clearRect(0, 0, W, H); o.clearRect(0, 0, W, H); this.dirty = this.busy
    const mk = pic('dg_marks'), bt = pic('dg_bits')
    this.marks = this.marks.filter((m) => (m.t += dt) < m.d); if (ready(mk)) for (const m of this.marks) { const a = Math.min(1, (m.d - m.t) / 0.8), k = m.t < 0.09 ? 0.55 : m.t < 0.16 ? 1.12 : 1, w = Math.round(m.w * k), h = Math.round((w * 48) / 92); u.globalAlpha = a > 0.5 ? 1 : a; u.drawImage(mk, m.i * 92, 0, 92, 48, Math.round(m.x - w / 2), Math.round(m.y - h * 0.56), w, h) } u.globalAlpha = 1
    this.px = this.px.filter((p) => p.life > 0); for (const p of this.px) { drawPx(p.under ? u : o, p); p.life -= dt * 1000 }
    for (const s of this.shots) this.drawShot(o, s, t); this.shots = this.shots.filter((s) => !s.gone)
    this.shields = this.shields.filter((s) => (s.t += dt) < 0.5); if (ready(bt)) for (const s of this.shields) { const k = s.t < 0.05 ? 0.7 : s.t < 0.12 ? 1.25 : 1, z = Math.round(44 * s.z * k), dx = s.hit ? -Math.max(0, 0.18 - s.t) * 40 * s.dir : 0; o.globalAlpha = s.t > 0.36 ? 0.5 : 1; o.drawImage(bt, 0, 0, 44, 44, Math.round(s.x - z / 2 + dx), Math.round(s.y - z / 2), z, z); o.globalAlpha = 1 }
    this.bits = this.bits.filter((b) => (b.t += dt) < b.d)
    for (const b of this.bits) {
      if (b.wait > 0) { b.wait -= dt; b.t = 0; continue }
      b.vy += (b.g ?? 560) * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > b.floor) { b.y = b.floor; b.vy = Math.abs(b.vy) > 60 ? -b.vy * 0.36 : 0; b.vx *= 0.55; b.r = b.vy ? b.r : Math.round(b.r / 90) * 90 } else b.r += b.spin * dt
      const a = b.d - b.t < 0.5 ? 0.5 : 1; o.globalAlpha = a
      if (b.i != null) { if (ready(bt)) { o.save(); o.translate(Math.round(b.x), Math.round(b.y - 10)); o.rotate((Math.round(b.r / 45) * Math.PI) / 4); o.drawImage(bt, b.i * 44, 0, 44, 44, -16, -16, 32, 32); o.restore() } } else { o.fillStyle = b.c; o.fillRect(Math.round(b.x), Math.round(b.y - b.s), b.s, b.s) }
      o.globalAlpha = 1
    }
    if (this.spot) this.drawSpot(u, this.spot, t); if (this.aim) this.drawAim(o, this.aim); if (this.lane) { const { a, b } = this.lane, n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 9)), f = (t / 90) % 1; for (let i = 0; i < n; i++) { const k = (i + f) / n, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 14; o.fillStyle = '#1c1206'; o.fillRect(Math.round(x) - 1, Math.round(y) - 1, 5, 5); o.fillStyle = this.lane.c; o.fillRect(Math.round(x), Math.round(y), 3, 3) } }
    if (this.evo) this.drawEvo(o, dt)
  }
  /** where the shield will stand: a chalk line on the ground. When the shot is over it, it is time */
  drawSpot(g, s) { g.fillStyle = s.hot ? '#fde047' : 'rgba(255,255,255,.75)'; for (let i = -4; i <= 4; i++) { if (i % 2 && !s.hot) continue; g.fillRect(Math.round(s.x + Math.cos(i / 3) * 7 - 7) * 1, Math.round(s.y + i * 4), 3, 3) } }
  /** the opening: four corners close on the foe. Closed = now */
  drawAim(g, a) { const w = Math.round((a.w / 2) * a.k), h = Math.round((a.h / 2) * a.k), cy = Math.round(a.y - a.h / 2), x = Math.round(a.x), c = a.hot ? '#fde047' : '#ffffff', L = 8; const put = (q, d) => { g.fillStyle = q; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const X = x + i * w, Y = cy + j * h; g.fillRect(i < 0 ? X - d : X - L - d, Y - 1 - d, L + d * 2, 2 + d * 2); g.fillRect(X - 1 - d, j < 0 ? Y - d : Y - L - d, 2 + d * 2, L + d * 2) } }; put('#1c1206', 1); put(c, 0) }
  get busy() { return !!(this.spot || this.aim || this.lane || this.marks.length || this.px.length || this.bits.length || this.shots.length || this.shields.length || this.evo) }
  /** where an attack of this style came down */
  mark(kind, x, y, w = 74) { const i = MARK.indexOf(kind); if (i < 0) return; this.marks = this.marks.filter((m) => Math.hypot(m.x - x, m.y - y) > 26); this.marks.push({ i, x, y, w, t: 0, d: 7 }); if (this.marks.length > 6) this.marks.shift(); this.dirty = true }
  crumbs(kind, x, y, n = 8, floor = y + 10, v = 130) { if (!motionOn().full) return; const c = TONE[kind] || TONE.rock; for (let i = 0; i < n; i++) this.bits.push({ x: x + rnd(-6, 6), y: y + rnd(-6, 4), vx: rnd(-v, v), vy: rnd(-v * 1.5, -v * 0.4), floor: floor + rnd(-3, 5), t: 0, d: rnd(0.5, 1), c: c[i % 3], s: i % 3 ? 2 : 3, r: 0, spin: 0 }) }
  /** a blow that lands: hard pixels over the body, the mark under the feet. h = height of the one who is hit */
  hit(at, kind, color, { crit = false, big = false, own = false, quiet = false } = {}) { const c = nearColour(color); if (motionOn().full) this.px.push(...blow(c, at.x, at.y - at.h * 0.45, at.y, at.h, { crit: crit || big, own }).filter((p) => !(quiet && p.under))); this.mark(kind, at.x, at.y, big ? 92 : crit ? 84 : 72); this.crumbs(kind, at.x, at.y - at.h * 0.4, big ? 18 : crit ? 12 : 7, at.y); this.dirty = true }
  /** something flies from a to b; u is set from outside (0 to 1), so that a guard at the right moment can turn it */
  shot(kind, a, b, z = 1) { const s = { kind, a: { ...a }, b: { ...b }, u: 0, z, trail: [] }; this.shots.push(s); this.dirty = true; return s }
  drawShot(o, s, t) {
    if (s.auto) { s.u += this.dt / s.auto; if (s.u >= 1) { s.gone = true; s.done?.(); return } }
    const c = TONE[s.kind] || TONE.rock, u = Math.min(1, s.u), x = s.a.x + (s.b.x - s.a.x) * u, y = s.a.y + (s.b.y - s.a.y) * u - Math.sin(u * Math.PI) * (s.arc ?? 12), r = Math.round(5 * s.z), P = (q, a, w, h) => { o.fillStyle = q; o.fillRect(Math.round(x + a), Math.round(y + w), h, h) }
    if (s.trail.at(-1)?.[0] !== Math.round(x)) s.trail.push([Math.round(x), Math.round(y)]); if (s.trail.length > 9) s.trail.shift()
    s.trail.forEach(([a, b], i) => { const n = Math.max(1, Math.round((i / s.trail.length) * r)); o.fillStyle = c[i > 6 ? 1 : 0]; o.fillRect(a - (n >> 1), b - (n >> 1) + ((i * 7) % 3) - 1, n, n) })
    P(c[0], -r, -r + 1, r * 2); P(c[0], -r + 1, -r, r * 2 - 2); P(c[1], -r + 1, -r + 1, r * 2 - 2); P(c[2], -r + 2, -r + 2, r); if (Math.floor(t / 60) % 2) P(c[2], r - 2, -r - 1, 2); else P(c[2], -r - 1, r - 3, 2)
  }
  shield(x, y, z = 1, dir = 1, hit = true) { this.shields.push({ x, y, z, dir, hit, t: 0 }); this.dirty = true }
  /** the armour of a foe falls off in pieces */
  plates(at) { const F = [1, 2, 3, 1, 2]; F.forEach((i, k) => this.bits.push({ i, x: at.x + rnd(-8, 8), y: at.y - at.h * rnd(0.3, 0.7), vx: (k - 2) * 46 + rnd(-14, 14), vy: rnd(-230, -130), floor: at.y + rnd(2, 16), t: 0, d: 3.4, r: rnd(0, 360), spin: rnd(-600, 600) })); this.crumbs('rock', at.x, at.y - at.h * 0.5, 14, at.y, 170); this.dirty = true }
  /** a new form: the old one comes apart in columns that run up, the new one is laid down from the feet to the head */
  evolve(at, from, to, size, color, onSwap, onDone) {
    if (!motionOn().full) { onSwap(); onDone(); return }
    const cut = (im, s) => { const n = Math.max(8, Math.round(s)), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = false; if (im?.naturalWidth) { g.translate(n, 0); g.scale(-1, 1); g.drawImage(im, 0, 0, n, n) } return c }, load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src })
    Promise.all([load(from), load(to)]).then(([a, b]) => { const A = cut(a, size[0]), B = cut(b, size[1]), flat = (c) => { const f = document.createElement('canvas'); f.width = c.width; f.height = c.height; const g = f.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, f.width, f.height); return f }; this.evo = { at, A, B, Af: flat(A), Bf: flat(B), color, t: 0, onSwap, onDone }; this.dirty = true })
  }
  evoOver() { this.evo = null; this.dirty = true }
  drawEvo(o, dt) {
    const e = this.evo; e.t += dt; const t = e.t, { x, y } = e.at, { A, B, Af, Bf } = e, L = (w) => Math.round(x - w / 2), T = (h) => Math.round(y - h)
    if (!e.off) { e.off = 1; e.onSwap() }
    // columns of numbers run up behind it the whole time
    const W = Math.max(A.width, B.width) + 16; if (t < 2) for (let i = 0; i < W; i += 4) { const h = (i * 37) % 23, v = ((t * (90 + h * 5) + h * 9) % 120), on = t < 0.25 ? t * 4 : t > 1.7 ? Math.max(0, (2 - t) * 3.3) : 1; if ((i / 4) % 1 === 0 && on > ((i * 13) % 10) / 10) { o.fillStyle = (i >> 2) % 3 ? e.color : '#ffffff'; o.fillRect(L(W) + i, Math.round(y - v), 2, 2 + ((i * 7) % 5)); o.fillRect(L(W) + i, Math.round(y - ((v + 57) % 120)), 2, 3) } }
    if (t < 0.55) { const k = t / 0.55; o.drawImage(t < 0.12 || Math.floor(t * 16) % 2 ? Af : A, L(A.width) + (Math.floor(t * 30) % 2 ? 1 : -1), T(A.height)); if (k > 0.5) { o.globalAlpha = (k - 0.5) * 2; o.drawImage(Af, L(A.width), T(A.height)); o.globalAlpha = 1 } } else if (t < 1.05) { const k = (t - 0.55) / 0.5; for (let i = 0; i < A.width; i += 2) { const up = Math.max(0, k * 1.5 - ((i * 29) % 50) / 100) ** 2 * 120; if (up < 110) o.drawImage(Af, i, 0, 2, A.height, L(A.width) + i, T(A.height) - Math.round(up), 2, A.height) } } else if (t < 1.75) { const k = Math.min(1, (t - 1.05) / 0.6), h = Math.round(B.height * k); o.drawImage(Bf, 0, B.height - h, B.width, h, L(B.width), Math.round(y - h), B.width, h); if (h < B.height) { o.fillStyle = e.color; o.fillRect(L(B.width) - 3, Math.round(y - h) - 1, B.width + 6, 2) } } else if (t < 2.05) { const k = (t - 1.75) / 0.3, h = Math.round(B.height * k); o.drawImage(Bf, L(B.width), T(B.height)); o.drawImage(B, 0, B.height - h, B.width, h, L(B.width), Math.round(y - h), B.width, h) } else { o.drawImage(B, L(B.width), T(B.height)); if (!e.told) { e.told = true; e.onDone() } if (t > 3) this.evoOver() } // it stands there until the figure itself has its new picture
  }
}
