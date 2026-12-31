/**
 * Fishing where the water is (owner 31 Dec 2026). Three shadows swim before the landing; he drops the float in front of the one he wants, strikes when it dives and reels it in:
 * hold to pull, let go while the fish runs. The 50 fish, their odds, pity and books are the ones of lib/herbFish.js; how a fish behaves, the rod, line, hook, reel, float and
 * drag upgrades are those of activities/fish.js. Everything here is pure; the picture is components/land/Fishing.jsx.
 */
import { FISH_SP, FISH_W, ZONES, zoneOpen, pondCast } from '../herbFish'
import { FISH_BEHAVIOR } from '../activities/fish'
import { value } from '../activities/progress'
import { roll } from './land'
/** the water of a place: his own river brings fish of every water he has opened, the lands their own */
export const ZONE_OF = { home: null, town: 'z0', swamp: 'z0', forest: 'z1', meadow: 'z2', desert: 'z3', snow: 'z4' }
export const zonesAt = (pond, place) => { const z = ZONE_OF[place]; if (z) return [z]; const l = ZONES.filter((q) => zoneOpen(pond, q.id)).map((q) => q.id); return l.length ? l : ['z0'] }
/** three shadows for the n-th look into the water today: { sp, rarity, zone, size 0..3, lost: a kind he has never seen } */
export function shadows(pond, day, n, place, lure = false) {
  const zs = zonesAt(pond, place), out = []; for (let i = 0; i < 3; i++) { const z = zs[Math.floor(roll(`sz:${day}:${n}:${i}`) * zs.length)], c = pondCast(i ? { ...pond, pity: {} } : pond, day, `${n}.${i}`, z, lure && i === 0); out.push({ sp: c.sp, rarity: c.rarity, zone: z, size: { common: 0, uncommon: 1, rare: 2, epic: 3 }[c.rarity], pity: c.pity }) } return out
}
/** milliseconds from the moment the fish has seen the bait: small nibbles, then the dive and how long it lasts */
export function bite(seed, sp, tr = {}) {
  const r = FISH_SP[sp].rarity, nib = Math.floor(roll(`${seed}:n`) * 3), first = 700 + roll(`${seed}:a`) * 900, at = [first]; for (let i = 0; i < nib; i++) at.push(at.at(-1) + 520 + roll(`${seed}:b${i}`) * 700)
  return { nibbles: at.slice(0, nib), dive: at.at(-1) + (nib ? 260 : 0), open: { common: 950, uncommon: 850, rare: 740, epic: 640 }[r] * value(1, 1.5, tr.hook || 0) }
}
/** how good the strike was: ms after the dive */
export const strike = (late, open) => (late < 0 ? 'early' : late <= open * 0.45 ? 'perfect' : late <= open ? 'good' : 'late')
/** runs of the ten kinds of fish: how long it rests and runs (seconds) and how hard */
const RUNS = { calm: [2.6, 1.0, 0.55], fast: [1.6, 0.8, 0.75], heavy: [2.2, 1.7, 0.7], trickster: [1.3, 0.7, 0.95], deep: [2.0, 1.4, 0.85], jumper: [1.8, 0.6, 1.05], spiral: [1.5, 1.1, 0.75], endurance: [2.0, 1.2, 0.62], burst: [2.4, 0.8, 1.15], legendary: [1.5, 1.2, 1.05] }
const PULL = { common: 1, uncommon: 0.88, rare: 0.88, epic: 0.88 }
/** S = { d: distance 100 → 0, T: tension 0..1, run: 0 or how hard it runs, t, red: seconds in the red, end: null | 'in' | 'snap' | 'off' } */
export function hooked(seed, sp, grade = 'good', tr = {}) {
  const b = FISH_BEHAVIOR[sp], r = FISH_SP[sp].rarity; return { seed, sp, b, r, tr, d: grade === 'perfect' ? 78 : 90, T: 0.25, run: 0, t: 0, i: 0, left: 1.1, red: 0, over: 0, save: (tr.clutch || 0) >= 5 ? 1 : 0, soon: 0, end: null, grade }
}
export function reel(S, hold, dt) {
  if (S.end) return S; const tr = S.tr, [rest, runs, hard0] = RUNS[S.b], hard = hard0 * { common: 0.85, uncommon: 0.98, rare: 1.12, epic: 1.3 }[S.r]
  S.t += dt; S.left -= dt; if (S.left <= 0) { S.i++; const u = 0.7 + roll(`${S.seed}:r${S.i}`) * 0.6; S.run = S.i % 2 ? hard * (0.85 + roll(`${S.seed}:h${S.i}`) * 0.3) : 0; S.left = (S.run ? runs : rest) * u } S.soon = !S.run && S.left < ((tr.float || 0) >= 5 ? 0.7 : (tr.float || 0) >= 3 ? 0.5 : 0.32)
  const soft = 1 - (tr.rod || 0) * 0.03
  if (hold) { S.T += (S.run ? 0.3 + S.run * 1.75 : 0.18) * soft * dt; S.d -= (S.run ? 2 : 11.5) * PULL[S.r] * value(1, 1.5, tr.reel || 0) * dt } else { S.T -= (S.run ? 0.55 : 0.8) * dt; S.d += (S.run ? 3.4 * S.run : 1.4) * dt }
  S.T = Math.max(0, S.T); if (S.T > 0.86) S.red += dt
  if (S.T >= 1) { S.T = 1; S.over += dt; if (S.over > 0.1 + 0.06 * (tr.line || 0)) { if (S.save) { S.save = 0; S.over = 0; S.T = 0.55; S.saved = S.t } else S.end = 'snap' } } else S.over = Math.max(0, S.over - dt)
  if (S.d <= 0) { S.d = 0; S.end = 'in' } else if (S.d >= 125) S.end = 'off'
  return S
}
/** a perfect catch: struck in time and hardly ever in the red */
export const gradeOf = (S) => (S.end === 'in' ? (S.grade === 'perfect' && S.red < 0.6 ? 'perfect' : 'good') : null)
const KG = { common: [100, 900], uncommon: [400, 2000], rare: [800, 5000], epic: [2000, 10000] }
export const grams = (seed, sp, grade) => { const [a, b] = KG[FISH_SP[sp].rarity], u = roll(`${seed}:kg`) ** 1.6; return Math.round((a + (b - a) * u) * (grade === 'perfect' ? 1.12 : 1)) }
/** what a fish is worth in the kitchen */
export const MEAT = { common: 1, uncommon: 2, rare: 3, epic: 5 }
export { FISH_W }
