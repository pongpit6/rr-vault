/** Rush hour: customers line up, each wants one thing and has only so much patience; some haggle — stop the needle in the sweet spot. */
import { base, emit, addCombo, clamp } from './kit.js'

export const ITEMS = ['🧺', '🧪', '🗡', '🛡', '💎', '📜'], SEATS = 3
export function init(seed, { hard = 0 } = {}) { return Object.assign(base(seed, 50), { seats: Array(SEATS).fill(null), next: 0.5, id: 0, served: 0, lost: 0, tips: 0, deal: null, hard, shelf: ITEMS.length }) }
export const needle = (s) => 0.5 + 0.5 * Math.sin((s.t - s.deal.t0) * (3 + 0.25 * s.hard + s.t * 0.012))
const mood = (c) => 1 - c.t / c.life
export function step(s, inp, dt) {
  if (s.over) return
  s.t += dt; s.next -= dt
  if (s.next <= 0 && s.t < s.dur - 4) { const i = s.seats.findIndex((c) => !c); s.next = Math.max(0.7, 1.6 - s.t * 0.02 - 0.12 * s.hard) * s.r.range(0.75, 1.25); if (i >= 0) { s.seats[i] = { id: s.id++, who: s.r.int(8), want: s.r.int(ITEMS.length), t: 0, life: s.r.range(5, 7.4) - 0.5 * s.hard, haggle: s.r() < 0.3 }; emit(s, 'come', { i }) } }
  if (s.deal) { // the price needle: only this customer waits while you bargain
    s.deal.left -= dt; if (inp.press.a || inp.tap || s.deal.left <= 0) { const c = s.seats[s.deal.i], d = Math.abs(needle(s) - s.deal.sweet), g = s.deal.left <= 0 ? 0 : d < 0.08 ? 2 : d < 0.2 ? 1 : 0; s.seats[s.deal.i] = null; s.served++; addCombo(s); s.tips += g; s.score += 40 + g * 45 + Math.min(30, s.combo * 2) + Math.round(20 * mood(c)); emit(s, 'deal', { i: s.deal.i, g }); s.deal = null }
    for (const [i, c] of s.seats.entries()) if (c && s.deal?.i !== i) c.t += dt * 0.35
    return void end(s)
  }
  s.seats.forEach((c, i) => { if (!c) return; c.t += dt; if (c.t >= c.life) { s.seats[i] = null; s.lost++; s.combo = 0; emit(s, 'leave', { i }) } })
  let k = null; for (let i = 0; i < ITEMS.length; i++) if (inp.press[`n${i}`]) k = i
  if (inp.tap && inp.tap.y > 0.72) k = clamp(Math.floor(inp.tap.x * ITEMS.length), 0, ITEMS.length - 1)
  if (k != null) {
    const i = s.seats.map((c, n) => ({ c, n })).filter((x) => x.c?.want === k).sort((a, b) => a.c.life - a.c.t - (b.c.life - b.c.t))[0]?.n
    if (i == null) { s.combo = 0; s.seats.forEach((c) => c && (c.t += 0.8)); emit(s, 'wrong', { k }) }
    else if (s.seats[i].haggle) { s.deal = { i, t0: s.t, left: 3.2, sweet: s.r.range(0.25, 0.85) }; emit(s, 'haggle', { i }) }
    else { const c = s.seats[i]; s.seats[i] = null; s.served++; addCombo(s); s.score += 40 + Math.min(30, s.combo * 2) + Math.round(30 * mood(c)); emit(s, 'sold', { i, k }) }
  }
  end(s)
}
const end = (s) => { if (s.t >= s.dur) { s.over = true; emit(s, 'end') } }
export const boost = (s) => { s.seats.forEach((c) => c && (c.t = 0)); s.tips += 1; s.score += 80 }
export function result(s) { const n = s.served + s.lost; return { q: clamp(0.8 * (s.served / Math.max(1, n)) * Math.min(1, s.served / 18) + 0.2 * Math.min(1, s.tips / 6), 0, 1), score: s.score, lines: [`ขายได้ ${s.served} · ลูกค้าหนี ${s.lost}`, `ต่อราคาเก่ง ${s.tips} · คอมโบ ${s.best}`] } }
export function bot(s, skill, rnd) {
  if (s.deal) { if (s.bdeal !== s.deal) { s.bdeal = s.deal; s.bo = 0.06 + (1 - skill) * 0.5 } return { press: { a: Math.abs(needle(s) - s.deal.sweet) < s.bo ? 1 : 0 } } }
  s.bt = (s.bt || 0) - 1 / 60; if (s.bt > 0) return {}; const l = s.seats.filter(Boolean).sort((a, b) => a.life - a.t - (b.life - b.t)); if (!l.length) return {}; s.bt = 2.1 - 1.55 * skill + rnd() * 0.3
  return { press: { [`n${rnd() < 0.55 + 0.45 * skill ? l[0].want : s.r.int(6)}`]: 1 } }
}
