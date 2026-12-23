// Which pictures make up a card: the new card art (public/sprites/card/<id>.png, PixelLab), the scene behind it and
// the border by rarity. Presentation only; names, numbers and rules stay in cards.json.
const P = './sprites/card/'
const MAP_OF = { ทุ่งหญ้า: 'meadow', ป่าลึก: 'forest', เหมือง: 'mine', หนองน้ำ: 'swamp', ทะเลทราย: 'desert', หิมะ: 'snow', ภูเขาไฟ: 'volcano', ปราสาทเงา: 'shadow', แกนผลึก: 'core' }
const GROUP = {
  ทหารเงา: 'bg_shadow', สัตว์เลี้ยง: 'bg_home', 'NPC เมือง': 'bg_town', 'NPC เทศกาล': 'bg_festival', 'NPC ผู้ซื้อ': 'bg_plaza', บอสระบบ: 'bg_office', ปาร์ตี้: 'bg_plaza',
  อุปกรณ์ความก้าวหน้า: 'bg_armory', ของวิเศษ: 'bg_treasury', วัสดุทั่วไป: 'bg_nature', 'Skill Tree': 'bg_arcane', สกิลปาร์ตี้: 'bg_arcane', สกิลพิเศษ: 'bg_holy', สกิลตำนาน: 'bg_holy',
  กิจกรรมแคมป์: 'bg_camp', ของใช้สิ้นเปลือง: 'bg_camp', อาคาร: 'bg_plaza', ของตกแต่ง: 'bg_plaza', ชุดร้านค้า: 'bg_town', ชุดฮีโร่: 'bg_plaza', ชุดเรียนจบ: 'bg_grad', ชุดวันเกิด: 'bg_festival', เรื่องของปิ่น: 'bg_library', เรื่องแกนผลึก: 'map_core', ไพ่ยิปซี: 'bg_arcane',
}
const ONE = {
  npc_smith: 'bg_forge', npc_teacher: 'bg_library', npc_apprentice: 'bg_library', npc_alchemist: 'bg_arcane', npc_banker: 'bg_treasury', npc_guild: 'bg_armory', npc_farmer: 'map_meadow', npc_baker: 'bg_home', npc_shopgirl: 'bg_home',
  boss_credit: 'bg_treasury', month_read: 'bg_library', month_exercise: 'map_forest', month_meditate: 'bg_shadow', month_ontime: 'bg_shadow', month_vocab: 'bg_nature', boss_goal: 'map_meadow', month_nocarb: 'bg_home',
  pet_phoenix_1: 'bg_fire', pet_phoenix_2: 'bg_fire', pet_phoenix_3: 'bg_fire', pet_owl_1: 'map_snow', pet_owl_2: 'map_snow', pet_owl_3: 'map_snow', pet_bunny_1: 'map_snow', pet_bunny_2: 'map_snow', pet_bunny_3: 'map_snow', pet_drake_1: 'bg_treasury', pet_drake_2: 'bg_treasury', pet_drake_3: 'bg_treasury', pet_fox_1: 'bg_nature', pet_fox_2: 'bg_nature', pet_fox_3: 'bg_nature', pet_turtle_1: 'map_meadow', pet_turtle_2: 'map_meadow', pet_turtle_3: 'map_meadow',
  mat_stone: 'map_mine', mat_iron: 'map_mine', mat_crystal: 'map_mine', mat_ink: 'bg_library', mat_page: 'bg_library', mat_mcrystal: 'bg_arcane', mat_shard: 'bg_treasury', mat_star: 'bg_holy', mat_eqshard: 'bg_forge', mat_cloth: 'bg_home', mat_dye: 'bg_home', rl_map: 'map_forest', rl_snack: 'bg_home', rl_glasses: 'bg_library', rl_bag: 'bg_camp',
  tree_meteor: 'bg_fire', tree_revive: 'bg_nature', tree_bless: 'bg_holy', tree_hawk: 'bg_nature', party_skill_fireball: 'bg_fire', party_skill_streak3: 'bg_fire', party_skill_streak30: 'bg_holy', party_skill_shield: 'bg_holy', iron_heart: 'bg_forge', debt_hunter: 'bg_office', thrift_hand: 'bg_treasury', book_sage: 'bg_library', chronicler: 'bg_library', polyglot: 'bg_arcane', still_mind: 'bg_nature', patient_eye: 'bg_arcane', lg_quake: 'map_volcano', lg_tome: 'bg_library', lg_trail: 'map_meadow', unison: 'bg_arcane',
  camp_smith: 'bg_forge', camp_farm: 'map_meadow', camp_pray: 'bg_holy', camp_garden: 'bg_nature', camp_mine: 'map_mine', camp_study: 'bg_library', kit: 'bg_forge', pin_1: 'bg_town', skin_samurai: 'bg_festival', skin_royal: 'bg_armory', skin_flame: 'bg_nature', skin_ninja: 'bg_shadow', skin_ranger: 'map_forest', skin_scholar: 'bg_library', skin_thai: 'bg_holy', skin_paladin: 'bg_holy', skin_dark: 'bg_shadow', skin_nomad: 'map_desert', skin_arctic: 'map_snow', skin_hood: 'bg_shadow', skin_alchemist: 'bg_forge', skin_hunter: 'map_forest', outfit_50: 'bg_holy', outfit_20: 'bg_town',
  sh_sun: 'bg_fire', sh_frost: 'map_snow', sh_assassin: 'map_desert', sh_crystal: 'map_core', sh_dragon: 'bg_fire', sh_star: 'bg_arcane', sh_astro: 'bg_arcane', sh_en: 'bg_library', sh_monk: 'bg_arcane', sh_zh: 'bg_nature', sh_ko: 'bg_festival', sh_ja: 'bg_nature', sh_gun: 'map_desert', visitor_xmas: 'map_snow', visitor_payday: 'bg_town', visitor_sale: 'bg_town',
}
/** cards that are a place: the scene is the whole picture */
export const isPlace = (c) => /^(map|town|realm|event)_/.test(c.id) || /^core_story_[012]$/.test(c.id)
export const isTarot = (c) => c.art.includes('/tarot/')
export function sceneOf(c) {
  if (isPlace(c)) return `${P}${c.id}.png`
  const eq = /^eq_([a-z]+)_/.exec(c.id)
  const k = ONE[c.id] || (eq ? `map_${eq[1]}` : /^career_(ring|satchel)/.test(c.id) ? 'bg_treasury' : /^decor_ev_/.test(c.id) ? 'bg_festival' : /^decor_cr_/.test(c.id) ? 'bg_nature' : /^quest_/.test(c.id) && c.region ? `map_${MAP_OF[c.region]}` : c.region && MAP_OF[c.region] && !GROUP[c.group] ? `map_${MAP_OF[c.region]}` : GROUP[c.group] || (MAP_OF[c.region] ? `map_${MAP_OF[c.region]}` : 'bg_plaza'))
  return `${P}${k}.png`
}
/** the thing on the card, or null for a place */
export const picOf = (c) => (isPlace(c) ? null : isTarot(c) ? c.art : `${P}${c.id}.png`)
/** one picture for tiny icons */
export const iconOf = (c) => (c ? picOf(c) || sceneOf(c) : undefined)
export const isGlow = (c) => c.id.endsWith('_glow')
export const FULL = (k) => `${P}f_${k}.png`
export const SMALL = (k) => `${P}s_${k}.png`
export const BACK = (k) => `${P}back_${k}.png`
export const BADGE = (k) => `${P}${k}.png`

/** everything Card3D needs to draw a Crystal Duel card */
export const duelFace = (c) => ({
  key: c.id, set: 'a', border: `a_${c.rarity}`, scene: sceneOf(c), pic: picOf(c), tarot: isTarot(c), name: c.name, type: [c.sub || c.type, c.tribe].filter(Boolean).join(' · '),
  text: c.rules || '', mana: c.mana, atk: c.atk, hp: c.hp, gem: c.rarity, glow: isGlow(c), shine: c.rarity === 'legendary' || c.rarity === 'epic' || isGlow(c),
})
/** the same for a card of the LifeQuest album */
export const albumBorder = (mon, glow) => `b_${glow ? 'glow' : mon.kind}`
export const albumFace = (mon, glow, { type, text, lv, max }) => ({
  key: `al_${mon.id}${glow ? '_g' : ''}_${lv}`, set: 'b', border: albumBorder(mon, glow), scene: `${P}map_${mon.map}.png`, pic: `${P}${mon.id}${glow ? '_glow' : ''}.png`,
  name: mon.name, type, text, pips: glow ? null : { lv, max }, glow, shine: glow || mon.kind === 'boss',
})
