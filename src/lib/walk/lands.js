/**
 * The world one really walks through (owner 30 Dec 2026: "อยากได้แบบเราลงไปเดินในแมพจริง ๆ"). The town and, first of the eight lands, the deep forest:
 * three maps in a row, named as on the road of the hunt (components/huntRoad.js). Pure data and geometry.
 * Cells: '.' grass or moss, ',' path, '#' stone, '~' water, '=' planks. Positions are in cells; a thing stands with its foot at x, y.
 */
import { CELL } from './grid'
const rng = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 } }
/** what stands on a map: picture, width, height, half width and depth of the foot (0 = walk through) */
const P = (img, w, h, a = 0, b = 0) => ({ img, w, h, a, b })
export const PROP = {
  oak: P('dw_oak', 80, 102, 14, 12), pine: P('dw_pine', 50, 104, 10, 10), deeptree: P('dw_deeptree', 105, 126, 26, 16), bush: P('dw_bush', 52, 45, 20, 12), fern: P('dw_fern', 46, 34), flowers: P('dw_flowers', 52, 41), bluemush: P('dw_bluemush', 45, 53, 10, 8), boulder: P('dw_boulder', 54, 48, 26, 18), fence: P('dw_fence', 51, 38, 24, 8), well: P('dw_well0', 48, 60, 20, 14), hay: P('dw_haystack', 53, 48, 22, 14), veg: P('dw_veg', 69, 39, 32, 18), stumplamp: P('dw_stumplamp', 39, 40, 13, 9), deadtree: P('dw_deadtree', 82, 87, 14, 10), root: P('dw_root', 82, 44, 34, 12), hollow: P('dw_hollow', 55, 42, 24, 12),
  smith: P('wk_smith', 118, 107, 50, 34), alch: P('wk_alch', 116, 108, 48, 34), guild: P('wk_guild', 122, 113, 54, 34), tailor: P('wk_tailor', 120, 109, 52, 34), farm: P('wk_farm', 124, 106, 54, 34), lib: P('wk_lib', 122, 115, 54, 36), bake: P('wk_bake', 120, 105, 52, 34),
  gateL: P(null, 0, 0, 24, 22), gate: P('wk_gate', 132, 118), board: P('wk_board', 76, 76, 32, 8), heap: P('wk_heap', 74, 49, 32, 20), garden: P('wk_garden', 100, 73, 44, 34), fountain: P('wk_fountain', 88, 92, 42, 32), bell: P('wk_bell', 55, 142, 26, 20), pillar: P('wk_pillar', 69, 146, 32, 22), arch: P('wk_arch', 104, 118), market: P('wk_market', 72, 84, 32, 20),
  heart: P('wk_heart', 165, 166, 62, 30), den: P('wk_den', 138, 94, 62, 30), wagon: P('wk_wagon', 88, 65, 38, 20), pots: P('wk_pots', 122, 121, 30, 16), altar: P('wk_altar', 56, 42, 22, 14), tent: P('wk_tent', 93, 56, 40, 20), web: P('wk_web', 79, 92, 20, 12), goblin: P('wk_goblin', 63, 64, 22, 14),
  fire0: P('wk_fire0', 46, 35, 18, 12), fire1: P('wk_fire1', 51, 50, 18, 12), herb: P('wk_herb', 40, 38), fruit: P('wk_fruit', 48, 41, 18, 10), sticks: P('wk_sticks', 44, 33), seed: P('wk_seed', 31, 32), mushbig: P('wk_mushbig', 62, 62, 14, 10), mush: P('wk_mush', 44, 36), log: P('wk_log', 74, 47, 34, 14), rune: P('wk_rune', 47, 50, 18, 12), thorn: P('wk_thorn', 74, 55, 36, 16), lamp: P('wk_lamp', 36, 56, 7, 6), sign: P('wk_sign', 41, 50, 6, 6), grass: P('wk_grass', 48, 46), hides: P('wk_hides', 60, 54, 26, 6), seedbed: P('wk_seedbed', 72, 38),
}
/** things that shine at night and in the dark: how far */
export const LIT = { stumplamp: 74, lamp: 74, heart: 120, altar: 74, rune: 74, smith: 74, bake: 74, lib: 74, guild: 74 }
/** plants that move in the wind, and those that rustle and hide who stands in them */
export const SWAY = { oak: 1, pine: 1, deeptree: 1, pots: 1, bush: 2, fern: 2, flowers: 2, grass: 3, herb: 2, fruit: 1 }, SOFT = new Set(['grass', 'fern', 'flowers', 'herb', 'mush'])

/** where the makers and the others of the town stand; the shop belongs to the maker */
export const FOLK = {
  npc_smith: { x: 7.6, y: 14.4, shop: 'smith' }, npc_alchemist: { x: 7.4, y: 20.6, shop: 'alch' }, npc_guild: { x: 14.2, y: 10.7, shop: 'guild' }, npc_shopgirl: { x: 28.2, y: 14.4, shop: 'tailor' }, npc_farmer: { x: 9.4, y: 27.4, shop: 'farm' }, npc_teacher: { x: 28.4, y: 20.8, shop: 'lib' },
  npc_merchant: { x: 21.6, y: 19.6, shop: 'market' }, npc_guard: { x: 16, y: 5.2, hired: 'guard' }, npc_baker: { x: 26.4, y: 27.4, hired: 'baker' }, npc_bard: { x: 14.6, y: 17.4, hired: 'bard' }, npc_fisher: { x: 21.4, y: 29.6, hired: 'fisher' }, npc_banker: { x: 24, y: 11.6, hired: 'banker' },
}
/**
 * packs: [id, x, y, how far they wander, who]. who: a list of kinds to draw from, see packOf. sleeps = it does not wander and has to be found out.
 * seeds and sights belong to quests (lib/questBook.js). gates are closed until something is done.
 */
export const MAPS = {
  town: {
    th: 'เมืองของเรา', en: 'Town', land: null, w: 36, h: 34, set: 'path', seed: 9, safe: true, music: 'town',
    plaza: [[12, 11, 12, 10]], roads: [[[17, 11], [17, 0]], [[12, 14], [6, 14]], [[24, 14], [30, 14]], [[12, 19], [6, 20]], [[24, 19], [30, 20]], [[17, 21], [17, 29]], [[17, 27], [8, 27]], [[18, 27], [27, 27]]], water: [[[20, 31], [36, 30]]],
    border: ['oak', 'pine', 'oak'], scatter: { oak: 6, bush: 8, flowers: 20 },
    exits: [{ side: 'N', at: 17, to: 'f1', x: 15.6, y: 32.4 }],
    props: [['gate', 18, 4.4], ['gateL', 16.55, 4.3], ['gateL', 19.45, 4.3], ['smith', 5, 13.4], ['alch', 5, 19.6], ['guild', 11.4, 9.9], ['tailor', 31, 13.4], ['lib', 31, 19.8], ['farm', 6.4, 26.4], ['bake', 28.8, 26.4], ['board', 21.4, 12.6], ['market', 23.6, 19.6], ['well', 13.4, 25.2], ['veg', 3.4, 29.6], ['hay', 10.4, 30], ['fence', 5.6, 30.2], ['lamp', 12.8, 12], ['lamp', 23.8, 15.8], ['lamp', 15.8, 22.6], ['lamp', 20.4, 8.4]],
    camps: [['town', 18, 14.6]], board: [21.4, 13.6], works: [18, 17.4],
  },
  f1: {
    th: 'ชายป่า', en: 'Forest Edge', land: 'forest', w: 30, h: 34, set: 'deep', seed: 21, music: 'forest',
    roads: [[[15, 34], [15, 28], [8, 24], [8, 13], [17, 9], [17, 0]], [[15, 28], [22, 25], [22, 12], [17, 9]]], water: [[[0, 18], [12, 19], [18, 18], [30, 19]]], bridge: [[8, 17, 2, 4], [22, 17, 2, 4]],
    border: ['deeptree', 'pine'], scatter: { deeptree: 5, pine: 4, fern: 10, bluemush: 3 }, dim: 0.16,
    exits: [{ side: 'S', at: 15, to: 'town', x: 18, y: 3 }, { side: 'N', at: 17, to: 'f2', x: 14.6, y: 34.4 }],
    gates: [{ id: 'g_bridge', x: 23, y: 19, w: 2.4, h: 2.2, look: 'gap', th: 'สะพานขาด', say: 'ไม้สะพานหายไปครึ่งหนึ่ง ถ้าช่างตีเหล็กได้ไม้กับหินคงซ่อมได้ ตอนนี้อ้อมไปข้ามทางซ้ายก่อน' }],
    props: [['sign', 13.4, 30], ['wagon', 25.6, 23.4], ['grass', 11, 30.4], ['grass', 12.2, 31], ['grass', 19.6, 27.6], ['grass', 5.4, 25.4], ['grass', 5.8, 22.8], ['grass', 11, 14.8], ['grass', 12.2, 15.6], ['grass', 20, 14], ['grass', 19.6, 21.6], ['mush', 24.8, 15], ['stumplamp', 6.6, 15.8], ['hollow', 26, 9.4], ['log', 12.6, 23.6]],
    camps: [['f1a', 11.6, 10.4]],
    packs: [['a', 19.4, 30, 2.6, { one: ['deer', 'raccoon', 'beetle', 'monkey'] }], ['b', 5.6, 28.6, 2.4, ['small', 'small']], ['c', 10.6, 26, 2, ['mushroom_p', 'bat']], ['d', 24.6, 27.4, 2.4, ['goblin', 'monkey']], ['e', 5.4, 20.8, 1.6, ['wolf', 'wolf']], ['f', 25.6, 15.2, 2, ['spider']], ['g', 21, 6.4, 2.4, ['wolf', 'wolf']], ['h', 9.6, 5.4, 2.6, ['fox_fire', 'small']], ['i', 13.8, 14.6, 0, ['treant'], 'sleeps']],
    gather: [['herb', 'herb', 4, 31], ['fruit', 'fruit', 26.6, 30.4], ['sticks', 'wood', 14.4, 6.4], ['herb', 'herb', 26.6, 5.6]], chests: [['c1', 26.8, 21.6]], seeds: [['s1', 3.4, 13.4]],
  },
  f2: {
    th: 'วงเห็ดแดง', en: 'Red Ring', land: 'forest', w: 32, h: 36, set: 'deep', seed: 37, dim: 0.22, music: 'forest',
    roads: [[[14, 36], [14, 30], [22, 26], [22, 20], [14, 17], [7, 14], [8, 7], [16, 5], [17, 0]], [[14, 30], [6, 27], [7, 14]], [[22, 20], [27, 14], [25, 7], [16, 5]]], plaza: [], pools: [[2, 20, 3, 3]],
    border: ['deeptree'], scatter: { deeptree: 6, fern: 12, bluemush: 4, pine: 2 },
    exits: [{ side: 'S', at: 14, to: 'f1', x: 18, y: 2.6 }, { side: 'N', at: 17, to: 'f3', x: 15.6, y: 32.4 }],
    gates: [{ id: 'g_thorn', x: 27.6, y: 11.6, w: 3, h: 1.6, look: 'thorn', th: 'พงหนาม', say: 'หนามพันกันแน่นจนมือสอดไม่เข้า ต้องใช้ไฟของไพร์เผา เมื่อเธออยู่ในทีมให้กดเผาได้เลย', by: 'mage' }],
    props: [['mushbig', 14.4, 20.4], ['mushbig', 16.6, 19.6], ['mushbig', 18.4, 21.2], ['mushbig', 13.8, 23.4], ['mushbig', 18.4, 24.2], ['mushbig', 16.2, 25.2], ['mush', 15.4, 22], ['mush', 17.2, 23.6], ['pots', 26.6, 29.4], ['goblin', 28, 24.4], ['tent', 5, 9.6], ['hides', 3.4, 12.6], ['web', 28.6, 17], ['web', 25.8, 4.8], ['rune', 11.4, 11.4], ['grass', 11, 31.4], ['grass', 9.8, 32], ['grass', 24.6, 22.4], ['grass', 25.6, 23], ['grass', 9.8, 18.8], ['grass', 10.8, 19.6], ['grass', 13, 8.8], ['grass', 19.4, 9], ['grass', 20.4, 9.6]],
    camps: [['f2a', 19.4, 29.8]],
    packs: [['a', 9.4, 29, 2.2, ['mushroom_p', 'small']], ['b', 26.4, 26.4, 2, ['goblin', 'goblin']], ['c', 16, 22.8, 1, ['mushroom_p', 'pixie']], ['d', 27.4, 19, 1.8, ['spider', 'spider']], ['e', 4.6, 17.6, 2, ['wolf', 'wolf', 'wolf']], ['f', 12.4, 14.4, 2, ['owlbear']], ['g', 21.4, 12.4, 2.6, ['deer', 'beetle']], ['h', 20.4, 7.2, 0, ['treant'], 'sleeps'], ['i', 12.4, 6.6, 2, ['bat', 'small']]],
    elite: ['bandit', [[6.6, 11.6], [8, 8], [15, 6], [13, 12], [8, 15]]],
    gather: [['herb', 'herb', 28.6, 32], ['fruit', 'fruit', 3.6, 31.6], ['sticks', 'wood', 29, 8.2], ['herb', 'herb', 2.8, 6]], chests: [['c2', 28.4, 8.8]], seeds: [['s2', 3.4, 24.6], ['s3', 21.8, 32.4]], sights: [['v_ring', 16, 22.4, 'วงเห็ดแดง'], ['v_pots', 26.4, 30, 'ต้นไม้แขวนหม้อ']],
  },
  f3: {
    th: 'ต้นไม้หัวใจป่า', en: 'Heartwood', land: 'forest', w: 32, h: 34, set: 'deep', seed: 53, dim: 0.2, music: 'forest',
    roads: [[[15, 34], [15, 27], [15, 21]], [[15, 27], [6, 24], [5, 13], [9, 8]], [[15, 27], [25, 25], [26, 13], [22, 8]], [[9, 8], [15, 7], [22, 8]]], rooms: [[10, 14, 12, 8]], plaza: [],
    water: [[[0, 28], [4, 29]]], border: ['deeptree'], scatter: { deeptree: 7, fern: 12, bluemush: 3 },
    exits: [{ side: 'S', at: 15, to: 'f2', x: 18, y: 2.6 }],
    props: [['heart', 16, 14.8], ['altar', 11.4, 18], ['rune', 20.8, 16.4], ['rune', 11.2, 15.8], ['den', 15.8, 5.4], ['deadtree', 9.6, 4.8], ['root', 22.4, 5], ['web', 28.8, 21.4], ['goblin', 3.6, 20.4], ['grass', 12, 29.4], ['grass', 13, 30.2], ['grass', 19.4, 29], ['grass', 8, 20], ['grass', 8.4, 18.8], ['grass', 23.6, 17], ['grass', 23.4, 18.4], ['grass', 12, 10.4], ['grass', 20.4, 10.6], ['stumplamp', 18.4, 25], ['log', 20.6, 23.6]],
    camps: [['f3a', 13, 24.4]],
    packs: [['a', 9.4, 29.4, 2.2, ['fox_fire', 'fox_fire']], ['b', 23, 29.6, 2.4, ['deer', 'deer', 'small']], ['c', 4.4, 17, 2, ['goblin', 'raccoon']], ['d', 27.4, 23.4, 1.6, ['spider', 'spider']], ['e', 27.6, 16.4, 2, ['owlbear', 'small']], ['f', 6.6, 10.6, 2, ['wolf', 'wolf', 'wolf']], ['g', 25.6, 9.6, 2, ['beetle', 'pixie']], ['h', 18.4, 11.4, 0, ['treant'], 'sleeps'], ['i', 12.4, 11.6, 0, ['treant'], 'sleeps']],
    boss: ['ent', 15.8, 7.4],
    gather: [['herb', 'herb', 2.8, 31], ['fruit', 'fruit', 29, 30.4], ['sticks', 'wood', 28.8, 5.6], ['fruit', 'fruit', 3, 6.6]], chests: [['c3', 29.2, 27.4]], seeds: [['s4', 28.8, 12], ['s5', 2.8, 25.8]], sights: [['v_heart', 16, 16.4, 'ต้นไม้หัวใจป่า']],
  },
}
export const CHAIN = ['town', 'f1', 'f2', 'f3']
/** the first walking map of a land (the World Map sends him there) */
export const entryOf = (land) => Object.keys(MAPS).find((k) => MAPS[k].land === land) || null
export const LANDS_OPEN = [...new Set(Object.values(MAPS).map((m) => m.land).filter(Boolean))]
const SMALL = ['bat', 'deer', 'monkey', 'raccoon', 'pixie', 'fox_fire', 'beetle', 'mushroom_p']
/** who stands in a pack this time: the same for every device, another one after they came back. { one: […] } = one of them, 'small' = any small one; three wolves are sometimes two */
export function packOf(map, id, gen) {
  const p = MAPS[map].packs.find((q) => q[0] === id), r = rng([...`${map}${id}${gen}`].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261)); r()
  const any = (l) => l[Math.floor(r() * l.length)], l = p[4].one ? [any(p[4].one)] : p[4].map((k) => (k === 'small' ? any(SMALL) : k)); return l.length === 3 && r() < 0.35 ? l.slice(1) : l
}

const cache = {}
/** a map made walkable: ground letters, corners for the tiles, closed squares, everything that stands on it. open = gates already opened, stage = how far the square of the town is built */
export function build(id) {
  if (cache[id]) return cache[id]
  const m = MAPS[id], { w, h } = m, g = Array.from({ length: h }, () => Array(w).fill('.')), r = rng(m.seed * 7919), put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c }
  const line = (pts, c) => { for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [e, f] = pts[i], n = Math.max(Math.abs(e - a), Math.abs(f - b)) * 2 || 1; for (let k = 0; k <= n; k++) for (let q = 0; q < 4; q++) put(Math.floor(a + ((e - a) * k) / n) + (q & 1), Math.floor(b + ((f - b) * k) / n) + (q >> 1), c) } }
  const rect = (l, c) => { for (const [x, y, a, b] of l || []) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) put(x + i, y + j, c) }
  for (const p of m.roads) line(p, ','); rect(m.rooms, ','); rect(m.pools, '~'); for (const p of m.water || []) line(p, '~'); rect(m.plaza, '#')
  for (const [x, y, a, b] of m.bridge || []) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) if (g[y + j]?.[x + i] === '~') g[y + j][x + i] = '='
  const at = (x, y) => g[Math.max(0, Math.min(h - 1, y))][Math.max(0, Math.min(w - 1, x))]
  const corner = (t) => Array.from({ length: h + 1 }, (_, y) => Array.from({ length: w + 1 }, (_, x) => ([[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].some(([a, b]) => t(at(a, b))) ? 0 : 1)))
  const low = corner((c) => c === ','), wet = corner((c) => c === '~' || c === '='), deep = corner((c) => c === '~'), stone = corner((c) => c === '#')
  const block = Array.from({ length: h * 2 }, (_, y) => Array.from({ length: w * 2 }, (_, x) => (deep[(y + 1) >> 1][(x + 1) >> 1] === 0 && '~.'.includes(at(x >> 1, y >> 1)) ? 1 : 0)))
  const things = [], foot = (k, x, y) => { const { a: hw, b: d } = PROP[k]; if (!hw) return; for (let b = Math.floor((y * 32 - d) / 16); b <= Math.floor((y * 32 - 1) / 16); b++) for (let a = Math.floor((x * 32 - hw) / 16); a <= Math.floor((x * 32 + hw - 1) / 16); a++) if (block[b]?.[a] != null) block[b][a] = 1 }
  const add = (k, x, y, o) => { if (PROP[k].img) things.push({ k, x: x * 32, y: y * 32, ...o }); foot(k, x, y) }
  for (const [k, x, y] of m.props) add(k, x, y)
  const spots = [...m.props.map((p) => [p[1], p[2], (PROP[p[0]].w || 60) / 64 + 0.6]), ...(m.packs || []).map((p) => [p[1], p[2], 1.8]), ...(m.elite?.[1] || []).map(([x, y]) => [x, y, 1.8]), ...(m.boss ? [[m.boss[1], m.boss[2], 4]] : []), ...['camps', 'chests', 'seeds', 'sights'].flatMap((k) => (m[k] || []).map((p) => [p[1], p[2], 1.8])), ...(m.gather || []).map((p) => [p[2], p[3], 1.6]), ...(m.gates || []).map((p) => [p.x, p.y, 2.4]), ...(id === 'town' ? [...Object.values(FOLK).map((f) => [f.x, f.y, 1.6]), [18, 17.4, 4]] : [])]
  const free = (x, y, d) => { for (let j = -d; j <= Math.max(1, d - 1); j++) for (let i = -d; i <= d; i++) if (at(Math.floor(x) + i, Math.floor(y) + j) !== '.') return false; return true }
  const ring = []; for (let x = 0; x <= w; x += 1.7) ring.push([x, 1.5], [x, h + 0.5]); for (let y = 2.6; y < h; y += 1.7) ring.push([0.4, y], [w - 0.4, y])
  for (const [x, y] of ring) { const a = x + (r() - 0.5) * 0.5, b = y + (r() - 0.5) * 0.5, c = (d) => at(Math.floor(a + d), Math.min(h - 1, Math.floor(b))); if ([0, 0.9, -0.9].every((d) => c(d) === '.')) things.push({ k: m.border[Math.floor(r() * m.border.length)], x: a * 32, y: b * 32, wall: 1 }) }
  for (let y = 0; y < h * 2; y++) for (let x = 0; x < w * 2; x++) if ((x < 3 || y < 3 || x >= w * 2 - 3 || y >= h * 2 - 2) && at(x >> 1, y >> 1) === '.') block[y][x] = 1
  for (const [k, n] of Object.entries(m.scatter)) for (let i = 0, t = 0; i < n && t < 500; t++) {
    const x = 2.4 + r() * (w - 4.8), y = 3.6 + r() * (h - 5.6), big = PROP[k].w > 70
    if (!free(x, y, PROP[k].a ? 2 : 1) || spots.some(([a, b, d]) => Math.hypot(a - x, (b - y) * 1.1) < d + (big ? 1.2 : 0.4)) || things.some((o) => !o.wall && Math.hypot(o.x / 32 - x, o.y / 32 - y) < (big && PROP[o.k].w > 70 ? 2.6 : 1.5))) continue
    add(k, x, y); i++
  }
  return (cache[id] = { id, ...m, g, low, wet, stone, block, things, px: w * CELL, py: h * CELL })
}
/** the exit under a foot */
export const exitAt = (m, x, y) => m.exits.find((e) => Math.abs((e.side === 'E' || e.side === 'W' ? y : x) - (e.at + 1) * 32) < 62 && ((e.side === 'E' && x > m.px - 34) || (e.side === 'W' && x < 34) || (e.side === 'N' && y < 46) || (e.side === 'S' && y > m.py - 38))) || null
/** the exit that leads from one map to another, along the chain */
export function exitTo(from, to) { const q = [[from, null]], seen = new Set([from]); while (q.length) { const [m, f] = q.shift(); if (m === to) return f; for (const e of MAPS[m].exits) if (!seen.has(e.to)) { seen.add(e.to); q.push([e.to, f || e]) } } return null }
/** the closed places of a map */
export const shutOf = (id, open = {}) => (MAPS[id].gates || []).filter((g) => !open[g.id])
