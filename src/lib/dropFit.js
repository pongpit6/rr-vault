/**
 * What each monster really drops (owner 22 Dec 2026: "ไอเทมที่ดรอปจากมอนสเตอร์บางชิ้น ชื่อกับของที่ดรอปมา มันไม่สัมพันธ์กัน").
 *
 * 1. Pictures. The names were right, the trophy pictures sat in the wrong slots of the icon atlas from the day they were
 *    added. TROPHY_ART says which atlas slot really holds a monster's trophy. DROP_ART lists the ones drawn on
 *    23 Dec 2026 (atlas `drop_<id>`). A monster in neither list shows its portrait.
 * 2. Materials. A monster now drops the materials that fit it, not any material of its map. matWeights() spreads the odds
 *    so that over the 13 everyday monsters of a map every material comes out exactly as often as before.
 */
const OWN = 'slime_g rabbit mushroom boar crow sprout snail ladybug scarecrow king_slime wolf treant goblin fox_fire croc eel fire_bat fire_snake demon_jr ash_wolf skull_mage candle doll'.split(' ')
export const TROPHY_ART = {
  ...Object.fromEntries(OWN.map((id) => [id, id])),
  frog_g: 'worm_m', mole_m: 'pixie', duck: 'spider_c', worm_m: 'drill', beetle: 'bat', bat: 'mole', raccoon: 'slime_r', pixie: 'bog_lord', bandit: 'gem_crab', ent: 'leech',
  mole: 'raccoon', rockling: 'shadow_lord', cave_bat: 'rockling', kobold: 'toad_king', frog: 'mushroom_p', wisp: 'hag', lizard: 'wisp', mosquito: 'djinn', bog_zombie: 'camel',
  dragonfly: 'sand_golem', snake_s: 'fox_s', hydra_jr: 'phoenix_s', mummy: 'sphinx', vulture: 'snow_wolf', beetle_s: 'ice_slime', lizard_d: 'mummy', tumble: 'iron_golem',
  pharaoh: 'yeti_jr', yeti_jr: 'ice_imp', ice_slime: 'lava_slime', snow_wolf: 'frost_knight', frost_bird: 'ent', ice_golem: 'magma_golem', frost_knight: 'worm',
  lava_slime: 'book_mimic', magma_golem: 'shadow_cat', hellhound: 'red_dragon', ember: 'vampire_bat', fire_crab: 'chest_mimic', rock_turtle: 'wraith', ghost: 'banshee',
  gargoyle: 'fire_crab', book_mimic: 'frost_bird', death_knight: 'kobold',
}
const DROP_ART = new Set('deer mushroom_p monkey skeleton gem_crab worm ooze drill bat_g slime_r dwarf spider_c iron_golem crystal_wyrm leech hag toad_king turtle_s bog_lord scorpion cactus sandworm djinn jackal camel cobra sand_golem sphinx penguin snowman ice_imp mammoth seal owl_s fox_s walrus ice_dragon salamander imp phoenix_s efreet red_dragon vampire_bat armor shadow_cat chest_mimic wraith banshee lich shadow_lord core_knight core_warden aran bee spider owlbear'.split(' '))
/** atlas key of a monster's trophy, or null when it has no picture yet (ItemIcon then shows the monster itself) */
export const trophyArt = (id) => (DROP_ART.has(id) ? `drop_${id}` : TROPHY_ART[id] ? `tro_${TROPHY_ART[id]}` : null)

/** which of its map's materials suit each everyday monster (elites, bosses and anything not listed drop every material of the map) */
const FIT = {
  slime_g: 'herb', rabbit: 'fiber herb', mushroom: 'herb', bee: 'herb', boar: 'wood', crow: 'wood fiber', sprout: 'herb wood', snail: 'fiber herb', ladybug: 'fiber herb', frog_g: 'fiber', mole_m: 'wood', duck: 'fiber', worm_m: 'wood',
  wolf: 'hide', spider: 'wood herb', treant: 'wood', owlbear: 'hide', goblin: 'fruit herb hide', fox_fire: 'hide', beetle: 'wood', bat: 'fruit', deer: 'hide herb', mushroom_p: 'herb', monkey: 'fruit', raccoon: 'fruit hide', pixie: 'herb wood',
  mole: 'stone', rockling: 'stone', cave_bat: 'stone', skeleton: 'iron stone', gem_crab: 'crystal', worm: 'stone', kobold: 'iron stone crystal', ooze: 'iron', drill: 'iron', bat_g: 'crystal', slime_r: 'iron', dwarf: 'iron crystal', spider_c: 'crystal',
  frog: 'ink herb', leech: 'ink', croc: 'hide', wisp: 'ink', lizard: 'hide', mosquito: 'ink herb', hag: 'herb ink', toad_king: 'hide herb', turtle_s: 'herb', eel: 'hide ink', bog_zombie: 'ink herb', dragonfly: 'herb', snake_s: 'hide',
  scorpion: 'dye stone', mummy: 'cloth', cactus: 'dye', vulture: 'cloth', sandworm: 'stone', djinn: 'cloth', jackal: 'cloth dye', beetle_s: 'dye stone', camel: 'cloth', lizard_d: 'stone dye', tumble: 'dye stone', cobra: 'dye', sand_golem: 'stone',
  yeti_jr: 'hide crystal', ice_slime: 'crystal', penguin: 'feather', snow_wolf: 'hide feather', frost_bird: 'feather', snowman: 'crystal', ice_imp: 'crystal feather', mammoth: 'hide', seal: 'hide', owl_s: 'feather', ice_golem: 'crystal', fox_s: 'hide feather', walrus: 'hide',
  lava_slime: 'iron', salamander: 'ink crystal', imp: 'ink iron', magma_golem: 'iron crystal', fire_bat: 'ink', hellhound: 'iron', ember: 'crystal', fire_crab: 'crystal iron', phoenix_s: 'crystal', rock_turtle: 'iron crystal', fire_snake: 'ink', demon_jr: 'ink iron', ash_wolf: 'ink',
  ghost: 'cloth', gargoyle: 'crystal', vampire_bat: 'dye', armor: 'cloth crystal', shadow_cat: 'ink', book_mimic: 'ink', chest_mimic: 'crystal dye', wraith: 'cloth', banshee: 'cloth', skull_mage: 'ink crystal', candle: 'dye', doll: 'cloth dye', lich: 'crystal ink',
}
/** give every everyday monster of a map its own odds per material: rows add up to 1, and each material's total stays what it was */
export function matWeights(map) {
  const mons = map.mons.filter((m) => m.kind === 'normal'), n = map.mats.length, goal = mons.length / n
  const W = mons.map((m) => { const f = (FIT[m.id] || map.mats.join(' ')).split(' '); return map.mats.map((k) => (f.includes(k) ? 1 : 0)) })
  for (let i = 0; i < 400; i++) {
    for (let c = 0; c < n; c++) { const t = W.reduce((a, r) => a + r[c], 0); W.forEach((r) => { r[c] *= goal / t }) }
    for (const r of W) { const t = r.reduce((a, b) => a + b, 0); for (let c = 0; c < n; c++) r[c] /= t }
  }
  return Object.fromEntries(mons.map((m, i) => [m.id, Object.fromEntries(map.mats.map((k, c) => [k, W[i][c]]).filter(([, w]) => w > 0.02))]))
}
