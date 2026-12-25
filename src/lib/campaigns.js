/**
 * Multi-day campaigns (owner 8 Dec 2026: "เล่นเหมือนไม่ได้เล่น เพราะมีเฉลย และกดแอบดูล่วงหน้าได้" → real days, one move a day).
 * Five campaigns replace the old one-sitting puzzles (Kingdom Defense, boss phases, treasure hunt, workshop order, sparring):
 * - ล้อมเมือง (siege) 3 days · ตามรอยขุมทรัพย์ (trail) 5 days · งานสั่งทำโรงช่าง (craft) 3–4 days · ทัวร์นาเมนต์ (tourney) 4 days
 *   — one each per week (start any day; a run may run into the next week).
 * - บอสประจำเดือน (boss): one hit a day all month, damage adds up; milestones at 25/50/75/100%.
 * Rules shared by all:
 * - One move a day (Bangkok calendar). Only today's situation is shown; tomorrow's is unknown until tomorrow.
 * - A move can't be changed or retried. A missed day is skipped (it counts as "pass").
 * - Every roll is seeded by the run id, so a refresh never re-rolls.
 * - Rewards are Adventure Tickets (inside the 30-a-week cap) plus a few common materials. No GOLD, no drop-rate change.
 */
import { MAPS, MON_BY_ID, MAP_BY_ID } from './farmData'
import { huntCase, huntClues } from './minigames'
import { ACT_NAME } from './gameNames'

const hash = (s) => {
  let h = 2166136261
  for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16
  return h >>> 0
}
const rnd = (s) => hash(s) / 4294967296
const DAY = 86400000
/** whole Bangkok days from a to b ('YYYY-MM-DD') */
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / DAY)

export const CAMPAIGNS = {
  siege: { name: ACT_NAME.siege, icon: '🏰', period: 'week', what: '3 วัน วันละ 1 คลื่น เห็นแค่คลื่นของวันนี้ HP เมืองนับต่อเนื่องทั้ง 3 วัน' },
  trail: { name: ACT_NAME.trail, icon: '🗺️', period: 'week', what: '5 วัน วันละ 1 อย่าง: เปิดเบาะแส 1 ใบ หรือทายผู้ซ่อน 1 ครั้ง ทายถูกเร็วได้มาก' },
  craft: { name: ACT_NAME.craft, icon: '🔨', period: 'week', what: '3–4 วัน วันละ 2 ขั้นตอน วัสดุของแต่ละวันคุณภาพไม่เท่ากัน' },
  tourney: { name: ACT_NAME.tourney, icon: '🏆', period: 'week', what: '4 วัน วันละ 1 แมตช์ ล็อกท่า 3 ยกล่วงหน้า แพ้คือตกรอบ' },
  boss: { name: ACT_NAME.boss, icon: '👹', period: 'month', what: 'ตีได้วันละ 1 ครั้งทั้งเดือน ดาเมจสะสม ถึง 25/50/75/100% ได้รางวัล' },
}
export const WEEKLY_KINDS = ['siege', 'trail', 'craft', 'tourney']

/** days a run lasts (craft is 3 or 4, seeded; boss = to the end of its month) */
export function runDays(run) {
  if (run.kind === 'craft') return 3 + (hash(run.id + ':D') % 2)
  if (run.kind === 'boss') { const [y, m] = run.startDay.split('-').map(Number); const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); return last - Number(run.startDay.slice(8)) + 1 }
  return { siege: 3, trail: 5, tourney: 4 }[run.kind]
}
/** the day index today (0-based), whether a move is open today, and whether the run is over */
export function dayState(run, today) {
  const D = runDays(run), idx = daysBetween(run.startDay, today), picks = run.picks || []
  const over = idx >= D || isFinished(run)
  return { D, idx: Math.min(idx, D - 1), open: !over && idx < D && picks[idx] == null, over }
}
const isFinished = (run) => {
  if (run.kind === 'trail') return trailState(run).solved
  if (run.kind === 'tourney') return tourneyState(run).out
  if (run.kind === 'boss') return bossState(run).hp <= 0
  return false
}

/* ======================= 🏰 siege (3 days) ======================= */
export const SIEGE_TOWN = 20, SIEGE_LANES = ['ซ้าย', 'กลาง', 'ขวา']
export const SIEGE_MEMBER = { knight: 4, healer: 2, mage: 3, ranger: 3 }
export const SIEGE_ROLE = { knight: 'แนวหน้า +4', healer: '+2 และลดดาเมจที่หลุดผ่านเลนของเธอ 1', mage: '+3 และ +2 ถ้าเลนนั้นมีมอน 3 ตัวขึ้นไป', ranger: '+3 และ +1 ให้เลนข้าง ๆ' }
export const SIEGE_WALL = 2 // a wall built on a lane gives +2 for the rest of the siege (one wall a day)
/** today's wave: monster counts per lane are shown; the strength roll stays hidden until the move is locked */
export function siegeWave(run, d) {
  const tier = run.tier || 1
  return SIEGE_LANES.map((_, l) => {
    const n = 1 + (hash(`${run.id}:${d}:${l}:n`) % 3) + (d >= 2 && l === hash(`${run.id}:${d}:big`) % 3 ? 1 : 0)
    const str = 2 + n + Math.floor(tier / 5) + d + (hash(`${run.id}:${d}:${l}:r`) % 3)
    const mon = run.mons?.[hash(`${run.id}:${d}:${l}:m`) % (run.mons.length || 1)] || 'wolf'
    return { n, str, mon }
  })
}
/** resolve every locked day: pick = { place: { member: lane }, wall: lane|null } */
export function siegeState(run) {
  let town = SIEGE_TOWN; const walls = [0, 0, 0], days = []
  for (const [d, p] of (run.picks || []).entries()) {
    const wave = siegeWave(run, d)
    if (p?.wall != null && walls[p.wall] != null) walls[p.wall] += SIEGE_WALL
    const def = walls.slice(), place = p?.place || {}
    for (const [m, l] of Object.entries(place)) {
      if (SIEGE_MEMBER[m] == null || def[l] == null) continue
      def[l] += SIEGE_MEMBER[m] + (m === 'mage' && wave[l].n >= 3 ? 2 : 0)
      if (m === 'ranger') { if (def[l - 1] != null) def[l - 1] += 1; if (def[l + 1] != null) def[l + 1] += 1 }
    }
    const dmg = wave.map((w, l) => Math.max(0, w.str - def[l] - (Object.entries(place).some(([m, x]) => m === 'healer' && x === l) && w.str > def[l] ? 1 : 0)))
    const lost = dmg.reduce((a, b) => a + b, 0)
    town = Math.max(0, town - lost)
    days.push({ wave, def, dmg, lost, town, skipped: !p })
  }
  return { town, walls, days }
}
export const siegeReward = (town) => (town >= 16 ? { tickets: 6, mats: 8, medal: 'gold' } : town >= 10 ? { tickets: 4, mats: 6, medal: 'silver' } : town > 0 ? { tickets: 2, mats: 4, medal: 'bronze' } : { tickets: 1, mats: 2, medal: null })

/* ======================= 🗺️ treasure trail (5 days) ======================= */
export const TRAIL_TICKETS = [7, 6, 5, 4, 3] // by the day (0-based) of the right guess; not found = 1
/** pick = { clue: key } or { guess: monId } */
export function trailState(run) {
  const cs = run.case, opened = [], wrong = []; let solved = false, solvedDay = null
  for (const [d, p] of (run.picks || []).entries()) {
    if (solved || !p) continue
    if (p.clue) opened.push(p.clue)
    if (p.guess) { if (p.guess === cs.target) { solved = true; solvedDay = d } else wrong.push(p.guess) }
  }
  return { opened, wrong, solved, solvedDay, clues: huntClues(cs.target).filter((c) => opened.includes(c.k)) }
}
export const trailReward = (st) => (st.solved ? { tickets: TRAIL_TICKETS[st.solvedDay], mats: 6, medal: st.solvedDay <= 1 ? 'gold' : st.solvedDay <= 3 ? 'silver' : 'bronze' } : { tickets: 1, mats: 2, medal: null })

/* ======================= 🔨 craft commission (3–4 days) ======================= */
export const CRAFT_STEPS = {
  shape: { name: 'ขึ้นรูป', icon: '🔨', what: 'ความคืบหน้า +3' },
  polish: { name: 'ขัดเกลา', icon: '✨', what: 'คุณภาพ + เกรดวัสดุวันนี้' },
  fine: { name: 'งานละเอียด', icon: '🪡', what: 'ความคืบหน้า +1 คุณภาพ + เกรด+1 (สำเร็จ 60% ถ้าพลาดคุณภาพ +0)' },
}
export const CRAFT_GRADE = ['', 'ธรรมดา', 'ดี', 'เยี่ยม']
export function craftOrder(run) {
  const D = runDays(run)
  return { D, prog: 3 * D, qual: 2 * D + 1 + (hash(run.id + ':q') % 2), item: ['ดาบฝึก', 'โล่ไม้', 'ตะเกียงเดินทาง', 'กล่องเก็บแร่', 'คันเบ็ดเงิน', 'ไม้เท้าฝึก'][hash(run.id + ':it') % 6] }
}
export const craftGrade = (run, d) => 1 + (hash(`${run.id}:${d}:g`) % 3)
/** pick = [step, step] */
export function craftState(run) {
  const o = craftOrder(run); let prog = 0, qual = 0; const days = []
  for (const [d, p] of (run.picks || []).entries()) {
    const g = craftGrade(run, d), log = []
    for (const [i, s] of (p || []).entries()) {
      if (s === 'shape') { prog += 3; log.push('+3 คืบหน้า') }
      if (s === 'polish') { qual += g; log.push(`+${g} คุณภาพ`) }
      if (s === 'fine') { prog += 1; const ok = rnd(`${run.id}:${d}:${i}:f`) < 0.6; qual += ok ? g + 1 : 0; log.push(ok ? `+1 คืบหน้า +${g + 1} คุณภาพ` : '+1 คืบหน้า (งานละเอียดพลาด)') }
    }
    days.push({ g, log, skipped: !p })
  }
  return { ...o, curProg: prog, curQual: qual, days, done: prog >= o.prog }
}
export const craftReward = (st) => (!st.done ? { tickets: 1, mats: 2, medal: null } : st.curQual >= st.qual ? { tickets: 5, mats: 6, items: { ink: 1 }, medal: 'gold' } : st.curQual >= st.qual - 2 ? { tickets: 3, mats: 4, medal: 'silver' } : { tickets: 2, mats: 3, medal: 'bronze' })

/* ======================= 🏆 tournament (4 days) ======================= */
export const MOVES = { atk: 'บุก', def: 'ตั้งรับ', foc: 'รวมสมาธิ' }
const BEATS = { atk: 'foc', def: 'atk', foc: 'def' }
export const roundWin = (me, them) => (me === them ? 0 : BEATS[me] === them ? 1 : -1)
export const RIVALS = [
  { id: 'guard', name: 'ทหารยาม', sprite: 'npc_guard', style: [0.6, 0.25, 0.15], trait: 'ใจร้อน ชอบบุกก่อน' },
  { id: 'smith', name: 'ช่างตีเหล็ก', sprite: 'npc_smith', style: [0.2, 0.6, 0.2], trait: 'หนักแน่น ชอบตั้งรับ' },
  { id: 'bard', name: 'นักกวีพเนจร', sprite: 'npc_bard', style: [0.2, 0.2, 0.6], trait: 'ช่างคิด ชอบรวมสมาธิ' },
  { id: 'banker', name: 'นักเวทนายธนาคาร', sprite: 'npc_banker', style: [0.34, 0.33, 0.33], trait: 'อ่านยาก ไม่มีแบบแผน' },
  { id: 'farmer', name: 'ชาวนาหมัดหนัก', sprite: 'npc_farmer', style: [0.45, 0.45, 0.1], trait: 'บุกหรือตั้งรับ แทบไม่รวมสมาธิ' },
  { id: 'fisher', name: 'ชาวประมงใจเย็น', sprite: 'npc_fisher', style: [0.1, 0.45, 0.45], trait: 'ไม่ค่อยบุก' },
]
/** this run's 4 opponents in order (later rounds read less clearly: the trait shown is true, the habits are weaker) */
export const tourneyRivals = (run) => RIVALS.slice().sort((a, b) => hash(run.id + a.id) - hash(run.id + b.id)).slice(0, 4)
const pickBy = (w, r) => (r < w[0] ? 'atk' : r < w[0] + w[1] ? 'def' : 'foc')
const soften = (w, d) => w.map((x) => x * (1 - 0.12 * d) + (0.12 * d) / 3) // later opponents are less predictable
export function tourneyMatch(run, d, mine = []) {
  const R = tourneyRivals(run)[d], w = soften(R.style, d)
  const theirs = [0, 1, 2].map((i) => pickBy(w, rnd(`${run.id}:${d}:${i}`)))
  const rounds = mine.map((m, i) => ({ mine: m, theirs: theirs[i], w: roundWin(m, theirs[i]) }))
  let me = rounds.filter((r) => r.w > 0).length, them = rounds.filter((r) => r.w < 0).length
  const tie = me === them, tb = tie && rnd(`${run.id}:${d}:tb`) < 0.5 // a tie goes to a sudden-death coin of fate
  return { rival: R, rounds, me, them, won: me > them || tb, tie }
}
/** pick = [m, m, m]; a skipped day is a forfeit */
export function tourneyState(run) {
  let wins = 0, out = false; const days = []
  for (const [d, p] of (run.picks || []).entries()) {
    if (out) break
    if (!p) { out = true; days.push({ forfeit: true, rival: tourneyRivals(run)[d] }); break }
    const m = tourneyMatch(run, d, p); days.push(m)
    if (m.won) wins++; else out = true
  }
  return { wins, out, days, champion: wins >= 4 }
}
export const TOURNEY_TICKETS = [1, 2, 3, 5, 7]
export const CHAMPION_TITLE = 'แชมป์ทัวร์นาเมนต์'
export const tourneyReward = (st) => ({ tickets: TOURNEY_TICKETS[st.wins], mats: 2 + st.wins, medal: st.wins >= 4 ? 'gold' : st.wins >= 3 ? 'silver' : st.wins >= 2 ? 'bronze' : null })

/* ======================= 👹 monthly boss (all month) ======================= */
export const BOSS_HP = 100
export const BOSS_TACTICS = {
  heavy: { name: 'บุกหนัก', icon: '⚔️' },
  weak: { name: 'เจาะจุดอ่อน', icon: '🎯' },
  brace: { name: 'ตั้งรับสะสมพลัง', icon: '🛡️', what: 'วันนี้ตีเบา แต่พรุ่งนี้แรงขึ้น ×1.5' },
}
export const BOSS_STANCE = { rage: 'คลั่ง', guard: 'หุ้มเกราะ', charge: 'ร่ายเวท' }
// tactic × boss stance
const MULT = { heavy: { rage: 0.5, guard: 0.7, charge: 1.6 }, weak: { rage: 1.4, guard: 1.3, charge: 0.8 }, brace: { rage: 0.5, guard: 0.5, charge: 0.5 } }
export const BOSS_TELL = 0.7
export const BOSS_MILESTONES = [{ at: 25, tickets: 2 }, { at: 50, tickets: 2 }, { at: 75, tickets: 3 }, { at: 100, tickets: 3, mats: 10 }]
/** the boss's stance on day d and the tell shown that morning (true 70% of the time) */
export function bossDay(run, d) {
  const ks = Object.keys(BOSS_STANCE), st = ks[hash(`${run.id}:${d}:s`) % 3]
  const tell = rnd(`${run.id}:${d}:t`) < BOSS_TELL ? st : ks.filter((k) => k !== st)[hash(`${run.id}:${d}:o`) % 2]
  return { stance: st, tell }
}
/** the party's daily base damage from power vs the boss (frozen into the pick when it is made) */
export const bossBase = (power, bossPower) => Math.round(5 * Math.max(0.6, Math.min(1.6, power / Math.max(1, bossPower))) * 10) / 10
/** pick = { t: tactic, b: base damage at the time } */
export function bossState(run) {
  let hp = BOSS_HP, boost = 1; const days = []
  for (const [d, p] of (run.picks || []).entries()) {
    if (hp <= 0) break
    if (!p) { boost = 1; days.push({ skipped: true }); continue }
    const { stance } = bossDay(run, d), dmg = Math.round(p.b * MULT[p.t][stance] * boost * 10) / 10
    hp = Math.max(0, Math.round((hp - dmg) * 10) / 10); boost = p.t === 'brace' ? 1.5 : 1
    days.push({ t: p.t, stance, dmg, hp })
  }
  const pct = Math.round((1 - hp / BOSS_HP) * 100)
  return { hp, pct, days, reached: BOSS_MILESTONES.filter((m) => pct >= m.at) }
}

/* ======================= start ======================= */
/** a new run record (the scenario is fixed at the start so later level-ups or new maps never change it) */
export function newRun(kind, period, today, openMaps = MAPS, power = 0, monPower = () => 1) {
  const maps = openMaps.length ? openMaps : [MAPS[0]]
  const id = `${kind}_${period}`, run = { id, kind, period, startDay: today, picks: [] }
  if (kind === 'siege') { run.tier = Math.max(...maps.map((m) => m.tier || 1)); run.mons = maps.slice(-2).flatMap((m) => m.mons.filter((x) => x.kind === 'normal').map((x) => x.id)).slice(0, 12) }
  if (kind === 'trail') run.case = huntCase(period, maps)
  if (kind === 'boss') { const b = maps[hash(period + 'mb') % maps.length].mons.find((m) => m.kind === 'boss'); run.boss = b.id; run.bossPower = monPower(b) }
  return run
}
/** the reward a finished run pays (tickets go through the weekly cap) */
export function rewardOf(run) {
  if (run.kind === 'siege') return siegeReward(siegeState(run).town)
  if (run.kind === 'trail') return trailReward(trailState(run))
  if (run.kind === 'craft') return craftReward(craftState(run))
  if (run.kind === 'tourney') return tourneyReward(tourneyState(run))
  return null // the boss pays by milestones as they are reached
}
export const COMMON_OF = (run) => ['herb', 'wood', 'stone', 'fiber', 'hide', 'feather', 'fruit'][hash(run.id + ':cm') % 7]
export const monName = (id) => MON_BY_ID[id]?.name || id
export const mapName = (id) => MAP_BY_ID[id]?.name || id
