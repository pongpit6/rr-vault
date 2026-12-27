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
export const GIVER_BY_MAP = { meadow: 'npc_farmer', forest: 'npc_guild', mine: 'npc_smith', swamp: 'npc_alchemist', desert: 'npc_shopgirl', snow: 'npc_teacher', volcano: 'npc_smith', shadow: 'npc_guild' }
const WHY = {
  meadow: ['ชาวนาได้ยินตะปูบนหุ่นไล่กาสั่นในคืนลมสงบ เขาขอของประจำตัวกลับมาเทียบกับตะปูที่เหลืออยู่ตรงรั้ว', 'ชาวนาอยากรู้ว่าราชาสไลม์เก็บเมล็ดของแต่ละบ้านอย่างไร ของที่นำกลับมาจะช่วยให้เขาแยกรอยพืชจากเมือกที่คล้ายกัน'],
  forest: ['หัวหน้ากิลด์ขอร่องรอยของหัวหน้าโจรป่ามาเทียบกับคำให้การของคนคุมขบวน ก่อนปักจุดที่ควรอ้อมบนแผนที่', 'กิลด์จะใช้รอยจากพฤกษาโบราณทำแบบสัญลักษณ์สำหรับบันทึกป่า โดยให้เจ้าถิ่นช่วยแยกเครื่องหมายของต้นไม้จากเครื่องหมายที่คนเคยทิ้งไว้'],
  mine: ['ช่างตีเหล็กขอของจากโกเลมเหล็กมาเทียบกับแบบที่เหลือ เขาอยากแยกรอยกู้ภัยออกจากรอยที่เกิดหลังเหมืองหยุดงาน', 'ช่างจะนำเกล็ดงูคริสตัลไปเทียบกับผลึกที่เคยใช้ตามแนวราง เพื่อดูว่าชิ้นไหนมีรอยจากโพรงเดิมเก็บอยู่'],
  swamp: ['นักเล่นแร่ขอของจากไฮดราน้อยไปลงตัวอย่างที่ท่า จะได้แยกรอยของสัตว์ออกจากร่องรอยที่น้ำพามาจากที่อื่น', 'นักเล่นแร่อยากเทียบของจากเจ้าแห่งหนองกับบันทึกทางน้ำของชาวเรือ ก่อนเขียนป้ายเตือนเรื่องหมอกให้คนที่เพิ่งมาถึง'],
  desert: ['ช่างตัดเสื้ออยากเทียบรอยพับบนผ้าฟาโรห์กับผ้าที่คาราวานยังทอ เพื่อเก็บลายที่คนรุ่นหลังอ่านได้เพียงบางส่วน', 'ช่างตัดเสื้อขอของจากสฟิงซ์ให้คนหอแผนที่ช่วยอ่านลาย ก่อนเลือกส่วนที่เข้าใจแล้วไปทำแบบเข็มกลัด'],
  snow: ['ครูบรรณารักษ์อยากขอรอยของอัศวินน้ำแข็งมาเทียบกับเครื่องหมายที่จุดพัก เผื่อจะรู้ว่าธรรมเนียมดูแลทางเริ่มจากผลัดใด', 'ครูบรรณารักษ์เตรียมหน้าว่างไว้คู่ตัวอย่างจากมังกรน้ำแข็ง ให้คนเฝ้าค่ายช่วยเติมเรื่องที่จำได้ก่อนเก็บไว้ในห้องสมุด'],
  volcano: ['ช่างตีเหล็กขอดูรอยต่อบนแหวนของเอฟรีท เพราะคนในโรงหลอมเคยรวมงานจากหลายเตาไว้ในโลหะวงเดียวกัน', 'ช่างจะเทียบแนวในหัวใจมังกรกับช่องรับไฟบนแบบเตาเก่า แล้วจดไว้ว่าโรงหลอมเคยรับไฟจากมังกรตรงจุดใด'],
  shadow: ['กิลด์ขอดูรอยขีดบนดาบอัศวินมรณะเพื่อเทียบกับแนวกั้นในทะเบียนเวร คำสั่งคืนเหมืองถล่มยังเหลืออยู่เพียงบางฉบับ', 'กิลด์ขอของจากเจ้าแห่งเงามาลงทะเบียนคู่กับบันทึกของหอกลาง เพื่อให้คนรุ่นหลังแยกคำสั่งปิดทางออกจากข่าวที่ยังส่งไม่ถึง'],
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
/* ---------------- weekly quests: 3 slots, you pick the map for each ---------------- */
/** map tier → reward band: 1 early maps (tier 1–3), 2 middle (4–5), 3 late (6–8) */
export const questBand = (tier) => (tier >= 6 ? 3 : tier >= 4 ? 2 : 1)
export const WQ_SLOTS = ['a', 'b', 'c']
export const WQ_SLOT_NAME = { a: 'ของฝาก', b: 'ล่าหัวหน้า', c: 'ภารกิจบอส' }
/** the sure reward of each slot by band (index 0 = band 1), plus FIAT = WQ_FIAT[slot] × map tier */
export const WQ_ITEMS = {
  a: [{ mcrystal: 1, ink: 1 }, { mcrystal: 2, ink: 1 }, { mcrystal: 3, ink: 2 }],
  b: [{ mcrystal: 2, page: 1 }, { mcrystal: 3, page: 2 }, { mcrystal: 4, page: 2 }],
  c: [{ potion: 1, page: 2, ink: 2 }, { potion: 1, page: 3, ink: 3 }, { potion: 2, page: 4, ink: 4 }],
}
export const WQ_FIAT = { a: 40, b: 60, c: 100 }
export const AUTO_WIN = 0.7 // the map the board picks for you: the hardest one you beat this often
/** win chance that matters for a slot: everyday monsters, the elite, the boss */
export const slotMon = (slot, map) => (slot === 'c' ? bossOf(map) : slot === 'b' ? eliteOf(map) : null)

/** the lucky wheel spun on every weekly hand-in. w = chance in % by band (fiat takes what is left), n = amount by band.
 *  Only the boss slot has GOLD and gold shards. The face has 10 slices: `at` lists the slices each prize sits on. */
export const WHEEL = {
  a: [
    { k: 'bigfiat', name: 'FIAT ก้อนใหญ่', w: [3, 3, 3], n: [1.5, 1.5, 1.5], at: [0] },
    { k: 'mcrystal', w: [18, 18, 18], n: [1, 1, 2], at: [1] },
    { k: 'ink', w: [16, 16, 16], n: [1, 1, 2], at: [2] },
    { k: 'card', name: 'การ์ด', w: [0.5, 1, 1.5], n: [1, 1, 1], at: [3] },
    { k: 'mat', name: 'วัสดุ', w: [22, 22, 22], n: [2, 3, 4], at: [4, 8] },
    { k: 'page', w: [14, 14, 14], n: [1, 1, 1], at: [5] },
    { k: 'potion', w: [4, 4, 4], n: [1, 1, 1], at: [6] },
    { k: 'fiat', name: 'FIAT', w: null, n: [0.5, 0.5, 0.5], at: [7, 9] },
  ],
  b: [
    { k: 'bigfiat', name: 'FIAT ก้อนใหญ่', w: [3, 3, 3], n: [1.5, 1.5, 1.5], at: [0] },
    { k: 'mcrystal', w: [20, 20, 20], n: [1, 2, 3], at: [1] },
    { k: 'ink', w: [16, 16, 16], n: [1, 2, 2], at: [2] },
    { k: 'card', name: 'การ์ด', w: [1, 1.5, 2], n: [1, 1, 1], at: [3] },
    { k: 'mat', name: 'วัสดุ', w: [20, 20, 20], n: [3, 4, 5], at: [4, 8] },
    { k: 'page', w: [16, 16, 16], n: [1, 1, 2], at: [5] },
    { k: 'potion', w: [5, 5, 5], n: [1, 1, 1], at: [6] },
    { k: 'fiat', name: 'FIAT', w: null, n: [0.5, 0.5, 0.5], at: [7, 9] },
  ],
  c: [
    { k: 'gold', name: 'GOLD', w: [0.25, 0.5, 1], n: [1, 1, 1], at: [0] },
    { k: 'mcrystal', w: [18, 18, 18], n: [2, 3, 4], at: [1] },
    { k: 'scroll', name: 'หมึก + หน้าคัมภีร์', w: [18, 18, 18], n: [1, 2, 3], at: [2] },
    { k: 'card', name: 'การ์ด', w: [2, 3, 4], n: [1, 1, 1], at: [3] },
    { k: 'mat', name: 'วัสดุ', w: [20, 20, 20], n: [3, 4, 5], at: [4] },
    { k: 'shard', w: [2.5, 5, 7.5], n: [1, 1, 1], at: [5] },
    { k: 'potion', w: [12, 12, 12], n: [1, 1, 2], at: [6] },
    { k: 'fiat', name: 'FIAT', w: null, n: [0.5, 0.5, 0.5], at: [7, 9, 8] },
  ],
}
export const WHEEL_SLICES = 10
/** the chance (%) of each prize for a slot and band; FIAT gets the rest */
export function wheelOdds(slot, band) {
  const list = WHEEL[slot], fixed = list.reduce((t, p) => t + (p.w ? p.w[band - 1] : 0), 0)
  return list.map((p) => ({ ...p, pct: +(p.w ? p.w[band - 1] : 100 - fixed).toFixed(2), amt: p.n[band - 1] }))
}
/** spin: r in [0,1) → the prize, what it gives, and which slice the wheel stops on (r2 picks among a prize's slices) */
export function spinWheel(q, r = Math.random(), r2 = Math.random()) {
  const odds = wheelOdds(q.slot, q.band), map = MAP_BY_ID[q.map]
  let acc = 0, p = odds[odds.length - 1]
  for (const o of odds) { acc += o.pct / 100; if (r < acc) { p = o; break } }
  const fiat = q.reward.fiat || 0, slice = p.at[Math.floor(r2 * p.at.length) % p.at.length]
  const gives = p.k === 'fiat' || p.k === 'bigfiat' ? { fiat: Math.round(fiat * p.amt) }
    : p.k === 'scroll' ? { ink: p.amt, page: p.amt }
    : p.k === 'mat' ? { [map.mats[Math.floor(r2 * 997) % map.mats.length]]: p.amt }
    : p.k === 'card' ? { card: map.mons[Math.floor(r2 * 991) % map.mons.length].id }
    : { [p.k]: p.amt }
  return { k: p.k, slice, gives }
}

/** 3 quests a week. pick = { a, b, c } maps chosen for each slot; what to bring is fixed for the week and map */
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
export function weeklyQuest(week, slot, map) {
  const h = hash(`${week}|${slot}|${map.id}`), band = questBand(map.tier)
  const reward = { ...WQ_ITEMS[slot][band - 1], fiat: WQ_FIAT[slot] * map.tier }
  const base = { id: `wq_${week}_${slot}`, slot, band, tier: map.tier, map: map.id, giver: GIVER_BY_MAP[map.id], reward }
  if (slot === 'a') {
    const na = normalsOf(map), ta = na[h % na.length], tb = na[(h >>> 5) % na.length]
    return { ...base, name: `ของฝากจาก${map.name}`, need: ta.id === tb.id ? { [`t:${ta.id}`]: 10 } : { [`t:${ta.id}`]: 6, [`t:${tb.id}`]: 6 } }
  }
  if (slot === 'b') return { ...base, name: `ล่า${eliteOf(map).name}`, need: { [`t:${eliteOf(map).id}`]: 2, [map.mats[(h >>> 7) % map.mats.length]]: 6 } }
  return { ...base, name: `ภารกิจบอส${bossOf(map).name}`, need: { [`t:${bossOf(map).id}`]: 1, [`t:${eliteOf(map).id}`]: 1 } }
}
export function weeklyQuests(week, openMaps, pick = {}) {
  const maps = openMaps.length ? openMaps : [MAPS[0]]
  return WQ_SLOTS.map((slot) => weeklyQuest(week, slot, pick[slot] || maps[0]))
}
export const REWARD_NAME = { fiat: 'FIAT', gold: 'GOLD', ink: 'หมึกเวท', page: 'หน้าคัมภีร์', mcrystal: 'คริสตัลเวท', shard: 'เศษทองคำ', pts: 'แต้มสกิลอิสระ', potion: 'ยาฟื้นพลัง' }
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
