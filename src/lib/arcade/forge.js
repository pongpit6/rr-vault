/** The forge: keep the steel in the hot band with the bellows, strike on the beat, flip the piece when the smith calls. */
import { base, emit, addCombo, clamp } from './kit.js'

export const PERFECT = 0.075, GOOD = 0.16, LEAD = 1.5
/** a song of strikes: steady at first, then doubles and flips */
export function init(seed, { hard = 0, spots = 5, dur = 38 } = {}) {
  const s = Object.assign(base(seed, dur), { heat: 72, side: 0, notes: [], hits: [0, 0], shape: 0, hotT: 0, spots, last: null }), beat = 0.62 - 0.04 * hard
  let t = 2.2, i = 0
  while (t < s.dur - 1.5) { const sec = t / s.dur, flip = i > 0 && i % 9 === 8; s.notes.push({ t, k: flip ? 'flip' : 'hit', spot: s.r.int(spots) }); if (!flip && sec > 0.35 && s.r() < 0.22 + 0.2 * sec) { t += beat / 2; s.notes.push({ t, k: 'hit', spot: s.r.int(spots) }) } t += flip ? beat * 2 : s.r() < 0.18 ? beat * 2 : beat; i++ }
  s.total = s.notes.length; return s
}
export const band = (s) => (s.heat >= 55 && s.heat <= 88 ? 'hot' : s.heat > 88 ? 'burn' : 'cold')
/** a phone shows the hammer mark a little late: a finger is judged against what it saw */
const TOUCH_LAG = 0.045
function judge(s, k) {
  const now = s.t - (s.touch ? TOUCH_LAG : 0), n = s.notes.find((x) => !x.g && Math.abs(x.t - now) <= GOOD * 1.4); if (!n) { emit(s, 'clank'); s.combo = 0; return }
  const d = Math.abs(n.t - now), ok = n.k === k; n.g = !ok || d > GOOD ? 'miss' : d <= PERFECT ? 'perfect' : 'good'
  if (n.g === 'miss') { s.combo = 0; emit(s, 'clank', { spot: n.spot }) } else { const b = band(s), v = (n.g === 'perfect' ? 1 : 0.65) * (b === 'hot' ? 1 : 0.5); s.shape += v; addCombo(s); s.score += Math.round(100 * v * (1 + Math.min(4, Math.floor(s.combo / 8)) * 0.25)); if (k === 'flip') s.side ^= 1; emit(s, k === 'flip' ? 'flip' : 'strike', { spot: n.spot, g: n.g, hot: b === 'hot' }) }
}
export function step(s, inp, dt) {
  if (s.over) return
  s.t += dt; s.heat = clamp(s.heat + (inp.hold.c ? 27 * inp.hold.c : -5.2) * dt, 0, 100); if (band(s) === 'hot') s.hotT += dt; if (inp.hold.c) { s.puff = (s.puff || 0) + dt; if (s.puff > 0.35) { s.puff = 0; emit(s, 'puff') } }
  if (band(s) === 'burn' && !s.warn) { s.warn = true; emit(s, 'burn') } if (band(s) !== 'burn') s.warn = false
  if (inp.press.a || inp.tap) judge(s, 'hit'); if (inp.press.b) judge(s, 'flip')
  for (const n of s.notes) if (!n.g && s.t > n.t + GOOD + (s.touch ? TOUCH_LAG : 0)) { n.g = 'miss'; s.combo = 0; emit(s, 'late', { spot: n.spot }) }
  if (s.t >= s.dur) { s.over = true; emit(s, 'end') }
}
export const boost = (s) => { s.heat = 74; for (const n of s.notes) if (!n.g && n.t > s.t && n.t < s.t + 3) n.easy = true; s.shape += 2 }
export function result(s) { const q = clamp((s.shape / Math.max(1, s.total)) * 1.04, 0, 1), c = (g) => s.notes.filter((n) => n.g === g).length; return { q, score: s.score, lines: [`เป๊ะ ${c('perfect')} · ดี ${c('good')} · พลาด ${c('miss')}`, `คอมโบ ${s.best} · ไฟพอดี ${Math.round((100 * s.hotT) / s.dur)}%`] } }
export function bot(s, skill, rnd) {
  const n = s.notes.find((x) => !x.g), press = {}; if (n && n !== s.bn) { s.bn = n; s.be = (rnd() + rnd() - 1) * (0.3 - 0.24 * skill); s.bw = rnd() < (1 - skill) * 0.25 }
  if (n && s.t >= n.t + s.be && s.bd !== n) { s.bd = n; press[(n.k === 'flip') !== s.bw ? 'b' : 'a'] = 1 }
  return { press, hold: { c: s.heat < 60 + 8 * skill || (s.bh && s.heat < 80) ? (s.bh = true) : (s.bh = false) } }
}
