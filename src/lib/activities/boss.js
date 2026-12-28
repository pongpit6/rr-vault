/**
 * Monthly Raid V3 (spec §5 + appendix §3). Pure: no React, no store, no Math.random.
 * The boss is a real monster of an open map; a profile adds a mechanic overlay. HP 100 lasts the whole month, one raid a
 * Bangkok day: up to 3 ordered actions (AP 3, MP by necklace), each member at most twice, no repeated action.
 * Damage order: raw → combo → stance → fatigue → break → charge → gear → cap → round1. Telegraphs are always true.
 * A run is replayed from its day log; days without a raid only let fatigue fall by 1.
 */
import { I, shuffle, clamp, round1 } from './core'
import { value, contentRank } from './progress'

export const HP = 100, BREAK = 6, AP = 3
/** the parry fight (parry.js) adds up to +15% damage before the gear cap; skipping it (sk 0) is today's rules */
export const SKILL_BONUS = 0.25
export const MEMBERS = { knight: 'ฮีโร่', mage: 'จอมเวท', ranger: 'นักธนู', healer: 'นักบวช' }
export const MEMBER_SPRITE = { knight: 'hero', mage: 'mage', ranger: 'ranger', healer: 'healer' }
export const ACTIONS = {
  strike: { m: 'knight', mp: 0, raw: 0.5, th: 'ฟัน', icon: '⚔️', what: 'ดาเมจ 0.50 · แรงขึ้นถ้าเกราะแตกหรือติดเป้าอยู่' },
  smash: { m: 'knight', mp: 1, raw: 0.35, br: 2, th: 'ทุบเกราะ', icon: '🔨', what: 'ดาเมจ 0.35 · Break +2 · ทำให้เกราะแตก' },
  defend: { m: 'knight', mp: 0, raw: 0, th: 'ตั้งรับ', icon: '🛡️', what: 'ความล้า −1 · กันความล้าจากท่าคลั่ง' },
  fire: { m: 'mage', mp: 2, raw: 0.85, th: 'ลูกไฟ', icon: '🔥', what: 'ดาเมจ 0.85 · แรงขึ้นถ้าเกราะแตกหรือติดเป้าอยู่' },
  interrupt: { m: 'mage', mp: 1, raw: 0.25, th: 'ขัดจังหวะ', icon: '⚡', what: 'ดาเมจ 0.25 · ขัดท่าชาร์จ/ฟื้นฟู · Break +1 (+2 ตอนชาร์จ/ฟื้น)' },
  cleave: { m: 'mage', mp: 1, raw: 0.45, br: 1, th: 'ฟาดกวาด', icon: '🌪️', what: 'ดาเมจ 0.45 · กวาดลูกน้อง · Break +1 · แรงขึ้นถ้าเกราะแตกหรือติดเป้าอยู่' },
  mark: { m: 'ranger', mp: 0, raw: 0.15, br: 1, th: 'ติดเป้า', icon: '🎯', what: 'ดาเมจ 0.15 · Break +1 · ท่าดาเมจถัดไป ×1.35' },
  volley: { m: 'ranger', mp: 1, raw: 0.55, th: 'ยิงห่าธนู', icon: '🏹', what: 'ดาเมจ 0.55 · แรงขึ้นถ้าเกราะแตกหรือติดเป้าอยู่' },
  heal: { m: 'healer', mp: 0, raw: 0, th: 'รักษา', icon: '✚', what: 'ความล้า −2 · ลดความล้าที่จะเพิ่มตอนจบอีก 1' },
  focus: { m: 'healer', mp: 1, raw: 0, th: 'รวมพลัง', icon: '✨', what: 'พรุ่งนี้ดาเมจรวม ×1.25' },
}
export const ACTION_IDS = Object.keys(ACTIONS)
const CONSUMERS = new Set(['strike', 'fire', 'volley', 'cleave'])
export const STANCE = {
  guard: { th: 'ตั้งการ์ด', icon: '🛡️', tip: 'ดาเมจเหลือ ×0.78 · แก้ด้วยทุบเกราะ' },
  rage: { th: 'คลั่ง', icon: '😡', tip: 'ไม่ตั้งรับ = ความล้า +1' },
  charge: { th: 'ชาร์จพลัง', icon: '🔮', tip: 'ขัดจังหวะ = ดาเมจ ×1.15 · ไม่ขัด = ความล้า +1' },
  summon: { th: 'เรียกลูกน้อง', icon: '👥', tip: 'ดาเมจ ×0.75 · ฟาดกวาด = ×1.10 · ไม่กวาด = ความล้า +1' },
  recover: { th: 'ฟื้นฟู', icon: '💚', tip: 'ขัดจังหวะได้ Break +2' },
}
export const PROFILES = [
  { id: 'iron', th: 'ผู้พิทักษ์เหล็ก', cyc: ['guard', 'rage', 'charge'], rule: 'ตั้งการ์ดหนากว่าปกติ (×0.68)' },
  { id: 'arcane', th: 'เจ้าแห่งเวท', cyc: ['charge', 'guard', 'rage'], rule: 'ชาร์จที่ไม่ถูกขัด ความล้า +1 เพิ่ม' },
  { id: 'beast', th: 'ราชันย์สัตว์ป่า', cyc: ['rage', 'charge', 'guard'], rule: 'คลั่งโดยไม่ตั้งรับ ความล้า +1 เพิ่ม' },
  { id: 'summoner', th: 'ผู้อัญเชิญ', cyc: ['summon', 'guard', 'charge'], rule: 'เรียกลูกน้อง: ไม่ฟาดกวาดดาเมจลดลง' },
  { id: 'regen', th: 'ผู้ฟื้นคืน', cyc: ['recover', 'rage', 'guard'], rule: 'ไม่ขัดจังหวะ บอสฟื้น 1 HP หลังโดนตี' },
  { id: 'mirror', th: 'ปีศาจกระจก', cyc: ['guard', 'charge', 'rage'], rule: 'ท่าดาเมจที่ใช้เมื่อวาน ดาเมจ ×0.75 (เฟส 3 ×0.65)' },
  { id: 'frost', th: 'ราชินีน้ำแข็ง', cyc: ['charge', 'guard', 'rage'], rule: 'ชาร์จที่ไม่ถูกขัด พรุ่งนี้มานา −1 (ต่ำสุด 2)' },
  { id: 'thunder', th: 'มังกรสายฟ้า', cyc: ['charge', 'rage', 'guard'], rule: 'ชาร์จที่ไม่ถูกขัด ความล้า +1 เพิ่ม · เฟส 3 ตั้งรับไม่ลดความล้าวันชาร์จ' },
  { id: 'hydra', th: 'ไฮดราพิษ', cyc: ['rage', 'recover', 'guard'], rule: 'ไม่รักษา พิษ +1 (สูงสุด 2) · รักษา พิษ −1 · พิษลดดาเมจ 8% ต่อขั้น' },
  { id: 'phantom', th: 'นักฆ่าเงา', cyc: ['guard', 'rage', 'charge'], rule: 'วันที่ตั้งการ์ด ถ้าไม่ใช้ท่าติดเป้า ดาเมจรวม ×0.80' },
  { id: 'time', th: 'ผู้คุมกาลเวลา', cyc: ['charge', 'guard', 'rage'], rule: 'รวมพลังเป็นท่าสุดท้าย พรุ่งนี้ ×1.35 · ถ้าใช้ก่อนจะเสียผล' },
  { id: 'chaos', th: 'จักรพรรดิโกลาหล', cyc: ['rage', 'summon', 'recover'], rule: 'เฟส 2 เปลี่ยนเป็น ตั้งการ์ด/ชาร์จ/คลั่ง · เฟส 3 เรียกลูกน้อง/ฟื้นฟู/ชาร์จ' },
]
export const PROF_BY = Object.fromEntries(PROFILES.map((p) => [p.id, p]))
export const MILESTONES = [{ at: 25, tickets: 2 }, { at: 50, tickets: 2 }, { at: 75, tickets: 3 }, { at: 100, tickets: 3, mats: 10 }]

export const monthOrdinal = (month) => { const [y, m] = month.split('-').map(Number); return y * 12 + (m - 1) }
/** 12 profiles in a seeded order per 12-month cycle: none repeats before the cycle ends */
export const profileOf = (month) => { const o = monthOrdinal(month), cyc = Math.floor(o / 12); return shuffle(PROFILES.map((p) => p.id), `boss:cycle:${cyc}`)[o % 12] }

/** gear numbers from track ranks (a snapshot is stored with each raid) */
export function gearOf(tr = {}) {
  const r = (k) => tr[k] || 0
  return {
    weapon: value(1, 1.3, r('weapon')), cap: 12 + Math.floor((4 * r('weapon')) / 5), armor: value(0.08, 0.048, r('armor')),
    ring: value(0, 20, r('ring')) / 100, mp: Math.floor(value(3, 5, r('necklace'))), crystal: value(1, 1.5, r('crystal')),
    tome: r('tome'),
  }
}
/** daily base (V2 used 5; tuned to 3.2 so a mid-power strategic clear lands in 16–24 raid days — decision log) */
export const BASE_K = 3.2
/**
 * V2 (rv 2): the player picks a mode when the month's raid starts, locked to the end of the month. Standard (default)
 * raises the floor of the power ratio from 0.60 to 0.90; Challenge keeps 0.60. Both use the same boss and seed.
 * Runs started before V2 have no mode and keep 0.60. The ratio is never rounded before multiplying.
 */
export const MODES = { standard: { th: 'มาตรฐาน', floor: 0.9, what: 'ทีมที่พลังต่ำกว่าบอสยังตีได้พอสมควร (ขั้นต่ำ 0.90)' }, challenge: { th: 'ท้าทาย', floor: 0.6, what: 'ตามพลังจริง (ขั้นต่ำ 0.60) · ปราบได้รับตราภาพท้าทาย' } }
export const floorOf = (run) => (run?.mode ? MODES[run.mode]?.floor ?? 0.6 : 0.6)
export const baseOf = (power, bossPower, floor = 0.6) => round1(BASE_K * clamp((power || 1) / Math.max(1, bossPower || 1), floor, 1.6))

export function newRaid({ month, boss, bossPower = 1, profile = null, mode = 'standard' }) {
  const seed = `boss:v3:${month}`
  return { v: 3, rv: 2, mode: MODES[mode] ? mode : 'standard', seed, month, boss, bossPower: Math.max(1, bossPower), profile: profile || profileOf(month), offset: I(0, 2, seed, 'offset') }
}

/**
 * "ลองจัดคิว" (V2 spec ch. 02): a suggested queue from what is visible today only. It fills in order, skips what
 * queueWhy refuses and stops at 3. Each pick carries a short Thai reason. It never sends anything.
 * 1. poison ≥2 or fatigue ≥3 → heal first; 2. charge/recover → interrupt, summon → cleave; 3. then mark, fire,
 * volley, strike, smash. A mark with nothing after it is flagged (the player may still confirm it).
 */
export function suggestQueue(run, st, d, gear) {
  const stance = stanceOf(run, d, phaseOf(st.hp)), out = [], why = []
  const tryAdd = (a, w) => { if (out.length >= AP || out.includes(a)) return; if (queueWhy([...out, a], gear, st)) return; out.push(a); why.push(w) }
  if ((st.poison || 0) >= 2 || (st.fatigue || 0) >= 3) tryAdd('heal', (st.poison || 0) >= 2 ? `พิษ ${st.poison} • รักษาก่อน` : `ความล้า ${st.fatigue} • รักษาก่อน`)
  if (stance === 'charge' || stance === 'recover') tryAdd('interrupt', `บอส${STANCE[stance].th} • ขัดจังหวะ`)
  if (stance === 'summon') tryAdd('cleave', 'บอสเรียกลูกน้อง • ฟาดกวาด')
  for (const a of ['mark', 'fire', 'volley', 'strike', 'smash']) tryAdd(a, a === 'mark' ? 'ติดเป้าก่อน • ท่าที่รับผล ×1.35' : ACTIONS[a].what.split(' · ')[0])
  const mp = mpOf(gear, st), cost = out.reduce((x, a) => x + ACTIONS[a].mp, 0)
  const warn = out.at(-1) === 'mark' ? 'ติดเป้าเป็นท่าสุดท้าย ไม่มีท่าต่อเพื่อใช้เป้า' : ''
  return { list: out, why, mpLeft: mp - cost, warn, stance }
}
/** attacks left this month counting today (a late starter sees the real number; today counts only if unused) */
export function raidsLeft(month, today, usedToday) { const [y, m] = month.split('-').map(Number), days = new Date(Date.UTC(y, m, 0)).getUTCDate(), dnum = Number(today.slice(8, 10)); return days - dnum + (usedToday ? 0 : 1) }
export const phaseOf = (hp) => (hp > 70 ? 1 : hp > 30 ? 2 : 3)
export function cycleOf(run, phase) {
  const p = PROF_BY[run.profile]
  if (run.profile === 'chaos') return phase === 1 ? p.cyc : phase === 2 ? ['guard', 'charge', 'rage'] : ['summon', 'recover', 'charge']
  return p.cyc
}
export const stanceOf = (run, d, phase) => { const c = cycleOf(run, phase); return c[(run.offset + d + phase - 1) % 3] }

export function startState() {
  return { hp: HP, minHp: HP, brk: 0, fatigue: 0, charge: 0, poison: 0, mpPen: 0, lastDmg: [], days: [], paid: [], bestDmg: 0, interrupts: 0, breaks: 0, raids: 0 }
}

/** legality of a queued list of action ids. returns a Thai reason or '' */
export function queueWhy(list, gear, st) {
  if (list.length > AP) return `ทำได้ ${AP} ท่าต่อวัน`
  if (new Set(list).size !== list.length) return 'ใช้ท่าเดิมซ้ำไม่ได้'
  const per = {}; for (const a of list) { if (!ACTIONS[a]) return 'ไม่มีท่านี้'; per[ACTIONS[a].m] = (per[ACTIONS[a].m] || 0) + 1; if (per[ACTIONS[a].m] > 2) return 'สมาชิกคนเดียวใช้ได้ 2 ท่าต่อวัน' }
  const mp = mpOf(gear, st), cost = list.reduce((x, a) => x + ACTIONS[a].mp, 0)
  if (cost > mp) return `มานาไม่พอ (${cost}/${mp})`
  return ''
}
export const mpOf = (gear, st) => Math.max(2, gear.mp - (st.mpPen || 0))

/**
 * resolve one raid day: d = day index of the month, list = ordered action ids, base = frozen base, gear = gear snapshot,
 * mastery = boss mastery rank for this profile (0..3). Returns { st, out } where out is a step-by-step breakdown.
 */
export function raid(run, st0, d, list, base, gear, mastery = 0, sk = 0) {
  const st = { ...st0, days: [...st0.days] }, phase = phaseOf(st.hp), stance = stanceOf(run, d, phase), prof = run.profile
  const steps = []
  let mark = false, armorBroken = false, interrupt = false, cleave = false, smash = false, defend = false, heal = false, focusAt = -1
  let rawSum = 0, gain = 0
  list.forEach((a, i) => {
    const A = ACTIONS[a]; let raw = A.raw, combo = []
    if (gear.tome >= 5 && (a === 'interrupt' || a === 'cleave')) raw += 0.1
    if (raw > 0 && CONSUMERS.has(a)) {
      let used = false
      if (armorBroken) { raw *= 1.25; armorBroken = false; used = true; combo.push('เกราะแตก ×1.25') }
      if (mark) { raw *= 1.35; mark = false; used = true; combo.push('เป้า ×1.35') }
      if (used && gear.ring) { raw *= 1 + gear.ring; combo.push(`แหวน ×${(1 + gear.ring).toFixed(2)}`) }
    }
    if (prof === 'mirror' && raw > 0 && st0.lastDmg.includes(a)) { const m = phase === 3 ? 0.65 : 0.75; raw *= m; combo.push(`กระจก ×${m}`) }
    rawSum += raw
    if (a === 'smash') { smash = true; armorBroken = true; gain += 2 }
    if (a === 'interrupt') { interrupt = true; gain += stance === 'charge' || stance === 'recover' ? 2 : 1 }
    if (a === 'cleave') { cleave = true; gain += 1 }
    if (a === 'mark') { mark = true; gain += 1 }
    if (a === 'defend') defend = true
    if (a === 'heal') heal = true
    if (a === 'focus') focusAt = i
    steps.push({ a, raw: round1(raw * 100) / 100, combo })
  })
  gain *= gear.crystal
  const penaltyCut = [0, 0.02, 0.04, 0.06][clamp(mastery, 0, 3)]
  const lift = (m) => (m < 1 ? Math.min(1, m + penaltyCut) : m)
  let sm = 1
  if (stance === 'guard') sm = Math.min(1, (prof === 'iron' ? 0.68 : 0.78) + (smash ? 0.22 : 0))
  if (stance === 'charge') sm = interrupt ? 1.15 : 1.05
  if (stance === 'summon') sm = cleave ? 1.1 : 0.75
  sm = lift(sm)
  let poisonMult = 1; if (prof === 'hydra' && st.poison) poisonMult = 1 - 0.08 * st.poison
  const phantom = prof === 'phantom' && stance === 'guard' && !list.includes('mark') ? 0.8 : 1
  const thunderP3 = prof === 'thunder' && phase === 3 && stance === 'charge'
  const fatEff = Math.max(0, st.fatigue - (defend && !thunderP3 ? 1 : 0) - (heal ? 2 : 0))
  const fatMult = Math.max(0, 1 - gear.armor * fatEff)
  const exposed = st.brk + gain >= BREAK - 1e-9
  const chargeMult = st.charge || 1
  const skMult = 1 + SKILL_BONUS * clamp(+sk || 0, 0, 1)
  let dmg = base * rawSum * poisonMult * sm * phantom * fatMult * (exposed ? 1.3 : 1) * chargeMult * gear.weapon * skMult
  dmg = round1(Math.min(gear.cap, dmg))
  const before = st.hp
  st.hp = Math.max(0, round1(st.hp - dmg))
  let regen = 0
  if (prof === 'regen' && !interrupt && st.hp > 0) { regen = Math.min(1, HP - st.hp); st.hp = round1(st.hp + regen) }
  st.minHp = Math.min(st.minHp, st.hp)
  // fatigue
  let fg = 0
  if (stance === 'rage' && !defend) fg += 1 + (prof === 'beast' ? 1 : 0) + (phase === 3 ? 1 : 0)
  if (stance === 'charge' && !interrupt) fg += 1 + (prof === 'arcane' || prof === 'thunder' ? 1 : 0)
  if (stance === 'summon' && !cleave) fg += 1
  fg = Math.min(2, fg); if (heal) fg = Math.max(0, fg - 1)
  st.fatigue = clamp(fatEff + fg, 0, 3)
  // break carry
  if (exposed) { st.brk = Math.min(5, round1(st.brk + gain - BREAK)); st.breaks++ } else st.brk = round1(Math.min(BREAK - 0.5, st.brk + gain))
  // next-day effects
  st.charge = 0
  if (focusAt >= 0) st.charge = prof === 'time' ? (focusAt === list.length - 1 ? 1.35 : 0) : 1.25
  st.mpPen = prof === 'frost' && stance === 'charge' && !interrupt ? 1 : 0
  if (prof === 'hydra') st.poison = clamp(st.poison + (heal ? -1 : 1), 0, 2)
  st.lastDmg = list.filter((a) => ACTIONS[a].raw > 0)
  if (interrupt && (stance === 'charge' || stance === 'recover')) st.interrupts++
  st.bestDmg = Math.max(st.bestDmg, dmg); st.raids++
  const out = { sk: clamp(+sk || 0, 0, 1), skMult: Math.round(skMult * 100) / 100, d, phase, stance, list, steps, rawSum: round1(rawSum * 100) / 100, sm: round1(sm * 100) / 100, fatMult: round1(fatMult * 100) / 100, exposed, chargeMult, poisonMult, phantom, weapon: gear.weapon, base, dmg, before, hp: st.hp, regen, fatigue: st.fatigue, brk: st.brk, gain: round1(gain * 10) / 10 }
  st.days.push(out)
  return { st, out }
}
/* ---------- one fight a day in Brawl (28 Dec 2026, ONE_GAME_PLAN.md) ----------
 * q = how the fight went (0…1, gradeRun). The damage to the month's HP keeps the base, the weapon track, the floors and the cap. */
export const FIGHT = { lo: 0.75, hi: 1.75, team: 0.3 }
export const fightDmg = (x) => { const g = gearOf(x.tr); return round1(Math.min(g.cap, x.base * g.weapon * (FIGHT.lo + FIGHT.hi * clamp(+x.q || 0, 0, 1)) * (1 + 0.02 * clamp(x.mr || 0, 0, 3)))) }
export function fight(run, st0, x) {
  const dmg = fightDmg(x), before = st0.hp, hp = Math.max(0, round1(before - dmg)), out = { d: x.d, fight: true, q: x.q, team: !!x.team, dmg: round1(before - hp), before, hp, phase: phaseOf(before) }
  return { st: { ...st0, hp, minHp: Math.min(st0.minHp, hp), raids: st0.raids + 1, bestDmg: Math.max(st0.bestDmg, dmg), days: [...st0.days, out] }, out }
}
/** how each boss of the month fights: his nature in one line, a trait of the ring (brawl.js TRAIT) and a law; the thirds of his HP make him harder */
export const NATURE = {
  iron: { say: 'เกราะหนา ตั้งการ์ดทุกครั้งที่ลุกขึ้น', trait: 'shell', law: { guard: 0.1 } }, arcane: { say: 'ซ่อนท่าไว้ แล้วเปลี่ยนใจกลางทาง', trait: 'riddle', law: { feint: 0.1 } }, beast: { say: 'ออกท่าต่อเนื่องยาว ตีแรง', trait: 'blaze', law: {} },
  summoner: { say: 'ร่างเลือนราง ชอบหลอก', trait: 'shade', law: {} }, regen: { say: 'ฟื้นพลังทุกครั้งที่ได้พัก อย่าหยุดตี', trait: 'regrow', law: {} }, mirror: { say: 'หลอกเปลี่ยนท่าบ่อย', trait: 'riddle', law: { feint: 0.14 } },
  frost: { say: 'หนาวจัด แรงของเราฟื้นช้า', trait: 'chill', law: {} }, thunder: { say: 'ออกท่าไวกว่าปกติ', trait: 'blaze', law: { tell: 0.94 } }, hydra: { say: 'โดนแล้วติดพิษ', trait: 'venom', law: {} },
  phantom: { say: 'เลือนราง และออกท่าไว', trait: 'shade', law: { tell: 0.95 } }, time: { say: 'ท่าช้าลงแต่ยาวมาก', trait: 'riddle', law: { tell: 1.1, str: 2 } }, chaos: { say: 'เปลี่ยนนิสัยทุกครั้งที่ HP ลดไปหนึ่งส่วนสาม', trait: 'soft', law: {} },
}
const CHAOS = ['venom', 'shell', 'blaze']
export const natureOf = (run, st) => { const n = NATURE[run.profile] || NATURE.iron; return run.profile === 'chaos' ? { ...n, trait: CHAOS[phaseOf(st.hp) - 1] } : n }
/** what the upgrades do in the ring (the weapon counts in the damage to the month's HP) */
export function ringGear(tr = {}) { const r = (k) => tr[k] || 0; return { hurt: 0.04 * r('armor'), fill: 0.05 * r('ring'), meter: 8 * r('necklace'), wear: 0.08 * r('crystal'), tell: 0.02 * r('tome') } }
/** a day without a raid: fatigue falls by 1; charge, break and poison stay; a frost penalty expires */
export const restDay = (st) => ({ ...st, fatigue: Math.max(0, st.fatigue - 1), mpPen: 0, lastDmg: [] })

/** replay the month: actions [{ d, list, base, tr }] in day order; today = day index of the month */
export function state(run, actions = [], today = 0, mastery = 0) {
  let st = startState()
  const by = new Map(actions.map((a) => [a.d, a]))
  for (let d = 0; d <= today && st.hp > 0; d++) {
    const a = by.get(d)
    if (a?.a === 'fight') st = fight(run, st, a).st
    else if (a) st = raid(run, st, d, a.list, a.base, gearOf(a.tr), a.mr ?? mastery, a.sk || 0).st
    else if (d < today) st = restDay(st)
  }
  return st
}
export const pctOf = (st) => Math.floor(100 - st.minHp + 1e-9)
/** milestones reached and not yet paid */
export const dueOf = (st, paid = []) => MILESTONES.filter((m) => pctOf(st) >= m.at && !paid.includes(m.at))
/** what tomorrow / each phase will show, by tome rank (§5: r3 tomorrow, r5 all phases) */
export function forecast(run, d, st, tome = 0) {
  const ph = phaseOf(st.hp), out = { today: stanceOf(run, d, ph) }
  if (tome >= 3) out.tomorrow = stanceOf(run, d + 1, ph)
  if (tome >= 5) out.phases = [1, 2, 3].map((p) => cycleOf(run, p))
  return out
}
export const masteryRank = (n) => contentRank(n)
