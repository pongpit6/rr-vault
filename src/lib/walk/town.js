/**
 * The town one walks through grows with Land 1 to 5 (owner, 31 Dec 2026: "ตอนผมอัพ Land เมืองก็ควรจะเปลี่ยนจริง ๆ"). One lasting layout for all five:
 * streets, plots, makers and places of play never move, only what is around them changes. Cells of 32 px; a thing stands with its foot at x, y.
 */
export const W = 60, H = 52
/** the 18 plots of the town in the order they open (HALL.plots and the realm); what he built on plot i stands here */
export const PLOTS = [[20.3, 19.5], [39.7, 19.5], [16, 25.7], [44, 25.7], [16, 32.3], [44, 32.3], [15.9, 19.5], [44.1, 19.5], [9.4, 25.7], [50.6, 25.7], [9.4, 32.3], [50.6, 32.3], [9.4, 19.5], [50.6, 19.5], [20.3, 8.9], [39.7, 8.9], [15.9, 8.9], [44.1, 8.9]]
export const HALL_AT = [25.8, 19.5]
/** where the makers and the others of the town stand; the shop belongs to the maker */
export const FOLK = {
  npc_smith: { x: 22, y: 26.9, shop: 'smith' }, npc_alchemist: { x: 22, y: 33.2, shop: 'alch' }, npc_guild: { x: 36.1, y: 20.7, shop: 'guild' }, npc_shopgirl: { x: 38, y: 26.9, shop: 'tailor' }, npc_farmer: { x: 9.6, y: 46.4, shop: 'farm' }, npc_teacher: { x: 38, y: 33.2, shop: 'lib' },
  npc_merchant: { x: 33.7, y: 31.4, shop: 'market' }, npc_guard: { x: 27.6, y: 6.2, hired: 'guard' }, npc_baker: { x: 41.4, y: 40.7, hired: 'baker' }, npc_bard: { x: 26.4, y: 29.8, hired: 'bard' }, npc_fisher: { x: 40.6, y: 45.2, hired: 'fisher' }, npc_banker: { x: 27.9, y: 20.7, hired: 'banker' },
}
/** houses of the townspeople: [x, y, picture, from which level]; before that the place is green */
export const HOMES = [[43.9, 39.6, 'home2', 1], [55, 32.3, 'home1', 2], [50.6, 39.6, 'home2', 2], [4.9, 19.5, 'home3', 3], [55.1, 19.5, 'home4', 3], [4.9, 32.3, 'home4', 3], [55.1, 25.7, 'home5', 4], [4.9, 25.7, 'home5', 4], [35, 8.9, 'home3', 4], [9.4, 8.9, 'home6', 5], [50.6, 8.9, 'home6', 5], [55.1, 39.6, 'home6', 5], [4.9, 39.6, 'home6', 5]]
/** where bought and crafted decorations stand, the first ones around the square */
export const DECOR_AT = [[24, 22], [36, 22.4], [24, 32.6], [36, 32.9], [27.6, 33.4], [32.4, 33.4], [27.7, 36.4], [22.4, 44.6], [27.7, 41], [27.8, 17.4], [32.3, 17.4], [26.3, 11.4], [33.7, 11.4], [22.9, 28.8], [37.2, 28.8], [18.3, 28.8], [41.8, 28.8], [14.6, 28.8], [45.4, 28.8], [8, 28.8], [52, 28.8], [18.2, 22.8], [41.8, 22.8], [7, 22.8], [53, 22.8], [14.7, 35.6], [45.3, 35.6], [18, 35.6], [42, 35.6], [7.4, 35.6], [52.6, 35.6], [27.6, 44], [33.4, 43.4], [27.4, 47], [22, 42.8], [17, 42.8], [48.4, 42.8], [14.7, 15.4], [45.3, 15.4], [23, 15.4], [37, 15.4], [7, 15.4], [53, 15.4]]
/** public works of the square (lib/questBook.js) */
export const WORKS_AT = { garden: [25.6, 32], fountain: [30, 28.2], bell: [34.8, 25], pillar: [25.4, 25.2] }
const street = { cross: [[29, 0, 2, 52], [0, 26, 60, 2]], mid: [[4, 20, 52, 2], [4, 33, 52, 2], [12, 9, 2, 33], [46, 9, 2, 33]], far: [[4, 9, 52, 2], [4, 40, 52, 2]] }
const every = (a, b, d, f) => { const l = []; for (let x = a; x <= b + 1e-9; x += d) l.push(f(x)); return l.flat(1) }
const mirror = (l) => l.flatMap(([k, x, y]) => [[k, x, y], [k, W - x, y]])

/** the town at a level: a map as in lands.js */
export function townMap(lv = 1) {
  const L = Math.max(1, Math.min(5, lv)), props = [], put = (...l) => props.push(...l), wall = L >= 5 ? 'wallc' : 'wall', tower = L >= 5 ? 'towerc' : 'towerw', gate = L >= 5 ? 'gatec' : 'gateb', lamp = L >= 5 ? 'clamp' : L >= 3 ? 'flamp' : 'lamp'
  put(['smith', 20.3, 25.7], ['alch', 20.3, 32.3], ['guild', 34.2, 19.5], ['tailor', 39.7, 25.7], ['lib', 39.7, 32.3], ['bake', 39.7, 39.6], ['farm', 6.6, 45.6], ['board', 32.6, 23.2], ['market', 35.7, 31.2])
  for (const [x, y, k, from] of HOMES) if (L >= from) put([k, x, y])
  // the fields of the farmer
  put(['veg', 4.4, 48.6], ['hay', 11.6, 45]); if (L >= 2) { put(['mill', 16.4, 48.4], ...every(6.6, 12.6, 2, (x) => [['wheatbed', x, 47.6], ['wheatbed', x, 48.9]]), ['cartveg', 19.6, 46]) } else put(['well', 24.2, 29.4], ['fence', 6.8, 49.4])
  // lamps along the main ways
  put(...mirror([[lamp, 27.9, 8.4], [lamp, 23.6, 21], [lamp, 23.6, 33.6], [lamp, 27.9, 38.4], [lamp, 27.9, 45.4]])); if (L >= 2) put(...mirror([[lamp, 14.6, 25.6], [lamp, 8, 25.7], [lamp, 14.6, 32.4], [lamp, 11.4, 20]]), ['stallb', 24.6, 24], ['barrels', 37.4, 22.4]); if (L >= 3) put(...mirror([[lamp, 7.2, 32.4], [lamp, 18.3, 8.8], [lamp, 7.2, 8.6]]))
  // walls and gates
  if (L < 3) put(['gate', 30, 4.4], ['gateL', 28.55, 4.3], ['gateL', 31.45, 4.3])
  else {
    put(...every(1.25, 25.25, 4, (x) => [[wall, x, 3.7], [wall, W - x, 3.7], [wall, x, 51.8]]), [wall, 34.75, 51.8], [gate, 30, 4.6], ['gateB', 27.95, 4.5], ['gateB', 32.05, 4.5], [gate, 30, 51], ['gateB', 27.95, 50.9], ['gateB', 32.05, 50.9])
    put(...mirror([[tower, 1.2, 4.6], [tower, 1.2, 25.4], [tower, 1.2, 30], [tower, 14.2, 4]]), [tower, 1.2, 51.6], [tower, 37.4, 51.6], ...every(7.5, 22.5, 3, (y) => [['wallv', 0.5, y], ['wallv', 59.5, y]]), ...every(33, 48, 3, (y) => (y < 45 ? [['wallv', 0.5, y], ['wallv', 59.5, y]] : [['wallv', 0.5, y]])))
    put(...mirror([['blossom', 13, 7.8], ['pine', 2.3, 17.4], ['pine', 2.3, 23.2], ['oak', 2.4, 36.6], ['pine', 2.3, 40.8]]), ['oak', 3, 43.4], ['oak', 13, 43.6], ['pine', 26, 48.4], ['oak', 56.6, 43.2])
    const flag = L >= 5 ? 'flagb' : 'flagr'; put(...mirror([[flag, 27.8, 10.8], [flag, 23.4, 26]]), ['bedrose', 18.2, 15.4], ['bedrose', 41.8, 15.4])
  }
  if (L >= 4) put(['clock', 33.1, 36.9], ...mirror([['tubtree', 23.7, 24], ['tubtree', 23.7, 30.4], ['tulips', 27.4, 20.9], ['sbench', 27.6, 26.0], ['tubtree', 27.7, 42.8], ['tulips', 25.2, 15.8], ['tulips', 10, 15.8]]), ['boat', 20.4, 13.9], ['flatboat', 38.4, 13.8], ['boat', 52.4, 14])
  if (L >= 5) put(['bigcrystal', 35.6, 46], ...mirror([[lamp, 25.6, 16], [lamp, 20.6, 16], [lamp, 16.4, 16], [lamp, 8.4, 16]]))
  const paved = [...(L >= 2 ? [[23, 20, 14, 14], ...street.cross] : []), ...(L >= 3 ? street.mid : []), ...(L >= 4 ? street.far : [])]
  return {
    fish: [44, 44.6, [42, 47, 6, 2]], th: 'เมืองของเรา', en: 'Town', land: null, lv: L, w: W, h: H, set: 'path', seed: 9, safe: true, tint: L >= 5 ? 'marble' : null,
    plaza: paved, rooms: [[23, 20, 14, 14]], roads: [[[29, 0], [29, 52]], [[0, 26], [60, 26]], [[4, 20], [54, 20]], [[4, 33], [54, 33]], [[12, 20], [12, 34]], [[46, 20], [46, 34]], ...(L >= 2 ? [[[4, 9], [54, 9]], [[4, 40], [54, 40]], [[12, 9], [12, 40]], [[46, 9], [46, 40]]] : [[[16, 40], [48, 40]]])],
    pools: [[38, 46, 22, 6], ...(L >= 4 ? [[0, 12, 60, 3]] : [])], bridge: L >= 4 ? [[12, 12, 2, 3], [29, 12, 2, 3], [46, 12, 2, 3]] : [], bridgePic: 'tw_canalbridge',
    border: L >= 3 ? [] : ['oak', 'pine', 'oak'], scatter: [{ oak: 15, pine: 6, bush: 16, flowers: 30, birch: 5 }, { oak: 10, pine: 3, bush: 12, flowers: 30, birch: 4 }, { oak: 7, bush: 10, flowers: 26, blossom: 2 }, { oak: 4, bush: 8, flowers: 22, blossom: 4 }, { oak: 3, bush: 6, flowers: 22, blossom: 6 }][L - 1],
    exits: [{ side: 'N', at: 29, to: 'f1', x: 15.6, y: 32.4 }, { side: 'W', at: 26, to: 'm1', x: 31.2, y: 15.3 }, { side: 'E', at: 26, to: 'n1', x: 2.8, y: 15.3 }, { side: 'S', at: 29, to: 'home', x: 21, y: 2.8 }],
    props, camps: [['town', 30, 24.6]], board: [32.6, 24.2], works: [30, 27.3],
    keep: [...PLOTS.map(([x, y]) => [x, y - 1.4, 3.2]), ...HOMES.map(([x, y]) => [x, y - 1.4, 2.8]), ...DECOR_AT.map(([x, y]) => [x, y, 1.3]), ...PLACES.map((p) => [p.x, p.y - 1.4, 3.2]), ...Object.values(FOLK).map((f) => [f.x, f.y, 1.6]), [HALL_AT[0], HALL_AT[1] - 1.4, 3.4], [30, 14, 3], [30, 27, 7]],
  }
}
/** what one can play with the makers themselves: beside their quests and crafts */
/** the oven of the bakery is open to everybody who grows something */
export const OVEN_AT = [39.7, 39.6]
export const PLAY_WITH = { npc_smith: ['blade', 'craft'], npc_alchemist: ['pot'], npc_guild: ['board'], npc_merchant: ['merchant'] }
/**
 * Places of play: one walks up and plays the game that the Games page opens (lib/gameMap.js openOf). who = the person who stands there, one of the
 * town's own; what = the games of the place. No place needs a bought building or a hired hand.
 */
export const PLACES = [
  { id: 'tower', k: 'pl_defence', x: 25.2, y: 8.9, th: 'หอป้องกันเมือง', who: ['kp_captain', 'กัปตันหอ', 1.9], say: 'คืนนี้เงียบไปหน่อย เงียบแบบนี้แหละที่ข้าไม่ชอบ ช่วยดูแนวป้องกันกับข้าทีไหม', what: ['fort', 'siege'] },
  { id: 'dungeon', k: 'pl_dungeon', x: 4.9, y: 8.9, th: 'ปากดันเจี้ยน', who: ['kp_guide', 'ไกด์ดันเจี้ยน', 2.2], say: 'ข้างล่างมีทางใหม่ทุกครั้งที่ลงไป เชือกพร้อม ตะเกียงพร้อม เหลือแค่เจ้า', what: ['delve', 'trail'] },
  { id: 'oldgate', k: 'pl_oldgate', x: 55.1, y: 8.9, th: 'ประตูหินเก่า', who: ['kp_oldgate', 'ผู้เฝ้าประตูเก่า', -1.9], say: 'ประตูนี้เก่ากว่าเมืองเสียอีก แสงข้างในเพิ่งกลับมาไม่นาน อยากลองส่องดูไหม', what: ['gate'] },
  { id: 'arena', k: 'pl_arena', x: 15.7, y: 39.6, th: 'สังเวียน', who: ['kp_arena', 'เจ้าสังเวียน', -2.9], say: 'ใครแพ้ก็ลุกขึ้นใหม่ได้ทั้งนั้น นั่นคือกฎข้อแรกของสังเวียนนี้', what: ['ring', 'brawl', 'boss', 'tourney', 'swarm'] },
  { id: 'fair', k: 'pl_fair', x: 20.6, y: 39.6, th: 'ลานประกวด', act: 'เข้างานประกวด', what: [] },
  { id: 'garage', k: 'pl_garage', x: 9.4, y: 39.6, th: 'อู่รถแข่ง', who: ['kp_mechanic', 'ช่างอู่', 2.2], say: 'เครื่องอุ่นแล้ว ยางใหม่ด้วย ขอแค่อย่าเลี้ยวหน้าร้านขนมปังอีกนะ', what: ['ride'] },
  { id: 'cards', k: 'pl_cards', x: 25.2, y: 39.6, th: 'บ้านการ์ด', who: ['kp_dealer', 'นักแจกไพ่', 1.9], say: 'นั่งก่อนสิ สามเลน ไพ่ในมือ แล้วค่อยดูว่าใครใจเย็นกว่ากัน', what: ['duel'] },
  { id: 'tent', k: 'pl_tent', x: 35.2, y: 39.6, th: 'เต็นท์คาราวาน', who: ['kp_showman', 'เจ้าของคาราวาน', -2.1], say: 'เชิญ ๆ ลูกเหล็กขัดเงาแล้ว ส่วนงานตอนพระจันทร์ขึ้น เบาเสียงหน่อย เดี๋ยวใครได้ยิน', what: ['pinball', 'sneak'] },
  { id: 'balloon', k: 'pl_balloon', x: 23.4, y: 50.2, th: 'ลานบอลลูน', who: ['kp_pilot', 'นักบินบอลลูน', 1.9], say: 'ลมดีวันนี้ เงาบนฟ้าเยอะด้วย ขึ้นไปดูจากข้างบนไหม', what: ['sky'] },
  { id: 'jetty', k: 'pl_jetty', x: 48, y: 44.8, th: 'กระท่อมคนล่าปลายักษ์', who: ['kp_angler', 'ลุงปลายักษ์', -1.9], say: 'ตัวที่หลุดเมื่อวานใหญ่เท่าเรือ ไม่มีใครเชื่อข้าสักคน', what: ['angler'] },
  { id: 'ticket', k: 'pl_ticket', x: 24.5, y: 28, th: 'ซุ้มตั๋ว', who: ['kp_ticket', 'คนขายตั๋ว', -1.2], say: 'มีตั๋วกี่ใบ แลกอะไรดี ของบนชั้นเปลี่ยนบ่อยนะ ดูให้ครบก่อน', what: ['shop'] },
  { id: 'bench', k: 'pl_bench', x: 54, y: 44.9, th: 'โรงประดิษฐ์', what: ['bench'] },
]
