/**
 * What grows on his own land (owner 31 Dec 2026: "ทำให้มันเล่นได้แบบ Stardew เลย": the genre only, everything here is our own).
 * Everyday vegetables in minutes to hours, and the 50 herbs of the old garden (lib/herbFish.js) with the very hours they always had.
 * friend = the kind that likes to stand beside it; seed = FIAT for one; sell = FIAT inside the weekly ceiling of the garden buyer; again = how often it bears once more.
 */
import { HERB, HERBS, HERB_TIER } from '../herbFish'
const MIN = 6e4
const V = (id, th, en, min, seed, sell, at, friend, art, o = {}) => ({ id, th, en, min, seed, sell, at, friend, art, ...o })
/** at = how many vegetables he has picked in all before the seed is on sale */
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
]
export const VEG_BY_ID = Object.fromEntries(VEG.map((v) => [v.id, v])), isHerb = (k) => !!HERB[k]
/** the herb that likes each herb: the next of the same effect in the catalogue */
const PAL = Object.fromEntries(HERBS.map((h) => { const l = HERBS.filter((x) => x.eff === h.eff); return [h.id, l[(l.indexOf(h) + 1) % l.length].id] }))
/** a plant by name, vegetable or herb: { id, th, ms to grow, seed price, sell price, friend, again } */
export function cropOf(k) {
  const v = VEG_BY_ID[k]; if (v) return { ...v, ms: v.min * MIN, again: v.again || 0 }
  const h = HERB[k]; return h ? { id: k, th: h.name, en: h.sci, ms: h.hours * 60 * MIN, seed: Math.ceil(HERB_TIER[h.rarity].buy / 3), sell: HERB_TIER[h.rarity].sell, friend: PAL[k], again: 0, herb: 1, rarity: h.rarity } : null
}
export const friends = (a, b) => cropOf(a)?.friend === b || cropOf(b)?.friend === a
export const span = (ms) => { const m = Math.max(1, Math.ceil(ms / MIN)); return m < 60 ? `${m} นาที` : m < 48 * 60 ? `${Math.floor(m / 60)} ชม.${m % 60 ? ` ${m % 60} นาที` : ''}` : `${Math.floor(m / 1440)} วัน${Math.floor((m % 1440) / 60) ? ` ${Math.floor((m % 1440) / 60)} ชม.` : ''}` }
