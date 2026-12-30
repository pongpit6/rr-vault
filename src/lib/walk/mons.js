/**
 * What the monsters of the walking hunt do in a fight (owner 30 Dec 2026: turn by turn, deep, on the systems that exist).
 * Every move is announced one turn ahead. A move: m damage (1 = a plain hit), t 'p' steel or 'm' magic, all = everybody, n hits, slow = comes later (share of a turn),
 * say = what the badge tells. `when` may refuse a move. Personalities, weak sides and shields come from MON_STATS (lib/combatStats.js).
 */
import { MON_BY_ID } from '../farmData'
import { MON_ARCH } from '../combatStats'
const hit = (say, x = {}) => ({ k: 'hit', say, m: 1, t: 'p', w: 3, ...x })
/** by personality: for every monster that has no list of its own (later lands) */
export const BY_ARCH = {
  B: [hit('โจมตี'), hit('ฟาดแรง', { m: 1.7, slow: 0.35, w: 1, big: 1 })],
  S: [hit('โจมตี'), hit('โจมตีสองครั้ง', { m: 0.62, n: 2, w: 2 })],
  R: [hit('โจมตี', { m: 1.15 }), hit('ทุ่มสุดแรง', { m: 2, slow: 0.4, w: 2, big: 1 })],
  T: [hit('กระแทก'), { k: 'guard', say: 'ตั้งรับ', w: 2 }],
  C: [hit('ร่ายเวท', { t: 'm', m: 1.1 }), hit('เวทใส่ทุกคน', { t: 'm', m: 0.62, all: 1, w: 2 })],
  P: [hit('ดูดพลัง', { t: 'm', m: 0.9, drain: 0.8 }), hit('เวทเย็น', { t: 'm', late: 0.3, m: 0.8, w: 2 })],
  X: [hit('พ่นพิษ', { t: 'm', m: 0.75, poison: 1 }), hit('โจมตี')],
  E: [hit('โจมตีลอบ', { weakest: 1 }), { k: 'mana', say: 'แย่งมานา 1', take: 1, w: 1 }],
  G: [hit('ทุบ', { m: 1.8, slow: 0.4, big: 1 }), { k: 'guard', say: 'ตั้งรับ', w: 1 }],
  H: [hit('ชน', { m: 1.1 }), hit('พุ่งชน', { m: 1.8, slow: 0.35, w: 1, big: 1 })],
}
/** sig = the move that is only his · frail = undone when his shield breaks · want = whom he looks for · keep = he holds what he took until his shield breaks */
export const MOVES = {
  // a second wolf bites the one the first has chosen
  wolf: [hit('กัด', { w: 2 }), hit('ขย้ำประสาน', { k: 'pack', m: 1.5, w: 4, sig: 1, when: (S, u) => S.units.some((o) => o.mon === 'wolf' && o.id !== u.id && o.hp > 0) })],
  spider: [hit('เขี้ยวพิษ', { m: 0.75, poison: 1, w: 3 }), hit('ใยมรณะ', { m: 0.55, late: 0.4, want: 'poison', w: 3, sig: 1 })],
  treant: [hit('ฟาดกิ่ง', { m: 1.9, slow: 0.4, big: 1, w: 3 }), { k: 'bark', say: 'เปลือกสะท้อน', w: 3, sig: 1 }],
  owlbear: [hit('ตะปบ', { m: 1.2 }), hit('คลั่งเลือด ตีสามครั้ง', { m: 0.72, n: 3, slow: 0.3, big: 1, w: 6, sig: 1, when: (S, u) => u.hp < u.max * 0.5 })],
  goblin: [hit('แทงลอบ', { weakest: 1, w: 2 }), { k: 'steal', say: 'มือไว ฉกแล้วเตรียมเผ่น', w: 3, sig: 1, when: (S, u) => !u.bagged && u.acts > 0 }, { k: 'flee', say: 'กำลังจะหนีไปกับของ', w: 99, slow: 0.3, when: (S, u) => u.bagged }],
  fox_fire: [hit('ลูกไฟ', { t: 'm', m: 1.1 }), hit('ไฟล้อมวง', { t: 'm', m: 0.6, all: 1, w: 2 }), { k: 'bomb', say: 'ไฟล่อหลอก', x: 2.1, w: 3, sig: 1, when: (S) => !S.units.some((q) => q.bomb) }],
  beetle: [hit('ชนด้วยเขา', { m: 1.8, slow: 0.35, big: 1, w: 3 }), hit('หนีบ'), { k: 'horn', say: 'ตั้งเขารับ', w: 3, sig: 1, when: (S, u) => !u.horn }],
  bat: [hit('ดูดเลือดดำ', { m: 0.85, drain: 1, w: 4, sig: 1 }), hit('โฉบสองครั้ง', { m: 0.55, n: 2, w: 2 })],
  deer: [hit('ขวิด', { m: 1.1 }), { k: 'rush', say: 'เสียงนำฝูง', w: 3, sig: 1, frail: 1, when: (S, u) => S.units.some((o) => o.side === 'foe' && o.id !== u.id && o.hp > 0) }],
  mushroom_p: [hit('พ่นสปอร์ใส่ทุกคน', { t: 'm', m: 0.35, all: 1, poison: 1, w: 3 }), hit('กระแทกหมวก')],
  monkey: [hit('ขว้างผลไม้', { w: 4 }), { k: 'copy', say: 'เลียนแบบ', w: 3, sig: 1, when: (S, u) => !!u.lastT && !u.ape }, { k: 'mana', say: 'แย่งมานา 1', take: 1, w: 1 }],
  raccoon: [hit('ข่วน', { w: 3 }), { k: 'mana', say: 'ซ่อนมานา 2', take: 2, keep: 1, w: 3, sig: 1, when: (S, u) => !u.loot && S.mana > 0 }],
  pixie: [hit('ผงหลับ ทำให้ช้า', { t: 'm', m: 0.5, late: 0.4 }), { k: 'mend', say: 'สายใยชีวิต', v: 0.25, w: 5, sig: 1, frail: 1, when: (S) => S.units.some((o) => o.side === 'foe' && o.hp > 0 && o.hp < o.max * 0.65) }],
  // the elite: names a victim for his men, strikes from the dark, calls one of them once
  bandit: [hit('ลอบแทง', { m: 1.5, weakest: 1, w: 3 }), hit('กวาดมีดใส่ทุกคน', { m: 0.7, all: 1, w: 2 }), { k: 'name', say: 'ชี้เป้าสังหาร', w: 4, sig: 1, when: (S) => !S.victim && S.units.some((o) => o.helper && o.hp > 0) }, { k: 'guard', say: 'หลบในควัน', w: 1, when: (S, u) => u.acts > 1 }, { k: 'call', say: 'เป่าปากเรียกลูกน้อง', call: ['goblin'], w: 99, once: 1, when: (S, u) => u.hp < u.max * 0.7 }],
  // the boss: roots, one great blow, leaves for all; under 60% he takes root, steel no longer bites, and stumps help him heal
  ent: [hit('รากรัด ทำให้ช้า', { m: 0.8, late: 0.45, w: 2 }), hit('กิ่งยักษ์ฟาด', { m: 2.4, slow: 0.45, big: 1, w: 2 }), hit('พายุใบไม้ใส่ทุกคน', { t: 'm', m: 0.72, all: 1, w: 2 }), { k: 'root', say: 'รากหัวใจป่า', w: 99, once: 1, sig: 1, when: (S, u) => u.hp < u.max * 0.6 }, { k: 'call', say: 'ปลุกตอไม้ขึ้นมา', call: ['treant', 'treant'], w: 99, once: 1, when: (S, u) => u.hp < u.max * 0.5 }],
}
/** what a monster does without a move of its own: the mushroom bursts when it falls with a shield left */
export const PASSIVE = { mushroom_p: 'spore' }
/** how a monster chooses whom it hits, see points() in fight.js */
export const BRAINS = {
  beast: { th: 'สัตว์ร้าย', txt: 'กัดคนที่ตีมันล่าสุด' }, pack: { th: 'ฝูง', txt: 'รุมเป้าเดียวกัน' }, sly: { th: 'เจ้าเล่ห์', txt: 'เล็งคนเจ็บและคนที่เพิ่งรักษา' }, chief: { th: 'ผู้บัญชาการ', txt: 'เล็งคนที่ทุบโล่และคนที่ใช้ท่าซ้ำ' },
}
const BRAIN = { wolf: 'pack', deer: 'pack', bat: 'beast', monkey: 'sly', raccoon: 'sly', goblin: 'sly', fox_fire: 'sly', spider: 'sly', pixie: 'pack', mushroom_p: 'beast', bandit: 'chief', ent: 'chief' }, BY = { B: 'beast', S: 'pack', R: 'beast', T: 'beast', C: 'sly', P: 'pack', X: 'sly', E: 'sly', G: 'beast', H: 'pack' }
export const brainOf = (id) => BRAIN[id] || (MON_BY_ID[id]?.kind === 'boss' ? 'chief' : BY[MON_ARCH[id]] || 'beast')
/** how to answer the move that is only his */
export const TIPS = {
  wolf: 'ขย้ำประสาน: ตัวที่สองกัดคนเดิมแรงขึ้น ให้ฮีโร่ยืนขวาง', spider: 'ใยมรณะ: คนติดพิษโดนแล้วช้ามาก ล้างพิษก่อน', treant: 'เปลือกสะท้อน: ตีด้วยดาบหรือธนูแล้วเจ็บเอง ใช้เวทแทน', owlbear: 'HP ต่ำกว่าครึ่งแล้วคลั่ง เก็บท่าทุบโล่ไว้',
  goblin: 'มือไว: ฉกแล้วหนีเทิร์นหน้า รีบล้มหรือใช้ศรตัดบท', fox_fire: 'ไฟล่อหลอก: ระเบิดหลังเราเล่น 3 ครั้ง ใช้น้ำแข็งดับ ล้าง หรือป้องกัน', beetle: 'ตั้งเขารับ: ทีแรกแทบไม่เข้า เปิดด้วยโจมตีธรรมดา', bat: 'ดูดเลือดดำ: ฟื้นเท่าที่ทำเราเจ็บ ใส่เกราะไว้มันจะไม่ฟื้น',
  deer: 'เสียงนำฝูง: เร่งเพื่อนทั้งฝูง ทุบโล่ก่อนมันร้อง', mushroom_p: 'สปอร์แตก: ล้มตอนยังมีโล่จะพ่นพิษทั้งทีม ทุบโล่ก่อน', monkey: 'เลียนแบบ: ต้านดาบหรือเวทแบบที่โดนล่าสุด สลับแบบตี', raccoon: 'ซ่อนมานา: ทุบโล่แตกแล้วได้คืน', pixie: 'สายใยชีวิต: รักษาเพื่อน 25% ทุบโล่ให้แตกหรือใช้ศรตัดบท',
  bandit: 'ชี้เป้าสังหาร: ลูกน้องตีคนนั้นแรงขึ้น 40% รับแทนหรือล้มลูกน้องก่อน', ent: 'รากหัวใจป่า: ดาบเข้าน้อยและฟื้นตัว ใช้ไฟ ล้มตอไม้ หรือทุบโล่ให้แตก',
}
export const movesOf = (id) => MOVES[id]
