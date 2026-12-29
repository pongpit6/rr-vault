/**
 * Region 6, the village of two times (29 Dec 2026). Its play: one press and the same place is long ago, one more and it
 * is now; what stops him in one time is not there in the other. Whatever carries 'now' or 'then' at its end exists only
 * in that time (maps.js build). hedges: closed cells, brambles now and flower beds then.
 */
const maps = {
  lane: {
    th: 'ทางเข้าหมู่บ้าน', w: 34, h: 20, set: 'twin', twin: true, seed: 503, region: 6,
    roads: [[[34, 10], [20, 9], [10, 10], [0, 9]]], hedges: [[21, 1, 2, 18, 'now'], [11, 1, 2, 18, 'then'], [13, 6, 8, 1]], fields: [[13, 6, 2, 1, 'then']], border: ['oak'], scatter: { bush: 4, flowers: 10 },
    exits: [{ side: 'E', at: 10, to: 'town', x: 2, y: 33 }, { side: 'W', at: 9, to: 'square', x: 31.8, y: 12.6 }],
    props: [['deadtree', 27, 6, 'now'], ['cherry', 27, 6, 'then'], ['cart0', 25.6, 14.4, 'now'], ['bike0', 30, 14.6, 'now'], ['bike1', 30, 14.6, 'then'], ['scare0', 7, 6, 'now'], ['scare1', 7, 6, 'then'], ['haystack', 5, 14.6], ['postbox', 24, 8.2], ['tiles0', 17, 14.4, 'now'], ['shed1', 17, 14.6, 'then']],
    nodes: [['persim', 29, 5.6], ['straw', 25.6, 16.6], ['clay', 5.6, 16.6], ['persim', 9, 5.6]], wild: [['F41', 6.6, 11.6, 2], ['F42', 26, 12, 2, 'then'], ['F41', 17, 12, 2]], chests: [['c32', 18, 4.4, 'now']],
  },
  square: {
    th: 'ลานหมู่บ้านสองเวลา', w: 34, h: 22, set: 'twin', twin: true, seed: 509, region: 6, safe: true, music: 'town',
    roads: [[[34, 11], [0, 12]], [[17, 0], [17, 12]], [[11, 8], [23, 8], [23, 15], [11, 15], [11, 8]]], fields: [[12, 9, 11, 6]], hedges: [[26, 17, 6, 1, 'now'], [26, 17, 1, 4], [25, 15, 9, 1, 'then']], border: ['oak'], scatter: { bush: 5, flowers: 14 },
    exits: [{ side: 'E', at: 11, to: 'lane', x: 2, y: 10.4 }, { side: 'N', at: 17, to: 'paddy', x: 18, y: 24.4 }, { side: 'W', at: 12, to: 'school', x: 29.6, y: 13.4 }],
    props: [['well0', 17, 12.4, 'now'], ['well1', 17, 12.4, 'then'], ['clock0', 22, 10.6, 'now'], ['clock1', 22, 10.6, 'then'], ['bench0', 13.4, 14, 'now'], ['stall', 9, 7.4, 'then'], ['shed0', 9, 7.4, 'now'], ['drum', 13.6, 10.4, 'then'], ['lantern0', 14, 10.4, 'now'], ['festoon', 26.4, 7.4, 'then'], ['fence0', 26.4, 7.4, 'now'], ['stonelamp', 8, 14.4], ['stonelamp', 26.4, 13.6], ['camera', 21, 14.4, 'then'], ['swing', 6, 18]],
    nodes: [['straw', 4, 8.4], ['clay', 9, 19.4], ['persim', 23, 19]], chests: [['c33', 30, 19.4, 'now']],
  },
  paddy: {
    th: 'นาขั้นบันได', w: 36, h: 26, set: 'twin', twin: true, seed: 521, region: 6,
    roads: [[[17, 26], [17, 16]], [[17, 10], [17, 5]], [[2, 19], [16, 19]], [[18, 19], [34, 19]]], seas: [[10, 1, 2, 24], [24, 1, 2, 24]], planks: [[10, 19, 2, 2, 'then'], [10, 6, 2, 2, 'now'], [24, 19, 2, 2, 'now'], [24, 6, 2, 2, 'then']],
    hedges: [[12, 12, 12, 2], [1, 12, 9, 2, 'now'], [26, 12, 9, 2, 'then']], border: ['oak'], scatter: { flowers: 10, bush: 3 },
    exits: [{ side: 'S', at: 17, to: 'square', x: 18, y: 2.8 }],
    props: [['scare0', 5, 16, 'now'], ['scare1', 5, 16, 'then'], ['haystack', 31.6, 16.4], ['haystack', 28, 23], ['flowerboat', 14.6, 23.4, 'then'], ['cart0', 14.6, 23.4, 'now'], ['deadtree', 4.6, 6.6, 'now'], ['cherry', 4.6, 6.6, 'then'], ['shed0', 31.4, 6.4, 'now'], ['shed1', 31.4, 6.4, 'then'], ['pinwheel', 14, 8.6], ['pinwheel', 21.6, 8.4]],
    nodes: [['straw', 7.6, 22.4], ['straw', 30.6, 21.6], ['clay', 13.4, 16.4], ['persim', 7, 9.4], ['clay', 28.6, 9.4]], wild: [['F42', 6, 20.4, 2], ['F42', 30, 18.6, 2], ['F41', 6, 9, 1], ['F43', 30, 8.6, 1, 'night'], ['F44', 18, 6.6, 1, 'boss']], chests: [['c34', 14, 4.6], ['c35', 32.6, 9.6, 'then']],
  },
  school: {
    th: 'โรงเรียนหลังเขา', w: 32, h: 24, set: 'twin', twin: true, seed: 541, region: 6,
    roads: [[[32, 12], [24, 13], [15, 14]], [[15, 0], [15, 5]]], hedges: [[1, 16, 30, 1, 'now'], [1, 9, 11, 1, 'then'], [20, 9, 11, 1], [10, 5, 1, 4, 'now'], [21, 5, 1, 4, 'now'], [1, 4, 14, 1, 'then'], [17, 4, 14, 1, 'then']], border: ['oak'], scatter: { flowers: 8, bush: 2 },
    exits: [{ side: 'E', at: 12, to: 'square', x: 2, y: 13.4 }, { side: 'N', at: 15, to: 'shrine', x: 14, y: 18, step: 56 }],
    gates: [{ id: 'g_fox', prop: null, x: 16, y: 2.6, w: 4, h: 1.6, step: 56, foe: ['F45', 'F46'] }],
    props: [['b_school0', 16, 12.2, 'now'], ['b_school1', 16, 12.2, 'then'], ['desk', 7, 13.6], ['desk', 9.4, 14.4, 'now'], ['handbell', 22, 13], ['swing', 5.4, 20], ['bench0', 24, 20.4, 'now'], ['well1', 26, 20.6, 'then'], ['stonelamp', 12.6, 7], ['stonelamp', 19.6, 7]],
    nodes: [['persim', 27, 14.6], ['straw', 13, 20], ['clay', 4, 6.6]], wild: [['F45', 12, 19.6, 2, 'then'], ['F41', 6, 11.6, 1, 'now'], ['F43', 26, 7, 1, 'night']], chests: [['c36', 28.6, 6.6, 'then'], ['c37', 3.4, 7.4, 'now']],
  },
  shrine: {
    th: 'ศาลจิ้งจอก', w: 28, h: 21, set: 'twin', twin: true, seed: 547, region: 6, dim: true, music: 'battle',
    roads: [[[13, 21], [13, 9]]], fields: [[8, 9, 12, 7]], hedges: [[22, 8, 1, 8, 'now'], [4, 8, 1, 8, 'then']], border: ['oak'], scatter: { flowers: 6 },
    exits: [{ side: 'S', at: 13, to: 'school', x: 16, y: 3.6 }],
    props: [['torii', 14, 17.4], ['torii', 14, 8.4], ['stonelamp', 9.4, 10], ['stonelamp', 18.6, 10], ['stonelamp', 9.4, 15.6], ['stonelamp', 18.6, 15.6], ['deadtree', 14, 5.8, 'now'], ['cherry', 14, 5.8, 'then']],
    nodes: [['persim', 7, 6], ['clay', 21, 18], ['straw', 6.6, 17.6]], wild: [['F47', 7, 12.6, 1], ['F47', 20.6, 12.6, 1]], chests: [['c38', 24.6, 12]],
  },
}
export default {
  id: 6, th: 'หมู่บ้านสองเวลา', from: 50, end: 59, maps,
  props: { deadtree: [84, 89, 18, 12], shed0: [70, 54, 31, 18], scare0: [48, 31, 0, 0], well0: [50, 61, 20, 13], bike0: [52, 31, 18, 7], clock0: [28, 64, 6, 6], fence0: [58, 34, 26, 8], bramble: [62, 43, 0, 0], cart0: [56, 42, 24, 12], tiles0: [58, 32, 26, 12], bench0: [45, 36, 19, 9], lantern0: [33, 28, 0, 0], cherry: [88, 86, 16, 12], shed1: [70, 63, 32, 18], scare1: [46, 59, 7, 6], well1: [50, 61, 20, 13], bike1: [52, 40, 18, 7], clock1: [26, 70, 5, 6], flowerbed: [60, 34, 0, 0], stall: [76, 74, 34, 16], drum: [48, 60, 18, 12], festoon: [88, 58, 0, 0], flowerboat: [58, 40, 24, 12], camera: [38, 57, 11, 8], n_persim: [40, 36, 14, 8], n_straw: [38, 47, 12, 7], n_clay: [42, 39, 15, 8], oldphoto: [30, 29, 10, 7], swing: [60, 56, 24, 8], stonelamp: [24, 46, 7, 7], torii: [85, 84, 0, 0], postbox: [23, 44, 6, 5], desk: [42, 42, 16, 9], handbell: [24, 40, 7, 7], haystack: [55, 50, 23, 14], pinwheel: [24, 42, 0, 0], b_school0: [99, 112, 42, 40], b_school1: [99, 112, 42, 40], b_photo: [109, 104, 45, 34], b_tea: [103, 102, 43, 34] },
  nodes: { persim: { give: 'm_persim', n: [1, 2], th: 'ตะกร้าลูกพลับ' }, straw: { give: 'm_straw', n: [1, 2], th: 'มัดฟางข้าว' }, clay: { give: 'm_clay', n: [1, 2], th: 'ไหดินเหนียว' } },
  peopleAt: { lane: [[29.4, 9.2]], square: [[18.6, 14.4], [15, 16.4], [24.6, 9.4], [10.4, 16.8], [20.6, 7]], paddy: [[20.6, 21.6]], school: [[24.4, 14.6]], shrine: [] },
  trails: { t8: ['paddy', [[5.6, 23], [32.6, 22.4], [28.6, 5.6]]] },
  icons: ['w_straw', 'a_straw', 'c_straw', 'w_fest', 'a_fest', 'c_fest', 'm_persim', 'm_straw', 'm_clay', 'm_photo', 'h_band', 'h_flower', 'h_fox', 'k_watch', 'k_pin', 'k_marble'],
  things: { m_persim: ['ลูกพลับ', 'จากตะกร้าลูกพลับในหมู่บ้าน'], m_straw: ['ฟางข้าว', 'จากมัดฟางในหมู่บ้าน'], m_clay: ['ดินเหนียว', 'จากไหดินในหมู่บ้าน'], m_photo: ['ภาพถ่ายเก่า', 'จากตัวเก่งและบอสในหมู่บ้านสองเวลา'] }, rare: 'm_photo',
  sets: { straw: { th: 'ฟางข้าว', two: ['HP +8%', { hp: 0.08 }], three: ['การรักษาแรงขึ้น 15% และติดสถานะสั้นลงครึ่งหนึ่ง', { fx: { heal: 1, resist: 1 } }], mat: 'm_straw', mat2: 'm_persim', part: 6 }, fest: { th: 'เทศกาล', two: ['SPD +4% และ ATK +4%', { spd: 0.04, atk: 0.04 }], three: ['พลังงานเริ่ม +1 และ SPD +4%', { fx: { energy: 1, speed: 1 } }], mat: 'm_photo', mat2: 'm_clay', part: 6 } },
  gear: { w_straw: ['เคียวเกี่ยวข้าว', 0.03, 0.085, 0, 0.005], a_straw: ['เสื้อฟางสาน', 0.1, 0, 0.065, 0], c_straw: ['เชือกฟางกันภัย', 0.055, 0, 0.03, 0.01], w_fest: ['ไม้ตีกลอง', 0, 0.09, 0, 0.02], a_fest: ['เสื้อคลุมเทศกาล', 0.075, 0, 0.07, 0.02], c_fest: ['กระดิ่งเทศกาล', 0.02, 0.025, 0, 0.035] },
  foes: {
    F41: { ch: 11, pat: 'M3', m: [1.5, 1.7], mats: [['m_persim', 0.8], ['m_straw', 0.4]], gear: [16, ['w_straw', 'a_straw', 'c_straw'], 'LOW'], pity: 8 },
    F42: { ch: 11, pat: 'M2', m: [1.5, 1.7], mats: [['m_straw', 0.8], ['m_clay', 0.4], ['m_shard', 0.3]], gear: [18, ['w_straw', 'c_straw'], 'MID'], pity: 7 },
    F43: { ch: 12, pat: 'M4', m: [1.55, 1.7], mats: [['m_clay', 1], ['m_shard', 0.7]], gear: [30, ['a_straw', 'c_straw', 'c_fest'], 'MID'], pity: 5 },
    F44: { ch: 12, pat: 'M6', m: [1.6, 1.6], elite: true, mats: [['m_persim', 1], ['m_photo', 0.5], ['m_shard', 0.8]], gear: [40, ['w_straw', 'a_straw', 'c_straw'], 'MID'], pity: 4 },
    F45: { ch: 12, pat: 'M7', m: [1.2, 1.4], mats: [['m_straw', 0.8], ['m_photo', 0.2], ['m_shard', 0.5]], gear: [22, ['w_straw', 'a_straw', 'w_fest'], 'MID'], pity: 6 },
    F46: { ch: 12, pat: 'M10', m: [1.25, 1.42], mats: [['m_persim', 0.8], ['m_photo', 0.2], ['m_shard', 0.5]], gear: [22, ['a_straw', 'c_straw', 'c_fest'], 'MID'], pity: 6 },
    F47: { ch: 12, pat: 'M6', m: [1.55, 1.6], elite: true, mats: [['m_clay', 1], ['m_photo', 0.6], ['m_shard', 0.8]], gear: [40, ['a_fest', 'w_fest', 'a_straw'], 'MID'], pity: 4 },
    BU: { ch: 12, boss: true, m: [1.12, 1.08], eff: 'delay', mats: [['m_photo', 1], ['m_photo', 0.6], ['m_shard', 1]], gear: [60, ['w_fest', 'a_fest', 'c_fest'], 'TOP'], pity: 3 },
  },
  boss: { BU: { map: 'shrine', step: 57, x: 14, y: 12.4, size: 96, head: 'h_fox' } }, storyFoe: { F44: 54 },
  steps: [{ at: 'lane', who: 'O' }, { at: 'square', who: 'O' }, { at: 'square', gate: 'g_board', need: { m_persim: 3, m_straw: 2 } }, { at: 'paddy', trail: 't8' }, { at: 'paddy', foe: 'F44' }, { at: 'square', who: 'O' }, { at: 'school', foe: 'g_fox' }, { at: 'shrine', foe: 'BU' }, { at: 'square', who: 'O' }],
  fix: { g_board: { map: 'square', at: [20.4, 9.2], on: 1, step: 52, key: 'board', prop: 'oldphoto', k: 1.3, th: 'บอร์ดรูปถ่ายของหมู่บ้าน', act: 'ซ่อมบอร์ดรูปถ่าย', title: 'ซ่อมบอร์ดรูปถ่าย', off: 'รูปถ่ายเก่าหลุดจากกรอบกระจัดกระจาย ลมพัดทีก็ปลิวที' } },
  mend: { 52: 'board' }, after: { F44: [55, 'R30', 'w54'], g_fox: [57, null, 'w56'], BU: [58, 'R34', 'w57'] },
  scenes: { s50: 51, s51: 52, board: 53, t8: 54, w54: 55, s55: 56, w56: 57, w57: 58, s58: 59 },
  people: { lane: [['O', 0, 50, 51]], square: [['O', 0, 51, 59], ['P6', 1, 51, 59, 'then'], ['R31', 2, 'seeds'], ['R33', 3, 'pins']], paddy: [['R32', 0, 'grumpy']] }, townFolk: [['O', 14, 59]],
  side: {
    seeds: { from: 53, at: 'square', who: 'R31', kind: 'bring', need: { m_clay: 5 }, prize: { item: { m_persim: 4, m_shard: 8 }, coins: 12 }, res: 'R31' },
    grumpy: { from: 53, at: 'paddy', who: 'R32', kind: 'fight', foe: 'F47', prize: { gear: ['a_straw', 2] }, res: 'R32' },
    pins: { from: 55, at: 'square', who: 'R33', kind: 'spots', goal: 3, spots: [['lane', 15.6, 4.2, 'then'], ['paddy', 8, 4.6, 'now'], ['school', 5.4, 18.4, 'then']], ico: 'k_pin', act: 'ปักกังหันลม', label: 'กังหันลม', sfx: 'build', prize: { coins: 16, item: { m_straw: 4, m_photo: 1, U2: 1 } }, res: 'R33' },
  },
  chests: { c32: { gear: ['c_straw', 1], item: { m_persim: 3 } }, c33: { item: { m_clay: 4, m_shard: 6 }, coins: 14 }, c34: { gear: ['w_straw', 2], item: { m_shard: 6 } }, c35: { head: 'h_flower', item: { m_straw: 3 } }, c36: { gear: ['a_straw', 1], item: { m_photo: 2 } }, c37: { head: 'h_band', item: { m_shard: 8, U1: 1 } }, c38: { gear: ['c_fest', 1], item: { m_shard: 12 }, coins: 16 } },
  lots: { photo: { th: 'ห้องถ่ายรูป', res: 'R33', cost: { m_photo: 4, m_chip: 6, m_clay: 5 }, does: 'ถ่ายรูปหมู่วันละใบ คู่หูผูกพันและได้ EXP', part: 6 }, tea: { th: 'โรงน้ำชา', res: 'R34', cost: { m_persim: 6, m_straw: 6, m_photo: 2 }, does: 'อาหารทุกจานอยู่ได้นานขึ้น 3 ศึก', part: 6, ico: 'm_persim', line: ['ชาอุ่น ๆ ก่อนออกเดินทาง', 'อาหารทุกจานจากครัวอยู่ได้นานขึ้น 3 ศึก'] } },
  jobs: { R30: 'm_persim', R31: 'm_persim', R32: 'm_straw', R33: 'm_clay', R34: 'm_photo' },
  meals: { mochi: { th: 'โมจิลูกพลับ', d: 'HP +8% และ SPD +3%', cost: { m_persim: 1, m_straw: 1, m_dew: 1 }, part: 6, w: { hp: 0.08, spd: 0.03 } } },
  suits: { c7: { th: 'ชุดเทศกาล', d: 'คู่หูเริ่มศึกด้วยพลังงาน +1', from: 'จบเนื้อเรื่องตอนที่ 6', fx: { energy: 1 } } }, suitEnd: 'c7', suitIcon: '🏮',
  heads: { h_band: { th: 'ผ้าคาดหัวเทศกาล', d: 'คู่หูเริ่มศึกด้วยพลังงาน +1', from: 'หีบที่โรงเรียน', fx: { energy: 1 } }, h_flower: { th: 'มงกุฎดอกไม้', d: 'คู่หูรับการฟื้น HP +15%', from: 'หีบในนาเมื่อก่อน', fx: { heal: 1 } }, h_fox: { th: 'หน้ากากจิ้งจอก', d: 'คู่หู SPD +4%', from: 'ชนะบอสศาลจิ้งจอก 3 ครั้ง', fx: { speed: 1 } } },
  graph: { town: [88, 74], lane: [68, 60], square: [44, 72], paddy: [50, 32], school: [18, 58], shrine: [16, 18] }, town: ['หมู่บ้าน', 'เมืองหกสถานี'],
}
