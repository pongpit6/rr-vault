/**
 * Aquarium, breeding, collection pages, giant fish and flower crossing (owner 22 Dec 2026). Pure rules; rpg.js saves.
 * Fish never die and nothing is a daily duty. No new income: fish still sell inside the 80 FIAT a week, herbs inside 90,
 * flowers and giants are never sold. Tank sizes and pens cost FIAT (a sink). All rolls are seeded when they start.
 *
 * Save: farm.pond.aq = { [zone]: { fish: [uid], lv, decor: [{ k, x }] } }, pond.fedDay, pond.feeds, pond.morphs = { 'sp|c|p': { at, n } },
 *       pond.giants = { [zone]: { at, kg, grade } }, pond.fish[uid].m = { c, p } (missing = the wild look)
 *       farm.herb.cross = { a, b, at, seed }, herb.flowers = { 'c|f': { at, n } }, herb.show = [key]
 */
import { FISH_SP, FISHES, ZONES, ZONE, BREED, HERBS, HERB, HERB_TIER } from './herbFish'
import { herbColour } from './aquaLook'

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; return (h ^ (h >>> 16)) >>> 0 }
export const roll = (seed, k) => hash(`${seed}:${k}`) / 4294967296
const DAY = 86400000

/* ---------------- fish looks ---------------- */
export const COLOURS = { n: 'สีธรรมชาติ', gold: 'ทอง', red: 'แดงเพลิง', blue: 'คราม', white: 'เผือก', black: 'ดำนิล', rainbow: 'รุ้ง' }
export const PATTERNS = { n: 'ลายเดิม', spot: 'ลายจุด', marble: 'ลายหินอ่อน', glow: 'ประกายแสง' }
export const COLOUR_IDS = Object.keys(COLOURS), PATTERN_IDS = Object.keys(PATTERNS)
export const morphOf = (fish) => ({ c: COLOURS[fish?.m?.c] ? fish.m.c : 'n', p: PATTERNS[fish?.m?.p] ? fish.m.p : 'n' })
export const isWildLook = (m) => m.c === 'n' && m.p === 'n'
export const morphKey = (sp, m) => `${sp}|${m.c}|${m.p}`
export const morphTh = (m) => (isWildLook(m) ? 'แบบธรรมชาติ' : [m.c !== 'n' && COLOURS[m.c], m.p !== 'n' && PATTERNS[m.p]].filter(Boolean).join(' · '))
/** chances of a child's look: from the mother, the father, or something new; rainbow needs two coloured parents */
export const NEW_COLOUR = 0.22, NEW_PATTERN = 0.16, RAINBOW = 0.05
export function childOf(a, b, seed) {
  const A = morphOf(a), B = morphOf(b), r = (k) => roll(seed, k)
  let c = r('c1') < 0.5 ? A.c : B.c, p = r('p1') < 0.5 ? A.p : B.p
  if (r('c2') < NEW_COLOUR) c = COLOUR_IDS[1 + Math.floor(r('c3') * 5)]
  if (r('p2') < NEW_PATTERN) p = PATTERN_IDS[1 + Math.floor(r('p3') * 3)]
  if (A.c !== 'n' && B.c !== 'n' && A.c !== B.c && r('rb') < RAINBOW) c = 'rainbow'
  return { c, p }
}
/** what the breeding sheet shows before you pay: honest odds of the child's colour */
export function childOdds(a, b) {
  const A = morphOf(a), B = morphOf(b), o = {}, add = (k, v) => { o[k] = (o[k] || 0) + v }, rb = A.c !== 'n' && B.c !== 'n' && A.c !== B.c ? RAINBOW : 0, keep = (1 - NEW_COLOUR) * (1 - rb)
  add(A.c, keep / 2); add(B.c, keep / 2); for (const k of COLOUR_IDS.slice(1, 6)) add(k, (NEW_COLOUR * (1 - rb)) / 5); if (rb) add('rainbow', rb)
  return Object.entries(o).sort((x, y) => y[1] - x[1])
}
export const canBreed = (sp) => !!BREED[sp]
/** why these two can't breed now, or '' */
export function breedWhy(pd, a, b) {
  const A = pd.fish?.[a], B = pd.fish?.[b]
  if (!A || !B || a === b) return 'เลือกปลา 2 ตัว'
  if (A.sp !== B.sp) return 'ต้องเป็นชนิดเดียวกัน'
  if (!BREED[A.sp]) return 'ชนิดนี้ยังเพาะไม่ได้'
  if (pd.pen || pd.nursery) return 'บ่อเพาะไม่ว่าง'
  return ''
}

/* ---------------- tanks ---------------- */
export const TANK_CAP = [4, 6, 8], TANK_COST = [0, 40, 90], DECOR_MAX = 6
export const zoneOf = (sp) => ZONES.find((z) => z.name === FISH_SP[sp]?.zone)?.id || 'z0'
/** the five tanks as shown; fish of the old single tank appear in their own water's tank */
export function tanksOf(pd) {
  return Object.fromEntries(ZONES.map((z) => {
    const t = pd.aq?.[z.id], lv = Math.max(0, Math.min(2, t?.lv || 0)), own = t ? t.fish || [] : (pd.tank || []).filter((u) => pd.fish?.[u] && zoneOf(pd.fish[u].sp) === z.id)
    return [z.id, { id: z.id, name: z.name, lv, cap: TANK_CAP[lv] + (pd.more || 0), fish: own.filter((u) => pd.fish?.[u]).slice(0, TANK_CAP[lv] + (pd.more || 0)), decor: (t?.decor || []).filter((d) => DECOR[d.k]).slice(0, DECOR_MAX) }]
  }))
}
/** fish that swim somewhere, in a tank or in the pond on his land: not in the box, never sold or eaten by mistake */
export const inTank = (pd) => new Set([...Object.values(tanksOf(pd)).flatMap((t) => t.fish), ...Object.keys(pd.yard || {}).filter((u) => pd.fish?.[u])])

/* ---------------- collection pages ---------------- */
export const fishPage = (pd, zid) => ZONE[zid].fish.filter((sp) => pd.dex?.[sp]).length
export const herbPages = Object.keys(HERB_TIER).map((r) => ({ id: r, herbs: HERBS.filter((h) => h.rarity === r).map((h) => h.id) }))
export const herbPage = (hb, r) => herbPages.find((x) => x.id === r).herbs.filter((id) => (hb.found?.[id]?.harvested || 0) > 0).length
export const morphKinds = (pd) => Object.keys(pd.morphs || {}).length
export const flowerKinds = (hb) => Object.keys(hb.flowers || {}).length
/** decorations: each opens by collecting, never by paying */
export const DECOR = {
  plant: { th: 'กอสาหร่าย', art: 'tk_weed', why: 'ได้ฟรี', on: () => true }, rock: { th: 'หินผลึก', art: 'tk_crystal', why: 'ได้ฟรี', on: () => true },
  z0: { th: 'บัวกระถาง', art: 'pr_lotus_pot', why: 'หน้า 1 ครบ 10', on: (p) => fishPage(p, 'z0') >= 10 }, z1: { th: 'ซุ้มเถาวัลย์', art: 'tk_arch', why: 'หน้า 2 ครบ 10', on: (p) => fishPage(p, 'z1') >= 10 }, z2: { th: 'โทเทมป่า', art: 'cr_totem', why: 'หน้า 3 ครบ 10', on: (p) => fishPage(p, 'z2') >= 10 }, z3: { th: 'ซุ้มกระดูก', art: 'tk_bones', why: 'หน้า 4 ครบ 10', on: (p) => fishPage(p, 'z3') >= 10 }, z4: { th: 'รูปสลักน้ำแข็ง', art: 'cr_icestatue', why: 'หน้า 5 ครบ 10', on: (p) => fishPage(p, 'z4') >= 10 },
  chest: { th: 'หีบสมบัติ', art: 'tk_chest', why: 'ชนะปลายักษ์ 1 ตัว', on: (p) => Object.keys(p.giants || {}).length >= 1 }, statue: { th: 'รูปปั้นผู้พิชิต', art: 'tk_statue', why: 'ชนะปลายักษ์ครบ 5', on: (p) => Object.keys(p.giants || {}).length >= 5 },
  lantern: { th: 'โคมใต้น้ำ', art: 'tk_lantern', why: 'เพาะได้ 3 แบบสี', on: (p) => morphKinds(p) >= 3 }, castle: { th: 'หอคอยจม', art: 'tk_castle', why: 'เพาะได้ 10 แบบสี', on: (p) => morphKinds(p) >= 10 }, shroom: { th: 'บ้านเห็ด', art: 'tk_shroom', why: 'ให้อาหาร 7 วัน', on: (p) => (p.feeds || 0) >= 7 },
  coral: { th: 'ปะการังชมพู', art: 'tk_coral', why: 'ได้ฟรี', on: () => true }, fan: { th: 'ปะการังพัด', art: 'tk_fan', why: 'ได้ฟรี', on: () => true }, redweed: { th: 'ไม้น้ำแดง', art: 'tk_redweed', why: 'ได้ฟรี', on: () => true },
  clam: { th: 'หอยมุกยักษ์', art: 'tk_clam', why: 'เพาะได้ 6 แบบสี', on: (p) => morphKinds(p) >= 6 }, column: { th: 'เสาวิหารจม', art: 'tk_column', why: 'ให้อาหาร 14 วัน', on: (p) => (p.feeds || 0) >= 14 },
  anchor: { th: 'สมอเก่า', art: 'tk_anchor', why: 'ชนะปลายักษ์ 2 ตัว', on: (p) => Object.keys(p.giants || {}).length >= 2 }, ship: { th: 'เรือจม', art: 'tk_ship', why: 'ชนะปลายักษ์ 3 ตัว', on: (p) => Object.keys(p.giants || {}).length >= 3 },
}
export const decorOpen = (pd) => Object.keys(DECOR).filter((k) => DECOR[k].on(pd))

/* ---------------- giants: one per water, a record and a trophy, never sold ---------------- */
export const GIANTS = { z0: { th: 'ช่อนยักษ์กลางหนอง', sp: 'f_channa_striata', kg: [18, 34], hard: 1 }, z1: { th: 'สวายเฒ่าแห่งลำน้ำ', sp: 'f_pangasianodon_hypophthalmus', kg: [40, 75], hard: 2 }, z2: { th: 'ราชาอะราไพมา', sp: 'f_arapaima_gigas', kg: [120, 200], hard: 3 }, z3: { th: 'ไนล์เพิร์ชจอมพลัง', sp: 'f_lates_niloticus', kg: [90, 160], hard: 3 }, z4: { th: 'ไพก์เงาน้ำแข็ง', sp: 'f_esox_lucius', kg: [22, 45], hard: 4 } }
export const GIANT_NEED = 5 // kinds found in that water
export const giantOpen = (pd, zid) => fishPage(pd, zid) >= GIANT_NEED
export const giantKg = (zid, q) => { const [a, b] = GIANTS[zid].kg; return Math.round((a + (b - a) * Math.max(0, Math.min(1, (q - 0.6) / 0.4))) * 10) / 10 }

/* ---------------- flower crossing ---------------- */
export const FLOWER_C = { white: 'ขาว', red: 'แดง', yellow: 'เหลือง', blue: 'น้ำเงิน', pink: 'ชมพู', orange: 'ส้ม', purple: 'ม่วง', rainbow: 'รุ้ง' }
export const FLOWER_F = { single: 'กลีบเดี่ยว', double: 'กลีบซ้อน', star: 'กลีบดาว' }
export const FLOWERS = Object.keys(FLOWER_C).flatMap((c) => Object.keys(FLOWER_F).map((f) => `${c}|${f}`))
export const CROSS_DAYS = 2, SHOW_MAX = 12
const MIX = { 'red|white': 'pink', 'red|yellow': 'orange', 'blue|red': 'purple', 'pink|blue': 'purple', 'blue|pink': 'purple' }
export const mixOf = (a, b) => MIX[[a, b].sort().join('|')] || null
/** a parent: a harvested herb ('h_…', its own flower colour, single petals) or a flower already grown ('c|f') */
export const parentLook = (k) => (HERB[k] ? { c: herbColour(k), f: 'single' } : FLOWERS.includes(k) ? { c: k.split('|')[0], f: k.split('|')[1] } : null)
export function crossOf(a, b, seed) {
  const A = parentLook(a), B = parentLook(b), r = (k) => roll(seed, k); if (!A || !B) return null
  const mix = mixOf(A.c, B.c); let c = mix && r('m') < 0.6 ? mix : r('c') < 0.5 ? A.c : B.c
  if (A.c !== B.c && !mix && r('rb') < 0.06) c = 'rainbow'; if (A.c === 'rainbow' || B.c === 'rainbow') c = r('r2') < 0.35 ? 'rainbow' : c
  let f = r('f') < 0.5 ? A.f : B.f; if (r('f2') < 0.22) f = ['double', 'star'][Math.floor(r('f3') * 2)]
  return `${c}|${f}`
}
export const crossReady = (x, now) => !!x && now >= x.at + CROSS_DAYS * DAY
export const flowerTh = (k) => { const [c, f] = k.split('|'); return `ดอก${FLOWER_C[c]}${FLOWER_F[f]}` }
/** where to find something not collected yet */
export const fishHint = (sp) => { const s = FISH_SP[sp], z = ZONES.find((x) => x.name === s.zone); return { zone: s.zone, need: z.need, size: { common: 'เงาเล็ก', uncommon: 'เงากลาง', rare: 'เงาใหญ่', epic: 'เงาใหญ่มาก' }[s.rarity] } }
export const herbHint = (id) => { const h = HERB[id]; return { mat: h.mat, buy: h.buy, need: HERB_TIER[h.rarity].open } }
export const BREED_LIST = FISHES.filter((f) => BREED[f.id]).map((f) => f.id)
