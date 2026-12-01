/**
 * Uses for every monster drop beyond selling (so trophies leave the game instead of turning into FIAT):
 *  1. hired NPCs grow 1→5 with trophies from their home maps (effects in town.js NPC_UP)
 *  2. the workshop villagers post quests: one-time story quests per map (elite / boss trophies) and 3 weekly quests
 *  3. hunting mastery: kills of one monster (f.dex) at 100 / 500 / 1000 make the party stronger against it and give a little more EXP
 * Numbers and balance notes: claude/game-economy.md ("Item uses").
 */
import { MAPS, MAP_BY_ID, MON_BY_ID, MATS, normalsOf, eliteOf, bossOf } from './farmData'

/* ---------------- 1. NPC levels ---------------- */
/** the map each level step uses (level 2, 3, 4, 5), chosen to fit the job and to stay reachable without the 100k-net-worth realm */
export const NPC_MAPS = {
  guard: ['meadow', 'forest', 'mine', 'desert'],
  fisher: ['forest', 'swamp', 'mine', 'volcano'],
  baker: ['meadow', 'forest', 'desert', 'volcano'],
  bard: ['forest', 'swamp', 'desert', 'shadow'],
  smith: ['mine', 'desert', 'volcano', 'shadow'],
  banker: ['meadow', 'mine', 'desert', 'shadow'],
}
const NPC_SEED = { guard: 0, fisher: 2, baker: 4, bard: 6, smith: 8, banker: 10 }
export const NPC_TROPHY_N = [4, 6, 8, 10] // of each of 3 trophies, for level 2 / 3 / 4 / 5
export const NPC_FIAT = [300, 600, 900, 1200] // before inflation (paid with priceOf)
/** what level `to` (2..5) costs: { map, need: { 't:id': n, mat: n }, fiat } */
export function npcUpCost(id, to) {
  const step = to - 2, map = MAP_BY_ID[NPC_MAPS[id]?.[step]]
  if (!map) return null
  const norm = normalsOf(map), s = NPC_SEED[id] || 0, n = NPC_TROPHY_N[step]
  const need = {}
  for (let j = 0; j < 3; j++) need[`t:${norm[(s + j * 4 + step) % norm.length].id}`] = n
  need[map.mats[(s + step) % map.mats.length]] = 5 * (step + 2)
  return { map, need, fiat: NPC_FIAT[step] }
}

/* ---------------- 2. quests ---------------- */
export const QUEST_GIVERS = { npc_smith: 'ช่างตีเหล็ก', npc_alchemist: 'นักเล่นแร่แปรธาตุ', npc_guild: 'หัวหน้ากิลด์นักล่า', npc_shopgirl: 'ช่างตัดเสื้อ', npc_farmer: 'ชาวนา', npc_teacher: 'ครูบรรณารักษ์' }
const GIVER_BY_MAP = { meadow: 'npc_farmer', forest: 'npc_guild', mine: 'npc_smith', swamp: 'npc_alchemist', desert: 'npc_shopgirl', snow: 'npc_teacher', volcano: 'npc_smith', shadow: 'npc_guild' }
const WHY = {
  meadow: ['ชาวนาอยากรู้ว่าทำไมหุ่นไล่กาลุกขึ้นเดินเอง', 'ชาวนาขอของจากราชาสไลม์ไปทำปุ๋ยให้ทุ่งทั้งปี'],
  forest: ['หัวหน้ากิลด์ตามรอยหัวหน้าโจรป่าที่ปล้นคาราวาน', 'หัวหน้ากิลด์อยากได้ชิ้นส่วนพฤกษาโบราณไปทำป้ายประจำกิลด์'],
  mine: ['ช่างตีเหล็กอยากรู้ว่าโกเลมเหล็กใช้แร่จากชั้นไหน', 'ช่างตีเหล็กขอเกล็ดงูคริสตัลไปชุบคมดาบรุ่นใหม่'],
  swamp: ['นักเล่นแร่อยากศึกษาพิษของไฮดราน้อย', 'นักเล่นแร่ต้องการของจากเจ้าแห่งหนองไปกลั่นยาแก้หมอก'],
  desert: ['ช่างตัดเสื้ออยากได้ผ้าห่อของฟาโรห์มาศึกษาลายทอ', 'ช่างตัดเสื้อขอของจากสฟิงซ์ไปทำเข็มกลัดประจำเมือง'],
  snow: ['ครูบรรณารักษ์บันทึกเรื่องอัศวินน้ำแข็งลงตำรา', 'ครูบรรณารักษ์ขอของจากมังกรน้ำแข็งไปเก็บในห้องสมุด'],
  volcano: ['ช่างตีเหล็กอยากลองเผาเหล็กด้วยไฟของเอฟรีท', 'ช่างตีเหล็กขอของจากมังกรเพลิงไปทำเตาหลอมที่ไม่มีวันดับ'],
  shadow: ['หัวหน้ากิลด์อยากรู้ว่าอัศวินมรณะเคยรับใช้ใคร', 'หัวหน้ากิลด์ขอของจากเจ้าแห่งเงาไปปิดผนึกประตูปราสาท'],
}
/** two one-time story quests per map: the elite one and the boss one */
export const STORY_QUESTS = MAPS.flatMap((m) => {
  const el = eliteOf(m), bo = bossOf(m), n0 = normalsOf(m)[m.tier % normalsOf(m).length]
  return [
    { id: `sq_${m.id}_e`, map: m.id, giver: GIVER_BY_MAP[m.id], name: `ร่องรอยของ${el.name}`, why: WHY[m.id][0],
      need: { [`t:${el.id}`]: 3, [`t:${n0.id}`]: 5 }, reward: { ink: 2, page: 2, mcrystal: 1 } },
    { id: `sq_${m.id}_b`, map: m.id, giver: GIVER_BY_MAP[m.id], name: `ของจาก${bo.name}`, why: WHY[m.id][1],
      need: { [`t:${bo.id}`]: 2, [`t:${el.id}`]: 2, [m.mats[m.mats.length - 1]]: 10 }, reward: { pts: 1, shard: 2, mcrystal: 2 } },
  ]
})
/** 3 quests a week, the same on every device, from maps you can hunt in */
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
export function weeklyQuests(week, openMaps) {
  const maps = openMaps.length ? openMaps : [MAPS[0]], h = hash(week), out = []
  const pick = (k) => maps[(h >>> (k * 3)) % maps.length]
  // a: everyday trophies, b: the elite, c: the boss (from the hardest open map)
  const a = pick(0), na = normalsOf(a), ta = na[h % na.length], tb = na[(h >>> 5) % na.length]
  out.push({ id: `wq_${week}_a`, map: a.id, giver: GIVER_BY_MAP[a.id], name: `ของฝากจาก${a.name}`, need: ta.id === tb.id ? { [`t:${ta.id}`]: 10 } : { [`t:${ta.id}`]: 6, [`t:${tb.id}`]: 6 }, reward: { mcrystal: 1, ink: 1 } })
  const b = pick(1)
  out.push({ id: `wq_${week}_b`, map: b.id, giver: GIVER_BY_MAP[b.id], name: `ล่า${eliteOf(b).name}`, need: { [`t:${eliteOf(b).id}`]: 2, [b.mats[(h >>> 7) % b.mats.length]]: 6 }, reward: { mcrystal: 2, page: 1 } })
  const c = maps[maps.length - 1]
  out.push({ id: `wq_${week}_c`, map: c.id, giver: GIVER_BY_MAP[c.id], name: `ภารกิจบอส${bossOf(c).name}`, need: { [`t:${bossOf(c).id}`]: 1, [`t:${eliteOf(c).id}`]: 1 }, reward: { potion: 1, page: 2, ink: 2 } })
  return out
}
export const REWARD_NAME = { ink: 'หมึกเวท', page: 'หน้าคัมภีร์', mcrystal: 'คริสตัลเวท', shard: 'เศษทองคำ', pts: 'แต้มสกิลอิสระ', potion: 'ยาฟื้นพลัง' }
export const rewardText = (r) => Object.entries(r).map(([k, v]) => `${REWARD_NAME[k] || MATS[k]?.name || k} ${v}`).join(' · ')
export const haveAll = (need, bag) => Object.entries(need).every(([k, v]) => (bag[k] || 0) >= v)
export const missingN = (need, bag) => Object.entries(need).reduce((t, [k, v]) => t + Math.max(0, v - (bag[k] || 0)), 0)

/* ---------------- 3. hunting mastery ---------------- */
export const MASTERY = { normal: [100, 500, 1000], elite: [25, 100, 250], boss: [10, 50, 100] }
export const MASTERY_FX = [{ power: 0, xp: 0 }, { power: 2, xp: 3 }, { power: 4, xp: 6 }, { power: 6, xp: 10 }]
export const MASTERY_NAME = ['', 'ทองแดง', 'เงิน', 'ทอง']
/** mastery of one monster from its kill count: { tier 0..3, kills, next (or null), ...fx } */
export function masteryOf(mon, kills = 0) {
  const T = MASTERY[mon?.kind] || MASTERY.normal, tier = T.filter((x) => kills >= x).length
  return { tier, kills, next: T[tier] ?? null, ...MASTERY_FX[tier] }
}
/** monster id → { power, xp } for every monster with a tier (read by winChance and the hunt XP) */
export function masteryFx(f = {}) {
  const out = {}
  for (const [id, n] of Object.entries(f.dex || {})) { const m = MON_BY_ID[id]; if (!m) continue; const x = masteryOf(m, n); if (x.tier) out[id] = { power: x.power, xp: x.xp } }
  return out
}
