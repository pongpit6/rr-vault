/**
 * Character levels. Every party member levels up on their own from hunting XP (farm.mxp), on top of a base
 * frozen when this system started (farm.lvBase): each member kept the level they had before.
 */
/** XP to go from level L to L+1 (tuned in the balance sim: a medium player reaches ~L40 in about 10 months) */
export const xpNeed = (L) => 120 + 40 * L + 3 * L * L
export function levelFromXp(xp) {
  let lvl = 1, rest = Math.max(0, xp)
  while (rest >= xpNeed(lvl)) { rest -= xpNeed(lvl); lvl++ }
  return { level: lvl, into: Math.floor(rest), need: xpNeed(lvl) }
}
/** total XP at the start of a level, plus a fraction of the way to the next */
export function xpAt(level, frac = 0) {
  let x = 0
  for (let l = 1; l < level; l++) x += xpNeed(l)
  return Math.floor(x + Math.max(0, Math.min(0.999, frac)) * xpNeed(level))
}
/** the old curve (real-life XP), only used to carry an old save into the new system */
export const legacyNeed = (lvl) => 80 + 40 * lvl
export function legacyLevel(xp) {
  let lvl = 1, rest = xp
  while (rest >= legacyNeed(lvl)) { rest -= legacyNeed(lvl); lvl++ }
  return { level: lvl, into: rest, need: legacyNeed(lvl) }
}
