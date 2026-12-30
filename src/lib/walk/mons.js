/**
 * What the monsters of the walking hunt do in a fight (owner 30 Dec 2026: turn by turn, deep, on the systems that exist).
 * Every move is announced one turn ahead. A move: m damage (1 = a plain hit), t 'p' steel or 'm' magic, all = everybody, n hits, slow = comes later (share of a turn),
 * say = what the badge tells. `when` may refuse a move. Personalities, weak sides and shields come from MON_STATS (lib/combatStats.js).
 */
const hit = (say, x = {}) => ({ k: 'hit', say, m: 1, t: 'p', w: 3, ...x })
/** by personality: for every monster that has no list of its own (later lands) */
export const BY_ARCH = {
  B: [hit('โจมตี'), hit('ฟาดแรง', { m: 1.7, slow: 0.35, w: 1, big: 1 })],
  S: [hit('โจมตี'), hit('โจมตีสองครั้ง', { m: 0.62, n: 2, w: 2 })],
  R: [hit('โจมตี', { m: 1.15 }), hit('ทุ่มสุดแรง', { m: 2, slow: 0.4, w: 2, big: 1 })],
  T: [hit('กระแทก'), { k: 'guard', say: 'ตั้งรับ', w: 2 }],
  C: [hit('ร่ายเวท', { t: 'm', m: 1.1 }), hit('เวทใส่ทุกคน', { t: 'm', m: 0.62, all: 1, w: 2 })],
  P: [hit('ดูดพลัง', { t: 'm', m: 0.9, drain: 1 }), hit('เวทเย็น', { t: 'm', late: 0.3, m: 0.8, w: 2 })],
  X: [hit('พ่นพิษ', { t: 'm', m: 0.75, poison: 1 }), hit('โจมตี')],
  E: [hit('โจมตีลอบ', { weakest: 1 }), { k: 'mana', say: 'แย่งมานา 1', take: 1, w: 1 }],
  G: [hit('ทุบ', { m: 1.8, slow: 0.4, big: 1 }), { k: 'guard', say: 'ตั้งรับ', w: 1 }],
  H: [hit('ชน', { m: 1.1 }), hit('พุ่งชน', { m: 1.8, slow: 0.35, w: 1, big: 1 })],
}
export const MOVES = {
  // a second wolf goes for the one the first has chosen
  wolf: [hit('กัด', { w: 2 }), hit('รุมเป้าเดียวกัน', { k: 'pack', m: 1.4, w: 4, when: (S, u) => S.units.some((o) => o.mon === 'wolf' && o.id !== u.id && o.hp > 0) })],
  spider: [hit('พ่นใย ทำให้ช้า', { m: 0.5, late: 0.5, w: 2 }), hit('เขี้ยวพิษ', { m: 0.7, poison: 1, w: 3 })],
  treant: [hit('ฟาดกิ่ง', { m: 1.9, slow: 0.4, big: 1, w: 3 }), { k: 'guard', say: 'แข็งเป็นตอไม้', w: 1 }],
  owlbear: [hit('ตะปบ', { m: 1.2 }), hit('คลั่ง ตีสองครั้ง', { m: 0.85, n: 2, w: 5, when: (S, u) => u.hp < u.max * 0.5 })],
  goblin: [hit('แทงลอบ', { weakest: 1, w: 2 }), { k: 'steal', say: 'ฉกของแล้วเตรียมเผ่น', w: 3, when: (S, u) => !u.bagged && u.acts > 0 }, { k: 'flee', say: 'กำลังจะหนีไปกับของ', w: 99, slow: 0.3, when: (S, u) => u.bagged }],
  fox_fire: [hit('ลูกไฟหลอก', { t: 'm', m: 1.1 }), hit('ไฟล้อมวง', { t: 'm', m: 0.6, all: 1, w: 2 })],
  beetle: [hit('ชนด้วยเขา', { m: 1.8, slow: 0.35, big: 1, w: 2 }), hit('หนีบ'), { k: 'guard', say: 'หุบปีกแข็ง', w: 1 }],
  bat: [hit('ดูดเลือด', { m: 0.8, drain: 1 }), hit('โฉบสองครั้ง', { m: 0.55, n: 2, w: 2 })],
  deer: [hit('ขวิด', { m: 1.1 }), { k: 'rush', say: 'ร้องเร่งทั้งฝูง', w: 2, when: (S, u) => S.units.some((o) => o.side === 'foe' && o.id !== u.id && o.hp > 0) }],
  mushroom_p: [hit('พ่นสปอร์ใส่ทุกคน', { t: 'm', m: 0.35, all: 1, poison: 1, w: 3 }), hit('กระแทกหมวก')],
  monkey: [hit('ขว้างผลไม้'), { k: 'mana', say: 'แย่งมานา 1', take: 1, w: 2 }],
  raccoon: [hit('ข่วน'), { k: 'mana', say: 'แย่งมานา 2', take: 2, w: 1 }],
  pixie: [hit('ผงหลับ ทำให้ช้า', { t: 'm', m: 0.5, late: 0.45 }), { k: 'mend', say: 'รักษาเพื่อน', v: 0.22, w: 4, when: (S) => S.units.some((o) => o.side === 'foe' && o.hp > 0 && o.hp < o.max * 0.6) }],
  // the elite: strikes from the dark, calls one of his men once
  bandit: [hit('ลอบแทงคนที่เจ็บสุด', { m: 1.5, weakest: 1, w: 3 }), hit('กวาดมีดใส่ทุกคน', { m: 0.7, all: 1, w: 2 }), { k: 'guard', say: 'หลบในควัน', w: 1, when: (S, u) => u.acts > 1 }, { k: 'call', say: 'เป่าปากเรียกลูกน้อง', call: ['goblin'], w: 99, once: 1, when: (S, u) => u.hp < u.max * 0.55 }],
  // the boss: roots, one great blow, leaves for all; under 60% he takes root and steel no longer bites
  ent: [hit('รากรัด ทำให้ช้า', { m: 0.8, late: 0.6, w: 2 }), hit('กิ่งยักษ์ฟาด', { m: 2.4, slow: 0.45, big: 1, w: 2 }), hit('พายุใบไม้ใส่ทุกคน', { t: 'm', m: 0.72, all: 1, w: 2 }), { k: 'root', say: 'หยั่งรากลงดิน', w: 99, once: 1, when: (S, u) => u.hp < u.max * 0.6 }, { k: 'call', say: 'ปลุกตอไม้ขึ้นมา', call: ['treant', 'treant'], w: 99, once: 1, when: (S, u) => u.hp < u.max * 0.35 }],
}
export const movesOf = (id) => MOVES[id]
