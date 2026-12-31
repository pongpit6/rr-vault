/**
 * A marked quarry (owner 31 Dec 2026: the hunt by hand deeper): every land has one each day. Its first track lies on the first map of the land; what he reads there sends him on to
 * the second, then to the third, and what he has read he knows in the fight. It is one monster with a name, stronger than its kind, and pays like a pack of its kind (no better odds),
 * with seeds of the land and two things of the field on top. Its name stays in the hunter's book. Everything here follows from the day, so two devices see the same.
 * walk.qr = { land: 'day:clues read' }, walk.qn = { id: times }
 */
import { MAPS, PROP, WARP, CHAIN, build } from './lands'
import { findPath, walkable } from './grid'
const Q = (id, land, mon, th, tale) => ({ id, land, mon, th, tale })
export const QUARRY = [
  Q('m_boar', 'meadow', 'boar', 'คุณปู่งาเบี้ยว', 'งาข้างซ้ายหักตอนไล่ขวิดกังหันลม มันยังไม่ยอมรับว่าแพ้'), Q('m_crow', 'meadow', 'crow', 'จอมงก', 'เหรียญทุกเหรียญที่หายไปจากตลาดอยู่ในรังเดียวกัน'), Q('m_rabbit', 'meadow', 'rabbit', 'สายลมสามขา', 'เร็วกว่าเงาของตัวเอง ชาวนาเคยเห็นแต่ฝุ่น'),
  Q('f_wolf', 'forest', 'wolf', 'เขี้ยวเดียวดาย', 'ออกจากฝูงมาหลายปี หอนคนเดียวทุกคืนพระจันทร์เต็มดวง'), Q('f_bear', 'forest', 'owlbear', 'ยายฮูก', 'หลับกลางวัน ใครปลุกต้องวิ่ง'), Q('f_deer', 'forest', 'deer', 'เขาจันทร์', 'ชาวป่าว่าเขาของมันงอกเพิ่มปีละกิ่ง นับไม่ถ้วนแล้ว'),
  Q('n_kobold', 'mine', 'kobold', 'หัวหน้ากะดึก', 'เหมืองปิดไปนานแล้ว แต่มันยังตอกบัตรเข้างานทุกคืน'), Q('n_worm', 'mine', 'worm', 'รถไฟใต้ดิน', 'อุโมงค์ที่ไม่มีใครขุด มันเป็นคนขุด'), Q('n_crab', 'mine', 'gem_crab', 'ก้ามทองคำขาว', 'แบกผลึกเก่าที่สุดของเหมืองไว้บนหลัง'),
  Q('s_croc', 'swamp', 'croc', 'ท่อนซุง', 'คนพายเรือสามคนเคยเหยียบหลังมันข้ามน้ำ'), Q('s_hag', 'swamp', 'hag', 'แม่ครัวหมอกม่วง', 'หม้อของเธอไม่เคยเย็น และไม่เคยมีใครขอเติม'), Q('s_toad', 'swamp', 'toad_king', 'เสียงกลางดึก', 'ร้องครั้งเดียว หนองเงียบไปทั้งคืน'),
  Q('d_scorp', 'desert', 'scorpion', 'เข็มนาฬิกา', 'ออกมาตรงเวลาทุกวัน คาราวานใช้มันบอกเวลา'), Q('d_worm', 'desert', 'sandworm', 'คลื่นใต้ทราย', 'เนินทรายที่ย้ายที่ได้เอง'), Q('d_camel', 'desert', 'camel', 'หลงทาง', 'พาคนหลงมาแล้วสามคาราวาน ตัวมันเองไม่เคยหลง'),
  Q('w_mam', 'snow', 'mammoth', 'ภูเขาน้อย', 'หิมะบนหลังไม่เคยละลาย นกมาทำรังอยู่สองคู่'), Q('w_wolf', 'snow', 'snow_wolf', 'ลมขาว', 'เห็นแค่ดวงตา อีกทีก็ตอนมันอยู่ข้างหลัง'), Q('w_owl', 'snow', 'owl_s', 'ผู้เฝ้ายอดเขา', 'จำหน้าทุกคนที่เคยเดินผ่านได้'),
  Q('v_hound', 'volcano', 'hellhound', 'ถ่านแดง', 'นอนในลาวาแล้วบ่นว่าหนาว'), Q('v_golem', 'volcano', 'magma_golem', 'เตาหลอมเดินได้', 'ช่างตีเหล็กเก่าสร้างไว้ แล้วลืมสั่งให้หยุด'), Q('v_snake', 'volcano', 'fire_snake', 'เชือกเพลิง', 'พันรอบปล่องไฟแล้วหลับ ควันขึ้นเป็นวงแหวน'),
  Q('h_cat', 'shadow', 'shadow_cat', 'เที่ยงคืน', 'เดินผ่านประตูที่ล็อกได้ทุกบาน ยกเว้นประตูครัว'), Q('h_book', 'shadow', 'book_mimic', 'บทที่หายไป', 'หน้าสุดท้ายเขียนว่า ผู้อ่านคนก่อนยังอยู่ข้างใน'), Q('h_armor', 'shadow', 'armor', 'ยามคนสุดท้าย', 'ปราสาทล่มไปแล้ว คำสั่งยังไม่ถูกยกเลิก'),
]
export const QUARRY_BY_ID = Object.fromEntries(QUARRY.map((q) => [q.id, q])), CLUES = ['paws', 'claws', 'tornbush'], MORE = { hp: 1.7, atk: 1.12, sh: 2 }
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0 }
/** the three maps of a land, from the town outwards */
export const mapsOfLand = (land) => CHAIN.filter((k) => MAPS[k].land === land)
export const quarryOf = (land, day) => { const l = QUARRY.filter((q) => q.land === land); return l[(hash(land) + Math.floor(Date.parse(`${day}T00:00:00Z`) / 864e5)) % l.length] }
/** clues read today, 0 to 3; 4 = beaten */
export const trailOf = (f, land, day) => { const [d, n] = String(f.walk?.qr?.[land] || '').split(':'); return d === day ? +n || 0 : 0 }
const memo = new Map()
/** quiet places of a map: room around them, a way from the warp stone, away from everything that stands there. n-th of the day */
export function spotOf(id, seed, room = 1.1) {
  const key = `${id}:${seed}`; if (memo.has(key)) return memo.get(key); const M = MAPS[id], m = build(id), far = [...M.packs.map((p) => [p[1], p[2], 3]), ...(M.gather || []).map((g) => [g[2], g[3], 2]), ...(M.camps || []).map((c) => [c[1], c[2], 2.6]), ...(M.boss ? [[M.boss[1], M.boss[2], 5]] : []), ...(M.elite ? M.elite[1].map((q) => [q[0], q[1], 2.4]) : []), ...[...(M.chests || []), ...(M.seeds || []), ...(M.sights || [])].map((q) => [q[1], q[2], 2]), ...(M.gates || []).map((g) => [g.x, g.y, 3]), [...WARP[id], 3.4], ...(RUIN_AT[M.land]?.[0] === id ? [[RUIN_AT[M.land][1], RUIN_AT[M.land][2], 5]] : [])]
  const free = (x, y) => [[0, 0], [room, 0], [-room, 0], [0, -room], [0, room * 0.6]].every(([i, j]) => walkable(m, (x + i) * 32, (y + j) * 32, [])) && !m.things.some((o) => { const q = PROP[o.k]; return q?.h > 60 && Math.abs(o.x - x * 32) < q.w / 2 + 18 && o.y > y * 32 - 8 && o.y - q.h < y * 32 + 4 }) /* no crown of a tree over it */; let out = null
  for (let i = 0; i < 400 && !out; i++) { const h = hash(`${key}:${i}`), x = 3 + ((h % 1000) / 1000) * (M.w - 6), y = 4 + ((Math.floor(h / 1000) % 1000) / 1000) * (M.h - 7), r = i < 260 ? 1 : 0.6; if (free(x, y) && far.every(([a, b, d]) => Math.hypot(a - x, b - y) > d * r) && findPath(m, [WARP[id][0] * 32, (WARP[id][1] + 1) * 32], [x * 32, y * 32])) out = [Math.round(x * 100) / 100, Math.round(y * 100) / 100] }
  if (memo.size > 60) memo.delete(memo.keys().next().value); memo.set(key, out); return out
}
/** where the old stones stand: one map of every land, chosen where there is room (tests/check-deep.mjs) */
export const RUIN_AT = { forest: ['f1', 20, 12.5], meadow: ['m1', 13, 10], mine: ['n3', 24, 16.5], swamp: ['s2', 16, 8], desert: ['d1', 17.5, 27.5], snow: ['w1', 12.5, 18.5], volcano: ['v1', 17.5, 10.5], shadow: ['h1', 16, 7.5] }
/** the trail of a land on a day: three tracks, one on each map, and the lair on the last */
export function trail(land, day) { const ids = mapsOfLand(land), q = quarryOf(land, day); return { q, clues: ids.map((id, i) => ({ map: id, i, at: spotOf(id, `${day}:c${i}`) })), lair: { map: ids[2], at: spotOf(ids[2], `${day}:lair`, 1.4) } } }
/** what stands on a map now: the next track, or the quarry itself once all three were read */
export function trackOn(f, id, day) {
  const land = MAPS[id]?.land; if (!land) return null; const n = trailOf(f, land, day); if (n > 3) return null; const T = trail(land, day); if (n < 3) { const c = T.clues[n]; return c.map === id && c.at ? { clue: n, land, x: c.at[0], y: c.at[1], q: T.q } : null }
  return T.lair.map === id && T.lair.at ? { lair: 1, land, x: T.lair.at[0], y: T.lair.at[1], q: T.q } : null
}
/** the pack he meets there. Its key never collides with one of the map: the day is in it */
export const quarryPack = (t, day) => ({ key: `qr:${t.land}`, id: `qr:${t.land}:${day}`, x: t.x, y: t.y, r: 0, mons: [t.q.mon], glow: [false], kind: 'pack', quarry: t.q.id, name: t.q.th })
