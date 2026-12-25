/**
 * Adventure Guild V3 (spec §10 + appendix §8). Pure: no React, no store, no Math.random.
 * 7 contract types × 6 environments = 42 templates; 6 hazards × 6 environments = 36 event templates with
 * safe / fast / kit choices. Missions run on real time (startAt + days); an unanswered event takes the safe default
 * when its window closes. Objective meter 0–3 (start 1): an answer that serves the contract's goal adds 1; success needs
 * meter ≥2 and the final seeded roll. Nothing pays before the planned end; claim is once.
 */
import { hash, clamp } from './core'
import { value } from './progress'

export const DAY = 86400000
export const U = (s) => hash(s) / 4294967296
export const PAID_SLOTS = 3, TRADE_MAX = 30
export const ENVS = {
  forest: { th: 'ป่า', bg: 'map_forest', mat: 'wood', terr: ['scent', 'narrow', 'gap'] },
  mountain: { th: 'ภูเขา', bg: 'map_meadow', mat: 'stone', terr: ['cliff', 'rock', 'gap'] },
  swamp: { th: 'หนองน้ำ', bg: 'map_swamp', mat: 'herb', terr: ['water', 'scent', 'dark'] },
  desert: { th: 'ทะเลทราย', bg: 'map_desert', mat: 'fiber', terr: ['rock', 'narrow', 'scent'] },
  snow: { th: 'หิมะ', bg: 'map_snow', mat: 'hide', terr: ['ice', 'cliff', 'water'] },
  ruins: { th: 'ซากวิหาร', bg: 'map_core', mat: 'dye', terr: ['dark', 'narrow', 'rock'] },
}
export const ENV_IDS = Object.keys(ENVS)
export const SUBTYPES = {
  scout: { th: 'สำรวจเส้นทาง', kind: 'forage', icon: '🧭', goal: 'ผ่านจุดสำรวจอย่างน้อย 2 จุด (ตอบเหตุการณ์เอง)', pool: ['route', 'weather', 'monster', 'find'] },
  gather: { th: 'เก็บวัตถุดิบ', kind: 'forage', icon: '🧺', goal: 'เก็บวัสดุให้มาก: เลือกเก็บเพิ่มหรือใช้อุปกรณ์', pool: ['find', 'weather', 'route', 'lost'] },
  search: { th: 'ค้นหาของหายาก', kind: 'forage', icon: '🔍', goal: 'ต้องได้เบาะแสจากชาวบ้านหรือของตกหล่น', pool: ['npc', 'find', 'route', 'lost'] },
  escort: { th: 'คุ้มกันสินค้า', kind: 'caravan', icon: '🛡️', goal: 'รักษาสภาพสินค้า: เลือกทางปลอดภัยหรือใช้อุปกรณ์', pool: ['monster', 'lost', 'weather', 'npc'] },
  rescue: { th: 'ช่วยเหลือผู้ประสบภัย', kind: 'caravan', icon: '⛑️', goal: 'ต้องไปให้ทัน: เลือกเร่งหรือใช้อุปกรณ์', pool: ['npc', 'weather', 'route', 'monster'] },
  investigate: { th: 'สืบสวน', kind: 'caravan', icon: '🕵️', goal: 'เก็บหลักฐานจากชาวบ้าน ของตกหล่น หรือเส้นทาง', pool: ['npc', 'lost', 'monster', 'route'] },
  delivery: { th: 'ขนส่งสินค้าขาย', kind: 'trade', icon: '🛒', goal: 'ส่งสินค้าให้ได้กำไร: ป้องกันสัตว์ร้ายและของหาย แล้วเร่งเมื่ออากาศหรือตลาดเป็นใจ', pool: ['lost', 'weather', 'monster', 'npc'] },
}
export const SUB_IDS = Object.keys(SUBTYPES)
export const PLANS = {
  forage: { safe: { days: [1, 2], fail: 0.05, mats: 6, tk: 0, rare: 0 }, bal: { days: [3, 3], fail: 0.15, mats: 14, tk: 2, rare: 0.05 }, risk: { days: [4, 5], fail: 0.3, mats: 26, tk: 3, rare: 0.15 } },
  caravan: { safe: { days: [3, 3], fail: 0.08, mats: 10, tk: 1, rare: 0.05 }, bal: { days: [4, 4], fail: 0.18, mats: 18, tk: 2, rare: 0.12 }, risk: { days: [4, 5], fail: 0.32, mats: 30, tk: 4, rare: 0.25 } },
  trade: { safe: { days: [2, 2], fail: 0.05, mult: 1.1, tk: 0 }, bal: { days: [3, 3], fail: 0.15, mult: 1.25, tk: 1 }, risk: { days: [4, 5], fail: 0.3, mult: 1.45, tk: 2 } },
}
export const PLAN_TH = { safe: '🟢 ระวัง', bal: '🟡 สมดุล', risk: '🔴 เสี่ยง' }
export const KITS = { map: { th: 'แผนที่', icon: '🗺️' }, rope: { th: 'เชือก', icon: '🪢' }, ration: { th: 'เสบียง', icon: '🥖' }, medicine: { th: 'ยา', icon: '💊' }, guard: { th: 'ชุดป้องกัน', icon: '🛡️' }, repair: { th: 'ชุดซ่อม', icon: '🔧' } }
export const HAZARDS = {
  weather: { th: 'สภาพอากาศ', icon: '🌧️', kit: 'ration' },
  route: { th: 'ทางขาด', icon: '🪨', kit: 'repair' },
  monster: { th: 'สัตว์ร้าย', icon: '🐺', kit: 'guard' },
  lost: { th: 'ของตกหล่น', icon: '📦', kit: 'map' },
  find: { th: 'พบแหล่งวัสดุ', icon: '✨', kit: 'rope' },
  npc: { th: 'พบชาวบ้าน', icon: '🧑', kit: 'medicine' },
}
/** 36 event templates: the flavour of each hazard in each environment */
export const EVENT_TXT = {
  weather: { forest: 'ฝนกระหน่ำใต้ร่มไม้', mountain: 'ลมกรรโชกบนสันเขา', swamp: 'หมอกพิษลอยต่ำ', desert: 'พายุทรายตั้งเค้า', snow: 'หิมะถล่มตลอดคืน', ruins: 'ฝุ่นคลุ้งจากเพดานร้าว' },
  route: { forest: 'ต้นไม้ล้มขวางทาง', mountain: 'สะพานเชือกขาด', swamp: 'ทางเดินไม้จมน้ำ', desert: 'เนินทรายเคลื่อนปิดทาง', snow: 'ธารน้ำแข็งแตก', ruins: 'บันไดหินพังลง' },
  monster: { forest: 'ฝูงหมาป่าเดินตาม', mountain: 'นกยักษ์วนเหนือหัว', swamp: 'จระเข้ซุ่มริมน้ำ', desert: 'แมงป่องยักษ์ออกล่า', snow: 'หมีขาวหิวโหย', ruins: 'ค้างคาวฝูงใหญ่ตื่น' },
  lost: { forest: 'ห่อเสบียงหล่นในพุ่มไม้', mountain: 'ล่อหนีพร้อมสัมภาระ', swamp: 'ถุงของจมโคลน', desert: 'ร่องรอยคาราวานเก่า', snow: 'ลังไม้ฝังใต้หิมะ', ruins: 'หีบเก่าใต้ซากหิน' },
  find: { forest: 'ดงไม้เนื้อดี', mountain: 'สายแร่โผล่ผนังผา', swamp: 'สมุนไพรหายากริมหนอง', desert: 'ต้นป่านทะเลทราย', snow: 'ซากสัตว์หนังหนา', ruins: 'ผงสีโบราณในโถ' },
  npc: { forest: 'พรานหลงทางขอความช่วยเหลือ', mountain: 'คนเลี้ยงแพะบาดเจ็บ', swamp: 'หมอยาประจำหนอง', desert: 'พ่อค้าเร่ขาดน้ำ', snow: 'นักปีนเขาติดพายุ', ruins: 'นักโบราณคดีถือแผนที่' },
}
/** option effects (spec §10): safe fail −.05 delay +.5 · fast fail +.10 delay −.5 · kit fail −.10 (matching kit, used up). Resource find: safe 0, fast m×1.15, kit m×1.10 */
export function optionFx(hazard, opt) {
  if (hazard === 'find') return opt === 'fast' ? { m: 1.15 } : opt === 'kit' ? { m: 1.1 } : {}
  return opt === 'safe' ? { f: -0.05, d: 0.5 } : opt === 'fast' ? { f: 0.1, d: -0.5 } : opt === 'kit' ? { f: -0.1 } : {}
}
/** does this answer serve the contract's goal? (+1 on the objective meter) */
export function serves(sub, hazard, opt, byPlayer) {
  if (sub === 'scout') return byPlayer
  if (sub === 'gather') return opt === 'kit' || (hazard === 'find' && opt === 'fast')
  if (sub === 'search') return (hazard === 'npc' || hazard === 'lost') && opt !== 'fast'
  if (sub === 'escort') return opt === 'safe' || opt === 'kit'
  if (sub === 'rescue') return opt === 'fast' || opt === 'kit'
  if (sub === 'investigate') return (hazard === 'npc' || hazard === 'lost' || hazard === 'route') && opt !== 'fast'
  if (sub === 'delivery') return ((hazard === 'monster' || hazard === 'lost') && opt !== 'fast') || ((hazard === 'weather' || hazard === 'npc') && opt === 'fast')
  return false
}

export const servesAny = (sub, hazard) => ['safe', 'fast'].some((o) => serves(sub, hazard, o, true))

/* ---------------- contracts of the day ---------------- */
export const envOf = (day, sub) => ENV_IDS[hash(`board:env:${day}:${sub}`) % ENV_IDS.length]
export const contractsOf = (day) => SUB_IDS.map((sub) => ({ id: `${day}:${sub}`, day, sub, env: envOf(day, sub), terr: ENVS[envOf(day, sub)].terr[hash(`board:terr:${day}:${sub}`) % 3] }))
/** numbers from tracks */
export function paramsOf(tr = {}) {
  const r = (k) => tr[k] || 0
  return {
    slots: r('capacity') >= 5 ? 5 : r('capacity') >= 3 ? 4 : 3, kits: r('kit') >= 5 ? 3 : r('kit') >= 3 ? 2 : 1,
    safety: value(0, 0.12, r('safety')), speed: value(1, 0.75, r('speed')), yield: value(1, 1.2, r('yield')),
    emerg: r('rescue') >= 5 ? 2 : r('rescue') >= 3 ? 1 : 0,
  }
}
/** base days (V2 startDays: seeded inside the plan's range; forage fit −1, floor 1) */
export function baseDaysOf(kind, plan, id, fit) {
  const [a, b] = PLANS[kind][plan].days, d = a + (hash(`${id}:days`) % (b - a + 1))
  return Math.max(1, d - (kind === 'forage' && fit ? 1 : 0))
}
/**
 * a new mission record: c = contract, plan, agent { who, fit, mastery }, kits [ids], cargo { k, n, price } (trade),
 * training = progress-only slot, tr = tracks, startAt (ms), ordinal.
 */
export function newMission({ c, plan, agent = {}, kits = [], cargo = null, training = false, tr = {}, startAt, ordinal = 0, rv = 2, q = 0 }) {
  const S = SUBTYPES[c.sub], id = `${c.id}:${ordinal}`, P = paramsOf(tr)
  const base = baseDaysOf(S.kind, plan, id, !!agent.fit)
  const events = Array.from({ length: Math.max(0, base - 1) }, (_, i) => { const pool = S.pool; let h = pool[hash(`${id}:ev${i + 1}`) % pool.length]; return { k: i + 1, hazard: h } })
  for (let i = 1; i < events.length; i++) if (events[i].hazard === events[i - 1].hazard) { const pool = S.pool; events[i].hazard = pool[(pool.indexOf(events[i].hazard) + 1) % pool.length] }
  // every contract with events gets at least one event its goal can be met on without a kit
  // V2 (rv 2): fix the LAST event to the first hazard in the table that has a goal-serving answer (no re-roll)
  if (rv >= 2 && events.length && !events.some((e) => servesAny(c.sub, e.hazard))) { const L = events.length - 1; events[L].hazard = S.pool.find((h) => servesAny(c.sub, h) && (L === 0 || h !== events[L - 1].hazard)) || S.pool.find((h) => servesAny(c.sub, h)) }
  if (events.length && !events.some((e) => servesAny(c.sub, e.hazard))) events[0].hazard = S.pool.find((h) => servesAny(c.sub, h) && (events.length < 2 || h !== events[1].hazard)) || S.pool.find((h) => servesAny(c.sub, h))
  return { v: 3, rv, id, sub: c.sub, env: c.env, terr: c.terr, kind: S.kind, plan, who: agent.who || null, fit: !!agent.fit, mastery: agent.mastery || 0, kits: [...kits], cargo, training: !!training, startAt, base, speed: P.speed, safety: P.safety, yieldM: P.yield, emergMax: P.emerg, events, answers: {}, emerg: 0, ...(q ? { q } : {}) }
}
const evAt = (ms, k) => ms.startAt + k * DAY * ms.speed
/** event k is open from its time until the next event's time (the last one until the unshifted end) */
export function eventWindow(ms, k) { const nx = ms.events.find((e) => e.k === k + 1); return [evAt(ms, k), nx ? evAt(ms, k + 1) : ms.startAt + ms.base * DAY * ms.speed] }
/** every event's answer: the player's, or the safe default (an open event that is never answered takes it when its window closes) */
export const allAnswers = (ms) => Object.fromEntries(ms.events.map((e) => [e.k, ms.answers[e.k] ? { ...ms.answers[e.k], by: true } : { opt: 'safe', by: false }]))
function sums(ms, ans) {
  let m = 1, f = 0, d = 0, meter = ms.events.length ? 1 : 2
  const usedKits = []
  for (const e of ms.events) { const a = ans[e.k]; if (!a) continue; const x = optionFx(e.hazard, a.opt); m *= x.m || 1; f += x.f || 0; d += x.d || 0; if (a.opt === 'kit') usedKits.push(HAZARDS[e.hazard].kit); if (serves(ms.sub, e.hazard, a.opt, a.by)) meter++ }
  return { m, f, d, meter: Math.min(3, meter), usedKits }
}
/** planned end from the answers given and the default for the rest (the ETA the UI shows; never the hidden roll) */
export function plannedEnd(ms) {
  const s = sums(ms, allAnswers(ms))
  const eff = clamp(ms.base + s.d, Math.max(1, ms.base - 1), ms.base + 1)
  const lastAns = Math.max(0, ...Object.keys(ms.answers || {}).map((k) => evAt(ms, Number(k)) + 0.5 * DAY - ms.startAt))
  return ms.startAt + Math.max(eff * DAY * ms.speed, lastAns)
}
/** legal answers to event k now: [{ opt, fx, serves, kit? }] */
export function optionsOf(ms, k, now) {
  const e = ms.events.find((x) => x.k === k); if (!e || ms.answers[k]) return []
  const [a, b] = eventWindow(ms, k); if (now < a || now >= b) return []
  const used = sums(ms, Object.fromEntries(Object.entries(ms.answers).map(([k, a]) => [k, { ...a, by: true }]))).usedKits, kit = HAZARDS[e.hazard].kit, haveKit = ms.kits.includes(kit) && !used.includes(kit)
  return ['safe', 'fast', ...(haveKit ? ['kit'] : [])].map((opt) => ({ opt, fx: optionFx(e.hazard, opt), serves: serves(ms.sub, e.hazard, opt, true), kit: opt === 'kit' ? kit : null }))
}
export const openEvent = (ms, now) => ms.events.find((e) => !ms.answers[e.k] && now >= eventWindow(ms, e.k)[0] && now < eventWindow(ms, e.k)[1])
/** final result (only meaningful once now ≥ plannedEnd) */
/** a well-driven departure (arcade/caravan.js) makes the trip safer: up to −6% risk */
export const DRIVE_SAFE = 0.06
export function resultOf(ms, now = Infinity) {
  const P = PLANS[ms.kind][ms.plan], s = sums(ms, allAnswers(ms))
  const fitFail = ms.fit ? (ms.kind === 'forage' ? -0.12 : ms.kind === 'caravan' ? -0.1 : 0) : 0
  const mast = ms.fit ? [0, 0.02, 0.04, 0.06][clamp(ms.mastery || 0, 0, 3)] : 0
  const fail = clamp(P.fail + fitFail + s.f - ms.safety - mast - DRIVE_SAFE * (ms.q || 0) - 0.05 * (ms.emerg || 0), 0.02, 0.65)
  const m = clamp(s.m, 0.7, ms.kind === 'trade' ? 1.1 : 1.3)
  const rolledFail = U(`${ms.id}:fail`) < fail, goalOk = s.meter >= 2, ok = goalOk && !rolledFail
  const luck = 0.7 + 0.6 * U(`${ms.id}:luck`)
  const end = plannedEnd(ms) + (rolledFail ? DAY : 0)
  const out = { ok, fail, failRoll: rolledFail, goalOk, meter: s.meter, m, luck, end, items: {}, tickets: 0, fiat: 0, returned: 0, rare: 0 }
  if (ms.training) return out // progress only
  if (ms.kind === 'trade') {
    if (ok) out.fiat = Math.floor(ms.cargo.price * ms.cargo.n * P.mult * m)
    else out.returned = Math.floor(ms.cargo.n / 2)
    out.tickets = ok ? clamp(P.tk, 0, 4) : 0
    return out
  }
  const mat = ENVS[ms.env].mat, base = P.mats * m * luck * ms.yieldM
  out.items[mat] = ok ? Math.floor(base) : Math.max(1, Math.floor(base * 0.4))
  if (ok && U(`${ms.id}:rare`) < clamp(P.rare, 0, 0.3)) { out.items.mcrystal = 1; out.rare = 1 }
  out.tickets = ok ? clamp(P.tk, 0, 4) : 0
  return out
}
export const isBack = (ms, now) => now >= resultOf(ms, now).end
export const progressOf = (ms, now) => clamp((now - ms.startAt) / (plannedEnd(ms) - ms.startAt), 0, 1)
