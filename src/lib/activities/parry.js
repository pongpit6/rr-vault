/**
 * Boss parry fight (owner 21 Dec 2026: every activity needs its own way to play). Pure: no React, no Math.random.
 * Before the day's raid lands, the boss throws a seeded string of telegraphed attacks. Each comes from the left,
 * the top or the right; the player parries with the matching direction while the closing ring hits the gold band.
 * With the language lens on, each attack carries a word and the player parries by picking its meaning instead.
 * The share of parries becomes `sk` (0..1): the raid deals up to SKILL_BONUS more damage, still under the gear cap.
 * Skipping the fight is always allowed and equals today's rules (sk 0), so nobody earns less than before.
 */
import { U, I, clamp } from './core'

export const DIRS = ['L', 'U', 'R']
export const DIR_TH = { L: 'ซ้าย', U: 'บน', R: 'ขวา' }
/** timing windows in ms around the moment the ring closes */
export const PERFECT_MS = 120, GOOD_MS = 260, LATE_MS = 200
export const SCORE = { perfect: 1, good: 0.6, miss: 0 }

/** the stance the boss is in sets the rhythm: rage is fast, guard slow and heavy, charge builds to a double */
const RHYTHM = {
  guard: { n: 7, wind: 1500, gap: 650 },
  rage: { n: 9, wind: 1050, gap: 420 },
  charge: { n: 8, wind: 1300, gap: 520, double: true },
  summon: { n: 8, wind: 1250, gap: 480 },
  recover: { n: 7, wind: 1400, gap: 600 },
}
/** a day's script (slow > 1 stretches it, e.g. 1.8 when the player reads words): [{ i, dir, at (ms when the ring closes), wind (ms of warning) }] — same month/day/phase = same script */
export function parryScript(month, d, phase = 1, stance = 'guard', slow = 1) {
  const R = RHYTHM[stance] || RHYTHM.guard, seed = `parry:${month}:${d}:${phase}`
  const speed = (phase === 3 ? 0.85 : phase === 2 ? 0.93 : 1) * slow
  const out = []; let t = 1400
  for (let i = 0; i < R.n; i++) {
    const wind = Math.round(R.wind * speed), dir = DIRS[I(0, 2, seed, `d${i}`)]
    t += wind
    out.push({ i, dir, at: t, wind })
    // a charge stance ends with a fast double from two sides
    if (R.double && i === R.n - 2) { const d2 = DIRS[(DIRS.indexOf(dir) + 1 + I(0, 1, seed, 'dbl')) % 3]; t += 520; out.push({ i: i + 0.5, dir: d2, at: t, wind: 520 }); i++ }
    t += Math.round((R.gap + U(seed, `g${i}`) * 260) * speed)
  }
  return out.map((x, k) => ({ ...x, i: k }))
}
/** grade one input: dt = press time − ring time (ms); right = the direction/meaning was right */
export function judge(dt, right) {
  if (!right || dt == null) return 'miss'
  if (dt < -GOOD_MS || dt > LATE_MS) return 'miss'
  return Math.abs(dt) <= PERFECT_MS ? 'perfect' : 'good'
}
/** the fight's skill 0..1 (2 decimals) from the grades */
export function skillOf(grades = []) {
  if (!grades.length) return 0
  return Math.round(clamp(grades.reduce((a, g) => a + (SCORE[g] || 0), 0) / grades.length, 0, 1) * 100) / 100
}
