/**
 * What grows on his own land (owner 31 Dec 2026: "ทำให้มันเล่นได้แบบ Stardew เลย": the genre only, everything here is our own).
 * Vegetables and the 50 herbs (lib/herbFish.js) are one list and grow alike, in minutes to hours (owner 31 Dec 2026: "เอา 50 สมุนไพรมาปลูกแบบผัก").
 * friend = the kind that likes to stand beside it; seed = FIAT for one; sell = FIAT inside the weekly ceiling of the garden buyer; again = how often it bears once more.
 */
import { HERB, HERBS, HERB_TIER } from '../herbFish'
const MIN = 6e4
/** never on sale by itself, however much he picks */
export const FAR = 1e9
const V = (id, th, en, min, seed, sell, at, friend, art, o = {}) => ({ id, th, en, min, seed, sell, at, friend, art, ...o })
/** at = how many pieces he has picked in all before the seed is on sale */
export const VEG = [
  V('radish', 'หัวไชเท้าแดง', 'Radish', 3, 1, 1, 0, 'lettuce', [0, 0]),
  V('lettuce', 'ผักกาดหอม', 'Lettuce', 6, 1, 1, 0, 'carrot', [0, 1]),
  V('kangkong', 'ผักบุ้ง', 'Water Spinach', 10, 1, 1, 0, 'chili', [0, 2]),
  V('carrot', 'แครอท', 'Carrot', 30, 2, 2, 6, 'radish', [0, 3]),
  V('cucumber', 'แตงกวา', 'Cucumber', 45, 2, 2, 15, 'corn', [1, 0]),
  V('cabbage', 'กะหล่ำปลี', 'Cabbage', 75, 3, 3, 25, 'tomato', [1, 1]),
  V('tomato', 'มะเขือเทศ', 'Tomato', 60, 3, 2, 40, 'cabbage', [1, 2], { again: 2 }),
  V('chili', 'พริก', 'Chili', 90, 3, 2, 55, 'kangkong', [1, 3], { again: 2 }),
  V('eggplant', 'มะเขือม่วง', 'Eggplant', 100, 4, 3, 75, 'pumpkin', [2, 0]),
  V('corn', 'ข้าวโพด', 'Corn', 120, 4, 4, 100, 'cucumber', [2, 1]),
  V('strawberry', 'สตรอว์เบอร์รี', 'Strawberry', 150, 5, 3, 130, 'eggplant', [2, 2], { again: 3 }),
  V('pumpkin', 'ฟักทอง', 'Pumpkin', 180, 5, 5, 170, 'corn', [2, 3]),
  // one from each land he hunts in by hand (land = where the first seeds are found); once it has been picked the seed can be bought like the others
  V('sunflower', 'ทานตะวัน', 'Sunflower', 80, 5, 4, FAR, 'corn', [3, 0], { land: 'meadow' }),
  V('glowmush', 'เห็ดเรืองแสง', 'Glow Mushroom', 95, 5, 4, FAR, 'lettuce', [3, 1], { land: 'forest' }),
  V('crystalbean', 'ถั่วผลึก', 'Crystal Bean', 110, 5, 4, FAR, 'carrot', [3, 2], { land: 'mine', again: 2 }),
  V('lotus', 'บัวหลวง', 'Lotus', 100, 5, 5, FAR, 'kangkong', [3, 3], { land: 'swamp' }),
  V('cactuspear', 'ลูกแพร์ทราย', 'Desert Pear', 140, 6, 5, FAR, 'chili', [4, 0], { land: 'desert' }),
  V('iceberry', 'เบอร์รีน้ำแข็ง', 'Ice Berry', 130, 6, 4, FAR, 'strawberry', [4, 1], { land: 'snow', again: 2 }),
  V('firepepper', 'พริกเพลิง', 'Fire Pepper', 150, 6, 5, FAR, 'tomato', [4, 2], { land: 'volcano', again: 1 }),
  V('moonmelon', 'เมลอนจันทรา', 'Moon Melon', 200, 7, 6, FAR, 'pumpkin', [4, 3], { land: 'shadow' }),
]
/** herbs by rarity: [shortest, longest minutes], [picked in all before the first and the last of them is on sale] */
const GROW = { common: [5, 20, 0, 80], uncommon: [25, 60, 60, 260], rare: [90, 150, 240, 520], epic: [180, 240, 500, 900] }
const five = (n) => Math.round(n / 5) * 5, HERB_CROP = Object.fromEntries(Object.entries(GROW).flatMap(([r, [a, b, p, q]]) => { const l = HERBS.filter((h) => h.rarity === r).sort((x, y) => x.hours - y.hours || (x.id < y.id ? -1 : 1)), n = Math.max(1, l.length - 1); return l.map((h, i) => [h.id, { min: r === 'common' ? Math.round(a + ((b - a) * i) / n) : five(a + ((b - a) * i) / n), at: five(p + ((q - p) * i) / n) }]) }))
export const VEG_BY_ID = Object.fromEntries(VEG.map((v) => [v.id, v])), isHerb = (k) => !!HERB[k]
/** the herb that likes each herb: the next of the same effect in the catalogue */
const PAL = Object.fromEntries(HERBS.map((h) => { const l = HERBS.filter((x) => x.eff === h.eff); return [h.id, l[(l.indexOf(h) + 1) % l.length].id] }))
/** a plant by name, vegetable or herb: { id, th, ms to grow, seed price, sell price, friend, again } */
export function cropOf(k) {
  const v = VEG_BY_ID[k]; if (v) return { ...v, ms: v.min * MIN, again: v.again || 0 }
  const h = HERB[k], c = HERB_CROP[k]; return h ? { id: k, th: h.name, en: h.sci, min: c.min, ms: c.min * MIN, at: c.at, eff: h.eff, seed: Math.max(HERB_TIER[h.rarity].sell, Math.ceil(HERB_TIER[h.rarity].buy / 3)), sell: HERB_TIER[h.rarity].sell, friend: PAL[k], again: 0, herb: 1, rarity: h.rarity } : null
}
/** the plant of each land */
export const LAND_CROP = Object.fromEntries(VEG.filter((v) => v.land).map((v) => [v.land, v.id]))
export const friends = (a, b) => cropOf(a)?.friend === b || cropOf(b)?.friend === a
export const span = (ms) => { const m = Math.max(1, Math.ceil(ms / MIN)); return m < 60 ? `${m} นาที` : m < 48 * 60 ? `${Math.floor(m / 60)} ชม.${m % 60 ? ` ${m % 60} นาที` : ''}` : `${Math.floor(m / 1440)} วัน${Math.floor((m % 1440) / 60) ? ` ${Math.floor((m % 1440) / 60)} ชม.` : ''}` }
/** everything that can be sown, quickest to open first */
export const CROPS = [...VEG.map((v) => v.id), ...HERBS.map((h) => h.id)].map(cropOf).sort((a, b) => a.at - b.at || a.min - b.min)
