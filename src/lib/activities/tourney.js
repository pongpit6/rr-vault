/**
 * Arena Duel V3 (spec §8 + appendix §6). Pure: no React, no store, no Math.random.
 * 4 knockout matches a week (one per Bangkok day), 7 turns a match (+1 sudden-death turn), simultaneous resolution.
 * The NPC commits its move from history only (≤3 past turns), before the player picks; the tell shown is always true.
 * Brackets choose how much is revealed and how hard the AI reads history; NPC stats never scale with player gear.
 */
import { U, shuffle, clamp } from './core'
import { value } from './progress'

export const TURNS = 7
export const MOVES = {
  Q: { th: 'ฟันเร็ว', icon: '💨', st: 1, f: 0, dmg: 2, grp: 'atk', what: 'ดาเมจ 2 · ตัดการรวมสมาธิของอีกฝ่าย' },
  H: { th: 'ฟันหนัก', icon: '🪓', st: 2, f: 0, dmg: 5, grp: 'atk', what: 'ดาเมจ 5' },
  G: { th: 'ตั้งการ์ด', icon: '🛡️', st: 0, f: 0, dmg: 0, grp: 'def', what: 'ลดดาเมจ 4 · จบเทิร์น ST +1' },
  E: { th: 'หลบ', icon: '🌀', st: 1, f: 0, dmg: 0, grp: 'evade', what: 'หลบฟันหนักและท่าไม้ตายได้หมด · โดนฟันเร็วเบาลง 1' },
  C: { th: 'สวนกลับ', icon: '⚡', st: 2, f: 0, dmg: 4, grp: 'def', what: 'ถ้าอีกฝ่ายโจมตี: สวน 4 และโดนเบาลง 2' },
  F: { th: 'รวมสมาธิ', icon: '🧘', st: 0, f: 0, dmg: 0, grp: 'focus', what: 'สมาธิ +1 · ST +1 (ถูกฟันเร็วตัดได้)' },
  U: { th: 'ท่าไม้ตาย', icon: '🌟', st: 0, f: 3, dmg: 7, grp: 'atk', what: 'ใช้สมาธิ 3 · ดาเมจ 7' },
  feint: { th: 'หลอกล่อ', icon: '🎭', st: 1, f: 0, dmg: 1, grp: 'atk', what: 'ดาเมจ 1 · +2 ถ้าอีกฝ่ายตั้งการ์ด', unlock: ['offensive', 3] },
  power: { th: 'ทุบพลัง', icon: '💥', st: 3, f: 0, dmg: 6, grp: 'atk', what: 'ดาเมจ 6', unlock: ['offensive', 5] },
  brace: { th: 'ตั้งมั่น', icon: '🧱', st: 0, f: 0, dmg: 0, grp: 'def', what: 'ลดดาเมจ 6 · ไม่ได้ ST จากการ์ด', unlock: ['defensive', 3] },
  riposte: { th: 'รับแล้วสวน', icon: '🤺', st: 1, f: 0, dmg: 3, grp: 'def', what: 'ถ้าอีกฝ่ายโจมตี: ดาเมจ 3', unlock: ['counter', 3] },
  recover: { th: 'ฟื้นตัว', icon: '💚', st: 0, f: 0, dmg: 0, grp: 'focus', what: 'ST +2 · ไม่ได้สมาธิ', unlock: ['technical', 5] },
}
export const BASIC = ['Q', 'H', 'G', 'E', 'C', 'F', 'U']
export const EXTRA = ['feint', 'power', 'brace', 'riposte', 'recover']
const ATK = new Set(['Q', 'H', 'U', 'feint', 'power'])
export const GROUP_TH = { atk: 'กำลังโจมตี', def: 'ตั้งท่าป้องกัน', evade: 'เตรียมหลบ', focus: 'รวมสมาธิ' }
export const STYLES = {
  offensive: { th: 'สายบุก', what: 'การโจมตีที่โดนครั้งแรก +1' },
  defensive: { th: 'สายรับ', what: 'การ์ดครั้งแรกลดเพิ่ม 1' },
  counter: { th: 'สายสวน', what: 'สวนกลับที่โดนครั้งแรก +1' },
  technical: { th: 'สายเทคนิค', what: 'เริ่มแมตช์ ST +1 (ไม่เกินสูงสุด)' },
}
export const BRACKETS = {
  beginner: { th: 'มือใหม่', reveal: 'exact', passive: 0, read: 0 },
  challenger: { th: 'ผู้ท้าชิง', reveal: 'group', passive: 1, read: 0.15 },
  master: { th: 'ปรมาจารย์', reveal: 'prob', passive: 2, read: 0.3 },
  grand: { th: 'แกรนด์มาสเตอร์', reveal: 'prob', passive: 2, read: 0.45 },
}
/** order Q,H,G,E,C,F,U */
export const NPCS = {
  guard: { th: 'ทหารยาม', sprite: 'npc_guard', w: [4, 5, 2, 1, 1, 1, 4], tell: 'บุกตรง', perk: 'ท่าไม้ตาย ดาเมจ 8' },
  smith: { th: 'ช่างตีเหล็ก', sprite: 'npc_smith', w: [2, 2, 5, 1, 4, 1, 4], tell: 'ตั้งรับสวน', perk: 'ท่าไม้ตาย ลดที่โดน 2' },
  bard: { th: 'กวีพเนจร', sprite: 'npc_bard', w: [3, 1, 2, 4, 1, 4, 4], tell: 'หลอกจังหวะ', perk: 'ท่าไม้ตาย ST +1 หลังเทิร์น' },
  banker: { th: 'นายธนาคาร', sprite: 'npc_banker', w: [2, 2, 2, 2, 2, 5, 6], tell: 'สะสมเวท', perk: 'ท่าไม้ตาย ดาเมจ 8' },
  farmer: { th: 'ชาวนา', sprite: 'npc_farmer', w: [3, 5, 3, 1, 2, 1, 3], tell: 'หมัดหนัก', perk: 'ท่าไม้ตาย ดาเมจ 8 เมื่อ HP ≤10' },
  fisher: { th: 'คนตกปลา', sprite: 'npc_fisher', w: [2, 1, 3, 4, 5, 2, 4], tell: 'รอจังหวะ', perk: 'ท่าไม้ตาย ลดที่โดน 1' },
  assassin: { th: 'นักฆ่า', sprite: 'npc_guild', w: [4, 1, 1, 4, 2, 1, 3], tell: 'หลบแล้วแทง', perk: 'หลบสำเร็จ ฟันเร็วครั้งถัดไป +1', role: 'assassin' },
  priest: { th: 'นักบวช', sprite: 'healer', w: [4, 1, 3, 1, 1, 3, 3], tell: 'ฟื้นฟูตัวเอง', perk: 'รวมสมาธิ 2 ครั้งแรกฟื้น HP 2', role: 'priest' },
  archer: { th: 'นักธนู', sprite: 'ranger', w: [5, 3, 1, 2, 1, 1, 3], tell: 'ยิงรัว', perk: 'ฟันเร็วโดนติดกันครั้งที่สอง +1', role: 'archer' },
  wanderer: { th: 'นักสู้พเนจร', sprite: 'hero2', w: [3, 3, 2, 2, 3, 2, 3], tell: 'อ่านทาง', perk: 'เปลี่ยนท่าแล้วตีโดน +1 (ครั้งเดียว)', role: 'wanderer' },
  icemage: { th: 'นักเวทน้ำแข็ง', sprite: 'mage', w: [2, 1, 3, 1, 1, 5, 6], tell: 'ร่ายช้า', perk: 'ท่าไม้ตายโดน ลด ST ฟื้นเทิร์นถัดไป 1', role: 'icemage' },
  darkknight: { th: 'อัศวินดำ', sprite: 'hero4', w: [2, 5, 3, 1, 2, 1, 3], tell: 'ยิ่งเจ็บยิ่งแรง', perk: 'HP ≤10 ฟันหนัก +1', role: 'darkknight' },
}
export const NPC_IDS = Object.keys(NPCS)
/** player passives: slot 1 at tourney mastery Lv10, slot 2 at Lv20 (spec §8); chosen at signup, locked for the week */
export const PASSIVES = {
  secondwind: { th: 'ลมหายใจที่สอง', icon: '💨', what: 'ครั้งแรกที่ HP เหลือ ≤6 หลังจบเทิร์น ฟื้น 3 (ครั้งเดียวต่อแมตช์)' },
  ironskin: { th: 'ผิวเหล็ก', icon: '🪨', what: 'ดาเมจครั้งแรกที่โดนในแมตช์ −2' },
  focusflow: { th: 'จิตนิ่ง', icon: '🧘', what: 'เริ่มแมตช์มีสมาธิ 1' },
  steady: { th: 'ฝีเท้ามั่นคง', icon: '👣', what: 'จบเทิร์นที่ ST เหลือ ≤1 ได้ ST เพิ่ม 1' },
  keenedge: { th: 'คมดาบ', icon: '🗡️', what: 'ฟันเร็วที่โดน +1' },
  payback: { th: 'ตอบแทน', icon: '🔁', what: 'สวนกลับ/รับแล้วสวน ลดดาเมจที่โดนเพิ่ม 1' },
}
export const PASSIVE_IDS = Object.keys(PASSIVES)
export const passiveSlots = (lv = 1) => (lv >= 20 ? 2 : lv >= 10 ? 1 : 0)
const hasP = (run, id) => (run.passives || []).includes(id)

/** player numbers from tracks + style (frozen when a match starts) */
export function playerOf(tr = {}, style = 'offensive') {
  const r = (k) => tr[k] || 0
  const maxHp = Math.floor(value(20, 28, r('defensive'))), maxSt = Math.floor(value(5, 7, r('technical'))), maxF = r('technical') >= 5 ? 4 : 3
  const moves = [...BASIC, ...EXTRA.filter((m) => r(MOVES[m].unlock[0]) >= MOVES[m].unlock[1])]
  return { maxHp, maxSt, maxF, offBonus: Math.floor(r('offensive') / 2), ctrBonus: Math.floor(r('counter') / 2), style, moves }
}
const fighter = (hp, st, maxSt, maxF) => ({ hp, st, f: 0, maxHp: hp, maxSt, maxF, dealt: 0, flags: {} })

export function newTourney({ week, bracket = 'beginner', style = 'offensive', tr = {}, passives = [] }) {
  const seed = `tourney:v3:${week}`
  const roster = shuffle(NPC_IDS, `${seed}:roster`).slice(0, 4)
  return { v: 3, seed, week, bracket, style, roster, tr: { ...tr }, passives: [...new Set(passives)].filter((x) => PASSIVES[x]).slice(0, 2) }
}
export function newMatch(run, k) {
  const P = playerOf(run.tr, run.style)
  const me = fighter(P.maxHp, Math.min(P.maxSt, 5 + (run.style === 'technical' ? 1 : 0)), P.maxSt, P.maxF)
  if (hasP(run, 'focusflow')) me.f = 1
  return { k, npcId: run.roster[k], turn: 0, me, npc: fighter(20, 5, 5, 3), hist: [], over: false, result: null, sd: false }
}

export const affordable = (who, m) => !!MOVES[m] && who.st >= MOVES[m].st && who.f >= MOVES[m].f
export const legalMoves = (who, list) => list.filter((m) => affordable(who, m))

/* ---------------- NPC policy (history only) ---------------- */
const BEST_VS = { Q: 'C', H: 'E', U: 'E', feint: 'C', power: 'E', G: 'F', brace: 'F', C: 'F', riposte: 'F', E: 'F', F: 'Q', recover: 'Q' }
/** distribution the NPC samples from at this turn: [{ m, w }] (the honest source of the shown probabilities) */
export function npcPolicy(run, ms) {
  const N = NPCS[ms.npcId], B = BRACKETS[run.bracket], npc = ms.npc, me = ms.me
  const last = ms.hist.slice(-3), pl = last.at(-1)?.me
  const legal = legalMoves(npc, BASIC)
  // role priorities (when legal) — deterministic
  const rule = (() => {
    const r = N.role, atkCount = last.filter((h) => ATK.has(h.me)).length
    if (r === 'assassin') { if (last.at(-1)?.npc === 'E' && affordable(npc, 'Q')) return 'Q'; if (atkCount >= 2 && affordable(npc, 'E')) return 'E' }
    if (r === 'priest') { if (npc.hp <= 12 && affordable(npc, 'F') && npc.f < 3) return 'F'; if (npc.st <= 1) return 'G' }
    if (r === 'archer') { if (npc.f >= 3) return 'U'; const q = last.filter((h) => h.npc === 'Q').length; if (q >= 2 && affordable(npc, 'H')) return 'H'; if (affordable(npc, 'Q')) return 'Q' }
    if (r === 'wanderer') { if (npc.st <= 1) return 'F'; const c = {}; for (const h of last) if (ATK.has(h.me)) c[h.me] = (c[h.me] || 0) + 1; const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; if (top && top[1] >= 2) { const m = BEST_VS[top[0]]; if (affordable(npc, m)) return m } }
    if (r === 'icemage') { if (npc.f >= 3) return 'U'; if (npc.st <= 1) return 'G'; if (!ATK.has(last.at(-1)?.me)) return 'F' } // under pressure it falls back to its weighted habits
    if (r === 'darkknight') { if (npc.hp <= 10 && affordable(npc, 'H')) return 'H'; if (npc.st <= 1) return 'G' }
    return null
  })()
  if (rule && legal.includes(rule)) return [{ m: rule, w: 1 }]
  const pressured = N.role === 'icemage' && ATK.has(last.at(-1)?.me) // under pressure the ice mage stops channelling
  const d = 0.5 + 0.5 * ms.k
  const out = legal.map((m) => {
    let w = N.w[BASIC.indexOf(m)], b = 0 // eslint-disable-line prefer-const
    if (pl && ATK.has(pl) && (m === 'G' || m === 'C')) b += 2
    if (pl === 'G' && m === 'F') b += 3
    if (pl === 'F' && m === 'Q') b += 2
    if (npc.hp <= 5 && (m === 'G' || m === 'E')) b += 2
    if (npc.f >= 3 && m === 'U') b += 4
    if (me.hp <= 5 && m === 'H') b += 3
    if (pressured && m === 'H') w += 4 // the ice mage answers pressure with a frozen hammer blow
    return { m, w: w + b * d }
  }).filter((x) => x.w > 0 && !(pressured && x.m === 'F'))
  return out.length ? out : [{ m: legal.includes('G') ? 'G' : legal[0] || 'G', w: 1 }]
}
/** the NPC's committed move for the current turn (seeded; depends on history only) */
export function npcMove(run, ms) {
  const B = BRACKETS[run.bracket], last = ms.hist.slice(-3)
  const key = `${ms.k}:${ms.turn}:${ms.sd ? 'sd' : ''}`
  if (B.read > 0 && last.length && U(run.seed, `read:${key}`) < B.read) {
    const c = {}; for (const h of last) c[h.me] = (c[h.me] || 0) + 1
    const top = Object.entries(c).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0], m = BEST_VS[top]
    if (m && affordable(ms.npc, m)) return { m, read: true, pol: [{ m, w: 1 }] }
  }
  const pol = npcPolicy(run, ms), tot = pol.reduce((a, x) => a + x.w, 0)
  let x = U(run.seed, `pick:${key}`) * tot
  for (const p of pol) { x -= p.w; if (x < 0) return { m: p.m, read: false, pol } }
  return { m: pol.at(-1).m, read: false, pol }
}
/** what the player is shown about the committed move (truthful, by bracket) */
export function tellOf(run, ms, nm = npcMove(run, ms)) {
  const B = BRACKETS[run.bracket], g = MOVES[nm.m].grp
  if (B.reveal === 'exact') return { kind: 'exact', m: nm.m, grp: g }
  if (B.reveal === 'group') return { kind: 'group', grp: g, glow: nm.m === 'U' }
  // the true odds before the seeded draw: read-chance × the history answer + the rest × the habit policy (never says which happened)
  const pol = npcPolicy(run, ms), tot = pol.reduce((a, x) => a + x.w, 0), prob = {}, last = ms.hist.slice(-3)
  let rd = 0, rm = null
  if (B.read > 0 && last.length) { const c = {}; for (const h of last) c[h.me] = (c[h.me] || 0) + 1; const top = Object.entries(c).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]; rm = BEST_VS[top]; if (rm && affordable(ms.npc, rm)) rd = B.read }
  for (const p of pol) prob[MOVES[p.m].grp] = (prob[MOVES[p.m].grp] || 0) + (1 - rd) * (p.w / tot)
  if (rd) prob[MOVES[rm].grp] = (prob[MOVES[rm].grp] || 0) + rd
  return { kind: 'prob', grp: g, glow: nm.m === 'U', prob }
}

/* ---------------- resolver ---------------- */
function outgoing(run, side, ms, a, b, P) {
  const me = side === 'me', X = me ? ms.me : ms.npc, N = NPCS[ms.npcId], Bk = BRACKETS[run.bracket]
  const usePassive = (id) => !me && N.role === id && (Bk.passive === 2 || (Bk.passive === 1 && !X.flags[`p:${id}`]))
  let dmg = 0, parts = []
  if (a === 'C') dmg = ATK.has(b) ? 4 : 0
  else if (a === 'riposte') dmg = ATK.has(b) ? 3 : 0
  else if (a === 'feint') dmg = 1 + (b === 'G' || b === 'brace' ? 2 : 0)
  else dmg = MOVES[a].dmg
  if (!dmg) return { dmg: 0, parts, used: [] }
  const used = []
  if (!me && a === 'U' && (ms.npcId === 'guard' || ms.npcId === 'banker' || (ms.npcId === 'farmer' && X.hp <= 10))) { dmg = 8; parts.push('ท่าไม้ตาย 8') }
  if (me) {
    if (P.offBonus && !X.flags.offUsed && ATK.has(a)) { dmg += P.offBonus; parts.push(`สายบุก +${P.offBonus}`); used.push('offUsed') }
    if (run.style === 'offensive' && !X.flags.styleOff && ATK.has(a)) { dmg += 1; parts.push('สไตล์บุก +1'); used.push('styleOff') }
    if ((a === 'C' || a === 'riposte') && P.ctrBonus) { dmg += P.ctrBonus; parts.push(`สายสวน +${P.ctrBonus}`) }
    if ((a === 'C' || a === 'riposte') && run.style === 'counter' && !X.flags.styleCtr) { dmg += 1; parts.push('สไตล์สวน +1'); used.push('styleCtr') }
  } else {
    if (a === 'Q' && X.flags.dodged && usePassive('assassin')) { dmg += 1; parts.push('นักฆ่า +1'); used.push('p:assassin') }
    if (a === 'Q' && usePassive('archer') && ms.hist.at(-1)?.npc === 'Q' && ms.hist.at(-1)?.npcHit > 0) { dmg += 1; parts.push('ยิงรัว +1'); used.push('p:archer') }
    if (usePassive('wanderer') && !X.flags.wandUsed && ms.hist.length && ms.hist.at(-1).npc !== a && ATK.has(a)) { dmg += 1; parts.push('เปลี่ยนจังหวะ +1'); used.push('p:wanderer', 'wandUsed') }
    if (a === 'H' && X.flags.hpStart <= 10 && usePassive('darkknight')) { dmg += 1; parts.push('อัศวินดำ +1'); used.push('p:darkknight') }
  }
  return { dmg, parts, used }
}
function reduction(run, side, ms, a, inc, P) {
  const me = side === 'me', X = me ? ms.me : ms.npc
  let red = 0, used = []
  if (a === 'G') { red += 4; if (me && run.style === 'defensive' && !X.flags.styleDef) { red += 1; used.push('styleDef') } }
  if (a === 'brace') red += 6
  if (a === 'E') red += inc === 'H' || inc === 'U' || inc === 'power' ? 99 : inc === 'Q' || inc === 'feint' ? 1 : 0
  if (a === 'C' && ATK.has(inc)) red += 2
  if (!me && a === 'U') red += ms.npcId === 'smith' ? 2 : ms.npcId === 'fisher' ? 1 : 0
  return { red, used }
}
/** resolve one turn: a = player move, b = npc move (both must be affordable). returns a new match state */
/** sk = 'perfect' when the player struck the opening in the guard (TourneyStrike.jsx): an attack that lands deals +1 */
export const OPENING_BONUS = 1
export function resolveTurn(run, ms, a, b, sk = null) {
  const P = playerOf(run.tr, run.style)
  if (!affordable(ms.me, a) || !affordable(ms.npc, b) || ms.over) return null
  if (!P.moves.includes(a) || !BASIC.includes(b)) return null
  const n = { ...ms, me: { ...ms.me, flags: { ...ms.me.flags } }, npc: { ...ms.npc, flags: { ...ms.npc.flags, hpStart: ms.npc.hp } }, hist: [...ms.hist] }
  for (const [X, m] of [[n.me, a], [n.npc, b]]) { X.st -= MOVES[m].st; if (m === 'U') X.f -= 3 }
  const oMe = outgoing(run, 'me', n, a, b, P), oN = outgoing(run, 'npc', n, b, a, P)
  const rMe = reduction(run, 'me', n, a, b, P), rN = reduction(run, 'npc', n, b, a, P)
  if (hasP(run, 'keenedge') && a === 'Q' && oMe.dmg > 0) { oMe.dmg += 1; oMe.parts.push('คมดาบ +1') }
  if (sk === 'perfect' && oMe.dmg > 0) { oMe.dmg += OPENING_BONUS; oMe.parts.push(`เข้าช่อง +${OPENING_BONUS}`) }
  if (hasP(run, 'payback') && (a === 'C' || a === 'riposte') && ATK.has(b)) rMe.red += 1
  if (hasP(run, 'ironskin') && !n.me.flags.iron && oN.dmg - rMe.red > 0) { rMe.red += 2; n.me.flags.iron = 1 }
  const toNpc = Math.max(0, oMe.dmg - rN.red), toMe = Math.max(0, oN.dmg - rMe.red)
  const lostNpc = Math.min(n.npc.hp, toNpc), lostMe = Math.min(n.me.hp, toMe)
  n.npc.hp -= lostNpc; n.me.hp -= lostMe; n.me.dealt += lostNpc; n.npc.dealt += lostMe
  // flags consumed only when they actually counted
  for (const f of oMe.used) if (toNpc > 0 || !f.startsWith('style')) n.me.flags[f] = 1
  for (const f of rMe.used) if (oN.dmg > 0) n.me.flags[f] = 1
  for (const f of oN.used) if (toMe > 0) n.npc.flags[f] = 1
  n.npc.flags.dodged = b === 'E' && (a === 'H' || a === 'U' || a === 'power') ? 1 : 0
  // priest heal on focus (first two)
  const Bk = BRACKETS[run.bracket]
  if (b === 'F' && ms.npcId === 'priest' && Bk.passive && (n.npc.flags.heals || 0) < (Bk.passive === 2 ? 2 : 1) && n.npc.hp > 0) { n.npc.hp = Math.min(20, n.npc.hp + 2); n.npc.flags.heals = (n.npc.flags.heals || 0) + 1 }
  // end of turn resources
  const endRes = (X, m, oppMove, oppHit, chill) => {
    let st = X.st + 1 - (chill ? 1 : 0)
    if (m === 'G' || m === 'F') st += 1
    if (m === 'recover') st += 2
    if (m === 'F' && !(oppMove === 'Q' && oppHit > 0)) X.f = Math.min(X.maxF, X.f + 1)
    X.st = clamp(st, 0, X.maxSt)
  }
  const chillMe = !!n.me.flags.chill; n.me.flags.chill = 0
  endRes(n.me, a, b, toMe, chillMe)
  if (hasP(run, 'steady') && n.me.st <= 1) n.me.st = Math.min(n.me.maxSt, n.me.st + 1)
  if (hasP(run, 'secondwind') && !n.me.flags.wind && n.me.hp > 0 && n.me.hp <= 6) { n.me.hp = Math.min(n.me.maxHp, n.me.hp + 3); n.me.flags.wind = 1 }
  endRes(n.npc, b, a, toNpc, false)
  if (b === 'U' && ms.npcId === 'bard') n.npc.st = Math.min(n.npc.maxSt, n.npc.st + 1)
  if (b === 'U' && toMe > 0 && ms.npcId === 'icemage' && Bk.passive && (Bk.passive === 2 || !n.npc.flags['p:icemage'])) { n.me.flags.chill = 1; n.npc.flags['p:icemage'] = 1 }
  n.hist.push({ me: a, npc: b, meHit: toNpc, npcHit: toMe, partsMe: oMe.parts, partsNpc: oN.parts, redMe: rMe.red, redNpc: rN.red, hpMe: n.me.hp, hpNpc: n.npc.hp })
  n.turn = ms.turn + 1
  return settle(n)
}
function cmp(n) {
  const keys = [(x) => x.hp, (x) => x.dealt, (x) => x.f, (x) => x.st]
  for (const k of keys) { const d = k(n.me) - k(n.npc); if (d) return d > 0 ? 'win' : 'loss' }
  return 'tie'
}
function settle(n) {
  const koMe = n.me.hp <= 0, koN = n.npc.hp <= 0
  if (koN && !koMe) return { ...n, over: true, result: 'win', how: 'ko' }
  if (koMe && !koN) return { ...n, over: true, result: 'loss', how: 'ko' }
  if (!(koMe && koN) && n.turn < TURNS) return n
  if (n.sd) { const r = cmp(n); return { ...n, over: true, result: r === 'tie' ? 'draw' : r, how: 'sd' } }
  const r = cmp(n); if (r !== 'tie') return { ...n, over: true, result: r, how: koMe && koN ? 'doubleko' : 'time' }
  // sudden death: one extra turn, ST at least 2, focus kept, HP kept (both KO → 1)
  const fix = (x) => ({ ...x, hp: x.hp <= 0 ? 1 : x.hp, st: Math.max(2, x.st) })
  return { ...n, sd: true, me: fix(n.me), npc: fix(n.npc) }
}
/** a match left unfinished at rollover: the player guards every remaining turn */
export function autoFinish(run, ms) {
  let m = ms
  for (let i = 0; i < 12 && !m.over; i++) { const b = npcMove(run, m).m; m = resolveTurn(run, m, 'G', b) || { ...m, over: true, result: 'loss', how: 'stuck' } }
  return m
}

/* ---------------- the real-time match (lib/play/brawl.js) ---------------- */
/** what the fighter brings into the ring: the defensive track's HP, the offensive track's and style's hits */
export const rtOpt = (run, k) => { const P = playerOf(run.tr, run.style); return { bracket: run.bracket, k, w: NPCS[run.roster[k]].w, hp: Math.round((100 * P.maxHp) / 20 / 2 + 50), atk: 1 + 0.04 * (P.offBonus || 0) + (run.style === 'offensive' ? 0.04 : 0) } }
/** the styles and passives in the words of the ring */
export const STYLE_RING = { offensive: 'หมัดแรงขึ้น 4%', defensive: 'โดนแล้วเจ็บน้อยลง 8%', counter: 'สวนกลับแรงขึ้น 10%', technical: 'แรงฟื้นไวขึ้น 8%' }
export const PASSIVE_RING = { secondwind: 'HP ต่ำกว่า 30% ฟื้น 15 ครั้งเดียว', ironskin: 'โดนครั้งแรกเจ็บครึ่งเดียว', focusflow: 'เริ่มพร้อมเกจไม้ตาย 35%', steady: 'แรงฟื้นไวขึ้น 12%', keenedge: 'หมัดเบาแรงขึ้น 10%', payback: 'สวนกลับแรงขึ้น 25%' }
/** the rest of what he brings: passives, style and the two tracks the numbers above leave out (brawl.js, s.pas) */
export function pasOf(run) {
  const o = { counter: 0.06 * (run.tr?.counter || 0), breath: 0.04 * (run.tr?.technical || 0) }, h = (id) => (run.passives || []).includes(id)
  if (run.style === 'counter') o.counter += 0.1; if (run.style === 'technical') o.breath += 0.08; if (run.style === 'defensive') o.hurt = 0.08
  if (h('secondwind')) o.wind = 15; if (h('ironskin')) o.iron = 0.5; if (h('focusflow')) o.meter = 35; if (h('steady')) o.breath += 0.12; if (h('keenedge')) o.light = 0.1; if (h('payback')) o.counter += 0.25
  return o
}
/** the team goes instead of him: the odds of the bracket, fixed for the match */
export const TEAM_ODDS = { beginner: 0.55, challenger: 0.4, master: 0.25, grand: 0.12 }
export function teamMatch(run, k) { const w = U(run.seed, `team:${k}`) < TEAM_ODDS[run.bracket]; return { o: w ? 'win' : 'loss', me: w ? 0.3 : 0, npc: w ? 0 : 0.35, team: 1 } }
/** a finished real-time match as a match record; me/npc = HP left as 0..1 */
export function rtMatch(run, k, rt) {
  const m = newMatch(run, k), hp = (x, max) => Math.max(0, Math.min(max, Math.ceil(x * max)))
  const me = { ...m.me, hp: hp(rt.me, m.me.maxHp) }, npc = { ...m.npc, hp: hp(rt.npc, m.npc.maxHp) }
  return { ...m, me: { ...me, dealt: m.npc.maxHp - npc.hp }, npc: { ...npc, dealt: m.me.maxHp - me.hp }, over: true, rt: true, team: !!rt.team, result: ['win', 'draw'].includes(rt.o) ? rt.o : 'loss', how: rt.me <= 0 || rt.npc <= 0 ? 'ko' : 'time' }
}

/* ---------------- campaign ---------------- */
/** replay: actions [{ k, d, m }] (player moves in order), today = Bangkok days since start */
export function state(run, actions = [], today = 0) {
  const matches = [], P = playerOf(run.tr, run.style)
  let out = false, wins = 0, draws = 0
  for (let k = 0; k < 4 && !out; k++) {
    if (k > today) break
    let ms = newMatch(run, k)
    for (const x of actions.filter((y) => y.k === k)) { if (ms.over) break; if (x.rtx) { ms = { ...ms, rtx: true }; continue } if (x.rt) { ms = rtMatch(run, k, x.rt); break } const b = npcMove(run, ms).m; const nx = resolveTurn(run, ms, x.m, b, x.sk || null); if (nx) ms = nx }
    if (!ms.over && k < today) { ms = ms.turn > 0 ? autoFinish(run, ms) : { ...ms, over: true, result: 'loss', how: 'forfeit' } }
    matches.push(ms)
    if (ms.over) { if (ms.result === 'win') wins++; else if (ms.result === 'draw') draws++; else out = true }
    if (!ms.over) break
  }
  const finished = out || (matches.length === 4 && matches.every((m) => m.over)) || (today >= 4 && matches.every((m) => m.over))
  return { matches, wins, draws, credits: wins + 0.5 * draws, out, over: finished, P }
}
export function rewardOf(st) {
  const c = Math.floor(st.credits)
  const medal = st.wins === 4 ? 'gold' : st.credits >= 3 ? 'silver' : st.credits >= 2 ? 'bronze' : null
  return { medal, tickets: [1, 2, 3, 5, 7][c], mats: 2 + c }
}

/**
 * V2 review (spec ch. 05): the turn of match k where the player lost the most net HP (ties: the first), with the state
 * just before it and the NPC's move that turn, so the player can try other moves on a copy. Nothing is saved.
 */
export function worstTurn(run, actions, k) {
  let ms = newMatch(run, k), worst = null
  for (const x of actions.filter((y) => y.k === k && y.m)) {
    if (ms.over) break
    const b = npcMove(run, ms).m, nx = resolveTurn(run, ms, x.m, b); if (!nx) break
    const net = (ms.me.hp - nx.me.hp) - (ms.npc.hp - nx.npc.hp)
    if (!worst || net > worst.net) worst = { t: ms.turn, net, before: ms, npc: b, mine: x.m, after: nx }
    ms = nx
  }
  return worst
}
/** try one move against the recorded NPC move from the saved "before" state (practice only) */
export function tryInstead(run, w, a) { const nx = resolveTurn(run, w.before, a, w.npc); return nx && { me: w.before.me.hp - nx.me.hp, npc: w.before.npc.hp - nx.npc.hp, net: (w.before.me.hp - nx.me.hp) - (w.before.npc.hp - nx.npc.hp) } }
