/**
 * Central balance engine: every party-power and win-chance number in the game comes from here
 * (hunt, night hunt, crystal core, Aran, town raids, weekly quest odds, the hunt screen and the monster book).
 *
 * Step 1 of the power rework (see project doc claude/game-economy.md): the formulas are the same as before,
 * only gathered in one place and split into named parts so a later step can show where each bonus comes from
 * and add caps. tests/check-power.mjs keeps them equal to the old formulas.
 *
 * Party power  = round( (10 + level×4 + gear tiers×10 + members×6) × (1 + Σ power% / 100) )
 * Monster power = round( (12 + 9×tier²) × kind (boss 2.2, elite 1.5) × story pow )   — farmData.monPower
 * Win chance   = clamp(5%, 97%,  0.5 + (party − monster) / (2 × monster) + Σ win points / 100)
 */
import { monPower, normalsOf, BALANCE } from './farmData'
import { matchup, stancePts, STANCE_BY_ID, monStats } from './combatStats'
import { NIGHT } from './timeOfDay'

export { monPower, BALANCE }
/** base power from the party level: v2 grows faster in the middle levels and slows after 40 (GPT Power V2) */
export const basePower = (L) => (BALANCE.v2 ? 10 + 4 * L + 0.17 * Math.min(Math.max(0, L - 1), 39) ** 2 + 8 * Math.max(0, L - 40) : 10 + 4 * L)
/** soft cap on the summed power %: full up to SOFT_FULL, then SOFT_REST of the rest */
export const SOFT_FULL = 60, SOFT_REST = 0.5 // owner 8 Dec 2026: 0.35 → 0.5 so end-game upgrades still count
/** shadow power (shadows, drake pet, specials) is added after the soft cap, up to this much */
export const SHADOW_CAP = 45 // 23 Dec 2026: 35 → 45, a third power shadow was worth nothing
export const softCap = (B) => (BALANCE.v2 ? Math.min(SOFT_FULL, B) + SOFT_REST * Math.max(0, B - SOFT_FULL) : B)
/** win points soft cap (owner chose option C, 8 Dec 2026): the first 20 count in full, every point above counts half.
 *  Stops a fully collected party from trivialising the end game while collecting still clearly pays. */
export const PTS_FULL = 20, PTS_REST = 0.5
export const winPtsCap = (p) => (p <= PTS_FULL ? p : PTS_FULL + PTS_REST * (p - PTS_FULL))
export const WIN_MIN = 0.05
export const WIN_MAX = 0.97
export const RAID_WIN_MAX = 0.95 // the town guard alone never gets past 95%
export const CORE_POW = 2 // every monster in the crystal core is twice as strong
export const CORE_FATIGUE = 0.08 // the party loses this much power for each monster already beaten in the pack

const clamp = (lo, hi, x) => Math.max(lo, Math.min(hi, x))

/** party power, split into its parts (base points and power % by source) */
export function powerParts({ level, gear = [], party = [], skills = {}, traces = {}, fx = {} }) {
  const tiers = gear.reduce((s, g) => s + g.tier, 0)
  const joined = party.filter((p) => p.joined && p.id !== 'knight').length
  const base = { level: basePower(level), gear: tiers * 10, members: joined * 6 }
  const flat = base.level + base.gear + base.members
  const pctBy = {
    card: fx.card?.power || 0,
    blade: (skills.blade || 0) * 5,
    arcane: party.find((x) => x.id === 'mage')?.joined ? (skills.arcane || 0) * 4 : 0,
    paid: traces.paid ? 10 : 0,
    relic: fx.rl_sword || 0,
    enh: fx.enh?.weapon || 0,
    shadow: fx.shadowPower || 0, // shadows, the drake pet, growth
    eq: fx.eqPower || 0,
    stance: BALANCE.v2 ? STANCE_BY_ID[fx.stance]?.power || 0 : 0, // ท่าทีทีม: บุกหนัก +10, ถนอมแรง −10
    econ: fx.econPower || 0, // Economy V2 services (training hall …), already inside V2_CAP (services.js)
  }
  const pctRaw = pctBy.card + pctBy.blade + pctBy.arcane + pctBy.paid + pctBy.relic + pctBy.enh + pctBy.shadow + pctBy.eq + pctBy.stance + pctBy.econ
  // owner 8 Dec 2026: shadow power (shadows, the drake pet, specials) sits outside the soft cap, with its own cap SHADOW_CAP
  const pct = BALANCE.v2 ? softCap(pctRaw - pctBy.shadow) + Math.min(SHADOW_CAP, pctBy.shadow) : pctRaw
  return { base, flat, pctBy, pctRaw, pct, power: Math.round(flat * (1 + pct / 100)) }
}
export const partyPower = (a) => powerParts(a).power

/** power the party brings to a fight at night (monsters are 10% tougher, NIGHT.monPow) */
export const nightPower = (power) => power / NIGHT.monPow

/** one fight against one monster, split into its parts */
export function winParts(power0, mon, fx = {}) {
  const mastery = fx.mastery?.[mon.id]?.power || 0 // hunting mastery of this monster (npcQuest.js)
  const weaken = fx.card?.weaken || 0 // snow cards weaken monsters
  const power = power0 * (1 + mastery / 100)
  const mp = monPower(mon) * (1 - weaken / 100)
  const ptsBy = { relic: fx.rl_shield || 0, enh: fx.enh?.armor || 0, shadow: fx.shadowGuard || 0, eq: fx.eqWin || 0, boss: mon.kind !== 'normal' ? fx.shadowBoss || 0 : 0, match: BALANCE.v2 && fx.pstats ? matchup(fx.pstats, mon) : 0, stance: BALANCE.v2 && fx.stance ? stancePts(fx.stance, mon) : 0, econ: (fx.econWin || 0) + econKindPts(fx, mon) }
  const ptsRaw = ptsBy.relic + ptsBy.enh + ptsBy.shadow + ptsBy.eq + ptsBy.boss + ptsBy.match + ptsBy.stance + ptsBy.econ
  const pts = winPtsCap(ptsRaw)
  const gap = (power - mp) / (2 * mp)
  return { power, mp, mastery, weaken, gap, ptsBy, ptsRaw, pts, raw: 0.5 + gap + pts / 100, chance: clamp(WIN_MIN, WIN_MAX, 0.5 + gap + pts / 100) }
}
/** Economy V2 points that depend on the monster (fast / armoured / magic / elite-boss / researched species), one shared cap per monster */
export const KIND_CAP = 5
export function econKindPts(fx = {}, mon) {
  if (!fx.econFast && !fx.econTough && !fx.econMagic && !fx.econBoss && !fx.research) return 0
  const ms = monStats(mon.id)
  const v = (ms.spd >= 4 ? fx.econFast || 0 : 0) + (ms.def >= 4 ? fx.econTough || 0 : 0) + (ms.mag >= 4 ? fx.econMagic || 0 : 0) + (mon.kind !== 'normal' ? fx.econBoss || 0 : 0) + (fx.research?.[String(mon.id).replace(/_glow$/, '')]?.pts || 0)
  return Math.min(KIND_CAP, v)
}
/** chance to beat one monster with this power (relics, enhanced armor and shadows help) */
export const winChance = (power0, mon, fx = {}) => winParts(power0, mon, fx).chance

/** average win rate against a map's everyday monsters */
export const mapWinRate = (map, power, fx) => { const n = normalsOf(map); return n.reduce((s, m) => s + winChance(power, m, fx), 0) / n.length }

/** win chance against one core monster (×CORE_POW, after `beaten` monsters of the same pack); the core's own monsters are already at full strength */
export const coreWinChance = (power, mon, fx, beaten = 0) => winChance(power * Math.max(0.5, 1 - CORE_FATIGUE * beaten) / (mon.map === 'core' ? 1 : CORE_POW), mon, fx)

/** the town guard against one raider: no skills, no bonuses */
export const raidWinChance = (guard, mon) => { const mp = monPower(mon); return clamp(WIN_MIN, RAID_WIN_MAX, 0.5 + (guard - mp) / (2 * mp)) }

/** how often a comeback lands against the last bosses: party power ÷ boss power, up to 1 */
export const comebackReach = (power, mon) => Math.min(1, power / monPower(mon))
