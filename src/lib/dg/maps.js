/**
 * The land behind the Gate (owner 24 Dec 2026: our own maps, in the LifeQuest style). Pure data and geometry, no names:
 * people and wild ones are ids here, who they are is private data (pack lq/world1.json).
 * A map is cells of 32 px. Ground types: '.' upper (grass, moss, cave wall), ',' lower (path, soil, cave floor), '#' stone
 * plaza, '~' water, '=' bridge. Tiles are corner sets (public/sprites/dw_t_*.png, index NW8 NE4 SW2 SE1, 1 = upper).
 */
import { all } from './lands/index.js'
import { DPROP, DECOR, RAILS, BALLS } from './decor.js'
import { railsOf, nearRail, leave } from './rails.js'
export const CELL = 32
const rng = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 } }
/** what stands on a map: [width, height, half width of the foot, depth of the foot] in px; foot 0 = walk through */
export const PROP = {
  oak: [80, 102, 14, 12], pine: [50, 104, 10, 10], deeptree: [105, 126, 26, 16], bush: [52, 45, 20, 12], flowers: [52, 41, 0, 0], reeds: [49, 53, 14, 8], fence: [51, 38, 24, 8],
  boulder: [54, 48, 26, 18], sign: [41, 50, 8, 6], lamp0: [32, 55, 6, 5], lamp1: [18, 56, 6, 5], flag: [33, 53, 5, 5], crystal: [44, 49, 18, 10], jar: [24, 36, 0, 0], bridge: [58, 56, 0, 0],
  n_stump: [52, 46, 16, 9], n_vine: [57, 40, 0, 0], n_dew: [39, 46, 14, 8], n_scrap: [56, 51, 18, 10],
  n_drift: [51, 38, 16, 8], n_shell: [45, 34, 0, 0], n_salt: [46, 43, 14, 8], kelp: [49, 52, 0, 0], coral: [52, 51, 16, 10], tiderock: [50, 39, 20, 12], crate: [57, 47, 22, 14], anchor: [47, 50, 16, 8], rowboat: [56, 47, 24, 14], lifebuoy: [37, 53, 8, 6], post: [26, 47, 8, 6],
  n_coal: [51, 40, 16, 10], n_frost: [41, 49, 14, 9], n_wool: [52, 48, 14, 9], drift: [54, 45, 26, 18], icerock: [43, 47, 0, 0], brazier0: [34, 46, 11, 8], brazier1: [34, 54, 11, 8], snowman: [46, 47, 13, 9], sled: [52, 38, 22, 10], signal: [34, 53, 8, 6], sfence: [51, 35, 24, 8], rflag: [37, 44, 0, 0], plate: [48, 40, 0, 0], cases: [55, 46, 22, 12], slog: [55, 43, 24, 10], bench: [54, 51, 24, 10], snowpine: [57, 97, 10, 10], b_snowst: [130, 117, 52, 40], b_onsen: [118, 99, 50, 40], b_lost: [119, 91, 46, 32], b_vault: [118, 114, 54, 42],
  watertank: [58, 91, 24, 16], antenna: [60, 84, 7, 6], chimney: [45, 71, 18, 14], skylight: [78, 52, 34, 22], dish: [45, 57, 12, 8], loftbox: [69, 74, 28, 14], pots: [66, 40, 26, 9], cloth: [86, 59, 38, 6], hut: [78, 85, 34, 26], vents: [51, 66, 20, 14], mail: [70, 53, 30, 14], signframe: [80, 70, 34, 10], letterbox: [32, 70, 10, 8], paperlamp: [44, 71, 7, 6], ladder: [51, 66, 18, 8], cabin: [72, 84, 26, 16], pinned: [45, 68, 8, 6], windjar: [27, 35, 8, 6], kite: [49, 81, 0, 0], fan0: [60, 75, 15, 9], fan1: [60, 75, 15, 9],
  n_ribbon: [57, 39, 0, 0], n_wire: [56, 43, 18, 9], n_feather: [57, 44, 18, 9], b_lift: [123, 119, 48, 34], b_post: [126, 116, 50, 34], b_loft: [123, 154, 46, 34], b_mast: [82, 172, 34, 26],
  wheel: [32, 49, 12, 8], oldclock: [51, 42, 20, 10], duneg: [48, 52, 0, 0], buoy: [32, 54, 0, 0], raft: [58, 44, 0, 0], palm: [72, 109, 9, 9], b_light: [60, 153, 26, 24], b_port: [98, 95, 44, 30], b_clock: [114, 120, 44, 34], b_stage: [119, 100, 48, 32],
  b_smith: [115, 98, 42, 34], b_kitchen: [106, 106, 40, 34], b_tailor: [118, 91, 48, 26], b_shop: [116, 100, 42, 34], b_yard: [124, 98, 54, 46], b_ruin: [120, 94, 46, 30], b_station: [126, 110, 52, 40], b_tower: [92, 150, 34, 30], b_hut: [108, 119, 42, 36],
  ...all('props'), ...DPROP,
}
/** things to gather: what they give and how long until they grow again (ms) */
export const NODES = { logs: { give: 'm_chip', n: [2, 3], th: 'กองกิ่งไม้ขวางราง' }, rubble: { give: 'm_rail', n: [2, 3], th: 'กองหินขวางราง' }, pillar: { give: 'm_frost', n: [1, 2], th: 'เสาน้ำแข็ง' }, target: { give: 'm_wool', n: [1, 2], th: 'ตุ๊กตาเป้า' }, clam: { give: 'm_shell', n: [1, 2], th: 'ฟองในทราย' }, clam2: { give: 'm_salt', n: [1, 2], th: 'ฟองในทราย' }, stump: { give: 'm_chip', n: [1, 2], th: 'ตอไม้เรืองแสง' }, vine: { give: 'm_vine', n: [1, 2], th: 'กอเถาวัลย์' }, dew: { give: 'm_dew', n: [1, 2], th: 'หินน้ำค้าง' }, scrap: { give: 'm_rail', n: [1, 2], th: 'กองเศษราง' }, drift: { give: 'm_drift', n: [1, 2], th: 'ท่อนไม้ลอยน้ำ' }, shell: { give: 'm_shell', n: [1, 2], th: 'กองเปลือกหอย' }, salt: { give: 'm_salt', n: [1, 2], th: 'ผลึกเกลือ' }, coal: { give: 'm_coal', n: [1, 2], th: 'กองถ่านเก่า' }, frost: { give: 'm_frost', n: [1, 2], th: 'ผลึกน้ำแข็ง' }, wool: { give: 'm_wool', n: [1, 2], th: 'พุ่มขนปุย' }, ribbon: { give: 'm_ribbon', n: [1, 2], th: 'กองริบบิ้น' }, wire: { give: 'm_wire', n: [1, 2], th: 'ขดลวดทองแดง' }, feather: { give: 'm_feather', n: [1, 2], th: 'รังนกเก่า' }, ...all('nodes') }
export const REGROW = 4 * 60e3

/* ---------- region 1: the junction town and the old rail forest ---------- */
export const MAPS = {
  town: {
    th: 'เมืองชุมทาง', w: 34, h: 42, set: 'path', seed: 5, safe: true, music: 'town',
    plaza: [[11, 6, 12, 10]], roads: [[[22, 11], [34, 11]], [[11, 9], [6, 9]], [[22, 8], [28, 8]], [[11, 14], [6, 17]], [[22, 15], [28, 18]], [[17, 15], [17, 42]], [[0, 12], [11, 12]], [[31, 11], [31, 0]], [[7, 23], [27, 23]], [[17, 26], [34, 26]], [[0, 32], [34, 32]], [[5, 38], [28, 38]]],
    border: ['oak', 'pine'], scatter: { oak: 5, pine: 4, bush: 7, flowers: 14 },
    exits: [{ side: 'E', at: 11, to: 'edge', x: 2, y: 9 }, { side: 'W', at: 12, to: 'pass', x: 31.6, y: 11.2 }, { side: 'N', at: 31, to: 'eaves', x: 5, y: 20.4, step: 31 }, { side: 'S', at: 17, to: 'dock', x: 6, y: 3.8, step: 40 }, { side: 'W', at: 32, to: 'lane', x: 31.8, y: 11.4, step: 49 }, { side: 'E', at: 32, to: 'porch', x: 2, y: 13.4, step: 58 }, { side: 'E', at: 26, to: 'coach', x: 20, y: 12.6, step: 67 }],
    gates: [{ id: 'g_snow', prop: 'drift', k: 1.35, x: 1.3, y: 13.4, w: 2.4, h: 4, step: 21, th: 'กองหิมะ', act: 'ดูกองหิมะ', say: ['หิมะกองสูงปิดรางสายเหนือไว้ ทั้งที่ในเมืองไม่มีหิมะตกเลยสักวัน', 'มีรอยเท้าเล็ก ๆ เดินเข้าไป แต่ไม่มีรอยเดินออก'] }, { id: 'g_roof', prop: 'ladder', k: 1.2, x: 32, y: 3.2, w: 2.6, h: 2.4, step: 31, th: 'บันไดเชือก', act: 'ดูบันไดเชือก', say: ['บันไดเชือกห้อยลงมาจากชายคาสูงลิบ แต่ยังม้วนค้างอยู่ เอื้อมไม่ถึง', 'ข้างบนมีว่าวสีแดงลอยนิ่งอยู่ตัวหนึ่ง ทั้งที่ไม่มีลมเลย'] }, { id: 'g_works', prop: 'pipes', k: 1.4, x: 18, y: 40.6, w: 3.4, h: 2.4, step: 40, th: 'ท่อเหล็กล้มขวาง', act: 'ดูท่อเหล็ก', say: ['ท่อเหล็กหนาล้มพาดขวางถนนไว้ จับแล้วอุ่นและสั่นเบา ๆ', 'เหมือนมีเครื่องจักรใหญ่มากเดินอยู่ไกล ๆ ไม่เคยหยุด'] }, { id: 'g_lane', prop: 'bramble', k: 1.5, x: 1.4, y: 33.8, w: 2.4, h: 4, step: 49, th: 'พงหนาม', act: 'ดูพงหนาม', say: ['พงหนามรกทึบ มีป้ายไม้ผุ ๆ จมอยู่ข้างใน อ่านไม่ออกแล้ว', 'ลมที่ลอดออกมามีกลิ่นขนมงานวัด ทั้งที่ไม่มีใครอยู่ตรงนั้น'] }, { id: 'g_porch', prop: 'bookdoor', k: 1.1, x: 32.6, y: 33.8, w: 2.4, h: 4, step: 58, th: 'ชั้นหนังสือกลางถนน', act: 'ดูชั้นหนังสือ', say: ['ชั้นหนังสือสูงตั้งขวางถนนอยู่เฉย ๆ ดันเท่าไรก็ไม่ขยับ', 'สันหนังสือทุกเล่มไม่มีชื่อ'] }, { id: 'g_plat', prop: 'fence', k: 1.3, x: 32.6, y: 27.6, w: 2.4, h: 4, step: 67, th: 'รั้วชานชาลา', act: 'ดูชานชาลา', say: ['ชานชาลาใหม่เอี่ยมที่ไม่มีใครจำได้ว่าสร้างเมื่อไร รางเงาวับเหมือนมีรถวิ่งทุกคืน', 'ตารางเวลาว่างเปล่า มีแค่คำว่า “เร็ว ๆ นี้”'] }],
    props: [['b_station', 17, 6.4]], lots: { smith: [6, 9], kitchen: [28, 8], tailor: [6, 17], shop: [28, 18], yard: [17, 20.4], clock: [10.6, 5.5], stage: [23.4, 5.3], onsen: [11.2, 20.2], lost: [23, 20.4], post: [28.4, 23.6], loft: [5.6, 23.8], rest: [5.6, 31], lab: [11.8, 31], photo: [22.8, 31], tea: [28.4, 31.2], obs: [5.6, 37.6], books: [11.8, 37.6], diner: [22.8, 37.4], home: [28.4, 37.8] },
    lamps: [[12.5, 7.6], [21.5, 7.6], [12.5, 15.4], [21.5, 15.4], [15.6, 26.6], [20.4, 31.6], [15.6, 31.6], [20.4, 37.6], [15.6, 37.6]],
  },
  edge: {
    th: 'ชายป่ารางเก่า', w: 32, h: 20, set: 'path', seed: 11,
    roads: [[[0, 9], [10, 9], [17, 7], [32, 8]], [[17, 7], [18, 0]], [[10, 9], [12, 15]]], border: ['oak', 'pine'], scatter: { oak: 9, pine: 8, bush: 9, flowers: 16 },
    exits: [{ side: 'W', at: 9, to: 'town', x: 31.5, y: 11.5 }, { side: 'E', at: 8, to: 'stream', x: 2, y: 9.5 }, { side: 'N', at: 18, to: 'village', x: 14.5, y: 16 }],
    props: [['sign', 15, 9.6], ['fence', 5, 7.6], ['fence', 6.6, 7.6]],
    nodes: [['scrap', 7, 12], ['scrap', 13, 16], ['scrap', 26, 6], ['stump', 23, 12], ['vine', 27, 14]],
    wild: [['F2', 14, 13, 3], ['F2', 25, 11, 3], ['F3', 22, 5, 3]], chests: [['c1', 12, 17.2]],
  },
  village: {
    th: 'ลานบ้านต้นไม้', w: 28, h: 19, set: 'path', seed: 23, safe: true,
    roads: [[[14, 19], [14, 10], [8, 8]], [[14, 10], [21, 9]]], water: [[[20, 14], [24, 14]]], border: ['oak', 'oak', 'pine'], scatter: { oak: 6, bush: 8, flowers: 22 },
    exits: [{ side: 'S', at: 14, to: 'edge', x: 18.5, y: 2.6 }], props: [['b_hut', 14, 8.4], ['jar', 17, 8.8], ['reeds', 19.4, 13.6]],
    nodes: [['vine', 6, 12], ['vine', 23, 6], ['stump', 5, 5]], chests: [['c2', 25, 11]],
  },
  stream: {
    th: 'ธารสองฝั่ง', w: 32, h: 20, set: 'path', seed: 31,
    roads: [[[0, 9], [32, 10]], [[24, 10], [25, 20]]], water: [[[16, 0], [15, 6], [16, 13], [15, 20]]], bridge: [13, 8, 6, 4], gates: [{ id: 'g_bridge', prop: null, x: 15.6, y: 10, w: 4, h: 4, step: 4 }, { id: 'g_sea', prop: 'fence', x: 26, y: 17.4, w: 3.4, step: 12 }], border: ['pine', 'oak'], scatter: { oak: 6, pine: 11, bush: 8, flowers: 12, reeds: 0 },
    exits: [{ side: 'W', at: 9, to: 'edge', x: 29.8, y: 8.8 }, { side: 'E', at: 10, to: 'fork', x: 2, y: 11 }, { side: 'S', at: 25, to: 'dune', x: 17, y: 2.8, step: 12 }],
    props: [['reeds', 12.6, 5], ['reeds', 19, 14], ['reeds', 13, 15]], nodes: [['stump', 6, 5], ['stump', 9, 14], ['vine', 4, 14], ['vine', 11, 4], ['dew', 24, 5], ['scrap', 29.4, 15.8]],
    wild: [['F3', 7, 12, 3], ['F4', 10, 6, 3], ['F4', 22, 13, 3]], chests: [['c3', 28.4, 3.4]],
  },
  fork: {
    th: 'ทางแยกรากยักษ์', w: 32, h: 22, set: 'path', seed: 43,
    roads: [[[0, 11], [15, 11], [32, 12]], [[15, 11], [14, 0]], [[15, 11], [18, 18]]], border: ['pine', 'oak', 'oak'], scatter: { oak: 11, pine: 6, bush: 9, flowers: 10 },
    exits: [{ side: 'W', at: 11, to: 'stream', x: 29.8, y: 10.6 }, { side: 'E', at: 12, to: 'deep', x: 2, y: 13 }, { side: 'N', at: 14, to: 'cave', x: 12, y: 15.4, dark: true }],
    props: [['sign', 12.4, 9.8]], gates: [{ id: 'g_rock', prop: 'boulder', x: 14.5, y: 4.4, w: 3, skill: ['strike', 'wall'], tool: 'k_pick' }],
    nodes: [['dew', 5, 5], ['dew', 27, 6], ['stump', 8, 16], ['scrap', 25, 16], ['vine', 20, 6]], wild: [['F5', 9, 8, 2], ['F5', 22, 8, 3], ['F2', 24, 15, 3]], chests: [['c4', 18.4, 19.7]],
  },
  cave: {
    th: 'ถ้ำหิ่งห้อย', w: 26, h: 19, set: 'cave', seed: 57, dark: true,
    roads: [[[12, 19], [12, 12], [6, 9], [6, 5]], [[12, 12], [19, 11], [20, 5]]], rooms: [[8, 10, 9, 5], [3, 3, 7, 4], [17, 3, 6, 5]],
    exits: [{ side: 'S', at: 12, to: 'fork', x: 14.8, y: 2.8 }], props: [['crystal', 9, 11], ['crystal', 16, 14.4], ['crystal', 4, 4.4], ['crystal', 22, 7], ['jar', 18.4, 4.6]],
    nodes: [['dew', 14.6, 11], ['dew', 8, 6.4], ['dew', 21, 4.6]], wild: [['F6', 12, 13, 2], ['F6', 20, 6, 2]], chests: [['c5', 5, 5]],
  },
  deep: {
    th: 'ป่าลึกไร้แดด', w: 34, h: 22, set: 'deep', seed: 71, dim: true,
    roads: [[[0, 13], [10, 11], [19, 14], [26, 8], [25, 0]], [[19, 14], [21, 22]], [[10, 11], [8, 4]]], border: ['deeptree'], scatter: { deeptree: 9, bush: 4 },
    exits: [{ side: 'W', at: 13, to: 'fork', x: 29.8, y: 12.6 }, { side: 'N', at: 25, to: 'tower', x: 13.5, y: 16, step: 10 }],
    gates: [{ id: 'g_deep', prop: null, x: 25.9, y: 3.8, w: 5, step: 10, foe: ['F7', 'F9'] }],
    nodes: [['stump', 13, 7], ['stump', 28, 13], ['vine', 5, 16], ['scrap', 30, 6]], wild: [['F7', 14, 13, 3], ['F9', 22, 18, 3, 'night'], ['F8', 7, 5, 1, 'boss']], chests: [['c6', 21, 19.7]],
  },
  tower: {
    th: 'หอระฆังเก่า', w: 26, h: 19, set: 'deep', seed: 83, dim: true, music: 'battle',
    plaza: [[8, 7, 10, 7]], roads: [[[13, 19], [13, 12]]], border: ['deeptree'], scatter: { deeptree: 3, bush: 3 },
    exits: [{ side: 'S', at: 13, to: 'deep', x: 25.8, y: 2.6 }], props: [['b_tower', 13, 7.2], ['lamp0', 9, 9], ['lamp0', 17, 9]], nodes: [['scrap', 6, 13], ['scrap', 20, 13]],
  },

  /* ---------- region 2: the coast where it is always yesterday ----------
   * seas: water · isles: sand put back in it · flats: sand that shows only at low tide · rafts: planks that carry only at
   * high tide · wheels: where the tide can be turned (always on dry ground). */
  dune: {
    th: 'เนินทรายปากธาร', w: 32, h: 20, set: 'sand', seed: 101, region: 2,
    roads: [[[16, 0], [16, 8], [26, 10], [32, 10]], [[16, 8], [7, 11]]], seas: [[0, 14, 32, 6]], isles: [[3, 16, 7, 3]], flats: [[5, 14, 3, 2]], border: ['palm'], scatter: { palm: 5, duneg: 16 },
    exits: [{ side: 'N', at: 16, to: 'stream', x: 26, y: 18.6 }, { side: 'E', at: 10, to: 'port', x: 2, y: 12 }],
    props: [['rowboat', 11, 12.6], ['lifebuoy', 19, 6.4], ['anchor', 25, 13.4]], wheels: [[9.6, 11.4]],
    nodes: [['drift', 5, 7], ['drift', 22, 12.6], ['shell', 28, 13], ['shell', 13, 12.8], ['salt', 27, 5]], wild: [['F11', 8, 6, 3], ['F11', 24, 6, 3], ['F12', 28, 8, 2], ['F19', 20, 11.6, 3, 'night']], chests: [['c7', 4.6, 17.7]],
  },
  port: {
    th: 'ท่าเรือเมื่อวาน', w: 34, h: 22, set: 'sand', seed: 113, safe: true, region: 2,
    plaza: [[9, 7, 16, 7], [15, 13, 4, 7]], roads: [[[0, 11], [9, 11]], [[24, 11], [34, 11]]], seas: [[0, 15, 34, 7]], isles: [[24, 17, 5, 3]], rafts: [[19, 17, 5, 2]], border: ['palm'], scatter: { palm: 4, duneg: 10 },
    exits: [{ side: 'W', at: 11, to: 'dune', x: 29.8, y: 11.4 }, { side: 'E', at: 11, to: 'flats', x: 2, y: 12 }],
    props: [['b_port', 17, 8.6], ['crate', 11, 9], ['crate', 12.8, 9.6], ['post', 15.4, 16], ['post', 18.7, 16], ['rowboat', 6, 14.2], ['oldclock', 22.6, 8.6]], wheels: [[21.4, 13.4]],
    nodes: [['shell', 4, 9], ['drift', 29, 13.6], ['salt', 28, 7]], chests: [['c8', 27.6, 18.6]],
  },
  flats: {
    th: 'ลานน้ำลง', w: 36, h: 22, set: 'sand', seed: 127, region: 2,
    roads: [[[0, 11], [6, 11]], [[29, 11], [36, 11]], [[15, 0], [15, 2]]], seas: [[8, 0, 20, 22]], isles: [[12, 0, 8, 3], [12, 9, 5, 5], [21, 9, 5, 5], [11, 17, 5, 3]], flats: [[8, 11, 4, 2], [14, 3, 3, 6], [26, 11, 2, 2]], rafts: [[17, 11, 4, 2], [8, 17, 3, 2]], border: ['palm'], scatter: { palm: 3, duneg: 9 },
    exits: [{ side: 'W', at: 11, to: 'port', x: 31.8, y: 12.4 }, { side: 'E', at: 11, to: 'cape', x: 2, y: 12 }, { side: 'N', at: 15, to: 'grotto', x: 14.6, y: 17.4, dark: true }],
    props: [['coral', 13, 10.2], ['tiderock', 22, 10.2], ['tiderock', 13, 2.6], ['buoy', 19, 6], ['buoy', 24, 17]], wheels: [[5.6, 9.6], [15.6, 13.4], [24.6, 13.2], [30.6, 9.4], [18.4, 2.6]],
    nodes: [['salt', 4, 5], ['shell', 3, 17], ['salt', 24.6, 10.2], ['drift', 33, 6], ['shell', 31, 18]], wild: [['F12', 4, 7, 2], ['F13', 4, 15, 2], ['F13', 32, 7, 2], ['F14', 32, 15.6, 1, 'boss']], chests: [['c9', 13, 18.8]],
  },
  grotto: {
    th: 'โพรงคลื่น', w: 28, h: 21, set: 'cave', seed: 139, dark: true, region: 2,
    rooms: [[10, 14, 9, 7], [2, 13, 4, 5], [8, 2, 12, 5], [21, 9, 5, 5]], seas: [[6, 14, 4, 2]], rafts: [[6, 14, 4, 2]], pools: [[13, 7, 3, 7], [19, 12, 2, 2]], flats: [[13, 7, 3, 7], [19, 12, 2, 2]], roads: [[[18, 14], [18, 12]]],
    exits: [{ side: 'S', at: 14, to: 'flats', x: 16, y: 2.6 }], props: [['crystal', 11, 15.6], ['coral', 9.4, 3.6], ['coral', 24.6, 10.6], ['jar', 18.6, 3.4]], wheels: [[12, 18.4], [18.4, 5.8], [4.6, 16.8]],
    gates: [{ id: 'g_grot', prop: null, x: 14.5, y: 6.6, w: 3.4, step: 19, foe: ['F15', 'F16'] }],
    nodes: [['salt', 17, 18.6], ['salt', 22.4, 12.6], ['shell', 11, 5]], wild: [['F15', 16, 16.4, 2], ['F16', 23.4, 11.6, 1]], chests: [['c10', 3.6, 14.8], ['c11', 17, 4]],
  },
  cape: {
    th: 'แหลมประภาคาร', w: 28, h: 20, set: 'sand', seed: 151, dim: true, region: 2, music: 'battle',
    plaza: [[9, 8, 10, 7]], roads: [[[0, 11], [9, 11]]], seas: [[0, 0, 28, 4], [22, 0, 6, 20], [0, 17, 28, 3]], border: ['palm'], scatter: { palm: 2, duneg: 7 },
    exits: [{ side: 'W', at: 11, to: 'flats', x: 33.8, y: 12.4 }], props: [['b_light', 14, 8.6], ['oldclock', 18, 9.4], ['post', 9.6, 9.6], ['post', 18.6, 14.6], ['buoy', 25, 9]],
    nodes: [['drift', 5, 7], ['salt', 6, 15.6], ['shell', 20.4, 15]], wild: [['F17', 5, 14, 2], ['F17', 20, 6.6, 1]],
  },

  /* ---------- region 3: the station under the snow ----------
   * ice: whoever steps on it slides until something stops him · floes: snow put back in it · rocks: one closed cell each ·
   * storm: thick snowfall until that step of the story. */
  pass: {
    th: 'รางสายเหนือ', w: 34, h: 21, set: 'snow', seed: 211, region: 3, storm: 24,
    roads: [[[34, 10], [22, 9], [13, 6], [0, 8]]], ice: [[14, 11, 12, 7]], floes: [[20, 14, 2, 2]], rocks: [[20, 17], [17, 15], [20, 12], [16, 14], [23, 14], [21, 13]], border: ['snowpine'], scatter: { snowpine: 11 },
    exits: [{ side: 'E', at: 10, to: 'town', x: 2.8, y: 13.4 }, { side: 'W', at: 8, to: 'snowst', x: 31.4, y: 12.2 }],
    gates: [{ id: 'g_drift', prop: 'drift', k: 1.35, x: 1.3, y: 9.4, w: 2.4, h: 4, step: 23, th: 'กองหิมะ', act: 'ดูกองหิมะ', say: ['หิมะพัดมากองปิดรางไว้ ขุดเท่าไรก็ตกลงมาใหม่', 'ถ้ากระถางไฟสามใบตามทางติดครบ พายุคงซาลง'] }],
    clear: [[24.6, 6], [21.5, 15.4], [6.6, 10.8], [24.4, 8.4]], props: [['signal', 29.4, 9], ['sfence', 11, 5.6], ['sfence', 12.6, 5.6], ['slog', 28, 15.4], ['sled', 5, 12.6]],
    nodes: [['coal', 26.6, 5.4], ['coal', 29.6, 13.6], ['coal', 9.4, 14.4], ['frost', 5.6, 5.2], ['wool', 17.4, 5]], wild: [['F20', 21, 6, 2], ['F20', 8.6, 11.6, 2], ['F21', 29, 17.4, 2]], chests: [['c12', 4.4, 17.4]],
  },
  snowst: {
    th: 'สถานีใต้หิมะ', w: 34, h: 22, set: 'snow', seed: 223, region: 3, safe: true,
    plaza: [[10, 9, 14, 7]], roads: [[[34, 11], [23, 11]], [[26, 11], [26, 0]], [[10, 13], [5, 16]]], border: ['snowpine'], scatter: { snowpine: 9 },
    exits: [{ side: 'E', at: 11, to: 'pass', x: 2.8, y: 9.4 }, { side: 'N', at: 26, to: 'lake', x: 16, y: 24 }],
    props: [['b_snowst', 16.6, 9.4], ['cases', 12, 10.4], ['bench', 21.6, 10], ['signal', 28, 9.8], ['sfence', 7, 7], ['sfence', 8.6, 7]],
    clear: [[25.6, 16.6], [25.6, 18.2], [20, 18.4], [20, 20], [12.6, 18.6], [12.6, 20.2], [6, 14.6], [6, 16.2], [10.4, 8.2], [24.8, 8.4], [28.4, 14.8], [28.4, 16.4]],
    nodes: [['wool', 4, 9.6], ['coal', 30.4, 18.4], ['frost', 16, 20]], chests: [['c13', 4.6, 18.6]],
  },
  lake: {
    th: 'ทะเลสาบกระจก', w: 32, h: 27, set: 'snow', seed: 239, region: 3,
    tracks: [[[15, 26], [15, 23]], [[15, 0], [15, 3]]], ice: [[2, 2, 28, 24]], floes: [[12, 0, 8, 5], [12, 21, 8, 6], [2, 8, 3, 7], [27, 13, 3, 7], [8, 9, 2, 2], [22, 9, 2, 2], [14, 13, 3, 2]], rocks: [[14, 19], [29, 20], [19, 15], [22, 16], [18, 19], [17, 18], [13, 17], [2, 20], [16, 15], [12, 14], [5, 6], [20, 2]], border: ['snowpine'], scatter: { snowpine: 7 },
    exits: [{ side: 'S', at: 15, to: 'snowst', x: 27, y: 2.8 }, { side: 'N', at: 15, to: 'tunnel', x: 14.6, y: 19.6, dark: true }],
    gates: [{ id: 'g_tin', prop: 'drift', k: 1.35, x: 16, y: 2, w: 3.4, h: 2.6, step: 28, th: 'กองหิมะ', act: 'ดูกองหิมะ', say: ['หลังกองหิมะมีลมอุ่นพัดออกมาเบา ๆ เหมือนมีใครหายใจอยู่ข้างใน', 'ยังไม่รู้เลยว่าข้างในมีใคร กลับไปถามที่สถานีก่อนดีกว่า'] }],
    props: [['bench', 13.6, 23], ['sled', 18.4, 23.6]], nodes: [['frost', 3.4, 9.8], ['frost', 28.2, 18.8], ['coal', 3.4, 13.8], ['wool', 28.2, 14.8]],
    wild: [['F21', 28, 16.8, 1], ['F20', 4, 11.8, 1], ['F25', 18.4, 22, 1, 'night'], ['F22', 18.2, 4, 1, 'boss']], chests: [['c14', 15.4, 14.4]],
  },
  tunnel: {
    th: 'อุโมงค์ลมหายใจ', w: 30, h: 23, set: 'cave', seed: 251, region: 3, dark: true,
    rooms: [[11, 18, 7, 5], [13, 16, 4, 3], [2, 9, 5, 6], [23, 9, 5, 6], [13, 0, 4, 8]], ice: [[7, 8, 16, 8]], floes: [], rocks: [[15, 14], [14, 13], [16, 15], [13, 14], [7, 13]],
    exits: [{ side: 'S', at: 14, to: 'lake', x: 16, y: 3.8 }, { side: 'N', at: 14, to: 'peak', x: 14.6, y: 17 }], gates: [{ id: 'g_tun', prop: null, x: 15, y: 5.4, w: 5, step: 29, foe: ['F23', 'F24'] }],
    props: [['crystal', 11.8, 19.6], ['crystal', 3, 10], ['crystal', 26.8, 14.2], ['jar', 17.4, 19.4]], nodes: [['frost', 5.4, 10], ['coal', 24.4, 10], ['frost', 17, 21.4]], wild: [['F21', 12.4, 20.6, 1]], chests: [['c15', 3.4, 13.8], ['c16', 26.6, 10.2]],
  },
  peak: {
    th: 'โรงรถใต้น้ำแข็ง', w: 30, h: 21, set: 'snow', seed: 263, region: 3, storm: 31, music: 'battle',
    plaza: [[10, 8, 10, 7]], roads: [[[14, 21], [14, 15]]], border: ['snowpine'], scatter: { snowpine: 6 },
    exits: [{ side: 'S', at: 14, to: 'tunnel', x: 15, y: 2.8 }], props: [['b_vault', 15, 8.4], ['cases', 11, 9.8], ['signal', 19.4, 9.8], ['brazier1', 11.4, 14.6], ['brazier1', 18.8, 14.6]],
    nodes: [['wool', 5, 7], ['coal', 25, 7], ['frost', 24, 17]], wild: [['F26', 5.6, 14, 1], ['F20', 25, 13, 2]], chests: [['c17', 4.4, 5]],
  },
  /* ---------- region 4: the city on the roofs ----------
   * voids: air · roofs: put back in it · fans, vents, posts: the wind (lib/dg/wind.js) · roads over air are planks. */
  eaves: {
    th: 'ชายคาเมืองเก่า', w: 32, h: 22, set: 'roof', seed: 307, region: 4,
    voids: [[0, 0, 32, 22]], roofs: [[1, 13, 9, 9], [14, 12, 9, 7], [14, 1, 9, 7], [27, 1, 5, 10], [1, 1, 8, 7], [28, 13, 4, 6]], roads: [[[4, 22], [4, 17]], [[29, 5], [32, 5]], [[16, 14], [21, 14]], [[16, 4], [21, 4]]],
    exits: [{ side: 'S', at: 4, to: 'town', x: 32, y: 5.4 }, { side: 'E', at: 5, to: 'roofs', x: 2, y: 10.4 }],
    fans: [{ at: [6.5, 14.9], lanes: [{ d: [1, 0], r: [10, 13, 4, 3] }, { d: [0, -1], r: [5, 8, 3, 5] }] }, { at: [20.5, 15], lanes: [{ d: [0, -1], r: [19, 8, 3, 4] }, { d: [1, 0], r: [23, 14, 5, 3] }] }, { at: [20.4, 3.9], lanes: [{ d: [1, 0], r: [23, 2, 4, 3] }, { d: [-1, 0], r: [9, 2, 5, 3] }] }],
    vents: [{ at: [14.8, 17.9], d: [-1, 0], r: [10, 16, 4, 3] }, { at: [16.5, 6.3], d: [0, 1], r: [15, 8, 3, 4] }, { at: [27.8, 7.2], d: [-1, 0], r: [23, 5, 4, 3] }, { at: [2.5, 6.3], d: [0, 1], r: [1, 8, 3, 5] }, { at: [28.9, 18.6], d: [-1, 0], r: [23, 17, 5, 2] }], posts: [],
    props: [['hut', 2.6, 16], ['cloth', 8, 18.8], ['watertank', 21.6, 13.8], ['skylight', 18, 17.8], ['chimney', 22, 7.4], ['dish', 14.8, 3], ['antenna', 30.6, 4], ['pots', 29.2, 9.8], ['loftbox', 3, 3.6]],
    nodes: [['ribbon', 8.6, 20.8], ['wire', 15.2, 13.6], ['feather', 18.6, 2.8], ['feather', 6.6, 2.6], ['ribbon', 30.8, 14.6]], wild: [['F27', 18, 16.2, 2], ['F27', 18, 5.6, 2]], chests: [['c18', 5.6, 5.8], ['c19', 30.6, 17.4]],
  },
  roofs: {
    th: 'ลานดาดฟ้า', w: 34, h: 22, set: 'roof', seed: 311, region: 4, safe: true, music: 'town',
    voids: [[0, 0, 34, 22]], roofs: [[4, 5, 23, 13], [30, 8, 4, 6]], plaza: [[11, 9, 10, 6]], roads: [[[0, 9], [11, 9]], [[16, 0], [16, 9]]],
    exits: [{ side: 'W', at: 9, to: 'eaves', x: 29.6, y: 6.6 }, { side: 'N', at: 16, to: 'lines', x: 18, y: 24.2 }],
    fans: [{ at: [25, 9.9], lanes: [{ d: [1, 0], r: [27, 8, 3, 3] }] }], vents: [{ at: [31, 12.9], d: [-1, 0], r: [27, 11, 3, 3] }], posts: [],
    props: [['b_lift', 9, 9], ['mail', 20.4, 9.8], ['letterbox', 12.4, 9.8], ['watertank', 24.6, 8], ['loftbox', 6, 15.4], ['cloth', 10, 17.2], ['pots', 14.6, 17.4], ['pots', 21.4, 17.4], ['skylight', 24, 14.8], ['signframe', 21.6, 7.4], ['paperlamp', 11.4, 14.6], ['paperlamp', 20.6, 14.6]],
    nodes: [['ribbon', 6, 12.6], ['wire', 23, 17], ['feather', 32.8, 9.4]], chests: [['c20', 32.6, 12]],
  },
  lines: {
    th: 'ถนนสายลม', w: 36, h: 26, set: 'roof', seed: 331, region: 4,
    voids: [[0, 0, 36, 26]], roofs: [[12, 20, 12, 6], [1, 14, 7, 10], [28, 14, 7, 10], [14, 11, 8, 6], [2, 2, 8, 7], [26, 2, 8, 7], [14, 0, 8, 6]], roads: [[[17, 26], [17, 23]], [[17, 0], [17, 3]], [[3, 17], [3, 21]], [[31, 17], [31, 21]]],
    exits: [{ side: 'S', at: 17, to: 'roofs', x: 17, y: 1.8 }, { side: 'N', at: 17, to: 'tanks', x: 15, y: 21.2, step: 37 }],
    fans: [{ at: [18, 21.9], lanes: [{ d: [0, -1], r: [16, 17, 4, 3] }, { d: [-1, 0], r: [8, 20, 4, 3] }, { d: [1, 0], r: [24, 20, 4, 3] }] }, { at: [4.5, 15.9], lanes: [{ d: [1, 0], r: [8, 14, 6, 3] }, { d: [0, -1], r: [3, 9, 3, 5] }] }, { at: [32.4, 15.9], lanes: [{ d: [-1, 0], r: [22, 14, 6, 3] }, { d: [0, -1], r: [31, 9, 3, 5] }] }, { at: [7, 4.9], lanes: [{ d: [0, 1], r: [6, 9, 3, 5] }, { d: [1, 0], r: [10, 3, 4, 3] }] }, { at: [28.9, 4.9], lanes: [{ d: [0, 1], r: [28, 9, 3, 5] }, { d: [-1, 0], r: [22, 3, 4, 3] }] }, { at: [18.6, 12.9], lanes: [{ d: [-1, 0], r: [1, 11, 13, 3] }, { d: [1, 0], r: [22, 11, 13, 3] }] }],
    vents: [{ at: [21, 15.8], d: [0, 1], r: [20, 17, 2, 3] }, { at: [15.7, 3.3], d: [0, 1], r: [14, 6, 3, 5] }], posts: [[11.2, 12.4], [25.6, 12.4], [11.6, 15], [24.6, 16.2]],
    props: [['chimney', 13, 23], ['antenna', 22.6, 21.4], ['watertank', 2.4, 16.6], ['skylight', 5.8, 22.6], ['cloth', 30.4, 22.8], ['chimney', 29.4, 16.4], ['dish', 15, 12.6], ['loftbox', 3.6, 4.6], ['vents', 27.4, 8], ['signframe', 31, 3.8], ['antenna', 20.8, 2.8]],
    gates: [{ id: 'g_line', prop: 'ladder', k: 1.2, x: 18, y: 2.2, w: 3.4, h: 2.4, step: 37, th: 'บันไดเชือก', act: 'ดูบันไดเชือก', say: ['บันไดเชือกถูกดึงขึ้นไปครึ่งหนึ่ง ข้างบนมีเสียงเปียกแฉะของแท็งก์น้ำ', 'น่าจะมีคนที่ลานดาดฟ้ารู้ว่าใครดึงมันขึ้นไป'] }],
    nodes: [['ribbon', 14.2, 24.6], ['wire', 6.6, 18.6], ['feather', 2.4, 22.8], ['wire', 33.6, 21.6], ['ribbon', 29.6, 19], ['feather', 8.6, 7.6], ['feather', 32.6, 7.6]], wild: [['F27', 4.6, 19.4, 2], ['F28', 31.8, 18.6, 2], ['F28', 5.6, 6.6, 1], ['F30', 30.4, 6.4, 1, 'night'], ['F29', 18, 4.4, 1, 'boss']], chests: [['c21', 3, 7.8], ['c22', 32.8, 4.8]],
  },
  tanks: {
    th: 'ดงแท็งก์น้ำ', w: 30, h: 23, set: 'roof', seed: 347, region: 4, dim: true,
    voids: [[0, 0, 30, 23]], roofs: [[9, 18, 12, 5], [12, 9, 6, 6], [1, 8, 7, 8], [22, 8, 7, 8], [9, 0, 12, 6], [0, 1, 1, 4]], roads: [[[14, 23], [14, 20]], [[14, 0], [14, 3]], [[13, 11], [16, 11]]],
    exits: [{ side: 'S', at: 14, to: 'lines', x: 18, y: 2.2 }, { side: 'N', at: 14, to: 'mast', x: 14, y: 18.4, step: 38 }],
    fans: [{ at: [15, 11.9], lanes: [{ d: [1, 0], r: [18, 9, 4, 3] }, { d: [-1, 0], r: [8, 9, 4, 3] }] }, { at: [4.5, 9.9], lanes: [{ d: [1, 0], r: [8, 12, 4, 3] }, { d: [0, -1], r: [3, 0, 3, 8] }] }],
    vents: [{ at: [16.4, 19.8], d: [0, -1], r: [15, 15, 3, 3] }, { at: [13, 13.8], d: [0, 1], r: [12, 15, 3, 3] }, { at: [22.8, 13.9], d: [-1, 0], r: [18, 12, 4, 3] }, { at: [13, 4.7], d: [0, 1], r: [12, 6, 3, 3] }, { at: [0.6, 3.6], d: [1, 0], r: [1, 1, 8, 4] }], posts: [[7.6, 2.8]],
    gates: [{ id: 'g_tank', prop: null, x: 15, y: 3.2, w: 6, h: 1.6, step: 38, foe: ['F31', 'F32'] }],
    props: [['watertank', 10.2, 20.4], ['watertank', 19.6, 20.4], ['watertank', 2.4, 10.4], ['watertank', 6.6, 15.4], ['watertank', 23.4, 10.2], ['watertank', 27.6, 10.6], ['watertank', 27.4, 15.2], ['watertank', 10.2, 2.8], ['watertank', 19.8, 2.8], ['paperlamp', 17.2, 10.6], ['paperlamp', 12.4, 22], ['vents', 24.4, 15.2]],
    nodes: [['wire', 18.6, 22], ['wire', 2.4, 14.6], ['feather', 25.6, 9.6], ['ribbon', 13, 10.2]], wild: [['F31', 5, 12.4, 1], ['F30', 25.4, 12.8, 1]], chests: [['c23', 25.8, 15]],
  },
  mast: {
    th: 'ยอดเสาสัญญาณ', w: 28, h: 21, set: 'roof', seed: 353, region: 4, dim: true, music: 'battle',
    voids: [[0, 0, 28, 21]], roofs: [[4, 4, 19, 13], [26, 7, 2, 6]], plaza: [[9, 8, 10, 7]], roads: [[[13, 21], [13, 14]]],
    exits: [{ side: 'S', at: 13, to: 'tanks', x: 15, y: 1.8 }], fans: [{ at: [20.6, 9], lanes: [{ d: [1, 0], r: [23, 7, 3, 3] }] }], vents: [{ at: [27, 12.6], d: [-1, 0], r: [23, 10, 3, 3] }], posts: [],
    props: [['b_mast', 14, 8], ['dish', 9.6, 7.4], ['dish', 18.4, 7.4], ['mail', 6.4, 8.6], ['antenna', 5.4, 15.6], ['paperlamp', 9.6, 14.4], ['paperlamp', 18.6, 14.4]],
    nodes: [['feather', 5.6, 12], ['wire', 21.6, 15.6], ['ribbon', 20.6, 6]], wild: [['F33', 6.6, 13.8, 1], ['F33', 20.4, 13, 1]], chests: [['c24', 27, 9]],
  },
  ...all('maps'),
}
// the rails of the forest: heaps to run into, clearings that only the car reaches
for (const [id, q] of Object.entries(RAILS)) { const M = MAPS[id]; M.old = [M.nodes.length, M.chests.length]; M.rails = q; M.nodes = [...M.nodes, ...q.heaps]; if (q.chests) M.chests = [...M.chests, ...q.chests]; if (q.hedges) M.hedges = q.hedges; M.hk = 'thorns' }
for (const [id, q] of Object.entries(BALLS)) { const M = MAPS[id]; M.old = [M.nodes.length, M.chests?.length ?? 0]; M.balls = q.at; M.nodes = [...M.nodes, ...q.hit] }
/** maps whose ground changes: with the tide, or with the time (region 6: 1 = now, 0 = long ago) */
export const tidal = (id) => !!(MAPS[id].flats || MAPS[id].rafts || MAPS[id].twin)
/** what is there at this time: whatever ends in 'now' or 'then' belongs to one of the two only */
const ERA = ['then', 'now']
export const inEra = (q, high = 1) => { const e = q.at(-1); return !ERA.includes(e) || e === ERA[high ? 1 : 0] }

/** ground cells, things on it and where one can walk (16 px squares) */
const cache = {}
export function build(id, high = 1) {
  const ck = tidal(id) ? `${id}:${high ? 1 : 0}` : id; if (cache[ck]) return cache[ck]
  const M0 = MAPS[id], of = (l) => l && l.filter((q) => inEra(q, high)), m = M0.twin ? { ...M0, props: of(M0.props), hedges: of(M0.hedges), planks: of(M0.planks), fields: of(M0.fields) } : M0, { w, h } = m, g = Array.from({ length: h }, () => Array(w).fill(m.base || '.')), r = rng(m.seed * 7919)
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c }
  const line = (pts, wide, c) => { for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [e, f] = pts[i], n = Math.max(Math.abs(e - a), Math.abs(f - b)) * 2 || 1; for (let k = 0; k <= n; k++) { const x = Math.floor(a + ((e - a) * k) / n), y = Math.floor(b + ((f - b) * k) / n); for (let i2 = 0; i2 < wide; i2++) for (let j = 0; j < wide; j++) put(x + i2, y + j, c) } } }
  const rect = (list, c) => { for (const [x, y, a, b] of list || []) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) put(x + i, y + j, c) }
  rect(m.voids, 'v'); rect(m.roofs, '.'); rect(m.halls, '.'); rect(m.nights, 'n'); rect(m.pits, 'v'); rect(m.walls, 'w'); rect(m.blocks, 'h')
  for (const p of m.roads || []) line(p, 2, ',')
  rect(m.rooms, ','); rect(m.seas, '~'); rect(m.pools, '~'); rect(m.isles, '.')
  rect(m.ice, 'i'); rect(m.floes, '.'); if (m.set === 'cave') rect(m.floes, ',')
  for (const p of m.tracks || []) line(p, 2, ',')
  rect(m.flats, high ? '~' : ','); rect(m.rafts, high ? '=' : '~')
  if (m.isles) for (const p of m.roads || []) line(p.filter(([, y]) => y < 3).length === p.length ? p : [], 2, ',')
  for (const p of m.water || []) line(p, 2, '~')
  for (const [x, y, a, b] of m.plaza || []) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) put(x + i, y + j, '#')
  if (m.bridge) { const [x, y, a, b] = m.bridge; for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) if (g[y + j]?.[x + i] === '~') g[y + j][x + i] = '=' }
  rect(m.fields, ','); rect(m.planks, '='); rect(m.hedges, 'h'); rect(m.panes, 'p'); for (const d of m.doors || []) rect([d.r], ',')
  const belt = Array.from({ length: h }, () => Array(w).fill(-1)); (m.belts || []).forEach((b, i) => { rect([b.r], 'b'); const [x, y, a, c] = b.r; for (let j = 0; j < c; j++) for (let k = 0; k < a; k++) if (belt[y + j]) belt[y + j][x + k] = i })
  const at = (x, y) => g[Math.max(0, Math.min(h - 1, y))][Math.max(0, Math.min(w - 1, x))]
  // corners: a corner belongs to the lower ground when any cell around it does
  const corner = (test) => Array.from({ length: h + 1 }, (_, y) => Array.from({ length: w + 1 }, (_, x) => ([[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].some(([a, b]) => test(at(a, b))) ? 0 : 1)))
  const low = corner((c) => c === ',' || (m.set === 'cave' && c === 'i')), wet = corner((c) => c === '~' || c === '='), deep = corner((c) => c === '~'), stone = corner((c) => c === '#')
  const block = Array.from({ length: h * 2 }, (_, y) => Array.from({ length: w * 2 }, (_, x) => { const v = [(y + 1) >> 1, (x + 1) >> 1], c = at(x >> 1, y >> 1); return m.set === 'cave' && !(m.seas && deep[v[0]][v[1]] === 0) && c !== '=' ? low[v[0]][v[1]] === 1 : 'vwhp'.includes(c) || (deep[v[0]][v[1]] === 0 && c !== '=') ? 1 : 0 }).map((v) => (v ? 1 : 0)))
  const things = [], foot = (k, x, y) => { const [, , hw, d] = PROP[k]; if (!hw) return; for (let b = Math.floor((y * 32 - d) / 16); b <= Math.floor((y * 32 - 1) / 16); b++) for (let a = Math.floor((x * 32 - hw) / 16); a <= Math.floor((x * 32 + hw - 1) / 16); a++) if (block[b]?.[a] != null) block[b][a] = 1 }
  const add = (k, x, y, extra) => { things.push({ k, x: x * 32, y: y * 32, ...extra }); foot(k, x, y) }
  for (const [k, x, y] of m.props || []) add(k, x, y)
  for (const v of m.vents || []) add('vents', v.at[0], v.at[1])
  for (const [x, y] of m.posts || []) things.push({ k: 'antenna', x: x * 32, y: y * 32 + 10 })
  for (const [x, y] of m.rocks || []) { things.push({ k: 'icerock', x: x * 32 + 16, y: y * 32 + 31 }); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) block[y * 2 + b][x * 2 + a] = 1 }
  // machines and mirrors have a foot; closed rows are filled with what grows or stands there
  for (const l of m.levers || []) foot('lever0', ...l.at)
  for (const q of m.rays || []) foot('rayr', q.at[0] + 0.5, q.at[1] + 0.9)
  for (const [x, y] of m.mirrors || []) foot('mirror0', x + 0.5, y + 0.9)
  for (const [x, y] of m.stars || []) foot('star0', x + 0.5, y + 0.85)
  const rows = (list, kinds, step) => { for (const [x, y, a, b] of list || []) for (let j = 0.98; j <= b + 0.5; j += 1) for (let i = 0; i < Math.max(1, Math.round(a / step)); i++) { const n = Math.max(1, Math.round(a / step)); things.push({ k: kinds[Math.floor(x + y + i * 3 + j) % kinds.length], x: (x + ((i + 0.5) * a) / n + (j % 2 > 1 ? 0.2 : 0)) * 32, y: (y + j) * 32, row: 1 }) } }
  if (m.set === 'train') { rows(m.hedges, high ? ['trunk'] : ['flowerbed'], 1.9); rows(m.blocks, ['trunk'], 1.9) } else rows(m.hedges, m.hk ? [m.hk] : high ? ['bramble'] : ['flowerbed'], 1.75)
  // keep trees off the ways, the water and everything placed by hand
  const spots = [...(m.props || []).map((p) => [p[1], p[2]]), ...(m.nodes || []).slice(0, m.old?.[0]).map((p) => [p[1], p[2]]), ...(m.wild || []).map((p) => [p[1], p[2]]), ...(m.chests || []).slice(0, m.old?.[1]).map((p) => [p[1], p[2]]), ...(m.gates || []).map((p) => [p.x, p.y]), ...(m.wheels || []), ...(m.fans || []).map((f) => f.at), ...(m.levers || []).map((f) => f.at), ...Object.values(m.lots || {}), ...(m.lamps || []), ...(m.clear || []), ...(PEOPLE_AT[id] || [])]
  const free = (x, y, d) => { for (let j = -d; j <= Math.max(1, d - 1); j++) for (let i = -d; i <= d; i++) if (at(Math.floor(x) + i, Math.floor(y) + j) !== '.') return false; return true }
  // rails and what was set by hand go before a tree that grew there by chance
  const T = m.rails && railsOf({ id, rails: m.rails }), dec = DECOR[id] || [], late = [...(m.nodes || []).slice(m.old?.[0] ?? 99), ...(m.chests || []).slice(m.old?.[1] ?? 99)]
  const taken = (k, x, y) => { const f = PROP[k][2] / 32; return (T && nearRail(T, x * 32, (y - 0.2) * 32)[2] < 26 + f * 26) || late.some((q) => Math.hypot(q[1] - x, q[2] - y) < 1 + f) || dec.some(([q, a, b]) => { const w = (PROP[q][0] + PROP[k][0]) / 64; return Math.abs(a - x) < w * 0.72 && Math.abs(b - y) < 0.95 + (b < y && PROP[k][1] > 70 ? 0.9 : 0) }) }
  if (m.border) {
    const ring = []; for (let x = 0; x <= w; x += 1.7) ring.push([x, 1.5], [x, h + 0.4]); for (let y = 2.6; y < h; y += 1.7) ring.push([0.5, y], [w - 0.5, y])
    for (const [x, y] of ring) { const jx = x + (r() - 0.5) * 0.5, jy = y + (r() - 0.5) * 0.5, gap = at(Math.floor(jx), Math.min(h - 1, Math.floor(jy))) !== '.' || at(Math.floor(jx + 0.9), Math.min(h - 1, Math.floor(jy))) !== '.' || at(Math.floor(jx - 0.9), Math.min(h - 1, Math.floor(jy))) !== '.'; if (!gap) things.push({ k: m.border[Math.floor(r() * m.border.length)], x: jx * 32, y: jy * 32, wall: 1 }) }
    for (let y = 0; y < h * 2; y++) for (let x = 0; x < w * 2; x++) if ((x < 3 || y < 3 || x >= w * 2 - 3 || y >= h * 2 - 2) && at(x >> 1, y >> 1) === '.') block[y][x] = 1
  }
  for (const [k, n] of Object.entries(m.scatter || {})) for (let i = 0, t = 0; i < n && t < 400; t++) {
    const x = 2.5 + r() * (w - 5), y = 3.5 + r() * (h - 5.5), big = PROP[k][0] > 70
    if (!free(x, y, k === 'flowers' ? 1 : 2) || spots.some(([a, b]) => Math.hypot(a - x, (b - y) * 1.2) < (big ? 2.6 : 1.8)) || things.some((o) => !o.wall && Math.hypot(o.x / 32 - x, o.y / 32 - y) < (big && PROP[o.k][0] > 70 ? 2.4 : 1.5))) continue
    if (taken(k, x, y)) things.push({ k, x: x * 32, y: y * 32, gone: 1 }); else add(k, x, y)
    i++
  }
  for (const [k, x, y] of dec) add(k, x, y, { dec: 1 })
  if (T) for (const n of T.N.keys()) { const on = T.E.map((e, i) => [e, i]).filter(([e]) => e.a === n || e.b === n), [x, y] = T.N[n]; if (on.length > 1) { things.push({ k: 'switch', x: x - 6, y: y - 20 }); continue } const [i, j] = leave(T, on[0][1], n); things.push({ k: 'buffer', x: x - i * 34, y: y - j * 30 + 9 }); if (T.halts.includes(n)) things.push({ k: 'halt', x: x + i * 26, y: y + j * 40 - 16 }) }
  if (things.some((o) => o.gone)) things.splice(0, things.length, ...things.filter((o) => !o.gone))
  return (cache[ck] = { id, high, ...m, air: !!(m.fans || m.vents), g, belt, low, wet, stone, block, things, px: w * 32, py: h * 32 })
}
export const tile = (v, x, y) => v[y][x] * 8 + v[y][x + 1] * 4 + v[y + 1][x] * 2 + v[y + 1][x + 1]

/** where people may stand (kept clear of trees) */
export const PEOPLE_AT = { ...all('peopleAt'), town: [[15.4, 10.4], [20, 12], [14.5, 13], [9, 12], [24, 13], [19, 9], [22.6, 8], [23.4, 11], [15.4, 17.4], [30, 13.6], [13.4, 22], [21.6, 22.2], [21.4, 28.2], [14.4, 28.4], [9, 34.6], [24.6, 34.8], [20.8, 34.6]], dune: [[18.6, 5], [12, 10.6]], port: [[18.6, 12.4], [20.6, 11.6], [12, 12.4]], flats: [[3.4, 9.6]], pass: [[31, 13.4]], snowst: [[20, 13], [14, 13.6], [12.6, 15.2], [22.6, 14.6], [28.6, 13.4]], lake: [[13.6, 24.6]], eaves: [[3.6, 19.6], [16.4, 3]], roofs: [[14, 12], [18.4, 12.4], [16.4, 13.8], [7, 11.6], [24, 11.4], [13.4, 13.6]], lines: [[21.6, 23.8]], tanks: [[17, 21.4]], mast: [], tunnel: [], peak: [], grotto: [], cape: [[7, 9.6]], edge: [[13, 8]], stream: [[5, 8], [11.4, 8], [18.6, 8.6]], village: [[11, 11], [17, 12], [22, 8]], fork: [[17, 9], [19, 16]], cave: [[6, 4.4], [19, 12.8]], deep: [[8.6, 5], [29, 10]], tower: [[13, 9.4], [10, 15]] }

/** can a foot (half width a, depth b) stand at x, y? `extra` = closed gates */
export function walkable(m, x, y, extra = []) {
  if (x < 6 || y < 14 || x > m.px - 6 || y > m.py - 2) return false
  for (const [dx, dy] of [[-9, -1], [9, -1], [-9, -9], [9, -9]]) if (m.block[Math.floor((y + dy) / 16)]?.[Math.floor((x + dx) / 16)] !== 0) return false
  return !extra.some((g) => Math.abs(x - g.x * 32) < (g.w * 32) / 2 && Math.abs(y - g.y * 32) < (g.h || 1.1) * 16)
}
/** an exit that a step of the story still keeps shut, however one gets to it (a roof has no trees beside the gate) */
export const exitShut = (e, w) => e.step != null && w.step <= e.step
/** the exit under a foot that leaves the map, or null */
export function exitAt(m, x, y) {
  return m.exits.find((e) => (!(m.voids || m.base || m.exits.some((o) => o !== e && o.side === e.side)) || Math.abs((e.side === 'E' || e.side === 'W' ? y : x) - (e.at + 1) * 32) < 52) && ((e.side === 'E' && x > m.px - 20) || (e.side === 'W' && x < 20) || (e.side === 'N' && y < 30) || (e.side === 'S' && y > m.py - 12))) || null
}
export const exitSpot = (m, e) => (e.side === 'E' ? [m.px - 30, (e.at + 1) * 32] : e.side === 'W' ? [30, (e.at + 1) * 32] : e.side === 'N' ? [(e.at + 1) * 32, 40] : [(e.at + 1) * 32, m.py - 24])

const fastCell = (m, x, y) => { const [a, b] = cellAt(x, y), i = m.belt[b]?.[a] ?? -1; return i >= 0 && !!m.belts[i].fast }
/** a way around things on the 16 px squares (A*), as points; null when there is none */
export function findPath(m, from, to, extra = [], max = 2600) {
  const S = 16, W = m.w * 2, H = m.h * 2, c = (v) => Math.floor(v / S), ok = (x, y) => walkable(m, x * S + 8, y * S + 12, extra) && !(m.ice && icy(m, x * S + 8, y * S + 12)) && !(m.belts && fastCell(m, x * S + 8, y * S + 12)) // nobody plans a walk over ice or onto a fast belt
  const s = [c(from[0]), c(from[1] - 4)]; let t = [c(to[0]), c(to[1] - 4)]
  if (!ok(...t)) { let best = null; for (let d = 1; d < 7 && !best; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (ok(t[0] + i, t[1] + j) && (!best || Math.hypot(i, j) < best[2])) best = [t[0] + i, t[1] + j, Math.hypot(i, j)]; if (!best) return null; t = best }
  const id = (x, y) => y * W + x, G = new Map([[id(...s), 0]]), prev = new Map(), open = [[0, ...s]], h = (x, y) => Math.hypot(x - t[0], y - t[1])
  for (let n = 0; open.length && n < max; n++) {
    let b = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[b][0]) b = i
    const [, x, y] = open.splice(b, 1)[0]
    if (x === t[0] && y === t[1]) { const out = [[x * S + 8, y * S + 12]]; let k = id(x, y); while (prev.has(k)) { k = prev.get(k); out.unshift([(k % W) * S + 8, Math.floor(k / W) * S + 12]) } return out.slice(1) }
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const a = x + i, z = y + j; if (a < 0 || z < 0 || a >= W || z >= H || !ok(a, z) || (i && j && (!ok(x + i, y) || !ok(x, y + j)))) continue
      const g = G.get(id(x, y)) + (i && j ? 1.41 : 1), k = id(a, z); if (g < (G.get(k) ?? 1e9)) { G.set(k, g); prev.set(k, id(x, y)); open.push([g + h(a, z), a, z]) }
    }
  }
  return null
}
/** the next exit to take from map a to map b */
export function wayTo(a, b) {
  if (a === b) return null
  const q = [[a, null]], seen = new Set([a])
  while (q.length) { const [m, first] = q.shift(); for (const e of MAPS[m].exits) { if (seen.has(e.to)) continue; seen.add(e.to); const f = first || e; if (e.to === b) return f; q.push([e.to, f]) } }
  return null
}

/** places in the town for those who live there: spread out, on open ground, away from doors, signs and people */
let spread = null
export function homes() {
  if (spread) return spread
  const m = build('town'), busy = [...Object.values(m.lots).map(([x, y]) => [x, y - 0.6, 3.2]), ...m.lamps.map(([x, y]) => [x, y, 1.2]), ...PEOPLE_AT.town.map(([x, y]) => [x, y, 1.7]), ...m.exits.map((e) => [e.side === 'E' ? m.w : 0, e.at, 3]), [17, 5, 3.4], [20.6, 9.4, 1.4], [13.4, 9.2, 1.4], [17.5, 13, 1.6]], r = rng(977), out = []
  for (let t = 0; t < 12000 && out.length < 62; t++) { const x = 3.5 + r() * (m.w - 7), y = 5 + r() * (m.h - 8), near = Math.hypot(x - 17, (y - 11) * 1.2); if (near > 6 + t / 160 || !walkable(m, x * 32, y * 32) || busy.some(([a, b, d]) => Math.hypot(a - x, (b - y) * 1.2) < d) || out.some(([a, b]) => Math.hypot(a - x, (b - y) * 1.3) < 3)) continue; out.push([+x.toFixed(2), +y.toFixed(2)]) }
  return (spread = out)
}

/** the ways still shut on a map: a story step opens it, or it is broken open once */
export const shutGates = (map, w) => (MAPS[map].gates || []).filter((g) => (g.step != null ? w.step <= g.step : !w.done[g.id]))
/** footprints to follow, in order */
export const TRAILS = { t1: ['stream', [[21, 11.6], [24, 7.4], [28.6, 11.8]]], t2: ['fork', [[6, 13.8], [21, 13.8], [28, 11.4]]], t3: ['flats', [[14.6, 11.4], [22.8, 12], [29.6, 13]]], t4: ['pass', [[24.4, 8.4], [21.5, 15.4], [6.6, 10.8]]], t5: ['lake', [[9, 10.8], [23, 10.8], [13.4, 3.8]]], t6: ['lines', [[5.4, 20.4], [30.4, 20.6], [7.6, 6.2]]], ...all('trails') }

/* ---------- ice ---------- */
/** the cell under a foot, and the middle of a cell for a foot */
export const cellAt = (x, y) => [Math.floor(x / 32), Math.floor((y - 5) / 32)]
export const midOf = (cx, cy) => [cx * 32 + 16, cy * 32 + 21]
export const icy = (m, x, y) => { const [a, b] = cellAt(x, y); return m.g[b]?.[a] === 'i' }
/** where a slide from a cell ends: on until a rock, the shore (one cell in) or something standing there. n = cells moved */
export function slide(m, cx, cy, dx, dy, extra = []) {
  let x = cx, y = cy, n = 0, hit = false
  for (; n < 60;) { const a = x + dx, b = y + dy, [px, py] = midOf(a, b); if (!walkable(m, px, py, extra)) { hit = true; break } x = a; y = b; n++; if (m.g[b][a] !== 'i') break }
  return { x, y, n, hit }
}
const FOUR = [[1, 0], [-1, 0], [0, 1], [0, -1]]
/** every cell one can stand on from here, sliding and walking; the value is how he got there: [from cell, direction, slides so far] */
export function iceReach(m, x, y, extra = []) {
  const s = cellAt(x, y), id = (a, b) => b * m.w + a, seen = new Map([[id(...s), null]]); let q = [[...s, 0]]
  while (q.length) { const later = []; for (let i = 0; i < q.length; i++) { const [a, b, k] = q[i], on = m.g[b]?.[a] === 'i'; for (const [dx, dy] of FOUR) { const c = [a + dx, b + dy]; let to = c, cost = 0; if (on || m.g[c[1]]?.[c[0]] === 'i') { const r = slide(m, a, b, dx, dy, extra); if (!r.n) continue; to = [r.x, r.y]; cost = 1 } else if (!walkable(m, ...midOf(...c), extra)) continue; const j = id(...to); if (seen.has(j)) continue; if (cost) { later.push([a, b, dx, dy, to, k + 1]); continue } seen.set(j, [a, b, dx, dy, k]); q.push([...to, k]) } } q = []; for (const [a, b, dx, dy, to, k] of later) { const j = id(...to); if (seen.has(j)) continue; seen.set(j, [a, b, dx, dy, k]); q.push([...to, k]) } }
  return seen
}
/** the next slide on the way to a place: { x, y } to look at, or null */
export function iceHint(m, from, to, extra = []) {
  const seen = iceReach(m, from[0], from[1], extra), id = (a, b) => b * m.w + a, [tx, ty] = cellAt(to[0], to[1]), me = id(...cellAt(from[0], from[1])); let best = null
  for (const j of seen.keys()) { const a = j % m.w, b = Math.floor(j / m.w), d = Math.hypot(a - tx, b - ty); if (d < 2 && (!best || d < best[1])) best = [j, d] }
  if (!best) return null
  let j = best[0], last = null; while (j !== me) { const p = seen.get(j); if (!p) break; const on = m.g[Math.floor(j / m.w)][j % m.w] === 'i' || m.g[p[1]][p[0]] === 'i' || m.g[p[1] + p[3]]?.[p[0] + p[2]] === 'i'; if (on) last = p; j = id(p[0], p[1]) }
  if (!last) return null
  // at the edge already: point along the slide; else at the place where the slide starts
  const [mx, my] = cellAt(from[0], from[1]); return Math.hypot(last[0] - mx, last[1] - my) < 1.5 ? { x: (last[0] + last[2] * 2.2) * 32 + 16, y: (last[1] + last[3] * 2.2) * 32 + 21, dir: [last[2], last[3]] } : { x: last[0] * 32 + 16, y: last[1] * 32 + 21 }
}
