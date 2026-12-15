/**
 * V2 (spec ch. 12) hunt goal advice: which open map fits a goal, from the same engine numbers the hunt uses.
 * Expected values (win rate × XP per win per stamina) stand in for the spec's 32 × 30 simulated encounters: they are
 * the mean of those runs without drawing random numbers, so they never read the real save's future rolls.
 * It only suggests; the pin changes when the player confirms.
 */
import { MAPS, normalsOf } from './farmData.js'
import { mapWinRate } from './power.js'
import { huntXpOf } from './farm.js'

export const GOALS = { level: { th: 'เก็บเลเวล', icon: '⭐' }, item: { th: 'หาไอเทม', icon: '🎒' }, story: { th: 'ไปต่อเนื้อเรื่อง', icon: '📜' } }
export const WIN_MIN = 0.7, SWITCH_GAIN = 0.05

/** per open map: { map, win, xpPerSt, matPerSt } — 1 stamina per fight, a loss pays nothing */
export function mapStats(maps, power, fx) {
  return maps.map((m) => {
    const win = mapWinRate(m, power, fx), mons = normalsOf(m)
    const xp = mons.reduce((a, x) => a + huntXpOf(x), 0) / mons.length
    return { map: m, win, xpPerSt: win * xp }
  })
}
/**
 * advise(goal, { maps, power, fx, pinned, wantItem, storyMap })
 * level: maps winning ≥70%, best XP per stamina; keep the pin unless the best is ≥5% better.
 * item: open maps that drop the wanted material, best chance per stamina.
 * story: the nearest open map not yet cleared (storyMap), with its win rate.
 */
export function advise(goal, { maps, power, fx, pinned = null, wantItem = null, storyMap = null }) {
  const st = mapStats(maps, power, fx)
  if (goal === 'story') {
    const s = st.find((x) => x.map.id === storyMap) || st.at(-1)
    return s ? { pick: s, reason: s.win >= 0.5 ? `เป้าเนื้อเรื่องถัดไป · ชนะ ~${Math.round(s.win * 100)}%` : `เป้าเนื้อเรื่องถัดไป แต่ชนะ ~${Math.round(s.win * 100)}% ควรเตรียมทีมก่อน`, risky: s.win < 0.5 } : null
  }
  if (goal === 'item') {
    const has = st.filter((x) => (x.map.mats || []).includes(wantItem))
    if (!has.length) return { pick: null, reason: wantItem ? 'ยังไม่มีด่านที่เปิดแล้วดรอปของชิ้นนี้' : 'เลือกของที่ต้องการก่อน' }
    const best = has.reduce((a, b) => (b.win / (b.map.mats.length || 1) > a.win / (a.map.mats.length || 1) ? b : a))
    return { pick: best, reason: `ดรอปของนี้ · ชนะ ~${Math.round(best.win * 100)}% · สุ่ม 1 ใน ${best.map.mats.length} ชนิด` }
  }
  const ok = st.filter((x) => x.win >= WIN_MIN)
  if (!ok.length) { const b = st.reduce((a, c) => (c.win > a.win ? c : a), st[0]); return b && { pick: b, reason: `ยังไม่มีด่านชนะถึง 70% · ที่ดีที่สุดชนะ ~${Math.round(b.win * 100)}%`, risky: true } }
  const best = ok.reduce((a, b) => (b.xpPerSt > a.xpPerSt || (b.xpPerSt === a.xpPerSt && b.map.id === pinned) ? b : a))
  const cur = ok.find((x) => x.map.id === pinned)
  if (cur && best.map.id !== pinned && best.xpPerSt < cur.xpPerSt * (1 + SWITCH_GAIN)) return { pick: cur, reason: `หมุดเดิมยังดีพอ (ด่านอื่นดีกว่าไม่ถึง 5%) · ${cur.xpPerSt.toFixed(1)} EXP ต่อพลัง`, keep: true }
  return { pick: best, reason: `${best.xpPerSt.toFixed(1)} EXP ต่อพลัง · ชนะ ~${Math.round(best.win * 100)}%${cur ? ` (ดีกว่าหมุดเดิม ${Math.round((best.xpPerSt / cur.xpPerSt - 1) * 100)}%)` : ''}` }
}
export { MAPS }
