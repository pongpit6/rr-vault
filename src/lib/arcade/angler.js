/** Giant fishing: aim the cast at the big shadow, ignore the nibbles, strike the real bite, then a tug of war: let it run, lift the rod
 * when it dives, bow the rod when it jumps. */
import { base, emit, clamp } from './kit.js'

export const LINES = 3
/** law: { drift, nib, moods, pull, tell } — the water of a stage · kit: rod, more line, a stronger arm */
export function init(seed, { hard = 0, kit = {}, law = {}, stage = false } = {}) {
  const s = Object.assign(base(seed, 100), { mode: 'aim', aim: 30, hard, big: { x: 62, v: 7 }, small: [{ x: 20, v: -6 }, { x: 85, v: 5 }], lines: LINES, T: 50, dist: 100, stam: 100, act: null, wait: 0, dips: [], hookQ: 0, snap: 0, slack: 0, landed: false, jumps: 0, cast: 0, law, stage, form: 1, full: Math.max(1, LINES + (kit.life || 0) + (kit.guard || 0)), strong: kit.boons?.strong ? 0.8 : 1, arm: (1 + (kit.pow || 0) * 0.6) * (kit.boons?.swift ? 1.18 : 1), ease: 1 + (kit.calm || 0) * 1.5 })
  s.lines = s.full; if (kit.first) s.head = 12 * kit.first; if (stage) s.dur = 130
  return s
}
const back = (s, lose) => { s.mode = 'aim'; s.wait = 0; s.act = null; s.T = 50; if (lose) { s.lines--; emit(s, 'snap'); if (s.lines <= 0) { s.over = true; emit(s, 'end') } } }
export function step(s, inp, dt) {
  if (s.over) return
  s.t += dt
  for (const f of [s.big, ...s.small]) { f.x += f.v * dt * (f === s.big ? 1 + 0.15 * s.hard : 1); if (f.x < 12 || f.x > 90) { f.v = Math.abs(f.v) * (f.x < 12 ? 1 : -1); f.x = clamp(f.x, 12, 90) } if (s.r() < dt * 0.25) f.v *= -1 }
  if (s.mode === 'aim') {
    if (inp.drag) s.aim += clamp(inp.drag.x * 100 - s.aim, -90 * dt, 90 * dt); s.aim = clamp(s.aim + inp.x * 46 * dt, 8, 94)
    if (inp.cast != null) s.aim = clamp(inp.cast, 8, 94)
    if (inp.press.a || inp.cast != null) { const d = Math.abs(s.aim - s.big.x); s.mode = 'float'; s.wait = 0; s.cast = s.aim; s.near = d; const lead = 1 + Math.min(4, d / 9), n = s.r.int(2 + Math.min(1, s.hard)) + (s.law.nib || 0); s.dips = Array.from({ length: n }, (_, i) => ({ t: lead + i * s.r.range(0.7, 1.1), real: false })); s.dips.push({ t: lead + n * 0.95 + s.r.range(0.3, 0.9), real: true }); s.big.v = Math.sign(s.aim - s.big.x || 1) * 7; emit(s, 'cast', { x: s.aim }) }
  } else if (s.mode === 'float') {
    s.wait += dt; const cur = s.dips.find((d) => !d.done && s.wait >= d.t); if (cur && !cur.on) { cur.on = true; emit(s, cur.real ? 'bite' : 'nibble', { x: s.cast }) }
    if (cur && s.wait > cur.t + (cur.real ? 0.62 - 0.05 * s.hard : 0.28)) { cur.done = true; if (cur.real) { emit(s, 'miss'); back(s, false) } }
    if (inp.press.a) { if (cur?.real) { const q = 1 - (s.wait - cur.t) / 0.62; s.hookQ = q; s.mode = 'fight'; s.form = 1; s.dist = 100 - 12 * q - (s.head || 0); s.stam = 100; s.T = 50; s.wait = 1; s.big.x = s.cast; emit(s, 'hook', { q }); s.score += Math.round(100 * q) } else { emit(s, 'miss'); back(s, false) } }
  } else {
    // the tug of war
    const h = !!inp.hold.a, tired = 1 - s.stam / 100, A = s.act; s.wait -= dt
    let pull = 0
    if (A) {
      A.t += dt; const on = A.t > A.tell
      if (A.k === 'run' && on) { pull = (52 + 4 * s.hard) * s.strong * (s.law.pull || 1); s.dist += 6 * dt }
      if (A.k === 'dive' && on) { if (inp.press.up && !A.done) { A.done = true; s.jumps++; s.stam -= 15; s.score += 110; emit(s, 'lift') } pull = A.done ? 0 : (42 + 3 * s.hard) * s.strong * (s.law.pull || 1); if (!A.done) s.big.x = clamp(s.big.x + A.dir * 10 * dt, 14, 88) }
      if (A.k === 'jump' && on && !A.done) { const u = (A.t - A.tell) / 0.75; if (inp.press.b && u > 0.25 && u < 0.85) { A.done = true; s.jumps++; s.stam -= 17; s.T = 52; s.score += 120; emit(s, 'bow') } else if (u >= 1) { A.done = true; s.T += 38; emit(s, 'thrash') } }
      if (A.t > A.tell + A.d) { s.act = null; s.wait = s.r.range(0.7, 1.5) + tired * 0.8 }
    } else if (s.wait <= 0) { const k = s.r.pick(s.law.moods || ['run', 'run', 'dive', 'jump']); s.act = { k, t: 0, tell: Math.max(0.3, 0.6 - 0.05 * s.hard - (s.form > 1 ? 0.06 : 0)) * s.ease * (s.law.tell || 1), d: k === 'jump' ? 0.8 : s.r.range(1.2, 2.1), dir: s.r() < 0.5 ? -1 : 1 }; emit(s, 'tell', { a: k, dir: s.act.dir }) }
    s.T = clamp(s.T + ((h ? 44 : -52) + pull) * dt, 0, 100); const good = s.T > 32 && s.T < 80
    if (h) { s.dist -= (good ? 6.2 : 2.4) * s.arm * (1 + tired * 0.8) * dt; if (s.stage && s.form === 1 && s.dist < 42) { s.form = 2; s.stam = Math.min(100, s.stam + 40); s.dist += 10; s.act = null; s.wait = 0.5; emit(s, 'rage') } if (good) { s.stam -= 3.4 * dt; s.score += 20 * dt } } if (s.dist < 100 && !h && s.T < 20) s.dist += 3 * dt; if (s.law.drift && s.dist < 100) s.dist += s.law.drift * dt
    s.stam = Math.max(0, s.stam); s.dist = Math.min(110, s.dist); s.snap = s.T >= 97 ? s.snap + dt : 0; s.slack = s.T <= 3 ? s.slack + dt : 0
    if (s.snap > 0.3) back(s, true); else if (s.slack > 1.6) { s.slack = 0; s.dist += 14; emit(s, 'loose') }
    if (s.dist <= 0) { s.landed = true; s.over = true; s.score += 500 + s.lines * 150 + Math.round(Math.max(0, s.dur - s.t) * 6); emit(s, 'land') }
  }
  if (!s.over && s.t >= s.dur) { s.over = true; emit(s, 'end') }
}
export const boost = (s) => { if (s.mode === 'fight') { s.stam = Math.max(0, s.stam - 25); s.dist = Math.max(1, s.dist - 10); s.T = 55 } else s.lines = Math.min(s.full, s.lines + 1) }
export function result(s) { const q = s.landed ? 0.6 + 0.2 * Math.min(1, s.lines / LINES) + 0.2 * clamp((s.dur - s.t) / 55, 0, 1) : s.mode === 'fight' ? 0.35 * (1 - clamp(s.dist, 0, 100) / 100) + 0.1 : 0.05; return { q: clamp(q, 0, 1), won: s.landed, landed: s.landed, score: Math.round(s.score), lines: [s.landed ? 'ลากขึ้นฝั่งได้!' : 'มันหนีไปได้', `สายเหลือ ${s.lines}/${s.full} · รับจังหวะ ${s.jumps}`] } }
export function bot(s, skill, rnd) {
  const press = {}, hold = {}; let x = 0
  if (s.mode === 'aim') { const d = s.big.x - s.aim; if (Math.abs(d) > 3 + (1 - skill) * 20) x = Math.sign(d); else press.a = 1 }
  else if (s.mode === 'float') { const c = s.dips.find((d) => !d.done && d.on); if (c && c !== s.bc) { s.bc = c; s.bo = rnd() < (c.real ? 0.35 + skill * 0.63 : (1 - skill) * 0.35); s.bd = s.wait + 0.12 + (1 - skill) * 0.25 } if (c && s.bo && s.wait > s.bd) press.a = 1 }
  else { const A = s.act; if (A && A !== s.ba) { s.ba = A; s.bok = rnd() < 0.25 + skill * 0.74 } const on = A && A.t > A.tell * 0.7, hi = 72 - (1 - skill) * -14; hold.a = s.T < (s.bh ? hi : 46) && !(on && A.k === 'run' && s.bok && s.T > 48); s.bh = hold.a; if (on && s.bok) { if (A.k === 'dive' && !A.done && A.t - A.tell > 0.3 - 0.2 * skill) press.up = 1; if (A.k === 'jump' && A.t - A.tell > 0.32) press.b = 1 } }
  return { press, hold, x }
}
