/**
 * What can be broken off the leaders and the bosses (owner 31 Dec 2026: the hunt by hand deeper). He aims at a part: the monster itself then loses a quarter less, the part loses
 * all of it. A broken part stays broken for the fight, and the monster is less for it: blow = weaker blows, leg = slower, hide = hurt more, ward = fewer shields.
 */
export const PARTS = {
  scarecrow: [['pitch', 'คราดฟาง', 'blow'], ['pole', 'เสาค้ำ', 'leg']], king_slime: [['crown', 'มงกุฎ', 'ward'], ['jelly', 'ผิววุ้น', 'hide']],
  bandit: [['knife', 'มีดคู่', 'blow'], ['boot', 'รองเท้าเบา', 'leg']], ent: [['branch', 'แขนกิ่งไม้', 'blow'], ['bark', 'เปลือกไม้', 'hide']],
  iron_golem: [['fist', 'กำปั้นเหล็ก', 'blow'], ['plate', 'แผ่นอก', 'hide']], crystal_wyrm: [['fang', 'เขี้ยวผลึก', 'blow'], ['scale', 'เกล็ดผลึก', 'ward']],
  hydra_jr: [['head', 'หัวซ้าย', 'blow'], ['tail', 'หาง', 'leg']], bog_lord: [['staff', 'ไม้เท้าหนอง', 'blow'], ['moss', 'เกราะตะไคร่', 'hide']],
  pharaoh: [['crook', 'คทาทอง', 'blow'], ['mask', 'หน้ากากทอง', 'ward']], sphinx: [['claw', 'กรงเล็บ', 'blow'], ['wing', 'ปีกหิน', 'leg']],
  frost_knight: [['sword', 'ดาบน้ำแข็ง', 'blow'], ['shield', 'โล่น้ำแข็ง', 'ward']], ice_dragon: [['horn', 'เขาน้ำแข็ง', 'blow'], ['wing', 'ปีก', 'leg']],
  efreet: [['ring', 'กำไลไฟ', 'blow'], ['smoke', 'ม่านควัน', 'hide']], red_dragon: [['horn', 'เขาเพลิง', 'blow'], ['scale', 'เกล็ดแดง', 'hide']],
  death_knight: [['blade', 'ดาบมรณะ', 'blow'], ['helm', 'หมวกเกราะ', 'ward']], shadow_lord: [['claw', 'มือเงา', 'blow'], ['cape', 'ผ้าคลุมราตรี', 'hide']],
}
export const FX = { blow: 'ตีเบาลง 18%', leg: 'ช้าลง 15%', hide: 'เจ็บเพิ่มขึ้น 12%', ward: 'โล่สูงสุดลด 2' }
/** the part has this share of the life of its owner; aimed at a part the body takes this much of the blow */
export const SHARE = { elite: 0.17, boss: 0.13 }, BODY = 0.75
export const partsOf = (mon, kind, max) => (PARTS[mon] || []).map(([id, th, fx]) => ({ id, th, fx, max: Math.round(max * SHARE[kind]), hp: Math.round(max * SHARE[kind]) }))
