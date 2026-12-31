/**
 * What the makers of the town craft for the walking hunt (owner 30 Dec 2026: "จะได้ช่วยในการเผาของทิ้ง อาจจะมี % สำเร็จ").
 * Nearly everything is used up out there. Nothing here can be sold, sent away or taken apart, so no money comes of it.
 * p = how often it works (percent). A miss eats a part of the common materials only, adds 15 points, and the fourth try always works.
 */
import { COMMON, canGive, takeOf } from './need'
import { settle } from './receipts'
import { DISHES } from '../land/kitchen'
/** e = place in public/sprites/walk_items.png (5 a row), e2 = in walk_items2.png (4 a row); need of a land that is still closed keeps a recipe hidden (landsOf); use: fight, field, both, idle (days), look */
export const CRAFTS = {
  frame: { e: 0, npc: 'npc_smith', th: 'กองไฟพกพา', need: { wood: 4, stone: 3, 'meadow:N': 2 }, p: 100, use: 'field', txt: 'ก่อไฟตรงไหนก็ได้ ฟื้น HP ทุกคน 35%' },
  trap: { e: 1, npc: 'npc_smith', th: 'กับดักเหล็ก', need: { iron: 3, wood: 2, 'forest:N': 3 }, p: 100, use: 'fight', txt: 'มอน 1 ตัวได้เล่นช้าลงเกือบหนึ่งเทิร์น', on: 'foe' },
  plate: { e: 2, npc: 'npc_smith', th: 'แผ่นโล่', need: { iron: 5, hide: 3, 'mine:E': 2 }, p: 85, lv: 1, use: 'fight', txt: 'กันดาเมจให้ 1 คนเท่ากับ HP 25%', on: 'us' },
  mist: { e: 3, npc: 'npc_alchemist', th: 'หมอกรักษา', need: { herb: 4, fruit: 2, 'meadow:N': 2 }, p: 100, use: 'both', txt: 'ฟื้น HP ทุกคน 20%' },
  antidote: { e: 4, npc: 'npc_alchemist', th: 'ยาแก้พิษ', need: { herb: 3, 'forest:N': 2 }, p: 100, use: 'fight', txt: 'ล้างทุกสถานะแย่ให้ทุกคน' },
  tonic: { e: 5, npc: 'npc_alchemist', th: 'ยามานา', need: { herb: 5, ink: 2, 'forest:E': 2 }, p: 85, lv: 1, use: 'fight', txt: 'ได้มานา 3' },
  bait: { e: 6, npc: 'npc_guild', th: 'เหยื่อล่อ', need: { fruit: 3, 'forest:N': 3 }, p: 100, use: 'field', txt: 'มอนฝูงใกล้สุดเดินมากิน เปิดหลังให้เราตีก่อน' },
  whistle: { e: 7, npc: 'npc_guild', th: 'นกหวีดแยกฝูง', need: { wood: 3, fiber: 2, 'meadow:N': 3 }, p: 100, use: 'field', txt: 'ไฟต์ถัดไปมอนในฝูงหายไป 1 ตัว' },
  smoke: { e: 8, npc: 'npc_guild', th: 'ระเบิดควัน', need: { fiber: 3, ink: 2, 'forest:N': 3 }, p: 100, lv: 1, use: 'fight', txt: 'ท่าที่มอนประกาศไว้แรงเหลือครึ่ง' },
  bandage: { e: 9, npc: 'npc_shopgirl', th: 'ผ้าพันแผล', need: { fiber: 4, 'meadow:N': 2 }, p: 100, use: 'both', txt: 'ฟื้น HP 35% ให้ 1 คน', on: 'us' },
  banner: { e: 10, npc: 'npc_shopgirl', th: 'ธงนักล่า', need: { hide: 6, fiber: 6, 'forest:E': 3 }, p: 85, lv: 2, use: 'idle', days: 3, raw: { power: 3 }, txt: 'พลังทีม +3% นาน 3 วัน มีผลกับ Idle ด้วย' },
  bread: { e: 11, npc: 'npc_farmer', th: 'ขนมปังเดินทาง', need: { fruit: 3, 'meadow:N': 2 }, p: 100, use: 'field', txt: 'ฟื้น HP ทุกคน 12%' },
  stew: { e: 12, npc: 'npc_farmer', th: 'สตูว์เห็ด', need: { herb: 3, 'forest:N': 3 }, p: 100, use: 'field', txt: '3 ไฟต์ถัดไป การรักษาแรงขึ้น 20%' },
  feast: { e: 13, npc: 'npc_farmer', th: 'มื้อใหญ่ของบ้าน', need: { fruit: 6, herb: 4, 'forest:E': 2 }, p: 85, lv: 2, use: 'idle', days: 3, raw: { xp: 3 }, txt: 'EXP การล่า +3% นาน 3 วัน มีผลกับ Idle ด้วย' },
  notes: { e: 14, npc: 'npc_teacher', th: 'สมุดจดท่ามอน', need: { fiber: 3, ink: 1, 'meadow:N': 2 }, p: 100, use: 'field', txt: 'ไฟต์ถัดไปเห็นท่ามอนล่วงหน้า 2 ท่า' },
  recall: { e: 15, npc: 'npc_teacher', th: 'ม้วนกลับแคมป์', need: { ink: 2, crystal: 1, 'forest:N': 4 }, p: 100, lv: 1, use: 'field', txt: 'กลับไปกองไฟที่เคยจุดได้ทันที' },
  frostoil: { e2: 0, npc: 'npc_alchemist', th: 'น้ำมันเยือกแข็ง', need: { crystal: 3, feather: 2, 'snow:N': 3 }, p: 85, use: 'fight', txt: 'ท่าโจมตีของ 1 คนเป็นธาตุน้ำแข็ง 3 ครั้ง', on: 'us' },
  fireoil: { e2: 1, npc: 'npc_alchemist', th: 'น้ำมันเพลิง', need: { iron: 2, ink: 2, 'volcano:N': 3 }, p: 85, use: 'fight', txt: 'ท่าโจมตีของ 1 คนเป็นธาตุไฟ 3 ครั้ง', on: 'us' },
  soup: { e2: 2, npc: 'npc_farmer', th: 'ซุปร้อน', need: { herb: 4, 'snow:N': 3 }, p: 100, use: 'fight', txt: 'หายหนาวทุกคน ฟื้น HP ทุกคน 20%' },
  whet: { e2: 3, npc: 'npc_smith', th: 'หินลับเขี้ยวมังกร', need: { iron: 6, crystal: 3, 'volcano:E': 3 }, p: 75, lv: 2, use: 'field', txt: '3 ไฟต์ถัดไป ตีครั้งแรกทำให้โล่หายเพิ่ม 2' },
  boots: { e2: 4, npc: 'npc_shopgirl', th: 'รองเท้าลุยโคลน', need: { hide: 4, fiber: 4, 'swamp:N': 3 }, p: 100, use: 'field', txt: 'เดินในโคลนไม่ช้า 15 นาที', mins: 15 },
  veil: { e2: 5, npc: 'npc_shopgirl', th: 'ผ้าคลุมกันทราย', need: { cloth: 4, dye: 2, 'desert:N': 3 }, p: 100, use: 'field', txt: 'ลมกับพายุทรายไม่ต้านเดิน 15 นาที', mins: 15 },
  cloak: { e2: 6, npc: 'npc_shopgirl', th: 'เสื้อคลุมขนหิมะ', need: { hide: 4, feather: 4, 'snow:N': 4 }, p: 85, use: 'field', txt: 'ไม่ลื่นบนน้ำแข็ง และไม่ติดหนาวในไฟต์ 15 นาที', mins: 15 },
  ration: { e2: 7, npc: 'npc_farmer', th: 'เสบียงเค็มเย็น', need: { fruit: 3, hide: 2, 'desert:N': 3 }, p: 100, use: 'field', txt: 'ปล่องไฟทำอะไรไม่ได้ 15 นาที', mins: 15 },
  mantle: { e2: 8, npc: 'npc_shopgirl', th: 'ผ้าคลุมเงา', need: { cloth: 4, ink: 3, 'shadow:N': 4, 'shadow:E': 2 }, p: 75, lv: 2, use: 'field', txt: 'พลาดตอนย่องก็ยังได้ตีก่อน ช่วยได้ 3 ครั้ง (ไม่รวมบอส)' },
  survey: { e2: 9, npc: 'npc_teacher', th: 'ม้วนสำรวจ', need: { ink: 2, stone: 2, 'mine:N': 3 }, p: 100, use: 'field', txt: 'มินิแมพชี้ทางไปหีบที่ยังไม่เปิด 15 นาที', mins: 15 },
  lure: { e2: 10, npc: 'npc_guild', th: 'โคมหิ่งห้อย', need: { iron: 2, crystal: 2, 'swamp:N': 3 }, p: 100, use: 'fight', txt: 'มอนที่มุดดิน ลอยฟ้า หรือบังเพื่อนอยู่ ออกมาให้ตีได้' },
  octo: { e2: 11, npc: 'npc_smith', th: 'โคมแปดดินแดน', need: { iron: 20, crystal: 12, 'swamp:B': 2, 'desert:B': 2, 'snow:B': 2, 'volcano:B': 2, 'shadow:B': 2 }, p: 60, lv: 3, use: 'look', once: 1, txt: 'ตั้งถาวรที่ลานเมือง' },
  arch: { e: 16, npc: 'npc_guild', th: 'ซุ้มเขานักล่า', need: { wood: 20, hide: 12, 'forest:B': 4 }, p: 60, lv: 3, use: 'look', once: 1, txt: 'ตั้งถาวรที่ทางเข้าลานเมือง' },
}
/** dishes from the kitchen on his land: the same bag, the same use; cooked there (lib/land/kitchen.js), so no maker sells them */
for (const d of DISHES) CRAFTS[d.id] = { d: d.i, npc: 'kitchen', th: d.th, need: {}, p: 100, use: d.days ? 'idle' : 'field', txt: d.fx, ...(d.days ? { days: d.days, raw: d.raw } : {}), ...(d.heal?.[1] === 'one' ? { on: 'us' } : {}) }
export const MAKERS = ['npc_smith', 'npc_alchemist', 'npc_guild', 'npc_shopgirl', 'npc_farmer', 'npc_teacher']
export const FIGHT_ITEMS = Object.keys(CRAFTS).filter((k) => ['fight', 'both'].includes(CRAFTS[k].use)), FIELD_ITEMS = Object.keys(CRAFTS).filter((k) => ['field', 'both'].includes(CRAFTS[k].use))
/** friendship = the hearts of the townsfolk (lib/hearts.js): lv(npc) gives 0 to 5. Hearts open recipes and add 2 points each to every craft of that maker */
/** the lands a recipe asks things of: it shows once he has been to the first of them (a player of the meadow is not shown twelve locked lines) */
export const landsOf = (id) => [...new Set(Object.keys(CRAFTS[id].need).filter((k) => k.includes(':')).map((k) => k.split(':')[0]))]
/** a thing that lasts for a while: on until … (farm.walk.up[id] = time) */
export const lasts = (w, id, now = Date.now()) => (w?.up?.[id] || 0) > now
const LOSS = (p) => (p >= 85 ? 0.25 : p >= 75 ? 0.4 : 0.5)
/** the chance now: base + friendship + 15 for every miss in a row; the fourth try works */
export const chance = (w, id, lv = 0) => { const c = CRAFTS[id], m = w?.miss?.[id] || 0; return c.p >= 100 || m >= 3 ? 100 : Math.min(100, c.p + 2 * lv + 15 * m) }
export const lossOf = (id) => { const c = CRAFTS[id]; return c.p >= 100 ? {} : Object.fromEntries(Object.entries(c.need).filter(([k]) => COMMON(k)).map(([k, v]) => [k, Math.max(1, Math.round(v * LOSS(c.p)))])) }
export const open = (id, lv = 0) => lv >= (CRAFTS[id].lv || 0)
export const made = (w, id) => !!(CRAFTS[id].once && w?.kit?.[id])
/** craft once: → { farm, ok } or null (not open, not enough) */
export function craft(f, id, uid, lv = 0, rnd = Math.random, now = Date.now()) {
  const c = CRAFTS[id], w = f.walk || {}; if (!c || c.npc === 'kitchen' || !open(id, lv) || made(w, id) || !canGive(c.need, f.bag || {})) return null
  const ok = rnd() * 100 < chance(w, id, lv), add = ok ? takeOf(c.need, f.bag) : takeOf(lossOf(id), f.bag); if (ok) add[`walk.kit.${id}`] = 1
  const n = settle(f, uid, { add, t: now }); return n && { ok, farm: { ...n, walk: { ...n.walk, miss: { ...(n.walk.miss || {}), [id]: ok ? 0 : (w.miss?.[id] || 0) + 1 } } } }
}
/** use up something that works for days (one at a time; the same thing again makes it longer) */
export function useIdle(f, id, uid, now = Date.now()) {
  const c = CRAFTS[id]; if (c?.use !== 'idle' || !(f.walk?.kit?.[id] > 0)) return null
  return settle(f, uid, { add: { [`walk.kit.${id}`]: -1 }, i: { id, days: c.days }, t: now })
}
/** raw bonus for the one ceiling of services.econFx */
export const walkRaw = (f, now = Date.now()) => { const i = f?.walk?.idle; return i && i.to > now && CRAFTS[i.id]?.raw ? CRAFTS[i.id].raw : {} }
