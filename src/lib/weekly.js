/**
 * Weekly features from GPT's mini-game list (owner: "ทำทุกอย่างให้เสร็จ รวมถึงมินิเกมหรือฟีเจอร์เสริม", 7 Dec 2026),
 * built as features of the existing game, not separate games. Everything is the same on every device (seeded by week).
 * - นโยบายเมือง (weekly town policy): one free choice a week, each with a gain and a cost.
 * - คำขอพ่อค้า (merchant requests): 3 deliveries a week, paying the sale price +20% plus one rare material.
 *   Quota 30/20/15 pieces (GPT addendum §14). Items cannot be bought anywhere, so there is no arbitrage.
 * - เส้นทางนำโชค (weekly route buff): one map a week gives hunt EXP +10% there; together with other Economy V2
 *   XP it never goes past V2_CAP.xp.
 * No GOLD, no gold shards, no card/equipment/rarity drop changes.
 */
import { MAPS, MAP_BY_ID, MATS, trophyPrice, MON_BY_ID } from './farmData'

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return h >>> 0 }

/* ---- weekly town policy ---- */
export const POLICIES = [
  { id: 'trade', name: 'ส่งเสริมการค้า', icon: '⚖️', income: 5, happy: -3, what: 'รายได้เมือง +5% · ความสุข −3' },
  { id: 'fest', name: 'ลานรื่นเริงประจำสัปดาห์', icon: '🎪', income: -3, happy: 6, what: 'ความสุข +6 · รายได้เมือง −3%' },
  { id: 'guard', name: 'เพิ่มเวรยาม', icon: '🛡️', income: -2, raid: 20, what: 'ป้องกันเมืองตอนถูกบุก +20% · รายได้เมือง −2%' },
  { id: 'study', name: 'ทุนการศึกษา', icon: '📖', income: -3, xp: 3, what: 'EXP ล่า +3% (อยู่ในเพดานรวม) · รายได้เมือง −3%' },
]
export const POLICY_BY_ID = Object.fromEntries(POLICIES.map((p) => [p.id, p]))
/** the policy in force this week (town.policy = { week, id }); none if it was set in another week */
export const policyNow = (town = {}, week) => (town.policy?.week === week ? POLICY_BY_ID[town.policy.id] || null : null)

/* ---- merchant requests ---- */
export const REQUEST_QTY = [30, 20, 15]
export const REQUEST_BONUS = [{ ink: 1 }, { mcrystal: 1 }, { page: 1 }]
export const REQUEST_MARKUP = 1.2
const COMMON = ['herb', 'fruit', 'wood', 'fiber', 'stone', 'hide', 'feather', 'iron', 'cloth', 'dye']
/** this week's 3 requests: a common material, an everyday trophy of an open map, another common material */
export function merchantRequests(week, openMaps = MAPS) {
  const maps = openMaps.length ? openMaps : [MAPS[0]]
  const mats = [...COMMON].sort((a, b) => hash(week + a) - hash(week + b))
  const map = maps[hash(week + 'map') % maps.length], mons = map.mons.filter((m) => m.kind === 'normal')
  const mon = mons[hash(week + 'mon') % mons.length]
  const keys = [mats[0], 't:' + mon.id, mats[1]]
  return keys.map((k, i) => {
    const price = k.startsWith('t:') ? trophyPrice(MON_BY_ID[k.slice(2)]) : MATS[k].price
    return { id: `rq_${week}_${i}`, k, qty: REQUEST_QTY[i], fiat: Math.ceil(REQUEST_QTY[i] * price * REQUEST_MARKUP), bonus: REQUEST_BONUS[i] }
  })
}
export const requestDone = (farm = {}, id) => !!farm.requests?.[id]

/* ---- weekly route buff ---- */
export const ROUTE_XP = 10
export const routeOfWeek = (week) => MAPS[hash(week + 'route') % MAPS.length].id
export const routeName = (week) => MAP_BY_ID[routeOfWeek(week)]?.name || ''
