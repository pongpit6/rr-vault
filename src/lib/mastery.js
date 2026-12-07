/**
 * Economy V2 step 3 (owner approved 7 Dec 2026; numbers = GPT's Skill/Academy addendum candidates, inside V2_CAP):
 * - Skill Mastery: after Rank 5 each skill has two branches (A/B) with tiers I/II/III (5/10/20 skill points, member level 20/30/40).
 *   Both branches can be learnt; one is active per skill and switching is free. Tier I/II give 1/3 and 2/3 of tier III.
 *   Mastery points come from the member's own points first, then free points (same rule as skill ranks).
 *   Both branches at III = Grand Master of that skill (title only, no extra power).
 * - Academy: party-wide courses paid with free skill points + FIAT; one advanced course and one combo skill active at a time.
 * Effects use the shared channels of services.js (power %, win pts, kind pts, mana, materials, rare, procs) and the shared cap.
 */
export const MASTERY_COST = [0, 5, 10, 20] // tier I, II, III
export const MASTERY_LV = [0, 20, 30, 40] // the member's own level for each tier
export const MASTERY_NAME = ['', 'I', 'II', 'III']
export const MASTERY = {
  blade: { a: { name: 'คมดาบหนักแน่น', key: 'power', v: 3, unit: '%', what: 'พลังทีม' }, b: { name: 'ดาบทะลวงเกราะ', key: 'tough', v: 3, unit: ' แต้ม', what: 'ชนะมอนเกราะหนา (DEF 4–5)' } },
  storm: { a: { name: 'พายุเก็บเกี่ยว', key: 'mat', v: 3, unit: '%', what: 'ดรอปวัสดุ' }, b: { name: 'พายุประหยัดแรง', key: 'mana', v: 1, unit: '/วัน', what: 'มานา' } },
  bless: { a: { name: 'พรแน่นหนา', key: 'proc', v: 5, unit: '%', what: 'โอกาสสกิลทำงาน' }, b: { name: 'พรต้านเวท', key: 'magic', v: 3, unit: ' แต้ม', what: 'ชนะมอนสายเวท (MAG 4–5)' } },
  revive: { a: { name: 'แสงฟื้นฟูเร็ว', key: 'proc', v: 5, unit: '%', what: 'โอกาสสกิลทำงาน' }, b: { name: 'แสงประหยัดมานา', key: 'mana', v: 2, unit: '/วัน', what: 'มานา' } },
  arcane: { a: { name: 'เวทเข้มข้น', key: 'power', v: 3, unit: '%', what: 'พลังทีม' }, b: { name: 'บ่อมานา', key: 'mana', v: 3, unit: '/วัน', what: 'มานา' } },
  meteor: { a: { name: 'ดาวตกล่าบอส', key: 'boss', v: 3, unit: ' แต้ม', what: 'ชนะหัวหน้าและบอส' }, b: { name: 'ดาวตกประหยัด', key: 'mana', v: 2, unit: '/วัน', what: 'มานา' } },
  eye: { a: { name: 'สายตาเก็บของ', key: 'mat', v: 5, unit: '%', what: 'ดรอปวัสดุ' }, b: { name: 'สายตาของหายาก', key: 'rare', v: 3, unit: ' แต้ม', what: 'ของหายาก' } },
  hawk: { a: { name: 'เหยี่ยวไล่ล่า', key: 'fast', v: 3, unit: ' แต้ม', what: 'ชนะมอนสายเร็ว (SPD 4–5)' }, b: { name: 'เหยี่ยวคล่องแคล่ว', key: 'proc', v: 5, unit: '%', what: 'โอกาสสกิลทำงาน' } },
}
export const tierValue = (br, tier) => Math.round((br.v * tier) / 3 * 10) / 10
/** skill points one member has spent on mastery (both branches of their skills) */
export const masterySpent = (mastery = {}, skillIds = []) => skillIds.reduce((t, id) => t + ['a', 'b'].reduce((u, b) => u + MASTERY_COST.slice(1, (mastery[id]?.[b] || 0) + 1).reduce((x, y) => x + y, 0), 0), 0)
export const grandMaster = (mastery = {}, id) => (mastery[id]?.a || 0) >= 3 && (mastery[id]?.b || 0) >= 3

export const ACADEMY = [
  { id: 'pierce', kind: 'adv', name: 'ทะลวงเกราะ', sp: 25, fiat: 2500, key: 'tough', v: 4, lv: 20, skill: 'blade', what: 'ชนะมอนเกราะหนา +4 แต้ม' },
  { id: 'ward', kind: 'adv', name: 'ต้านทานเวท', sp: 25, fiat: 2500, key: 'magic', v: 4, lv: 20, skill: 'bless', what: 'ชนะมอนสายเวท +4 แต้ม' },
  { id: 'manaflow', kind: 'adv', name: 'ควบคุมมานา', sp: 30, fiat: 3500, key: 'mana', v: 3, lv: 20, skill: 'revive', what: 'มานา +3/วัน' },
  { id: 'hunter', kind: 'adv', name: 'นักล่า', sp: 30, fiat: 3500, key: 'mat', v: 5, lv: 20, skill: 'eye', what: 'ดรอปวัสดุ +5%' },
  { id: 'slayer', kind: 'adv', name: 'ปราบอสูร', sp: 50, fiat: 7500, key: 'boss', v: 4, lv: 30, skill: 'meteor', mastery: 1, what: 'ชนะหัวหน้าและบอส +4 แต้ม' },
  { id: 'unity', kind: 'adv', name: 'ประสานปาร์ตี้', sp: 80, fiat: 12000, key: 'power', v: 4, lv: 30, anyMastery: 1, all4: true, what: 'พลังทีม +4% เมื่อสมาชิกครบ 4 คน' },
  { id: 'sacred', kind: 'combo', name: 'ดาบศักดิ์สิทธิ์ (ฮีโร่+ลูน่า)', sp: 40, fiat: 5000, key: 'boss', v: 3, lv: 40, pair: ['knight', 'healer'], what: 'ชนะหัวหน้าและบอส +3 แต้ม' },
  { id: 'arrow', kind: 'combo', name: 'ศรเวท (ไพร์+ฟิน)', sp: 40, fiat: 5000, key: 'fast', v: 3, lv: 40, pair: ['mage', 'ranger'], what: 'ชนะมอนสายเร็ว +3 แต้ม' },
  { id: 'harmony', kind: 'combo', name: 'มานาประสาน (ลูน่า+ไพร์)', sp: 50, fiat: 7500, key: 'mana', v: 2, lv: 40, pair: ['healer', 'mage'], what: 'มานา +2/วัน' },
  { id: 'perfect', kind: 'combo', name: 'ล่าไร้ที่ติ (ฮีโร่+ฟิน)', sp: 50, fiat: 7500, key: 'mat', v: 3, lv: 40, pair: ['knight', 'ranger'], what: 'ดรอปวัสดุ +3%' },
]
export const ACADEMY_BY_ID = Object.fromEntries(ACADEMY.map((c) => [c.id, c]))
export const academySpent = (academy = {}) => Object.keys(academy.learnt || {}).reduce((t, id) => t + (ACADEMY_BY_ID[id]?.sp || 0), 0)
/** why a course cannot be learnt yet (null = it can) */
export function academyGate(c, { level = 1, skills = {}, mastery = {}, joined = [] }) {
  if (level < c.lv) return `ต้องเลเวลปาร์ตี้ ${c.lv}`
  if (c.skill && (skills[c.skill] || 0) < 5) return 'ต้องอัปสกิลที่เกี่ยวข้องถึง Rank 5'
  if (c.mastery && !((mastery[c.skill]?.a || 0) >= c.mastery || (mastery[c.skill]?.b || 0) >= c.mastery)) return 'ต้องมี Mastery I ของสกิลที่เกี่ยวข้อง'
  if (c.anyMastery && !Object.values(mastery).some((m) => (m?.a || 0) >= 1 || (m?.b || 0) >= 1)) return 'ต้องมี Mastery I อย่างน้อย 1 สกิล'
  if (c.pair && !c.pair.every((m) => m === 'knight' || joined.includes(m))) return 'สมาชิกทั้งคู่ต้องเข้าทีมแล้ว'
  return null
}

/** raw bonus channels from mastery and academy (services.econFx adds training and applies the cap) */
export function progressionRaw(farm = {}, joined = []) {
  const raw = {}
  const add = (k, v) => { raw[k] = (raw[k] || 0) + v }
  for (const [id, m] of Object.entries(farm.mastery || {})) {
    const br = MASTERY[id]?.[m?.on], tier = m?.[m?.on] || 0
    if (br && tier && (farm.skills?.[id] || 0) >= 5) add(br.key, tierValue(br, tier))
  }
  const ac = farm.academy || {}
  for (const id of [ac.adv, ac.combo]) {
    const c = ACADEMY_BY_ID[id]
    if (!c || !ac.learnt?.[id]) continue
    if (c.all4 && !['healer', 'mage', 'ranger'].every((m) => joined.includes(m))) continue
    if (c.pair && !c.pair.every((m) => m === 'knight' || joined.includes(m))) continue
    add(c.key, c.v)
  }
  return raw
}
