/**
 * The world one really walks through (owner 30 Dec 2026: "อยากได้แบบเราลงไปเดินในแมพจริง ๆ"). The town and, first of the eight lands, the deep forest:
 * three maps in a row, named as on the road of the hunt (components/huntRoad.js). Pure data and geometry.
 * Cells: '.' grass or moss, ',' path, '#' stone, '~' water, '=' planks. Positions are in cells; a thing stands with its foot at x, y.
 */
import { CELL } from './grid'
import { WORLD_MAPS, SMALL_OF } from './worlds'
const rng = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 } }
/** what stands on a map: picture, width, height, half width and depth of the foot (0 = walk through) */
const P = (img, w, h, a = 0, b = 0) => ({ img, w, h, a, b })
export const PROP = {
  oak: P('dw_oak', 80, 102, 14, 12), pine: P('dw_pine', 50, 104, 10, 10), deeptree: P('dw_deeptree', 105, 126, 26, 16), bush: P('dw_bush', 52, 45, 20, 12), fern: P('dw_fern', 46, 34), flowers: P('dw_flowers', 52, 41), bluemush: P('dw_bluemush', 45, 53, 10, 8), boulder: P('dw_boulder', 54, 48, 26, 18), fence: P('dw_fence', 51, 38, 24, 8), well: P('dw_well0', 48, 60, 20, 14), hay: P('dw_haystack', 53, 48, 22, 14), veg: P('dw_veg', 69, 39, 32, 18), stumplamp: P('dw_stumplamp', 39, 40, 13, 9), deadtree: P('dw_deadtree', 82, 87, 14, 10), root: P('dw_root', 82, 44, 34, 12), hollow: P('dw_hollow', 55, 42, 24, 12),
  smith: P('wk_smith', 118, 107, 50, 34), alch: P('wk_alch', 116, 108, 48, 34), guild: P('wk_guild', 122, 113, 54, 34), tailor: P('wk_tailor', 120, 109, 52, 34), farm: P('wk_farm', 124, 106, 54, 34), lib: P('wk_lib', 122, 115, 54, 36), bake: P('wk_bake', 120, 105, 52, 34),
  gateL: P(null, 0, 0, 24, 22), gate: P('wk_gate', 132, 118), board: P('wk_board', 76, 76, 32, 8), heap: P('wk_heap', 74, 49, 32, 20), garden: P('wk_garden', 100, 73, 44, 34), fountain: P('wk_fountain', 88, 92, 42, 32), bell: P('wk_bell', 55, 142, 26, 20), pillar: P('wk_pillar', 69, 146, 32, 22), arch: P('wk_arch', 104, 118), market: P('wk_market', 72, 84, 32, 20),
  heart: P('wk_heart', 165, 166, 62, 30), den: P('wk_den', 138, 94, 62, 30), wagon: P('wk_wagon', 88, 65, 38, 20), pots: P('wk_pots', 122, 121, 30, 16), altar: P('wk_altar', 56, 42, 22, 14), tent: P('wk_tent', 93, 56, 40, 20), web: P('wk_web', 79, 92, 20, 12), goblin: P('wk_goblin', 63, 64, 22, 14),
  octo: P('wk_octo', 41, 122, 20, 12), dummy: P('wk_dummy', 36, 62, 14, 8),
  fire0: P('wk_fire0', 46, 35, 18, 12), fire1: P('wk_fire1', 51, 50, 18, 12), herb: P('wk_herb', 40, 38), fruit: P('wk_fruit', 48, 41, 18, 10), sticks: P('wk_sticks', 44, 33), seed: P('wk_seed', 31, 32), mushbig: P('wk_mushbig', 62, 62, 14, 10), mush: P('wk_mush', 44, 36), log: P('wk_log', 74, 47, 34, 14), rune: P('wk_rune', 47, 50, 18, 12), thorn: P('wk_thorn', 74, 55, 36, 16), lamp: P('wk_lamp', 36, 56, 7, 6), sign: P('wk_sign', 41, 50, 6, 6), grass: P('wk_grass', 48, 46), hides: P('wk_hides', 60, 54, 26, 6), seedbed: P('wk_seedbed', 72, 38),
  // the seven other lands (own designs, drawn by GPT)
  mill: P('wk_mill', 119, 150, 49, 33), slimeden: P('wk_slimeden', 118, 70, 49, 16), flowerarch: P('wk_flowerarch', 92, 73), blossom: P('wk_blossom', 130, 129, 26, 16), straws: P('wk_straws', 100, 79, 42, 17), hive: P('wk_hive', 102, 116, 26, 16), shrine: P('wk_shrine', 80, 84, 33, 18), coincart: P('wk_coincart', 86, 63, 36, 16),
  mgrass: P('wk_mgrass', 50, 40), cornflower: P('wk_cornflower', 42, 34), poppy: P('wk_poppy', 42, 36), whitebush: P('wk_whitebush', 48, 40, 17, 8), birch: P('wk_birch', 81, 90, 11, 10), flatstone: P('wk_flatstone', 44, 22), molehill: P('wk_molehill', 40, 20), wheat: P('wk_wheat', 42, 50, 15, 11),
  churn: P('wk_churn', 45, 46, 16, 10), gapfence: P('wk_gapfence', 52, 26, 18, 8), anthill: P('wk_anthill', 38, 30, 13, 8), cheese: P('wk_cheese', 42, 30), dandelion: P('wk_dandelion', 44, 41), pond: P('wk_pond', 46, 27), kite: P('wk_kite', 64, 56), minegate: P('wk_minegate', 118, 98),
  bigcrystal: P('wk_bigcrystal', 150, 146, 63, 32), wyrmden: P('wk_wyrmden', 122, 79, 51, 17), crusher: P('wk_crusher', 112, 100, 47, 22), dwarfforge: P('wk_dwarfforge', 108, 108, 45, 23), collapse: P('wk_collapse', 104, 74, 43, 16), lift: P('wk_lift', 115, 124, 48, 27), ironseat: P('wk_ironseat', 104, 91, 43, 20), blueshard: P('wk_blueshard', 42, 42, 15, 9),
  violetshard: P('wk_violetshard', 42, 42, 15, 9), orevein: P('wk_orevein', 50, 36, 18, 8), goldgravel: P('wk_goldgravel', 48, 47, 17, 10), pickaxe: P('wk_pickaxe', 45, 46, 16, 10), beam: P('wk_beam', 70, 68, 25, 14), helmet: P('wk_helmet', 40, 28), caveshroom: P('wk_caveshroom', 39, 40), spike: P('wk_spike', 53, 70, 19, 15),
  cartbones: P('wk_cartbones', 48, 41, 17, 9), dynamite: P('wk_dynamite', 39, 42, 14, 9), oreslime: P('wk_oreslime', 44, 24), minelight: P('wk_minelight', 41, 60, 14, 13), rail: P('wk_rail', 48, 31), roundrock: P('wk_roundrock', 54, 48, 19, 10), ship: P('wk_ship', 136, 115, 57, 25), mudthrone: P('wk_mudthrone', 118, 99, 49, 21),
  witchhut: P('wk_witchhut', 122, 116, 51, 25), willow: P('wk_willow', 138, 115, 26, 16), pitcher: P('wk_pitcher', 95, 104, 39, 22), frogking: P('wk_frogking', 96, 77, 40, 16), boardgate: P('wk_boardgate', 116, 106), hydranest: P('wk_hydranest', 100, 83, 42, 18), reedtuft: P('wk_reedtuft', 50, 49), lilypad: P('wk_lilypad', 46, 32),
  greenshroom: P('wk_greenshroom', 38, 42), benttree: P('wk_benttree', 90, 85, 11, 10), bubblehole: P('wk_bubblehole', 46, 27), fishbones: P('wk_fishbones', 44, 48, 15, 10), oldboat: P('wk_oldboat', 68, 45, 24, 9), steamjar: P('wk_steamjar', 36, 46, 12, 10), crookedlamp: P('wk_crookedlamp', 48, 62, 17, 13), rotlog: P('wk_rotlog', 68, 43, 24, 9),
  swampherb: P('wk_swampherb', 42, 41), mossrock: P('wk_mossrock', 50, 35, 18, 8), sticksweb: P('wk_sticksweb', 54, 46, 19, 10), floats: P('wk_floats', 53, 39, 19, 8), crocskull: P('wk_crocskull', 50, 34, 18, 8), temple: P('wk_temple', 160, 144, 67, 31), oasiswell: P('wk_oasiswell', 120, 105, 50, 23), sphinxbed: P('wk_sphinxbed', 140, 85, 58, 18),
  hand: P('wk_hand', 86, 80, 36, 17), caravan: P('wk_caravan', 112, 94, 47, 20), obelisk: P('wk_obelisk', 80, 138, 33, 30), ribs: P('wk_ribs', 122, 57, 51, 16), coffin: P('wk_coffin', 101, 104, 42, 22), drygrass: P('wk_drygrass', 50, 33), cactus: P('wk_cactus', 51, 72, 18, 15), ballcactus: P('wk_ballcactus', 46, 36, 16, 8),
  datepalm: P('wk_datepalm', 86, 102, 11, 10), brokenjars: P('wk_brokenjars', 46, 39, 16, 8), sandrock: P('wk_sandrock', 55, 35, 19, 8), redpillar: P('wk_redpillar', 63, 72, 22, 15), camelskull: P('wk_camelskull', 46, 26, 16, 8), clothroll: P('wk_clothroll', 46, 32), dyebowls: P('wk_dyebowls', 46, 32, 16, 8), ridge: P('wk_ridge', 74, 34, 26, 8),
  firebowl: P('wk_firebowl', 47, 62, 16, 13), scarab: P('wk_scarab', 41, 44, 14, 9), aloe: P('wk_aloe', 42, 30), sandsign: P('wk_sandsign', 46, 46, 16, 10), icecave: P('wk_icecave', 136, 111, 57, 24), dragonden: P('wk_dragonden', 132, 95, 55, 20), cabin: P('wk_cabin', 113, 104, 47, 22), icefall: P('wk_icefall', 124, 107, 52, 23),
  snowfort: P('wk_snowfort', 122, 91, 51, 20), iceknight: P('wk_iceknight', 118, 142, 49, 31), sledship: P('wk_sledship', 127, 128, 53, 28), icethrone: P('wk_icethrone', 117, 132, 49, 29), snowgrass: P('wk_snowgrass', 51, 42), firsnow: P('wk_firsnow', 64, 104, 11, 10), smallfir: P('wk_smallfir', 49, 63, 17, 13), icecluster: P('wk_icecluster', 46, 48, 16, 10),
  snowrock: P('wk_snowrock', 56, 42, 20, 9), snowpile: P('wk_snowpile', 56, 32, 20, 8), snowberry: P('wk_snowberry', 46, 37, 16, 8), sledge: P('wk_sledge', 48, 31, 17, 8), icespike: P('wk_icespike', 60, 60, 21, 13), snowlight: P('wk_snowlight', 45, 62, 16, 13), snowwood: P('wk_snowwood', 50, 38, 18, 8), snowcamp: P('wk_snowcamp', 50, 46, 18, 10),
  feathernest: P('wk_feathernest', 42, 30), fishice: P('wk_fishice', 46, 42, 16, 9), snowsign: P('wk_snowsign', 43, 48, 15, 10), firepit: P('wk_firepit', 132, 95, 55, 20), blacktower: P('wk_blacktower', 136, 150, 57, 33), irongate: P('wk_irongate', 114, 85), ashtree: P('wk_ashtree', 134, 128, 26, 16), firealtar: P('wk_firealtar', 118, 98, 49, 21),
  lavafount: P('wk_lavafount', 104, 97, 43, 21), dragonbones: P('wk_dragonbones', 132, 56, 55, 16), firenest: P('wk_firenest', 80, 60, 33, 16), ashgrass: P('wk_ashgrass', 50, 40), lavarock: P('wk_lavarock', 54, 42, 19, 9), vent: P('wk_vent', 47, 48, 16, 10), burnttree: P('wk_burnttree', 76, 90, 11, 10), redshard: P('wk_redshard', 46, 45, 16, 9),
  obsidian: P('wk_obsidian', 60, 56, 21, 12), ashheap: P('wk_ashheap', 51, 29), ironrock: P('wk_ironrock', 48, 34, 17, 8), ironbowl: P('wk_ironbowl', 48, 62, 17, 13), hornskull: P('wk_hornskull', 48, 38, 17, 8), chainpost: P('wk_chainpost', 52, 48, 18, 10), basalt: P('wk_basalt', 72, 63, 25, 13), fireflower: P('wk_fireflower', 39, 42),
  coalheap: P('wk_coalheap', 48, 32, 17, 8), blackpillar: P('wk_blackpillar', 52, 68, 18, 14), castlegate: P('wk_castlegate', 152, 120), blackthrone: P('wk_blackthrone', 126, 140, 52, 30), moonwindow: P('wk_moonwindow', 102, 124, 42, 27), armours: P('wk_armours', 104, 73, 43, 16), piano: P('wk_piano', 98, 104, 41, 22), books: P('wk_books', 122, 111, 51, 24),
  ravenfount: P('wk_ravenfount', 110, 116, 46, 25), portal: P('wk_portal', 118, 115, 49, 25), warp: P('wk_warp', 80, 78, 34, 18), curtain: P('wk_curtain', 59, 54), candlestand: P('wk_candlestand', 47, 64, 16, 14), grave: P('wk_grave', 46, 40, 16, 8), blackrose: P('wk_blackrose', 50, 39, 18, 8), gargstone: P('wk_gargstone', 66, 76, 23, 16), marble: P('wk_marble', 61, 70, 21, 15),
  bookpile: P('wk_bookpile', 44, 37, 15, 8), inktable: P('wk_inktable', 43, 48, 15, 10), coffinup: P('wk_coffinup', 58, 72, 20, 15), darkshard: P('wk_darkshard', 46, 45, 16, 9), ironfence: P('wk_ironfence', 52, 46, 18, 10), violetbowl: P('wk_violetbowl', 31, 64, 11, 14), dyedcloth: P('wk_dyedcloth', 46, 35), brokenmirror: P('wk_brokenmirror', 41, 62, 14, 13),
  cage: P('wk_cage', 44, 61, 15, 13),
  // his own land (GPT, own designs): foot = what one bumps into
  ...Object.fromEntries([['house1', 108, 108, 48, 34], ['house2', 122, 110, 54, 34], ['house3', 142, 135, 60, 36], ['kitchen', 96, 83, 42, 26], ['tank', 104, 103, 46, 34], ['green', 104, 104, 46, 34], ['cart', 96, 85, 38, 16], ['board', 63, 66, 26, 8], ['fence', 33, 23, 16, 7], ['fencev', 10, 40, 6, 30], ['bed', 34, 26, 15, 14], ['box', 33, 31, 15, 10], ['bench', 42, 31, 17, 9], ['scarecrow', 43, 56, 7, 6], ['lantern', 30, 56, 6, 5], ['bath', 31, 42, 9, 7], ['bin', 38, 33, 16, 12], ['arch', 66, 65], ['apple', 66, 72, 9, 8], ['picnic', 50, 29, 22, 10], ['toymill', 32, 58, 4, 4], ['well', 44, 58, 17, 13], ['pots', 40, 35, 15, 9], ['weed', 32, 27], ['thistle', 34, 30], ['stump', 38, 30, 14, 10], ['rock', 40, 29, 16, 11], ['pebbles', 28, 19], ['branch', 38, 24], ['bramble', 38, 31, 14, 9], ['sale', 34, 46, 5, 5], ['barracks', 130, 76, 60, 34], ['coop', 92, 88, 42, 28], ['barn', 128, 102, 58, 36], ['den', 106, 62, 48, 30], ['pond', 160, 84, 76, 74], ['trough', 58, 33, 26, 12], ['stfish', 37, 62, 13, 10], ['stveg', 50, 56, 15, 12], ['stherb', 44, 68, 12, 10], ['sthen', 40, 70, 10, 10], ['stcook', 55, 60, 16, 10]].map(([k, w, h, a, b]) => [`ld_${k}`, P(`ld_${k}`, w, h, a, b)])),
}
/** things that shine at night and in the dark: how far */
export const LIT = { ld_barracks: 76, ld_coop: 40, ld_barn: 70, ld_den: 66, ld_lantern: 84, ld_kitchen: 74, ld_house1: 60, ld_house2: 90, ld_house3: 110, octo: 130, stumplamp: 74, lamp: 74, heart: 120, altar: 74, rune: 74, smith: 74, bake: 74, lib: 74, guild: 74, mill: 80, minelight: 118, bigcrystal: 120, blueshard: 44, violetshard: 44, caveshroom: 40, crookedlamp: 96, greenshroom: 40, witchhut: 90, firebowl: 90, cabin: 100, snowlight: 96, icecave: 90, icecluster: 40, ironbowl: 96, lavarock: 44, lavafount: 100, firepit: 130, firealtar: 96, blacktower: 110, ashtree: 90, firenest: 60, violetbowl: 104, candlestand: 92, darkshard: 44, blackthrone: 100, ravenfount: 90, moonwindow: 104, books: 70, castlegate: 100 }
/** plants that move in the wind, and those that rustle and hide who stands in them */
export const SWAY = { ld_weed: 2, ld_thistle: 2, ld_bramble: 1, ld_apple: 1, oak: 1, pine: 1, deeptree: 1, pots: 1, bush: 2, fern: 2, flowers: 2, grass: 3, herb: 2, fruit: 1, mgrass: 3, reedtuft: 3, drygrass: 3, snowgrass: 3, ashgrass: 3, curtain: 3, birch: 1, blossom: 1, willow: 1, datepalm: 1, firsnow: 1, smallfir: 1, whitebush: 2, poppy: 3, cornflower: 3, dandelion: 3, wheat: 2, fireflower: 2, aloe: 2, blackrose: 2 }, HIDE = new Set(['grass', 'mgrass', 'reedtuft', 'drygrass', 'snowgrass', 'ashgrass', 'curtain']), SOFT = new Set(['grass', 'fern', 'flowers', 'herb', 'mush', 'mgrass', 'reedtuft', 'drygrass', 'snowgrass', 'ashgrass', 'curtain', 'poppy', 'cornflower', 'dandelion', 'aloe', 'fireflower'])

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
    fish: [22, 28, [20, 30, 5, 2]], th: 'เมืองของเรา', en: 'Town', land: null, w: 36, h: 34, set: 'path', seed: 9, safe: true,
    plaza: [[12, 11, 12, 10]], roads: [[[17, 11], [17, 0]], [[12, 14], [6, 14]], [[24, 14], [30, 14]], [[12, 15], [0, 15]], [[24, 15], [36, 15]], [[12, 19], [6, 20]], [[24, 19], [30, 20]], [[17, 21], [17, 34]], [[17, 27], [8, 27]], [[18, 27], [27, 27]]], water: [[[20, 31], [36, 30]]],
    border: ['oak', 'pine', 'oak'], scatter: { oak: 6, bush: 8, flowers: 20 },
    exits: [{ side: 'N', at: 17, to: 'f1', x: 15.6, y: 32.4 }, { side: 'W', at: 15, to: 'm1', x: 31.2, y: 15.3 }, { side: 'E', at: 15, to: 'n1', x: 2.8, y: 15.3 }, { side: 'S', at: 17, to: 'home', x: 21, y: 2.8 }],
    props: [['gate', 18, 4.4], ['gateL', 16.55, 4.3], ['gateL', 19.45, 4.3], ['smith', 5, 13.4], ['alch', 5, 19.6], ['guild', 11.4, 9.9], ['tailor', 31, 13.4], ['lib', 31, 19.8], ['farm', 6.4, 26.4], ['bake', 28.8, 26.4], ['board', 21.4, 12.6], ['market', 23.6, 19.6], ['well', 13.4, 25.2], ['veg', 3.4, 29.6], ['hay', 10.4, 30], ['fence', 5.6, 30.2], ['lamp', 12.8, 12], ['lamp', 23.8, 15.8], ['lamp', 15.8, 22.6], ['lamp', 20.4, 8.4]],
    camps: [['town', 18, 14.6]], board: [21.4, 13.6], works: [18, 17.4],
  },
  f1: {
    fish: [16, 21, [14, 18, 5, 2]], th: 'ชายป่า', en: 'Forest Edge', land: 'forest', w: 30, h: 34, set: 'deep', seed: 21,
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
    th: 'วงเห็ดแดง', en: 'Red Ring', land: 'forest', w: 32, h: 36, set: 'deep', seed: 37, dim: 0.22,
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
    th: 'ต้นไม้หัวใจป่า', en: 'Heartwood', land: 'forest', w: 32, h: 34, set: 'deep', seed: 53, dim: 0.2,
    roads: [[[15, 34], [15, 27], [15, 21]], [[15, 27], [6, 24], [5, 13], [9, 8]], [[15, 27], [25, 25], [26, 13], [22, 8]], [[9, 8], [15, 7], [22, 8]], [[26, 13], [32, 13]]], rooms: [[10, 14, 12, 8]], plaza: [],
    water: [[[0, 28], [4, 29]]], border: ['deeptree'], scatter: { deeptree: 7, fern: 12, bluemush: 3 },
    exits: [{ side: 'S', at: 15, to: 'f2', x: 18, y: 2.6 }, { side: 'E', at: 13, to: 's1', x: 2.8, y: 21.3 }],
    props: [['heart', 16, 14.8], ['altar', 11.4, 18], ['rune', 20.8, 16.4], ['rune', 11.2, 15.8], ['den', 15.8, 5.4], ['deadtree', 9.6, 4.8], ['root', 22.4, 5], ['web', 28.8, 21.4], ['goblin', 3.6, 20.4], ['grass', 12, 29.4], ['grass', 13, 30.2], ['grass', 19.4, 29], ['grass', 8, 20], ['grass', 8.4, 18.8], ['grass', 23.6, 17], ['grass', 23.4, 18.4], ['grass', 12, 10.4], ['grass', 20.4, 10.6], ['stumplamp', 18.4, 25], ['log', 20.6, 23.6]],
    camps: [['f3a', 13, 24.4]],
    packs: [['a', 9.4, 29.4, 2.2, ['fox_fire', 'fox_fire']], ['b', 23, 29.6, 2.4, ['deer', 'deer', 'small']], ['c', 4.4, 17, 2, ['goblin', 'raccoon']], ['d', 27.4, 23.4, 1.6, ['spider', 'spider']], ['e', 25.4, 17.2, 2, ['owlbear', 'small']], ['f', 6.6, 10.6, 2, ['wolf', 'wolf', 'wolf']], ['g', 25.6, 9.6, 2, ['beetle', 'pixie']], ['h', 18.4, 11.4, 0, ['treant'], 'sleeps'], ['i', 12.4, 11.6, 0, ['treant'], 'sleeps']],
    boss: ['ent', 15.8, 7.4],
    gather: [['herb', 'herb', 2.8, 31], ['fruit', 'fruit', 29, 30.4], ['sticks', 'wood', 28.8, 5.6], ['fruit', 'fruit', 3, 6.6]], chests: [['c3', 29.2, 27.4]], seeds: [['s4', 28.8, 12], ['s5', 2.8, 25.8]], sights: [['v_heart', 16, 16.4, 'ต้นไม้หัวใจป่า']],
  },
  ...WORLD_MAPS,
  // his own land (lib/land): everything on it is his, the map gives the ground, the river, the pond and the landing. Nobody hunts here and the idle hunt goes on
  home: { th: 'ที่ดินของเรา', en: 'Homestead', land: null, own: 1, w: 44, h: 35, set: 'path', seed: 77, safe: true, roads: [[[20, 0], [20, 5]]], pools: [[37, 0, 7, 35], [5, 19, 6, 5]], deck: [[36, 10, 4, 1]], border: ['oak', 'pine', 'oak'], scatter: {}, exits: [{ side: 'N', at: 20, to: 'town', x: 18, y: 31.6 }], props: [] },
}
export const CHAIN = Object.keys(MAPS)
/** the maps of a land, in the order they are walked */
export const mapsOf = (land) => CHAIN.filter((k) => MAPS[k].land === land)
/** where one stands when one comes to a map: by the first road that leads there */
export const arrive = (map) => { for (const m of Object.values(MAPS)) for (const e of m.exits) if (e.to === map) return { x: e.x, y: e.y }; return { x: 18, y: 15.6 } }
/** the first walking map of a land (the World Map sends him there) */
export const entryOf = (land) => Object.keys(MAPS).find((k) => MAPS[k].land === land) || null
export const LANDS_OPEN = [...new Set(Object.values(MAPS).map((m) => m.land).filter(Boolean))]
const SMALL = { forest: ['bat', 'deer', 'monkey', 'raccoon', 'pixie', 'fox_fire', 'beetle', 'mushroom_p'], ...SMALL_OF }
/** who stands in a pack this time: the same for every device, another one after they came back. { one: […] } = one of them, 'small' = any small one; three wolves are sometimes two */
export function packOf(map, id, gen) {
  const p = MAPS[map].packs.find((q) => q[0] === id), r = rng([...`${map}${id}${gen}`].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261)); r()
  const any = (l) => l[Math.floor(r() * l.length)], l = p[4].one ? [any(p[4].one)] : p[4].map((k) => (k === 'small' ? any(SMALL[MAPS[map].land]) : k)); return l.length === 3 && r() < 0.35 ? l.slice(1) : l
}

/** the warp stone of each map (lib/walk/warps.js), its foot in squares: near the way in, clear of roads, packs and people (tests/check-walk-world) */
export const WARP = { town: [23, 22], f1: [15, 25.5], f2: [14.5, 28.5], f3: [17.5, 29.5], m1: [29, 13.5], m2: [25, 13.5], m3: [15.5, 4.5], n1: [8.5, 12.5], n2: [4, 7], n3: [7, 15.5], s1: [9.5, 18.5], s2: [15, 29.5], s3: [17.5, 29], d1: [14.5, 5], d2: [14.5, 3.5], d3: [5, 15.5], w1: [18.5, 29], w2: [12.5, 26.5], w3: [13.5, 27.5], v1: [7, 17.5], v2: [5, 13], v3: [14.5, 3], h1: [17, 30.5], h2: [19.5, 31], h3: [15, 29], home: [23.4, 4.1] }
const cache = {}
/** a map made walkable: ground letters, corners for the tiles, closed squares, everything that stands on it. open = gates already opened, stage = how far the square of the town is built */
export function build(id) {
  if (cache[id]) return cache[id]
  const m = MAPS[id], { w, h } = m, g = Array.from({ length: h }, () => Array(w).fill('.')), r = rng(m.seed * 7919), put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c }
  const line = (pts, c) => { for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [e, f] = pts[i], n = Math.max(Math.abs(e - a), Math.abs(f - b)) * 2 || 1; for (let k = 0; k <= n; k++) for (let q = 0; q < 4; q++) put(Math.floor(a + ((e - a) * k) / n) + (q & 1), Math.floor(b + ((f - b) * k) / n) + (q >> 1), c) } }
  const rect = (l, c) => { for (const [x, y, a, b] of l || []) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) if (c !== '~' || a < 4 || b < 4 || (i && i < a - 1) || (j && j < b - 1)) put(x + i, y + j, c) }
  for (const p of m.roads) line(p, ','); rect(m.rooms, ','); rect(m.pools, '~'); for (const p of m.water || []) line(p, '~'); rect(m.plaza, '#')
  for (const [x, y, a, b] of m.bridge || []) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) if (g[y + j]?.[x + i] === '~') g[y + j][x + i] = '='
  for (const [x, y, a, b] of m.deck || []) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) put(x + i, y + j, '=')
  const at = (x, y) => g[Math.max(0, Math.min(h - 1, y))][Math.max(0, Math.min(w - 1, x))]
  const corner = (t) => Array.from({ length: h + 1 }, (_, y) => Array.from({ length: w + 1 }, (_, x) => ([[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].some(([a, b]) => t(at(a, b))) ? 0 : 1)))
  const low = corner((c) => c === ','), wet = corner((c) => c === '~' || c === '='), deep = corner((c) => c === '~'), stone = corner((c) => c === '#'), bog = (m.mud || []).length ? Array.from({ length: h + 1 }, (_, y) => Array.from({ length: w + 1 }, (_, x) => (m.mud.some(([a, b, c, d]) => x >= a && x <= a + c && y >= b && y <= b + d) ? 0 : 1))) : null
  const block = Array.from({ length: h * 2 }, (_, y) => Array.from({ length: w * 2 }, (_, x) => (m.solid && at(x >> 1, y >> 1) === '.') || (!m.ice && deep[(y + 1) >> 1][(x + 1) >> 1] === 0 && '~.'.includes(at(x >> 1, y >> 1))) ? 1 : 0))
  const things = [], foot = (k, x, y) => { const { a: hw, b: d } = PROP[k]; if (!hw) return; for (let b = Math.floor((y * 32 - d) / 16); b <= Math.floor((y * 32 - 1) / 16); b++) for (let a = Math.floor((x * 32 - hw) / 16); a <= Math.floor((x * 32 + hw - 1) / 16); a++) if (block[b]?.[a] != null) block[b][a] = 1 }
  const add = (k, x, y, o) => { if (PROP[k].img) things.push({ k, x: x * 32, y: y * 32, ...o }); foot(k, x, y) }
  for (const [k, x, y] of m.props) add(k, x, y)
  const spots = [...m.props.map((p) => [p[1], p[2], (PROP[p[0]].w || 60) / 64 + 0.6]), ...(m.packs || []).map((p) => [p[1], p[2], 1.8]), ...(m.elite?.[1] || []).map(([x, y]) => [x, y, 1.8]), ...(m.boss ? [[m.boss[1], m.boss[2], 4]] : []), ...['camps', 'chests', 'seeds', 'sights'].flatMap((k) => (m[k] || []).map((p) => [p[1], p[2], 1.8])), ...(m.gather || []).map((p) => [p[2], p[3], 1.6]), ...(m.gates || []).map((p) => [p.x, p.y, 2.4]), ...(m.vents || []).map((p) => [p[0], p[1], 1.6]), ...(m.doors2 || []).flatMap((p) => [[p[0], p[1], 2], [p[2], p[3], 2]]), ...m.exits.map((e) => [e.side === 'W' ? 1 : e.side === 'E' ? w - 1 : e.at + 1, e.side === 'N' ? 1 : e.side === 'S' ? h - 1 : e.at + 1, 3]), ...(id === 'town' ? [...Object.values(FOLK).map((f) => [f.x, f.y, 1.6]), [18, 17.4, 4]] : [])]
  const free = (x, y, d) => { for (let j = -d; j <= Math.max(1, d - 1); j++) for (let i = -d; i <= d; i++) if (at(Math.floor(x) + i, Math.floor(y) + j) !== '.') return false; return true }
  const ring = []; for (let x = 0; x <= w; x += 1.7) ring.push([x, 1.5], [x, h + 0.5]); for (let y = 2.6; y < h; y += 1.7) ring.push([0.4, y], [w - 0.4, y])
  for (const [x, y] of ring) { const a = x + (r() - 0.5) * 0.5, b = y + (r() - 0.5) * 0.5, c = (d) => at(Math.floor(a + d), Math.min(h - 1, Math.floor(b))); if (m.border.length && [0, 0.9, -0.9].every((d) => c(d) === '.')) things.push({ k: m.border[Math.floor(r() * m.border.length)], x: a * 32, y: b * 32, wall: 1 }) }
  for (let y = 0; y < h * 2; y++) for (let x = 0; x < w * 2; x++) if ((x < 3 || y < 3 || x >= w * 2 - 3 || y >= h * 2 - 2) && at(x >> 1, y >> 1) === '.') block[y][x] = 1
  for (const [k, n] of Object.entries(m.scatter)) for (let i = 0, t = 0; i < n && t < 500; t++) {
    const x = 2.4 + r() * (w - 4.8), y = 3.6 + r() * (h - 5.6), big = PROP[k].w > 70
    if (!free(x, y, PROP[k].a ? 2 : 1) || spots.some(([a, b, d]) => Math.hypot(a - x, (b - y) * 1.1) < d + (big ? 1.2 : 0.4)) || things.some((o) => !o.wall && Math.hypot(o.x / 32 - x, o.y / 32 - y) < (big && PROP[o.k].w > 70 ? 2.6 : 1.5))) continue
    add(k, x, y); i++
  }
  // small things on the floor of a cave or a hall, nothing one can bump into
  for (const [k, n] of Object.entries(m.litter || {})) for (let i = 0, t = 0; i < n && t < 300; t++) { const x = 2 + r() * (w - 4), y = 2.6 + r() * (h - 4), all = (d) => [[-d, 0], [d, 0], [0, -d], [0, d * 0.4]].every(([a, b]) => at(Math.floor(x + a), Math.floor(y + b)) === ','); if (!all(1.2) || spots.some(([a, b, d]) => Math.hypot(a - x, b - y) < d * 0.8) || things.some((o) => Math.hypot(o.x / 32 - x, o.y / 32 - y) < 1.4)) continue; things.push({ k, x: x * 32, y: y * 32 }); i++ }
  if (WARP[id]) foot('warp', ...WARP[id])
  return (cache[id] = { id, ...m, g, low, wet, stone, bog, block, things, px: w * CELL, py: h * CELL })
}
/** the ground of a land under a foot: 'mud' slows, 'ice' slides */
export const underfoot = (m, x, y) => { const X = x / 32, Y = (y - 4) / 32; if (m.ice && m.g[Math.floor(Y)]?.[Math.floor(X)] === '~') return 'ice'; return (m.mud || []).some(([a, b, c, d]) => X > a && X < a + c && Y > b && Y < b + d) ? 'mud' : null }
/** the wind of the meadow and the sand of the desert, the same for everybody at the same second. → 1, -1 or 0 (which way it blows) · how thick the sand is, 0 to 1 */
export const windAt = (m, t) => { if (!m.wind) return 0; const c = (t + m.seed) % 15; return c < 5 ? (Math.floor((t + m.seed) / 15) % 2 ? 1 : -1) : 0 }
export const stormAt = (m, t) => { if (!m.storm) return 0; const c = (t + m.seed) % 36; return c > 11 ? 0 : Math.min(1, c / 2, (11 - c) / 2) }
/** a breath of fire: 'warn' for a good second, then 'fire' for a moment */
export const VENT = { every: 5, warn: 1.3, fire: 0.6, hurt: 0.05, near: 24 }
export const ventAt = (i, t) => { const c = (t + i * 1.7) % VENT.every; return c < VENT.warn ? 'warn' : c < VENT.warn + VENT.fire ? 'fire' : null }
/** the exit under a foot */
export const exitAt = (m, x, y) => m.exits.find((e) => Math.abs((e.side === 'E' || e.side === 'W' ? y : x) - (e.at + 1) * 32) < 62 && ((e.side === 'E' && x > m.px - 34) || (e.side === 'W' && x < 34) || (e.side === 'N' && y < 46) || (e.side === 'S' && y > m.py - 38))) || null
/** the exit that leads from one map to another, along the chain */
export function exitTo(from, to) { const q = [[from, null]], seen = new Set([from]); while (q.length) { const [m, f] = q.shift(); if (m === to) return f; for (const e of MAPS[m].exits) if (!seen.has(e.to)) { seen.add(e.to); q.push([e.to, f || e]) } } return null }
/** the closed places of a map */
export const shutOf = (id, open = {}) => (MAPS[id].gates || []).filter((g) => !open[g.id])
