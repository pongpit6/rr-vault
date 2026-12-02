/**
 * Legendary skills (สกิลตำนาน): one per party member, unlocked by real habits.
 * - Tier by the total number of days the habit was done: 30 / 100 / 365 days → tier 1 / 2 / 3 (kept forever).
 * - Awake (full power) when the habit was done on at least AWAKE_NEED of the last 7 days (rest days count as done).
 *   Asleep it still works at half power, and wakes again the day the habit comes back.
 * Effects go into the fight fx (farm.js): legendQuake, legendDawn, legendMat, legendRare, plus xpPct and shadowMana.
 */
import { doneOf, countsOf, addDays } from './habits'

export const LEGEND_TIERS = [30, 100, 365]
export const AWAKE_NEED = 4

export const LEGENDS = [
  {
    id: 'lg_quake', member: 'knight', name: 'ปฐพีสะท้าน', from: 'ออกกำลังกาย',
    day: (d, x) => countsOf('exercise', x.days[d] || {}),
    full: [3, 4, 6], half: [2, 2, 3],
    fx: (v) => ({ legendQuake: v }),
    text: (v) => `ชนะแล้วมีโอกาส ${v}% ฟันมอนสเตอร์ตัวถัดไปฟรี (ได้ของเพิ่ม ไม่ใช้พลังกาย · ตัวฟรีไม่ดรอปเศษทอง)`,
  },
  {
    id: 'lg_dawn', member: 'healer', name: 'รุ่งอรุณแห่งสติ', from: 'นั่งสมาธิ หรือ นอนตรงเวลา',
    day: (d, x) => doneOf('meditate', x.days[d] || {}) > 0 || !!x.days[d]?.sleep?.onTime,
    full: [1, 2, 3], half: [1, 1, 2],
    fx: (v) => ({ legendDawn: v }),
    text: (v) => `แพ้ ${v} ครั้งแรกของแต่ละวัน ลูน่าพาทีมลุกขึ้นมาชนะ`,
  },
  {
    id: 'lg_tome', member: 'mage', name: 'คัมภีร์พันหน้า', from: 'อ่านหนังสือ หรือ ท่องศัพท์',
    day: (d, x) => doneOf('read', x.days[d] || {}) > 0 || doneOf('vocab', x.days[d] || {}) > 0,
    full: [10, 20, 30], half: [5, 10, 15],
    fx: (v) => ({ xpPct: v, shadowMana: Math.round(v / 10) }),
    text: (v) => `EXP จากการล่า +${v}% · มานา +${Math.round(v / 10)} ต่อวัน`,
  },
  {
    id: 'lg_trail', member: 'ranger', name: 'รอยเท้าผู้มัธยัสถ์', from: 'วันไม่ใช้เงิน หรือ บันทึกรายการ',
    day: (d, x) => !!x.noSpend[d] || x.logged.has(d),
    full: [4, 6, 8], half: [2, 3, 4],
    fx: (v) => ({ legendMat: v, legendRare: Math.round(v * 0.4) }),
    text: (v) => `โอกาสดรอปวัสดุ +${v}% · ของหายาก +${Math.round(v * 0.4)}% (คูณจากโอกาสเดิม)`,
  },
]
export const LEGEND_BY_ID = Object.fromEntries(LEGENDS.map((l) => [l.id, l]))

/** every legend's state: total days, last-7 count, tier (0 = locked), awake, its value and the fx it gives */
export function legendState({ days = {}, noSpend = {}, logged = new Set(), today }) {
  const x = { days, noSpend, logged }
  const all = new Set([...Object.keys(days), ...Object.keys(noSpend), ...logged])
  return LEGENDS.map((L) => {
    let total = 0
    for (const d of all) if (d <= today && !days[d]?.pause && L.day(d, x)) total++
    let week = 0
    for (let i = 0; i < 7; i++) { const d = addDays(today, -i); if (days[d]?.pause || L.day(d, x)) week++ }
    const tier = LEGEND_TIERS.filter((n) => total >= n).length, awake = week >= AWAKE_NEED
    const v = tier ? (awake ? L.full : L.half)[tier - 1] : 0
    return { ...L, total, week, tier, awake, v, next: LEGEND_TIERS[tier] || null, fxv: tier ? L.fx(v) : {}, desc: L.text(tier ? v : L.full[0]) }
  })
}
