/**
 * Economy V2 step 2 (owner approved 7 Dec 2026; prices = GPT's latest candidates, simulated in tests/check-services.mjs):
 * cheap town services that give a use for FIAT without printing power.
 * - โรงฝึก (training hall): one subject for the whole party, 7 Bangkok days, basic 150 / advanced 300 FIAT
 * - ห้องคัดลอกคัมภีร์ (scribe): page and ink from FIAT + common materials, limited per week (skill rank bottleneck)
 * - คณะสำรวจ (expedition): 300 FIAT, after 7 days 20 of one common material from an open map
 * - งานฉลอง / เทศกาลเมือง: town happiness +10 for 7 days (500) / +15 for 30 days (3,000); they do not stack (the bigger counts)
 * Everything new from Economy V2 shares ONE cap (V2_CAP), so stacking services, mastery, runes or training can never
 * exceed it. Card, equipment and gold-shard drop rates are never touched.
 */
import { addDaysISO, todayBkk } from './bkkDate'

export const V2_CAP = { power: 15, win: 5, kind: 5, xp: 15, mana: 6, stamina: 5, mat: 10, rare: 5, proc: 10, free: 3 }

export const TRAIN_DAYS = 7
export const TRAIN_PRICE = { basic: 150, adv: 300 }
export const TRAIN = {
  str: { name: 'ฝึกพละกำลัง (STR)', key: 'power', v: [3, 4.5], text: (x) => `พลังทีม +${x}%` },
  vit: { name: 'ฝึกความอึด (VIT)', key: 'win', v: [2, 3], text: (x) => `โอกาสชนะ +${x} แต้ม` },
  int: { name: 'ฝึกเวทมนตร์ (INT)', key: 'proc', v: [3, 4.5], text: (x) => `โอกาสสกิลทำงาน +${x}%` },
  dex: { name: 'ฝึกความว่องไว (DEX)', key: 'fast', v: [3, 4.5], text: (x) => `ชนะมอนสเตอร์สายเร็ว (SPD 4–5) +${x} แต้ม` },
  luk: { name: 'ฝึกโชค (LUK)', key: 'mat', v: [3, 4.5], text: (x) => `ดรอปวัสดุทั่วไป +${x}%` },
  wis: { name: 'ฝึกสมาธิ (WIS)', key: 'mana', v: [2, 3], text: (x) => `มานา +${x}/วัน` },
}
export const trainActive = (farm = {}, today = todayBkk()) => (farm.train && farm.train.until >= today && TRAIN[farm.train.stat] ? farm.train : null)

export const SCRIBE = [
  { id: 'page', name: 'หน้าคัมภีร์', fiat: 100, need: { fiber: 4, wood: 3, cloth: 3, ink: 1 }, week: 4 },
  { id: 'ink', name: 'หมึกเวท', fiat: 200, need: { herb: 5, dye: 3 }, week: 6 },
]
export const scribeLeft = (farm = {}, id, week) => { const r = SCRIBE.find((x) => x.id === id); const s = farm.scribe?.week === week ? farm.scribe.n || {} : {}; return r ? Math.max(0, r.week - (s[id] || 0)) : 0 }

export const EXPEDITION = { fiat: 300, days: 7, qty: 20 }
/** materials an expedition can bring back: the common and uncommon ones of an open map (never crystal, ink, page, stars, shards) */
export const EXPEDITION_MATS = ['herb', 'fruit', 'wood', 'fiber', 'stone', 'hide', 'feather', 'iron', 'cloth', 'dye']
export const expeditionReady = (farm = {}, today = todayBkk()) => !!farm.expedition && farm.expedition.back <= today

export const EVENTS = {
  party: { name: 'งานฉลองเมือง', fiat: 500, happy: 10, days: 7 },
  festival: { name: 'เทศกาลเมือง', fiat: 3000, happy: 15, days: 30 },
}
/** town happiness from a running celebration (the bigger one counts, they never stack) */
export function eventHappy(town = {}, today = todayBkk()) {
  let best = null
  for (const [k, e] of Object.entries(town.events || {})) if (e && e.until >= today && EVENTS[k] && (!best || EVENTS[k].happy > best.happy)) best = { ...EVENTS[k], id: k, until: e.until }
  return best
}

/** Economy V2 bonuses that reach the fight, each clamped to its share of V2_CAP (sources add up first, then the cap) */
export function econFx(farm = {}, today = todayBkk()) {
  const raw = { power: 0, win: 0, fast: 0, proc: 0, mat: 0, mana: 0 }
  const t = trainActive(farm, today)
  if (t) raw[TRAIN[t.stat].key] += TRAIN[t.stat].v[t.adv ? 1 : 0]
  return {
    econPower: Math.min(V2_CAP.power, raw.power), econWin: Math.min(V2_CAP.win, raw.win), econFast: Math.min(V2_CAP.kind, raw.fast),
    econProc: Math.min(V2_CAP.proc, raw.proc), econMat: Math.min(V2_CAP.mat, raw.mat), econMana: Math.floor(Math.min(V2_CAP.mana, raw.mana)), econRaw: raw,
  }
}
export { addDaysISO }
