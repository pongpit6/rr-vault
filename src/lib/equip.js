/* อุปกรณ์สวมใส่ (equipment, Ragnarok style): every map drops 12 themed items; each member wears 10 slots.
 * An item = a base (map + kind) + a rarity rolled at drop + up to 5 option lines rolled later with equipment shards.
 * Drops add only power; options come from rerolling. GOLD and gold shards never come from this system.
 * Stored in farm.eq = { bag: [item], worn: { member: { slot: uid } }, shards, museum: { baseId: item }, auto: { r: 'keep'|'sell'|'salvage' }, pend } */
import { MAPS, MAP_BY_ID } from './farmData'

export const EQ_KINDS = ['sword', 'bow', 'staff2', 'staff1', 'body', 'pants', 'cloak', 'boots', 'headTop', 'headMid', 'headLow', 'acc']
export const KIND_NAME = { sword: 'ดาบ', bow: 'ธนู', staff2: 'ไม้เท้าสองมือ', staff1: 'คทามือเดียว', body: 'เสื้อ', pants: 'กางเกง', cloak: 'ผ้าคลุม', boots: 'รองเท้า', headTop: 'หมวก (บน)', headMid: 'หมวก (กลาง)', headLow: 'หมวก (ล่าง)', acc: 'เครื่องประดับ' }
/** the 10 slots of every member, in the order the RO-style sheet shows them (left column, then right) */
export const EQ_SLOTS = ['headTop', 'headMid', 'headLow', 'body', 'pants', 'weapon', 'cloak', 'boots', 'acc1', 'acc2']
export const SLOT_NAME = { headTop: 'หมวกบน', headMid: 'หมวกกลาง', headLow: 'หมวกล่าง', body: 'เสื้อ', pants: 'กางเกง', weapon: 'อาวุธ', cloak: 'ผ้าคลุม', boots: 'รองเท้า', acc1: 'เครื่องประดับ 1', acc2: 'เครื่องประดับ 2' }
/** each member's weapon kind */
export const WEAPON_OF = { knight: 'sword', ranger: 'bow', mage: 'staff2', healer: 'staff1' }
export const slotsFor = (kind) => (kind === 'acc' ? ['acc1', 'acc2'] : ['sword', 'bow', 'staff2', 'staff1'].includes(kind) ? ['weapon'] : [kind])
export const canWear = (member, kind) => !['sword', 'bow', 'staff2', 'staff1'].includes(kind) || WEAPON_OF[member] === kind

const NAMES = {
  meadow: ['ดาบไม้ฝึกหัด', 'ธนูกิ่งหลิว', 'ไม้เท้ารวงข้าว', 'คทาดอกเดซี่', 'เสื้อผ้าป่าน', 'กางเกงผ้าป่าน', 'ผ้าพันคอใบไม้', 'รองเท้าฟาง', 'หมวกฟาง', 'แว่นกันลม', 'ใบหญ้าคาบปาก', 'จี้เมล็ดพันธุ์'],
  forest: ['ดาบเขี้ยวหมาป่า', 'ธนูเถาวัลย์', 'ไม้เท้าต้นโอ๊ก', 'คทาหมวกเห็ด', 'เสื้อหนังกวาง', 'กางเกงหนังสัตว์', 'ผ้าคลุมมอส', 'รองเท้าหนังกระต่าย', 'หมวกเขากวาง', 'หน้ากากใบไม้', 'ผ้าปิดหน้าลายเสือ', 'สร้อยเขี้ยวหมี'],
  mine: ['ดาบเหล็กดำ', 'หน้าไม้คนงาน', 'ไม้เท้าหินผลึก', 'คทาตะเกียง', 'เสื้อเกราะโซ่', 'กางเกงคนงานเหมือง', 'ผ้าคลุมกันฝุ่น', 'รองเท้าบูทเหล็ก', 'หมวกเหมืองติดไฟ', 'แว่นกันฝุ่น', 'ผ้าปิดจมูกคนงาน', 'แหวนหินเหล็กไฟ'],
  swamp: ['ดาบใบกก', 'ธนูกระดูกปลา', 'ไม้เท้าหมอกม่วง', 'คทากบ', 'เสื้อกันฝนใบบัว', 'กางเกงลุยน้ำ', 'ผ้าคลุมหมอก', 'รองเท้าลุยโคลน', 'หมวกใบบัว', 'แว่นตากบ', 'ผ้าปิดปากสมุนไพร', 'กำไลเปลือกหอย'],
  desert: ['ดาบโค้งทราย', 'ธนูแมงป่อง', 'ไม้เท้าแอนก์', 'คทาพระอาทิตย์', 'เสื้อผ้าไหมทะเลทราย', 'กางเกงผ้าไหมพอง', 'ผ้าคลุมเนินทราย', 'รองเท้าแตะทองเหลือง', 'ผ้าโพกหัว', 'แว่นกันแดดทองเหลือง', 'ผ้าปิดหน้าทราย', 'ต่างหูทองคำแมลงสคารับ'],
  snow: ['ดาบน้ำแข็ง', 'ธนูเขากวางเรนเดียร์', 'ไม้เท้าเกล็ดหิมะ', 'คทาแสงเหนือ', 'เสื้อขนสัตว์หนา', 'กางเกงขนแกะ', 'ผ้าคลุมยติ', 'รองเท้าหิมะ', 'หมวกไหมพรม', 'แว่นกันหิมะ', 'ผ้าพันคอขนแกะ', 'จี้เกล็ดน้ำแข็ง'],
  volcano: ['ดาบลาวา', 'ธนูเพลิง', 'ไม้เท้าแกนภูเขาไฟ', 'คทาขนนกฟีนิกซ์', 'เกราะหินออบซิเดียน', 'กางเกงเกราะทนไฟ', 'ผ้าคลุมเปลวไฟ', 'รองเท้าเดินลาวา', 'เขาปีศาจไฟ', 'แว่นทนความร้อน', 'หน้ากากควันไฟ', 'แหวนแกนแมกมา'],
  shadow: ['ดาบจันทร์ดับ', 'ธนูราตรี', 'ไม้เท้าวิญญาณ', 'คทาโคมเงา', 'เสื้อคลุมราตรี', 'กางเกงผ้าแพรดำ', 'ผ้าคลุมปีกค้างคาว', 'รองเท้าเงียบงัน', 'มงกุฎเงา', 'หน้ากากมาสเคอเรด', 'ผ้าปิดหน้านินจาเงา', 'สร้อยจันทร์สีเงิน'],
}
/** every base item: id eq_<map>_<kind> */
export const EQ_ITEMS = MAPS.flatMap((m) => EQ_KINDS.map((k, i) => ({ id: `eq_${m.id}_${k}`, map: m.id, tier: m.tier, kind: k, name: NAMES[m.id][i] })))
export const EQ_BY_ID = Object.fromEntries(EQ_ITEMS.map((x) => [x.id, x]))

export const RARITY = [
  { id: 'common', name: 'Common', th: 'ธรรมดา', color: '#94a3b8', mult: 1, lines: 1, drop: 70, salvage: 1, value: 1 },
  { id: 'rare', name: 'Rare', th: 'หายาก', color: '#3b82f6', mult: 1.5, lines: 2, drop: 22, salvage: 3, value: 3 },
  { id: 'epic', name: 'Epic', th: 'มหากาพย์', color: '#a855f7', mult: 2.2, lines: 3, drop: 7, salvage: 8, value: 8 },
  { id: 'legend', name: 'Legend', th: 'ตำนาน', color: '#f59e0b', mult: 3, lines: 4, drop: 1, salvage: 20, value: 25 },
  { id: 'immortal', name: 'Immortal', th: 'อมตะ', color: '#ef4444', mult: 4.5, lines: 5, drop: 0, salvage: 50, value: 80 },
]
export const EQ_DROP = { normal: 0.01, elite: 0.03, boss: 0.05 }
export const EQ_BAG_MAX = 60
export const POWER_PER_PT = 0.02 // 1 power point = party power +0.02%
export const EQ_POWER_CAP = 15 // % from all worn items
export const MUSEUM_PCT = 0.3, MUSEUM_CAP = 10 // each Immortal on display: party power +0.3% (max +10%)
export const powerOf = (it) => Math.round((EQ_BY_ID[it.b]?.tier || 1) * RARITY[it.r].mult)

/** option lines: max value per line at map tier 8 (lower maps roll smaller: ×0.4 at tier 1); total caps over everything worn */
export const EQ_OPTS = [
  { k: 'win', name: 'โอกาสชนะ', unit: ' แต้ม', max: 1, cap: 5 },
  { k: 'mat', name: 'วัสดุดรอป', unit: '%', max: 3, cap: 15 },
  { k: 'rare', name: 'ของหายาก', unit: '%', max: 2, cap: 10 },
  { k: 'crystal', name: 'ผลึกเวท', unit: '%', max: 3, cap: 15 },
  { k: 'xp', name: 'EXP การล่า', unit: '%', max: 3, cap: 15 },
  { k: 'proc', name: 'สกิลทำงาน', unit: '%', max: 1.5, cap: 8 },
  { k: 'mana', name: 'มานา', unit: '', max: 1, cap: 5, int: true },
]
export const OPT_BY = Object.fromEntries(EQ_OPTS.map((o) => [o.k, o]))
const tierScale = (tier) => 0.4 + (0.6 * (Math.min(8, tier) - 1)) / 7
export const optMax = (k, tier) => (OPT_BY[k].int ? OPT_BY[k].max : +(OPT_BY[k].max * tierScale(tier)).toFixed(2))
export function rollOpt(tier, rnd = Math.random) {
  const o = EQ_OPTS[Math.floor(rnd() * EQ_OPTS.length)], mx = optMax(o.k, tier)
  const v = o.int ? 1 : Math.max(0.1, Math.round(mx * (0.3 + 0.7 * rnd()) * 10) / 10)
  return { k: o.k, v }
}
export const optText = (o) => `${OPT_BY[o.k].name} +${o.v}${OPT_BY[o.k].unit}`
/** 0–1: how good the rolled lines are (sum of value ÷ max, over the 5 possible lines) */
export const qualityOf = (it) => (it.o || []).reduce((s, o) => s + Math.min(1, o.v / optMax(o.k, EQ_BY_ID[it.b]?.tier || 1)), 0) / 5

/* ---- costs ---- */
export const rerollCost = (it) => ({ shards: 2 + 2 * (it.o || []).filter((o) => o.lock).length, fiat: 50 * (EQ_BY_ID[it.b]?.tier || 1) })
export const UPGRADE = [{ shards: 10, p: 0.6 }, { shards: 25, p: 0.4 }, { shards: 60, p: 0.2 }] // common→rare, rare→epic, epic→legend
export const upgradeCost = (it) => (it.r < 3 ? { ...UPGRADE[it.r], fiat: 100 * (EQ_BY_ID[it.b]?.tier || 1) } : null)
export const IMMORTAL = { shards: 150, fiat: 5000, p: 0.1 }
/** appraised FIAT value (the market's reference price); selling to the shop pays SHOP_RATE of it */
export const SHOP_RATE = 0.4
export const valueOf = (it) => Math.round(20 * (EQ_BY_ID[it.b]?.tier || 1) * RARITY[it.r].value * (1 + qualityOf(it) * 0.5))
export const shopPrice = (it) => Math.max(1, Math.round(valueOf(it) * SHOP_RATE))

/* ---- drops ---- */
let seq = 0
export const newUid = () => `e${Date.now().toString(36)}${(seq++ % 1296).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`
export function rollRarity(rnd = Math.random) {
  let x = rnd() * 100
  for (let i = 0; i < 4; i++) { if (x < RARITY[i].drop) return i; x -= RARITY[i].drop }
  return 0
}
/** maybe drop an item from a won fight (mutates f.eq); returns { b, r, act } or null. The core's own monsters drop none. */
export function dropEquip(f, mon, rnd = Math.random) {
  const map = MAP_BY_ID[mon.map]
  if (!map || map.core || rnd() >= EQ_DROP[mon.kind]) return null
  const base = EQ_ITEMS.filter((x) => x.map === map.id), b = base[Math.floor(rnd() * base.length)].id, r = rollRarity(rnd)
  const it = { u: newUid(), b, r, o: [], at: new Date().toISOString() }
  const eq = (f.eq = { bag: [], worn: {}, shards: 0, museum: {}, auto: {}, pend: 0, ...(f.eq || {}) })
  let act = eq.auto?.[r] || 'keep'
  if (act === 'keep' && eq.bag.length >= EQ_BAG_MAX) act = 'salvage' // a full bag turns the newcomer into shards
  if (act === 'sell') { eq.pend = (eq.pend || 0) + shopPrice(it); eq.sold = (eq.sold || 0) + 1 }
  else if (act === 'salvage') eq.shards = (eq.shards || 0) + RARITY[r].salvage
  else eq.bag = [...eq.bag, it]
  eq.found = (eq.found || 0) + 1
  eq.seen = { ...(eq.seen || {}), [b]: Math.max(eq.seen?.[b] ?? -1, r) } // the equipment book: best rarity seen of each item
  return { b, r, act, u: it.u }
}

/* ---- effects of everything worn + the museum ---- */
export function eqFx(f, joined = null) {
  const eq = f.eq || {}, bag = Object.fromEntries((eq.bag || []).map((x) => [x.u, x]))
  let pts = 0
  const opt = {}
  for (const [m, slots] of Object.entries(eq.worn || {})) {
    if (joined && m !== 'knight' && !joined.includes(m)) continue
    for (const u of Object.values(slots || {})) {
      const it = bag[u]; if (!it) continue
      pts += powerOf(it)
      for (const o of it.o || []) opt[o.k] = (opt[o.k] || 0) + o.v
    }
  }
  const museumN = Object.keys(eq.museum || {}).length
  const cap = (k) => Math.min(OPT_BY[k].cap, opt[k] || 0)
  return {
    eqPower: Math.min(EQ_POWER_CAP, pts * POWER_PER_PT) + Math.min(MUSEUM_CAP, museumN * MUSEUM_PCT),
    eqWin: cap('win'), eqMat: cap('mat'), eqRare: cap('rare'), eqCrystal: cap('crystal'), eqXp: cap('xp'), eqProc: cap('proc'), eqMana: cap('mana'),
  }
}
export const eqPoints = (f) => { const bag = Object.fromEntries((f.eq?.bag || []).map((x) => [x.u, x])); return Object.values(f.eq?.worn || {}).flatMap((s) => Object.values(s || {})).reduce((t, u) => t + (bag[u] ? powerOf(bag[u]) : 0), 0) }
