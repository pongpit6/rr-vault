/**
 * Fishing on the spot (owner 31 Dec 2026), drawn into the walk by the stage (stage.rod): three shadows before the landing, the float where his finger lands, the dive, the fight.
 * Rules and numbers: lib/land/water.js. One thumb: tap the water to cast, tap when the float goes under, hold to pull, let go while the fish runs.
 */
import * as WT from '../../lib/land/water'
import { still } from '../BattleScene'
import { sfx } from '../../lib/sfx'
import { motionOn } from '../../lib/juice'
import { drawTool, TOOL } from './art'
const cl = (a, b, x) => Math.max(a, Math.min(b, x)), hyp = Math.hypot, LEN = [18, 26, 36, 50]
export class FishShow {
  /** spot = { x, y: his feet, area: [x, y, w, h] of the water, px }, cb: say(state), end(result), look() → the next three shadows, tr: upgrades */
  constructor(spot, cb, tr) { this.spot = spot; this.cb = cb; this.tr = tr; this.t = 0; this.mode = 'look'; this.hold = false; this.fresh(); const [a, b, w, h] = spot.area; this.gx = (spot.x + a + w / 2) / 2 + (a > spot.x ? 26 : 0); this.gy = (spot.y + b + h / 2) / 2; this.d = a + w / 2 >= spot.x ? 1 : -1 }
  /** three new shadows */
  fresh() { const l = this.cb.look(), [a, b, w, h] = this.spot.area; this.key = l.key; this.fish = l.list.map((f, i) => ({ ...f, x: a + w * (0.22 + 0.28 * i), y: b + h * (0.25 + 0.5 * ((i * 0.37 + 0.2) % 1)), an: i * 2, sp0: 13 + 6 * i, tx: null, shy: 0, miss: 0, a: 0 })); this.set('look') }
  set(m) { this.mode = m; this.at = this.t; this.cb.say?.(m, this) }
  tip() { const s = this.spot; return [s.x + this.d * 30, s.y - 40 + (this.S ? this.S.T * 12 : 0)] }

  /* ---------- one thumb ---------- */
  down(x, y) { this.hold = true; if (this.mode === 'look') { if (x == null) this.aim(); else this.cast(x, y) } else if (this.mode === 'wait') this.strike() }
  up() { this.hold = false }
  /** without a finger on the water (button, space): in front of the nearest fish that is not afraid */
  aim() { const l = this.fish.filter((f) => !f.gone && f.shy <= 0).sort((p, q) => hyp(p.x - this.spot.x, p.y - this.spot.y) - hyp(q.x - this.spot.x, q.y - this.spot.y)), f = l[(this.pickN || 0) % Math.max(1, l.length)]; if (f) this.cast(f.x + Math.cos(f.an) * 26, f.y + Math.sin(f.an) * 16) }
  cast(x, y) { const [a, b, w, h] = this.spot.area; this.fl = { x: cl(a + 6, a + w - 6, x), y: cl(b + 8, b + h - 6, y), t: this.t, z: 0 }; this.goal = null; sfx('whoosh'); this.set('fly') }
  strike() {
    const g = WT.strike((this.t - this.biteAt) * 1000 - this.bt.dive, this.bt.open), f = this.goal; if (!f) return
    if (g === 'perfect' || g === 'good') { sfx(g === 'perfect' ? 'tap_perfect' : 'hook'); this.S = WT.hooked(this.seed, f.sp, g, this.tr); this.d0 = hyp(f.x - this.tip()[0], f.y - this.tip()[1]); this.from = [f.x, f.y]; this.word = g === 'perfect' ? 'PERFECT' : 'ติดแล้ว!'; this.shake = 1; this.set('reel'); return }
    sfx('tap_miss'); this.lose(f, g)
  }
  /** too early or too late: the fish swims off; the second time it stays away */
  lose(f, why) { f.shy = 2.4; f.miss++; f.come = 0; if (f.miss >= 2) f.gone = this.t; this.goal = null; this.fl = null; this.word = why === 'early' ? 'เร็วไป' : 'ช้าไป'; if (this.fish.every((q) => q.gone)) { this.set('gone'); this.cb.end({ sp: f.sp, zone: f.zone, caught: false, played: false }); return } this.set('look') }

  /* ---------- time ---------- */
  step(dt, stage) {
    this.t += dt; const [a, b, w, h] = this.spot.area; this.shake = Math.max(0, (this.shake || 0) - dt * 3)
    for (const f of this.fish) {
      if (f === this.goal && this.mode === 'reel') continue; f.a = f.gone ? Math.max(0, f.a - dt * 1.5) : Math.min(1, f.a + dt * 1.2); f.shy = Math.max(0, f.shy - dt)
      if (f === this.goal && f.come) { const dx = this.fl.x - f.x, dy = this.fl.y - f.y, q = hyp(dx, dy), stop = LEN[f.size] * 0.5 + 3; f.an = Math.atan2(dy, dx); if (q > stop) { const v = Math.min(62, q * 1.8 + 14) * dt; f.x += (dx / q) * v; f.y += (dy / q) * v } else if (this.mode === 'swim') { this.seed = `${this.key}:${f.sp}:${f.miss}`; this.bt = WT.bite(this.seed, f.sp, this.tr); this.biteAt = this.t; this.nib = 0; this.dove = false; this.set('wait') } continue }
      if (f.tx == null || hyp(f.tx - f.x, f.ty - f.y) < 12 || f.shy > 2.3) { f.tx = a + 12 + Math.random() * (w - 24); f.ty = b + 12 + Math.random() * (h - 24) }
      const want = Math.atan2(f.ty - f.y, f.tx - f.x), turn = Math.atan2(Math.sin(want - f.an), Math.cos(want - f.an)); f.an += cl(-2.2 * dt, 2.2 * dt, turn) * (f.shy ? 3 : 1); const v = f.sp0 * (f.shy ? 5 : 1) * dt; f.x = cl(a + 4, a + w - 4, f.x + Math.cos(f.an) * v); f.y = cl(b + 4, b + h - 4, f.y + Math.sin(f.an) * v * 0.8)
    }
    const F = this.fl
    if (this.mode === 'fly' && this.t - this.at > 0.42) { sfx('plop'); stage.parts.push({ k: 'pic', name: 'ld_splash', x: F.x, y: F.y - 6, z: 22, life: 0.28, max: 0.28 }); const l = this.fish.filter((f) => !f.gone && f.shy <= 0), hit = l.find((f) => hyp(f.x - F.x, f.y - F.y) < LEN[f.size] * 0.34); if (hit) { hit.shy = 2.6; stage.word(F.x, F.y - 20, 'ลงใส่หัว ปลาตกใจ', '#fca5a5', 0.8) } this.set('float') }
    else if (this.mode === 'float') { const far = this.t - this.at, l = this.fish.filter((f) => !f.gone && f.shy <= 0).sort((p, q) => hyp(p.x - F.x, p.y - F.y) - hyp(q.x - F.x, q.y - F.y)), f = l[0]; if (f && (hyp(f.x - F.x, f.y - F.y) < 96 || far > 1.6)) { this.goal = f; f.come = 1; this.set('swim') } }
    else if (this.mode === 'wait') { const ms = (this.t - this.biteAt) * 1000; if (this.nib < this.bt.nibbles.length && ms >= this.bt.nibbles[this.nib]) { this.nib++; F.dip = this.t; sfx('tick') } if (!this.dove && ms >= this.bt.dive) { this.dove = true; sfx('bite'); this.cb.say?.('dive', this) } if (ms > this.bt.dive + this.bt.open) this.lose(this.goal, 'late') }
    else if (this.mode === 'reel') {
      const S = this.S, f = this.goal, run = S.run, soon = S.soon; WT.reel(S, this.hold, dt); if (S.run && !run) { sfx('splash'); this.cb.say?.('run', this) } else if (!S.run && run) this.cb.say?.('rest', this); else if (S.soon && !soon) { this.cb.say?.('soon', this); sfx('tick') }
      const [x1, y1] = [this.spot.x + this.d * 34, this.spot.y + 2], u = cl(0, 1.2, S.d / 100), side = Math.sin(this.t * (S.run ? 5 : 1.6)) * (S.run ? 16 : 6) * u; const tx = x1 + (this.from[0] - x1) * u, ty = y1 + (this.from[1] - y1) * u + side; f.an = S.run ? Math.atan2(this.from[1] - y1, this.from[0] - x1) + Math.sin(this.t * 9) * 0.4 : Math.atan2(y1 - f.y, x1 - f.x) + Math.sin(this.t * 4) * 0.2; f.x += (tx - f.x) * Math.min(1, dt * 7); f.y += (ty - f.y) * Math.min(1, dt * 7); F.x = f.x; F.y = f.y
      this.tk = (this.tk || 0) + dt; if (S.run && this.tk > 0.12) { this.tk = 0; for (let i = 0; i < 3; i++) stage.parts.push({ k: 'dot', x: f.x + (Math.random() - 0.5) * 16, y: f.y - 4, vx: (Math.random() - 0.5) * 60, vy: -50 - Math.random() * 40, g: 220, s: 2, c: i ? '#e0f2fe' : '#7dd3fc', life: 0.4, max: 0.4 }) } else if (this.hold && !S.run && this.tk > 0.16) { this.tk = 0; sfx('reel') } if (S.T > 0.86 && this.t - (this.cr || 0) > 0.4) { this.cr = this.t; sfx('strain'); }
      if (S.saved && !this.told) { this.told = 1; stage.word(this.spot.x, this.spot.y - 70, 'เบรกรอกช่วยไว้!', '#fde68a') }
      if (S.end) { const grade = WT.gradeOf(S), ok = S.end === 'in'; this.hold = false; if (ok) { sfx('splash'); sfx('catch'); stage.parts.push({ k: 'pic', name: 'ld_splash', x: f.x, y: f.y - 8, z: 40, life: 0.4, max: 0.4 }) } else { sfx(S.end === 'snap' ? 'snap' : 'fail'); stage.shake = Math.max(stage.shake, 0.7) } f.gone = this.t; this.fl = null; this.S = null; this.goal = null; const res = { sp: f.sp, zone: f.zone, grade: grade || 'good', g: WT.grams(this.seed, f.sp, grade), caught: ok, played: true, why: S.end, secs: S.t }; this.set('done'); this.cb.end(res) }
    }
    if (motionOn().full && Math.random() < dt * 0.5) { const f = this.fish.find((q) => !q.gone); if (f && this.mode === 'look') this.rip = [...(this.rip || []).slice(-3), { x: f.x, y: f.y, t: this.t }] }
  }

  /* ---------- the picture ---------- */
  draw(L, g, stage) {
    const s = this.spot, t = this.t, F = this.fl, S = this.S, T = S?.T || 0
    // on a frozen lake he opens the ice first: dark water with a broken rim
    if (stage.m?.ice) { const [a, b, w, h] = s.area, k = Math.min(1, t / 0.5), cx = a + w / 2, cy = b + h / 2, ring = (q) => { g.beginPath(); for (let i = 0; i < 18; i++) { const u = (i / 18) * Math.PI * 2, r = q * k * (1 + 0.07 * Math.sin(i * 2.7) + 0.05 * Math.cos(i * 5.1)); g.lineTo(Math.round(cx + Math.cos(u) * (w / 2) * r), Math.round(cy + Math.sin(u) * (h / 2) * r)) } g.closePath() }
      L.push([-101, () => { for (const [q, c] of [[1.1, '#f8fdff'], [1.05, '#8fc7e8'], [1, '#1f5f93'], [0.86, '#174b7a']]) { ring(q); g.fillStyle = c; g.fill() } g.fillStyle = 'rgba(224,242,254,.5)'; for (let i = 0; i < 6; i++) g.fillRect(Math.round(cx + Math.cos(i * 2.1) * w * 0.3), Math.round(cy + Math.sin(i * 1.7 + 1) * h * 0.28 + Math.sin(t * 1.5 + i)), 8, 1) }]) }
    // shadows lie on the water, under everything that stands
    L.push([-99, () => { for (const r of this.rip || []) { const u = (t - r.t) / 1.1; if (u > 1) continue; g.strokeStyle = `rgba(224,242,254,${0.7 * (1 - u)})`; g.lineWidth = 1; g.beginPath(); g.ellipse(Math.round(r.x), Math.round(r.y), 4 + u * 14, 2 + u * 6, 0, 0, 7); g.stroke() }
      for (const f of this.fish) { if (f.a <= 0) continue; const im = still(`ld_sh${f.size}`); if (!im) continue; g.save(); g.globalAlpha = f.a * (f === this.goal ? 0.85 : 0.62); g.translate(Math.round(f.x), Math.round(f.y)); g.rotate(f.an); g.scale(1, 1 + Math.sin(t * (f.shy ? 16 : 5) + f.sp0) * 0.12); g.drawImage(im, -im.width / 2, -im.height / 2); g.restore() } }])
    const lean = S ? (this.hold ? -0.12 : -0.05) * this.d : 0
    L.push([s.y + 0.1, () => { stage.shadow(g, s.x, s.y, 14); g.save(); g.translate(s.x, s.y); g.rotate(lean); g.translate(-s.x, -s.y); stage.actor(g, 'knight', 'idle', t * 5, s.x, s.y, this.d); g.restore() }])
    L.push([s.y + 900, () => {
      const [hx, hy] = [s.x + this.d * 9, s.y - 19], cast = this.mode === 'fly' ? cl(0, 1, (t - this.at) / 0.42) : 1, back = this.mode === 'fly' && cast < 0.35 ? -1 : 1; let ex = hx + this.d * back * (30 - T * 6), ey = hy - 26 + T * 24 + (back < 0 ? 4 : 0), bx = hx + this.d * back * (20 + T * 6), by = hy - 22 - T * 5
      // the rod bends with the pull
      const P = []; for (let i = 0; i <= 12; i++) { const u = i / 12, a = (1 - u) ** 2, b = 2 * u * (1 - u), c = u * u; P.push([a * (hx - this.d * 7) + b * bx + c * ex, a * (hy + 9) + b * by + c * ey]) } for (const [c, w] of [['#1b1030', 4], ['#c98a4a', 2]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke() }
      if (!F) return; let fx = F.x, fy = F.y; if (this.mode === 'fly') { fx = ex + (F.x - ex) * cast; fy = ey + (F.y - ey) * cast - Math.sin(cast * Math.PI) * 46 }
      const sag = S ? (1 - T) * 16 : 12, col = T > 0.86 ? '#f87171' : T > 0.62 ? '#fdba74' : '#f8fafc'; g.strokeStyle = col; g.lineWidth = T > 0.86 ? 1.6 : 1; g.beginPath(); g.moveTo(ex, ey); g.quadraticCurveTo((ex + fx) / 2, (ey + fy) / 2 + sag, fx, fy); g.stroke()
      if (this.mode === 'reel') return; const dip = this.dove && this.mode === 'wait' ? 9 : F.dip && t - F.dip < 0.18 ? 4 : Math.sin(t * 3) * 1, im = still('ld_float'); if (im && !(this.dove && this.mode === 'wait')) { g.save(); if (this.mode !== 'fly') { g.beginPath(); g.rect(fx - 12, fy - 30, 24, 32); g.clip() } g.drawImage(im, Math.round(fx - 4), Math.round(fy - 11 + dip)); g.restore() }
      if (this.mode !== 'fly') { g.strokeStyle = 'rgba(224,242,254,.8)'; g.lineWidth = 1; g.beginPath(); g.ellipse(Math.round(fx), Math.round(fy + 1), 6 + (dip > 3 ? 5 : 0), 2.5 + (dip > 3 ? 2 : 0), 0, 0, 7); g.stroke() }
      if (this.dove && this.mode === 'wait') { g.fillStyle = '#1b1030'; g.fillRect(fx - 5, fy - 40, 10, 26); g.fillStyle = '#fde047'; g.fillRect(fx - 3, fy - 38, 6, 13); g.fillRect(fx - 3, fy - 22, 6, 6) }
    }])
    if (this.mode === 'look' || this.mode === 'done') L.push([s.y + 0.2, () => { if (this.mode === 'done') drawTool(g, TOOL.bucket, s.x - this.d * 34 - 12, s.y - 20, 24) }])
  }
}
