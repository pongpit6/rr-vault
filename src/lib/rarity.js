/**
 * Item rarity (ระดับความหายาก): every bag item belongs to one tier, shown as a coloured pixel frame.
 * Glowing monsters only raise the drops of the two common tiers; rare and above drop as from a normal monster.
 */
import { MON_BY_ID } from './farmData'

export const TIERS = {
  // color: frame/text on light cards · bg: slot fill · text: readable name colour · light: on the dark hunt scene
  common: { name: 'ธรรมดา', en: 'Common', rank: 1, color: '#9ca3af', bg: '#f8fafc', text: '#475569', light: '#e5e7eb' },
  uncommon: { name: 'ดี', en: 'Uncommon', rank: 2, color: '#22c55e', bg: '#f0fdf4', text: '#15803d', light: '#86efac' },
  rare: { name: 'หายาก', en: 'Rare', rank: 3, color: '#3b82f6', bg: '#eff6ff', text: '#1d4ed8', light: '#93c5fd' },
  epic: { name: 'ล้ำค่า', en: 'Epic', rank: 4, color: '#a855f7', bg: '#faf5ff', text: '#7e22ce', light: '#d8b4fe' },
  legendary: { name: 'ตำนาน', en: 'Legendary', rank: 5, color: '#f59e0b', bg: '#fffbeb', text: '#b45309', light: '#fcd34d' },
}
const MAT_TIER = {
  herb: 'common', fruit: 'common', wood: 'common', fiber: 'common', stone: 'common', hide: 'common', feather: 'common',
  iron: 'uncommon', cloth: 'uncommon', dye: 'uncommon',
  crystal: 'rare', ink: 'rare', mcrystal: 'rare',
  page: 'epic',
  shard: 'legendary', star: 'legendary',
}
const TROPHY_TIER = { normal: 'common', elite: 'rare', boss: 'epic' }

/** tier id of a bag key (material id or `t:<monster id>`) */
export function tierOf(k) {
  if (String(k).startsWith('t:')) return TROPHY_TIER[MON_BY_ID[k.slice(2)]?.kind] || 'common'
  return MAT_TIER[k] || 'common'
}
export const tierInfo = (k) => TIERS[tierOf(k)]
/** glowing monsters boost only these tiers */
export const glowBoosted = (k) => TIERS[tierOf(k)].rank <= 2
