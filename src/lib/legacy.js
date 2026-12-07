/**
 * Economy V2 step 4 (owner approved 7 Dec 2026, GPT addendum §6.3, §11, §14): long-term collection.
 * - Town projects: five one-time builds behind land levels. Utility + collection, never a money printer.
 *   Cathedral mana/stamina go through the shared V2 cap (services.econFx `extra`).
 * - GOLD collectibles: 8 status items, 138 GOLD in all. No combat effect at all.
 * - Legacy research: give up to 10 free skill points a week; milestones give titles only (no FIAT, GOLD or power back).
 */

export const PROJECTS = [
  { id: 'archive', name: 'หอจดหมายเหตุ', land: 2, fiat: 15000, icon: '📜', what: 'สถิติการผจญภัยทั้งหมด · ค่าวิจัยสายพันธุ์ลด 5%' },
  { id: 'institute', name: 'สถาบันนักผจญภัย', land: 3, fiat: 25000, icon: '🏫', what: 'ค่าเรียน Academy ลด 10%' },
  { id: 'fame', name: 'หอเกียรติยศ', land: 4, fiat: 50000, icon: '🏛️', what: 'แสดงฉายาของสมาชิก · ความสุขเมือง +5' },
  { id: 'museum', name: 'พิพิธภัณฑ์แห่งอาณาจักร', land: 4, fiat: 75000, icon: '🖼️', what: 'ตู้จัดแสดงอุปกรณ์ 20 ช่อง (ไม่เพิ่มพลัง) · แผงตลาด +2 ช่อง' },
  { id: 'cathedral', name: 'มหาวิหารแห่งผลึก', land: 5, fiat: 150000, icon: '⛪', what: 'ความสุขเมือง +10 · มานา +2 · พลังกาย +2/วัน (อยู่ในเพดานรวม)' },
]
export const PROJECT_BY_ID = Object.fromEntries(PROJECTS.map((p) => [p.id, p]))
export const hasProject = (town = {}, id) => !!town.projects?.[id]
export const projectHappy = (town = {}) => (hasProject(town, 'fame') ? 5 : 0) + (hasProject(town, 'cathedral') ? 10 : 0)
/** raw V2 channels from projects (capped together with everything else in econFx) */
export const projectRaw = (town = {}) => (hasProject(town, 'cathedral') ? { mana: 2, stamina: 2 } : {})
export const researchDiscount = (town = {}) => (hasProject(town, 'archive') ? 0.05 : 0)
export const academyDiscount = (town = {}) => (hasProject(town, 'institute') ? 0.1 : 0)
export const stallBonus = (town = {}) => (hasProject(town, 'museum') ? 2 : 0)
export const SHOWCASE_SLOTS = 20
export const discounted = (fiat, d) => Math.round(fiat * (1 - d))

export const GOLD_ITEMS = [
  { id: 'badge', name: 'ตรานักผจญภัย', gold: 3, icon: '🎖️' },
  { id: 'gm_outfit', name: 'ชุด Grand Master', gold: 5, icon: '🥋' },
  { id: 'flag', name: 'ธงอาณาจักร', gold: 5, icon: '🚩' },
  { id: 'statue', name: 'รูปปั้นตำนาน', gold: 10, icon: '🗿' },
  { id: 'shadow_skin', name: 'Skin ทหารเงา', gold: 15, icon: '👤' },
  { id: 'crown', name: 'มงกุฎนักสะสม', gold: 20, icon: '👑' },
  { id: 'monument', name: 'อนุสาวรีย์ตำนาน', gold: 30, icon: '🏯' },
  { id: 'heirloom', name: 'มรดกประจำอาณาจักร', gold: 50, icon: '💎' },
]
export const GOLD_ITEM_BY_ID = Object.fromEntries(GOLD_ITEMS.map((x) => [x.id, x]))

export const LEGACY_WEEK = 10
export const LEGACY_TIERS = [
  { sp: 50, name: 'Bronze', reward: 'ตรานักวิจัย' },
  { sp: 150, name: 'Silver', reward: 'กรอบโปรไฟล์' },
  { sp: 300, name: 'Gold', reward: 'ฉายานักปราชญ์' },
  { sp: 500, name: 'Platinum', reward: 'ธงเมือง' },
  { sp: 750, name: 'Diamond', reward: 'รูปปั้น' },
  { sp: 1000, name: 'Legendary', reward: 'ฉายาตำนานแห่งปัญญา' },
]
export const LEGACY_ETERNAL = 500
export const legacyTotal = (farm = {}) => farm.legacy?.total || 0
/** wk = town.weekKey() of today (passed in: town.js imports this file) */
export const legacyWeekLeft = (farm = {}, wk) => Math.max(0, LEGACY_WEEK - (farm.legacy?.week === wk ? farm.legacy.n || 0 : 0))
/** reached tiers, the next one, and eternal honours (every 500 after Legendary) */
export function legacyInfo(total = 0) {
  const got = LEGACY_TIERS.filter((t) => total >= t.sp), next = LEGACY_TIERS.find((t) => total < t.sp) || null
  const top = LEGACY_TIERS[LEGACY_TIERS.length - 1].sp
  const eternal = total >= top ? Math.floor((total - top) / LEGACY_ETERNAL) : 0
  return { got, next, eternal, nextEternal: total >= top ? top + (eternal + 1) * LEGACY_ETERNAL : null }
}
