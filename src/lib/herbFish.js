/**
 * Herb garden (50 herbs, buy-to-plant) and the fish book (50 fish, 5 waters, aquarium and breeding).
 * Work's proposal "LifeQuest_Herb_Fish_Catalog_100" (9 Dec 2026), approved by the owner the same day.
 * Pure rules here; the actions that change the save are in rpg.js. Catalogue text (real-world facts and references)
 * is in herbFishData.json. All rolls are seeded (no re-roll on refresh). No GOLD; FIAT only through rpg.pay().
 *
 * Save: farm.herb = { plots: { p0|p1|p2: plot|null }, inv: { id: n }, found: { id: { at, planted, harvested, best } },
 *                     used: { day, n }, equip, sold: { wk, fiat } }
 *       farm.pond = { fish: { uid: fish }, dex: { sp: { at, n, perfect, good } }, day: { d, n }, pity: { zone: { dry, on, used } },
 *                     pts, cooked: { d, n }, tank: [uid], pen, nursery, sold: { wk, fiat }, zone }
 */
import DATA from './herbFishData.json'

const hash = (s) => {
  let h = 2166136261
  for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16
  return h >>> 0
}
const HOUR = 3600000, DAY = 24 * HOUR
export const RARITY_TH = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic' }
export const RARITY_COLOR = { common: '#9ca3af', uncommon: '#22c55e', rare: '#3b82f6', epic: '#a855f7' }
const RANK = { common: 0, uncommon: 1, rare: 2, epic: 3 }

/* ======================= herbs ======================= */
export const HERBS = DATA.herbs
export const HERB = Object.fromEntries(HERBS.map((h) => [h.id, h]))
export const HERB_PLOTS = 3
/** shop tiers: open when this many different herbs have been harvested */
export const HERB_TIER = { common: { open: 0, buy: 7, sell: 3 }, uncommon: { open: 4, buy: 12, sell: 5 }, rare: { open: 10, buy: 20, sell: 8 }, epic: { open: 18, buy: 30, sell: 12 } }
export const HERB_YIELD = 2, HERB_YIELD_CARED = 3
export const HERB_SELL_WEEK = 90 // FIAT a week the garden buyer pays at most (before planting costs)
export const HERB_USE_DAY = 3 // herb buffs used per Bangkok day (one per fight)
/** what each effect adds before the shared V2 cap (services.econFx raw keys) */
export const HERB_EFFECT = {
  win: { th: 'ช่วยชนะ', raw: { win: 1 }, text: 'โอกาสชนะ +1 แต้ม', cap: 'econWin' },
  fast: { th: 'แก้ทางมอนเร็ว', raw: { fast: 2 }, text: '+2 แต้ม กับมอนที่ SPD ≥ 4', cap: 'econFast', stat: 'spd' },
  proc: { th: 'กระตุ้นสกิล', raw: { proc: 3 }, text: 'โอกาสสกิลทำงาน ×1.03', cap: 'econProc' },
  tough: { th: 'แก้ทางมอนเกราะ', raw: { tough: 2 }, text: '+2 แต้ม กับมอนที่ DEF ≥ 4', cap: 'econTough', stat: 'def' },
  magic: { th: 'แก้ทางมอนเวท', raw: { magic: 2 }, text: '+2 แต้ม กับมอนที่ MAG ≥ 4', cap: 'econMagic', stat: 'mag' },
  power: { th: 'เสริมพลังทีม', raw: { power: 2 }, text: 'พลังทีม +2%', cap: 'econPower' },
}
export const careNeed = (h) => (h.hours <= 45 ? 1 : 2)
export const harvestedKinds = (herb) => Object.values(herb?.found || {}).filter((x) => (x.harvested || 0) > 0).length
export const tierOpen = (herb, rarity) => harvestedKinds(herb) >= HERB_TIER[rarity].open

/** a Bangkok calendar day 'YYYY-MM-DD' for a time (ms) */
export const bkkDay = (ms) => new Date(ms + 7 * HOUR).toISOString().slice(0, 10)

/**
 * a planted plot: { herb, at (ms bought = planted), cares: [day...], tried: day } → its state at time now
 * - ready when now ≥ at + hours
 * - care k (1-based) opens after 25% / 55% of the growth, on a Bangkok day after the planting day, after the last care day,
 *   one try per plot per day (a wrong answer uses the day's try)
 */
export function plotState(plot, now) {
  const h = HERB[plot.herb], grow = h.hours * HOUR, need = careNeed(h), done = (plot.cares || []).length
  const readyAt = plot.at + grow, ready = now >= readyAt, today = bkkDay(now)
  const next = done < need ? [0.25, 0.55][done] : null
  const lastDay = done ? plot.cares[done - 1] : bkkDay(plot.at)
  let care = null
  if (next != null) {
    const opensAt = plot.at + grow * next
    if (now < opensAt) care = { state: 'wait', at: opensAt }
    else if (today <= lastDay) care = { state: 'tomorrow' }
    else if (plot.tried === today) care = { state: 'tried' }
    else care = { state: 'open' }
  }
  return { herb: h, readyAt, ready, need, done, care, cared: done >= need, yield: done >= need ? HERB_YIELD_CARED : HERB_YIELD, left: Math.max(0, readyAt - now), pct: Math.min(1, (now - plot.at) / grow) }
}

/** care mini-game: one card a plot a day, from a pretend farm; one tap answers; a short reason follows */
export const CARE_Q = [
  { q: 'ดินในแปลงเป็นแบบนี้ ควรรดน้ำเท่าไร', show: ['🏜️ ดินแห้งแตกระแหง', '🌱 ดินชื้นพอดี', '💧 ดินแฉะมีน้ำขัง'], a: ['รดน้ำมาก', 'รดน้ำน้อย', 'ไม่ต้องรด'],
    why: ['ดินแห้งเกินไป รากดูดน้ำไม่ได้ ต้องรดให้ชุ่ม', 'ดินชื้นพอดีแล้ว รดเล็กน้อยพอไม่ให้แห้ง', 'ดินแฉะทำให้รากขาดอากาศและเน่า ควรรอให้ดินระบายก่อน'] },
  { q: 'ใบเป็นแบบนี้ ควรทำอะไร', show: ['🐛 ใบมีรูแหว่ง เห็นหนอน', '🍯 ใบเหนียวมีแมลงตัวเล็กเกาะ', '🍃 ใบเขียวสะอาด'], a: ['เก็บหนอนออก', 'ล้างใบด้วยน้ำ', 'ไม่ต้องทำอะไร'],
    why: ['หนอนกินใบ เก็บออกด้วยมือได้ผลและไม่ทำร้ายต้น', 'แมลงตัวเล็กอย่างเพลี้ยทิ้งน้ำหวานเหนียว ล้างใบช่วยไล่ได้', 'ต้นสมบูรณ์ดี ไม่ต้องรบกวน'] },
  { q: 'ต้นเป็นแบบนี้ ควรทำอะไร', show: ['🌤️ ลำต้นยืดยาวเอนหาแสง', '🔥 ขอบใบไหม้เป็นสีน้ำตาล', '🌿 ต้นตั้งตรงใบสีสด'], a: ['ย้ายไปที่แดดมากขึ้น', 'พรางแสงช่วงบ่าย', 'ปล่อยตามเดิม'],
    why: ['ต้นยืดเอนแปลว่าได้แสงไม่พอ', 'ใบไหม้ขอบมักมาจากแดดจัดเกินไป', 'ต้นได้แสงพอดีแล้ว'] },
]
/** today's care card for a plot (the situation is seeded by plot and day) */
export function careCard(plotId, plot, day) {
  const qi = hash(`${plotId}:${plot.at}:${day}:q`) % CARE_Q.length, si = hash(`${plotId}:${plot.at}:${day}:s`) % 3
  const Q = CARE_Q[qi]
  return { qi, si, q: Q.q, show: Q.show[si], options: Q.a, answer: si, why: Q.why[si] }
}

/** the herb buff for one live hunt fight, or why not. mon = MON_BY_ID entry, ms = monStats(mon.id) */
export function herbFor(herb, day, mon, ms) {
  const id = herb?.equip; if (!id || !HERB[id]) return null
  if (!((herb.inv || {})[id] > 0)) return { skip: 'หมด' }
  const used = herb.used?.day === day ? herb.used.n : 0
  if (used >= HERB_USE_DAY) return { skip: 'ครบวันนี้' }
  if (!mon || mon.kind === 'boss') return { skip: 'บอส' }
  const E = HERB_EFFECT[HERB[id].eff]
  if (E.stat && !((ms?.[E.stat] || 0) >= 4)) return { skip: 'ไม่เข้าเงื่อนไข' }
  return { id, eff: HERB[id].eff, raw: E.raw, cap: E.cap }
}

/* ======================= fish ======================= */
export const FISHES = DATA.fish
export const FISH_SP = Object.fromEntries(FISHES.map((f) => [f.id, f]))
export const ZONES = DATA.zones.map((z, i) => ({ ...z, id: `z${i}`, fish: FISHES.filter((f) => f.zone === z.name).map((f) => f.id) }))
export const ZONE = Object.fromEntries(ZONES.map((z) => [z.id, z]))
export const ZONE_BG = ['map_swamp', 'map_forest', 'map_meadow', 'map_desert', 'map_snow']
export const FISH_TABLE_V = 1
export const FISH_W = { common: 0.45, uncommon: 0.32, rare: 0.18, epic: 0.05 }
/** the line: zone width and marker speed by rarity (as the old pond) */
export const FISH_LINE = { common: { zone: 0.26, speed: 1.0 }, uncommon: { zone: 0.18, speed: 1.3 }, rare: { zone: 0.13, speed: 1.6 }, epic: { zone: 0.09, speed: 2.0 } }
export const FISH_SELL = { common: 4, uncommon: 7, rare: 12, epic: 18 }
export const FISH_SELL_WEEK = 80
export const FISH_PTS = { common: 1, uncommon: 2, rare: 3, epic: 5 } // supply points of a Perfect catch; Good = one less (at least 1)
export const COOK_PTS = 3, COOK_FIAT = 20, COOK_SUP = 2, COOK_DAY = 2
export const PITY_KINDS = 7, PITY_DRY = 20 // after 7 kinds caught here and 20 casts here with nothing new: the next cast is a missing kind
export const TANK = 4
/** breeding: two self-caught fish of the same kind (care fee, days to hatch + days to grow, juveniles) */
export const BREED = {
  f_trichopodus_trichopterus: { fee: 4, hatch: 4, grow: 2 }, f_betta_splendens: { fee: 12, hatch: 7, grow: 2 },
  // 22 Dec 2026: more kinds people really keep in tanks (all five waters)
  f_rasbora_borapetensis: { fee: 3, hatch: 2, grow: 1 }, f_trichopodus_pectoralis: { fee: 5, hatch: 3, grow: 2 }, f_trichopsis_vittata: { fee: 5, hatch: 3, grow: 2 },
  f_danio_rerio: { fee: 3, hatch: 2, grow: 1 }, f_devario_malabaricus: { fee: 5, hatch: 3, grow: 1 }, f_epalzeorhynchos_bicolor: { fee: 12, hatch: 5, grow: 3 }, f_botia_dario: { fee: 6, hatch: 4, grow: 2 },
  f_paracheirodon_axelrodi: { fee: 3, hatch: 2, grow: 1 }, f_paracheirodon_innesi: { fee: 3, hatch: 2, grow: 1 }, f_hyphessobrycon_eques: { fee: 5, hatch: 3, grow: 1 }, f_pterophyllum_scalare: { fee: 6, hatch: 3, grow: 2 }, f_symphysodon_discus: { fee: 9, hatch: 4, grow: 3 }, f_astronotus_ocellatus: { fee: 6, hatch: 4, grow: 2 },
  f_oreochromis_niloticus: { fee: 3, hatch: 2, grow: 1 }, f_neolamprologus_brichardi: { fee: 5, hatch: 3, grow: 2 }, f_chindongo_demasoni: { fee: 6, hatch: 3, grow: 2 }, f_labidochromis_caeruleus: { fee: 5, hatch: 3, grow: 2 }, f_cyphotilapia_frontosa: { fee: 9, hatch: 4, grow: 3 },
  f_cyprinus_carpio: { fee: 3, hatch: 3, grow: 1 }, f_carassius_auratus: { fee: 3, hatch: 2, grow: 1 }, f_tinca_tinca: { fee: 5, hatch: 3, grow: 2 }, f_lepomis_macrochirus: { fee: 3, hatch: 2, grow: 1 },
}
export const fishPts = (fish) => { const p = FISH_PTS[FISH_SP[fish.sp].rarity]; return fish.grade === 'perfect' ? p : Math.max(1, p - 1) }

export const kindsFound = (pond) => Object.keys(pond?.dex || {}).length
export const zoneOpen = (pond, zid) => kindsFound(pond) >= ZONE[zid].need
const kindsHere = (pond, zid) => ZONE[zid].fish.filter((sp) => pond?.dex?.[sp]).length

/** the fish waiting on cast n of a day at a water (seeded; the pity cast brings the first missing kind, cheapest first) */
export function pondCast(pond, day, n, zid, lure = false) { // lure: the magic bait of the sled game; without it the odds are what they always were
  const Z = ZONE[zid], pity = pond?.pity?.[zid]
  let sp
  if (pity?.on) sp = [...Z.fish].filter((x) => !pond?.dex?.[x]).sort((a, b) => RANK[FISH_SP[a].rarity] - RANK[FISH_SP[b].rarity])[0]
  if (!sp) {
    const r0 = hash(`${day}:${n}:${zid}:${FISH_TABLE_V}:r`) / 4294967296, r = lure ? 0.3 + 0.7 * r0 : r0
    let acc = 0, rar = 'common'
    for (const [k, w] of Object.entries(FISH_W)) { acc += w; if (r < acc) { rar = k; break } }
    let pool = Z.fish.filter((x) => FISH_SP[x].rarity === rar)
    if (!pool.length) pool = Z.fish
    sp = pool[hash(`${day}:${n}:${zid}:${FISH_TABLE_V}:s`) % pool.length]
  }
  const L = FISH_LINE[FISH_SP[sp].rarity], at = 0.18 + (hash(`${day}:${n}:${zid}:at`) % 640) / 1000
  return { sp, at, zone: L.zone, speed: L.speed, rarity: FISH_SP[sp].rarity, shadow: { common: 'เล็ก', uncommon: 'กลาง', rare: 'ใหญ่', epic: 'ใหญ่มาก' }[FISH_SP[sp].rarity], pity: Boolean(pity?.on && sp) }
}
export function judgeCast(cast, pos) {
  const d = Math.abs(pos - cast.at)
  if (d <= cast.zone / 4) return 'perfect'
  if (d <= cast.zone / 2) return 'good'
  return 'miss'
}
/** the pity record after a cast at a water */
export function pityAfter(pond, zid, sp, caught, isNew) {
  const p = { dry: 0, on: false, used: false, ...(pond?.pity?.[zid] || {}) }
  if (p.on) { if (caught && isNew) return { ...p, on: false, used: true, dry: 0 }; return p } // a missed pity cast keeps the pity
  if (caught && isNew) return { ...p, dry: 0 }
  const dry = p.dry + 1
  const kinds = kindsHere(pond, zid)
  if (!p.used && kinds >= PITY_KINDS && kinds < ZONE[zid].fish.length && dry >= PITY_DRY) return { ...p, dry, on: true }
  return { ...p, dry }
}
/** a breeding pen started at `at` (ms): hatched / grown */
export function penState(pen, now) {
  if (!pen) return null
  const B = BREED[pen.sp], hatchAt = pen.at + B.hatch * DAY, grownAt = hatchAt + B.grow * DAY
  return { hatched: now >= hatchAt, grown: now >= grownAt, hatchAt, grownAt }
}

/** weekly buyer quota left (same week key the rest of the game uses) */
export const quotaLeft = (sold, wk, cap) => ((sold?.wk || '') > wk ? 0 : Math.max(0, cap - (sold?.wk === wk ? sold.fiat || 0 : 0))) // a clock set back opens nothing again
export const soldMore = (sold, wk, got) => ({ wk, fiat: (sold?.wk === wk ? sold.fiat || 0 : 0) + got })
