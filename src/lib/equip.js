/* อุปกรณ์สวมใส่ (equipment, Ragnarok style): every map drops 12 themed items; each member wears 10 slots.
 * An item = a base (map + kind) + a rarity rolled at drop + up to 5 option lines rolled later with equipment shards.
 * Drops add only power; options come from rerolling. GOLD and gold shards never come from this system.
 * Stored in farm.eq = { bag: [item], worn: { member: { slot: uid } }, shards, museum: { baseId: item }, auto: { r: 'keep'|'sell'|'salvage' }, pend } */
import { mix, seeded } from './seed'
import { ITEM_LORE } from './eqLore'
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
  desert: ['ดาบโค้งทราย', 'ธนูแมงป่อง', 'ไม้เท้าแอนก์', 'คทาพระอาทิตย์', 'เสื้อผ้าไหมทะเลทราย', 'กางเกงผ้าไหมพอง', 'ผ้าคลุมเนินทราย', 'รองเท้าแตะทองเหลือง', 'ผ้าโพกหัว', 'แว่นกันแดดทองเหลือง', 'ผ้าปิดหน้าทราย', 'สร้อยทองคำแมลงสคารับ'],
  snow: ['ดาบน้ำแข็ง', 'ธนูเขากวางเรนเดียร์', 'ไม้เท้าเกล็ดหิมะ', 'คทาแสงเหนือ', 'เสื้อขนสัตว์หนา', 'กางเกงขนแกะ', 'ผ้าคลุมยติ', 'รองเท้าหิมะ', 'หมวกไหมพรม', 'แว่นกันหิมะ', 'ผ้าพันคอขนแกะ', 'จี้เกล็ดน้ำแข็ง'],
  volcano: ['ดาบลาวา', 'ธนูเพลิง', 'ไม้เท้าแกนภูเขาไฟ', 'คทาขนนกฟีนิกซ์', 'เกราะหินออบซิเดียน', 'กางเกงเกราะทนไฟ', 'ผ้าคลุมเปลวไฟ', 'รองเท้าเดินลาวา', 'เขาปีศาจไฟ', 'แว่นทนความร้อน', 'หน้ากากควันไฟ', 'แหวนแกนแมกมา'],
  shadow: ['ดาบจันทร์ดับ', 'ธนูราตรี', 'ไม้เท้าวิญญาณ', 'คทาโคมเงา', 'เสื้อคลุมราตรี', 'กางเกงผ้าแพรดำ', 'ผ้าคลุมปีกค้างคาว', 'รองเท้าเงียบงัน', 'มงกุฎเงา', 'หน้ากากมาสเคอเรด', 'ผ้าปิดหน้านินจาเงา', 'สร้อยจันทร์สีเงิน'],
}
/** every base item: id eq_<map>_<kind> */
export const EQ_ITEMS = MAPS.flatMap((m) => EQ_KINDS.map((k, i) => ({ id: `eq_${m.id}_${k}`, map: m.id, tier: m.tier, kind: k, name: NAMES[m.id][i] })))
export const EQ_BY_ID = Object.fromEntries(EQ_ITEMS.map((x) => [x.id, x]))

export const RARITY = [
  { id: 'common', name: 'Common', color: '#94a3b8', mult: 1, lines: 1, drop: 70, salvage: 2, value: 1 },
  { id: 'rare', name: 'Rare', color: '#3b82f6', mult: 1.5, lines: 2, drop: 22, salvage: 5, value: 3 },
  { id: 'epic', name: 'Epic', color: '#a855f7', mult: 2.2, lines: 3, drop: 7, salvage: 14, value: 8 },
  { id: 'legend', name: 'Legendary', color: '#f59e0b', mult: 3, lines: 4, drop: 1, salvage: 40, value: 25 },
  { id: 'immortal', name: 'Immortal', color: '#ef4444', mult: 4.5, lines: 5, drop: 0, salvage: 100, value: 80 },
]
export const EQ_DROP = { normal: 0.01, elite: 0.03, boss: 0.05 }
export const EQ_BAG_MAX = 60
export const POWER_PER_PT = 0.02 // 1 power point = party power +0.02%
export const EQ_POWER_CAP = 25 // % from all worn items (15 until 23 Dec 2026: a full Rare set of the last map already filled it)
export const MUSEUM_PCT = 0.3, MUSEUM_CAP = 10 // each Immortal on display: party power +0.3% (max +10%)
/** balance 23 Dec 2026: a weapon weighs three times a hat, a shirt one and a half; every other piece has its own strength instead (INNATE) */
export const KIND_WEIGHT = { sword: 3, bow: 3, staff2: 3, staff1: 3, body: 1.5 }
export const powerOf = (it) => Math.round((EQ_BY_ID[it.b]?.tier || 1) * RARITY[it.r].mult * (KIND_WEIGHT[EQ_BY_ID[it.b]?.kind] || 1))

/** option lines: max value per line at map tier 8 (lower maps roll smaller: ×0.4 at tier 1); total caps over everything worn */
export const EQ_OPTS = [
  { k: 'win', name: 'โอกาสชนะ', unit: ' แต้ม', max: 1, cap: 5 },
  { k: 'mat', name: 'วัสดุดรอป', unit: '%', max: 3, cap: 15 },
  { k: 'rare', name: 'ของหายาก', unit: '%', max: 2, cap: 10 },
  { k: 'crystal', name: 'คริสตัลเวท', unit: '%', max: 3, cap: 15 },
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
/** what a kind of piece is good at by itself: [option line, value of an Immortal from the last map]. It shares the caps of the option lines */
export const INNATE = { body: ['win', 0.6], pants: ['win', 0.4], cloak: ['mat', 1.6], boots: ['xp', 2], headTop: ['proc', 0.9], headMid: ['rare', 0.8], headLow: ['crystal', 2], acc: ['rare', 0.5] }
export function innateOf(it) {
  const x = EQ_BY_ID[it?.b], I = x && INNATE[x.kind]; if (!I) return null
  return { k: I[0], v: Math.max(0.1, Math.round(I[1] * tierScale(x.tier) * (RARITY[it.r].mult / 4.5) * 10) / 10) }
}
/** ชุดประจำแผนที่: pieces of the same map on one member raise the power of everything that member wears */
export const SETS = [[3, 0.1], [6, 0.25], [9, 0.5]]
export function setOf(items) {
  const n = {}; for (const it of items) { const m = EQ_BY_ID[it.b]?.map; if (m) n[m] = (n[m] || 0) + 1 }
  const [map, count] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] || [null, 0], i = SETS.filter(([k]) => count >= k).length
  return { map, count, bonus: i ? SETS[i - 1][1] : 0, step: i, next: SETS[i]?.[0] || null }
}
export const wornOf = (f, member) => { const by = Object.fromEntries((f.eq?.bag || []).map((x) => [x.u, x])); return Object.values(f.eq?.worn?.[member] || {}).map((u) => by[u]).filter(Boolean) }
export const optText = (o) => `${OPT_BY[o.k].name} +${o.v}${OPT_BY[o.k].unit}`
/** 0–1: how good the rolled lines are (sum of value ÷ max, over the 5 possible lines) */
export const qualityOf = (it) => (it.o || []).reduce((s, o) => s + Math.min(1, o.v / optMax(o.k, EQ_BY_ID[it.b]?.tier || 1)), 0) / 5

/* ---- costs ---- */
export const rerollCost = (it) => ({ shards: 2 + 2 * (it.o || []).filter((o) => o.lock).length, fiat: 50 * (EQ_BY_ID[it.b]?.tier || 1) })
// 23 Dec 2026: at the old prices one Immortal took about 1,500 shards while a day of hunting gives one or two; now about 250 for the rite
export const UPGRADE = [{ shards: 8, p: 0.6 }, { shards: 18, p: 0.4 }, { shards: 40, p: 0.2 }] // common→rare, rare→epic, epic→legend
/** แรงสะสม: every miss on a piece adds to the chance of its next try, until it succeeds (it.luck) */
export const EQ_LUCK = { up: 0.1, imm: 0.05 }
export const upgradeCost = (it) => (it.r < 3 ? { ...UPGRADE[it.r], p: Math.min(1, UPGRADE[it.r].p + (it.luck || 0) * EQ_LUCK.up), fiat: 100 * (EQ_BY_ID[it.b]?.tier || 1) } : null)
export const IMMORTAL = { shards: 60, fiat: 5000, p: 0.1 }
export const immortalP = (it) => Math.min(1, IMMORTAL.p + (it?.luck || 0) * EQ_LUCK.imm)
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
    const own = Object.values(slots || {}).map((u) => bag[u]).filter(Boolean)
    pts += own.reduce((t, it) => t + powerOf(it), 0) * (1 + setOf(own).bonus)
    for (const it of own) {
      const I = innateOf(it); if (I) opt[I.k] = (opt[I.k] || 0) + I.v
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
export const eqPoints = (f) => Math.round(Object.keys(f.eq?.worn || {}).reduce((t, m) => { const own = wornOf(f, m); return t + own.reduce((a, it) => a + powerOf(it), 0) * (1 + setOf(own).bonus) }, 0))
/* ---------- the best things he owns (owner 31 Dec 2026: gear in the walk needs less searching) ---------- */
const put1 = (f, m, slot, u) => ({ ...f, eq: { ...f.eq, worn: { ...f.eq.worn, [m]: { ...(f.eq.worn?.[m] || {}), [slot]: u } } } })
/** points of the whole party, sets counted, not rounded */
const total = (f) => Object.keys(f.eq?.worn || {}).reduce((t, m) => { const own = wornOf(f, m); return t + own.reduce((a, it) => a + powerOf(it), 0) * (1 + setOf(own).bonus) }, 0)
/** where a piece that nobody wears would help most: { id, slot, gain, old } or null. Runes stay on the piece, so one that carries runes is not pushed out by a slightly better one */
export function bestPlace(f, it, members) {
  const base = EQ_BY_ID[it?.b]; if (!base) return null; const now = total(f), by = Object.fromEntries((f.eq?.bag || []).map((x) => [x.u, x])); let best = null
  for (const id of members) if (canWear(id, base.kind)) for (const slot of slotsFor(base.kind)) { const old = by[f.eq?.worn?.[id]?.[slot]] || null, gain = total(put1(f, id, slot, it.u)) - now - (old?.rn?.length ? 3 : 0); if (gain > 0.01 && (!best || gain > best.gain + 0.01)) best = { id, slot, gain, old } }
  return best
}
/** step by step the change that helps most, until none is left. → { list: [{ id, slot, u, old }], gain } */
export function bestGear(f0, members) {
  let f = f0; const first = total(f0), list = []
  for (let n = 0; n < 60; n++) {
    const on = new Set(Object.values(f.eq?.worn || {}).flatMap((s) => Object.values(s || {})).filter(Boolean)); let b = null
    const seen = {}; for (const it of (f.eq?.bag || []).filter((x) => !on.has(x.u)).sort((a, c) => powerOf(c) - powerOf(a))) { const k = EQ_BY_ID[it.b].kind, key = `${k}${EQ_BY_ID[it.b].map}`; if (seen[key]) continue; seen[key] = 1; const q = bestPlace(f, it, members); if (q && (!b || q.gain > b.gain)) b = { ...q, u: it.u } }
    if (!b) break; f = put1(f, b.id, b.slot, b.u); list.push(b)
  }
  const last = new Map(list.map((x) => [`${x.id}.${x.slot}`, x])), out = [...last.values()].map((x) => ({ id: x.id, slot: x.slot, u: x.u, old: f0.eq?.worn?.[x.id]?.[x.slot] || null })).filter((x) => x.old !== x.u)
  return { list: out, gain: total(f) - first }
}

/* ---- lore: one line per map theme + one per kind (every item gets both) ---- */
export const MAP_EQ_LORE = {
  meadow: 'ฝีมือช่างแห่งทุ่งหญ้า ผู้คุ้นเคยกับไม้ ฟาง และผ้าป่าน สิ่งของธรรมดาจากหมู่บ้านจึงกลายเป็นเพื่อนร่วมทางของนักผจญภัยรุ่นใหม่',
  forest: 'ช่างชายป่านำหนังสัตว์ เขี้ยว และเถาวัลย์มาใช้ตามภูมิปัญญาของคนที่เดินทางผ่านเงาไม้มาหลายรุ่น',
  mine: 'เหล็กดำและหินผลึกชวนให้นึกถึงยุคที่มนุษย์กับโคโบลด์เคยทำงานร่วมกันใต้ภูเขา รอยช่างเก่ายังเก็บเรื่องราวนั้นไว้',
  swamp: 'ได้แรงบันดาลใจจากกก ใบบัว และวิถีของชุมชนริมหนองที่รู้จักการอยู่ร่วมกับน้ำและหมอกเป็นอย่างดี',
  desert: 'ผ้าไหมและทองเหลืองจากเส้นทางคาราวานสะท้อนฝีมือช่างแห่งนครบ่อน้ำ ผู้เติบโตมากับแสงแดดและผืนทราย',
  snow: 'วัสดุจากภูเขาหิมะเป็นร่องรอยของวิถีช่างบนเขา ที่คุ้นเคยกับขนสัตว์และน้ำแข็งอันไม่ละลาย',
  volcano: 'หินออบซิเดียนและลาวาเย็นตัวสะท้อนงานฝีมือของช่างเอฟรีท ผู้เคยสร้างเครื่องมือให้เส้นทางเหมือง',
  shadow: 'ผ้าดำและเงินจันทร์ยังคงลวดลายจากยุคที่ปราสาทเงาเป็นจุดนัดพบของผู้ส่งข่าวจากหลายดินแดน',
}
export const KIND_LORE = {
  sword: 'อาวุธประจำทางของฮีโร่ ร่องรอยการฝึกและการดูแลด้ามดาบบอกเล่าความตั้งใจของผู้ถือ', bow: 'อาวุธของฟิน ผู้มักสำรวจทิศทางและระยะก่อนตัดสินใจออกเดินทาง',
  staff2: 'ไม้เท้าสองมือของนักเวทอย่างไพร์ เป็นเครื่องมือคู่กายของผู้ศึกษาพลังเวท', staff1: 'คทามือเดียวของนักบวชอย่างลูน่า สืบทอดรูปแบบเครื่องมือสำหรับรักษาและอวยพร',
  body: 'เครื่องแต่งกายหลักของนักผจญภัยที่ต้องผ่านสภาพแวดล้อมหลากหลาย', pants: 'เครื่องแต่งกายสำหรับออกเดินทาง รอยเย็บมักเผยให้เห็นฝีมือของช่างในแต่ละถิ่น', cloak: 'ผ้าคลุมที่นักเดินทางหยิบติดตัวก่อนออกจากบ้าน ลวดลายมักบอกได้ว่ามาจากดินแดนใด',
  boots: 'รองเท้าคู่เดินทางที่ค่อย ๆ เก็บร่องรอยของถนนและสถานที่ที่เคยผ่าน', headTop: 'เครื่องแต่งกายส่วนศีรษะที่สะท้อนเอกลักษณ์ของช่างและผู้สวม', headMid: 'เครื่องแต่งกายระดับดวงตาที่พบได้ในวิถีชีวิตของผู้คนแต่ละถิ่น', headLow: 'เครื่องแต่งกายช่วงปากและจมูก ซึ่งแต่ละดินแดนมีรูปแบบเป็นของตัวเอง', acc: 'เครื่องประดับชิ้นเล็กที่อาจเก็บความทรงจำของผู้เดินทางไว้ สวมได้ 2 ชิ้นพร้อมกัน',
}
/** where a piece comes from in general (kind + map) */
export const originOf = (b) => { const x = EQ_BY_ID[b]; return x ? `${KIND_LORE[x.kind]} · ${MAP_EQ_LORE[x.map]}` : '' }
/** the piece's own story (eqLore.js, from docs/EQUIPMENT_CAMP_MARKET_LORE_TH.md), or the general origin */
export const loreOf = (b) => ITEM_LORE[b] || originOf(b)

/* ---- the market: your own stall (NPC adventurers buy) ---- */
export const STALL_SLOTS = 5, STALL_FEE = 0.05, PRICE_MIN = 0.5, PRICE_MAX = 1.5
/** chance per hour that a buyer takes a listing, by price ÷ appraisal: ~1.5 days at the appraisal, hours when cheap, many days when dear */
export const saleChance = (ratio) => Math.min(0.35, 0.028 * Math.exp(-6 * (ratio - 1)))
export const saleHours = (ratio) => Math.round(1 / saleChance(ratio))
export const verdictOf = (ratio) => (ratio <= 0.85 ? { t: 'ถูก', c: '#16a34a', note: 'ขายออกเร็ว' } : ratio <= 1.1 ? { t: 'พอดี', c: '#2563eb', note: 'ราคาตลาด' } : ratio <= 1.3 ? { t: 'แพง', c: '#d97706', note: 'อาจต้องรอหลายวัน' } : { t: 'แพงมาก', c: '#dc2626', note: 'โอกาสขายออกน้อย' })
export const BUYERS = ['ไลอ้อน นักดาบพเนจร', 'มีรา นักธนูหน้าใหม่', 'ทอร์ก ช่างตีเหล็กต่างเมือง', 'เซรีน นักเวทฝึกหัด', 'บาโร พ่อค้าของเก่า', 'นีน่า นักสำรวจถ้ำ', 'กัส ทหารรับจ้าง', 'ลิลลี่ นักสะสมของหายาก']
/** a buyer's PixelLab portrait (public/sprites/buyer_<index>.png, 32px) */
export const buyerArt = (name) => { const i = BUYERS.indexOf(name); return i >= 0 ? `./sprites/buyer_${i}.png` : null }
/** run the stall up to now: each listing rolls once per full hour since it was last checked (mutates eq); returns sales */
export function marketTick(eq, now = Date.now(), rnd = Math.random) {
  const sold = []
  eq.stall = (eq.stall || []).filter((l) => {
    const hrs = Math.min(24 * 14, Math.floor((now - new Date(l.checked || l.at).getTime()) / 36e5))
    if (hrs <= 0) return true
    const p = saleChance(l.price / Math.max(1, valueOf(l.item)))
    for (let h = 0; h < hrs; h++) if (rnd() < p) {
      const at = new Date(new Date(l.checked || l.at).getTime() + (h + 1) * 36e5).toISOString()
      const net = Math.round(l.price * (1 - STALL_FEE))
      sold.push({ b: l.item.b, r: l.item.r, price: l.price, net, buyer: BUYERS[Math.floor(rnd() * BUYERS.length)], at })
      return false
    }
    l.checked = new Date(new Date(l.checked || l.at).getTime() + hrs * 36e5).toISOString()
    return true
  })
  if (sold.length) { eq.sales = [...(eq.sales || []), ...sold].slice(-20); eq.pend = (eq.pend || 0) + sold.reduce((t, s) => t + s.net, 0) }
  return sold
}

/* ---- the Sunday equipment merchant: 2–5 items from maps you win 90%+, Epic at most, priced above the appraisal ---- */
export const MERCHANT_WIN = 0.9
export const MERCHANT_RARITY = [62, 30, 8] // Common / Rare / Epic (%)
export function merchantStock(sunday, maps) {
  if (!maps.length) return []
  const r = seeded(mix(Number(sunday.replace(/-/g, '')) * 7 + 3)), n = 2 + Math.floor(r() * 4), out = []
  for (let i = 0, tries = 0; out.length < n && tries < 40; tries++) {
    const m = maps[Math.floor(r() * maps.length)], base = EQ_ITEMS.filter((x) => x.map === m.id), b = base[Math.floor(r() * base.length)].id
    if (out.some((x) => x.item.b === b)) continue // no two of the same item
    let x = r() * 100, rr = 0
    for (let k = 0; k < 3; k++) { if (x < MERCHANT_RARITY[k]) { rr = k; break } x -= MERCHANT_RARITY[k] }
    const item = { u: `ms${sunday.replace(/-/g, '')}${out.length}`, b, r: rr, o: [] }
    out.push({ i, item, price: Math.round(valueOf(item) * (1.3 + r() * 0.5)) }); i++
  }
  return out
}
