/* Monster farming, energy from real discipline, skill tree, discipline chests and the workshop.
 * Everything runs on the "rpg" item (data.farm …), so it syncs like the rest of the game. */
import { isNight, isFullMoon, NIGHT } from './timeOfDay'
import { CARD_DROP, GLOW_CARD, addCard, pityCards } from './cards'
import { glowBoosted } from './rarity'
import { MAPS, MAP_BY_ID, MON_BY_ID, MATS, trophyPrice, BOSS_AFTER, bossOf, eliteOf, normalsOf, CORE_MAP, matOf } from './farmData'
import { trophyArt } from './dropFit'
import { nmStar, nmChance, nmLaw, nmWin, nmBossReady } from './nightmare'
import { addDays } from './habits'
import { partyPower, winChance, mapWinRate, coreWinChance, raidWinChance, comebackReach, nightPower, CORE_POW, CORE_FATIGUE } from './power'
import { dropEquip } from './equip'
import { STANCE_BY_ID } from './combatStats'
import { bkNow, todayBkk } from './bkkDate'

/* ---------------- energy: real discipline is the fuel ---------------- */
// points per habit done today; harder habits give more
export const ENERGY_PTS = [
  ['logged', 'จดบัญชี', 2], ['read', 'อ่านหนังสือ', 2], ['vocab', 'เรียนภาษา', 2],
  ['meditate', 'นั่งสมาธิ', 3], ['nospend', 'วันไม่ใช้เงิน', 3], ['budget', 'ใช้จ่ายอยู่ในงบ', 3], ['ontime', 'นอนตรงเวลา', 4],
  ['nocarb', 'ไม่กินแป้ง/น้ำตาล', 4], ['exercise', 'ออกกำลังกายครบ', 5], ['paid', 'จ่ายหนี้', 5], ['saved', 'ออม/ลงทุน', 5],
]
export const STAMINA_BASE = 20, STAMINA_BONUS_MAX = 20
export function energyOf({ traces = {}, habitDays = {}, condition, today }) {
  const done = { ...traces, ontime: !!habitDays[today]?.sleep?.onTime }
  const parts = ENERGY_PTS.map(([id, name, pts]) => ({ id, name, pts, done: !!done[id] }))
  const pts = parts.filter((p) => p.done).reduce((s, p) => s + p.pts, 0)
  const fit = condition?.id === 'fit' ? 5 : 0
  return {
    parts, pts, fit,
    stamina: STAMINA_BASE + Math.min(STAMINA_BONUS_MAX, pts) + fit,
    mana: 3 + Math.floor(pts / 2),
    hard: ['exercise', 'nocarb', 'paid', 'saved'].filter((k) => done[k]).length, // each one adds rare-drop luck today
  }
}

/* ---------------- skill tree: every skill works by itself ----------------
 * steady skills always apply; chance skills roll each fight and spend mana (from today's discipline) when they fire */
export const TREE = [
  { id: 'blade', member: 'knight', name: 'คมดาบวินัย', icon: 'sk_slash', kind: 'steady', text: (r) => `พลังทีม +${r * 5}%` },
  { id: 'storm', member: 'knight', name: 'ฟันพายุ', icon: 'sk_storm', kind: 'chance', mana: 1, chance: (r) => r * 0.04, text: (r) => `โอกาส ${r * 4}% ที่ของดรอปรอบนั้น ×2` },
  { id: 'bless', member: 'healer', name: 'พรคุ้มครอง', icon: 'sk_shield', kind: 'steady', text: (r) => `แพ้แล้วมีโอกาสลุกขึ้นสู้ใหม่ ${r * 6}%` },
  { id: 'revive', member: 'healer', name: 'แสงฟื้นฟู', icon: 'sk_heal', kind: 'chance', mana: 1, chance: (r) => r * 0.1, text: (r) => `ตอนกำลังจะแพ้ โอกาส ${r * 10}% พลิกเป็นชนะ` },
  { id: 'arcane', member: 'mage', name: 'พลังเวท', icon: 'sk_fireball', kind: 'steady', text: (r) => `พลังทีม +${r * 4}%` },
  { id: 'meteor', member: 'mage', name: 'อุกกาบาต', icon: 'sk_meteor', kind: 'chance', mana: 2, chance: (r) => r * 0.15, text: (r) => `เจอหัวหน้า/บอส โอกาส ${r * 15}% ชนะแน่นอน + ของประจำตัวเพิ่ม 1 (ผู้พิทักษ์แกนผลึกและอารันกันอุกกาบาตได้)` },
  { id: 'eye', member: 'ranger', name: 'สายตาพราน', icon: 'sk_eagle', kind: 'steady', text: (r) => `โอกาสดรอปวัสดุ +${r * 4}%` },
  { id: 'hawk', member: 'ranger', name: 'ตาเหยี่ยว', icon: 'sk_arrow', kind: 'chance', mana: 1, chance: (r) => r * 0.06, text: (r) => `โอกาส ${r * 6}% ได้วัสดุเพิ่มอีก 1 ชิ้น` },
]
export const TREE_BY_ID = Object.fromEntries(TREE.map((t) => [t.id, t]))
export const SKILLS_V = 2 // bump to refund every skill point after a rebalance
/** cost to go from rank r-1 to r */
export const rankCost = (r) => (r <= 3 ? { pts: 1 } : r === 4 ? { pts: 1, page: 3, ink: 3 } : { pts: 2, page: 5, ink: 5, star: 1 })

/* ---------------- relics: villagers make them from materials; they work on their own while hunting ---------------- */
export const RELICS = [
  { id: 'rl_sword', npc: 'npc_smith', name: 'ดาบล่าสัตว์', eff: [8, 14, 20], text: (v) => `พลังทีม +${v}% · ชนะง่ายขึ้นทุกแผนที่`, need: [{ iron: 4, wood: 4 }, { iron: 8, crystal: 2 }, { iron: 12, crystal: 5, ink: 2 }] },
  { id: 'rl_shield', npc: 'npc_smith', name: 'โล่ไม้โอ๊ก', eff: [5, 10, 15], text: (v) => `โอกาสชนะทุกไฟต์ +${v} แต้ม (เช่น 60% → ${60 + v}%)`, need: [{ wood: 6, stone: 4 }, { wood: 10, iron: 4 }, { wood: 14, iron: 8, crystal: 2 }] },
  { id: 'rl_flask', npc: 'npc_alchemist', name: 'ขวดยาวิเศษ', eff: [15, 11, 8], text: (v) => `ได้ยาฟื้นพลังฟรี 1 ขวดทุก ${v} ไฟต์ · ยาใช้เองตอนแพ้ เปลี่ยนเป็นชนะ`, need: [{ herb: 6, crystal: 1 }, { herb: 10, crystal: 3 }, { herb: 15, crystal: 5, ink: 2 }] },
  { id: 'rl_dust', npc: 'npc_alchemist', name: 'ผงเรืองแสง', eff: [1, 2, 3], text: (v) => `มานา +${v} ต่อวัน · มานาทำให้สกิลแบบสุ่มได้ทำงาน`, need: [{ crystal: 2, fiber: 4 }, { crystal: 4, ink: 2 }, { crystal: 6, ink: 4, page: 1 }] },
  { id: 'rl_badge', npc: 'npc_guild', name: 'ตรานักล่า', eff: [26, 23, 20], text: (v) => `บอสแผนที่ออกทุก ${v} ตัว (ปกติ ${BOSS_AFTER} ตัว)`, need: [{ hide: 4, stone: 4 }, { hide: 8, iron: 4 }, { hide: 12, iron: 6, crystal: 3 }] },
  { id: 'rl_map', npc: 'npc_guild', name: 'แผนที่ขุมทรัพย์', eff: [3, 6, 10], text: (v) => `ของหายาก +${v} แต้ม (มอนทั่วไป ${RARE_ODDS.normal * 100}% → ${RARE_ODDS.normal * 100 + v}%)`, need: [{ cloth: 3, ink: 1 }, { cloth: 6, ink: 3 }, { cloth: 9, ink: 5, page: 2 }] },
  { id: 'rl_bag', npc: 'npc_shopgirl', name: 'กระเป๋าใบใหญ่', eff: [10, 20, 30], text: (v) => `ได้วัสดุชิ้นที่ 2: 15% → ${15 + v}% ทุกครั้งที่ดรอปวัสดุ`, need: [{ hide: 4, fiber: 4 }, { hide: 8, cloth: 3 }, { hide: 12, cloth: 6, dye: 3 }] },
  { id: 'rl_cloak', npc: 'npc_shopgirl', name: 'เสื้อคลุมพราง', eff: [5, 8, 10], text: (v) => `เจอหัวหน้า 10% → ${10 + v}% ต่อไฟต์ · หัวหน้าดรอปวัสดุ ×2`, need: [{ cloth: 3, dye: 1 }, { cloth: 6, dye: 3 }, { cloth: 9, dye: 5, feather: 4 }] },
  { id: 'rl_snack', npc: 'npc_farmer', name: 'ขนมสัตว์ชั้นดี', eff: [5, 10, 15], text: (v) => `ชนะแต่ละตัว สัตว์เลี้ยงมีโอกาส ${v}% คาบวัสดุมาให้อีก 1 ชิ้น`, need: [{ fruit: 4, herb: 4 }, { fruit: 8, herb: 6 }, { fruit: 12, herb: 10, feather: 3 }] },
  { id: 'rl_glasses', npc: 'npc_teacher', name: 'แว่นนักปราชญ์', eff: [1, 1, 2], text: (v) => `แต้มสกิลอิสระ +${v} ทุกครั้งที่เปิดหีบวินัย`, need: [{ ink: 2, crystal: 1 }, { ink: 4, page: 2 }, { ink: 6, page: 4, star: 1 }] },
]
export const RELIC_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]))
export const NPC_INFO = {
  npc_smith: { name: 'ช่างตีเหล็ก', line: "แร่กับไม้เอามาวางตรงนี้ ข้าจะดูให้ว่าใช้ทำอะไรได้บ้าง ด้ามเครื่องมือที่ดีต้องจับถนัด ลองถือก่อนข้าเก็บงานทุกครั้งนะ" },
  npc_alchemist: { name: 'นักเล่นแร่แปรธาตุ', line: "วางสมุนไพรไว้ฝั่งซ้าย ส่วนขวดที่ไม่มีฉลากอย่าเพิ่งเปิด ข้าเรียนเรื่องนี้จากแม่มดหนองตั้งแต่วันแรกที่ทำหม้อเกือบล้น" },
  npc_guild: { name: 'หัวหน้ากิลด์นักล่า', line: "กลับมาแล้วหรือ เล่าให้ข้าฟังหน่อยว่าถนนตรงไหนยังผ่านได้ ข้าจะตรวจเทียบรายงานก่อนลงแผนที่ ส่วนเรื่องระหว่างทางฝากปิ่นไว้ได้เลย" },
  npc_shopgirl: { name: 'ช่างตัดเสื้อ', line: "ชุดนี้จะใส่ออกเดินทางหรือใส่อยู่ในเมือง ข้าจะได้วางกระเป๋าให้หยิบสะดวก คราวก่อนฟินขอช่องเพิ่มจนแทบไม่มีที่เหลือให้เย็บแขน" },
  npc_farmer: { name: 'ชาวนา', line: "ถ้าจะผ่านทุ่งให้ดูกังหันเป็นหลักนะ พ้นแปลงข้าไปก็เป็นทางเข้าป่าแล้ว ส่วนผลไม้ที่เก็บมาเอาให้ข้าดูได้ ข้ากำลังทำขนมให้มิ้นต์พอดี" },
  npc_teacher: { name: 'ครูบรรณารักษ์', line: "เอกสารที่ขาดยังไม่ต้องเติมให้เต็ม จดไว้ก่อนว่าขาดตรงไหน ปิ่นเคยเดาตอนจบให้คนเขียน จนต้องลบใหม่ไปสามหน้าแล้ว" },
}
export const relicSlots = (level) => 3 + (level >= 20 ? 1 : 0) + (level >= 40 ? 1 : 0)
/** effect values of the relics you are wearing */
export function relicFx(f) {
  const fx = {}
  for (const id of f.worn || []) { const r = RELIC_BY_ID[id], t = (f.relics || {})[id]; if (r && t) fx[id] = r.eff[t - 1] }
  return fx
}

/* ---------------- discipline chests: the hard things in real life ---------------- */
export function chestsDue({ habits, rpg, today }) {
  const out = []
  const streakKeys = (id, every, name) => {
    const st = habits?.by?.[id]?.streak || 0
    if (st < every) return
    const start = addDays(today, -(st - 1))
    for (let k = every; k <= st; k += every) out.push({ key: `${id}:${start}:${k}`, name: `${name} ${k} วันติด`, tier: k >= every * 2 ? 2 : 1 })
  }
  streakKeys('exercise', 14, 'ออกกำลังกาย')
  streakKeys('nocarb', 7, 'ไม่กินแป้ง/น้ำตาล')
  streakKeys('meditate', 21, 'นั่งสมาธิ')
  if ((rpg.noSpendStreak || 0) >= 7) for (let k = 7; k <= rpg.noSpendStreak; k += 7) out.push({ key: `nospend:${addDays(today, -(rpg.noSpendStreak - 1))}:${k}`, name: `ไม่ใช้เงิน ${k} วันติด`, tier: 1 })
  for (const b of habits?.finished || []) out.push({ key: `book:${b.id}`, name: `อ่านจบ “${b.title}”`, tier: 1 })
  if (rpg.monthBoss?.done) out.push({ key: `mboss:${rpg.monthBoss.mk}`, name: 'ชนะปีศาจนิสัยประจำเดือน', tier: 2 })
  const save = rpg.quests?.find((q) => q.key.endsWith(':save') && q.key.startsWith('m:'))
  if (save?.done) out.push({ key: `save:${save.key}`, name: 'ออมได้ 20% ทั้งเดือน', tier: 2 })
  for (const b of rpg.bosses || []) if (!b.isGoal && b.defeated && b.account?.type === 'loan') out.push({ key: `debt:${b.id}`, name: `ปลดหนี้ ${b.accName}`, tier: 3 })
  if (rpg.budgetMonth) out.push({ key: `budget:${rpg.budgetMonth}`, name: 'ทุกหมวดอยู่ในงบทั้งเดือน', tier: 2 })
  for (const c of habits?.path?.checkpoints || []) out.push({ key: `path:${c.id}`, name: `ผ่านจุดตรวจหลักสูตร ${c.id}`, tier: 1 })
  return out
}
/** what a chest holds (deterministic from its key, so it can't be re-rolled) */
export function chestLoot(chest) {
  let h = 7; for (const c of chest.key) h = (h * 31 + c.charCodeAt(0)) % 100003
  const pick = (arr) => arr[(h = (h * 17 + 11) % 100003) % arr.length]
  const t = chest.tier
  const mats = {}
  for (let i = 0; i < 3 + t * 2; i++) { const m = pick(['crystal', 'ink', 'iron', 'hide', 'cloth', 'dye', 'feather']); mats[m] = (mats[m] || 0) + 1 }
  return { fiat: 150 * t, points: t >= 2 ? 2 : 1, page: 1 + t, star: t >= 2 ? 1 : 0, mats }
}

/* ---------------- workshop ---------------- */
export const RECIPES = [
  { id: 'potion', npc: 'npc_alchemist', name: 'ยาฟื้นพลัง', icon: 'Pill', need: { herb: 3 }, gives: "ใช้เองตอนแพ้ เปลี่ยนเป็นชนะ 1 ครั้ง" },
  { id: 'kit', npc: 'npc_smith', name: 'ชุดวัสดุก่อสร้าง', icon: 'Hammer', need: { wood: 6, stone: 6, iron: 2 }, gives: "สร้าง/อัปเกรดอาคารครั้งถัดไป ลด FIAT 40%" },
  { id: 'cr_garden', npc: 'npc_smith', name: 'สวนสมุนไพร', icon: 'Sprout', need: { herb: 6, fruit: 4, wood: 4 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +6" },
  { id: 'cr_totem', npc: 'npc_smith', name: 'เสาโทเท็มนักล่า', icon: 'Trophy', need: { wood: 8, feather: 4, hide: 4 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +8" },
  { id: 'cr_tapestry', npc: 'npc_smith', name: 'ผ้าแขวนลายมอนสเตอร์', icon: 'Flag', need: { fiber: 6, cloth: 3, dye: 3 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +8" },
  { id: 'cr_lamp', npc: 'npc_smith', name: 'โคมคริสตัล', icon: 'Lightbulb', need: { crystal: 4, iron: 4 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +10" },
  { id: 'cr_hero', npc: 'npc_smith', name: 'รูปปั้นวีรบุรุษ', icon: 'Award', need: { stone: 15, crystal: 3, star: 1 }, decor: true, gives: "ของตกแต่งตำนาน · ความสุข +20" },
  // more pieces made from monster materials (PixelLab art cr_<id>)
  { id: 'cr_featherwind', npc: 'npc_smith', name: 'กระดิ่งลมขนนก', art: 'cr_featherwind', need: { feather: 8, cloth: 3 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +6" },
  { id: 'cr_cactusgarden', npc: 'npc_smith', name: 'สวนกระบองเพชร', art: 'cr_cactusgarden', need: { stone: 6, dye: 4, fiber: 4 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +6" },
  { id: 'cr_mushhut', npc: 'npc_smith', name: 'บ้านเห็ดยักษ์', art: 'cr_mushhut', need: { herb: 8, fiber: 6, wood: 4 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +7" },
  { id: 'cr_spiderweb', npc: 'npc_smith', name: 'ใยแมงมุมประดับ', art: 'cr_spiderweb', need: { fiber: 10, cloth: 3 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +7" },
  { id: 'cr_scarecrow', npc: 'npc_smith', name: 'หุ่นไล่กาฟักทอง', art: 'cr_scarecrow', need: { wood: 6, fruit: 6, cloth: 3 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +7" },
  { id: 'cr_beetlecart', npc: 'npc_smith', name: 'รถลากด้วงเขาเหล็ก', art: 'cr_beetlecart', need: { wood: 8, iron: 5, hide: 4 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +8" },
  { id: 'cr_hidetent', npc: 'npc_smith', name: 'กระโจมนักล่า', art: 'cr_hidetent', need: { hide: 10, wood: 6, cloth: 4 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +9" },
  { id: 'cr_slimefountain', npc: 'npc_smith', name: 'น้ำพุสไลม์', art: 'cr_slimefountain', need: { stone: 8, herb: 6, crystal: 2 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +9" },
  { id: 'cr_bonearch', npc: 'npc_smith', name: 'ซุ้มกระดูกมังกร', art: 'cr_bonearch', need: { stone: 10, hide: 6, ink: 2 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +9" },
  { id: 'cr_wispcage', npc: 'npc_smith', name: 'โคมวิญญาณหิ่งห้อย', art: 'cr_wispcage', need: { iron: 5, ink: 4, crystal: 3 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +10" },
  { id: 'cr_crystaltree', npc: 'npc_smith', name: 'ต้นไม้คริสตัล', art: 'cr_crystaltree', need: { crystal: 8, wood: 6 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +10" },
  { id: 'cr_lavabrazier', npc: 'npc_smith', name: 'กระถางไฟลาวา', art: 'cr_lavabrazier', need: { iron: 8, crystal: 4, ink: 4 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +11" },
  { id: 'cr_goldbeetle', npc: 'npc_smith', name: 'รูปปั้นด้วงสการับทอง', art: 'cr_goldbeetle', need: { stone: 8, dye: 6, mcrystal: 2 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +12" },
  { id: 'cr_icestatue', npc: 'npc_smith', name: 'รูปสลักน้ำแข็งแมมมอธ', art: 'cr_icestatue', need: { crystal: 10, stone: 8, feather: 4 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +12" },
  { id: 'cr_phoenixnest', npc: 'npc_smith', name: 'รังไข่นกเพลิง', art: 'cr_phoenixnest', need: { feather: 10, ink: 4, page: 2 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +14" },
  { id: 'cr_bookgolem', npc: 'npc_smith', name: 'ตู้หนังสือมิมิค', art: 'cr_bookgolem', need: { ink: 6, cloth: 6, page: 3 }, decor: true, gives: "ของตกแต่งเมือง · ความสุข +15" },
]
export const CRAFT_DECOR = { cr_garden: 6, cr_totem: 8, cr_tapestry: 8, cr_lamp: 10, cr_hero: 20, cr_featherwind: 6, cr_cactusgarden: 6, cr_mushhut: 7, cr_spiderweb: 7, cr_scarecrow: 7, cr_beetlecart: 8, cr_hidetent: 9, cr_slimefountain: 9, cr_bonearch: 9, cr_wispcage: 10, cr_crystaltree: 10, cr_lavabrazier: 11, cr_goldbeetle: 12, cr_icestatue: 12, cr_phoenixnest: 14, cr_bookgolem: 15 }

/* ---------------- shadow soldiers: you in original hero costumes with a shadow aura; expensive, up to 5 ---------------- */
// [id, name, gold, fiat, effect key, value, text, degree, second effect] · again 23 Dec 2026 (the dearest one was worth the least) · prices/values rebalanced 8 Dec 2026 (balance audit: power shadows were weak, guard shadows cheap)
const SH = [
  ['sh_ninja', 'นินจาเงาจันทร์', 6, 1200, 'shadowMana', 3, "มานา +3 ต่อวัน (สกิลสุ่มทำงานได้บ่อยขึ้น)"],
  ['sh_pirate', 'กัปตันพายุคลั่ง', 6, 1200, 'shadowRare', 4, "โอกาสดรอปของหายาก +4%"],
  ['sh_star', 'ยอดมนุษย์ผ้าคลุมดาว', 8, 1500, 'shadowPower', 14, "พลังทีม +14% · ชนะหัวหน้า/บอสง่ายขึ้น +6%", null, { shadowBoss: 6 }],
  ['sh_demon', 'นักดาบอสูรโลหิต', 8, 1500, 'shadowBoss', 14, "ชนะหัวหน้า/บอสง่ายขึ้น +14%"],
  ['sh_crystal', 'ผู้พิทักษ์คริสตัล', 8, 1500, 'shadowGuard', 8, "กันแพ้ +8%"],
  ['sh_rider', 'นักบิดเกราะมังกร', 8, 1500, 'shadowStamina', 3, "พลังกาย +3 ต่อวัน"],
  ['sh_boxer', 'นักชกหมัดเงา', 5, 1000, 'shadowTrophy', 6, "ดรอปของประจำตัว +6%"],
  ['sh_sun', 'จอมเวทสุริยะดำ', 8, 1500, 'shadowMana', 4, "มานา +4 ต่อวัน"],
  ['sh_samurai', 'ซามูไรเกราะดำ', 6, 1200, 'shadowPower', 10, "พลังทีม +10% · กันแพ้ +3%", null, { shadowGuard: 3 }],
  ['sh_cyborg', 'ไซบอร์กแขนพลังงาน', 6, 1200, 'shadowMat', 6, "ดรอปวัสดุ +6%"],
  ['sh_astro', 'อัศวินอวกาศ', 5, 1000, 'shadowRaid', 30, "ป้องกันเมืองตอนถูกบุก +30% · กันแพ้ +4%", null, { shadowGuard: 4 }],
  ['sh_dragon', 'อัศวินมังกรทอง', 10, 2500, 'shadowPower', 20, "พลังทีม +20% · กันแพ้ +5%", null, { shadowGuard: 5 }],
  ['sh_assassin', 'นักฆ่าทะเลทราย', 5, 1000, 'shadowRare', 3, "โอกาสดรอปของหายาก +3%"],
  ['sh_monk', 'พระสายฟ้า', 6, 1200, 'legendQuake', 6, "ชนะแล้วโอกาส 6% ฟาดตัวถัดไปฟรี (ไม่ใช้พลังกาย)"],
  ['sh_gun', 'มือปืนพเนจร', 6, 1200, 'shadowElite', 3, "เจอหัวหน้าบ่อยขึ้น +3%"],
  ['sh_frost', 'นักล่าแม่มดน้ำแข็ง', 8, 1500, 'shadowGuard', 8, "กันแพ้ +8%"],
  // free with a bachelor's degree (ปริญญาตรี) in the language curriculum; never sold
  ['sh_en', 'ดยุกดาบพจนานุกรม', 0, 0, 'shadowPower', 3, "พลังทีม +3%", 'en'],
  ['sh_ja', 'นักธนูพู่กันศาลเจ้า', 0, 0, 'shadowGuard', 3, "กันแพ้ +3%", 'ja'],
  ['sh_zh', 'บัณฑิตกังฟูไม้ไผ่', 0, 0, 'shadowMat', 3, "ดรอปวัสดุ +3%", 'zh'],
  ['sh_ko', 'นักดาบพัดฮันบก', 0, 0, 'shadowRare', 2, "ของหายาก +2%", 'ko'],
]
export const SHADOWS = SH.map(([id, name, gold, fiat, key, val, text, deg, also], i) => ({ id, name, gold, fiat, key, val, text, art: i, deg: deg || null, also: also || null })) // also = a second, smaller effect
export const SHADOW_BY_ID = Object.fromEntries(SHADOWS.map((x) => [x.id, x]))
export const SHADOW_SLOT_LV = [1, 15, 25, 35, 45]
export const shadowSlots = (level) => SHADOW_SLOT_LV.filter((l) => level >= l).length
/** effect totals of the shadow soldiers you field */
export function shadowFx(f) {
  const fx = {}
  for (const id of f.shadowWorn || []) { const x = SHADOW_BY_ID[id]; if (x && !x.deg && (f.shadows || {})[id]) for (const [k, v] of [[x.key, x.val], ...Object.entries(x.also || {})]) fx[k] = (fx[k] || 0) + v } // language heroes are parallel selves now (parallel.js), never in a slot
  return fx
}

/* ---------------- enhancement: magic crystals push gear from +0 to +10 (never breaks; from +5 a miss drops one step) ---------------- */
export const ENH = [null,
  { p: 1, c: 1, fiat: 20 }, { p: 1, c: 1, fiat: 20 }, { p: 1, c: 1, fiat: 20 }, { p: 0.85, c: 1, fiat: 40 }, { p: 0.7, c: 2, fiat: 60 },
  { p: 0.6, c: 2, fiat: 80 }, { p: 0.5, c: 3, fiat: 100 }, { p: 0.4, c: 3, fiat: 150 }, { p: 0.3, c: 4, fiat: 200 }, { p: 0.2, c: 5, fiat: 300 }]
export const ENH_FX = { weapon: 'พลังทีม', armor: 'กันแพ้', boots: 'เจอหัวหน้า', satchel: 'ดรอปวัสดุ', ring: 'ของหายาก' }
/** next step from level n: chance, crystals, FIAT, what a miss does */
export const enhStep = (n, luck = 0) => (n >= 10 ? null : { ...ENH[n + 1], p: Math.min(1, ENH[n + 1].p + luckPp(luck)), luck, down: n >= 5 })
/** แรงสะสม (23 Dec 2026): every miss at a step adds 5 points of chance to that same step until it is reached, so bad luck always ends */
export const LUCK_PP = 0.05
export const luckPp = (misses = 0) => Math.max(0, misses) * LUCK_PP
/** misses so far at the step a piece is about to try: farm.enhLuck[slot][target level] */
export const enhLuck = (f, slot) => f?.enhLuck?.[slot]?.[((f?.enh || {})[slot] || 0) + 1] || 0
export const SHARDS_PER_GOLD = 10

/* ---------------- town raids: monsters come to the town in the background (no stamina), up to 5 times a day ---------------- */
const hash = (str) => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
/** the raids planned for one day (same every time for that date) */
export function raidsOf(date, uid = '') {
  let h = hash(`${uid}:${date}`)
  const r = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) % 10000) / 10000
  const n = Math.floor(r() * 6) // 0–5 raids
  const out = []
  for (let i = 0; i < n; i++) out.push({ id: `${date}:${i}`, at: `${date}T${String(7 + Math.floor(r() * 16)).padStart(2, '0')}:${String(Math.floor(r() * 60)).padStart(2, '0')}`, size: 1 + Math.floor(r() * 5), roll: r() })
  return out.sort((a, b) => a.at.localeCompare(b.at))
}

/* ---------------- idle hunting: +1 stamina every hour (no cap), on top of today's discipline stamina ---------------- */
export const HOUR_MS = 3600e3
/** a happy town sometimes sends an extra stamina point with the hourly one: chance = happiness ÷ 2 (%). Same roll on every device. */
export const happyBonusChance = (happiness = 0) => Math.max(0, Math.min(100, happiness)) / 200
const hourRoll = (hourIdx) => { let x = Math.imul(hourIdx ^ 0x9e3779b9, 2654435761) >>> 0; x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0; return (x % 10000) / 10000 }
/** the hourly bank right now: what's banked + whole hours since it was last counted (+ the happiness bonus for those hours) */
export function hourlyOf(f, now = Date.now(), happiness = 0, tarot = null) {
  const h = f.hourly
  if (!h?.at) return { bank: 0, at: new Date(now).toISOString(), nextIn: HOUR_MS, bonus: 0, bonusToday: 0, tarot: 0, gained: 0, hourToday: 0, tarotToday: 0 }
  const start = new Date(h.at).getTime(), since = Math.max(0, now - start), gained = Math.floor(since / HOUR_MS)
  const chance = happyBonusChance(happiness), today = bkNow(now).toDateString() // Bangkok day
  let bonus = 0, bonusNewToday = 0, tb = 0, hourNewToday = 0, tarotNewToday = 0
  for (let i = 1; i <= gained; i++) {
    const t = start + i * HOUR_MS, hi = Math.floor(t / HOUR_MS)
    const isToday = bkNow(t).toDateString() === today
    if (isToday) hourNewToday++
    if (hourRoll(hi) < chance) { bonus++; if (isToday) bonusNewToday++ }
    // today's tarot card: a chance every hour (after the draw) for 1–3 free stamina
    const ts = tarot && tarot[new Date(t + 7 * HOUR_MS).toISOString().slice(0, 10)]
    if (ts && t >= ts.from && hourRoll(hi + 7777) < ts.chance / 100) { const g = ts.min + Math.floor(hourRoll(hi + 9191) * (ts.max - ts.min + 1)); tb += g; if (isToday) tarotNewToday += g }
  }
  const same = h.bonusDay === today, prevToday = same ? h.bonusN || 0 : 0
  return { bank: (h.bank || 0) + gained + bonus + tb, at: new Date(start + gained * HOUR_MS).toISOString(), nextIn: HOUR_MS - (since % HOUR_MS), bonus, bonusToday: prevToday + bonusNewToday, bonusDay: today, tarot: tb, gained,
    hourToday: (same ? h.hourN || 0 : 0) + hourNewToday, tarotToday: (same ? h.tarotN || 0 : 0) + tarotNewToday }
}
/**
 * Character XP comes from hunting: every party member in the team gets the XP of each win.
 * XP of one win = (map tier + 1) × kind (elite ×3, boss ×10) × glowing ×2, scaled by HUNT_XP_MULT (tuned in the balance sim).
 */
export const HUNT_XP_MULT = 1
export const HUNT_XP_KIND = { normal: 1, elite: 3, boss: 10 }
export const huntXpOf = (mon, glow = false) => Math.max(1, Math.round(((MAP_BY_ID[mon.map]?.tier || 1) + 1) * HUNT_XP_KIND[mon.kind] * (glow ? 2 : 1) * HUNT_XP_MULT))
export const MEMBERS = ['knight', 'healer', 'mage', 'ranger']
export const IDLE_AWAY_MS = 5 * 60e3 // with the app closed the party fights about once every 5 minutes
export const IDLE_LIVE_MS = 8e3 // while you watch the hunt it fights every 8 seconds
export const MAP_MODES = [
  { id: 'pick', name: 'แผนที่ที่เลือก', text: 'ล่าแค่แผนที่ที่ปักไว้' },
  { id: 'all', name: 'ทุกแผนที่ที่สู้ไหว', text: 'วนล่าทุกแผนที่ที่ชนะได้ 50% ขึ้นไป' },
  { id: 'safe', name: 'ชนะ 70% ขึ้นไป', text: 'วนล่าเฉพาะแผนที่ที่ชนะได้ 70% ขึ้นไป' },
]

/* ---------------- combat ---------------- */
export function mapUnlocked(map, { level, realmTier }) {
  // owner 8 Dec 2026: every map opens by party level; the swamp and the snow also stay open for a realm that already reached them
  if (map.unlock.orRealm && realmTier >= map.unlock.orRealm) return { ok: true }
  if (map.unlock.level && level < map.unlock.level) return { ok: false, why: `เลเวล ${map.unlock.level}` }
  if (map.unlock.realm && realmTier < map.unlock.realm) return { ok: false, why: `ดินแดน ${['', 'หมู่บ้านเริ่มต้น', 'เมืองการค้า', 'ปราสาทมั่งคั่ง', 'อาณาจักรทองคำ'][map.unlock.realm]} (มูลค่าสุทธิสูงสุดที่เคยทำได้)` }
  return { ok: true }
}
// party power and win chances: power.js (the central balance engine)
export { partyPower, winChance, mapWinRate, coreWinChance, CORE_POW, CORE_FATIGUE }
const rnd = () => Math.random()
/** the Bangkok calendar day of a time, YYYY-MM-DD (Aran's once-a-day fight resets at midnight Thai time, like the tarot draw) */
export const dayKey = (at = Date.now()) => new Date(new Date(at).getTime() + 7 * 3600e3).toISOString().slice(0, 10)
/** the maps the idle party hunts in, by mode (falls back to the easiest open map) */
export function huntMaps(f, { level, realmTier, power, fx }) {
  const open = MAPS.filter((m) => mapUnlocked(m, { level, realmTier }).ok)
  const mode = f.mapMode || 'pick'
  if (mode === 'pick') { const m = MAP_BY_ID[f.map]; return [m && open.includes(m) ? m : open[0] || MAPS[0]] }
  const need = mode === 'safe' ? 0.7 : 0.5
  const ok = open.filter((m) => mapWinRate(m, power, fx) >= need)
  return ok.length ? ok : [open[0] || MAPS[0]]
}
/** loot odds per win (tuned for idle hunting: daily stamina + 1 an hour, see claude/game-economy.md) */
/** the two items a map's rare slot can give (half and half) */
export const rareOf = (map) => (map.id === 'meadow' || map.id === 'forest' ? ['crystal', 'ink'] : ['page', 'ink'])
export const RARE_ODDS = { normal: 0.02, elite: 0.08, boss: 0.3 }
export const LOOT = { trophy: 0.34, mat: 0.29, shard: { normal: 0.0045, elite: 0.0045, boss: 0.0045 }, mcrystal: { normal: 0.02, elite: 0.065, boss: 0.2 } }
/** skills, mana and procs for one fight (or one pack): proc() rolls a chance skill and spends mana */
function combatKit(day, ctx) {
  const sk = ctx.skills, fx = ctx.fx, procs = [], used = [], cf = fx.card || {}
  const manaCap = Math.max(0, (ctx.mana + (fx.eqMana || 0) + (fx.econMana || 0)) * (1 + (cf.mana || 0) / 100) + (STANCE_BY_ID[fx.stance]?.mana || 0)) // mana cards (+ equipment mana lines, ± party stance)
  const has = (m) => m === 'knight' || ctx.joined.includes(m)
  const rank = (id) => (has(TREE_BY_ID[id].member) ? sk[id] || 0 : 0)
  const proc = (id) => { const t = TREE_BY_ID[id], r = rank(id); if (!r || day.mana + t.mana > manaCap || rnd() >= t.chance(r) * (1 + ((fx.card?.proc || 0) + (fx.eqProc || 0) + (fx.econProc || 0)) / 100) + (fx.shadowProc || 0) / 100) return false; day.mana += t.mana; procs.push(t.name); used.push(id); return true }
  return { fx, cf, procs, used, rank, proc, day, manaCap }
}
/** the comebacks when a fight is lost (revive skill, blessing, second-chance cards, potions); once = which ones were already used */
function comeback(f, kit, once = null) {
  const { rank, proc, cf, procs, used } = kit, ok = (k) => !once || !once[k]
  const mark = (k) => { if (once) once[k] = true; return true }
  const { fx, day, manaCap } = kit
  // legendary skill (Luna, from meditation / sleeping on time): the first losses of each day become wins
  if (ok('dawn') && fx.legendDawn && (day.dawn || 0) < fx.legendDawn) { day.dawn = (day.dawn || 0) + 1; procs.push('รุ่งอรุณแห่งสติ'); used.push('lg_dawn'); return mark('dawn') }
  // the four parallel selves at the doctorate: a chance to strike together (1 mana)
  if (ok('unison') && fx.legendUnison && day.mana + 1 <= manaCap && rnd() < fx.legendUnison / 100) { day.mana += 1; procs.push('ท่าร่วมสี่โลก'); used.push('unison'); return mark('unison') }
  if (ok('revive') && proc('revive')) return mark('revive')
  if (ok('bless') && rank('bless') && rnd() < rank('bless') * 0.06) { procs.push('พรคุ้มครอง'); used.push('bless'); return mark('bless') }
  if (ok('second') && cf.second && rnd() < cf.second / 100) { procs.push('การ์ดพลิกเกม'); return mark('second') }
  if (ok('potion') && (f.potions || 0) > 0) { f.potions--; procs.push('ยาฟื้นพลัง'); return mark('potion') }
  return false
}
/**
 * the last bosses (ผู้พิทักษ์แกนผลึก, อารัน) allow only ONE comeback roll per fight: Luna's revive if she has it, otherwise her blessing,
 * and it lands less often when the party is much weaker than the boss (× party power ÷ boss power, up to 1).
 * No potions, no daily dawn, no four-world strike, and no second roll — the fight is decided by the party's power.
 */
export const BOSS_COMEBACK = 1 // rolls allowed against the last bosses
function bossComeback(kit, power, mon) {
  const { rank, proc, procs, used } = kit, reach = comebackReach(power, mon) // a weaker party gets up less often
  if (rank('revive')) return proc('revive') && rnd() < reach
  if (rank('bless') && rnd() < rank('bless') * 0.06 * reach) { procs.push('พรคุ้มครอง'); used.push('bless'); return true }
  return false
}
/** everything a beaten monster drops (mutates f: dex, glowing dex, cards, bag). map = where its materials come from */
function lootFor(f, mon, map, kit, ctx, { glow, night, nm, meteor }) {
  const { fx, cf, rank, proc, procs } = kit
  const drops = {}
  let card = null, glowCard = null
  const add = (k, n) => { drops[k] = (drops[k] || 0) + n }
  f.dex[mon.id] = (f.dex[mon.id] || 0) + 1
  const big = mon.kind === 'boss' ? 4 : mon.kind === 'elite' ? 2 : 1
  // slot 1: its own trophy
  const gm = glow ? NIGHT.glowDrop : 1 // a glowing monster drops common and uncommon items more often (rarity.js)
  if (glow) { add(`t:${mon.id}`, glowBoosted(`t:${mon.id}`) ? NIGHT.glowTrophy : 1); f.glowDex = { ...(f.glowDex || {}), [mon.id]: (f.glowDex?.[mon.id] || 0) + 1 } } // a glowing one always drops its trophy (common ones doubled)
  else if (mon.kind !== 'normal' || rnd() < (LOOT.trophy + (fx.shadowTrophy || 0) / 100) * (1 + (cf.trophyDrop || 0) / 100) * (STANCE_BY_ID[fx.stance]?.loot || 1)) add(`t:${mon.id}`, 1 + (meteor ? 1 : 0))
  // slot 2: materials (a second piece needs luck)
  const matChance = (STANCE_BY_ID[fx.stance]?.loot || 1) * (1 + ((cf.mat || 0) + (fx.legendMat || 0) + (fx.econMat || 0)) / 100) * gm * (LOOT.mat + rank('eye') * 0.04 + ctx.hard * 0.05 + ((fx.enh?.satchel || 0) + (fx.shadowMat || 0) + (fx.eqMat || 0)) / 100 + (ctx.traces.saved ? 0.1 : 0))
  const mat = () => matOf(mon, rnd())
  // the glow boost applies to common materials only: a rare one picked by a boosted roll is kept 1 time in gm
  const matOk = (k) => gm === 1 || glowBoosted(k) || rnd() < 1 / gm
  if (rnd() < matChance) { const a = mat(); if (matOk(a)) add(a, big); if (rnd() < 0.15 + (fx.rl_bag || 0) / 100) { const b = mat(); if (matOk(b)) add(b, 1) } }
  if (proc('hawk')) add(mat(), 1)
  // slot 3: something rare
  const rare = (RARE_ODDS[mon.kind] + ((fx.rl_map || 0) + (fx.enh?.ring || 0) + (fx.shadowRare || 0) + (fx.eqRare || 0) + (fx.econRare || 0)) / 100) * (night ? (1 + (NIGHT.rare - 1) * nm) * (1 + (cf.night || 0) / 100) : 1) * (1 + ((cf.rare || 0) + (fx.legendRare || 0)) / 100)
  if (rnd() < rare) add(rnd() < 0.5 ? rareOf(map)[0] : rareOf(map)[1], 1)
  // gold shards (very rare) and magic crystals for enhancing gear
  if (!ctx.free && !ctx.hand && rnd() < LOOT.shard[mon.kind]) add('shard', 1) // neither the free strike of ปฐพีสะท้าน nor a hunt by hand drops gold shards
  if (rnd() < LOOT.mcrystal[mon.kind] * (1 + ((cf.crystal || 0) + (fx.eqCrystal || 0)) / 100)) add('mcrystal', 1)
  // collector cards: the same small chance from every monster; a glowing one may also drop its glowing card
  if (mon.map !== 'core' && rnd() < CARD_DROP[mon.kind]) { card = { id: mon.id, res: addCard(f, mon.id) } } // the core's own monsters have no cards
  if (mon.map !== 'core' && glow && rnd() < GLOW_CARD) { glowCard = { id: mon.id, res: addCard(f, mon.id, true) } }
  const pity = pityCards(f, [mon.id]) // milestone cards at 200 / 100 / 50 wins (cards.js), checked after the normal roll
  // the pet brings something back
  if (fx.rl_snack && rnd() < fx.rl_snack / 100) { add(mat(), 1); procs.push('สัตว์เลี้ยงคาบของมา') }
  if (proc('storm')) for (const k of Object.keys(drops)) drops[k] *= 2
  if (fx.cheatDrop) for (const k of Object.keys(drops)) if (k !== 'shard') drops[k] *= 2 // สูตรดรอป ×2 never touches gold shards
  for (const [k, v] of Object.entries(drops)) f.bag[k] = (f.bag[k] || 0) + v
  // equipment (equip.js): its own small chance; rarity is never touched by cheats or storm
  const eq = ctx.free ? null : dropEquip(f, mon)
  return { drops, card, glowCard, eq, pity }
}
const potionTick = (f, kit) => { f.runs = (f.runs || 0) + 1; if (kit.fx.rl_flask && f.runs % kit.fx.rl_flask === 0) { f.potions = (f.potions || 0) + 1; kit.procs.push('ได้ยาใหม่') } }

/** is the boss of a map there for the hunt by hand (the same count as idle: every BOSS_AFTER kills, fewer with the badge) */
export const bossAfterOf = (f) => relicFx(f).rl_badge || BOSS_AFTER
export const bossUp = (f, mapId) => (f.kills?.[mapId] || 0) >= bossAfterOf(f) * ((f.bossKills?.[mapId] || 0) + 1)
/** bosses that are awake: every BOSS_AFTER kills one, whoever did them */
export const bossesUp = (f, mapId) => Math.max(0, Math.floor((f.kills?.[mapId] || 0) / bossAfterOf(f)) - (f.bossKills?.[mapId] || 0))
/** "เก็บบอสไว้ให้ผม" (owner 30 Dec 2026): the idle hunt leaves up to this many awake bosses of a land to him. Untouched = on from his first fight by hand; a player who never walks notices nothing */
export const BOSS_KEEP = 2
export const keepsBoss = (f) => f.keepBoss ?? !!f.walk?.day
/**
 * One monster beaten by hand (lib/walk): the same tables and odds as an idle win, with three differences agreed with the owner (30 Dec 2026):
 * no gold shards, no idle mana spent (so no storm, hawk or meteor), no stamina. f = a mutated copy. EXP is counted in lib/walk/field.js.
 */
export function handWin(f, mon, ctx, { glow = false, night = false, nm = 1 } = {}) {
  const map = MAP_BY_ID[mon.map], kit = { ...combatKit({ mana: 0 }, ctx), proc: () => false }
  f.kills = { ...f.kills, [map.id]: (f.kills?.[map.id] || 0) + 1 }; if (mon.kind === 'boss') f.bossKills = { ...(f.bossKills || {}), [map.id]: (f.bossKills?.[map.id] || 0) + 1 }
  return lootFor(f, mon, map, kit, { ...ctx, hand: true }, { glow, night, nm, meteor: false })
}
/** one fight. f = data.farm (mutated copy), day = today's usage (mana is spent here). returns a log entry */
export function fight(f, day, ctx, mapId = f.map) {
  const map = MAP_BY_ID[mapId] || MAP_BY_ID[f.map], kit = combatKit(day, ctx), { fx, cf, procs, used, proc } = kit
  const kills = f.kills[map.id] || 0, bossKills = f.bossKills?.[map.id] || 0
  const bossAfter = fx.rl_badge || BOSS_AFTER
  const norm = normalsOf(map)
  const star = nmStar(f, map, ctx.level ?? 0) // แผนที่ฝันร้าย: stronger monsters, the same drops
  const held = f.walk?.hold?.map === map.id && f.walk.hold.to > Date.now() // he stands before this boss himself (lib/walk): it waits for him
  const mon = !held && (star ? nmBossReady(f, map) : kills >= bossAfter * (bossKills + 1 + (keepsBoss(f) ? BOSS_KEEP : 0))) ? bossOf(map) : rnd() < (0.1 + ((fx.rl_cloak || 0) + (fx.enh?.boots || 0) + (fx.shadowElite || 0)) / 100) * (1 + (cf.elite || 0) / 100) ? eliteOf(map) : norm[Math.floor(rnd() * norm.length)]
  // night hunt (19:00-05:00): monsters 10% tougher, rare drops ×1.5; some glow (trophies ×2); a full moon doubles both bonuses
  const at = ctx.at || new Date(), night = isNight(at), moon = night && isFullMoon(at), nm = moon ? NIGHT.moonMult : 1
  const glow = night && rnd() < NIGHT.glow * nm * (1 + (cf.glow || 0) / 100)
  const pw = night ? nightPower(ctx.power) : ctx.power; let win = rnd() < (star ? nmChance(pw, mon, fx, star, map.tier, nmLaw(star, map, todayBkk(at))) : winChance(pw, mon, fx))
  let meteor = false
  if (mon.kind !== 'normal' && proc('meteor')) { win = true; meteor = true }
  if (!win && comeback(f, kit)) win = true
  potionTick(f, kit)
  let newStar = 0, loot = { drops: {}, card: null, glowCard: null, eq: null }
  if (win) {
    f.kills[map.id] = kills + 1
    if (star) newStar = nmWin(f, map, mon, star); else if (mon.kind === 'boss') f.bossKills = { ...(f.bossKills || {}), [map.id]: bossKills + 1 }
    loot = lootFor(f, mon, map, kit, ctx, { glow, night, nm, meteor })
  }
  const { drops, card, glowCard, eq, pity } = loot
  return { mon: mon.id, map: map.id, win, drops, ...(star ? { nm: star } : {}), ...(newStar ? { nmNew: newStar } : {}), ...(eq ? { eq } : {}), note: procs.join(' · '), skills: used, ...(night ? { night: true } : {}), ...(moon ? { moon: true } : {}), ...(glow ? { glow: true } : {}), ...(card ? { card } : {}), ...(glowCard ? { glowCard } : {}), ...(pity?.length ? { pity } : {}) }
}

/* ---------------- เขตแกนผลึกเวท (crystal core): packs of 2–5 glowing monsters from every map ---------------- */
export const CORE = CORE_MAP
export const CORE_ELITE = 0.12 // chance the crystal shard knight leads a pack
export const ARAN_COST = 5 // stamina for the story fight with Aran (once a day)
export const PACK_ODDS = [[2, 0.55], [3, 0.3], [4, 0.12], [5, 0.03]]
export const PACK_KIND = [['normal', 0.87], ['elite', 0.1], ['boss', 0.03]]
/** average win chance against the first monster of a pack (all 120 equally likely by kind) */
export function coreWinRate(power, fx) {
  let t = 0, w = 0
  for (const m of MAPS.flatMap((x) => x.mons)) { const p = Object.fromEntries(PACK_KIND)[m.kind] / MAPS.length / (m.kind === 'normal' ? 13 : 1); t += p; w += p * coreWinChance(power, m, fx) }
  return w / t
}
/**
 * the story fight with Aran (after the Core Warden falls once): ARAN_COST stamina, once a day, no fatigue, comebacks allowed.
 * Winning opens the last chapters of the core story. Returns one log entry like a pack of one.
 */
export const aranOpen = (f) => (f.core?.warden || 0) > 0
export function fightAran(f, day, ctx) {
  const kit = combatKit(day, ctx), mon = MON_BY_ID.aran, at = ctx.at || new Date(), night = isNight(at)
  let win = rnd() < winChance(ctx.power, mon, kit.fx), meteor = false // อารันกันเวทอุกกาบาตด้วยแผ่นผลึก (no meteor)
  if (!win && bossComeback(kit, ctx.power, mon)) win = true
  potionTick(f, kit)
  f.core = { ...(f.core || {}), aranTries: (f.core?.aranTries || 0) + 1, aranDay: dayKey(at) }
  let loot = { drops: {} }
  if (win) { f.core.aranWins = (f.core.aranWins || 0) + 1; f.kills.core = (f.kills.core || 0) + 1; loot = lootFor(f, mon, CORE_MAP, kit, ctx, { glow: true, night, nm: 1, meteor }) }
  return { mon: 'aran', map: 'core', src: 'core', win, drops: loot.drops, note: kit.procs.join(' · '), skills: [...kit.used], glow: true, story: true, pack: { id: `aran${f.runs}`, ids: ['aran'], i: 0 } }
}
/** opens after the Shadow Lord falls in the Shadow Castle */
export const coreOpen = (f) => (f.bossKills?.shadow || 0) > 0
const pickW = (list) => { let x = rnd(); for (const [k, p] of list) { if (x < p) return k; x -= p } return list[list.length - 1][0] }
/**
 * a new pack: size by PACK_ODDS, each slot normal/elite/boss by PACK_KIND, no monster twice.
 * Every BOSS_AFTER wins in the core the Core Warden comes with two escorts (it fights last);
 * otherwise CORE_ELITE of packs are led by the crystal shard knight (also last).
 */
export function rollPack(f = {}) {
  const wins = f.core?.wins || 0, warden = f.core?.warden || 0
  if (wins >= BOSS_AFTER * (warden + 1)) { const pool = MAPS.flatMap((m) => normalsOf(m)), a = pool[Math.floor(rnd() * pool.length)]; let b = a; while (b === a) b = pool[Math.floor(rnd() * pool.length)]; return [a.id, b.id, 'core_warden'] }
  const ids = rollMixed()
  if (rnd() < CORE_ELITE) { if (ids.length >= 5) ids.pop(); ids.push('core_knight') }
  return ids
}
function rollMixed() {
  const n = pickW(PACK_ODDS), ids = []
  for (let t = 0; ids.length < n && t < 40; t++) {
    const kind = pickW(PACK_KIND), pool = MAPS.flatMap((m) => m.mons.filter((x) => x.kind === kind && !ids.includes(x.id)))
    ids.push(pool[Math.floor(rnd() * pool.length)].id)
  }
  return ids
}
/**
 * Fight a whole pack, one monster after another, while stamina lasts (spend() takes 1 stamina or returns false).
 * Lost in the middle: the party falls back and keeps what it already won. Meteor (vs elite/boss) and each comeback
 * work once per pack. Returns one log entry per monster faced (map: 'core', src: its home map).
 */
export function fightPack(f, day, ctx, spend, ids = rollPack(f)) {
  const kit = combatKit(day, ctx), once = {}, out = [], packId = `${Date.now().toString(36)}${Math.floor(rnd() * 1e4)}`
  const at = ctx.at || new Date(), night = isNight(at), moon = night && isFullMoon(at), nm = moon ? NIGHT.moonMult : 1
  f.core = { ...(f.core || {}), packs: (f.core?.packs || 0) + 1 }
  for (let i = 0; i < ids.length; i++) {
    if (!spend()) break
    const mon = MON_BY_ID[ids[i]], src = MAP_BY_ID[mon.map] // materials from its home (the core's own monsters: core materials)
    kit.procs.length = 0; kit.used.length = 0
    let win = rnd() < coreWinChance(ctx.power, mon, kit.fx, i), meteor = false
    const last = mon.id === 'core_warden' // the Warden shields itself from meteors (like Aran): its fight is decided by power and one comeback roll
    if (!last && mon.kind !== 'normal' && !once.meteor && kit.proc('meteor')) { win = true; meteor = true; once.meteor = true }
    if (!win && (last ? bossComeback(kit, ctx.power, mon) : comeback(f, kit, once))) win = true // the Warden: one roll only (Luna), no potions
    potionTick(f, kit)
    let loot = { drops: {}, card: null, glowCard: null }
    if (win) {
      f.core = { ...f.core, wins: (f.core.wins || 0) + 1, ...(mon.kind === 'boss' ? { bosses: (f.core.bosses || 0) + 1 } : {}), ...(mon.id === 'core_warden' ? { warden: (f.core.warden || 0) + 1 } : {}) }
      f.kills.core = (f.kills.core || 0) + 1 // counts toward the hunt totals; the home map's own count and boss chapters stay untouched
      loot = lootFor(f, mon, src, kit, ctx, { glow: true, night, nm, meteor })
    }
    out.push({ mon: mon.id, map: 'core', src: src.id, win, drops: loot.drops, note: kit.procs.join(' · '), skills: [...kit.used], glow: true, pack: { id: packId, ids, i },
      ...(night ? { night: true } : {}), ...(moon ? { moon: true } : {}), ...(loot.card ? { card: loot.card } : {}), ...(loot.glowCard ? { glowCard: loot.glowCard } : {}), ...(loot.pity?.length ? { pity: loot.pity } : {}) })
    if (!win) break // the rest of the pack drives the party back
  }
  return out
}

/** a raid on the town: each monster is fought by the town guard with part of the party's power (no stamina, no skills) */
export function defendRaid(f, raid, ctx) {
  const maps = MAPS.filter((m) => mapUnlocked(m, ctx).ok)
  const map = maps[Math.floor(raid.roll * maps.length)] || MAPS[0]
  const norm = normalsOf(map), res = { id: raid.id, at: raid.at, map: map.id, mons: [], won: 0, drops: {} }
  const guard = ctx.power * (0.7 + (ctx.towerLv || 0) * 0.1) * (1 + (ctx.fx?.shadowRaid || 0) / 100)
  for (let i = 0; i < raid.size; i++) {
    const mon = rnd() < 0.08 ? eliteOf(map) : norm[Math.floor(rnd() * norm.length)]
    const win = rnd() < raidWinChance(guard, mon)
    res.mons.push(mon.id)
    if (!win) continue
    res.won++
    f.dex[mon.id] = (f.dex[mon.id] || 0) + 1
    for (const c of pityCards(f, [mon.id])) (res.pity = res.pity || []).push(c) // town defenders count toward the milestone too
    const add = (k, n) => { res.drops[k] = (res.drops[k] || 0) + n; f.bag[k] = (f.bag[k] || 0) + n }
    if (mon.kind !== 'normal' || rnd() < LOOT.trophy) add(`t:${mon.id}`, 1)
    if (rnd() < LOOT.mat) add(matOf(mon, rnd()), 1)
    if (!ctx.free && !ctx.hand && rnd() < LOOT.shard[mon.kind]) add('shard', 1) // neither the free strike of ปฐพีสะท้าน nor a hunt by hand drops gold shards
    if (rnd() < LOOT.mcrystal[mon.kind]) add('mcrystal', 1)
  }
  return res
}

/** what a material is really used for, read from the current relics, recipes, skills and enhancing (so the text never goes stale) */
export function matUse(k) {
  const out = []
  for (const r of RELICS) if (r.need.some((n) => n[k])) out.push(r.name)
  for (const r of RECIPES) if (r.need[k]) out.push(r.name)
  if (k === 'page' || k === 'ink' || k === 'star') out.push('อัปสกิลขั้น 4–5')
  if (k === 'mcrystal') out.push('ตีบวกอุปกรณ์ +1 ถึง +10')
  if (k === 'herb' || k === 'fruit') out.push('ทำอาหารในแคมป์ (1 ชิ้น = 1 จาน)')
  if (k === 'shard') return `รวม ${SHARDS_PER_GOLD} เศษเป็น 1 GOLD (ขายไม่ได้)`
  return out.length ? `ใช้ทำ: ${[...new Set(out)].join(', ')}` : 'ขายร้านได้'
}

/* ---------------- selling ---------------- */
export const itemName = (k) => (k.startsWith('t:') ? MON_BY_ID[k.slice(2)]?.trophy : MATS[k]?.name) || k
export const itemPrice = (k) => (k.startsWith('t:') ? trophyPrice(MON_BY_ID[k.slice(2)]) : MATS[k]?.noSell ? 0 : MATS[k]?.price || 0)
export const itemIcon = (k) => (k.startsWith('t:') ? trophyArt(k.slice(2)) : `mat_${k}`)

export function emptyFarm() { return { map: 'meadow', kills: {}, bossKills: {}, bag: {}, dex: {}, skills: {}, relics: {}, worn: [], enh: {}, raids: [], raidSeen: null, shadows: {}, shadowWorn: [], runs: 0, day: null, last: null, mapMode: 'pick', hourly: null, idleAt: null, recent: [], away: null, potions: 0, bond: 0, kit: 0, chests: {}, bonusPts: 0 } }
export { MAPS, MAP_BY_ID, MON_BY_ID, MATS }
