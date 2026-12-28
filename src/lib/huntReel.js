/**
 * What the hunt remembers and says, for the scene only (owner 28 Dec 2026). Nothing here gives anything.
 * bestOf: the few fights worth seeing again after time away. roadFolk: who can be met on the road (only people who live in the town).
 */
import { MON_BY_ID } from './farmData'
import { RESIDENTS } from './town'
import { NPC_BY_ID } from './town'

export const REEL = 4
/** how much a fight is worth seeing again, and the short reason */
export function worth(l) {
  const kind = MON_BY_ID[l.mon]?.kind, r = l.eq?.r || 0
  if (l.win && kind === 'boss') return [100, 'BOSS DOWN']; if (l.glowCard) return [90, 'GLOW CARD']; if (l.win && r >= 2) return [80 + r, 'RARE GEAR']; if (l.card || l.pity?.length) return [70, 'NEW CARD']
  if (!l.win && kind === 'boss') return [60, 'TOUGH BOSS']; if (l.win && l.glow) return [50, 'GLOWING ONE']; if (l.win && kind === 'elite') return [40, 'PACK LEADER']; if (l.eq) return [30 + r, 'NEW GEAR']; if (l.win && (l.skills || []).length) return [20 + l.skills.length, 'SKILL HIT']; return [l.win ? 10 : 5, l.win ? 'CLEAN WIN' : 'CLOSE FIGHT']
}
const slim = (l) => ({ mon: l.mon, map: l.map, win: !!l.win, at: l.at, why: worth(l)[1], drops: Object.fromEntries(Object.entries(l.drops || {}).slice(0, 3)), skills: (l.skills || []).slice(0, 2), ...(l.glow ? { glow: true } : {}) })
/** the best REEL fights in the order they happened; one monster shows only once */
export function bestOf(logs = [], n = REEL) {
  const seen = new Set(), out = []; for (const [i] of logs.map((l, i) => [i, worth(l)[0]]).sort((a, b) => b[1] - a[1] || b[0] - a[0])) { const l = logs[i]; if (!MON_BY_ID[l.mon] || seen.has(l.mon)) continue; seen.add(l.mon); out.push(i); if (out.length >= n) break }
  return out.sort((a, b) => a - b).map((i) => slim(logs[i]))
}
/** the reel of a time away: kept with it, or (saved before this existed) taken from the last fights */
export const reelOf = (f) => { const a = f?.away; if (!a) return []; return a.best?.length ? a.best : bestOf((f.recent || []).filter((l) => l.at && l.at >= a.from && !l.pack)) }

const SAY = { npc_merchant: 'แวะดูของที่ตลาดนะ!', npc_farmer: 'ไปดูแปลงผักมา', npc_smith: 'ดาบยังคมอยู่ไหม' }, HELLO = ['สู้ ๆ นะ!', 'เจอกันที่เมืองนะ', 'วันนี้อากาศดีจัง', 'ฝากดูทางข้างหน้าด้วย']
export function roadFolk(rpg) { const l = [...RESIDENTS.map((r) => r.sprite), ...(rpg.town?.npcs || []).map((id) => NPC_BY_ID[id]?.sprite)].filter(Boolean); return [...new Set(l)].map((sprite, i) => ({ sprite, say: SAY[sprite] || HELLO[i % HELLO.length] })) }
