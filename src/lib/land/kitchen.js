/**
 * The kitchen on his land: dishes for the hunt by hand. They land in the same bag as the field crafts (farm.walk.kit) and are used the same way: they give HP back and close wounds
 * (walk/hurt.js), or help for days inside the ceilings that were always there. Nothing here can be sold.
 * need: vegetables, one certain herb, things of the animals by name, fish = fresh fish, herb = any herbs, the most plentiful first.
 */
import { VEG_BY_ID } from './crops'
import { HERB } from '../herbFish'
import { holds, add } from './land'
import { GOODS } from './herd'
const D = (id, i, th, need, fx, o = {}) => ({ id, i, th, need, fx, ...o })
export const DISHES = [
  D('salad', 0, 'สลัดสวน', { lettuce: 2, radish: 1 }, 'ฟื้น HP ทุกคน 14%', { heal: [0.14, 'all'] }),
  D('greens', 2, 'ผัดผักบุ้งไฟแดง', { kangkong: 3 }, 'ฟื้น HP 40% ให้ 1 คน', { heal: [0.4, 'one'] }),
  D('steamed', 11, 'ผักนึ่งจิ้มน้ำพริก', { carrot: 1, cabbage: 1, cucumber: 1 }, 'ฟื้น HP ทุกคน 24%', { heal: [0.24, 'all'] }),
  D('grillfish', 3, 'ปลาเผาใบตอง', { fish: 2 }, 'ฟื้น HP 55% ให้ 1 คน', { heal: [0.55, 'one'] }),
  D('pancake', 10, 'แพนเค้กผัก', { cabbage: 1, carrot: 2 }, 'ฟื้น HP ทุกคน 18%', { heal: [0.18, 'all'] }),
  D('grillcorn', 5, 'ข้าวโพดย่าง', { corn: 2 }, 'ฟื้น HP 50% ให้ 1 คน', { heal: [0.5, 'one'] }),
  D('pumpsoup', 1, 'ซุปฟักทอง', { pumpkin: 1, carrot: 1 }, 'ฟื้น HP ทุกคน 32%', { heal: [0.32, 'all'] }),
  D('eggsalad', 7, 'ยำมะเขือยาว', { eggplant: 2, chili: 1 }, 'ฟื้น HP 65% ให้ 1 คน', { heal: [0.65, 'one'] }),
  D('hotfish', 4, 'ต้มยำปลา', { fish: 3, chili: 1, tomato: 1 }, 'ฟื้น HP ทุกคน 42%', { heal: [0.42, 'all'] }),
  D('herbtea', 9, 'ชาสมุนไพร', { herb: 2 }, '3 ไฟต์ถัดไป การรักษาแรงขึ้น 20%', { up: { stew: 3 } }),
  D('jam', 6, 'แยมสตรอว์เบอร์รี', { strawberry: 4 }, 'EXP การล่า +3% นาน 2 วัน มีผลกับ Idle ด้วย', { days: 2, raw: { xp: 3 } }),
  D('lunchbox', 8, 'กล่องข้าวนักล่า', { fish: 2, tomato: 1, corn: 1, cucumber: 1 }, 'พลังทีม +3% นาน 2 วัน มีผลกับ Idle ด้วย', { days: 2, raw: { power: 3 } }),
  D('omelet', 12, 'ข้าวไข่เจียวสมุนไพร', { egg: 2, herb: 1 }, 'ฟื้น HP ทุกคน 38%', { heal: [0.38, 'all'] }),
  D('curry', 13, 'แกงเขียวหวาน', { eggplant: 1, chili: 1, herb: 3 }, 'ฟื้น HP ทุกคน 50%', { heal: [0.5, 'all'] }),
  D('turmeric', 14, 'ต้มขมิ้น', { h_curcuma_longa: 2, cabbage: 1 }, 'ฟื้น HP 75% ให้ 1 คน', { heal: [0.75, 'one'] }),
  D('peatea', 15, 'น้ำอัญชันมะนาว', { h_clitoria_ternatea: 2 }, 'ไฟต์ถัดไปเห็นท่ามอนล่วงหน้า 2 ท่า', { up: { notes: 1 } }),
  D('pudding', 16, 'พุดดิ้งนมสด', { milk: 1, egg: 1, strawberry: 1 }, 'ฟื้น HP ทุกคน 34%', { heal: [0.34, 'all'] }),
  D('cheese', 17, 'ชีสบ้านนา', { milk: 3 }, 'ฟื้น HP 90% ให้ 1 คน', { heal: [0.9, 'one'] }),
  D('noodle', 18, 'บะหมี่ไข่เป็ด', { duckegg: 2, kangkong: 1, chili: 1 }, 'ฟื้น HP ทุกคน 55%', { heal: [0.55, 'all'] }),
  D('sausage', 19, 'ไส้กรอกปลาสมุนไพร', { fish: 2, herb: 2 }, 'ฟื้น HP 80% ให้ 1 คน', { heal: [0.8, 'one'] }),
  D('roselle', 20, 'น้ำกระเจี๊ยบเย็น', { h_hibiscus_sabdariffa: 2 }, 'ฟื้น HP ทุกคน 26%', { heal: [0.26, 'all'] }),
  D('spicestew', 21, 'สตูว์เครื่องเทศ', { h_illicium_verum: 1, h_cinnamomum_verum: 1, tomato: 2, fish: 2 }, 'พลังทีม +3% นาน 3 วัน มีผลกับ Idle ด้วย', { days: 3, raw: { power: 3 } }),
  D('creambun', 22, 'ขนมปังครีมสด', { milk: 2, egg: 2, h_pandanus_amaryllifolius: 1 }, 'EXP การล่า +3% นาน 3 วัน มีผลกับ Idle ด้วย', { days: 3, raw: { xp: 3 } }),
  D('rosebread', 23, 'ขนมปังโรสแมรี', { h_salvia_rosmarinus: 2, egg: 1 }, '5 ไฟต์ถัดไป การรักษาแรงขึ้น 20%', { up: { stew: 5 } }),
  // with what the workshop makes and the lands give
  D('pizza', 24, 'พิซซ่าเตาถ่าน', { flour: 1, cheesew: 1, tomato: 2 }, 'ฟื้น HP ทุกคน 60%', { heal: [0.6, 'all'] }),
  D('herbloaf', 25, 'ขนมปังน้ำมันสมุนไพร', { flour: 2, oil: 1 }, 'ฟื้น HP ทุกคน 46%', { heal: [0.46, 'all'] }),
  D('smokesand', 26, 'แซนด์วิชปลารมควัน', { flour: 1, smoked: 1, lettuce: 1 }, 'ฟื้น HP 85% ให้ 1 คน', { heal: [0.85, 'one'] }),
  D('fondue', 27, 'ชีสหม้อไฟ', { cheesew: 2, flour: 1, oil: 1 }, 'ฟื้น HP ทุกคน 70%', { heal: [0.7, 'all'] }),
  D('lotussoup', 28, 'แกงสายบัว', { lotus: 2, smoked: 1 }, 'ฟื้น HP ทุกคน 52%', { heal: [0.52, 'all'] }),
  D('glowpasta', 29, 'พาสต้าเห็ดเรืองแสง', { flour: 1, glowmush: 2, oil: 1 }, 'ไฟต์ถัดไปเห็นท่ามอนล่วงหน้า 2 ท่า', { up: { notes: 1 } }),
  D('icesorbet', 30, 'ซอร์เบต์เบอร์รีน้ำแข็ง', { iceberry: 3, milk: 1 }, 'ฟื้น HP 100% ให้ 1 คน', { heal: [1, 'one'] }),
  D('firestew', 31, 'สตูว์พริกเพลิง', { firepepper: 2, smoked: 1, tomato: 1 }, 'พลังทีม +3% นาน 3 วัน มีผลกับ Idle ด้วย', { days: 3, raw: { power: 3 } }),
]
export const DISH = Object.fromEntries(DISHES.map((d) => [d.id, d]))
export const partTh = (k) => VEG_BY_ID[k]?.th || HERB[k]?.name || GOODS[k]?.th || { fish: 'ปลาสด', herb: 'สมุนไพรอะไรก็ได้' }[k] || k
export const herbsOf = (f) => Object.values(f.herb?.inv || {}).reduce((a, n) => a + n, 0)
export const haveFor = (f, L, k) => (k === 'herb' ? herbsOf(f) : HERB[k] ? f.herb?.inv?.[k] || 0 : L.g[k] || 0)
export const canCook = (f, L, id, n = 1) => Object.entries(DISH[id].need).every(([k, v]) => haveFor(f, L, k) >= v * n)
/** cook n pots; each gives `per` plates. → { L, herbs: { id: -n }, kit } or null */
export function cook(f, L, id, n = 1, per = 1) {
  const d = DISH[id]; if (!d || n < 1 || !canCook(f, L, id, n)) return null; const g = {}, herbs = {}; for (const [k, v] of Object.entries(d.need)) if (HERB[k]) herbs[k] = -v * n; else if (k !== 'herb') g[k] = -v * n
  let left = (d.need.herb || 0) * n; for (const [h, q] of Object.entries(f.herb?.inv || {}).filter(([x]) => HERB[x]).sort((a, b) => b[1] - a[1])) { const t = Math.min(left, q + (herbs[h] || 0)); if (t > 0) { herbs[h] = (herbs[h] || 0) - t; left -= t } }
  const own = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, -v])); return !left && holds(L, own) ? { L: add(L, g), herbs, kit: n * per } : null
}
