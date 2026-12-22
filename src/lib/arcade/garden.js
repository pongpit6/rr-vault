/** Garden rush, the gentle one: slide water over dry beds, brush bugs away, sweep ripe herbs in one long combo. Nothing dies. */
import { base, emit, addCombo, clamp } from './kit.js'

export const COLS = 4, ROWS = 3
const NEED = ['water', 'bug', 'ripe', 'weed']
export function init(seed, { hard = 0, focus = null } = {}) { return Object.assign(base(seed, 45), { cells: Array.from({ length: COLS * ROWS }, () => ({ k: null, t: 0, life: 0, p: 0 })), next: 0.6, cur: 5, served: 0, missed: 0, focus, hard, chainT: 0 }) }
function serve(s, i, amount) {
  const c = s.cells[i]; if (!c?.k) return
  c.p += amount; if (c.p < 1) { emit(s, c.k === 'water' ? 'drip' : 'pat', { i }); return }
  s.served++; s.combo = s.chainT > 0 ? s.combo : 0; addCombo(s); s.chainT = 2.2; s.score += 20 + 5 * Math.min(12, s.combo); emit(s, 'serve', { i, need: c.k, combo: s.combo }); c.k = null; c.p = 0; c.t = 0
}
export function step(s, inp, dt) {
  if (s.over) return
  s.t += dt; s.next -= dt; s.chainT = Math.max(0, s.chainT - dt)
  if (s.next <= 0 && s.t < s.dur - 2.5) { s.next = Math.max(0.42, 1.05 - s.t * 0.012 - 0.05 * s.hard) * s.r.range(0.7, 1.2); const free = s.cells.map((c, i) => (c.k ? -1 : i)).filter((i) => i >= 0); if (free.length) { const i = s.r.pick(free), k = s.focus && s.r() < 0.45 ? s.focus : s.r.pick(NEED); s.cells[i] = { k, t: 0, life: s.r.range(5, 7), p: 0 }; emit(s, 'need', { i, need: k }) } }
  s.cells.forEach((c, i) => { if (!c.k) return; c.t += dt; if (c.t >= c.life) { s.missed++; c.k = null; c.p = 0; emit(s, 'wilt', { i }) } })
  // a finger (or the mouse held down) works every bed it passes over; keys move a cursor and act
  if (inp.cell != null && inp.cell >= 0 && inp.cell < COLS * ROWS) { s.cur = inp.cell; serve(s, inp.cell, inp.cellTap ? 1 : dt * 7) }
  const at = inp.drag || inp.tap; if (at) { const x = Math.floor(at.x * COLS), y = Math.floor(((at.y - 0.16) / 0.78) * ROWS); if (x >= 0 && x < COLS && y >= 0 && y < ROWS) { const i = y * COLS + x; s.cur = i; serve(s, i, inp.tap ? 1 : dt * 5.5) } }
  if (inp.press.left && s.cur % COLS) s.cur--; if (inp.press.right && s.cur % COLS < COLS - 1) s.cur++; if (inp.press.up && s.cur >= COLS) s.cur -= COLS; if (inp.press.down && s.cur < COLS * (ROWS - 1)) s.cur += COLS
  if (inp.press.a) serve(s, s.cur, 1)
  if (s.t >= s.dur) { s.over = true; emit(s, 'end') }
}
export const boost = (s) => { s.cells.forEach((c, i) => c.k && serve(s, i, 1)) }
export function result(s) { return { q: clamp((s.served / Math.max(1, s.served + s.missed)) * 0.85 + 0.15 * Math.min(1, s.best / 12), 0, 1), score: s.score, lines: [`ดูแลได้ ${s.served} · ไม่ทัน ${s.missed}`, `คอมโบ ${s.best}`] } }
export function bot(s, skill, rnd) { s.bt = (s.bt || 0) - 1 / 60; if (s.bt > 0) return {}; s.bt = 1.25 - skill * 1.0 + rnd() * 0.25; const l = s.cells.map((c, i) => ({ c, i })).filter((x) => x.c.k).sort((a, b) => a.c.life - a.c.t - (b.c.life - b.c.t)); if (!l.length) return {}; const i = (rnd() < skill ? l[0] : l.at(-1)).i; return { tap: { x: ((i % COLS) + 0.5) / COLS, y: 0.16 + ((Math.floor(i / COLS) + 0.5) / ROWS) * 0.78 } } }
