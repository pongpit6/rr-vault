/** Arena duel, one round: light, heavy, guard (a guard raised just in time parries), dash with a safe moment, and a finisher. */
import { base, emit, clamp } from './kit.js'

export const MOVES = { // startup, active reach, damage, recovery, stamina
  light: { s: 0.13, r: 20, d: 3.2, rec: 0.2, st: 11, th: 'ฟันเร็ว' }, heavy: { s: 0.4, r: 23, d: 9, rec: 0.4, st: 26, th: 'ฟันหนัก' }, ult: { s: 0.5, r: 31, d: 18, rec: 0.55, st: 0, th: 'ท่าไม้ตาย' },
}
/** how well each bracket's fighters react and how hard they hit */
export const LEVELS = { beginner: { react: 0.28, miss: 0.55, dmg: 1.3, hp: 94 }, challenger: { react: 0.2, miss: 0.32, dmg: 1.5, hp: 108 }, master: { react: 0.13, miss: 0.22, dmg: 1.6, hp: 116 }, grand: { react: 0.09, miss: 0.14, dmg: 1.65, hp: 124 } }
const man = (x, dir, hp) => ({ x, dir, hp, max: hp, st: 100, mt: 0, move: null, mt0: 0, landed: false, guard: false, gT: 0, dash: 0, dashDir: 1, inv: 0, stag: 0, dealt: 0 })
/** opt: bracket, w = the opponent's habits [quick, heavy, guard, evade, counter, focus, ultimate] (tourney.js NPCS.w), round k 0..3 */
export function init(seed, { bracket = 'beginner', w = [3, 3, 2, 2, 2, 2, 3], k = 0, hp = 100, atk = 1 } = {}) {
  const L = LEVELS[bracket] || LEVELS.beginner
  return Object.assign(base(seed, 75), { L, w, k, atk, me: man(30, 1, hp), foe: man(70, -1, L.hp + k * 3), ai: { t: 0.6, plan: 'near', seen: null, ok: false } })
}
const start = (s, a, name) => { const M = MOVES[name]; if (a.move || a.stag > 0 || a.dash > 0 || a.st < M.st || (name === 'ult' && a.mt < 100)) return false; a.st -= M.st; if (name === 'ult') a.mt = 0; a.move = name; a.mt0 = 0; a.landed = false; a.guard = false; emit(s, 'wind', { me: a === s.me, m: name }); return true }
function strike(s, a, b, mult) {
  const M = MOVES[a.move], me = a === s.me
  if (Math.abs(a.x - b.x) > M.r) { emit(s, 'whiff', { me }); return }
  if (b.inv > 0) { emit(s, 'dodge', { me: !me }); b.mt = Math.min(100, b.mt + 8); return }
  if (b.guard && b.gT < 0.18 && a.move !== 'ult') { a.stag = 0.75; a.move = null; b.mt = Math.min(100, b.mt + 22); b.st = Math.min(100, b.st + 15); emit(s, 'parry', { me: !me }); return }
  let d = M.d * mult, k = 'hit'
  if (b.guard) { b.st -= a.move === 'heavy' ? 38 : a.move === 'ult' ? 60 : 14; d *= a.move === 'ult' ? 0.45 : 0.18; k = 'block'; if (b.st <= 0) { b.st = 0; b.guard = false; b.stag = 0.9; k = 'crush' } }
  else { b.stag = a.move === 'light' ? 0.2 : 0.36; if (b.move && b.mt0 < MOVES[b.move].s && a.move !== 'light') b.move = null; else if (b.move === 'heavy' && b.mt0 < 0.25) b.move = null }
  if (b.stagHit) d *= 1.25
  d = Math.round(d * 10) / 10; b.hp = Math.max(0, b.hp - d); a.dealt += d; a.mt = Math.min(100, a.mt + d * 1.6); b.mt = Math.min(100, b.mt + d * 0.9); b.x = clamp(b.x + a.dir * (a.move === 'light' ? 2.5 : 7), 4, 96)
  if (me) { s.combo++; s.best = Math.max(s.best, s.combo); s.score += Math.round(d * 10) } else s.combo = 0
  emit(s, k, { me: !me, n: Math.round(d), m: a.move })
}
function body(s, a, b, c, dt, mult) {
  a.st = Math.min(100, a.st + (a.guard ? 6 : a.move ? 4 : 24) * dt); a.inv = Math.max(0, a.inv - dt); a.stagHit = a.stag > 0.45; a.stag = Math.max(0, a.stag - dt)
  if (a.dash > 0) { a.dash -= dt; a.x = clamp(a.x + a.dashDir * 95 * dt, 4, 96) }
  if (a.move) { a.mt0 += dt; const M = MOVES[a.move]; if (!a.landed && a.mt0 >= M.s) { a.landed = true; strike(s, a, b, mult) } if (a.move && a.mt0 >= M.s + M.rec) a.move = null }
  else if (a.stag <= 0 && a.dash <= 0) {
    const g = !!c.guard && a.st > 4; if (g && !a.guard) a.gT = 0; a.guard = g; if (g) a.gT += dt
    if (!g) a.x = clamp(a.x + (c.x || 0) * 34 * dt, 4, 96)
    if (c.dash && a.st >= 18) { a.st -= 18; a.dash = 0.2; a.inv = 0.26; a.dashDir = c.x || -a.dir; emit(s, 'dash', { me: a === s.me }) }
    else if (c.ult) start(s, a, 'ult'); else if (c.heavy) { if (start(s, a, 'heavy')) a.buf = null } else if (c.light) { if (start(s, a, 'light')) a.buf = null }
  } else a.guard = false
  if (!a.move) a.dir = Math.sign(b.x - a.x) || a.dir
}
/** the opponent: habits decide what it likes, the level decides how fast and how often it answers what you do */
function think(s, dt) {
  const A = s.ai, f = s.foe, m = s.me, gap = Math.abs(f.x - m.x), c = { x: 0 }, [Q, H, Gd, Ev, Ct, , U] = s.w, L = s.L
  if (m.move && A.seen !== m.move + s.me.mt0 * 0 && m.mt0 < 0.02) { A.seen = m.move; A.at = s.t + L.react; A.ok = s.r() > L.miss }
  if (m.move && A.ok && s.t >= A.at && gap < MOVES[m.move].r + 6 && !m.landed) { const def = s.r() * (Gd + Ev + Ct); A.ok = false; if (def < Ev) { c.dash = 1; c.x = f.dir * -1 } else A.guard = s.t + (def < Ev + Ct ? 0.16 : 0.5) }
  if (A.guard && s.t < A.guard) { c.guard = 1; return c }
  A.t -= dt
  if (A.t <= 0) {
    A.t = 0.16 + s.r() * 0.3 + L.miss * 0.5; const roll = s.r() * (Q + H + 2 + Gd * 0.5)
    A.plan = f.st < 25 ? 'back' : gap > 21 ? 'near' : f.mt >= 100 && s.r() < 0.12 * U ? 'ult' : roll < Q ? 'light' : roll < Q + H ? 'heavy' : roll < Q + H + 1.3 ? 'back' : 'wait'
    if (m.stag > 0.4 && gap < 22) A.plan = 'heavy'
    A.go = true
  }
  if (A.plan === 'near') c.x = f.dir; else if (A.plan === 'back') c.x = -f.dir * 0.8
  else if (A.go) { A.go = false; c[A.plan] = 1 }
  return c
}
export function step(s, inp, dt) {
  if (s.over) return
  s.t += dt
  if (s.hold > 0) { s.hold -= dt; if (s.hold <= 0) { s.over = true; emit(s, 'end') } return }
  // a blow asked for a moment too early (or just out of reach) is kept for a third of a second, and he steps in to land it
  const me = s.me, gap = Math.abs(me.x - s.foe.x); if (inp.press.a || inp.press.b) me.buf = { k: inp.press.b ? 'heavy' : 'light', t: 0.36 }; if (me.buf && (me.buf.t -= dt) <= 0) me.buf = null
  const want = inp.press.d || inp.hold.c ? null : me.buf, near = !want || gap < MOVES[want.k].r - 1; let x = inp.x
  s.back = inp.press.d ? 0.7 : Math.max(0, (s.back || 0) - dt); if (!x && want && !near) x = me.dir; else if (!x && inp.auto && !s.back && !inp.hold.c && gap > 22) x = me.dir * 0.75
  body(s, me, s.foe, { x, guard: inp.hold.c, light: want?.k === 'light' && near, heavy: want?.k === 'heavy' && near, dash: inp.press.d, ult: inp.press.e }, dt, s.atk)
  body(s, s.foe, s.me, think(s, dt), dt, s.L.dmg)
  if (Math.abs(s.me.x - s.foe.x) < 13) { const m = (s.me.x + s.foe.x) / 2, d = s.me.x < s.foe.x ? 1 : -1; s.me.x = clamp(m - 6.5 * d, 4, 96); s.foe.x = clamp(m + 6.5 * d, 4, 96) }
  if (s.me.hp <= 0 || s.foe.hp <= 0 || s.t >= s.dur) { s.hold = 1.1; emit(s, 'ko', { win: s.foe.hp <= 0 && s.me.hp > 0 }) }
}
export const boost = (s) => { s.me.mt = 100; s.me.st = 100; s.me.hp = Math.min(s.me.max, s.me.hp + 8) }
export const outcome = (s) => { const a = s.me.hp / s.me.max, b = s.foe.hp / s.foe.max; return Math.abs(a - b) < 0.02 ? 'draw' : a > b ? 'win' : 'loss' }
export function result(s) { const o = outcome(s), h = s.me.hp / s.me.max; return { q: clamp(o === 'win' ? 0.6 + 0.4 * h : o === 'draw' ? 0.5 : 0.45 * (1 - s.foe.hp / s.foe.max), 0, 1), score: s.score + (o === 'win' ? 300 + Math.round(h * 300) : 0), outcome: o, left: [Math.max(0, h), Math.max(0, s.foe.hp / s.foe.max)], hp: [Math.ceil(s.me.hp), Math.ceil(s.foe.hp)], lines: [`HP ${Math.ceil(s.me.hp)} : ${Math.ceil(s.foe.hp)}`, `คอมโบ ${s.best}`] } }
export function bot(s, skill, rnd) {
  const m = s.me, f = s.foe, gap = Math.abs(m.x - f.x), press = {}, hold = {}; let x = 0
  if (f.move && !f.landed && f.move !== s.bs) { s.bs = f.move; s.bo = rnd() < skill * 0.95; s.bd = rnd() < 0.5 } if (!f.move) s.bs = null
  if (f.move && !f.landed && s.bo && gap < MOVES[f.move].r + 4) { const left = MOVES[f.move].s - f.mt0; if (s.bd || f.move === 'ult') { if (left < 0.2) { press.d = 1; x = -m.dir } } else if (left < 0.13) hold.c = 1; return { press, hold, x } }
  s.bt = (s.bt || 0) - 1 / 60
  if (gap > 18.5) x = m.dir; else if (s.bt <= 0 && m.st > 15) { s.bt = 0.5 - skill * 0.3 + rnd() * 0.3; if (m.mt >= 100) press.e = 1; else if (f.stag > 0.35 || rnd() < 0.25) press.b = 1; else press.a = 1 }
  return { press, hold, x }
}
