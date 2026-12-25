/**
 * Fishing at the town pond (owner 8 Dec 2026, step 4). Timing game: 5 casts a Bangkok day.
 * A marker swings along the line; tap when it is inside the fish's zone. Centre = perfect (full points),
 * inside = good (one point less, at least 1), outside = the fish gets away. The fish of each cast is seeded by the day and
 * the cast number (a refresh never re-rolls it); bigger fish have narrower zones and faster markers.
 * Fish points are kept in the creel and cooked into camp supplies: COOK_PTS points + COOK_FIAT FIAT → COOK_SUP supplies,
 * at most COOK_DAY times a day, never above the camp supply cap. A hired fisher at level 3 / 5 makes cooking 5 / 10% cheaper (FIAT only).
 */
const hash = (s) => {
  let h = 2166136261
  for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16
  return h >>> 0
}
export const CASTS = 5, COOK_DAY = 2, COOK_PTS = 3, COOK_FIAT = 20, COOK_SUP = 2
export const FISH = [
  { id: 's', name: 'ปลาซิวทอง', pts: 1, zone: 0.26, speed: 1.0, w: 0.45, icon: '🐟' },
  { id: 'm', name: 'ปลาตะเพียนเงิน', pts: 2, zone: 0.18, speed: 1.3, w: 0.32, icon: '🐠' },
  { id: 'l', name: 'ปลาช่อนยักษ์', pts: 3, zone: 0.13, speed: 1.6, w: 0.18, icon: '🐡' },
  { id: 'r', name: 'ปลาคาร์ปเรืองแสง', pts: 5, zone: 0.09, speed: 2.0, w: 0.05, icon: '✨' },
]
export const FISH_BY = Object.fromEntries(FISH.map((f) => [f.id, f]))
/** the fish waiting on cast n of a day; only its shadow size is shown before the cast */
export function castOf(day, n) {
  const r = hash(`${day}:${n}:fish`) / 4294967296
  let acc = 0, fish = FISH[0]
  for (const f of FISH) { acc += f.w; if (r < acc) { fish = f; break } }
  const at = 0.18 + (hash(`${day}:${n}:at`) % 640) / 1000 // zone centre 0.18–0.82
  return { fish: fish.id, at, zone: fish.zone, speed: fish.speed, shadow: fish.pts >= 3 ? 'ใหญ่' : fish.pts === 2 ? 'กลาง' : 'เล็ก' }
}
/** judge a tap at position pos (0–1) */
export function judge(cast, pos) {
  const d = Math.abs(pos - cast.at), F = FISH_BY[cast.fish]
  if (d <= cast.zone / 4) return { grade: 'perfect', pts: F.pts }
  if (d <= cast.zone / 2) return { grade: 'good', pts: Math.max(1, F.pts - 1) }
  return { grade: 'miss', pts: 0 }
}
export const GRADE_TH = { perfect: 'PERFECT!', good: 'GOOD', miss: 'MISS' }
