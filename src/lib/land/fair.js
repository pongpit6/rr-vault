/**
 * The fair in the town, every day another contest (owner 31 Dec 2026: the land and the town belong together): vegetables, fish, dishes, animals. He may enter as often as he likes; the best of the day counts.
 * Bronze, silver and gold give something for the land, each once a day; the first gold of each contest a rosette, all four the stand for them. No FIAT, no GOLD.
 * land.v = { [kind]: { d: day, s: best of the day, p: place reached (0–3), m: best ever, t } }. Pure; land/deeds.js pays.
 */
import { cropOf, CROPS } from './crops'
import { DISH } from './kitchen'
import { roll, picked } from './land'
import { heartsOf } from './herd'
import { FISH_SP } from '../herbFish'
export const KINDS = ['veg', 'fish', 'dish', 'beast']
export const FAIR = {
  veg: { th: 'ประกวดผลผลิต', en: 'Harvest Show', say: 'ส่งผักหรือสมุนไพรชนิดเดียวกัน 3 ชิ้น ยิ่งปลูกนานยิ่งได้คะแนน', judge: 'npc_farmer', star: 'rveg' }, fish: { th: 'ประกวดปลา', en: 'Fish Show', say: 'เลือกปลาจากกล่องมาอวด ปลาหายากและตัวสวยได้คะแนนมาก ปลาไม่หาย', judge: 'npc_teacher', star: 'rfish' },
  dish: { th: 'ประกวดอาหาร', en: 'Cook-off', say: 'ส่งอาหาร 1 จาน ยิ่งใช้ของหลายอย่างยิ่งได้คะแนน', judge: 'npc_alchemist', star: 'rdish' }, beast: { th: 'ประกวดสัตว์เลี้ยง', en: 'Animal Show', say: 'พาสัตว์ขึ้นเวที ตัวที่รักเรามากได้คะแนนมาก ขึ้นได้วันละครั้งต่อตัว', judge: 'npc_shopgirl', star: 'rbeast' },
}
export const PLACE = ['', 'ทองแดง', 'เงิน', 'ทอง'], NEED = [0, 30, 50, 70]
export const fairOf = (day) => KINDS[Math.floor(Date.parse(`${day}T00:00:00Z`) / 864e5) % 4]
/** the three who enter as well, the same for everybody that day */
export const rivals = (day) => { const l = [['npc_baker', 'คนทำขนมปัง'], ['npc_smith', 'ช่างตีเหล็ก'], ['npc_guild', 'หัวหน้ากิลด์'], ['kp_mechanic', 'ช่างอู่'], ['kp_angler', 'ลุงปลายักษ์'], ['kp_dealer', 'นักแจกไพ่']], a = Math.floor(roll(`fr:${day}`) * 6); return [0, 2, 4].map((i, j) => ({ pic: l[(a + i) % 6][0], th: l[(a + i) % 6][1], s: NEED[3 - j] - 1 - Math.floor(roll(`fs:${day}:${j}`) * 9) })) }
const FISH_BASE = { common: 26, uncommon: 42, rare: 58, epic: 74, legendary: 88 }, GRADE = { normal: 0, good: 5, perfect: 12 }
/** what an entry is worth, 0 to 100. n = how many entries before it (every one is judged anew, except fish) */
export function judge(f, L, kind, e, key) {
  const luck = 0.82 + roll(`fj:${key}`) * 0.36
  if (kind === 'veg') { const c = cropOf(e); return c ? Math.min(100, Math.round((18 + 66 * Math.sqrt(Math.min(1, c.min / 200))) * luck)) : 0 }
  if (kind === 'fish') { const q = f.pond?.fish?.[e], S = q && FISH_SP[q.sp]; return S ? Math.min(100, (FISH_BASE[S.rarity] || 26) + (GRADE[q.grade] || 0)) : 0 }
  if (kind === 'dish') { const d = DISH[e]; return d ? Math.min(100, Math.round((16 + 9.5 * Object.entries(d.need).reduce((a, [k, n]) => a + n * ({ flour: 1.5, cheesew: 2.4, smoked: 1.5, oil: 2, milk: 1.4, duckegg: 1.4 }[k] || (cropOf(k)?.min > 100 ? 1.3 : 0.8)), 0)) * luck)) : 0 }
  const a = L.a[e]; return a ? Math.min(100, Math.round((24 + heartsOf(a) * 13) * luck)) : 0
}
export const placeOf = (s) => (s >= NEED[3] ? 3 : s >= NEED[2] ? 2 : s >= NEED[1] ? 1 : 0)
/** what a place gives: goods of the land, a heart of the judge for gold */
export function prizeOf(L, day, kind, p) {
  const open = CROPS.filter((c) => picked(L) >= c.at), top = open.slice(-5), s = top[Math.floor(roll(`fp:${day}:${p}`) * top.length)].id
  return p === 1 ? { g: { feed: 6, [`s:${s}`]: 3 } } : p === 2 ? { g: { compost: 6, [`s:${s}`]: 4 } } : { g: { compost: 6, [`s:${s}`]: 6 }, heart: FAIR[kind].judge }
}
export const todayOf = (L, day, kind) => { const v = L.v?.[kind]; return v?.d === day ? v : { d: day, s: 0, p: 0, m: v?.m || 0 } }
