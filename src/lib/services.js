/**
 * Economy V2 step 2 (owner approved 7 Dec 2026; prices = GPT's latest candidates, simulated in tests/check-services.mjs):
 * cheap town services that give a use for FIAT without printing power.
 * - โรงฝึก (training hall): one subject for the whole party, 7 Bangkok days, basic 150 / advanced 300 FIAT
 * - ห้องคัดลอกคัมภีร์ (scribe): page and ink from FIAT + common materials, limited per week (skill rank bottleneck)
 * - คณะสำรวจ (expedition): 300 FIAT, after 7 days 20 of one common material from an open map; letters and keepsakes in expedition.js
 * - งานฉลอง / เทศกาลเมือง: town happiness +10 for 7 days (500) / +15 for 30 days (3,000); they do not stack (the bigger counts)
 * Everything new from Economy V2 shares ONE cap (V2_CAP), so stacking services, mastery, runes or training can never
 * exceed it. Card, equipment and gold-shard drop rates are never touched.
 */
import { addDaysISO, todayBkk } from './bkkDate'
import { progressionRaw } from './mastery'
import { researchFx } from './research'
import { drillRaw } from './drill'
import { benchRaw } from './bench'
import { walkRaw } from './walk/craft'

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

/**
 * Economy V2 bonuses that reach the fight: training + skill mastery + academy (mastery.js) + runes, shadow and pet training (drill.js), summed per channel and then
 * clamped to V2_CAP. Kind channels (fast, tough, magic, boss) and research points share the "by kind" cap per monster
 * (power.winParts). joined = member ids in the party (for academy courses that need them).
 */
export function econFx(farm = {}, today = todayBkk(), joined = [], pet = null, extra = {}) {
  const raw = { power: 0, win: 0, fast: 0, tough: 0, magic: 0, boss: 0, proc: 0, mat: 0, rare: 0, mana: 0, xp: 0, stamina: 0, free: 0 }
  const t = trainActive(farm, today)
  if (t) raw[TRAIN[t.stat].key] += TRAIN[t.stat].v[t.adv ? 1 : 0]
  for (const [k, v] of Object.entries(progressionRaw(farm, joined))) raw[k] = (raw[k] || 0) + v
  for (const [k, v] of Object.entries(drillRaw(farm, joined, pet))) raw[k] = (raw[k] || 0) + v // runes, shadow and pet training (drill.js)
  for (const [k, v] of Object.entries(benchRaw(farm, today))) raw[k] = (raw[k] || 0) + v // potion, weapon, stars of the games, statues (bench.js)
  for (const [k, v] of Object.entries(walkRaw(farm))) raw[k] = (raw[k] || 0) + v // banner or feast of the town's makers (walk/craft.js)
  for (const [k, v] of Object.entries(extra || {})) raw[k] = (raw[k] || 0) + v // town projects (legacy.projectRaw)
  const kind = (v) => Math.min(V2_CAP.kind, v)
  return {
    econPower: Math.min(V2_CAP.power, raw.power), econWin: Math.min(V2_CAP.win, raw.win),
    econFast: kind(raw.fast), econTough: kind(raw.tough), econMagic: kind(raw.magic), econBoss: kind(raw.boss),
    econProc: Math.min(V2_CAP.proc, raw.proc), econMat: Math.min(V2_CAP.mat, raw.mat), econRare: Math.min(V2_CAP.rare, raw.rare),
    econMana: Math.floor(Math.min(V2_CAP.mana, raw.mana)),
    econXp: Math.min(V2_CAP.xp, raw.xp), econStamina: Math.floor(Math.min(V2_CAP.stamina, raw.stamina)), econFree: Math.min(V2_CAP.free, raw.free), research: researchFx(farm), econRaw: raw,
  }
}
export { addDaysISO }

/**
 * NPC services (GPT addendum §12, owner 7 Dec 2026): a hired NPC at level 3 / 5 makes one town service cheaper (FIAT only,
 * never shards or materials). Each discount applies to its own service only, so they never stack past 10%.
 * The fisher makes cooking fish into camp supplies cheaper (fishing.js, 8 Dec 2026).
 */
export const NPC_SERVICE = {
  guard: { what: 'คณะสำรวจ', pct: [5, 10] },
  bard: { what: 'งานฉลอง/เทศกาล', pct: [5, 10] },
  smith: { what: 'สลักรูน', pct: [5, 10] },
  banker: { what: 'โครงการเมือง', pct: [3, 5] },
  baker: { what: 'อาหารแคมป์ (พลังจากอาหาร)', pct: [10, 20], boost: true },
  fisher: { what: 'ทำเสบียงแคมป์จากปลา', pct: [5, 10] },
}
/** discount % (or boost % for the baker) from an NPC at its level; 0 when below level 3 or not hired */
export function npcService(id, town) {
  const S = NPC_SERVICE[id]; if (!S || !town?.npcs?.includes?.(id)) return 0
  const lv = town.npcLv?.(id) || 1
  return lv >= 5 ? S.pct[1] : lv >= 3 ? S.pct[0] : 0
}
export const withNpc = (fiat, id, town) => Math.round(fiat * (1 - npcService(id, town) / 100))
/** first town festival ever hosted gives a keepsake (looks only) */
export const FESTIVAL_KEEPSAKE = { id: 'festival_flag', name: 'ธงเทศกาลแรกของเมือง', icon: '🎏' }
