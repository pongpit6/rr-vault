/**
 * Region 7, the library of mirrors (29 Dec 2026). Its play: beams of light run along the cells, mirrors stand in two
 * ways, a bookcase with a star is open as long as the star crystals it belongs to are lit; a wild one that stands in the
 * light is dazzled. The rules: lib/dg/light.js. rays: { at, d } · mirrors: [x, y, first way: 0 = /, 1 = \] ·
 * stars: [x, y] · doors: { r: [x, y, w, h], by: [stars], or: a star on the far side that opens it alone } · panes: glass in a wall, light goes through, feet do not.
 */
const maps = {
  porch: {
    th: 'ระเบียงดาวตก', w: 32, h: 20, set: 'glass', seed: 601, region: 7,
    base: 'n', walls: [[0, 0, 32, 3]], roads: [[[0, 12], [20, 12]], [[20, 0], [20, 13]]], halls: [[4, 4, 9, 7]],
    exits: [{ side: 'W', at: 12, to: 'town', x: 31.6, y: 33 }, { side: 'N', at: 20, to: 'hall', x: 15, y: 22.4 }],
    props: [['b_lib', 8.4, 8.6], ['candles', 18.8, 6], ['candles', 23.4, 6], ['candles', 5, 14.8], ['globe', 14.6, 6.4], ['bookpiles', 27.4, 6.2], ['shelf1', 28, 13]],
    nodes: [['glass', 26, 16.6], ['glass', 6.6, 17.8], ['ink', 12, 17], ['paper', 29.6, 9]], wild: [['F48', 25.4, 12.6, 3], ['F48', 10, 16, 2]], chests: [['c39', 30, 17.6]],
  },
  hall: {
    th: 'โถงหนังสือ', w: 38, h: 24, set: 'glass', seed: 607, region: 7, safe: true, music: 'town',
    base: 'w', halls: [[3, 4, 23, 16], [28, 4, 9, 16], [4, 22, 7, 2]], roads: [[[14, 24], [14, 17]], [[14, 0], [14, 6]], [[25, 12], [29, 12]], [[14, 12], [24, 12]]],
    rays: [{ at: [4, 8], d: [1, 0] }, { at: [28, 6], d: [1, 0] }], mirrors: [[21, 8, 0], [30, 6, 0], [34, 6, 1], [34, 10, 0], [30, 10, 0], [34, 15, 0], [30, 15, 1]], wing: [1, 2, 3, 4, 5, 6], stars: [[21, 15]], doors: [{ r: [7, 20, 2, 2], by: [0] }],
    exits: [{ side: 'S', at: 14, to: 'porch', x: 21, y: 3.8 }, { side: 'N', at: 14, to: 'stacks', x: 19, y: 26.4 }],
    props: [['shelf2', 5, 6.2], ['shelf2', 9, 6.2], ['shelf2', 18.4, 6.2], ['globe', 24, 6.6], ['readdesk', 9, 12.6], ['readdesk', 9, 16.4], ['armchair', 5, 18.4], ['orrery', 17.6, 11], ['bookpiles', 24, 18.6], ['candles', 12.4, 14.6], ['ladder2', 24.6, 10.6]],
    nodes: [['ink', 4.4, 14.4], ['paper', 18, 18.8], ['glass', 24.6, 15]], chests: [['c40', 9.6, 23.2]],
  },
  stacks: {
    th: 'หุบเขาชั้นหนังสือ', w: 38, h: 28, set: 'glass', seed: 613, region: 7,
    base: 'w', halls: [[12, 9, 14, 18], [2, 9, 8, 17], [28, 9, 8, 17], [6, 3, 26, 4]], roads: [[[18, 28], [18, 24]], [[18, 0], [18, 4]]], panes: [[10, 21, 2, 1], [26, 18, 2, 1]],
    rays: [{ at: [12, 24], d: [1, 0] }, { at: [3, 10], d: [0, 1] }, { at: [34, 10], d: [0, 1] }, { at: [7, 5], d: [1, 0] }], mirrors: [[20, 24, 1], [20, 12, 0], [3, 21, 0], [23, 21, 1], [34, 18, 1], [13, 5, 1]], stars: [[15, 12], [24, 12], [23, 10], [14, 18], [13, 3]],
    doors: [{ r: [10, 14, 2, 2], by: [0] }, { r: [26, 14, 2, 2], by: [1] }, { r: [18, 7, 2, 2], by: [2, 3], or: 4 }],
    exits: [{ side: 'S', at: 18, to: 'hall', x: 15, y: 2.8 }, { side: 'N', at: 18, to: 'dome', x: 16, y: 24.4, step: 64 }],
    gates: [{ id: 'g_shelf', prop: 'bookdoor', x: 19, y: 2.6, w: 3.4, h: 2, step: 64, th: 'ชั้นหนังสือ', act: 'ดูชั้นหนังสือ', say: ['ชั้นหนังสือขวางทางขึ้นหอดูดาวไว้ มีรูปดาวสลักอยู่ แต่ไม่มีลำแสงไหนส่องถึง', 'คนที่โถงหนังสือน่าจะรู้ว่าใครเป็นคนปิดมัน'] }],
    props: [['shelf2', 13.6, 10.8], ['shelf2', 17.4, 10.8], ['shelf1', 16.4, 15], ['shelf1', 16.8, 20], ['bookpiles', 24.6, 26], ['readdesk', 7, 12.4], ['shelf2', 7.6, 19], ['ladder2', 30, 11], ['shelf2', 31, 22], ['bookpiles', 30, 25], ['candles', 29, 4.4], ['candles', 30.6, 6.2]],
    nodes: [['ink', 4.6, 24.6], ['paper', 8.4, 24.8], ['glass', 29.6, 15], ['ink', 13.4, 26], ['paper', 25, 16.6]], wild: [['F49', 23, 15.6, 2], ['F48', 6, 16, 2], ['F49', 31, 14.6, 2], ['F50', 14, 22, 1, 'night'], ['F51', 24, 5.4, 1, 'boss']], chests: [['c41', 8.4, 10.8], ['c42', 34.6, 24.8]],
  },
  dome: {
    th: 'หอดูดาว', w: 32, h: 26, set: 'glass', seed: 617, region: 7,
    base: 'w', nights: [[7, 9, 18, 14], [5, 11, 22, 10]], halls: [[9, 3, 14, 4], [28, 11, 3, 6]], roads: [[[15, 26], [15, 22]], [[15, 0], [15, 4]]],
    rays: [{ at: [6, 19], d: [1, 0] }, { at: [6, 15], d: [1, 0] }, { at: [21, 5], d: [-1, 0] }], mirrors: [[12, 19, 1], [12, 12, 0], [20, 12, 0], [20, 19, 0], [25, 15, 0], [12, 5, 0]], stars: [[12, 16], [16, 12], [20, 16], [25, 19], [12, 3]], doors: [{ r: [15, 7, 2, 2], by: [0, 1, 2], or: 4 }, { r: [27, 13, 1, 2], by: [3] }],
    exits: [{ side: 'S', at: 15, to: 'stacks', x: 19, y: 4 }, { side: 'N', at: 15, to: 'vault', x: 14, y: 18, step: 65 }],
    gates: [{ id: 'g_moon', prop: null, x: 16, y: 4, w: 6, h: 1.6, step: 65, foe: ['F52', 'F53'] }],
    props: [['telescope', 16, 16.4], ['orrery', 9, 21.4], ['globe', 23, 21.4], ['hourglass', 9.4, 11], ['shelf1', 19.4, 4], ['shelf1', 10.6, 6.6], ['magicbook', 23, 11]],
    nodes: [['glass', 8.6, 13.4], ['ink', 21.8, 6.2], ['paper', 18.4, 21.8]], wild: [['F52', 22.6, 17.4, 2], ['F49', 9, 17.4, 1], ['F50', 17.6, 14, 1, 'night']], chests: [['c43', 29.4, 15.8], ['c44', 13.6, 6.4]],
  },
  vault: {
    th: 'ห้องกระจกบานสุดท้าย', w: 28, h: 21, set: 'glass', seed: 619, region: 7, music: 'battle',
    base: 'w', nights: [[4, 4, 20, 14]], roads: [[[13, 21], [13, 14]]],
    exits: [{ side: 'S', at: 13, to: 'dome', x: 16, y: 4 }],
    props: [['b_mirror', 14, 8.4], ['covered', 6.4, 7], ['covered', 21.6, 7], ['covered', 6.4, 16.4], ['covered', 21.6, 16.4], ['candles', 10, 9], ['candles', 18, 9]],
    nodes: [['glass', 5.6, 10], ['paper', 22.6, 10], ['ink', 10, 17]], wild: [['F54', 7, 13, 1], ['F54', 21, 13, 1]], chests: [['c45', 22.8, 14.4]],
  },
}
export default {
  id: 7, th: 'หอสมุดกระจก', from: 59, end: 68, maps,
  props: { shelf2: [66, 90, 30, 14], shelf1: [39, 44, 18, 10], globe: [35, 54, 12, 9], readdesk: [62, 52, 27, 12], ladder2: [44, 89, 14, 9], orrery: [37, 58, 12, 10], bookpiles: [52, 44, 21, 11], candles: [33, 60, 8, 6], telescope: [45, 58, 14, 11], hourglass: [32, 54, 11, 8], armchair: [41, 48, 17, 11], covered: [44, 68, 16, 9], rayr: [50, 53, 14, 9], rayd: [36, 56, 12, 9], mirror0: [37, 50, 10, 9], mirror1: [37, 50, 10, 9], star0: [32, 41, 10, 7], star1: [32, 41, 10, 7], bookdoor: [74, 80, 34, 14], n_ink: [27, 40, 9, 7], n_paper: [44, 30, 16, 8], n_glass: [46, 29, 16, 8], magicbook: [50, 46, 14, 9], b_lib: [126, 126, 55, 40], b_obs: [89, 122, 35, 34], b_books: [102, 100, 42, 34], b_mirror: [93, 134, 34, 30] },
  nodes: { ink: { give: 'm_ink', n: [1, 2], th: 'ขวดหมึก' }, paper: { give: 'm_paper', n: [1, 2], th: 'กองกระดาษเก่า' }, glass: { give: 'm_glass', n: [1, 2], th: 'เศษกระจก' } },
  peopleAt: { porch: [[17, 14.4]], hall: [[16.6, 14.6], [12, 9.6], [19.4, 17], [6.6, 14.4], [22.4, 11.4]], stacks: [[14, 25.6]], dome: [[13.6, 22]], vault: [] },
  trails: { t9: ['stacks', [[22, 25.4], [33.6, 13], [5.6, 14.4]]] },
  icons: ['w_ink', 'a_ink', 'c_ink', 'w_star', 'a_star', 'c_star', 'm_ink', 'm_paper', 'm_glass', 'm_star', 'h_mono', 'h_mage', 'h_ring', 'k_book', 'k_silver', 'k_specs'],
  things: { m_ink: ['น้ำหมึก', 'จากขวดหมึกในหอสมุด'], m_paper: ['กระดาษเก่า', 'จากกองกระดาษในหอสมุด'], m_glass: ['เศษกระจก', 'จากกองเศษกระจกในหอสมุด'], m_star: ['เศษดาว', 'จากตัวเก่งและบอสในหอสมุดกระจก'] }, rare: 'm_star',
  sets: { ink: { th: 'น้ำหมึก', two: ['DEF +6% และ ATK +5%', { def: 0.06, atk: 0.05 }], three: ['ติดสถานะศัตรูง่ายขึ้น และเริ่มศึกด้วยโล่ 10% ของ HP', { fx: { status: 1, ward: 1 } }], mat: 'm_ink', mat2: 'm_paper', part: 7 }, star: { th: 'ดวงดาว', two: ['ATK +6% และ SPD +3%', { atk: 0.06, spd: 0.03 }], three: ['คริติคอล +6% และพลังงานเริ่ม +1', { fx: { crit: 1, energy: 1 } }], mat: 'm_star', mat2: 'm_glass', part: 7 } },
  gear: { w_ink: ['ปากกาขนนกยักษ์', 0.02, 0.095, 0.015, 0], a_ink: ['เสื้อคลุมกระดาษ', 0.085, 0, 0.1, 0], c_ink: ['ขวดหมึกห้อยคอ', 0.03, 0.02, 0.045, 0.01], w_star: ['ดาบกระจกเงา', 0, 0.11, 0, 0.01], a_star: ['เกราะแสงดาว', 0.085, 0.015, 0.085, 0.01], c_star: ['กล้องดูดาวจิ๋ว', 0, 0.045, 0, 0.03] },
  foes: {
    F48: { ch: 12, pat: 'M9', m: [1.45, 1.6], mats: [['m_paper', 0.8], ['m_ink', 0.4]], gear: [16, ['w_ink', 'a_ink', 'c_ink'], 'LOW'], pity: 8 },
    F49: { ch: 12, pat: 'M8', m: [1.45, 1.6], mats: [['m_ink', 0.8], ['m_glass', 0.4], ['m_shard', 0.3]], gear: [18, ['w_ink', 'c_ink'], 'MID'], pity: 7 },
    F50: { ch: 13, pat: 'M4', m: [1.5, 1.6], mats: [['m_glass', 1], ['m_shard', 0.7]], gear: [30, ['a_ink', 'c_ink', 'c_star'], 'MID'], pity: 5 },
    F51: { ch: 13, pat: 'M6', m: [1.5, 1.45], elite: true, mats: [['m_paper', 1], ['m_star', 0.5], ['m_shard', 0.8]], gear: [40, ['w_ink', 'a_ink', 'c_ink'], 'MID'], pity: 4 },
    F52: { ch: 13, pat: 'M7', m: [1.2, 1.38], mats: [['m_glass', 0.8], ['m_star', 0.2], ['m_shard', 0.5]], gear: [22, ['w_ink', 'a_ink', 'w_star'], 'MID'], pity: 6 },
    F53: { ch: 13, pat: 'M10', m: [1.2, 1.38], mats: [['m_ink', 0.8], ['m_star', 0.2], ['m_shard', 0.5]], gear: [22, ['a_ink', 'c_ink', 'c_star'], 'MID'], pity: 6 },
    F54: { ch: 13, pat: 'M6', m: [1.5, 1.55], elite: true, mats: [['m_glass', 1], ['m_star', 0.6], ['m_shard', 0.8]], gear: [40, ['a_star', 'w_star', 'a_ink'], 'MID'], pity: 4 },
    BT: { ch: 13, boss: true, m: [1.0, 0.87], eff: 'lock', mats: [['m_star', 1], ['m_star', 0.6], ['m_shard', 1]], gear: [60, ['w_star', 'a_star', 'c_star'], 'TOP'], pity: 3 },
  },
  boss: { BT: { map: 'vault', step: 66, x: 14, y: 12.4, size: 98, head: 'h_ring' } }, storyFoe: { F51: 63 },
  steps: [{ at: 'porch', who: 'U' }, { at: 'hall', who: 'U' }, { at: 'hall', gate: 'g_lens', need: { m_glass: 3, m_ink: 2 } }, { at: 'stacks', trail: 't9' }, { at: 'stacks', foe: 'F51' }, { at: 'hall', who: 'U' }, { at: 'dome', foe: 'g_moon' }, { at: 'vault', foe: 'BT' }, { at: 'hall', who: 'U' }],
  fix: { g_lens: { map: 'hall', at: [4.5, 8.9], ray: 0, step: 61, key: 'lens', th: 'เครื่องฉายแสง', act: 'ซ่อมเลนส์', title: 'ซ่อมเลนส์เครื่องฉายแสง' } },
  mend: { 61: 'lens' }, after: { F51: [64, 'R35', 'w63'], g_moon: [66, null, 'w65'], BT: [67, 'R39', 'w66'] },
  scenes: { s59: 60, s60: 61, lens: 62, t9: 63, w63: 64, s64: 65, w65: 66, w66: 67, s67: 68 },
  people: { porch: [['U', 0, 59, 60]], hall: [['U', 0, 60, 68], ['P7', 1, 60, 68], ['R36', 2, 'quiet'], ['R37', 3, 'prank']], dome: [['R38', 0, 'names']] }, townFolk: [['U', 15, 68]],
  side: {
    quiet: { from: 62, at: 'hall', who: 'R36', kind: 'bring', need: { m_paper: 5 }, prize: { item: { m_ink: 4, m_shard: 8 }, coins: 12 }, res: 'R36' },
    prank: { from: 62, at: 'hall', who: 'R37', kind: 'spots', goal: 3, spots: [['porch', 29.6, 5.4], ['stacks', 13, 13.6], ['stacks', 34.4, 21]], ico: 'k_specs', act: 'หยิบแว่น', label: 'แว่น', sfx: 'pickup', gone: 1, prize: { coins: 16, item: { m_glass: 4, m_star: 1, U2: 1 } }, res: 'R37' },
    names: { from: 65, at: 'dome', who: 'R38', kind: 'bring', need: { m_glass: 5, m_star: 1 }, prize: { gear: ['c_ink', 2] }, res: 'R38' },
  },
  chests: { c39: { gear: ['c_ink', 1], item: { m_paper: 3 } }, c40: { item: { m_glass: 4, m_shard: 6 }, coins: 14 }, c41: { head: 'h_mono', item: { m_ink: 3 } }, c42: { gear: ['w_ink', 2], item: { m_shard: 6 } }, c43: { head: 'h_mage', item: { m_star: 2, m_shard: 8 } }, c44: { gear: ['a_ink', 1], item: { U1: 1 }, coins: 12 }, c45: { gear: ['c_star', 1], item: { m_shard: 12 }, coins: 18 } },
  lots: { obs: { th: 'หอดูดาว', res: 'R38', cost: { m_star: 3, m_glass: 6, m_rail: 6 }, does: 'อุปกรณ์การันตีเร็วขึ้น 1 ศึก', part: 7, ico: 'm_star', line: ['ดาวบอกทางของดี', 'อุปกรณ์การันตีของทุกตัวเร็วขึ้น 1 ศึก'] }, books: { th: 'บ้านหนังสือ', res: 'R36', cost: { m_paper: 6, m_ink: 5, m_drift: 6 }, does: 'EXP จากทุกศึก +10%', part: 7, ico: 'k_book', line: ['อ่านวันละหน้า', 'EXP จากทุกศึก +10%'] } },
  jobs: { R35: 'm_glass', R36: 'm_paper', R37: 'm_ink', R38: 'm_glass', R39: 'm_star' },
  meals: { cocoa: { th: 'แพนเค้กรูปดาว', d: 'ATK +7% และ SPD +2%', cost: { m_star: 1, m_wool: 1, m_chip: 1 }, part: 7, w: { atk: 0.07, spd: 0.02 } } },
  suits: { c8: { th: 'นักอ่านดาว', d: 'คู่หูดาเมจ +10% เมื่อเป้าเหลือ HP ต่ำกว่า 40%', from: 'จบเนื้อเรื่องตอนที่ 7', fx: { execute: 1 } } }, suitEnd: 'c8', suitIcon: '📘',
  heads: { h_mono: { th: 'แว่นตาข้างเดียว', d: 'คู่หูคริติคอล +6%', from: 'หีบในหุบเขาชั้นหนังสือ', fx: { crit: 1 } }, h_mage: { th: 'หมวกดาวยอดแหลม', d: 'คู่หูติดสถานะศัตรูง่ายขึ้น', from: 'หีบในหอดูดาว', fx: { status: 1 } }, h_ring: { th: 'วงแหวนดาว', d: 'คู่หูดาเมจ +10% เมื่อเป้าเหลือ HP ต่ำกว่า 40%', from: 'ชนะบอสหอสมุด 3 ครั้ง', fx: { execute: 1 } } },
  graph: { town: [12, 76], porch: [34, 64], hall: [56, 74], stacks: [68, 44], dome: [42, 28], vault: [78, 14] }, town: ['หอสมุด', 'เมืองเจ็ดสถานี'],
}
