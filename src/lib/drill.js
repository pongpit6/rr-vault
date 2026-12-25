/**
 * Economy V2 step 3b (owner approved 7 Dec 2026): runes on equipment, shadow training, pet training.
 * All of it is raw input to services.econFx, so it shares the ONE V2_CAP with training hall, mastery and academy.
 * Drop rates (cards, glow, equipment, rarity, gold shards) are never touched.
 *
 * Runes: an Epic item has 1 socket, Legend 2, Immortal 3. Opening socket n costs RUNE_OPEN[n] (FIAT + equipment shards)
 * and sets a rune kind; re-carving a socket to another kind costs RUNE_RECARVE. Only worn items of members in the party count.
 * Selling or salvaging the item loses its runes.
 * Shadow training: tier I/II/III costs SHADOW_TRAIN[t].fiat and needs that shadow to have fought SHADOW_TRAIN[t].fights
 * battles while fielded (farm.shadowFights). Only the first SHADOW_TRAIN_ACTIVE trained shadows in the field count.
 * Pet training: tier I/II/III costs PET_TRAIN[t] FIAT, counts while that pet walks with the party.
 */
import { SHADOW_BY_ID } from './farm'
import { RARITY } from './equip'

/** channel values per rune socket / per training tier (index = tier - 1) */
export const DRILL_V = {
  power: { name: 'พลังทีม', unit: '%', rune: 1, tier: [1, 2, 3] },
  win: { name: 'โอกาสชนะ', unit: ' แต้ม', rune: 0.5, tier: [0.5, 1, 1.5] },
  mat: { name: 'ดรอปวัสดุ', unit: '%', rune: 1, tier: [1, 2, 3] },
  rare: { name: 'ของหายาก', unit: '%', rune: 0.5, tier: [0.5, 1, 1.5] },
  mana: { name: 'มานา', unit: '/วัน', rune: 1, tier: [1, 1, 2] },
  proc: { name: 'สกิลทำงาน', unit: '%', rune: 1, tier: [1, 2, 3] },
  xp: { name: 'EXP ล่า', unit: '%', rune: 2, tier: [2, 4, 6] },
  stamina: { name: 'พลังกาย', unit: '/วัน', rune: 0, tier: [1, 1, 2] },
  free: { name: 'ฟันฟรี', unit: '%', rune: 0, tier: [0.5, 1, 1.5] },
  boss: { name: 'ชนะหัวหน้า', unit: ' แต้ม', rune: 0, tier: [1, 2, 3] },
}
export const RUNE_KINDS = Object.keys(DRILL_V).filter((k) => DRILL_V[k].rune > 0)
export const runeText = (k) => `${DRILL_V[k].name} +${DRILL_V[k].rune}${DRILL_V[k].unit}`
export const tierText = (k, t) => `${DRILL_V[k].name} +${DRILL_V[k].tier[t - 1]}${DRILL_V[k].unit}`

/* ---- runes ---- */
export const RUNE_SOCKETS = [0, 0, 1, 2, 3] // by rarity index: common, rare, epic, legend, immortal
export const RUNE_OPEN = [{ fiat: 2500, shards: 5 }, { fiat: 7500, shards: 15 }, { fiat: 15000, shards: 30 }]
export const RUNE_RECARVE = { fiat: 500, shards: 2 }
export const socketsOf = (it) => RUNE_SOCKETS[it?.r] || 0
export const runeNext = (it) => { const n = (it?.rn || []).length; return n < socketsOf(it) ? RUNE_OPEN[n] : null }
export const rarityName = (r) => RARITY[r]?.name || ''

/* ---- shadow training ---- */
export const SHADOW_TRAIN = [{ fiat: 1000, fights: 300 }, { fiat: 2500, fights: 1000 }, { fiat: 5000, fights: 3000 }]
export const SHADOW_TRAIN_ACTIVE = 2
const SHADOW_CH = { shadowPower: 'power', shadowGuard: 'win', shadowMat: 'mat', shadowRare: 'rare', shadowMana: 'mana', legendQuake: 'free', shadowStamina: 'stamina', shadowProc: 'proc', shadowBoss: 'boss', shadowElite: 'boss' }
/** the channel a shadow's training feeds (its own specialty; town-only or drop-type specialties train team power) */
export const shadowCh = (id) => SHADOW_CH[SHADOW_BY_ID[id]?.key] || 'power'
export const shadowTier = (farm, id) => farm.shadowTrain?.[id] || 0
export const shadowNext = (farm, id) => { const t = shadowTier(farm, id); return t < 3 ? { tier: t + 1, ...SHADOW_TRAIN[t], have: farm.shadowFights?.[id] || 0 } : null }
/** trained shadows that count now: fielded, owned, not a language hero, first SHADOW_TRAIN_ACTIVE in field order */
export const shadowActive = (farm = {}) => (farm.shadowWorn || []).filter((id) => shadowTier(farm, id) > 0 && (farm.shadows || {})[id] && !SHADOW_BY_ID[id]?.deg).slice(0, SHADOW_TRAIN_ACTIVE)

/* ---- pet training ---- */
export const PET_TRAIN = [500, 1500, 4000]
/** by pet id, following each pet's own perk (party.PET_PERK; not imported here: party → town → services → drill would loop) */
export const PET_CH = { pet_fox: 'mat', pet_owl: 'rare', pet_drake: 'power', pet_cat: 'win', pet_bunny: 'xp', pet_turtle: 'mana', pet_piggy: 'stamina', pet_phoenix: 'free' }
export const petCh = (id) => PET_CH[id] || 'power'
export const petTier = (farm, id) => farm.petTrain?.[id] || 0

/** raw (uncapped) channel totals from runes, shadow training and pet training. joined = member ids in the party; pet = equipped pet id */
export function drillRaw(farm = {}, joined = [], pet = null) {
  const raw = {}
  const add = (k, v) => { if (v) raw[k] = (raw[k] || 0) + v }
  const eq = farm.eq || {}, bag = Object.fromEntries((eq.bag || []).map((x) => [x.u, x]))
  for (const [m, slots] of Object.entries(eq.worn || {})) {
    if (m !== 'knight' && joined.length && !joined.includes(m)) continue
    for (const u of Object.values(slots || {})) { const it = bag[u]; for (const k of (it?.rn || []).slice(0, socketsOf(it))) add(k, DRILL_V[k]?.rune || 0) }
  }
  for (const id of shadowActive(farm)) { const k = shadowCh(id); add(k, DRILL_V[k].tier[shadowTier(farm, id) - 1]) }
  if (pet && petTier(farm, pet)) { const k = petCh(pet); add(k, DRILL_V[k].tier[petTier(farm, pet) - 1]) }
  return raw
}

/* ---- shadow formation for town raids (from Shadow Legion V1, as a light feature) ---- */
// Up to 2 fielded shadows can stand in the front line when the town is raided. A front-line shadow whose specialty is
// fighting (power, guard, boss/elite, raid) adds +5% to the town's defence; others add nothing at the front.
export const FRONT_SLOTS = 2, FRONT_PCT = 5
const FRONT_KEYS = ['shadowPower', 'shadowGuard', 'shadowBoss', 'shadowElite', 'shadowRaid']
export const frontFit = (id) => FRONT_KEYS.includes(SHADOW_BY_ID[id]?.key)
export const frontLine = (farm = {}) => (farm.shadowFront || []).filter((id) => (farm.shadowWorn || []).includes(id) && (farm.shadows || {})[id]).slice(0, FRONT_SLOTS)
export const frontBonus = (farm = {}) => frontLine(farm).filter(frontFit).length * FRONT_PCT
