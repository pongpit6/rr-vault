/** What a craft or a quest asks for: materials by name, trophies by land and kind ('forest:N' everyday, ':E' elite, ':B' boss; any species, the ones he has most of go first). */
import { MAP_BY_ID, MATS } from '../farmData'
const KIND = { N: 'normal', E: 'elite', B: 'boss' }, KTH = { N: 'ซากมอน', E: 'ซากหัวหน้า', B: 'ซากบอส' }
export const SHORT = { meadow: 'ทุ่งหญ้า', forest: 'ป่าลึก', mine: 'เหมือง', swamp: 'หนองน้ำ', desert: 'ทะเลทราย', snow: 'ภูเขาหิมะ', volcano: 'ภูเขาไฟ', shadow: 'ปราสาทเงา' }
export const isTrophy = (k) => k.includes(':')
/** materials that a failed craft may eat; pages, magic crystals, stars and trophies never */
export const COMMON = (k) => !isTrophy(k) && !MATS[k]?.rare
export const kindsOf = (k) => { const [l, g] = k.split(':'); return MAP_BY_ID[l].mons.filter((m) => m.kind === KIND[g]).map((m) => `t:${m.id}`) }
export const haveOf = (k, bag) => (isTrophy(k) ? kindsOf(k).reduce((a, t) => a + (bag[t] || 0), 0) : bag[k] || 0)
export const needName = (k) => (isTrophy(k) ? `${KTH[k.split(':')[1]]} ${SHORT[k.split(':')[0]]}` : MATS[k]?.name || k)
export const needIcon = (k, bag = {}) => (isTrophy(k) ? kindsOf(k).sort((a, b) => (bag[b] || 0) - (bag[a] || 0))[0] : k)
export const canGive = (need, bag, n = 1) => Object.entries(need).every(([k, v]) => haveOf(k, bag) >= v * n)
/** the very things that leave the bag, as negative numbers by 'bag.…' path; null when something is missing */
export function takeOf(need, bag, share = 1) {
  const out = {}; for (const [k, v0] of Object.entries(need)) {
    let v = share === 1 ? v0 : Math.max(1, Math.round(v0 * share)); if (!isTrophy(k)) { if ((bag[k] || 0) < v) return null; out[`bag.${k}`] = -v; continue }
    for (const t of kindsOf(k).sort((a, b) => (bag[b] || 0) - (bag[a] || 0))) { const n = Math.min(v, bag[t] || 0); if (n) { out[`bag.${t}`] = -n; v -= n } } if (v) return null
  } return out
}
