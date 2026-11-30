/**
 * Parallel selves (ตัวคุณจากโลกคู่ขนาน): the four language heroes. Each one joins the hunt the moment its
 * bachelor's degree (ปริญญาตรี) is earned — no shadow slot needed — and grows with the degree:
 * tier 1 = ปริญญาตรี, tier 2 = ปริญญาโท, tier 3 = ดุษฎีบัณฑิต (all four languages finished).
 * Their bonuses always apply; in the hunt scene one of them steps through a portal per fight, taking turns.
 * At the doctorate the four can strike together (a chance per fight that spends 1 mana; see farm.js legendUnison).
 */
export const PARALLEL = [
  { id: 'sh_en', lang: 'en', name: 'ดยุกดาบพจนานุกรม', world: 'โลกแห่งพจนานุกรม', key: 'shadowPower', vals: [3, 5, 8], text: (v) => `พลังทีม +${v}%` },
  { id: 'sh_ja', lang: 'ja', name: 'นักธนูพู่กันศาลเจ้า', world: 'โลกแห่งศาลเจ้าหมึก', key: 'shadowGuard', vals: [3, 5, 8], text: (v) => `โอกาสชนะทุกไฟต์ +${v} แต้ม` },
  { id: 'sh_zh', lang: 'zh', name: 'บัณฑิตกังฟูไม้ไผ่', world: 'โลกแห่งป่าไผ่', key: 'shadowMat', vals: [3, 5, 8], text: (v) => `ดรอปวัสดุ +${v} แต้ม` },
  { id: 'sh_ko', lang: 'ko', name: 'นักดาบพัดฮันบก', world: 'โลกแห่งพัดลม', key: 'shadowRare', vals: [2, 3, 4], text: (v) => `ของหายาก +${v} แต้ม` },
]
export const PARALLEL_IDS = new Set(PARALLEL.map((p) => p.id))
export const UNISON = { chance: 0.06, mana: 1, name: 'ท่าร่วมสี่โลก', text: 'ดุษฎีบัณฑิต: ทุกไฟต์มีโอกาส 6% ที่ทั้งสี่ร่างโจมตีพร้อมกัน ชนะแน่นอน (ใช้มานา 1)' }

/** degree = { en: 0..4, ... } from the curriculum; doctor = all four finished */
export function parallelState(degree = {}, doctor = false) {
  const list = PARALLEL.map((p) => {
    const d = degree[p.lang] || 0
    const tier = doctor ? 3 : d >= 4 ? 2 : d >= 3 ? 1 : 0
    return { ...p, deg: d, tier, v: tier ? p.vals[tier - 1] : 0, next: tier === 0 ? 'ปริญญาตรีภาษานี้' : tier === 1 ? 'ปริญญาโทภาษานี้' : tier === 2 ? 'ดุษฎีบัณฑิตสี่ภาษา' : null }
  })
  const fx = {}
  for (const p of list) if (p.tier) fx[p.key] = (fx[p.key] || 0) + p.v
  if (doctor) fx.legendUnison = UNISON.chance * 100
  return { list, on: list.filter((p) => p.tier), fx }
}
