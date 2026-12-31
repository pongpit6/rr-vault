/**
 * The kitchen on his land: dishes for the hunt by hand. They land in the same bag as the field crafts (farm.walk.kit) and are used the same way: they give HP back and close wounds
 * (walk/hurt.js), or help for days inside the ceilings that were always there. Nothing here can be sold.
 * need: vegetables by name, fish = fresh fish, herb = any herbs of the garden, the most plentiful first.
 */
import { VEG_BY_ID } from './crops'
import { HERB } from '../herbFish'
import { holds, add } from './land'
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
]
export const DISH = Object.fromEntries(DISHES.map((d) => [d.id, d]))
export const partTh = (k) => VEG_BY_ID[k]?.th || { fish: 'ปลาสด', herb: 'สมุนไพรอะไรก็ได้' }[k] || k
export const herbsOf = (f) => Object.values(f.herb?.inv || {}).reduce((a, n) => a + n, 0)
export const haveFor = (f, L, k) => (k === 'herb' ? herbsOf(f) : L.g[k] || 0)
export const canCook = (f, L, id, n = 1) => Object.entries(DISH[id].need).every(([k, v]) => haveFor(f, L, k) >= v * n)
/** cook n pots; each gives `per` plates. → { L, herbs: { id: -n }, kit } or null */
export function cook(f, L, id, n = 1, per = 1) {
  const d = DISH[id]; if (!d || n < 1 || !canCook(f, L, id, n)) return null; const g = {}, herbs = {}; for (const [k, v] of Object.entries(d.need)) { if (k !== 'herb') { g[k] = -v * n; continue } let left = v * n; for (const [h, q] of Object.entries(f.herb.inv).filter(([x]) => HERB[x]).sort((a, b) => b[1] - a[1])) { const t = Math.min(left, q); if (t) { herbs[h] = -t; left -= t } } }
  const own = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, -v])); return holds(L, own) ? { L: add(L, g), herbs, kit: n * per } : null
}
