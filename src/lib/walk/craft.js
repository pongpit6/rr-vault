/**
 * What the makers of the town craft for the walking hunt (owner 30 Dec 2026: "จะได้ช่วยในการเผาของทิ้ง อาจจะมี % สำเร็จ").
 * Nearly everything is used up out there. Nothing here can be sold, sent away or taken apart, so no money comes of it.
 * p = how often it works (percent). A miss eats a part of the common materials only, adds 15 points, and the fourth try always works.
 */
import { COMMON, canGive, takeOf } from './need'
import { settle } from './receipts'
/** e = place in public/sprites/walk_items.png (5 a row); use: fight, field, both, idle (days), look */
export const CRAFTS = {
  frame: { e: 0, npc: 'npc_smith', th: 'กองไฟพกพา', need: { wood: 4, stone: 3, 'meadow:N': 2 }, p: 100, use: 'field', txt: 'ก่อไฟตรงไหนก็ได้ ฟื้น HP ทุกคน 35%' },
  trap: { e: 1, npc: 'npc_smith', th: 'กับดักเหล็ก', need: { iron: 3, wood: 2, 'forest:N': 3 }, p: 100, use: 'fight', txt: 'มอน 1 ตัวได้เล่นช้าลงเกือบหนึ่งเทิร์น', on: 'foe' },
  plate: { e: 2, npc: 'npc_smith', th: 'แผ่นโล่', need: { iron: 5, hide: 3, 'mine:E': 2 }, p: 85, lv: 1, use: 'fight', txt: 'กันดาเมจให้ 1 คนเท่ากับ HP 25%', on: 'us' },
  mist: { e: 3, npc: 'npc_alchemist', th: 'หมอกรักษา', need: { herb: 4, fruit: 2, 'meadow:N': 2 }, p: 100, use: 'both', txt: 'ฟื้น HP ทุกคน 20%' },
  antidote: { e: 4, npc: 'npc_alchemist', th: 'ยาแก้พิษ', need: { herb: 3, 'forest:N': 2 }, p: 100, use: 'fight', txt: 'ล้างพิษให้ทุกคน' },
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
  arch: { e: 16, npc: 'npc_guild', th: 'ซุ้มเขานักล่า', need: { wood: 20, hide: 12, 'forest:B': 4 }, p: 60, lv: 3, use: 'look', once: 1, txt: 'ตั้งถาวรที่ทางเข้าลานเมือง' },
}
export const MAKERS = ['npc_smith', 'npc_alchemist', 'npc_guild', 'npc_shopgirl', 'npc_farmer', 'npc_teacher']
export const FIGHT_ITEMS = Object.keys(CRAFTS).filter((k) => ['fight', 'both'].includes(CRAFTS[k].use)), FIELD_ITEMS = Object.keys(CRAFTS).filter((k) => ['field', 'both'].includes(CRAFTS[k].use))
/** friendship = the hearts of the townsfolk (lib/hearts.js): lv(npc) gives 0 to 5. Hearts open recipes and add 2 points each to every craft of that maker */
const LOSS = (p) => (p >= 85 ? 0.25 : p >= 75 ? 0.4 : 0.5)
/** the chance now: base + friendship + 15 for every miss in a row; the fourth try works */
export const chance = (w, id, lv = 0) => { const c = CRAFTS[id], m = w?.miss?.[id] || 0; return c.p >= 100 || m >= 3 ? 100 : Math.min(100, c.p + 2 * lv + 15 * m) }
export const lossOf = (id) => { const c = CRAFTS[id]; return c.p >= 100 ? {} : Object.fromEntries(Object.entries(c.need).filter(([k]) => COMMON(k)).map(([k, v]) => [k, Math.max(1, Math.round(v * LOSS(c.p)))])) }
export const open = (id, lv = 0) => lv >= (CRAFTS[id].lv || 0)
export const made = (w, id) => !!(CRAFTS[id].once && w?.kit?.[id])
/** craft once: → { farm, ok } or null (not open, not enough) */
export function craft(f, id, uid, lv = 0, rnd = Math.random, now = Date.now()) {
  const c = CRAFTS[id], w = f.walk || {}; if (!c || !open(id, lv) || made(w, id) || !canGive(c.need, f.bag || {})) return null
  const ok = rnd() * 100 < chance(w, id, lv), add = ok ? takeOf(c.need, f.bag) : takeOf(lossOf(id), f.bag); if (ok) add[`walk.kit.${id}`] = 1
  const n = settle(f, uid, { add, t: now }); return n && { ok, farm: { ...n, walk: { ...n.walk, miss: { ...(n.walk.miss || {}), [id]: ok ? 0 : (w.miss?.[id] || 0) + 1 } } } }
}
/** use up something that works for days (one at a time; the same thing again makes it longer) */
export function useIdle(f, id, uid, now = Date.now()) {
  const c = CRAFTS[id], cur = f.walk?.idle; if (c?.use !== 'idle' || !(f.walk?.kit?.[id] > 0)) return null
  const from = cur?.id === id && cur.to > now ? cur.to : now, n = settle(f, uid, { add: { [`walk.kit.${id}`]: -1 }, t: now }); return n && { ...n, walk: { ...n.walk, idle: { id, to: from + c.days * 864e5 } } }
}
/** raw bonus for the one ceiling of services.econFx */
export const walkRaw = (f, now = Date.now()) => { const i = f?.walk?.idle; return i && i.to > now && CRAFTS[i.id]?.raw ? CRAFTS[i.id].raw : {} }
