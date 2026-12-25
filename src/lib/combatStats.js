/**
 * Combat stats (power rework, step 4 — not used by fights until POWER_V2 is switched on in power.js).
 * Monsters: a personality (archetype) of six values 1–5 that always add up to 18, so it says where a monster is strong or weak,
 * never how strong it is (that is still map tier × kind). Draft reviewed by the owner: project doc claude/monster-stats-draft.md.
 * Members: six stats that grow with each member's own level by role, plus manual points (1 per 2 levels, max 10 per stat).
 */
export const MON_STATS = ['atk', 'def', 'mag', 'res', 'spd', 'ten']
export const ARCH = {
  B: { name: 'สมดุล', v: [3, 3, 3, 3, 3, 3] },
  S: { name: 'ว่องไว', v: [3, 2, 2, 3, 5, 3] },
  R: { name: 'ดุดัน', v: [5, 3, 1, 2, 3, 4] },
  T: { name: 'เกราะหนา', v: [3, 5, 1, 2, 2, 5] },
  C: { name: 'จอมเวท', v: [1, 2, 5, 4, 3, 3] },
  P: { name: 'วิญญาณ', v: [2, 1, 4, 5, 4, 2] },
  X: { name: 'พิษ/ก่อกวน', v: [2, 2, 4, 3, 4, 3] },
  E: { name: 'จอมหลบ', v: [2, 2, 3, 3, 5, 3] },
  G: { name: 'โกเลม', v: [4, 5, 1, 2, 1, 5] },
  H: { name: 'สัตว์ถึก', v: [4, 4, 1, 3, 2, 4] },
}
export const MON_ARCH = { slime_g: 'B', rabbit: 'S', mushroom: 'X', bee: 'X', boar: 'R', crow: 'E', sprout: 'B', snail: 'T', ladybug: 'T', frog_g: 'S', mole_m: 'H', duck: 'E', worm_m: 'H', scarecrow: 'C', king_slime: 'H', wolf: 'S', spider: 'X', treant: 'T', owlbear: 'R', goblin: 'E', fox_fire: 'C', beetle: 'T', bat: 'S', deer: 'S', mushroom_p: 'X', monkey: 'E', raccoon: 'E', pixie: 'P', bandit: 'R', ent: 'T', mole: 'H', rockling: 'G', cave_bat: 'S', skeleton: 'B', gem_crab: 'T', worm: 'H', kobold: 'E', ooze: 'X', drill: 'G', bat_g: 'S', slime_r: 'X', dwarf: 'R', spider_c: 'C', iron_golem: 'G', crystal_wyrm: 'C', frog: 'X', leech: 'X', croc: 'R', wisp: 'P', lizard: 'S', mosquito: 'X', hag: 'C', toad_king: 'H', turtle_s: 'T', eel: 'C', bog_zombie: 'H', dragonfly: 'S', snake_s: 'X', hydra_jr: 'R', bog_lord: 'H', scorpion: 'X', mummy: 'H', cactus: 'T', vulture: 'S', sandworm: 'R', djinn: 'C', jackal: 'S', beetle_s: 'T', camel: 'H', lizard_d: 'S', tumble: 'E', cobra: 'X', sand_golem: 'G', pharaoh: 'C', sphinx: 'B', yeti_jr: 'R', ice_slime: 'B', penguin: 'S', snow_wolf: 'S', frost_bird: 'C', snowman: 'T', ice_imp: 'C', mammoth: 'H', seal: 'H', owl_s: 'E', ice_golem: 'G', fox_s: 'E', walrus: 'R', frost_knight: 'T', ice_dragon: 'C', lava_slime: 'X', salamander: 'C', imp: 'E', magma_golem: 'G', fire_bat: 'S', hellhound: 'R', ember: 'P', fire_crab: 'T', phoenix_s: 'C', rock_turtle: 'T', fire_snake: 'X', demon_jr: 'C', ash_wolf: 'S', efreet: 'C', red_dragon: 'R', ghost: 'P', gargoyle: 'G', vampire_bat: 'S', armor: 'T', shadow_cat: 'E', book_mimic: 'C', chest_mimic: 'H', wraith: 'P', banshee: 'P', skull_mage: 'C', candle: 'P', doll: 'X', lich: 'C', death_knight: 'B', shadow_lord: 'P', core_knight: 'T', core_warden: 'G', aran: 'C' }
export const MON_ABILITY = {
  scarecrow: 'ฝูงอีกาคุ้มกัน: ว่องไวขึ้นเมื่อสู้นาน',
  king_slime: 'แตกร่าง: ฟื้นพลังส่วนหนึ่งครั้งเดียว',
  bandit: 'ซุ่มโจมตี: ตีแรงก่อนในจังหวะแรก',
  ent: 'รากหยั่งลึก: ต้านกายภาพสูงขึ้นเมื่อเลือดน้อย',
  iron_golem: 'ผิวเหล็ก: กายภาพเข้ายาก แต่แพ้เวท',
  crystal_wyrm: 'ลมหายใจผลึก: เวทแรงทุก 3 จังหวะ',
  hydra_jr: 'หัวงอกใหม่: ฟื้นตัวเมื่อไม่ถูกตีหนัก',
  bog_lord: 'โคลนดูด: ลดความเร็วของทีม',
  pharaoh: 'คำสาปสุสาน: ลดพลังฟื้นฟูของทีม',
  sphinx: 'ปริศนา: ต้านทุกอย่างสมดุล ไม่มีจุดอ่อนเด่น',
  frost_knight: 'โล่น้ำแข็ง: กันการโจมตีแรกทุกการต่อสู้',
  ice_dragon: 'พายุหิมะ: เวทน้ำแข็งกระจาย',
  efreet: 'เปลวเพลิงจินน์: เวทไฟแรง ต้านเวทสูง',
  red_dragon: 'ปีกเพลิง: กายภาพรุนแรงที่สุดในโลกภายนอก',
  death_knight: 'เกราะมรณะ: แข็งทุกด้าน ไม่มีจุดอ่อนเด่น',
  shadow_lord: 'กลืนเงา: หลบและต้านเวทสูง',
  core_knight: 'เศษผลึกสะท้อน: สะท้อนเวทบางส่วน',
  core_warden: 'แผ่นผลึกกันอุกกาบาต: ตัดสินด้วยพลังเท่านั้น',
  aran: 'ผู้พิทักษ์คนสุดท้าย: เวทสูงสุด ต้านอุกกาบาต',
}
/** a monster's six values (glowing forms share their normal form's personality) */
export const monStats = (id) => { const a = ARCH[MON_ARCH[String(id).replace(/_glow$/, '')]] || ARCH.B; return Object.fromEntries(MON_STATS.map((k, i) => [k, a.v[i]])) }

export const STATS = ['str', 'vit', 'int', 'dex', 'luk', 'wis']
export const STAT_TH = { str: 'พลังกาย', vit: 'อึด', int: 'ปัญญา', dex: 'คล่องแคล่ว', luk: 'โชค', wis: 'จิตใจ' }
/** growth per own level by role (each adds up to 6) */
export const GROWTH = {
  knight: { str: 2, vit: 2, dex: 1, int: 0.25, wis: 0.5, luk: 0.25 },
  healer: { wis: 2, vit: 1.5, int: 1, str: 0.5, dex: 0.5, luk: 0.5 },
  mage: { int: 2.5, wis: 1.5, dex: 0.75, vit: 0.5, str: 0.25, luk: 0.5 },
  ranger: { dex: 2, luk: 1.5, str: 1, vit: 0.5, int: 0.5, wis: 0.5 },
}
export const STAT_BASE = 5
export const PT_VALUE = 3 // one manual point = +3 to that stat
export const PT_MAX = 10 // manual points per stat per member
export const ptsOf = (lv) => Math.floor(Math.max(0, lv - 1) / 2) // 1 point every 2 levels
/** one member's stats at an own level, with manual points {str: n, ...} (over-the-cap or unearned points are ignored) */
export function memberStats(id, lv, pts = {}) {
  const g = GROWTH[id] || GROWTH.knight
  let left = ptsOf(lv)
  const out = {}
  for (const k of STATS) { const p = Math.max(0, Math.min(PT_MAX, Math.floor(pts[k] || 0), left)); left -= p; out[k] = Math.round((STAT_BASE + g[k] * lv + p * PT_VALUE) * 10) / 10 }
  return out
}
/** the party's stats: the sum over members who fight */
export function partyStats(members) {
  const s = Object.fromEntries(STATS.map((k) => [k, 0]))
  for (const m of members) { const st = memberStats(m.id, m.lv, m.pts); for (const k of STATS) s[k] += st[k] }
  return s
}
/**
 * matchup in win points: our stat share against the monster's personality. Offence exploits a weak defence
 * (STR vs low DEF, INT vs low RES); defence matters against a strong attack (VIT vs ATK, WIS vs MAG, DEX vs SPD).
 * A balanced party scores about 0; the total is capped at ±MATCH_CAP points.
 */
export const MATCH_K = 30
export const MATCH_CAP = 12
const PAIRS = [['str', 'def', -1], ['int', 'res', -1], ['vit', 'atk', 1], ['wis', 'mag', 1], ['dex', 'spd', 1]]
export function matchup(ps, mon) {
  const ms = monStats(mon.id), mean = (ps.str + ps.vit + ps.int + ps.dex + ps.wis) / 5
  if (!(mean > 0)) return 0
  let t = 0
  // only the monster's weak spots (offence) and its threats (defence) count, so a stat is never punished for a threat that is not there
  for (const [a, b, sign] of PAIRS) t += Math.max(0, sign * (ms[b] - 3) / 2) * (ps[a] / mean - 1)
  return Math.max(-MATCH_CAP, Math.min(MATCH_CAP, Math.round(t * MATCH_K * 10) / 10))
}

/**
 * ท่าทีทีม (party stance, idea from GPT's Challenge Tower): a standing choice for idle hunting. Each one trades something,
 * so none is always best. Elites and bosses telegraph their ability (monster book): the stance that answers it gives
 * STANCE_RIGHT win points, any other non-balanced stance STANCE_WRONG.
 */
export const STANCES = [
  { id: 'balanced', name: 'สมดุล', text: 'ไม่ได้ไม่เสีย', power: 0, win: 0, mana: 0, loot: 1 },
  { id: 'burst', name: 'บุกหนัก', text: 'พลังทีม +10% แต่มานาสำหรับสกิลลดลง 2 ต่อวัน', power: 10, win: 0, mana: -2, loot: 1 },
  { id: 'guard', name: 'ตั้งรับ', text: 'โอกาสชนะ +4 แต้ม แต่โอกาสได้ของประจำตัวและวัสดุ ×0.9', power: 0, win: 4, mana: 0, loot: 0.9 },
  { id: 'conserve', name: 'ถนอมแรง', text: 'พลังทีม −10% แต่มานาสำหรับสกิลเพิ่ม 2 ต่อวัน', power: -10, win: 0, mana: 2, loot: 1 },
]
export const STANCE_BY_ID = Object.fromEntries(STANCES.map((s) => [s.id, s]))
export const STANCE_RIGHT = 6, STANCE_WRONG = -2
/** the stance that answers each elite/boss ability */
export const MON_COUNTER = {
  scarecrow: 'burst', king_slime: 'burst', bandit: 'guard', ent: 'conserve', iron_golem: 'conserve', crystal_wyrm: 'guard',
  hydra_jr: 'burst', bog_lord: 'conserve', pharaoh: 'burst', sphinx: 'conserve', frost_knight: 'conserve', ice_dragon: 'guard',
  efreet: 'guard', red_dragon: 'guard', death_knight: 'conserve', shadow_lord: 'burst', core_knight: 'conserve', core_warden: 'guard', aran: 'guard',
}
/** win points from the stance against one monster: the stance's own points + answering (or not) the monster's ability */
export function stancePts(stance, mon) {
  const st = STANCE_BY_ID[stance] || STANCES[0], id = String(mon.id).replace(/_glow$/, ''), c = MON_COUNTER[id]
  return st.win + (!c || st.id === 'balanced' ? 0 : st.id === c ? STANCE_RIGHT : STANCE_WRONG)
}
/** monster-book research: the personality shows after this many kills (glowing kills count too) */
export const RESEARCH_KILLS = { normal: 10, elite: 3, boss: 3 }
