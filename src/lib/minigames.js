/**
 * Small activities from GPT's mini-game list, built as light features on top of real game data (owner, 7 Dec 2026).
 * GPT's review (7 Dec 2026) advised against separate engines, so each one is small, deterministic (seeded, so a refresh
 * cannot re-roll), uses the existing monsters/NPCs, and pays modest materials. Never GOLD or gold shards.
 *
 * - ล่าสมบัติ (treasure hunt, from Treasure Hunt V1 + Monster Research V1): one case a week. A monster hid a treasure;
 *   open clues (budget 6) and name the monster among 8 suspects. A wrong guess costs 1. Medal by budget used.
 * - ลานประลอง (NPC sparring, from Adventure Arena V3): best of 3 against 4 town NPCs in 4 leagues. Each round both
 *   pick บุก / ตั้งรับ / รวมสมาธิ; the NPC commits first and the hint is right with the league's accuracy.
 */
import { MAPS, MON_BY_ID, MAP_BY_ID } from './farmData'
import { ARCH, MON_ARCH, MON_STATS } from './combatStats'
import { MON_LORE } from './farmLore'

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return h >>> 0 }
const rnd01 = (s) => hash(s) / 4294967296

/* ---------------- treasure hunt ---------------- */
export const HUNT_BUDGET = 6
export const HUNT_MEDAL = [{ max: 2, id: 'gold', name: 'ทอง', reward: { mcrystal: 3, page: 1 } }, { max: 3, id: 'silver', name: 'เงิน', reward: { mcrystal: 2 } }, { max: HUNT_BUDGET, id: 'bronze', name: 'ทองแดง', reward: { mcrystal: 1 } }]
const STAT_TH = { atk: 'พลังโจมตี', def: 'เกราะ', mag: 'เวทมนตร์', res: 'ต้านเวท', spd: 'ความเร็ว', ten: 'ความทนทาน' }
const KIND_TH = { normal: 'มอนสเตอร์ทั่วไป', elite: 'หัวหน้าฝูง', boss: 'บอสประจำดินแดน' }
/** this week's case: 8 suspects from the open maps, one target. Same on every device. */
export function huntCase(week, openMaps = MAPS) {
  const maps = openMaps.length ? openMaps : [MAPS[0]]
  const pool = maps.flatMap((m) => m.mons).sort((a, b) => hash(week + 'h' + a.id) - hash(week + 'h' + b.id))
  const suspects = pool.slice(0, Math.min(8, pool.length)).map((m) => m.id)
  const target = suspects[hash(week + 'target') % suspects.length]
  return { id: `th_${week}`, week, suspects, target }
}
/** the clues of a target, cheapest-to-read first is the player's choice; each costs 1 */
export function huntClues(id) {
  const m = MON_BY_ID[id], arch = ARCH[MON_ARCH[id]] || ARCH.B
  const top = MON_STATS[arch.v.indexOf(Math.max(...arch.v))]
  const lore = (MON_LORE[id] || '').split(' ')[0].slice(0, 90)
  return [
    { k: 'tier', label: 'รอยเท้า', text: `รอยเท้ามาจากดินแดนชั้น ${MAP_BY_ID[m.map].tier}` },
    { k: 'kind', label: 'คำให้การชาวบ้าน', text: `ชาวบ้านว่าเป็น${KIND_TH[m.kind] || 'มอนสเตอร์'}` },
    { k: 'arch', label: 'ร่องรอยการต่อสู้', text: `นิสัย “${arch.name}” เด่นเรื่อง${STAT_TH[top] || top}` },
    { k: 'trophy', label: 'ของที่ทิ้งไว้', text: `พบ “${m.trophy}” ตกอยู่ใกล้หีบ` },
    { k: 'map', label: 'แผนที่เก่า', text: `หีบถูกฝังใน${MAP_BY_ID[m.map].name}` },
    { k: 'lore', label: 'บันทึกนักวิจัย', text: lore || m.name },
  ]
}
/** state after the moves made: opened clue keys + wrong guesses; solved/failed; medal */
export function huntState(cs, rec = {}) {
  const opened = rec.opened || [], wrong = rec.wrong || []
  const used = opened.length + wrong.length
  const solved = !!rec.solved, failed = !solved && used >= HUNT_BUDGET
  const medal = solved ? HUNT_MEDAL.find((x) => used <= x.max) : null
  return { opened, wrong, used, left: Math.max(0, HUNT_BUDGET - used), solved, failed, medal, done: solved || failed }
}

/* ---------------- NPC sparring ---------------- */
export const MOVES = { atk: 'บุก', def: 'ตั้งรับ', foc: 'รวมสมาธิ' }
const BEATS = { atk: 'foc', def: 'atk', foc: 'def' } // บุก beats รวมสมาธิ, ตั้งรับ beats บุก, รวมสมาธิ beats ตั้งรับ
export const roundWinner = (me, them) => (me === them ? 0 : BEATS[me] === them ? 1 : -1)
export const SPAR = [
  { npc: 'guard', league: 1, name: 'ทหารยาม', acc: 0.9, fiat: 50, title: 'นักประลองฝึกหัด', style: [0.5, 0.3, 0.2] },
  { npc: 'smith', league: 2, name: 'ช่างตีเหล็ก', acc: 0.75, fiat: 100, title: 'นักประลองฝีมือดี', style: [0.3, 0.45, 0.25] },
  { npc: 'bard', league: 3, name: 'นักกวีพเนจร', acc: 0.6, fiat: 150, title: 'นักประลองเจ้าเล่ห์', style: [0.25, 0.3, 0.45] },
  { npc: 'banker', league: 4, name: 'นักเวทนายธนาคาร', acc: 0.45, fiat: 200, title: 'ยอดฝีมือลานประลอง', style: [0.34, 0.33, 0.33] },
]
export const SPAR_BY = Object.fromEntries(SPAR.map((x) => [x.npc, x]))
export const SPAR_PAID = 2 // paid wins per NPC per week
export const SPAR_MAX_ROUNDS = 5
export const CHAMPION = 'แชมป์ลานประลอง'
const pickBy = (w, r) => (r < w[0] ? 'atk' : r < w[0] + w[1] ? 'def' : 'foc')
/** the NPC's committed move and the hint shown for round i of a match (seeded: refresh cannot change them) */
export function sparRound(matchId, npc, i) {
  const S = SPAR_BY[npc], move = pickBy(S.style, rnd01(`${matchId}:${i}:m`))
  const truthful = rnd01(`${matchId}:${i}:h`) < S.acc
  const others = Object.keys(MOVES).filter((k) => k !== move)
  const hint = truthful ? move : others[hash(`${matchId}:${i}:o`) % 2]
  return { move, hint }
}
/** score a match from the player's moves so far */
export function sparScore(matchId, npc, mine = []) {
  let me = 0, them = 0
  const rounds = mine.map((m, i) => { const r = sparRound(matchId, npc, i), w = roundWinner(m, r.move); if (w > 0) me++; else if (w < 0) them++; return { mine: m, theirs: r.move, w } })
  const over = me >= 2 || them >= 2 || mine.length >= SPAR_MAX_ROUNDS
  return { rounds, me, them, over, won: over && me >= 2 && me > them }
}

/* ---------------- monthly boss phases (from Boss Puzzle V1) ---------------- */
// One boss a month from the open maps. Three phases; in each phase pick 2 commands from 2 different members.
// A phase is passed when the damage reaches its need AND its special condition is met. Mana 6 for the whole fight.
// No random rolls: retry freely; the reward is paid on the first clear of the month (medal by mana used).
export const BP_MANA = 6
export const BP_CMDS = {
  slash: { who: 'knight', name: 'ฟันหนัก', dmg: 3, mp: 0 },
  shield: { who: 'knight', name: 'ตั้งโล่', dmg: 1, mp: 1, tag: 'guard' },
  heal: { who: 'healer', name: 'รักษา', dmg: 0, mp: 1, tag: 'heal' },
  silence: { who: 'healer', name: 'สะกดเสียง', dmg: 2, mp: 1, tag: 'interrupt' },
  fireball: { who: 'mage', name: 'ลูกไฟ', dmg: 4, mp: 2 },
  shatter: { who: 'mage', name: 'ทำลายเกราะ', dmg: 2, mp: 1, tag: 'break' },
  mark: { who: 'ranger', name: 'เล็งจุดอ่อน', dmg: 1, mp: 1, tag: 'mark' }, // +2 damage on the next phase
  volley: { who: 'ranger', name: 'ยิงรัว', dmg: 2, mp: 0 },
}
const BP_TAG_TH = { guard: 'ต้องมีคนตั้งโล่รับท่าใหญ่', heal: 'ต้องมีคนรักษา', interrupt: 'ต้องขัดจังหวะการร่ายเวท', break: 'ต้องทำลายเกราะ' }
const BP_PHASES = [ // each tuned by brute force (tests/check-minigames.mjs): 9–20 winning plans of ~13,800, gold 1–3
  [{ dmg: 3, tag: 'guard' }, { dmg: 3, tag: 'interrupt' }, { dmg: 6, tag: 'break' }],
  [{ dmg: 3, tag: 'break' }, { dmg: 4, tag: 'heal' }, { dmg: 3, tag: 'guard' }],
  [{ dmg: 3, tag: 'interrupt' }, { dmg: 4, tag: 'guard' }, { dmg: 3, tag: 'heal' }],
  [{ dmg: 3, tag: 'heal' }, { dmg: 4, tag: 'break' }, { dmg: 5, tag: 'interrupt' }],
]
export const BP_MEDAL = [{ max: 4, id: 'gold', name: 'ทอง', reward: { page: 2, mcrystal: 3 } }, { max: 5, id: 'silver', name: 'เงิน', reward: { page: 1, mcrystal: 2 } }, { max: BP_MANA, id: 'bronze', name: 'ทองแดง', reward: { mcrystal: 2 } }]
export function bossPuzzle(month, openMaps = MAPS) {
  const maps = openMaps.length ? openMaps : [MAPS[0]]
  const boss = maps[hash(month + 'bp') % maps.length].mons.find((m) => m.kind === 'boss')
  const phases = BP_PHASES[hash(month + 'ph') % BP_PHASES.length].map((p) => ({ ...p, text: BP_TAG_TH[p.tag] }))
  return { id: `bp_${month}`, month, boss: boss.id, phases }
}
/** resolve a plan: plan = [[cmd, cmd], [cmd, cmd], [cmd, cmd]] (any prefix) */
export function bossResolve(bp, plan = []) {
  let mp = 0, bonus = 0
  const res = []
  for (let i = 0; i < plan.length; i++) {
    const cmds = plan[i].map((k) => BP_CMDS[k]).filter(Boolean)
    const sameWho = cmds.length === 2 && cmds[0].who === cmds[1].who
    const dmg = cmds.reduce((t, c) => t + c.dmg, 0) + bonus
    mp += cmds.reduce((t, c) => t + c.mp, 0)
    const tagOk = cmds.some((c) => c.tag === bp.phases[i].tag)
    const ok = cmds.length === 2 && !sameWho && dmg >= bp.phases[i].dmg && tagOk && mp <= BP_MANA
    res.push({ dmg, need: bp.phases[i].dmg, tagOk, sameWho, ok, mp })
    bonus = cmds.some((c) => c.tag === 'mark') ? 2 : 0
    if (!ok) break
  }
  const cleared = res.length === 3 && res.every((r) => r.ok)
  return { res, mp, cleared, medal: cleared ? BP_MEDAL.find((m) => mp <= m.max) : null }
}

/* ---------------- pet scouting (from Pet Adventure V1) ---------------- */
// Once a week send two of your pets along a scouting trail with 4 obstacles. Each pet clears the obstacle types of its
// own talent, at most twice per trip. Every obstacle cleared brings materials back; clearing all 4 adds a bonus.
export const PET_TALENT = { pet_fox: 'scent', pet_owl: 'fly', pet_drake: 'seal', pet_cat: 'narrow', pet_bunny: 'jump', pet_turtle: 'water', pet_piggy: 'push', pet_phoenix: 'bridge' }
export const OBSTACLE = { scent: 'รอยกลิ่นจาง ๆ', fly: 'หน้าผาสูง', seal: 'ผนึกน้ำแข็ง', narrow: 'ช่องหินแคบ', jump: 'ร่องลึก', water: 'ลำธารเชี่ยว', push: 'ก้อนหินขวางทาง', bridge: 'เหวมืด' }
export const SCOUT_PER = 4, SCOUT_ALL = { ink: 1, mcrystal: 1 }, SCOUT_USES = 2
const SCOUT_MATS = ['herb', 'fruit', 'wood', 'fiber', 'stone', 'hide', 'feather']
/** this week's trail: 4 obstacles from the talents of the pets you own (so it is always possible with the right pair) */
export function scoutTrail(week, ownedPets = ['pet_fox']) {
  const talents = [...new Set(ownedPets.map((p) => PET_TALENT[p]).filter(Boolean))]
  const pool = talents.length ? talents : ['scent']
  const obs = Array.from({ length: 4 }, (_, i) => pool[hash(`${week}:o${i}`) % pool.length])
  const mat = SCOUT_MATS[hash(week + 'sm') % SCOUT_MATS.length]
  return { id: `sc_${week}`, week, obs, mat }
}
/** run a trip with two pets: which obstacles were cleared, and the haul */
export function scoutRun(trail, pair = []) {
  const uses = {}
  const cleared = trail.obs.map((o) => { const p = pair.find((x) => PET_TALENT[x] === o && (uses[x] || 0) < SCOUT_USES); if (p) uses[p] = (uses[p] || 0) + 1; return !!p })
  const n = cleared.filter(Boolean).length
  const haul = n ? { [trail.mat]: n * SCOUT_PER, ...(n === 4 ? SCOUT_ALL : {}) } : {}
  return { cleared, n, haul }
}
