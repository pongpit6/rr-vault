/**
 * How the 50 fish behave: ten kinds, one for each fish, the same since the first fishing game (spec V3 §12). How hard each kind pulls: lib/land/water.js.
 */
import { hash } from './core'
import { FISHES, FISH_SP } from '../herbFish'

/** the ten kinds */
export const BEHAVIOR = {
  calm: { th: 'ว่ายเอื่อย', icon: '🐟' },
  fast: { th: 'ว่องไว', icon: '💨' },
  heavy: { th: 'ตัวหนัก', icon: '🪨' },
  trickster: { th: 'เจ้าเล่ห์', icon: '🌀' },
  deep: { th: 'ดำดิ่ง', icon: '⬇️' },
  jumper: { th: 'กระโดด', icon: '⬆️' },
  spiral: { th: 'ว่ายวน', icon: '🔄' },
  endurance: { th: 'อึดทน', icon: '⏳' },
  burst: { th: 'พุ่งพรวด', icon: '⚡' },
  legendary: { th: 'ตำนาน', icon: '👑' },
}
/** stable species → behaviour manifest (at least one species per behaviour; legendary only for epic fish) */
const POOL = { common: ['calm', 'fast', 'endurance'], uncommon: ['calm', 'fast', 'heavy', 'jumper', 'spiral'], rare: ['fast', 'heavy', 'trickster', 'deep', 'burst'], epic: ['heavy', 'trickster', 'legendary'] }
export const FISH_BEHAVIOR = (() => {
  const m = Object.fromEntries(FISHES.map((f) => { const p = POOL[f.rarity]; return [f.id, p[hash(`${f.id}:behavior:v3`) % p.length]] }))
  // make sure every behaviour has a species: give a missing one to the first species (by id) that may have it and whose own behaviour is shared
  for (const b of Object.keys(BEHAVIOR)) {
    if (Object.values(m).includes(b)) continue
    const cnt = (x) => Object.values(m).filter((y) => y === x).length
    const sp = FISHES.map((f) => f.id).sort().find((id) => POOL[FISH_SP[id].rarity].includes(b) && cnt(m[id]) > 1)
    if (sp) m[sp] = b
  }
  return m
})()
