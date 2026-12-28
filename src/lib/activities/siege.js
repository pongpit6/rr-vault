/**
 * Kingdom Defense V3 (spec §4 + appendix §2). Pure: no React, no store, no Math.random.
 * 3 lanes × front/back = 6 slots; 4 party members, one per slot. Town HP lasts the whole campaign: 3 Bangkok days ×
 * 2 subwaves. Each lane is resolved from one snapshot, then the leaks are summed. Walls persist, temporary builds
 * vanish at day end, one emergency order (two at command rank 5) between the subwaves.
 * A run is replayed from its action log: per day `plan` (placement + builds, resolves subwave 1) then `mid`
 * (extra builds + emergencies, resolves subwave 2). A day that passed unplayed is resolved with the default plan.
 */
import { hash, U, I, shuffle, clamp } from './core'
import { value } from './progress'

export const LANES = ['ซ้าย', 'กลาง', 'ขวา']
export const UNITS = ['knight', 'healer', 'mage', 'ranger']
export const UNIT_TH = { knight: 'อัศวิน', healer: 'นักบวช', mage: 'จอมเวท', ranger: 'นักธนู' }
export const UNIT_ICON = { knight: '🛡️', healer: '✚', mage: '🔮', ranger: '🏹' }
export const UNIT_SPRITE = { knight: 'hero', healer: 'healer', mage: 'mage', ranger: 'ranger' }
const FRONT = { knight: 4, healer: 2, mage: 2, ranger: 2 }, BACK = { knight: 2, healer: 2, mage: 3, ranger: 3 }
export const CONTRIB = { front: FRONT, back: BACK }
export const DEFAULT_PLACE = { knight: 2, healer: 3, mage: 1, ranger: 5 } // knight C/front, healer C/back, mage L/back, ranger R/back
export const slotOf = (lane, back) => lane * 2 + (back ? 1 : 0)
export const laneOf = (slot) => slot >> 1
export const isBack = (slot) => (slot & 1) === 1

export const ETYPE = {
  S: { th: 'หน่วยสอดแนม', what: 'ไม่มีเงื่อนไขพิเศษ' },
  W: { th: 'ฝูง', what: '+1 ถ้ามีตั้งแต่ 3 ตัว' },
  B: { th: 'ตัวหนัก', what: 'เกราะ +2 (อัศวินแนวหน้า/จอมเวทในเลนลดได้)' },
  F: { th: 'ตัวเร็ว', what: '+2 ถ้าไม่มีแนวหน้าและไม่มีกำแพง' },
  C: { th: 'จอมเวทศัตรู', what: '+1 ถ้าไม่มีแนวหลัง' },
  E: { th: 'เครื่องล้อมเมือง', what: '+2 ถ้าไม่มีกำแพงหรือกับดัก' },
}
/** sprite source per type (§2.2): swarm/scout=normal[0], swift=normal[1], caster=normal[2], brute=elite, siege=boss */
export const TYPE_MON = { S: 0, W: 0, F: 1, C: 2, B: 'elite', E: 'boss' }

/** V2 template (day/subwave × L,C,R) */
export const TEMPLATE = [
  [['S', 2], ['W', 3], ['F', 1]],
  [['F', 2], ['S', 2], ['B', 2]],
  [['B', 2], ['C', 2], ['W', 3]],
  [['W', 3], ['F', 2], ['S', 2]],
  [['C', 2], ['E', 2], ['F', 2]],
  [['B', 2], ['W', 3], ['E', 2]],
]
export const CAMPAIGNS = [
  { id: 'goblin', th: 'กองทัพก็อบลิน', what: 'หน่วยสอดแนมกลายเป็นฝูงอย่างน้อย 3 ตัว' },
  { id: 'orc', th: 'ออร์คบุกทะลวง', what: 'หน่วยสอดแนมกลายเป็นตัวหนัก' },
  { id: 'beast', th: 'ฝูงสัตว์คลั่ง', what: 'หน่วยสอดแนมกลายเป็นตัวเร็ว · ตัวเร็ว +1 ถ้าเลนไม่มีแนวหน้า' },
  { id: 'undead', th: 'กองทัพอันเดด', what: 'เลนที่รั่วในคลื่นแรก คลื่นที่สองเลนเดิม +1' },
  { id: 'magel', th: 'กองทัพจอมเวท', what: 'หน่วยสอดแนมกลายเป็นจอมเวท · จอมเวท +2 ถ้าไม่มีแนวหลัง' },
  { id: 'dragon', th: 'มังกรล้อมเมือง', what: 'วันที่ 3 เครื่องล้อมเมืองเลนกลาง · ถ้ารั่ว กำแพงเลนนั้นลด 1 ระดับ' },
  { id: 'twin', th: 'แม่ทัพคู่', what: 'คลื่นสุดท้ายมีเครื่องล้อมเมือง 2 เลน (เลนละ 1)' },
  { id: 'night', th: 'บุกยามวิกาล', what: 'พยากรณ์บอกชนิด แต่จำนวนเป็นช่วง' },
  { id: 'endless', th: 'ฝูงไม่สิ้นสุด', what: 'เลนที่รั่วตั้งแต่ 2 คลื่นถัดไปเลนเดิม +1 ตัว (สูงสุด 4)' },
  { id: 'frozen', th: 'สมรภูมิน้ำแข็ง', what: 'ย้ายตำแหน่งฉุกเฉินได้วันเว้นวัน (วัน 1 และ 3)' },
  { id: 'broken', th: 'ป้อมร้าว', what: 'เริ่มมีกำแพงระดับ 1 เลนกลาง แต่วันแรกสร้างกำแพงไม่ได้' },
  { id: 'final', th: 'การรุกรานครั้งสุดท้าย', what: 'คลื่นสุดท้าย +1 ทุกเลน' },
]
export const CAMP_BY = Object.fromEntries(CAMPAIGNS.map((c) => [c.id, c]))
export const DIFF = {
  normal: { th: 'ปกติ', q: 0, supply: 0 },
  hard: { th: 'ยาก', q: 1, supply: 0 },
  expert: { th: 'เชี่ยวชาญ', q: 1, supply: -1 },
}
export const BUILD = {
  wall: { th: 'กำแพง', icon: '🧱', cost: 1, what: (p) => `+${p.wallDef} ป้องกันทุกคลื่นต่อจากนี้ (ซ้อนได้ 2 ระดับ ถาวร)` },
  trap: { th: 'กับดัก', icon: '🪤', cost: 1, what: () => 'ลดภัย 3 ในคลื่นถัดไปครั้งเดียว' },
  tower: { th: 'หอธนู', icon: '🗼', cost: 2, what: (p) => `+${p.towerDef} ป้องกันทุกคลื่นที่เหลือของวันนี้` },
  medic: { th: 'เต็นท์พยาบาล', icon: '⛺', cost: 1, what: () => 'ลดการรั่ว 1 ทุกคลื่นที่เหลือของวันนี้' },
}
export const EMERG = {
  reposition: { th: 'ย้ายตำแหน่ง', icon: '🔀' },
  reinforce: { th: 'เสริมกำลัง', icon: '💪', what: '+2 ป้องกันเลนเดียวในคลื่นที่สอง' },
  repair: { th: 'ซ่อมกำแพง', icon: '🔧', what: 'กำแพง +1 ระดับฟรี (ต้องมีกำแพงอยู่แล้ว)' },
  shadow: { th: 'ทหารเงาสนับสนุน', icon: '👤', what: '+2 ป้องกัน หรือ −2 ภัย ในเลนเดียว' },
}
/** the army of the week as it fights in Tower Defense: { say, law } */
export const ARMY_LAW = {
  goblin: { say: 'ตัวเล็กมาเป็นฝูงใหญ่กว่าปกติ', law: { more: 'small' } }, orc: { say: 'เกราะหนามาเยอะ ใช้หอเวท', law: { more: 'tank' } }, beast: { say: 'ทุกตัววิ่งไวขึ้น', law: { more: 'fast', fast: 1.12 } },
  undead: { say: 'ศัตรูค่อย ๆ ฟื้นพลังเอง', law: { mend: 0.015 } }, magel: { say: 'ตัวกันเวทมาเยอะ ใช้ธนูและปืนใหญ่', law: { more: 'mage' } }, dragon: { say: 'หัวหน้ามาทุกคืน ป้อมสะเทือนเป็นพัก ๆ', law: { quake: 16 } },
  twin: { say: 'คืนสุดท้ายหัวหน้ามาสองตัว', law: { twin: 1 } }, night: { say: 'มืด ป้อมมองใกล้ลง', law: { sight: 0.88 } }, endless: { say: 'มาเยอะกว่าปกติทุกระลอก', law: { mob: 1.18 } },
  frozen: { say: 'น้ำแข็งไม่ค่อยได้ผล ปืนใหญ่แรงขึ้น', law: { firm: 'ice', weak: 'fire' } }, broken: { say: 'ป้อมถูกลง แต่ศัตรูเยอะขึ้น', law: { cheap: 0.15, mob: 1.12 } }, final: { say: 'ระลอกสุดท้ายหนักกว่าปกติมาก', law: { last: 1.45 } },
}
/** what the upgrades of the city do in a night */
export function cityOf(run) { const r = (k) => run.tr?.[k] || 0; return { coin: 15 * r('supply'), ward: 0.05 * r('wall'), tower: 0.02 * r('tower'), call: 0.05 * r('command') } }
export const NIGHT_HARD = { normal: 3.2, hard: 5, expert: 7 }
export function nightOpt(run, st, d) { return { waves: NIGHT.waves[d] || 6, hard: NIGHT_HARD[run.diff] + d * 0.7, map: run.mons?.map || 'meadow', law: { ...(ARMY_LAW[run.camp]?.law || {}), ...(run.camp === 'twin' && d < 2 ? { twin: 0 } : {}) }, city: { hp: st.town, max: st.max, ...cityOf(run) } } }
export const DAYS = 3, SUBS = 2, MAX_BUILDS = 2
/** V2 (rv 2, owner-approved spec 15 Dec 2026): the arrow tower costs 1 supply at every difficulty (it was 2) */
export const costOf = (run, b) => (b === 'tower' && (run.rv || 0) >= 2 ? 1 : BUILD[b]?.cost ?? 1)
/**
 * Campaign flags (pictures only, once per campaign id; no FIAT, no power). Every flag needs all 6 waves played by
 * hand (a skipped day is auto and does not count).
 */
export const FLAGS = {
  flawless: { th: 'ไร้รอยร้าว', icon: '🛡️', how: 'สู้เองครบ 3 คืน เมืองไม่เสีย HP เลย' },
  nowall: { th: 'เมืองไร้กำแพง', icon: '🏳️', how: 'ชนะครบ 3 คืนโดยไม่กางโล่ประตูเลย' },
  thrift: { th: 'ประหยัดเสบียง', icon: '🌾', how: 'ชนะครบ 3 คืน สร้างป้อมไม่เกินคืนละ 7 หลัง' },
  master: { th: 'แม่ทัพเชี่ยวชาญ', icon: '👑', how: 'รอดครบ 3 คืนในระดับเชี่ยวชาญ' },
}
export function flagsOf(run, st) {
  if (!st.over || st.town <= 0) return []
  const nights = st.log.filter((x) => x.a === 'night')
  if (nights.length) { // the flags of the nights: all three fought by himself
    if (nights.length < DAYS || nights.some((x) => x.team)) return []
    const out = []; if (st.subs.every((x) => x.lost === 0)) out.push('flawless'); if (nights.every((x) => x.won && !x.x.ward)) out.push('nowall'); if (nights.every((x) => x.won && x.x.built <= 7)) out.push('thrift'); if (run.diff === 'expert') out.push('master'); return out
  }
  const manual = st.subs.length === 6 && !st.log.some((x) => x.auto)
  if (!manual) return []
  const out = []
  if (st.subs.every((x) => x.lost === 0)) out.push('flawless')
  if (!st.wallWork) out.push('nowall')
  if ((st.spent || 0) <= 3) out.push('thrift')
  if (run.diff === 'expert') out.push('master')
  return out
}

export const weekOrdinal = (week) => Math.floor(Date.parse(`${week}T00:00:00Z`) / (7 * 86400000))
/** 12 campaigns in a seeded order per 12-week cycle: none repeats before the cycle ends */
export function campaignOf(week) {
  const o = weekOrdinal(week), cyc = Math.floor(o / 12)
  return shuffle(CAMPAIGNS.map((c) => c.id), `siege:cycle:${cyc}`)[((o % 12) + 12) % 12]
}

/** numbers a run is locked to at start */
export function paramsOf(run) {
  const r = (k) => run.tr?.[k] || 0, D = DIFF[run.diff] || DIFF.normal
  return {
    city: Math.floor(value(20, 35, r('city'))),
    supply: Math.max(1, Math.floor(value(2, 4, r('supply'))) + D.supply),
    wallDef: Math.floor(value(2, 4, r('wall'))),
    towerDef: Math.floor(value(2, 4, r('tower'))),
    emerg: r('command') >= 5 ? 2 : 1,
    q: D.q,
    shadowBonus: (run.um?.shadow || 0) >= 3 ? 1 : 0,
  }
}

/**
 * newCampaign({ week, diff, tr, um, shadow, mons }) — mons: { normal:[id,id,id], elite, boss } from an open map chosen
 * by the caller with the run seed; um: unit mastery ranks; shadow: a worn shadow is free to act as reserve.
 */
export function newCampaign({ week, diff = 'normal', tr = {}, um = {}, shadow = false, mons = null, camp = null, rv = 3 }) {
  const seed = `siege:v3:${week}`
  return { v: 3, rv, seed, week, camp: camp || campaignOf(week), diff, rot: I(0, 2, seed, 'rot'), mirror: I(0, 1, seed, 'mirror'), tr: { ...tr }, um: { ...um }, shadow: !!shadow, mons }
}

/** lane permutation from rotation + mirror (applied to the whole campaign) */
const permOf = (run) => { let p = [0, 1, 2].map((i) => (i + run.rot) % 3); if (run.mirror) p = [p[2], p[1], p[0]]; return p }

/** the enemy groups of subwave w (0..5) BEFORE in-day carry effects (undead/endless use `carry`) */
export function waveOf(run, w) {
  const p = permOf(run), base = p.map((src) => TEMPLATE[w][src]).map(([t, n]) => ({ t, n }))
  const c = run.camp, day = w >> 1
  for (const g of base) {
    if (g.t === 'S' && c === 'goblin') { g.t = 'W'; g.n = Math.max(g.n, 3) }
    if (g.t === 'S' && c === 'orc') g.t = 'B'
    if (g.t === 'S' && c === 'beast') g.t = 'F'
    if (g.t === 'S' && c === 'magel') g.t = 'C'
  }
  if (c === 'dragon' && day === 2) base[1] = { t: 'E', n: 2 }
  if (c === 'twin' && w === 5) { const es = base.map((g, i) => (g.t === 'E' ? i : -1)).filter((i) => i >= 0); const other = es.length ? (es[0] === 1 ? 0 : 1) : 1; for (const i of [...es, other].slice(0, 2)) base[i] = { t: 'E', n: 1 } }
  return base
}
/** what the forecast may show (Night Raid hides exact n behind a range) */
export const forecastOf = (run, w) => waveOf(run, w).map((g) => (run.camp === 'night' ? { t: g.t, lo: Math.max(1, g.n - 1), hi: g.n + 1 } : { t: g.t, lo: g.n, hi: g.n }))

/* ---------------- state ---------------- */
export function startState(run) {
  const P = paramsOf(run)
  return { town: P.city, max: P.city, walls: run.camp === 'broken' ? [0, 1, 0] : [0, 0, 0], day: 0, phase: 'plan', place: null, temp: null, used: 0, builds: 0, emUsed: [], log: [], subs: [], carry: [0, 0, 0], over: false }
}
const emptyTemp = () => ({ trap: [0, 0, 0], tower: [0, 0, 0], medic: [0, 0, 0], reinforce: [0, 0, 0], shadowDef: [0, 0, 0], shadowCut: [0, 0, 0], kind: [null, null, null] })

/** validity of a placement: every unit on its own slot 0..5 */
export const validPlace = (place) => !!place && UNITS.every((u) => Number.isInteger(place[u]) && place[u] >= 0 && place[u] < 6) && new Set(UNITS.map((u) => place[u])).size === 4

/** can this build go on this lane now? returns a Thai reason or '' */
export function buildWhy(run, st, b, lane) {
  const P = paramsOf(run), B = BUILD[b]; if (!B) return 'ไม่มีสิ่งก่อสร้างนี้'
  if (st.builds >= MAX_BUILDS) return `สร้างได้ ${MAX_BUILDS} ครั้งต่อวัน`
  if (P.supply - st.used < costOf(run, b)) return 'เสบียงไม่พอ'
  if (b === 'wall') { if (st.walls[lane] >= 2) return 'กำแพงเต็ม 2 ระดับ'; if (run.camp === 'broken' && st.day === 0) return 'ป้อมร้าว: วันแรกสร้างกำแพงไม่ได้' }
  else if (st.temp.kind[lane] && st.temp.kind[lane] !== b) return 'เลนนี้มีสิ่งก่อสร้างชั่วคราวแล้ว'
  else if (st.temp.kind[lane] === b) return 'เลนนี้สร้างไว้แล้ว'
  return ''
}
function applyBuild(run, st, b, lane) {
  const P = paramsOf(run), c = costOf(run, b); st.used += c; st.builds++; st.spent = (st.spent || 0) + c
  if (b === 'wall') { st.wallWork = true; st.walls = st.walls.map((w, i) => (i === lane ? w + 1 : w)) } else { st.temp = { ...st.temp, kind: st.temp.kind.map((k, i) => (i === lane ? b : k)), [b]: st.temp[b].map((x, i) => (i === lane ? (b === 'tower' ? P.towerDef : b === 'trap' ? 3 : 1) : x)) } }
}

/** emergency legality: returns a Thai reason or '' */
export function emergWhy(run, st, e) {
  const P = paramsOf(run)
  if (st.phase !== 'mid') return 'ใช้ได้หลังคลื่นแรกเท่านั้น'
  if (st.emUsed.length >= P.emerg) return `ใช้คำสั่งฉุกเฉินครบ ${P.emerg} ครั้งแล้ว`
  if (st.emUsed.includes(e.id)) return 'ใช้คำสั่งนี้ไปแล้ววันนี้'
  if (e.id === 'reposition') {
    if (run.camp === 'frozen' && st.day === 1) return 'สมรภูมิน้ำแข็ง: วันนี้ย้ายตำแหน่งไม่ได้'
    if (!UNITS.includes(e.unit) || !(e.to >= 0 && e.to < 6) || st.place[e.unit] === e.to) return 'เลือกหน่วยและช่องปลายทาง'
  }
  if (e.id === 'reinforce' && !(e.lane >= 0 && e.lane < 3)) return 'เลือกเลน'
  if (e.id === 'repair') { if (!(e.lane >= 0 && e.lane < 3)) return 'เลือกเลน'; if (!st.walls[e.lane]) return 'เลนนี้ยังไม่มีกำแพง'; if (st.walls[e.lane] >= 2) return 'กำแพงเต็มแล้ว' }
  if (e.id === 'shadow') { if (!run.shadow) return 'ไม่มีทหารเงาว่าง'; if (!(e.lane >= 0 && e.lane < 3) || !['def', 'cut'].includes(e.mode)) return 'เลือกเลนและแบบ' }
  if (!EMERG[e.id]) return 'ไม่มีคำสั่งนี้'
  return ''
}
function applyEmerg(run, st, e) {
  const P = paramsOf(run); st.emUsed = [...st.emUsed, e.id]
  if (e.id === 'reposition') { const from = st.place[e.unit], who = UNITS.find((u) => st.place[u] === e.to); st.place = { ...st.place, [e.unit]: e.to, ...(who ? { [who]: from } : {}) } }
  if (e.id === 'reinforce') st.temp = { ...st.temp, reinforce: st.temp.reinforce.map((x, i) => (i === e.lane ? x + 2 : x)) }
  if (e.id === 'repair') st.wallWork = true; if (e.id === 'repair') st.walls = st.walls.map((w, i) => (i === e.lane ? w + 1 : w))
  if (e.id === 'shadow') { const k = e.mode === 'def' ? 'shadowDef' : 'shadowCut'; st.temp = { ...st.temp, [k]: st.temp[k].map((x, i) => (i === e.lane ? 2 + P.shadowBonus : x)) } }
}

/** one lane of one subwave from a snapshot: { threat, def, red, leak, parts } (parts = Thai breakdown lines) */
export function laneResult(run, st, w, lane, g) {
  const P = paramsOf(run), um = run.um || {}, place = st.place, c = run.camp
  const here = UNITS.filter((u) => laneOf(place[u]) === lane), front = here.filter((u) => !isBack(place[u])), back = here.filter((u) => isBack(place[u]))
  const walls = st.walls[lane], trap = st.temp.trap[lane] > 0
  const parts = []
  let threat = 1 + g.n + P.q; parts.push(`ภัย 1+${g.n}${P.q ? `+${P.q}` : ''}`)
  const add = (x, why) => { if (x) { threat += x; parts.push(`${x > 0 ? '+' : ''}${x} ${why}`) } }
  if (g.t === 'W' && g.n >= 3) add(1, 'ฝูงใหญ่')
  if (g.t === 'B') { const cut = (front.includes('knight') ? 1 + ((um.knight || 0) >= 1 ? 1 : 0) : 0) + (here.includes('mage') ? 1 : 0); add(Math.max(0, 2 - cut), 'เกราะตัวหนัก') }
  if (g.t === 'F') { if (!front.length && !walls) add(2, 'ตัวเร็วไม่มีแนวกัน'); if (c === 'beast' && !front.length) add(1, 'สัตว์คลั่ง') }
  if (g.t === 'C' && !back.length) add(c === 'magel' ? 2 : 1, 'ไม่มีแนวหลัง')
  if (g.t === 'E' && !walls && !trap) add(2, 'ไม่มีกำแพง/กับดัก')
  if (st.carry[lane]) add(st.carry[lane], c === 'undead' ? 'อันเดดฟื้น' : 'ฝูงไม่สิ้นสุด')
  if (c === 'final' && w === 5) add(1, 'คลื่นสุดท้าย')
  if (trap) add(-3, 'กับดัก')
  if (st.temp.shadowCut[lane]) add(-st.temp.shadowCut[lane], 'ทหารเงา')
  threat = Math.max(0, threat)
  let def = 0
  for (const u of front) def += FRONT[u]
  for (const u of back) def += BACK[u] + (u === 'mage' && g.n >= 3 ? 2 : 0) + (u === 'mage' && g.t === 'W' && (um.mage || 0) >= 1 ? 1 : 0) + (u === 'ranger' && (um.ranger || 0) >= 1 ? 1 : 0)
  for (const u of UNITS) if (u === 'ranger' && isBack(place[u]) && Math.abs(laneOf(place[u]) - lane) === 1) def += 1
  def += walls * P.wallDef + st.temp.tower[lane] + st.temp.reinforce[lane] + st.temp.shadowDef[lane]
  let red = (here.includes('healer') ? 1 + ((um.healer || 0) >= 3 ? 1 : 0) : 0) + st.temp.medic[lane]
  const raw = Math.max(0, threat - def), leak = Math.max(0, raw - red)
  return { t: g.t, n: g.n, threat, def, red, leak, parts }
}

/** the archers' volley (SiegeVolley.jsx): a clean volley on the most threatened lane of the evening subwave stops 1 leak */
export const VOLLEY_SAVE = 1
/** the lane the volley defends: the highest raw threat (first on ties) */
export function volleyLane(run, st) { const w = st.day * 2 + 1, wave = waveOf(run, w); let best = 0, top = -1; wave.forEach((g, l) => { const r = laneResult(run, st, w, l, g); const raw = r.threat - r.def; if (raw > top) { top = raw; best = l } }); return best }
/** resolve subwave s (0|1) of st.day on a copy; returns the new state */
function resolve(run, st, s, vol = null, save = 0) {
  const w = st.day * 2 + s, wave = waveOf(run, w)
  const lanes = wave.map((g, l) => { const r = laneResult(run, st, w, l, g); return vol === l && s === 1 && r.leak > 0 ? { ...r, leak: r.leak - VOLLEY_SAVE, volley: VOLLEY_SAVE } : r })
  // the hands-on defence (lib/play/fort.js) stops leaks where most get through
  for (let k = save; k > 0; k--) { const l = lanes.reduce((b, x, i) => (x.leak > lanes[b].leak ? i : b), 0); if (lanes[l].leak <= 0) break; lanes[l] = { ...lanes[l], leak: lanes[l].leak - 1, saved: (lanes[l].saved || 0) + 1 } }
  const lost = lanes.reduce((a, x) => a + x.leak, 0)
  const n = { ...st, town: Math.max(0, st.town - lost), subs: [...st.subs, { w, day: st.day, s, lanes, lost, town: Math.max(0, st.town - lost), place: { ...st.place }, walls: [...st.walls] }] }
  // consumed / carried effects
  n.temp = { ...st.temp, trap: st.temp.trap.map((x) => 0), shadowDef: [0, 0, 0], shadowCut: [0, 0, 0], reinforce: [0, 0, 0] }
  if (s === 0) n.carry = lanes.map((x) => (run.camp === 'undead' && x.leak > 0 ? 1 : run.camp === 'endless' && x.leak >= 2 ? 1 : 0))
  else n.carry = [0, 0, 0]
  if (run.camp === 'endless' && s === 0) n.carry = n.carry.map((c, l) => Math.min(c, Math.max(0, 4 - waveOf(run, w + 1)[l].n)))
  if (run.camp === 'dragon' && st.day === 2) n.walls = n.walls.map((x, l) => (wave[l].t === 'E' && lanes[l].leak > 0 ? Math.max(0, x - 1) : x))
  return n
}
const endDay = (run, st) => {
  const over = st.town <= 0 || st.day >= DAYS - 1
  return { ...st, day: over ? st.day : st.day + 1, phase: over ? 'over' : 'plan', over, place: over ? st.place : null, temp: null, used: 0, builds: 0, emUsed: [], carry: [0, 0, 0] }
}

/** plan + subwave 1. builds: [{ b, lane }]. returns null when illegal */
/** leaks stopped by playing the subwave by hand: a clean defence 2, a good one 1 (skipped or poor = the plan alone) */
export const saveOf = (q) => (q >= 0.95 ? 2 : q >= 0.7 ? 1 : 0)
export function applyPlan(run, st, place, builds = [], q = 0) {
  if (st.phase !== 'plan' || !validPlace(place)) return null
  let s = { ...st, place: { ...place }, temp: emptyTemp(), used: 0, builds: 0, emUsed: [] }
  for (const x of builds) { if (buildWhy(run, s, x.b, x.lane)) return null; s = { ...s }; applyBuild(run, s, x.b, x.lane) }
  s = resolve(run, s, 0, null, saveOf(q))
  s.log = [...st.log, { d: st.day, a: 'plan', place, builds, ...(q ? { q } : {}) }]
  if (s.town <= 0) return { ...endDay(run, s), log: s.log }
  return { ...s, phase: 'mid' }
}
/** extra builds + emergencies, then subwave 2 */
export function applyMid(run, st, builds = [], em = [], volley = false, q = 0) {
  if (st.phase !== 'mid') return null
  const vl = volley ? volleyLane(run, st) : null // the lane shown before the evening's builds
  let s = { ...st }
  for (const x of builds) { if (buildWhy(run, s, x.b, x.lane)) return null; s = { ...s }; applyBuild(run, s, x.b, x.lane) }
  for (const e of em) { if (emergWhy(run, s, e)) return null; s = { ...s }; applyEmerg(run, s, e) }
  s = resolve(run, s, 1, vl, saveOf(q))
  s.log = [...st.log, { d: st.day, a: 'mid', builds, em, ...(volley ? { volley: true } : {}) }]
  return endDay(run, s)
}
/* ---------- one night in Tower Defense (28 Dec 2026, ONE_GAME_PLAN.md) ----------
 * The gate is the city. What it loses in a night is what the city loses, never more than CAP of its full strength: a lost night costs
 * exactly that, a hard won night at most as much. The team without him loses TEAM of it. */
export const NIGHT = { cap: 0.45, team: 0.2, waves: [6, 7, 8] }
export function nightLoss(st, x) { const cap = Math.ceil(NIGHT.cap * st.max), half = st.phase === 'mid' ? 0.5 : 1; return Math.min(st.town, Math.ceil(half * (x.team ? NIGHT.team * st.max : x.won ? Math.min(cap, Math.max(0, x.lost || 0)) : cap))) }
export function applyNight(run, st, x) {
  if (st.over || st.phase === 'over') return null
  const lost = nightLoss(st, x), town = st.town - lost
  const n = { ...st, town, subs: [...st.subs, { w: st.day * 2 + 1, day: st.day, s: 1, lanes: [], lost, town, night: true, won: !!x.won, team: !!x.team }], log: [...st.log, { d: st.day, a: 'night', won: !!x.won, team: !!x.team, x: x.x || {} }] }
  return endDay(run, n)
}
/** a day that passed without play: default formation (or the day's plan), no builds, no emergency */
function autoDay(run, st) {
  let s = st
  if (s.phase === 'plan') s = applyPlan(run, s, DEFAULT_PLACE, [])
  if (s && s.phase === 'mid') s = applyMid(run, s, [], [])
  return { ...s, log: [...s.log.slice(0, st.log.length), ...s.log.slice(st.log.length).map((x) => ({ ...x, auto: true }))] }
}

/** replay: actions [{ d, a:'plan'|'mid', ... }], today = Bangkok days since start (clamped) */
export function state(run, actions = [], today = 0) {
  let st = startState(run)
  for (let d = 0; d < DAYS && !st.over; d++) {
    if (d > today) break
    const mine = actions.filter((x) => x.d === d)
    for (const x of mine) {
      const nx = x.a === 'night' ? (st.day === d ? applyNight(run, st, x) : null) : x.a === 'plan' ? applyPlan(run, st, x.place, x.builds, x.q || 0) : x.a === 'mid' ? applyMid(run, st, x.builds, x.em, !!x.volley, x.q || 0) : null
      if (nx) st = nx
    }
    if (d < today && !st.over && st.day === d) st = (run.rv || 0) >= 3 || actions.some((x) => x.a === 'night' && x.d < d) ? applyNight(run, st, { team: true }) : autoDay(run, st)
  }
  return st
}

/** medals by HP share (owner decision 2): gold ≥80%, silver ≥50%, bronze >0 */
export const medalOf = (st) => (st.town <= 0 ? null : st.town >= 0.8 * st.max ? 'gold' : st.town >= 0.5 * st.max ? 'silver' : 'bronze')
export const REWARD = { gold: { tickets: 6, mats: 8 }, silver: { tickets: 4, mats: 6 }, bronze: { tickets: 2, mats: 4 }, none: { tickets: 1, mats: 2 } }
export const rewardOf = (st) => { const m = medalOf(st); return { medal: m, ...REWARD[m || 'none'] } }

/** preview of a whole subwave with a hypothetical state change (UI: before you confirm) */
export function preview(run, st, place, builds = [], em = [], s = st.phase === 'mid' ? 1 : 0) {
  let x = { ...st, place: { ...(place || st.place || DEFAULT_PLACE) }, temp: st.temp || emptyTemp(), used: st.phase === 'plan' ? 0 : st.used, builds: st.phase === 'plan' ? 0 : st.builds, emUsed: st.emUsed || [] }
  if (!validPlace(x.place)) return null
  for (const b of builds) { if (buildWhy(run, x, b.b, b.lane)) return null; x = { ...x }; applyBuild(run, x, b.b, b.lane) }
  if (s === 1) { x.phase = 'mid'; for (const e of em) { if (emergWhy(run, x, e)) return null; x = { ...x }; applyEmerg(run, x, e) } }
  const w = x.day * 2 + s
  return waveOf(run, w).map((g, l) => laneResult(run, x, w, l, g))
}
export const seedHash = hash
