/**
 * Monster research tiers (Economy V2 step 3, GPT's Monster Research addendum, on top of the free research that shows
 * personality after 10 kills): per species, paid with FIAT + its own trophies, gated by kills of that species.
 * I สำรวจ: explorer badge (honour) · II วิเคราะห์: +1 win point vs that species · III เชี่ยวชาญ: +2 win points and hunt EXP +5% vs it.
 * Win points count in the "by kind" bucket of the shared cap (services.V2_CAP.kind). Cards and drops are never touched.
 */
import { MON_BY_ID } from './farmData'
export const RESEARCH_GATE = { normal: [25, 100, 500], elite: [10, 25, 100], boss: [5, 10, 50] }
export const RESEARCH_COST = [null, { fiat: 500, trophy: 5 }, { fiat: 1500, trophy: 10 }, { fiat: 3000, trophy: 20 }]
export const RESEARCH_FX = [{ pts: 0, xp: 0 }, { pts: 0, xp: 0 }, { pts: 1, xp: 0 }, { pts: 2, xp: 5 }]
export const RESEARCH_NAME = ['', 'สำรวจ', 'วิเคราะห์', 'เชี่ยวชาญ']
export const researchTier = (farm = {}, id) => farm.research?.[id] || 0
/** what the next tier needs, or null when done */
export function researchNext(farm = {}, id) {
  const mon = MON_BY_ID[id], t = researchTier(farm, id)
  if (!mon || t >= 3 || mon.map === 'core') return null
  const kills = (farm.dex?.[id] || 0) + (farm.glowDex?.[id] || 0), gate = (RESEARCH_GATE[mon.kind] || RESEARCH_GATE.normal)[t]
  const c = RESEARCH_COST[t + 1]
  return { tier: t + 1, kills, gate, fiat: c.fiat, trophy: c.trophy, have: farm.bag?.['t:' + id] || 0, killsOk: kills >= gate }
}
export function researchFx(farm = {}) {
  const out = {}
  for (const [id, t] of Object.entries(farm.research || {})) if (t >= 2 && MON_BY_ID[id]) out[id] = RESEARCH_FX[t]
  return out
}
