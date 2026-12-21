/**
 * Forge strike (owner 21 Dec 2026: every activity needs its own way to play). Pure: no React, no Math.random.
 * Shaping or fine work is played on the anvil: hot spots glow along the piece one beat at a time and the player
 * strikes each while the hammer ring closes on it. With the language lens on, three spots glow at once, each with a
 * letter or word, and the smith calls the one to strike (its Thai reading / meaning).
 * The strikes decide the command's existing timing result: 'perfect' (+1 quality, the old timing bar's bonus)
 * or null (the base effect). The craft rules, gauges and rewards are unchanged.
 */
import { I, U, clamp } from './core'

export const SPOTS = 5
export const BEATS = 4
export const PERFECT_MS = 110, GOOD_MS = 230, LATE_MS = 180
/** the share of good strikes needed for the 'perfect' result */
export const PASS = 0.75

/** the beats of one strike: [{ i, spot (0..4), at (ms when the ring closes), wind }] — seeded by run, day and action */
export function forgeScript(seed, d, used, { slow = 1, precision = 0 } = {}) {
  const key = `forge:${seed}:${d}:${used}`, out = []
  const wind = Math.round((900 + precision * 40) * slow)
  let t = 1100, last = -1
  for (let i = 0; i < BEATS; i++) {
    let spot = I(0, SPOTS - 1, key, `s${i}`); if (spot === last) spot = (spot + 2) % SPOTS
    last = spot; t += Math.round((560 + U(key, `g${i}`) * 260) * slow)
    out.push({ i, spot, at: t + wind, wind })
    t += Math.round(wind * 0.35)
  }
  return out
}
export function judge(dt, right) {
  if (!right || dt == null || dt < -GOOD_MS || dt > LATE_MS) return 'miss'
  return Math.abs(dt) <= PERFECT_MS ? 'perfect' : 'good'
}
/** strike quality 0..1: perfect 1, good 0.7, miss 0 */
export const scoreOf = (grades = []) => (grades.length ? clamp(grades.reduce((a, g) => a + (g === 'perfect' ? 1 : g === 'good' ? 0.7 : 0), 0) / grades.length, 0, 1) : 0)
/** the command's timing result */
export const timingOf = (grades = []) => (grades.length === BEATS && scoreOf(grades) >= PASS - 1e-9 ? 'perfect' : null)
