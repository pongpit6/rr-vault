/**
 * Fishing Adventure V3 (spec V3 §12 + V2 appendix §10). cast → hook → reel, 5 casts a Bangkok day over 5 waters.
 * - The fish of a cast comes from herbFish.pondCast (species, odds and pity unchanged) and is fixed at the cast.
 * - Hook: a marker swings 0→1→0 (speed from the old line table) for at most 6 s; one tap. |pos−hookAt| ≤ width/4
 *   perfect, ≤ width/2 good, else miss. Assisted hook: three fixed spots, the one nearest the target is perfect.
 * - Reel: fixed 250 ms ticks, 48 ticks (12 s). Hold = pull (+6 tension), release = relax (−6), plus the fish's
 *   deterministic pull for that tick. Tension inside the safe band moves progress most. Too tight 3 ticks in a row
 *   snaps the line, too slack 3 ticks lets the fish go (line upgrade: up to 5). Progress 100 = caught.
 * - Everything is computed from the cast snapshot and the list of inputs, so a reload replays to the same state.
 * Upgrades (tracks rod/line/hook/reel/float/clutch) and per-species mastery are snapshot at the cast.
 */
import { hash, clamp } from './core'
import { value } from './progress'
import { FISHES, FISH_SP, FISH_LINE } from '../herbFish'

export const TICK_MS = 250, TICKS = 48, HOOK_MS = 6000
/** pull patterns and base safe bands of the 10 behaviours */
export const BEHAVIOR = {
  calm: { th: 'ว่ายเอื่อย', icon: '🐟', pat: [0, 0, 1, 0, -1, 0], band: [25, 78] },
  fast: { th: 'ว่องไว', icon: '💨', pat: [3, -2, 2, -3, 2, 0], band: [30, 72] },
  heavy: { th: 'ตัวหนัก', icon: '🪨', pat: [3, 4, 2, 3, 1, 2], band: [35, 78] },
  trickster: { th: 'เจ้าเล่ห์', icon: '🌀', pat: [-3, -3, 0, 5, 5, 0, 2, -2], band: [32, 68] },
  deep: { th: 'ดำดิ่ง', icon: '⬇️', pat: [0, 0, 4, 5, 4, -2, -2, 0], band: [30, 75] },
  jumper: { th: 'กระโดด', icon: '⬆️', pat: [2, 2, -6, -4, 0, 3, 1, 0], band: [28, 72] },
  spiral: { th: 'ว่ายวน', icon: '🔄', pat: [-3, -2, 0, 2, 3, 2, 0, -2], band: [30, 75] },
  endurance: { th: 'อึดทน', icon: '⏳', pat: [1, 1, 0, 1, -1, 0], band: [30, 78], prog: 0.85 },
  burst: { th: 'พุ่งพรวด', icon: '⚡', pat: [0, 0, 0, 6, 6, -4, -2, 0], band: [32, 72] },
  legendary: { th: 'ตำนาน', icon: '👑', pat: null, band: [33, 70] },
}
/** stable species → behaviour manifest (at least one species per behaviour; legendary only for epic fish) */
const POOL = { common: ['calm', 'fast', 'endurance'], uncommon: ['calm', 'fast', 'heavy', 'jumper', 'spiral'], rare: ['fast', 'heavy', 'trickster', 'deep', 'burst'], epic: ['heavy', 'trickster', 'legendary'] }
export const FISH_BEHAVIOR = (() => {
  const m = Object.fromEntries(FISHES.map((f) => { const p = POOL[f.rarity]; return [f.id, p[hash(`${f.id}:behavior:v3`) % p.length]] }))
  // make sure every behaviour has a species: give a missing one to the first species (by id) that may have it and whose own behaviour is shared
  for (const b of Object.keys(BEHAVIOR)) {
    if (Object.values(m).includes(b)) continue
    const cnt = (x) => Object.values(m).filter((y) => y === x).length
    const sp = FISHES.map((f) => f.id).sort().find((id) => POOL[FISH_SP[id].rarity].includes(b) && cnt(m[id]) > 1)
    if (sp) m[sp] = b
  }
  return m
})()
const SHRINK = { common: 0, uncommon: 1, rare: 2, epic: 3 }
export const BAIT = {
  standard: { th: 'เหยื่อธรรมดา', what: 'ไม่มีผลพิเศษ', hookW: 1, edge: 0, weight: 1 },
  stable: { th: 'เหยื่อนิ่ง', what: 'ช่วงปลอดภัยกว้างขึ้นขอบละ 2 แต่ช่วงตวัดแคบลง ×0.9', hookW: 0.9, edge: 2, weight: 1 },
  trophy: { th: 'เหยื่อล่าถ้วย', what: 'ปลาตัวใหญ่ได้ (น้ำหนัก ×1.10) แต่ช่วงปลอดภัยแคบลงขอบละ 2', hookW: 1, edge: -2, weight: 1.1 },
}
const WEIGHT = { common: [100, 900], uncommon: [400, 2000], rare: [800, 5000], epic: [2000, 10000] }

/** the pull of the fish on tick j (deterministic; legendary changes phase every 16 ticks) */
export function pullAt(enc, j) {
  const b = enc.behavior
  const pat = b === 'legendary' ? BEHAVIOR[j < 16 ? 'fast' : j < 32 ? 'heavy' : 'trickster'].pat : BEHAVIOR[b].pat
  return pat[j % pat.length] + ((hash(`${enc.seed}:tick:${j}`) % 5) - 2)
}

/**
 * A cast snapshot. cast = herbFish.pondCast(...) result, tr = track ranks, masteryN = catches of this species so far.
 */
export function encounter({ cast, day, n, zid, bait = 'standard', mode = 'hold', tr = {}, masteryN = 0 }) {
  const sp = cast.sp, rar = FISH_SP[sp].rarity, behavior = FISH_BEHAVIOR[sp], B = BAIT[bait] || BAIT.standard
  const seed = `fish:v3:${day}:${n}:${zid}`
  const mRank = masteryN >= 10 ? 3 : masteryN >= 7 ? 2 : masteryN >= 3 ? 1 : 0
  const widen = Math.floor(value(0, 10, tr.rod || 0)) + B.edge + mRank
  const [lo0, hi0] = BEHAVIOR[behavior].band, sh = SHRINK[rar]
  const band = [clamp(lo0 + sh - widen, 10, 90), clamp(hi0 - sh + widen, 10, 90)]
  const [w0, w1] = WEIGHT[rar], wt = w0 + (hash(`${seed}:w`) % (w1 - w0 + 1))
  return {
    v: 3, seed, day, n, zid, sp, rarity: rar, behavior, bait, mode,
    hookAt: cast.at, hookW: cast.zone * B.hookW * value(1, 1.5, tr.hook || 0), speed: cast.speed,
    biteMs: 700 + Math.floor((hash(`${seed}:bite`) % 800)),
    band, tol: Math.floor(value(3, 5, tr.line || 0)), reelMult: value(1, 1.5, tr.reel || 0), clutch: (tr.clutch || 0) >= 5,
    float: (tr.float || 0) >= 5 ? 2 : (tr.float || 0) >= 3 ? 1 : 0, weightBase: wt, weightMult: B.weight, pity: !!cast.pity,
  }
}
/** hook marker position at elapsed ms (0→1→0 ping-pong) */
export const hookPos = (enc, ms) => 1 - Math.abs(((ms / 1000) * enc.speed) % 2 - 1)
export function judgeHook(enc, pos) {
  if (pos == null) return 'miss'
  const d = Math.abs(pos - enc.hookAt)
  return d <= enc.hookW / 4 + 1e-9 ? 'perfect' : d <= enc.hookW / 2 + 1e-9 ? 'good' : 'miss'
}
/** assisted hook: three spots; the nearest one to the target is right (ties → lower) */
export const ASSIST_SPOTS = [0.25, 0.5, 0.75]
export const assistRight = (enc) => ASSIST_SPOTS.reduce((best, s, i) => (Math.abs(s - enc.hookAt) < Math.abs(ASSIST_SPOTS[best] - enc.hookAt) ? i : best), 0)

/** where the fish runs on tick j: −1 left, 1 right, 0 nowhere; it changes its mind every 1.5 s. A rod held against it (input 2) reels in a
 *  little better; whoever only pulls and lets go plays exactly as before */
export const sideAt = (enc, j) => [-1, -1, 1, 1, 0][hash(`${enc.seed}:side:${Math.floor(j / 6)}`) % 5]
export const LEAN = { pull: 5, prog: 1.15 }
export const inputOf = (x) => (x === 2 ? 2 : x ? 1 : 0)
/**
 * Replay the reel from the snapshot and inputs (1 = pull, 2 = pull with the rod against the run, 0 = relax) — returns the state and one event per tick.
 * Terminal: caught / snap / slack / timeout.
 */
export function reel(enc, hook, inputs = []) {
  let T = 50, P = hook === 'perfect' ? 15 : 5, safe = 0, snap = 0, slack = 0, clutchUsed = false, end = null
  const [lo, hi] = enc.band, pm = (BEHAVIOR[enc.behavior].prog || 1) * enc.reelMult, log = []
  let j = 0
  for (; j < inputs.length && j < TICKS && !end; j++) {
    const hold = inputs[j] ? 1 : 0, pull = pullAt(enc, j), lean = inputs[j] === 2 && sideAt(enc, j) !== 0
    T = clamp(T + (hold ? (lean ? LEAN.pull : 6) : -6) + pull, 0, 100)
    const inBand = T >= lo && T <= hi
    if (inBand) { safe++; P += (hold ? 5 * (lean ? LEAN.prog : 1) : 2) * pm } else if (T > lo && T < 90) P += (hold ? 1 : 0) * pm
    else if (T <= lo) P = Math.max(0, P - 1)
    snap = T >= 95 ? snap + 1 : 0; slack = T <= 5 ? slack + 1 : 0
    if ((snap >= enc.tol || slack >= enc.tol) && enc.clutch && !clutchUsed) { clutchUsed = true; snap = 0; slack = 0; T = 50; P = Math.max(0, P - 10); log.push({ j, kind: 'clutch', T, P }); continue }
    if (snap >= enc.tol) end = 'snap'; else if (slack >= enc.tol) end = 'slack'; else if (P >= 100) end = 'caught'
    log.push({ j, T, P: Math.min(100, Math.round(P * 10) / 10), pull, hold, inBand })
  }
  if (!end && j >= TICKS) end = 'timeout'
  const ticks = j, ratio = ticks ? safe / ticks : 0
  return { T, P: Math.min(100, P), safe, snap, slack, ticks, ratio, end, clutchUsed, log, danger: T >= 85 ? 'tight' : T <= 15 ? 'slack' : null }
}
/** the next pulls shown by an upgraded float (count = enc.float) */
export const forecast = (enc, j) => (enc.float >= 2 ? [pullAt(enc, j), pullAt(enc, j + 1)] : [])
/** assisted reel step: one choice covers 4 ticks */
export const ASSIST = { pull: [1, 1, 1, 1], relax: [0, 0, 0, 0], alt: [1, 0, 1, 0] }
/** projected tension after 4 more ticks for each assisted choice (public: uses the same deterministic pull) */
export function assistPreview(enc, hook, inputs) {
  return Object.fromEntries(Object.entries(ASSIST).map(([k, add]) => { const r = reel(enc, hook, [...inputs, ...add]); return [k, { T: r.T, P: Math.round(r.P), end: r.end }] }))
}
/** grade and weight of a caught fish */
export function outcome(enc, hook, r) {
  if (hook === 'miss') return { caught: false, why: 'hook' }
  if (r.end !== 'caught') return { caught: false, why: r.end || 'timeout' }
  const grade = hook === 'perfect' && r.ratio >= 0.8 ? 'perfect' : 'good'
  const weightG = Math.floor(enc.weightBase * (grade === 'perfect' ? enc.weightMult : 1))
  return { caught: true, grade, weightG }
}
export const WHY_TH = { hook: 'ตวัดพลาดจังหวะ', snap: 'สายตึงเกินจนขาด', slack: 'สายหย่อนจนปลาหลุด', timeout: 'หมดเวลาดึง', quit: 'ยกเลิกกลางคัน' }
