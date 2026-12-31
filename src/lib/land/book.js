/**
 * One Collection for everything of his land and the waters (owner 31 Dec 2026: "อย่าลืมสมุด Collection … ทั้งหมดนี้"): fish, vegetables, herbs, animals, dishes.
 * What is known is read from what he has really done (land.n, pond.dex, herb.found). A third, two thirds and the whole of a page give something for the land, once. No FIAT, no GOLD.
 */
import { FISHES, HERBS } from '../herbFish'
import { VEG } from './crops'
import { BEASTS } from './herd'
import { DISHES } from './kitchen'
export const PAGES = [
  { id: 'fish', th: 'ปลา', en: 'Fish', list: FISHES.map((f) => f.id), statue: 'st_fish' }, { id: 'veg', th: 'ผัก', en: 'Vegetables', list: VEG.map((v) => v.id), statue: 'st_veg' }, { id: 'herb', th: 'สมุนไพร', en: 'Herbs', list: HERBS.map((h) => h.id), statue: 'st_herb' },
  { id: 'beast', th: 'สัตว์', en: 'Animals', list: BEASTS.map((b) => b.id), statue: 'st_hen' }, { id: 'dish', th: 'อาหาร', en: 'Dishes', list: DISHES.map((d) => d.id), statue: 'st_cook' },
]
export const PAGE = Object.fromEntries(PAGES.map((p) => [p.id, p]))
const count = { fish: (f, id) => f.pond?.dex?.[id]?.n || (f.pond?.dex?.[id] ? 1 : 0), veg: (f, id) => f.land?.n?.[id] || 0, herb: (f, id) => Math.max(f.herb?.found?.[id]?.harvested || 0, f.land?.n?.[id] || 0), beast: (f, id) => f.land?.n?.[`a:${id}`] || 0, dish: (f, id) => f.land?.n?.[`d:${id}`] || 0 }
/** how many of one thing he has caught, picked, collected or cooked */
export const timesOf = (f, page, id) => count[page]?.(f, id) || 0
export const knownOf = (f, page) => PAGE[page].list.filter((id) => timesOf(f, page, id) > 0).length
/** the three steps of a page: how many kinds each needs */
export const stepsOf = (page) => { const n = PAGE[page].list.length; return [Math.max(1, Math.round(n / 3)), Math.max(2, Math.round((n * 2) / 3)), n] }
export const PRIZES = [{ g: { compost: 6, feed: 8 }, seeds: 5, th: 'ปุ๋ย 6 อาหารสัตว์ 8 และเมล็ดใหม่ล่าสุด 5' }, { it: { seed: 2 }, g: { compost: 10 }, th: 'เมล็ดหายาก 2 และปุ๋ย 10' }, { statue: 1, th: 'รูปปั้นสำหรับที่ดิน มีที่นี่ที่เดียว' }]
/** { need, got: already taken, ok: may be taken } for each step. rc = receipts of the save */
export const prizesOf = (f, page) => stepsOf(page).map((need, i) => { const got = !!f.land?.q?.[`${page}${i}`]; return { need, got, ok: !got && knownOf(f, page) >= need } })
export const waitingOf = (f) => PAGES.reduce((a, p) => a + prizesOf(f, p.id).filter((x) => x.ok).length, 0)
