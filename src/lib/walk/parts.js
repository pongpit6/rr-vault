/** Move numbers are the original indices in MOVES, including after a phase change.
 * First part protects the party, second shortens the fight. The last pair locates the piece on the unflipped sprite (128 square). */
export const SHARE = { elite: 0.17, boss: 0.13 }, BODY = 0.65, LIT = 1.5, EXPOSE = 1.3, PEEL = 3, SOFT = 1.25, BARE = 1.05
export const FX = {}, PIECES = {}
const pair = (mon, ...rows) => rows.map(([id, th, moves, say, txt, x, y], i) => {
  const fx = mon + ':' + id
  const cracksShield = !!i && ['wing', 'plate', 'tail', 'smoke', 'helm', 'mask'].includes(id)
  FX[fx] = txt + (cracksShield ? ' โล่แตกด้วย' : '')
  PIECES[fx] = { mon, id, th, moves, say, x, y, fast: !!i, cracksShield }
  return [id, th, fx]
})
export const PARTS = {
  scarecrow: pair('scarecrow',
    ['pitch', 'คราดฟาง', [1], 'ฟางบาด', 'คราดหักแล้ว หุ่นจะใช้ท่าฟางบาดใส่คนเดียวแทนการซัดตะปูใส่ทั้งทีม', 110, 43],
    ['pole', 'เสาค้ำ', [3], 'ฟางสะบัด', 'ยังเรียกอีกา แต่เร่งฝูงไม่ได้', 61, 109]),
  king_slime: pair('king_slime',
    ['crown', 'มงกุฎ', [0, 3, 4], 'เมือกสะดุด', 'ลูกไม่มีโล่ บอสไม่ฟื้น HP หักทันได้มานาเพิ่มอีก 1', 64, 36],
    ['jelly', 'ผิววุ้น', [1, 5], 'หยดวุ้น', `ตีตัวแรงขึ้น ${(SOFT - 1) * 100}% อีก ${PEEL} ครั้ง จากนั้นแรงขึ้น ${Math.round((BARE - 1) * 100)}%`, 102, 85]),
  bandit: pair('bandit',
    ['knife', 'มีดคู่', [1, 2], 'ด้ามมีดเคาะ', 'กวาดมีดไม่ได้ ชี้เป้าให้ลูกน้องไม่ได้', 108, 63],
    ['boot', 'รองเท้าเบา', [0, 3], 'เตะฝุ่น', 'ลอบแทงและหลบในควันไม่ได้', 45, 105]),
  ent: pair('ent',
    ['branch', 'แขนกิ่งไม้', [1, 2], 'ใบไม้ร่วง', 'กิ่งยักษ์กับพายุเหลือใบไม้ใส่คนเดียว', 23, 90],
    ['bark', 'เปลือกไม้', [3], 'รากแห้ง', 'ยังหยั่งราก แต่ไม่ฟื้น HP และไม่ต้านดาบ', 64, 84]),
  iron_golem: pair('iron_golem',
    ['fist', 'กำปั้นเหล็ก', [0, 2], 'เศษเหล็กหล่น', 'ทุบเบา กวาดทั้งทีมไม่ได้', 28, 87],
    ['plate', 'แผ่นอก', [1, 4], 'เหล็กครูด', 'ไม่สะท้อนดาบ ไม่บังเพื่อน โล่หยุดงอก', 67, 60]),
  crystal_wyrm: pair('crystal_wyrm',
    ['fang', 'เขี้ยวผลึก', [1, 2, 6], 'ไอจาง', 'พ่นไอเบา ไม่มีหนาวหรืออัดแสง', 92, 51],
    ['scale', 'เกล็ดผลึก', [4, 5], 'ผลึกร้าว', 'ไม่สะท้อนเวท สลับแล้วแพ้ทั้งดาบและเวท', 49, 27]),
  hydra_jr: pair('hydra_jr',
    ['head', 'หัวซ้าย', [0, 4], 'หัวขวาจิก', 'ไม่พ่นพิษ ไม่กวาดทั้งบึง', 43, 34],
    ['tail', 'หาง', [2, 3], 'หัวกลางเซ', 'ไม่งอกหัว ตื่นแล้วได้โล่น้อยลง', 24, 86]),
  bog_lord: pair('bog_lord',
    ['staff', 'ไม้เท้าหนอง', [1, 5], 'โคลนสาด', 'ไม่ถ่วงคิวทั้งทีม ไม่ผูกราก', 25, 93],
    ['moss', 'เกราะตะไคร่', [3, 4], 'รากเหี่ยว', 'ไม่ดูด HP รากไม่ฟื้นตัวและไม่ต้านดาบ', 69, 34]),
  pharaoh: pair('pharaoh',
    ['crook', 'คทาทอง', [1, 4], 'ทรายปลิว', 'ไม่สาปทั้งทีม ไม่ซ้ำคนต้องสาป', 42, 83],
    ['mask', 'หน้ากากทอง', [0, 2], 'เศษทองบาด', 'ไม่แย่งมานา คทาเบาลง', 58, 32]),
  sphinx: pair('sphinx',
    ['claw', 'กรงเล็บ', [0, 3, 5, 6], 'อุ้งเท้าเปล่า', 'ตบเบา ตอบปริศนาพลาดเจ็บครึ่งเดียว', 98, 111],
    ['wing', 'ปีกหิน', [1, 2, 4], 'ฝุ่นหิน', 'ไม่บังตา ไม่สลับจุดอ่อน ไม่ยึดมานา', 43, 70]),
  frost_knight: pair('frost_knight',
    ['sword', 'ดาบน้ำแข็ง', [2, 4], 'ด้ามดาบทุบ', 'ไม่ติดหนาว ดาบหนักเหลือแค่ด้าม', 57, 96],
    ['shield', 'โล่น้ำแข็ง', [0, 1], 'น้ำแข็งบิ่น', 'รับคมแรกไม่ได้ ดาบยามเบาลง', 99, 79]),
  ice_dragon: pair('ice_dragon',
    ['horn', 'เขาน้ำแข็ง', [1, 3, 5, 6], 'เกล็ดหิมะ', 'ไม่ติดหนาว ตอบพลาดเจ็บครึ่งเดียว', 73, 32],
    ['wing', 'ปีก', [2, 4], 'ลมแผ่ว', 'ไม่ถ่วงคิว ไม่เติมโล่', 27, 58]),
  efreet: pair('efreet',
    ['ring', 'กำไลไฟ', [2, 4], 'ถ่านกระเด็น', 'ไม่ลวกทั้งทีม ค้อนเพลิงเบาลง', 74, 69],
    ['smoke', 'ม่านควัน', [0, 1], 'ควันจาง', 'ไม่สะท้อนเวท ไฟจากแหวนเบาลง', 64, 108]),
  red_dragon: pair('red_dragon',
    ['horn', 'เขาเพลิง', [1, 2, 6], 'สะเก็ดไฟ', 'ไม่ลวก ไม่ลดแรง หางฟาดเบา', 69, 20],
    ['scale', 'เกล็ดแดง', [0, 4], 'เกล็ดหลุด', 'บินหนีดาบไม่ได้ กรงเล็บเบาลง', 57, 78]),
  death_knight: pair('death_knight',
    ['blade', 'ดาบมรณะ', [1, 4], 'สันดาบเคาะ', 'ไม่ลดแรง ไม่พิพากษาคนเจ็บ', 86, 98],
    ['helm', 'หมวกเกราะ', [0, 2], 'เกราะกระทบ', 'ไม่ตั้งรับ โล่หยุดงอก', 56, 25]),
  shadow_lord: pair('shadow_lord',
    ['claw', 'มือเงา', [1, 4, 6], 'เงาข่วน', 'ไม่สาป ไม่แบ่งเจ็บ คำสั่งสุดท้ายเบาลง', 48, 84],
    ['cape', 'ผ้าคลุมราตรี', [0, 2], 'เงาเลือน', 'ไม่หลบ ไม่ดูด HP ไม่สะท้อนเวท', 24, 100]),
}
export const partsOf = (mon, kind, max) => (PARTS[mon] || []).map(([id, th, fx]) => ({ id, th, fx, max: Math.round(max * SHARE[kind]), hp: Math.round(max * SHARE[kind]) }))
export const broken = (u, id) => u.parts?.some((p) => p.id === id && !p.hp)
export const lit = (u, p) => !!(p.hp && !u.halt && PIECES[p.fx].moves.includes(u.plan?.i))
export const weaker = (u, m) => {
  const p = u.parts?.find((q) => !q.hp && PIECES[q.fx].moves.includes(m.i))
  if (!p) return m
  const say = PIECES[p.fx].say
  if (m.k === 'signal') return { ...m, say: m.say + ' (เบา)', m: m.m / 2 }
  if (m.w >= 99 && m.k !== 'mend') return { ...m, say, cracked: true }
  return { i: m.i, w: m.w, once: m.once, k: 'hit', say, t: m.t || 'p', m: 0.65 }
}
