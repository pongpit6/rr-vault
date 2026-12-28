/**
 * คลังช่าง (owner 24 Dec 2026: "ทุก ๆ อย่างที่เราทำผมอยากให้มันมีผลประโยชน์กลับมาเสมอ"). What the games give and what it is good for.
 * Saved in farm.bench: { it: {item: n}, part: {map: n}, pot: {potion: n}, day: {d, n}, stars: {game: {map: {a, b, c}}}, up: {upgrade: level},
 *   tree: {game: [level of each branch]}, team: [monsters of the fling game, in order], own: {tool|move: 1}, use: {game: tool}, wp: {uid: weapon}, on: uid, drink: {k, to}, made, claimed: {…} }.
 * Rules: a day has a few harvests (3 + one for each real habit done, at most 8); every game gives a thing that another game needs;
 * nothing here can be sold or turned into FIAT, GOLD or tickets; what reaches the hunt goes through the one ceiling of services.econFx.
 * Everything is a plain function: (farm, …) → a new farm or null, so tests and the simulation play the same rules as the app.
 */
import { MAPS, MAP_BY_ID } from './farmData'
import { EQ_ITEMS, RARITY, newUid } from './equip'
import { souvOn, souvGold } from './souvenir'
import { TREES, laid, lay, nodesOf } from './starTree'

export const LANDS = MAPS.filter((m) => !m.core).map((m) => m.id)
export const GAMES = ['pot', 'blade', 'delve', 'brawl', 'fort', 'fling', 'ride', 'angler', 'sky', 'pinball']

/* ---------- things ---------- */
export const ITEMS = {
  core: { th: 'แก่นมอน', e: 'gv/i_core', from: 'fling', use: 'ปลุกพลังมอนที่เลี้ยง' }, ore: { th: 'แร่เงา', e: 'mat_iron', from: 'delve', use: 'ตีอาวุธ' }, rune: { th: 'รูนธาตุ', e: 'gv/i_rune', from: 'delve', use: 'ใส่ธาตุให้อาวุธ' },
  steel: { th: 'เหล็กกล้า', e: 'gv/i_steel', from: 'blade', use: 'ตีอาวุธ เสริมรถแข่งและโต๊ะ Pinball' }, mark: { th: 'ตราบอส', e: 'rl_badge', from: 'brawl', use: 'ปลดท่าไม้ตาย เปิดช่องรูนที่สองของอาวุธ' }, plan: { th: 'แบบแปลน', e: 'rl_map', from: 'fort', use: 'เสริมป้อม ตู้ปลา เรือนกระจก' },
  seed: { th: 'เมล็ดหายาก', e: 'pl_seed', from: 'ride', use: 'ปลูกสมุนไพรโดยไม่จ่ายค่าเมล็ด' }, bait: { th: 'เหยื่อวิเศษ', e: 'gv/i_bait', from: 'ride', use: 'เหวี่ยงครั้งนั้นมีโอกาสได้ปลาหายากขึ้น' }, oil: { th: 'น้ำมันปลา', e: 'rl_flask', from: 'angler', use: 'อาหารชั้นดีของมอน' },
  scale: { th: 'เกล็ดมุก', e: 'gv/i_scale', from: 'angler', use: 'ขัดอาวุธ ปรุงยาที่เลือกเอง' }, dust: { th: 'ฝุ่นดาว', e: 'gv/i_dust', from: 'sky', use: 'อัปอาคมอาวุธ แต่งรถแข่ง เสริมปีก' }, glass: { th: 'เศษผลึก', e: 'mat_crystal', from: 'pinball', use: 'สุ่มของขวัญใหม่ระหว่างเล่น ทำลูก Pinball' },
}
/** a thing of the game is drawn from this list, once for every one he gets (the pot brews what he chose) */
export const GIVES = { pot: ['potion'], blade: ['steel'], delve: ['ore', 'ore', 'rune'], brawl: ['mark'], fort: ['plan'], fling: ['core'], ride: ['seed', 'bait'], angler: ['oil', 'scale'], sky: ['dust'], pinball: ['glass'] }
/** by grade: things, gear parts (counted against the harvests of the day) */
export const HARVEST = { fail: [1, 0], D: [1, 1], C: [1, 1], B: [1, 1], A: [2, 1], S: [3, 2] }
/** equipment shards: every run that is won may drop some, as often as he plays (owner, 25 Dec 2026: "ไม่ต้องลิมิต ขึ้นอยู่กับความขยัน").
 * The chance goes by the grade, the number by the stage (lands 1–3, 4–6, 7–8); an S rolls twice and keeps the better. A run without a stage takes the grade for the stage. */
export const SHARD_P = { fail: 0, D: 0.6, C: 0.6, B: 0.75, A: 0.9, S: 1 }, SHARD_N = [[1, 3], [2, 4], [3, 5]]
export const shardTier = (map) => { const i = LANDS.indexOf(map); return i >= 6 ? 2 : i >= 3 ? 1 : 0 }
export function shardsOf(r, rnd = Math.random) {
  const g = r.won ? (r.grade in SHARD_P ? r.grade : 'D') : 'fail'; if (!SHARD_P[g] || rnd() >= SHARD_P[g]) return 0
  const [a, z] = SHARD_N[r.stage ? shardTier(r.map) : g === 'S' ? 2 : g === 'A' ? 1 : 0], roll = () => a + Math.floor(rnd() * (z - a + 1))
  return g === 'S' ? Math.max(roll(), roll()) : roll()
}
export const RUNS = { base: 3, max: 8 }

/* ---------- potions: one a day in the hunt, or one before a run ---------- */
export const POTIONS = {
  power: { th: 'ยาแรงช้าง', e: 'gv/p_power', key: 'power', v: 5, hunt: 'พลังทีม +5%', kit: { pow: 0.15 }, game: 'แรงขึ้น 15%' }, guard: { th: 'ยาเกราะหิน', e: 'gv/p_guard', key: 'win', v: 1.5, hunt: 'โอกาสชนะ +1.5', kit: { life: 1 }, game: 'ชีวิตเพิ่ม 1 ขั้น' },
  mat: { th: 'ยานักเก็บ', e: 'gv/p_mat', key: 'mat', v: 4, hunt: 'วัสดุดรอป +4%', kit: { more: 1 }, game: 'ผ่านแล้วได้ของเกมเพิ่ม 1' }, rare: { th: 'ยาตาเหยี่ยว', e: 'gv/p_rare', key: 'rare', v: 2, hunt: 'ของหายาก +2', kit: { offer: 1 }, game: 'ของขวัญให้เลือกเพิ่ม 1 อย่าง' },
  xp: { th: 'ยาปัญญา', e: 'gv/p_xp', key: 'xp', v: 5, hunt: 'EXP การล่า +5%', kit: { first: 1 }, game: 'เริ่มเกมพร้อมของขวัญ 1 อย่าง' }, proc: { th: 'ยาใจนิ่ง', e: 'gv/p_proc', key: 'proc', v: 3, hunt: 'สกิลทำงาน +3%', kit: { calm: 0.1 }, game: 'อันตรายมาช้าลง 10%' },
}

/* ---------- weapons ---------- */
export const WEAPONS = {
  sword: { th: 'ดาบ', e: 'gr_weapon1', d: 'สมดุล สวนกลับได้เมื่อหลบเฉียดฉิว' }, spear: { th: 'หอก', e: 'gv/i_spear', d: 'แทงได้ไกล 2 ช่อง' }, hammer: { th: 'ค้อนศึก', e: 'it_hammer', d: 'หนัก ช้า ทุบการ์ดแตก ตีแล้วกระเด็น' },
  twin: { th: 'มีดคู่', e: 'gv/i_twin', d: 'เร็ว ตีสองครั้ง แต่เบากว่า' }, staff: { th: 'คทา', e: 'gv/i_staff', d: 'เกจท่าใหญ่เต็มไว' },
}
export const ELEMENTS = {
  fire: { th: 'ไฟ', e: 'el_fire', key: 'power', v: 3, hunt: (v) => `พลังทีม +${v}%`, game: 'ศัตรูติดไฟ เจ็บต่อเนื่อง' }, ice: { th: 'น้ำแข็ง', e: 'gv/i_ice', key: 'win', v: 1, hunt: (v) => `โอกาสชนะ +${v}`, game: 'ศัตรูช้าลง' }, bolt: { th: 'สายฟ้า', e: 'gv/i_bolt', key: 'proc', v: 3, hunt: (v) => `สกิลทำงาน +${v}%`, game: 'มีโอกาสผ่าซ้ำ' },
  light: { th: 'แสง', e: 'gv/i_light', key: 'xp', v: 3, hunt: (v) => `EXP การล่า +${v}%`, game: 'ล้มศัตรูแล้วฟื้นชีวิต' }, wind: { th: 'ลม', e: 'gv/i_wind', key: 'mat', v: 2, hunt: (v) => `วัสดุดรอป +${v}%`, game: 'เคลื่อนไหวไวขึ้น' },
}
export const WPN_COST = { ore: 5, steel: 3, rune: 1 }, WPN_MAX = 12, ENCH = [0, 0, 3, 5, 8, 12] /* dust to reach a level */, POLISH = [2, 4, 6] /* scales */
export const QUAL = { C: 1, D: 1, B: 2, A: 3, S: 4 }, QUAL_TH = ['', 'พอใช้', 'ดี', 'ชั้นเลิศ', 'ชิ้นเอก']
/** how much stronger it makes a run */
export const wpnPow = (w) => (w ? 0.04 * w.q + 0.03 * (w.pol || 0) : 0)
export const enchVal = (w) => (w ? Math.round((ELEMENTS[w.el].v * w.lv) / 5 * 10) / 10 : 0)
/** the second rune slot (paid with boss marks): the whole element in the games, half of it in the hunt */
export const SLOT_COST = { mark: 6, rune: 1 }, ench2Val = (w) => (w?.el2 ? Math.round((ELEMENTS[w.el2].v * w.lv) / 10 * 10) / 10 : 0)
/** any potion he likes, brewed from fish scales */
export const BREW_COST = { scale: 4, oil: 1 }

/* ---------- finishing moves of the brawl ---------- */
export const MOVES = {
  slash: { th: 'Sky Splitter', d: 'ฟันทีเดียวแรงมาก', cost: null }, flurry: { th: 'Storm Flurry', d: 'ตีรัว 12 ที คอมโบพุ่ง', cost: { mark: 4 } }, drain: { th: 'Soul Drain', d: 'แรงน้อยกว่า แต่ฟื้นพลัง 35', cost: { mark: 6 } },
  freeze: { th: 'Time Stop', d: 'คู่ต่อสู้ค้าง ตีฟรีเกือบ 4 วินาที', cost: { mark: 8 } }, burn: { th: 'Inferno', d: 'เผาต่อเนื่อง 8 วินาที', cost: { mark: 10 } }, mirror: { th: 'Mirror Image', d: 'หลบให้เอง 4 ท่าถัดไป', cost: { mark: 12 } },
}

/* ---------- tools: what he takes along; the first of each game is free ---------- */
const tool = (id, th, d, boons = {}, kit = {}, cost = null) => ({ id, th, d, boons, kit, cost })
export const TOOLS = {
  pot: [tool('clay', 'หม้อดิน', 'หม้อคู่บ้าน'), tool('brass', 'หม้อทองเหลือง', 'ลูกค้าจ่ายดี แถบคนหม้อเต็มไว', { tip: 1, spoon: 1 }, {}, { dust: 4 }), tool('iron', 'หม้อเหล็ก', 'ก้นลึก ใส่ได้มาก', { brim: 1 }, {}, { ore: 5 })],
  blade: [tool('plain', 'ค้อนช่าง', 'ค้อนธรรมดา'), tool('light', 'ค้อนเบา', 'ช่องทองกว้าง ตีแม่นขึ้น', { zone: 1 }, {}, { oil: 4 }), tool('heavy', 'ค้อนหนัก', 'คมเริ่มต้นสูง เหล็กร้าวยาก', { edge: 1, cool: 1 }, {}, { ore: 6 })],
  fort: [tool('mayor', 'เจ้าเมือง', 'ไม่มีถนัดพิเศษ'), tool('mage', 'จอมเวทดาวตก', 'ดาวตกชาร์จไวและแรง', { star: 1 }, {}, { rune: 2 }), tool('smith', 'นายช่าง', 'อัปเกรดและรวมป้อมคุ้มขึ้น เหรียญดี', { twin: 1, coin: 1 }, {}, { steel: 5 })],
  fling: [tool('flag', 'ธงทีม', 'ไม่มีถนัดพิเศษ'), tool('wall', 'ธงกำแพง', 'ชิ่งกำแพงแล้วแรงขึ้น', { wall: 1 }, {}, { mark: 3 }), tool('pals', 'ธงเพื่อนซี้', 'ท่าของเพื่อนแรงขึ้น', { friend: 1 }, {}, { core: 5 })],
  ride: [tool('wood', 'รถไม้', 'รถคู่ใจ ขับง่าย'), tool('light', 'รถเบา', 'ดริฟต์ชาร์จไว ลงพื้นนุ่ม แต่เร็วสุดน้อยลงนิดหน่อย', { drift: 1, spring: 1 }, { pow: -0.06 }, { steel: 4 }), tool('star', 'รถดาวตก', 'แต่งด้วยฝุ่นดาว เทอร์โบอยู่นานขึ้น ดูดเหรียญ', { flame: 1, magnet: 1 }, {}, { dust: 6 }), tool('cargo', 'รถเกราะ', 'เริ่มแข่งพร้อมโล่ 2 ชั้น แต่เร็วสุดน้อยลง', {}, { life: 2, pow: -0.08 }, { plan: 4 })],
  sky: [tool('drake', 'มังกรน้อย', 'บินคล่อง ยิงตรง'), tool('wide', 'ปีกพัด', 'ยิงกระจายตั้งแต่เริ่ม', { fan: 1 }, {}, { glass: 4 }), tool('lance', 'หัวหอก', 'กระสุนทะลุและแรง แต่หัวใจน้อยลง 1', { pierce: 1, power: 1 }, { life: -1 }, { dust: 6 })],
  pinball: [tool('steel', 'ลูกเหล็ก', 'ลูกมาตรฐาน'), tool('fire', 'ลูกไฟ', 'ชนปุ่มมอนแรงเป็นสองเท่า', { fire: 1 }, {}, { glass: 5 }), tool('gem', 'ลูกผลึก', 'คะแนนทุกอย่าง +30%', { gem: 1 }, {}, { dust: 5 }), tool('moon', 'ลูกจันทร์', 'ตกช้าลง คุมง่าย', { moon: 1 }, {}, { scale: 5 })],
  angler: [tool('bamboo', 'คันไผ่', 'คันคู่บ้าน'), tool('strong', 'คันเหล็กกล้า', 'สายทนขึ้น ปลาดิ้นแรงก็ไม่ขาดง่าย', { strong: 1 }, {}, { steel: 4 }), tool('swift', 'รอกลม', 'กรอสายไวขึ้น', { swift: 1 }, {}, { plan: 4 })],
}

/* ---------- upgrades that stay ---------- */
export const UPS = {
  tower: { th: 'Strong Towers', e: 'em_tower', d: (l) => `ทุกป้อมแรงขึ้น ${l * 5}%`, it: 'plan', cost: [2, 4, 6, 9, 12], game: 'fort', kit: (l) => ({ pow: l * 0.05 }) }, gate: { th: 'Thick Gate', e: 'fin_vault', d: (l) => `ประตูเมือง +${l * 2}`, it: 'plan', cost: [2, 3, 5, 7, 10], game: 'fort', kit: (l) => ({ life: l }) },
  sled: { th: 'Kart Frame', e: 'gv/k_gear', d: (l) => `Kart Rush: เริ่มแข่งพร้อมโล่ ${Math.ceil(l / 2)} ชั้น${l > 1 ? ` เร็วสุดเพิ่ม ${(Math.floor(l / 2) * 1.3).toFixed(1)}%` : ''}`, it: 'steel', cost: [3, 4, 6, 9], game: 'ride', kit: (l) => ({ life: Math.ceil(l / 2), pow: Math.floor(l / 2) * 0.06 }) }, wing: { th: 'Wing Armor', e: 'mat_feather', d: (l) => `ฝูงเงา: เกราะเริ่มต้น ${l} · ยิงแรงขึ้น ${l * 5}%`, it: 'dust', cost: [4, 8], game: 'sky', kit: (l) => ({ guard: l, pow: l * 0.05 }) },
  table: { th: 'Steel Flippers', e: 'it_ball', d: (l) => `Pinball: ลูกเพิ่ม ${l}`, it: 'steel', cost: [5, 10], game: 'pinball', kit: (l) => ({ life: l }) }, tank: { th: 'Bigger Tank', e: 'em_splash', d: (l) => `ทุกตู้เลี้ยงปลาเพิ่ม ${l} ตัว`, it: 'plan', cost: [6, 12] }, cross: { th: 'Second Flower Table', e: 'pl_potbud', d: () => 'ผสมดอกไม้ได้พร้อมกัน 2 คู่', it: 'plan', cost: [10] },
}
export const costText = (c) => Object.entries(c || {}).map(([k, n]) => `${ITEMS[k].th} ${n}`).join(' + ')

/* ---------- state helpers ---------- */
export const benchOf = (f) => { const b = f?.bench || {}; return { made: 0, on: null, ...b, it: b.it || {}, part: b.part || {}, pot: b.pot || {}, stars: b.stars || {}, up: b.up || {}, own: b.own || {}, use: b.use || {}, tree: b.tree || {}, team: Array.isArray(b.team) ? b.team : [], wp: b.wp || {}, got: b.got || {} } }
const put = (f, b, extra = {}) => ({ ...f, ...extra, bench: b })
export const has = (b, cost) => Object.entries(cost || {}).every(([k, n]) => (b.it[k] || 0) >= n)
const spend = (b, cost) => ({ ...b, it: { ...b.it, ...Object.fromEntries(Object.entries(cost || {}).map(([k, n]) => [k, (b.it[k] || 0) - n])) } })
export const add = (b, gain) => { const o = { ...b, it: { ...b.it }, part: { ...b.part }, pot: { ...b.pot } }; for (const [k, n] of Object.entries(gain.it || {})) o.it[k] = (o.it[k] || 0) + n; for (const [k, n] of Object.entries(gain.part || {})) o.part[k] = (o.part[k] || 0) + n; for (const [k, n] of Object.entries(gain.pot || {})) o.pot[k] = (o.pot[k] || 0) + n; return o }
const shardsUp = (f, n) => (n ? { eq: { bag: [], worn: {}, museum: {}, auto: {}, pend: 0, ...(f.eq || {}), shards: (f.eq?.shards || 0) + n } } : {})
export const giveAll = (f, gain) => put(f, add(benchOf(f), gain), shardsUp(f, gain.shards || 0))
/** gains of a run or a claim as short rows for the screen: [icon, text] */
export function gainRows(g) {
  const o = []; for (const [k, n] of Object.entries(g.it || {})) if (n) o.push([ITEMS[k].e, `${ITEMS[k].th} ${n}`]); for (const [k, n] of Object.entries(g.pot || {})) if (n) o.push([POTIONS[k].e, `${POTIONS[k].th} ${n}`])
  for (const [k, n] of Object.entries(g.part || {})) if (n) o.push(['gr_armor1', `ชิ้นส่วนชุด${MAP_BY_ID[k]?.name || ''} ${n}`]); if (g.shards) o.push(['💠', `เศษอุปกรณ์ ${g.shards}`]); return o
}

/* ---------- harvests ---------- */
export const runsMax = (habits = 0) => Math.min(RUNS.max, RUNS.base + Math.max(0, habits))
export const runsLeft = (f, day, habits = 0) => { const b = benchOf(f); return Math.max(0, runsMax(habits) - (b.day?.d === day ? b.day.n || 0 : 0)) }
/** r: { game, map, q, won, grade, brew, more } → what it gives, without touching the save */
export function harvestOf(r, rnd = Math.random) {
  const [n0, parts] = HARVEST[r.won ? r.grade : 'fail'] || HARVEST.fail, n = n0 + (r.won ? r.more || 0 : 0), it = {}, pot = {}, l = GIVES[r.game]
  for (let i = 0; i < n; i++) { const k = l[Math.floor(rnd() * l.length)]; if (k === 'potion') pot[r.brew in POTIONS ? r.brew : 'power'] = (pot[r.brew in POTIONS ? r.brew : 'power'] || 0) + 1; else it[k] = (it[k] || 0) + 1 }
  return { it, pot, part: parts && LANDS.includes(r.map) ? { [r.map]: parts } : {} }
}
/** the blades of Blade Forge that hang on the rack of the workshop: the best six, for the eye only */
export const RACK = 6, RANK = { S: 5, A: 4, B: 3, C: 2, D: 1 }
export const hang = (l, made) => [...(l || []), ...(made || []).map(({ wp, m, el, g, sharp, th, shape }) => ({ wp, m, el, g, sharp, th, ...(shape && shape !== 'even' ? { shape } : {}) }))].filter((x) => RANK[x.g]).sort((x, y) => RANK[y.g] - RANK[x.g] || y.sharp - x.sharp).slice(0, RACK)
/** the end of a run: stars for a stage, a harvest while there is one left today, and the shards of every run → { f, gain, shards, total, left, fresh } */
export function settle(f, r, { day, habits = 0, rnd = Math.random } = {}) {
  let b = benchOf(f), fresh = 0, gain = null; const left = runsLeft(f, day, habits)
  if (r.stage) { const old = starSet(f, r.game, r.map), now = { a: old.a || (r.won ? 1 : 0), b: old.b || (r.won && r.q >= STAR2 ? 1 : 0), c: old.c || (r.won && r.mission ? 1 : 0) }; fresh = now.a + now.b + now.c - (old.a || 0) - (old.b || 0) - (old.c || 0); b = { ...b, stars: { ...b.stars, [r.game]: { ...(b.stars[r.game] || {}), [r.map]: now } } } }
  if (r.made?.length) b = { ...b, rack: hang(b.rack, r.made) }
  let out = { ...f, bench: b }
  if (left > 0) { gain = harvestOf(r, rnd); b = { ...b, day: { d: day, n: (b.day?.d === day ? b.day.n || 0 : 0) + 1 } }; out = giveAll({ ...out, bench: b }, gain) }
  const shards = shardsOf(r, rnd); if (shards) out = giveAll(out, { shards })
  return { f: out, gain, shards, total: out.eq?.shards || 0, left: Math.max(0, left - (gain ? 1 : 0)), fresh }
}

/* ---------- stages and stars ---------- */
export const STAR2 = 0.78 // an A
/** the sky shooter and pinball had stars for points before: the first two of them still count */
const OLD = { sky: [15000, 60000], pinball: [40000, 150000] }
export function starSet(f, g, m) { const s = benchOf(f).stars[g]?.[m] || {}, p = OLD[g] && (f?.act?.arcade?.[g]?.maps?.[m] || 0); return p ? { a: s.a || +(p >= OLD[g][0]), b: s.b || +(p >= OLD[g][1]), c: s.c || 0 } : s }
export const starsAt = (f, g, m) => { const s = starSet(f, g, m); return (s.a || 0) + (s.b || 0) + (s.c || 0) }
export const starsIn = (f, g) => LANDS.reduce((t, m) => t + starsAt(f, g, m), 0)
export const starTier = (n) => (n >= 24 ? 3 : n >= 16 ? 2 : n >= 8 ? 1 : 0)
/** a stage opens after a star on the one before, and only on a land he may already hunt in */
export const stageWhy = (f, g, m, open = LANDS) => { const i = LANDS.indexOf(m); if (!open.includes(m)) return 'เปิดแผนที่นี้ตอนล่าก่อน'; return i > 0 && !starsAt(f, g, LANDS[i - 1]) ? `ผ่าน${MAP_BY_ID[LANDS[i - 1]].name}ก่อน` : null }
export const STAR_FX = {
  brawl: { key: 'win', v: [0.5, 1, 1.5], th: (v) => `โอกาสชนะตอนล่า +${v}` }, fling: { key: 'boss', v: [1, 2, 3], th: (v) => `ชนะหัวหน้าและบอส +${v}` }, blade: { key: 'tough', v: [1, 2, 3], th: (v) => `ชนะมอนเกราะหนา +${v}` }, fort: { key: 'magic', v: [1, 2, 3], th: (v) => `ชนะมอนสายเวท +${v}` }, sky: { key: 'fast', v: [1, 2, 3], th: (v) => `ชนะมอนสายเร็ว +${v}` },
  delve: { key: 'rare', v: [0.5, 1, 1.5], th: (v) => `ของหายาก +${v}` }, pot: { key: 'xp', v: [1, 2, 3], th: (v) => `EXP การล่า +${v}%` }, pinball: { key: 'proc', v: [1, 2, 3], th: (v) => `สกิลทำงาน +${v}%` }, angler: { key: 'mana', v: [1, 1, 2], th: (v) => `มานา +${v} ต่อวัน` }, ride: { key: 'stamina', v: [1, 1, 2], th: (v) => `พลังกาย +${v} ต่อวัน` },
}

/* ---------- the bridge to the hunt: everything through econFx and its ceiling ---------- */
export const drinkOn = (f, day) => { const d = benchOf(f).drink; return d && POTIONS[d.k] && d.to >= day ? d : null }
export function benchRaw(f, day) {
  const raw = {}, up = (k, v) => { if (v) raw[k] = Math.round(((raw[k] || 0) + v) * 100) / 100 }; if (!f?.bench && !f?.souv) return raw
  const b = benchOf(f), d = drinkOn(f, day), w = b.wp[b.on]; if (d) up(POTIONS[d.k].key, POTIONS[d.k].v); if (w) { up(ELEMENTS[w.el].key, enchVal(w)); if (w.el2) up(ELEMENTS[w.el2].key, ench2Val(w)) }
  for (const g of GAMES) { const t = starTier(starsIn(f, g)); if (t) up(STAR_FX[g].key, STAR_FX[g].v[t - 1]) }
  for (const s of souvOn(f)) up('boss', souvGold(f, s) ? 1 : 0.5)
  return raw
}

/* ---------- what he takes into a run ---------- */
const ACT_OF = { fort: ['siege'], brawl: ['boss', 'tourney'], delve: ['trail'], blade: ['craft'], pot: ['garden', 'merchant'], ride: ['board'], angler: ['fish'] }
/** ranks bought in the workshops of the activities: one percent each */
export const trackRanks = (f, g) => Math.max(0, ...(ACT_OF[g] || []).map((a) => Object.values(f.act?.progress?.[a]?.tracks || {}).reduce((t, r) => t + (r || 0), 0)))
export const toolOf = (f, g) => { const b = benchOf(f), l = TOOLS[g]; if (!l) return null; const t = l.find((x) => x.id === b.use[g]); return t && (!t.cost || b.own[`${g}:${t.id}`]) ? t : l[0] }
export const moveOf = (f) => { const b = benchOf(f); return MOVES[b.use.move] && (!MOVES[b.use.move].cost || b.own[`move:${b.use.move}`]) ? b.use.move : 'slash' }
/** pow: stronger · life: more to lose · first: gifts at the start · offer: more to choose from · calm: danger comes slower · guard · roll: crystal shards at hand */
export function kitOf(f, g, { potion = null, pet = false } = {}) {
  const b = benchOf(f), k = { pow: 0, life: 0, first: 0, offer: 0, calm: 0, guard: 0, more: 0, boons: {}, roll: b.it.glass || 0 }, mix = (o) => { for (const [a, v] of Object.entries(o || {})) k[a] = Math.round((k[a] + v) * 1000) / 1000 }
  mix({ pow: Math.min(0.25, trackRanks(f, g) * 0.01) }); for (const [id, u] of Object.entries(UPS)) if (u.game === g && b.up[id]) mix(u.kit(b.up[id]))
  const t = toolOf(f, g); if (t) { mix(t.kit); k.boons = { ...t.boons }; k.tool = t.id } for (const q of nodesOf(g, treeOf(f, g))) { mix(q.kit); for (const [a, v] of Object.entries(q.boons)) k.boons[a] = (k.boons[a] || 0) + v } if (potion && POTIONS[potion]) mix(POTIONS[potion].kit); if (pet) k.first++
  if (g === 'delve' || g === 'brawl') { const w = b.wp[b.on]; if (w) { k.wpn = { k: w.k, el: w.el, el2: w.el2 || null, name: w.name || WEAPONS[w.k].th, q: w.q }; mix({ pow: wpnPow(w) }) } if (g === 'brawl') k.move = moveOf(f) }
  return k
}

/** what he prepared before a run, in words: tool, star tree, weapon, potion and lasting upgrades (the panel beside the field) */
export function broughtOf(f, g, { potion = null } = {}) {
  const b = benchOf(f), o = [], t = toolOf(f, g), w = b.wp[b.on], l = treeOf(f, g)
  if ((g === 'delve' || g === 'brawl') && w) o.push({ e: WEAPONS[w.k].e, th: w.name || WEAPONS[w.k].th, d: `${WEAPONS[w.k].d} · ${ELEMENTS[w.el].game}` })
  if (t?.cost) o.push({ e: '🎒', th: t.th, d: t.d }); if (potion && POTIONS[potion]) o.push({ e: POTIONS[potion].e, th: POTIONS[potion].th, d: POTIONS[potion].game })
  for (const [i, br] of (TREES[g] || []).entries()) if (l[i]) o.push({ e: '⭐', th: `ผังดาว ${br.th}`, d: br.l.slice(0, l[i]).map((x) => x.d).join(' · '), lv: l[i], max: br.l.length })
  for (const [id, u] of Object.entries(UPS)) if (u.game === g && b.up[id]) o.push({ e: u.e, th: u.th, d: u.d(b.up[id]), lv: b.up[id], max: u.cost.length })
  const r = Math.min(25, trackRanks(f, g)); if (r) o.push({ e: 'em_glow', th: 'อัปเกรดกิจกรรม', d: `แรงขึ้น ${r}%` })
  return o
}

/* ---------- the star tree: stars are laid on nodes of his choice, and may be moved for nothing ---------- */
export const treeOf = (f, g) => laid(benchOf(f).tree[g], starsIn(f, g))
export function layStar(f, g, br, lv) { const b = benchOf(f), l = TREES[g] && lay(b.tree[g], starsIn(f, g), br, lv); return l ? { f: put(f, { ...b, tree: { ...b.tree, [g]: l } }) } : null }
/** who flies in the fling game and in which order; an empty list = the team of the ring */
export const TEAM_N = 4
export function setTeam(f, ids) { if (!Array.isArray(ids) || ids.length > TEAM_N || new Set(ids).size !== ids.length || ids.some((id) => typeof id !== 'string')) return null; return { f: put(f, { ...benchOf(f), team: ids }) } }

/* ---------- actions: (farm, …) → { f, … } or null ---------- */
export function buyUp(f, id) { const b = benchOf(f), u = UPS[id], l = b.up[id] || 0; if (!u || l >= u.cost.length) return null; const c = { [u.it]: u.cost[l] }; return has(b, c) ? { f: put(f, { ...spend(b, c), up: { ...b.up, [id]: l + 1 } }, id === 'tank' ? { pond: { ...(f.pond || {}), more: l + 1 } } : {}), lv: l + 1 } : null }
export function buyTool(f, g, id) { const b = benchOf(f), t = g === 'move' ? { cost: MOVES[id]?.cost } : TOOLS[g]?.find((x) => x.id === id); if (!t?.cost || b.own[`${g}:${id}`] || !has(b, t.cost)) return null; return { f: put(f, { ...spend(b, t.cost), own: { ...b.own, [`${g}:${id}`]: 1 }, use: { ...b.use, [g]: id } }) } }
export function useTool(f, g, id) { const b = benchOf(f), free = g === 'move' ? MOVES[id] && !MOVES[id].cost : TOOLS[g]?.find((x) => x.id === id && !x.cost); return free || b.own[`${g}:${id}`] ? { f: put(f, { ...b, use: { ...b.use, [g]: id } }) } : null }
/** a weapon from ore, steel and one rune; how well he hammered decides how good it is */
export function forgeWeapon(f, { k, el, grade = 'C', name = '' }) {
  const b = benchOf(f); if (!WEAPONS[k] || !ELEMENTS[el] || !has(b, WPN_COST) || Object.keys(b.wp).length >= WPN_MAX) return null
  const u = newUid(), w = { k, el, q: QUAL[grade] || 1, lv: 1, pol: 0, name: String(name).trim().slice(0, 18), at: Date.now() }; return { f: put(f, { ...spend(b, WPN_COST), wp: { ...b.wp, [u]: w }, on: b.on && b.wp[b.on] ? b.on : u }), u, w }
}
export function wearWeapon(f, u) { const b = benchOf(f); return b.wp[u] ? { f: put(f, { ...b, on: b.on === u ? null : u }) } : null }
export function meltWeapon(f, u) { const b = benchOf(f), w = b.wp[u]; if (!w || b.on === u) return null; const wp = { ...b.wp }; delete wp[u]; const gain = { it: { ore: 2, steel: 1 + (w.q > 2 ? 1 : 0), dust: Math.floor(ENCH.slice(2, w.lv + 1).reduce((a, x) => a + x, 0) / 2) } }; return { f: put(f, add({ ...b, wp }, gain)), gain } }
export function enchant(f, u) { const b = benchOf(f), w = b.wp[u]; if (!w || w.lv >= 5) return null; const c = { dust: ENCH[w.lv + 1] }; return has(b, c) ? { f: put(f, { ...spend(b, c), wp: { ...b.wp, [u]: { ...w, lv: w.lv + 1 } } }), lv: w.lv + 1 } : null }
export function polish(f, u) { const b = benchOf(f), w = b.wp[u], n = w?.pol || 0; if (!w || n >= POLISH.length) return null; const c = { scale: POLISH[n] }; return has(b, c) ? { f: put(f, { ...spend(b, c), wp: { ...b.wp, [u]: { ...w, pol: n + 1 } } }) } : null }
export function rerune(f, u, el) { const b = benchOf(f), w = b.wp[u]; if (!w || !ELEMENTS[el] || w.el === el || w.el2 === el || !has(b, { rune: 1 })) return null; return { f: put(f, { ...spend(b, { rune: 1 }), wp: { ...b.wp, [u]: { ...w, el } } }) } }
export function secondRune(f, u, el) { const b = benchOf(f), w = b.wp[u], c = w?.el2 ? { rune: 1 } : SLOT_COST; if (!w || !ELEMENTS[el] || w.el === el || w.el2 === el || !has(b, c)) return null; return { f: put(f, { ...spend(b, c), wp: { ...b.wp, [u]: { ...w, el2: el } } }) } }
export function brew(f, k) { const b = benchOf(f); if (!POTIONS[k] || !has(b, BREW_COST)) return null; const n = spend(b, BREW_COST); return { f: put(f, { ...n, pot: { ...n.pot, [k]: (n.pot[k] || 0) + 1 } }) } }
/** spare things never lie about: SWAP of one kind for one of another, or a heap of one kind for gear parts and a shard */
export const SWAP = 3, HEAP = { n: 10, parts: 2, shards: 1 }
export function swap(f, from, to) { const b = benchOf(f); if (from === to || !ITEMS[from] || !ITEMS[to] || !has(b, { [from]: SWAP })) return null; const gain = { it: { [to]: 1 } }; return { f: put(f, add(spend(b, { [from]: SWAP }), gain)), gain } }
export function heap(f, from, map) { const b = benchOf(f); if (!ITEMS[from] || !LANDS.includes(map) || !has(b, { [from]: HEAP.n })) return null; const gain = { part: { [map]: HEAP.parts }, shards: HEAP.shards }; return { f: giveAll(put(f, spend(b, { [from]: HEAP.n })), gain), gain } }
export function renameWeapon(f, u, name) { const b = benchOf(f), w = b.wp[u]; return w ? { f: put(f, { ...b, wp: { ...b.wp, [u]: { ...w, name: String(name).trim().slice(0, 18) } } }) } : null }
/** one potion works until midnight; brewed with a crossed flower it works tomorrow too */
export function drink(f, k, day, next, flower = null) {
  const b = benchOf(f); if (!POTIONS[k] || !(b.pot[k] > 0) || drinkOn(f, day)) return null
  let g = b.got; if (flower) { if (flowersLeft(f, flower) < 1) return null; g = { ...g, [`fl:${flower}`]: (g[`fl:${flower}`] || 0) + 1 } }
  return { f: put(f, { ...b, got: g, pot: { ...b.pot, [k]: b.pot[k] - 1 }, drink: { k, to: flower ? next : day } }) }
}
export const flowersLeft = (f, k) => Math.max(0, (f.herb?.flowers?.[k]?.n || 0) - (benchOf(f).got[`fl:${k}`] || 0))
export function usePotion(f, k) { const b = benchOf(f); return POTIONS[k] && b.pot[k] > 0 ? { f: put(f, { ...b, pot: { ...b.pot, [k]: b.pot[k] - 1 } }) } : null }
export function useItem(f, k, n = 1) { const b = benchOf(f); return has(b, { [k]: n }) ? { f: put(f, spend(b, { [k]: n })) } : null }

/* ---------- gear from parts ---------- */
export const GEAR_PARTS = 20, GEAR_PITY = 10
export const gearFiat = (map) => 100 * (MAP_BY_ID[map]?.tier || 1)
/** how the rarity rolls by the grade of the hammering: a plain drop, twice the chance above Common, at least Rare; every tenth at least Epic */
export function gearOdds(grade, tenth) { let w = RARITY.slice(0, 4).map((r) => r.drop); if (grade === 'A') w = [100 - 2 * (w[1] + w[2] + w[3]), 2 * w[1], 2 * w[2], 2 * w[3]]; if (grade === 'S') w = [0, w[1], w[2], w[3]]; if (tenth) w = [0, 0, w[2], w[3]]; const t = w.reduce((a, x) => a + x, 0); return w.map((x) => (x / t) * 100) }
export function makeGear(f, { map, kind, grade = 'C' }, { bagMax = 60, rnd = Math.random } = {}) {
  const b = benchOf(f), base = EQ_ITEMS.find((x) => x.map === map && x.kind === kind); if (!base || (b.part[map] || 0) < GEAR_PARTS || (f.eq?.bag || []).length >= bagMax) return null
  const made = (b.made || 0) + 1, W = gearOdds(grade, made % GEAR_PITY === 0); let x = rnd() * 100, r = 3; for (let i = 0; i < 4; i++) { if (x < W[i]) { r = i; break } x -= W[i] }
  const it = { u: newUid(), b: base.id, r, o: [], at: new Date().toISOString(), hand: 1 }, eq = { bag: [], worn: {}, shards: 0, museum: {}, auto: {}, pend: 0, ...(f.eq || {}) }
  return { f: { ...f, bench: { ...b, made, part: { ...b.part, [map]: b.part[map] - GEAR_PARTS } }, eq: { ...eq, bag: [...eq.bag, it], found: (eq.found || 0) + 1, seen: { ...(eq.seen || {}), [base.id]: Math.max(eq.seen?.[base.id] ?? -1, r) } } }, it }
}

/* ---------- things that used to give nothing ---------- */
export const NM_PARTS = 10, TROPHY_SHARDS = 2, CHASE = { shards: 5, parts: 5 }, RECORD_SHARDS = 1
/** what waits to be taken: weekly stars, nightmare stars, game trophies · trophies = ids of the game trophies he has */
export function claimsOf(f, { trophies = [], nightmare = {} } = {}) {
  const b = benchOf(f), o = [], stars = (f.act?.chase?.stars || 0) - (b.got.chase || 0), nm = LANDS.map((m) => [m, (nightmare[m] || 0) - (b.got[`nm:${m}`] || 0)]).filter(([, n]) => n > 0), tr = trophies.filter((id) => !b.got[`tr:${id}`])
  if (stars > 0) o.push({ id: 'chase', th: `ดาวสถิติประจำสัปดาห์ ${stars} ดวง`, need: 'map', gain: (map) => ({ shards: CHASE.shards * stars, part: { [map]: CHASE.parts * stars } }), mark: { chase: b.got.chase ? b.got.chase + stars : stars } })
  if (nm.length) o.push({ id: 'nm', th: `ดาวฝันร้าย ${nm.reduce((t, [, n]) => t + n, 0)} ดวง`, gain: () => ({ part: Object.fromEntries(nm.map(([m, n]) => [m, n * NM_PARTS])) }), mark: Object.fromEntries(nm.map(([m]) => [`nm:${m}`, nightmare[m]])) })
  if (tr.length) o.push({ id: 'trophy', th: `ถ้วยรางวัลเกม ${tr.length} ใบ`, gain: () => ({ shards: tr.length * TROPHY_SHARDS }), mark: Object.fromEntries(tr.map((id) => [`tr:${id}`, 1])) })
  return o
}
export function claim(f, ctx, id, map = 'meadow') { const c = claimsOf(f, ctx).find((x) => x.id === id); if (!c || (c.need === 'map' && !LANDS.includes(map))) return null; const gain = c.gain(map), b = benchOf(f); return { f: giveAll(put(f, { ...b, got: { ...b.got, ...c.mark } }), gain), gain } }
/** a new personal best gives a shard, once a day */
export function recordGift(f, day) { const b = benchOf(f); return b.got.rec === day ? null : { f: giveAll(put(f, { ...b, got: { ...b.got, rec: day } }), { shards: RECORD_SHARDS }), gain: { shards: RECORD_SHARDS } } }

/* ---------- pets and raised monsters ---------- */
export const JOY = [[100, 1.4], [30, 1.35], [7, 1.3], [0, 1.25]]
/** how much a full heart bar is worth after so many full days */
export const joyMul = (n = 0) => JOY.find(([d]) => n >= d)[1]
export const joyNext = (n = 0) => { const l = JOY.filter(([d]) => d > n).at(-1); return l ? { days: l[0] - n, mul: l[1] } : null }
export const PET_GIFTS = Object.keys(ITEMS)
export const AWAKE = [3, 5, 8, 12, 16], AWAKE_PCT = 0.05
export const awakeCost = (lv, hearts = 0) => (lv >= AWAKE.length ? null : Math.ceil(AWAKE[lv] * (hearts >= 5 ? 0.75 : 1)))
export const OIL_XP = 160, OIL_BOND = 4
