/**
 * The land behind the Gate (owner 24 Dec 2026: our own maps, in the LifeQuest style). Pure data and geometry, no names:
 * people and wild ones are ids here, who they are is private data (pack lq/world1.json).
 * A map is cells of 32 px. Ground types: '.' upper (grass, moss, cave wall), ',' lower (path, soil, cave floor), '#' stone
 * plaza, '~' water, '=' bridge. Tiles are corner sets (public/sprites/dw_t_*.png, index NW8 NE4 SW2 SE1, 1 = upper).
 */
export const CELL = 32
const rng = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 } }
/** what stands on a map: [width, height, half width of the foot, depth of the foot] in px; foot 0 = walk through */
export const PROP = {
  oak: [80, 102, 14, 12], pine: [50, 104, 10, 10], deeptree: [105, 126, 26, 16], bush: [52, 45, 20, 12], flowers: [52, 41, 0, 0], reeds: [49, 53, 14, 8], fence: [51, 38, 24, 8],
  boulder: [54, 48, 26, 18], sign: [41, 50, 8, 6], lamp0: [32, 55, 6, 5], lamp1: [18, 56, 6, 5], flag: [33, 53, 5, 5], crystal: [44, 49, 18, 10], jar: [24, 36, 0, 0], bridge: [58, 56, 0, 0],
  n_stump: [52, 46, 16, 9], n_vine: [57, 40, 0, 0], n_dew: [39, 46, 14, 8], n_scrap: [56, 51, 18, 10],
  n_drift: [51, 38, 16, 8], n_shell: [45, 34, 0, 0], n_salt: [46, 43, 14, 8], kelp: [49, 52, 0, 0], coral: [52, 51, 16, 10], tiderock: [50, 39, 20, 12], crate: [57, 47, 22, 14], anchor: [47, 50, 16, 8], rowboat: [56, 47, 24, 14], lifebuoy: [37, 53, 8, 6], post: [26, 47, 8, 6],
  wheel: [32, 49, 12, 8], oldclock: [51, 42, 20, 10], duneg: [48, 52, 0, 0], buoy: [32, 54, 0, 0], raft: [58, 44, 0, 0], palm: [72, 109, 9, 9], b_light: [60, 153, 26, 24], b_port: [98, 95, 44, 30], b_clock: [114, 120, 44, 34], b_stage: [119, 100, 48, 32],
  b_smith: [115, 98, 42, 34], b_kitchen: [106, 106, 40, 34], b_tailor: [118, 91, 48, 26], b_shop: [116, 100, 42, 34], b_yard: [124, 98, 54, 46], b_ruin: [120, 94, 46, 30], b_station: [126, 110, 52, 40], b_tower: [92, 150, 34, 30], b_hut: [108, 119, 42, 36],
}
/** things to gather: what they give and how long until they grow again (ms) */
export const NODES = { stump: { give: 'm_chip', n: [1, 2], th: 'ตอไม้เรืองแสง' }, vine: { give: 'm_vine', n: [1, 2], th: 'กอเถาวัลย์' }, dew: { give: 'm_dew', n: [1, 2], th: 'หินน้ำค้าง' }, scrap: { give: 'm_rail', n: [1, 2], th: 'กองเศษราง' }, drift: { give: 'm_drift', n: [1, 2], th: 'ท่อนไม้ลอยน้ำ' }, shell: { give: 'm_shell', n: [1, 2], th: 'กองเปลือกหอย' }, salt: { give: 'm_salt', n: [1, 2], th: 'ผลึกเกลือ' } }
export const REGROW = 4 * 60e3

/* ---------- region 1: the junction town and the old rail forest ---------- */
export const MAPS = {
  town: {
    th: 'เมืองชุมทาง', w: 34, h: 22, set: 'path', seed: 5, safe: true, music: 'town',
    plaza: [[11, 6, 12, 10]], roads: [[[22, 11], [34, 11]], [[11, 9], [6, 9]], [[22, 8], [28, 8]], [[11, 14], [6, 17]], [[22, 15], [28, 18]], [[17, 15], [17, 20]]],
    border: ['oak', 'pine'], scatter: { oak: 5, pine: 4, bush: 7, flowers: 14 },
    exits: [{ side: 'E', at: 11, to: 'edge', x: 2, y: 9 }],
    props: [['b_station', 17, 6.4]], lots: { smith: [6, 9], kitchen: [28, 8], tailor: [6, 17], shop: [28, 18], yard: [17, 20.4], clock: [10.6, 5.5], stage: [23.4, 5.3] },
    lamps: [[12.5, 7.6], [21.5, 7.6], [12.5, 15.4], [21.5, 15.4]],
  },
  edge: {
    th: 'ชายป่ารางเก่า', w: 32, h: 20, set: 'path', seed: 11,
    roads: [[[0, 9], [10, 9], [17, 7], [32, 8]], [[17, 7], [18, 0]], [[10, 9], [12, 15]]], border: ['oak', 'pine'], scatter: { oak: 9, pine: 8, bush: 9, flowers: 16 },
    exits: [{ side: 'W', at: 9, to: 'town', x: 31.5, y: 11.5 }, { side: 'E', at: 8, to: 'stream', x: 2, y: 9.5 }, { side: 'N', at: 18, to: 'village', x: 14.5, y: 16 }],
    props: [['sign', 15, 9.6], ['fence', 5, 7.6], ['fence', 6.6, 7.6]],
    nodes: [['scrap', 7, 12], ['scrap', 13, 16], ['scrap', 26, 5], ['stump', 23, 12], ['vine', 27, 14]],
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
    exits: [{ side: 'W', at: 9, to: 'edge', x: 29.8, y: 8.8 }, { side: 'E', at: 10, to: 'fork', x: 2, y: 11 }, { side: 'S', at: 25, to: 'dune', x: 17, y: 2.8 }],
    props: [['reeds', 12.6, 5], ['reeds', 19, 14], ['reeds', 13, 15]], nodes: [['stump', 6, 5], ['stump', 9, 14], ['vine', 4, 14], ['vine', 11, 4], ['dew', 24, 5], ['scrap', 29.4, 15]],
    wild: [['F3', 7, 12, 3], ['F4', 10, 6, 3], ['F4', 22, 13, 3]], chests: [['c3', 28.4, 3.4]],
  },
  fork: {
    th: 'ทางแยกรากยักษ์', w: 32, h: 22, set: 'path', seed: 43,
    roads: [[[0, 11], [15, 11], [32, 12]], [[15, 11], [14, 0]], [[15, 11], [18, 18]]], border: ['pine', 'oak', 'oak'], scatter: { oak: 11, pine: 6, bush: 9, flowers: 10 },
    exits: [{ side: 'W', at: 11, to: 'stream', x: 29.8, y: 10.6 }, { side: 'E', at: 12, to: 'deep', x: 2, y: 13 }, { side: 'N', at: 14, to: 'cave', x: 12, y: 15.4, dark: true }],
    props: [['sign', 12.4, 9.8]], gates: [{ id: 'g_rock', prop: 'boulder', x: 14.5, y: 4.4, w: 3, skill: ['strike', 'wall'], tool: 'k_pick' }],
    nodes: [['dew', 5, 5], ['dew', 27, 6], ['stump', 8, 16], ['scrap', 24, 17], ['vine', 20, 6]], wild: [['F5', 9, 8, 2], ['F5', 22, 8, 3], ['F2', 24, 15, 3]], chests: [['c4', 18.4, 19]],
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
    exits: [{ side: 'W', at: 13, to: 'fork', x: 29.8, y: 12.6 }, { side: 'N', at: 25, to: 'tower', x: 13.5, y: 16 }],
    gates: [{ id: 'g_deep', prop: null, x: 25.9, y: 3.8, w: 5, step: 10, foe: ['F7', 'F9'] }],
    nodes: [['stump', 13, 7], ['stump', 28, 13], ['vine', 5, 16], ['scrap', 30, 6]], wild: [['F7', 14, 13, 3], ['F9', 22, 18, 3, 'night'], ['F8', 7, 5, 1, 'boss']], chests: [['c6', 21, 19]],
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
}
/** maps whose ground changes with the tide */
export const tidal = (id) => !!(MAPS[id].flats || MAPS[id].rafts)

/** ground cells, things on it and where one can walk (16 px squares) */
const cache = {}
export function build(id, high = 1) {
  const ck = tidal(id) ? `${id}:${high ? 1 : 0}` : id; if (cache[ck]) return cache[ck]
  const m = MAPS[id], { w, h } = m, g = Array.from({ length: h }, () => Array(w).fill('.')), r = rng(m.seed * 7919)
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c }
  const line = (pts, wide, c) => { for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [e, f] = pts[i], n = Math.max(Math.abs(e - a), Math.abs(f - b)) * 2 || 1; for (let k = 0; k <= n; k++) { const x = Math.floor(a + ((e - a) * k) / n), y = Math.floor(b + ((f - b) * k) / n); for (let i2 = 0; i2 < wide; i2++) for (let j = 0; j < wide; j++) put(x + i2, y + j, c) } } }
  const rect = (list, c) => { for (const [x, y, a, b] of list || []) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) put(x + i, y + j, c) }
  for (const p of m.roads || []) line(p, 2, ',')
  rect(m.rooms, ','); rect(m.seas, '~'); rect(m.pools, '~'); rect(m.isles, '.')
  rect(m.flats, high ? '~' : ','); rect(m.rafts, high ? '=' : '~')
  if (m.isles) for (const p of m.roads || []) line(p.filter(([, y]) => y < 3).length === p.length ? p : [], 2, ',')
  for (const p of m.water || []) line(p, 2, '~')
  for (const [x, y, a, b] of m.plaza || []) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) put(x + i, y + j, '#')
  if (m.bridge) { const [x, y, a, b] = m.bridge; for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) if (g[y + j]?.[x + i] === '~') g[y + j][x + i] = '=' }
  const at = (x, y) => g[Math.max(0, Math.min(h - 1, y))][Math.max(0, Math.min(w - 1, x))]
  // corners: a corner belongs to the lower ground when any cell around it does
  const corner = (test) => Array.from({ length: h + 1 }, (_, y) => Array.from({ length: w + 1 }, (_, x) => ([[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].some(([a, b]) => test(at(a, b))) ? 0 : 1)))
  const low = corner((c) => c === ','), wet = corner((c) => c === '~' || c === '='), deep = corner((c) => c === '~'), stone = corner((c) => c === '#')
  const block = Array.from({ length: h * 2 }, (_, y) => Array.from({ length: w * 2 }, (_, x) => { const v = [(y + 1) >> 1, (x + 1) >> 1], c = at(x >> 1, y >> 1); return m.set === 'cave' && !(m.seas && deep[v[0]][v[1]] === 0) && c !== '=' ? low[v[0]][v[1]] === 1 : deep[v[0]][v[1]] === 0 && c !== '=' ? 1 : 0 }).map((v) => (v ? 1 : 0)))
  const things = [], foot = (k, x, y) => { const [, , hw, d] = PROP[k]; if (!hw) return; for (let b = Math.floor((y * 32 - d) / 16); b <= Math.floor((y * 32 - 1) / 16); b++) for (let a = Math.floor((x * 32 - hw) / 16); a <= Math.floor((x * 32 + hw - 1) / 16); a++) if (block[b]?.[a] != null) block[b][a] = 1 }
  const add = (k, x, y, extra) => { things.push({ k, x: x * 32, y: y * 32, ...extra }); foot(k, x, y) }
  for (const [k, x, y] of m.props || []) add(k, x, y)
  // keep trees off the ways, the water and everything placed by hand
  const spots = [...(m.props || []).map((p) => [p[1], p[2]]), ...(m.nodes || []).map((p) => [p[1], p[2]]), ...(m.wild || []).map((p) => [p[1], p[2]]), ...(m.chests || []).map((p) => [p[1], p[2]]), ...(m.gates || []).map((p) => [p.x, p.y]), ...(m.wheels || []), ...Object.values(m.lots || {}), ...(m.lamps || []), ...(PEOPLE_AT[id] || [])]
  const free = (x, y, d) => { for (let j = -d; j <= Math.max(1, d - 1); j++) for (let i = -d; i <= d; i++) if (at(Math.floor(x) + i, Math.floor(y) + j) !== '.') return false; return true }
  if (m.border) {
    const ring = []; for (let x = 0; x <= w; x += 1.7) ring.push([x, 1.5], [x, h + 0.4]); for (let y = 2.6; y < h; y += 1.7) ring.push([0.5, y], [w - 0.5, y])
    for (const [x, y] of ring) { const jx = x + (r() - 0.5) * 0.5, jy = y + (r() - 0.5) * 0.5, gap = at(Math.floor(jx), Math.min(h - 1, Math.floor(jy))) !== '.' || at(Math.floor(jx + 0.9), Math.min(h - 1, Math.floor(jy))) !== '.' || at(Math.floor(jx - 0.9), Math.min(h - 1, Math.floor(jy))) !== '.'; if (!gap) things.push({ k: m.border[Math.floor(r() * m.border.length)], x: jx * 32, y: jy * 32, wall: 1 }) }
    for (let y = 0; y < h * 2; y++) for (let x = 0; x < w * 2; x++) if ((x < 3 || y < 3 || x >= w * 2 - 3 || y >= h * 2 - 2) && at(x >> 1, y >> 1) === '.') block[y][x] = 1
  }
  for (const [k, n] of Object.entries(m.scatter || {})) for (let i = 0, t = 0; i < n && t < 400; t++) {
    const x = 2.5 + r() * (w - 5), y = 3.5 + r() * (h - 5.5), big = PROP[k][0] > 70
    if (!free(x, y, k === 'flowers' ? 1 : 2) || spots.some(([a, b]) => Math.hypot(a - x, (b - y) * 1.2) < (big ? 2.6 : 1.8)) || things.some((o) => !o.wall && Math.hypot(o.x / 32 - x, o.y / 32 - y) < (big && PROP[o.k][0] > 70 ? 2.4 : 1.5))) continue
    add(k, x, y); i++
  }
  return (cache[ck] = { id, high, ...m, g, low, wet, stone, block, things, px: w * 32, py: h * 32 })
}
export const tile = (v, x, y) => v[y][x] * 8 + v[y][x + 1] * 4 + v[y + 1][x] * 2 + v[y + 1][x + 1]

/** where people may stand (kept clear of trees) */
export const PEOPLE_AT = { town: [[15.4, 10.4], [20, 12], [14.5, 13], [9, 12], [24, 13], [19, 9], [22.6, 8]], dune: [[18.6, 5], [12, 10.6]], port: [[18.6, 12.4], [20.6, 11.6], [12, 12.4]], flats: [[3.4, 9.6]], grotto: [], cape: [[7, 9.6]], edge: [[13, 8]], stream: [[5, 8], [11.4, 8], [20, 8.6]], village: [[11, 11], [17, 12], [22, 8]], fork: [[17, 9], [19, 16]], cave: [[6, 4.4], [19, 12.8]], deep: [[8.6, 5], [29, 10]], tower: [[13, 9.4], [10, 15]] }

/** can a foot (half width a, depth b) stand at x, y? `extra` = closed gates */
export function walkable(m, x, y, extra = []) {
  if (x < 6 || y < 14 || x > m.px - 6 || y > m.py - 2) return false
  for (const [dx, dy] of [[-9, -1], [9, -1], [-9, -9], [9, -9]]) if (m.block[Math.floor((y + dy) / 16)]?.[Math.floor((x + dx) / 16)] !== 0) return false
  return !extra.some((g) => Math.abs(x - g.x * 32) < (g.w * 32) / 2 && Math.abs(y - g.y * 32) < (g.h || 1.1) * 16)
}
/** the exit under a foot that leaves the map, or null */
export function exitAt(m, x, y) {
  return m.exits.find((e) => (e.side === 'E' && x > m.px - 20) || (e.side === 'W' && x < 20) || (e.side === 'N' && y < 30) || (e.side === 'S' && y > m.py - 12)) || null
}
export const exitSpot = (m, e) => (e.side === 'E' ? [m.px - 30, (e.at + 1) * 32] : e.side === 'W' ? [30, (e.at + 1) * 32] : e.side === 'N' ? [(e.at + 1) * 32, 40] : [(e.at + 1) * 32, m.py - 24])

/** a way around things on the 16 px squares (A*), as points; null when there is none */
export function findPath(m, from, to, extra = [], max = 2600) {
  const S = 16, W = m.w * 2, H = m.h * 2, c = (v) => Math.floor(v / S), ok = (x, y) => walkable(m, x * S + 8, y * S + 12, extra)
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
  for (let t = 0; t < 4000 && out.length < 30; t++) { const x = 3.5 + r() * (m.w - 7), y = 5 + r() * (m.h - 8), near = Math.hypot(x - 17, (y - 11) * 1.2); if (near > 6 + t / 160 || !walkable(m, x * 32, y * 32) || busy.some(([a, b, d]) => Math.hypot(a - x, (b - y) * 1.2) < d) || out.some(([a, b]) => Math.hypot(a - x, (b - y) * 1.3) < 3)) continue; out.push([+x.toFixed(2), +y.toFixed(2)]) }
  return (spread = out)
}

/** the ways still shut on a map: a story step opens it, or it is broken open once */
export const shutGates = (map, w) => (MAPS[map].gates || []).filter((g) => (g.step != null ? w.step <= g.step : !w.done[g.id]))
/** footprints to follow, in order */
export const TRAILS = { t1: ['stream', [[21, 11.6], [24, 7.4], [28.6, 11.8]]], t2: ['fork', [[6, 13.8], [21, 13.8], [28, 11.4]]], t3: ['flats', [[14.6, 11.4], [22.8, 12], [29.6, 13]]] }
