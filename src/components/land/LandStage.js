/**
 * The picture and the hands of his land (owner 31 Dec 2026), on the canvas of the walk. It knows no rule: LandPlay.jsx says what a square asks for (cb.actAt) and does it (cb.work);
 * here he walks there by himself, swings the right tool, and a finger drawn over squares becomes a row of jobs.
 */
import { Stage } from '../walk/stage'
import { PROP } from '../../lib/walk/lands'
import { findPath, near, walkable } from '../../lib/walk/grid'
import { still, frame } from '../BattleScene'
import { SHEETS } from '../../lib/spriteSheets'
import { motionOn } from '../../lib/juice'
import { sfx } from '../../lib/sfx'
import { mirrorMon } from '../../lib/farmData'
import { GOODS } from '../../lib/land/herd'
import { BEAST_PIC, drawBeast, drawCrop, drawGood, drawTool, rowOf, TOOL } from './art'
const C = 32, mid = (j) => [j.x * C + 16, j.y * C + 20], rowIcon = (k) => { const r = rowOf(k); return r >= 0 ? ['crop', r] : GOODS[k] ? ['good', GOODS[k].i] : ['pic', k === 'fish' ? 'ld_fish' : `herb_${k}`] }
const SWING = { till: 'hoe', level: 'hoe', water: 'can', plant: 'seed', compost: 'compost', pick: 'basket', care: 'sickle', lay: 'mallet' }, SOUND = { till: 'dig', level: 'dig', water: 'pour', plant: 'rustle', compost: 'rustle', pick: 'pickup', care: 'rustle', lay: 'place' }
export class LandStage extends Stage {
  constructor(cv, cb) { super(cv, cb); this.jobs = []; this.beds = []; this.flat = []; this.fly = []; this.paint0 = null; this.ghost = null; this.hot = null; this.swing = null; this.pet = null; this.grid = null; this.herd = []; this.crew = []; this.yard = null }
  /** beds: what every tilled square looks like now; flat: stones of a path */
  setBeds(beds, flat) { this.beds = beds; this.flat = flat }

  /* ---------- hands ---------- */
  cellAt(cx, cy) { const [x, y] = this.toWorld(cx, cy); return [Math.floor(x / C), Math.floor(y / C)] }
  down(cx, cy, stick = false) {
    if (this.rod) return super.down(cx, cy); if (this.paused) return; const [x, y] = this.cellAt(cx, cy)
    if (this.ghost) { this.drag = 1; this.cb.onGhost?.(x, y); return }
    const pal = this.cb.onPal && this.whoAt(cx, cy); if (pal && this.cb.onPal(pal)) { this.drop(); this.me.hold = null; this.me.path = null; return }
    const act = this.cb.actAt?.(x, y); if (act) { this.jobs = this.jobs.filter((j) => j.act === act.act && j.s === act.s); this.paint0 = { ...act, x, y }; this.queue(act, x, y); this.me.hold = null; this.me.path = null; return }
    this.drop(); super.down(cx, cy, stick)
  }
  move(cx, cy) {
    if (this.rod) return; const [x, y] = this.cellAt(cx, cy); if (this.ghost) { if (this.drag) this.cb.onGhost?.(x, y); return }
    const p = this.paint0; if (!p) { super.move(cx, cy); this.hot = [x, y]; return } if (p.x === x && p.y === y) return
    const n = Math.max(Math.abs(x - p.x), Math.abs(y - p.y)), ox = p.x, oy = p.y; for (let i = 1; i <= n; i++) { const a = Math.round(ox + ((x - ox) * i) / n), b = Math.round(oy + ((y - oy) * i) / n), q = this.cb.actAt?.(a, b); if (q && q.act === p.act && q.s === p.s) this.queue(q, a, b) } p.x = x; p.y = y
  }
  /** while a finger draws a row the picture stands still: he may walk, but the square under the finger stays the same */
  camera(dt) { return this.paint0 && this.cam ? { k: this.cam.k, x: Math.round(this.cam.x), y: Math.round(this.cam.y) } : super.camera(dt) }
  up(cx, cy) { if (this.rod) return super.up(cx, cy); this.drag = 0; if (this.paint0) { this.paint0 = null; return } if (this.ghost) return; super.up(cx, cy) }
  queue(act, x, y) { if (this.jobs.some((j) => j.x === x && j.y === y)) return; this.jobs.push({ ...act, x, y }); if (this.jobs.length > 1) sfx('tick') }
  /** a whole bed at once: row by row, to and fro, from the side he stands on */
  all(list) {
    const a = this.me, ys = [...new Set(list.map((j) => j.y))].sort((p, q) => p - q); if (Math.abs(ys.at(-1) - a.y / C) < Math.abs(ys[0] - a.y / C)) ys.reverse(); this.drop(); let dir = 0
    this.jobs = ys.flatMap((y) => { const r = list.filter((j) => j.y === y).sort((p, q) => p.x - q.x); if (!dir) dir = Math.abs(r[0].x - a.x / C) <= Math.abs(r.at(-1).x - a.x / C) ? 1 : -1; if (dir < 0) r.reverse(); dir = -dir; return r })
  }
  drop() { this.jobs = []; this.paint0 = null; this.swing = null }
  key(k, on) { if (on && k !== 'run') this.drop(); super.key(k, on) }
  let() { super.let(); this.drop(); this.drag = 0 }

  /* ---------- work ---------- */
  step(dt) {
    const a = this.me, w = this.swing; if (this.rod) return super.step(dt)
    if (w) {
      w.t += dt; if (!w.done && w.t >= w.hit) { w.done = 1; w.n--; sfx({ axe: 'chop', pick: 'clash', sickle: 'rustle' }[w.job.act === 'clear' ? w.tool : ''] || SOUND[w.job.act] || 'rustle'); if (w.n > 0) this.puff(w.job, w.tool, 5); else { this.jobs.shift(); this.cb.work?.(w.job) } }
      if (w.t >= w.len) { if (w.n > 0) { w.t = 0; w.done = 0 } else this.swing = null } this.petStep(dt); return
    }
    const j = this.jobs[0]; if (j) {
      const [x, y] = mid(j), d = Math.hypot(x - a.x, (y - a.y) * 1.15)
      if (d <= 50) { a.path = null; a.v = 0; if (Math.abs(x - a.x) > 5) a.d = x < a.x ? -1 : 1; const now = this.cb.actAt?.(j.x, j.y); if (!now || now.act !== j.act || now.s !== j.s) { this.jobs.shift(); return } const quick = this.jobs.length > 3 ? 0.7 : 1; this.swing = { job: j, tool: j.tool || SWING[j.act], n: j.hits || 1, t: 0, hit: 0.15 * quick, len: 0.24 * quick }; return }
      if (!a.path) { const t = near(this.m, x, y + 6, this.shut, 70), p = t && findPath(this.m, [a.x, a.y], t, this.shut); if (!p?.length) { this.jobs.shift(); if (!this.jobs.length) this.cb.onStuck?.(); return } a.path = p; a.go = null }
    }
    super.step(dt); this.petStep(dt)
  }
  puff(j, tool, n = 8) { const [x, y] = mid(j); if (tool === 'axe') this.chips(x, y - 10, n, ['#a16232', '#d6a56b', '#6b4423']); else if (tool === 'pick') this.chips(x, y - 10, n, ['#94a3b8', '#cbd5e1', '#64748b']); else this.leaf(x, y - 8, n, ['#5fbf56', '#2f7d3a']) }
  /** what a deed looks like: one clear picture each */
  show(act, x, y, o = {}) {
    const X = x * C + 16, Y = y * C + 20; if (act === 'till' || act === 'level') this.chips(X, Y, 9, ['#7c4a2a', '#a9683c', '#5b3420'], 70)
    else if (act === 'water') for (let i = 0; i < 12; i++) this.parts.push({ k: 'dot', x: X + (Math.random() - 0.5) * 22, y: Y - 20 + Math.random() * 6, vx: (Math.random() - 0.5) * 10, vy: 20, g: 260, s: 2, c: i % 3 ? '#7dd3fc' : '#e0f2fe', life: 0.34, max: 0.34 })
    else if (act === 'plant' || act === 'compost') this.dust(X, Y, 7, act === 'plant' ? '#c9935a' : '#4a3020')
    else if (act === 'care') { this.leaf(X, Y - 14, 6, ['#86efac', '#4ade80']); this.word(X, Y - 34, o.th, '#bbf7d0', 0.8) }
    else if (act === 'clear') this.puff({ x, y }, o.tool, 12)
    else if (act === 'pick') { this.leaf(X, Y - 10, 7, ['#5fbf56', '#2f7d3a']); if (o.quiet) { if (o.n) this.num(X, Y - 30, `+${o.n}`, 'heal', 0.8); return } this.fly.push({ k: o.k, x: X, y: Y - 16, t: this.t }); this.num(X, Y - 30, `+${o.n}`, 'heal', o.stars === 3 ? 1.2 : 0.95) }
  }
  /** something flies into his basket */
  gain(k, x, y, n) { this.fly.push({ k, x, y, t: this.t }); this.num(x, y - 14, `+${n}`, 'heal', 1); sfx('pickup') }
  /* ---------- who lives here ---------- */
  /** list = [{ id, k: animal | mon: monster, home: [x, y] px, mark: picture of what is ready, hungry, nm }]: those who are already here keep their place */
  setHerd(list) { const was = Object.fromEntries(this.herd.map((h) => [h.id, h])); this.herd = list.map((q, i) => ({ x: q.home[0] + ((i * 37) % 60) - 30, y: q.home[1] + 14 + ((i * 23) % 30), d: i % 2 ? 1 : -1, st: 'idle', t: (i * 0.7) % 3, leg: 0, hop: 0, ...was[q.id], ...q })) }
  /** list = [{ id, home }]: the soldiers; tasks come one after the other with work() */
  setCrew(list) { const was = Object.fromEntries(this.crew.map((h) => [h.id, h])); this.crew = list.map((q, i) => ({ x: q.home[0] + i * 26 - 30, y: q.home[1] + 12, d: 1, leg: 0, todo: [], w: 0, ...was[q.id], ...q })) }
  /** what they have just done is played out: they go there and do it */
  play(did) { for (const q of did) { const c = this.crew.find((x) => x.id === q.who); if (!c) continue; const h = q.id && (q.id === 'pond' ? this.yard && { x: this.yard.x, y: this.yard.y + 10 } : this.herd.find((x) => x.id === q.id)); const x = q.x != null ? q.x * C + 16 : h?.x, y = q.y != null ? q.y * C + 24 : h?.y; if (x == null) continue; c.todo.push({ ...q, X: x, Y: y }); if (c.todo.length > 5) c.todo.shift() } }
  herdStep(dt) {
    const a = this.me, night = this.life?.sky?.id === 'night'
    for (const h of this.herd) {
      h.t -= dt; h.hop = Math.max(0, h.hop - dt); if (h.st === 'go') { const dx = h.tx - h.x, dy = h.ty - h.y, d = Math.hypot(dx, dy), v = h.mon ? 34 : { hen: 40, duck: 30, sheep: 24, cow: 20 }[h.k] || 30; if (d < 3 || h.t <= 0) { h.st = 'idle'; h.t = 1.5 + Math.random() * 4 } else { const nx = h.x + (dx / d) * v * dt, ny = h.y + (dy / d) * v * 0.85 * dt; if (walkable(this.m, nx, ny, this.shut) && !this.beds.some((b) => b.v.crop && Math.abs(b.x * C + 16 - nx) < 16 && Math.abs(b.y * C + 18 - ny) < 14)) { h.x = nx; h.y = ny; h.leg += v * dt; if (Math.abs(dx) > 2) h.d = dx > 0 ? 1 : -1 } else { h.st = 'idle'; h.t = 0.4 } } }
      else if (h.t <= 0) { const eat = !h.mon && h.st !== 'eat' && Math.random() < 0.4; if (eat) { h.st = 'eat'; h.t = 1.6 + Math.random() * 3 } else { const far = Math.hypot(h.x - h.home[0], h.y - h.home[1]) > 110, an = Math.random() * 6.283, r = 24 + Math.random() * 60; h.tx = far ? h.home[0] + Math.cos(an) * 40 : h.x + Math.cos(an) * r; h.ty = far ? h.home[1] + 30 : h.y + Math.sin(an) * r * 0.8; h.st = 'go'; h.t = 4 } }
      if (night && !h.mon && h.st === 'idle' && h.t > 0.5) h.st = 'sleep'; if (!night && h.st === 'sleep') { h.st = 'idle'; h.t = Math.random() * 2 }
      if (Math.hypot(a.x - h.x, a.y - h.y) < 40 && h.st !== 'sleep' && h.st !== 'go') h.d = a.x > h.x ? 1 : -1
    }
    for (const c of this.crew) {
      const j = c.todo[0]; if (c.w > 0) { c.w -= dt; if (c.w <= 0 && j) { c.todo.shift(); this.show(j.act === 'gather' || j.act === 'gift' ? 'pick' : j.act, (j.X - 16) / C, (j.Y - 24) / C, { k: j.k, n: j.n, tool: 'axe', quiet: 1 }) } continue }
      const tx = j ? j.X - 18 * (c.d || 1) : c.rx ?? c.home[0], ty = j ? j.Y : c.ry ?? c.home[1] + 26, dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy); c.on = d > 6
      if (c.on) { const v = Math.max(62, Math.min(170, d * 0.9)) * dt; c.x += (dx / d) * Math.min(d, v); c.y += (dy / d) * Math.min(d, v); c.leg += v; if (Math.abs(dx) > 3) c.d = dx > 0 ? 1 : -1 } else if (j) { c.d = j.X >= c.x ? 1 : -1; c.w = 0.5 } else { c.rt = (c.rt || 0) - dt; if (c.rt <= 0) { c.rt = 3 + Math.random() * 6; const an = Math.random() * 6.283; c.rx = c.home[0] + Math.cos(an) * 70; c.ry = c.home[1] + 26 + Math.sin(an) * 26 } }
    }
  }
  /** the animal or monster under a finger */
  whoAt(cx, cy) { const [x, y] = this.toWorld(cx, cy); let best = null, d = 26; for (const h of this.herd) { const e = Math.hypot(h.x - x, h.y - 16 - y); if (e < d) { d = e; best = h } } return best }
  petStep(dt) { this.herdStep(dt); const p = this.pet; if (!p) return; if (p.dig) { const g = p.dig, dx = g.x - p.x, dy = g.y - p.y, d = Math.hypot(dx, dy); if (g.n) { g.t += dt; if (g.t > 0.22) { g.t = 0; g.n--; sfx('dig'); this.chips(p.x + p.d * 8, p.y, 7, ['#7c4a2a', '#a9683c', '#5b3420'], 60) } if (!g.n) { p.dig = null; this.cb.onDig?.(g) } return } p.on = d > 5; if (p.on) { const v = Math.min(d, 210 * dt); p.x += (dx / d) * v; p.y += (dy / d) * v; p.leg += v; if (Math.abs(dx) > 3) p.d = dx > 0 ? 1 : -1 } else { g.n = 5; g.t = 0 } return } const a = this.me, tx = a.x - a.d * 34, ty = a.y + 8, dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy); if (d > 260) { p.x = tx; p.y = ty; return } p.on = p.on ? d > 10 : d > 46; if (p.on) { const v = Math.min(d * 3.2, 190) * dt; p.x += (dx / d) * v; p.y += (dy / d) * v; p.leg += v; if (Math.abs(dx) > 3) p.d = dx > 0 ? 1 : -1 } }

  /* ---------- the picture ---------- */
  floor(g, x0, y0, x1, y1) {
    const see = (x, y) => (x + 1) * C > x0 && x * C < x1 && (y + 1) * C > y0 && y * C < y1, soil = still('land_soil'), stone = still('ld_path')
    if (stone) for (const b of this.flat) if (see(b.x, b.y)) g.drawImage(stone, b.x * C, b.y * C)
    if (soil) for (const b of this.beds) if (see(b.x, b.y)) g.drawImage(soil, ((b.v.crop && !b.v.dry ? 1 : 0) + (b.v.m ? 2 : 0)) * 32, 0, 32, 32, b.x * C, b.y * C, C, C)
    if (this.grid) { const { lots, may } = this.grid; g.fillStyle = 'rgba(255,255,255,.16)'; for (const [a, b, w, h] of lots) { for (let i = 0; i <= w; i++) g.fillRect((a + i) * C, b * C, 1, h * C); for (let j = 0; j <= h; j++) g.fillRect(a * C, (b + j) * C, w * C, 1) } if (this.hot && may) { g.fillStyle = may(...this.hot) ? 'rgba(134,239,172,.35)' : 'rgba(248,113,113,.28)'; g.fillRect(this.hot[0] * C, this.hot[1] * C, C, C) } }
    g.fillStyle = '#fde68a'; for (const j of this.jobs) if (see(j.x, j.y)) { const X = j.x * C, Y = j.y * C; for (const [a, b] of [[1, 1], [25, 1], [1, 29], [25, 29]]) g.fillRect(X + a, Y + b, 6, 2); for (const [a, b] of [[1, 1], [29, 1], [1, 25], [29, 25]]) g.fillRect(X + a, Y + b, 2, 6) }
    const G = this.ghost; if (G) for (let j = 0; j < G.h; j++) for (let i = 0; i < G.w; i++) { g.fillStyle = G.ok ? 'rgba(74,222,128,.42)' : 'rgba(248,113,113,.45)'; g.fillRect((G.x + i) * C + 1, (G.y - j) * C + 1, C - 2, C - 2) }
  }
  stand(L, g, x0, y0, x1, y1) {
    const t = this.t, full = motionOn().full
    for (const b of this.beds) { const v = b.v; if (!v.crop || (b.x + 1) * C < x0 || b.x * C > x1 || (b.y + 1) * C < y0 || b.y * C - 20 > y1) continue
      const X = b.x * C + 16, Y = b.y * C + 26; L.push([Y, () => { const lean = full && v.stage ? Math.sin(t * 1.5 + b.x * 0.7 + b.y * 0.4) * 0.035 - this.life.breeze(t, X) * 0.05 : 0, hop = v.ripe && full ? Math.max(0, Math.sin(t * 3.2 + b.x * 1.1)) ** 6 * 2 : 0; drawCrop(g, v.crop.id, v.stage, X, Y - hop, lean) }]) }
    for (const h of this.herd) if (h.x > x0 - 40 && h.x < x1 + 40 && h.y > y0 - 10 && h.y < y1 + 60) L.push([h.y, () => {
      if (h.mon) { const im = this.monPic(h.mon, h.glow, 'anim', Math.floor(t * 5 + h.leg / 12)); if (im) { const s = h.small ? 46 : 56, right = !mirrorMon(h.mon, h.glow); this.shadow(g, h.x, h.y, s * 0.24); g.save(); g.translate(Math.round(h.x), Math.round(h.y + 4 - (h.hop ? Math.sin(h.hop * 7.8) * 9 : 0))); if (h.d > 0 !== right) g.scale(-1, 1); g.drawImage(im, -s / 2, -s, s, s); g.restore() } }
      else { this.shadow(g, h.x, h.y, BEAST_PIC[h.k][3] * 0.34); drawBeast(g, h.k, h.st === 'go' ? 1 + (Math.floor(h.leg / 7) % 2) : h.st === 'eat' ? (Math.sin(t * 6 + h.leg) > -0.4 ? 3 : 0) : h.st === 'sleep' ? 4 : 0, h.x, h.y - (h.hop ? Math.sin(h.hop * 7.8) * 7 : 0), h.d) }
      const top = h.y - (h.mon ? 58 : BEAST_PIC[h.k][3]) - 8 + Math.round(Math.sin(t * 3 + h.leg) * 1.2); if (h.mark != null) { g.fillStyle = '#1b1030'; g.fillRect(Math.round(h.x) - 11, top - 11, 22, 20); g.fillRect(Math.round(h.x) - 2, top + 9, 4, 3); g.fillStyle = '#fff7ed'; g.fillRect(Math.round(h.x) - 10, top - 10, 20, 18); drawGood(g, h.mark, h.x, top - 1, 18) }
    }])
    for (const c of this.crew) L.push([c.y, () => { const n = `${c.id}_idle`, im = SHEETS[n] ? frame(n, Math.floor(t * 6 + c.x * 0.1)) : still(c.id); if (!im) return; const hop = c.on && full ? Math.abs(Math.sin(c.leg / 9)) * 3 : c.w > 0 ? Math.sin(c.w * 12) * 2 : 0; this.shadow(g, c.x, c.y, 12); g.save(); g.translate(Math.round(c.x), Math.round(c.y + 2 - hop)); if (c.d < 0) g.scale(-1, 1); g.drawImage(im, -28, -56, 56, 56); g.restore(); if (c.w > 0) { g.save(); g.translate(Math.round(c.x + c.d * 12), Math.round(c.y - 20)); g.scale(c.d, 1); g.rotate(0.9 - c.w * 3); drawTool(g, TOOL[SWING[c.todo[0]?.act] || 'sickle'] ?? 4, -4, -26, 24); g.restore() } }])
    const y = this.yard; if (y) L.push([y.y - 1 + 0.5, () => { g.save(); g.beginPath(); g.ellipse(y.x, y.y - 40, 58, 23, 0, 0, 7); g.clip(); y.fish.forEach((f, i) => { const im = f.im; if (!im?.width) return; const n = y.fish.length, u = t * 0.2 * (i % 2 ? 1 : -0.8) + (i * 6.283) / n, r = i % 2 ? 0.5 : 0.92, X = y.x + Math.cos(u) * 44 * r, Y = y.y - 40 + Math.sin(u) * 17 * r, z = f.z; g.save(); g.translate(Math.round(X), Math.round(Y)); g.scale(Math.sin(u) * (i % 2 ? 1 : -1) > 0 ? -1 : 1, 1); g.globalAlpha = 0.9; g.drawImage(im, -z / 2, -z / 4, z, z / 2); g.restore() }); g.restore(); if (y.mark != null) { const top = y.y - 78 + Math.round(Math.sin(t * 3) * 1.2); g.fillStyle = '#1b1030'; g.fillRect(y.x - 11, top - 11, 22, 20); g.fillStyle = '#fff7ed'; g.fillRect(y.x - 10, top - 10, 20, 18); if (y.mark === 'fish') { const im = still('ld_fish'); if (im) g.drawImage(im, y.x - 9, top - 9, 18, 16) } else drawGood(g, y.mark, y.x, top - 1, 18) } }])
    const p = this.pet; if (p) L.push([p.y, () => { const n = `${p.pic}_${p.on ? 'run' : 'idle'}`, im = SHEETS[n] ? frame(n, Math.floor(p.on ? p.leg / 9 : t * 5)) : still(p.pic); if (!im) return; this.shadow(g, p.x, p.y, 9); const s = 34 / im.height; g.save(); g.translate(Math.round(p.x), Math.round(p.y + 3)); if (p.d < 0) g.scale(-1, 1); g.drawImage(im, -im.width * s / 2, -34, im.width * s, 34); g.restore() }])
    const G = this.ghost; if (G) L.push([(G.y + 1) * C + 900, () => { const P = PROP[G.prop], im = still(P?.img || G.prop); if (!im) return; g.globalAlpha = G.ok ? 0.86 : 0.5; const w = P?.w || 32, h = P?.h || 32; g.drawImage(im, Math.round((G.x + G.w / 2) * C - w / 2), Math.round((G.y + 1) * C - h + (P ? 1 : 0)), w, h); g.globalAlpha = 1 }])
    const w = this.swing, a = this.me; if (w) L.push([a.y + 0.4, () => { const i = TOOL[w.tool] ?? 0, u = Math.min(1, w.t / w.hit), can = w.tool === 'can', soft = ['seed', 'compost', 'basket'].includes(w.tool), an = can ? 0.5 * u : soft ? 0.25 * u : -1.1 + 1.9 * u * u; g.save(); g.translate(Math.round(a.x + a.d * 9), Math.round(a.y - 20)); g.scale(a.d, 1); g.rotate(an); drawTool(g, i, soft || can ? 0 : -4, soft ? -10 : can ? -14 : -28, 28); g.restore() }])
  }
  /** what a plant asks for, and what flies into the basket */
  above(g, c) {
    const t = this.t; g.setTransform(c.k, 0, 0, c.k, c.x, c.y); if (this.rod) return
    for (const b of this.beds) if (b.v.want) { const X = b.x * C + 16, Y = b.y * C - 8 + Math.round(Math.sin(t * 4 + b.x) * 1.5); g.fillStyle = '#1b1030'; g.fillRect(X - 9, Y - 9, 18, 15); g.fillRect(X - 2, Y + 6, 4, 3); g.fillStyle = '#fff7ed'; g.fillRect(X - 8, Y - 8, 16, 13); want(g, b.v.want, X, Y) }
    for (const f of this.fly) { const u = Math.min(1, (t - f.t) / 0.62), e = u * u, x = f.x + (this.me.x - f.x) * e, y = f.y - Math.sin(Math.min(1, u * 1.15) * Math.PI) * 26 + (this.me.y - 26 - f.y) * e, r = rowIcon(f.k), im = still(r[0] === 'crop' ? 'land_crops' : r[0] === 'good' ? 'land_goods' : r[1]); if (!im) continue; if (r[0] === 'good') { drawGood(g, r[1], x, y, 26); continue } if (r[0] === 'crop') g.drawImage(im, 160, r[1] * 44, 40, 44, Math.round(x - 16), Math.round(y - 18), 32, 35); else g.drawImage(im, Math.round(x - 13), Math.round(y - 13), 26, 26) }
    this.fly = this.fly.filter((f) => t - f.t < 0.62)
  }
}
/** three small signs in hard pixels: a tuft, a beetle, a prop */
function want(g, k, x, y) {
  const R = (c, l) => { g.fillStyle = c; for (const [a, b, w, h] of l) g.fillRect(x + a, y + b, w, h) }
  if (k === 'weed') R('#15803d', [[-5, -4, 2, 7], [-1, -6, 2, 9], [3, -4, 2, 7], [-3, 1, 6, 2]]); else if (k === 'bug') { R('#991b1b', [[-4, -4, 8, 7], [-2, -6, 4, 2]]); R('#1b1030', [[-1, -4, 1, 7], [-6, -3, 2, 1], [4, -3, 2, 1], [-6, 1, 2, 1], [4, 1, 2, 1]]) } else { R('#92400e', [[-1, -6, 2, 9]]); R('#15803d', [[-5, -3, 4, 2], [1, -5, 4, 2], [1, 0, 4, 2]]) }
}
