/**
 * Herbal Garden V3 (spec V3 §11 + V2 appendix §9). A cozy farm: plants never die; care is a choice each day, not a quiz.
 * - 50 herbs from herbFishData.json with their real growth hours, price and effect. Each gets a care profile by its
 *   effect (preferred water/light, companion) and 1–2 traits from a fixed manifest (fantasy rules, not real advice).
 * - A plot keeps water 0..4, light 1..3, nutrients 0..4, pest 0..2. Every Bangkok day: yesterday is scored, then the
 *   day's weather moves water/light, nutrients drop 1, pests may come (seeded). 2 care actions per plot per day.
 * - Day score = 100 − 15|W−w| − 15|L−l| − 10·max(0, need−N) − 15·pest (traits adjust); quality = mean of daily
 *   scores (+ seed knowledge, + plant mastery). Normal <60 · Fine 60–74 · Excellent 75–89 · Perfect ≥90.
 * - Production plots (1–3) yield 2, or 3 at Excellent+ (the old 2/3). Nursery plots (4–6, from upgrades) grow for
 *   mastery and the herb book only: no herbs, so no extra income or buffs.
 */
import { hash, clamp, U } from './core'
import { value } from './progress'
import { HERBS, HERB } from '../herbFish'

const HOUR = 3600000
export const AP_DAY = 2, PROD_PLOTS = 3
export const PROFILE = {
  win: { id: 'balanced', th: 'สมดุล', w: 2, l: 2, comp: 'power' },
  fast: { id: 'dry', th: 'ชอบแห้ง', w: 1, l: 3, comp: 'tough' },
  proc: { id: 'shade', th: 'ชอบร่ม', w: 2, l: 1, comp: 'magic' },
  tough: { id: 'hardy', th: 'ทนทาน', w: 1, l: 2, comp: 'fast' },
  magic: { id: 'humid', th: 'ชอบชื้น', w: 3, l: 1, comp: 'proc' },
  power: { id: 'sunny', th: 'ชอบแดด', w: 2, l: 3, comp: 'win' },
}
export const profileOf = (id) => PROFILE[HERB[id]?.eff] || PROFILE.win
export const TRAITS = {
  drought: { th: 'ทนแล้ง', what: 'น้ำน้อยกว่าที่ชอบ 1 ขั้นยังนับว่าดี' },
  fast: { th: 'โตไว', what: 'ดูแลครั้งแรกของวันได้คะแนน +5' },
  sensitive: { th: 'รากอ่อนไหว', what: 'น้ำมากเกินที่ชอบโดนหักเพิ่ม 5' },
  night: { th: 'บานกลางคืน', what: 'แสงน้อยกว่าที่ชอบ 1 ขั้นยังนับว่าดี' },
  feeder: { th: 'กินปุ๋ยจุ', what: 'ต้องการธาตุอาหารอย่างน้อย 3 (ปกติ 2)' },
  pestres: { th: 'ต้านแมลง', what: 'โทษจากแมลงลดครึ่ง' },
  companion: { th: 'เพื่อนปลูก', what: 'แปลงข้าง ๆ เจอแมลงยากขึ้น' },
  weather: { th: 'ไวต่ออากาศ', what: 'อากาศเปลี่ยนน้ำ/แสงแรงเป็น 2 เท่า' },
}
// a trait that fights the profile is skipped; these pairs never go together
const CLASH = { drought: ['humid'], sensitive: ['humid'], night: ['sunny', 'dry'] }
const PAIR_BAN = [['drought', 'sensitive'], ['pestres', 'companion']]
export const HERB_TRAITS = Object.fromEntries(HERBS.map((h) => {
  const prof = PROFILE[h.eff]?.id || 'balanced', want = h.rarity === 'rare' || h.rarity === 'epic' ? 2 : 1
  const order = Object.keys(TRAITS).sort((a, b) => hash(`${h.id}:${a}`) - hash(`${h.id}:${b}`))
  const out = []
  for (const t of order) {
    if (out.length >= want) break
    if ((CLASH[t] || []).includes(prof)) continue
    if (out.some((x) => PAIR_BAN.some(([a, b]) => (a === x && b === t) || (b === x && a === t)))) continue
    out.push(t)
  }
  return [h.id, out]
}))
export const WEATHER = {
  sunny: { th: 'แดดจ้า', icon: '☀️', w: -1, l: 1, p: 0.35 },
  cloudy: { th: 'เมฆครึ้ม', icon: '☁️', w: -1, l: 0, p: 0.30 },
  rain: { th: 'ฝนตก', icon: '🌧️', w: 1, l: -1, p: 0.25 },
  hot: { th: 'ร้อนจัด', icon: '🔥', w: -2, l: 1, p: 0.10 },
}
export function weatherOf(day) {
  let r = U('garden:v3', day)
  for (const [k, x] of Object.entries(WEATHER)) { if (r < x.p) return k; r -= x.p }
  return 'sunny'
}
export const CARE = {
  water: { th: 'รดน้ำ', icon: '💧', key: 'KeyW', d: { w: 1 } },
  drain: { th: 'ระบายน้ำ', icon: '🪣', key: 'KeyD', d: { w: -1 } },
  shade: { th: 'บังแดด', icon: '⛱️', key: 'KeyS', d: { l: -1 } },
  sun: { th: 'เปิดรับแดด', icon: '🌞', key: 'KeyL', d: { l: 1 } },
  fertilize: { th: 'ใส่ปุ๋ย', icon: '🧪', key: 'KeyF', d: { n: 2 } },
  pest: { th: 'กำจัดแมลง', icon: '🐛', key: 'KeyP', d: { p: -1 } },
}
const bkkDay = (ms) => new Date(ms + 7 * HOUR).toISOString().slice(0, 10)
const nextDay = (d) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10) }
export const isNursery = (idx) => idx >= PROD_PLOTS
export const plotCount = (tr = {}) => 3 + ((tr.plots || 0) >= 5 ? 3 : (tr.plots || 0) >= 4 ? 2 : (tr.plots || 0) >= 2 ? 1 : 0)

/** a new planting (tr = garden track ranks frozen at planting, masteryN = harvests of this herb so far) */
export function plant(herbId, at, idx, tr = {}, masteryN = 0) {
  const H = HERB[herbId], seedR = tr.seed || 0
  const cut = isNursery(idx) ? (seedR >= 5 ? 0.2 : seedR >= 3 ? 0.1 : 0) : 0 // faster growth only in the nursery (no extra harvests)
  const day = bkkDay(at)
  return {
    v: 3, herb: herbId, idx, at, readyAt: at + Math.round(H.hours * (1 - cut)) * HOUR, plantDay: day, day,
    water: 2, light: 2, nutrients: 2, pest: 0, ap: 0, careDay: day, sum: 0, n: 0, firstCare: null,
    tr: { irrigation: tr.irrigation || 0, greenhouse: tr.greenhouse || 0, fertilizer: tr.fertilizer || 0, pest: tr.pest || 0, seed: seedR },
    mastery: masteryN >= 10 ? 3 : masteryN >= 7 ? 2 : masteryN >= 3 ? 1 : 0, nursery: isNursery(idx), log: [],
  }
}
/** today's score of a plot state (neighbours not needed: companion acts on pest chance) */
export function scoreOf(p, firstCareToday = false) {
  const pr = profileOf(p.herb), T = HERB_TRAITS[p.herb] || []
  let dw = p.water - pr.w, dl = p.light - pr.l
  if (T.includes('drought') && dw === -1) dw = 0
  if (T.includes('night') && dl === -1) dl = 0
  const needN = T.includes('feeder') ? 3 : 2
  let pestPen = 15 * p.pest * (T.includes('pestres') ? 0.5 : 1) * (1 - value(0, 0.75, p.tr.pest))
  let s = 100 - 15 * Math.abs(dw) - 15 * Math.abs(dl) - 10 * Math.max(0, needN - p.nutrients) - pestPen
  if (T.includes('sensitive') && dw > 0) s -= 5
  if (T.includes('fast') && firstCareToday) s += 5
  return clamp(Math.round(s), 0, 100)
}
/**
 * Bring a plot up to `today`: score every finished day (not the planting day when there is a later one), then apply
 * the next day's weather, nutrients and pests. Stops at the ready day; plants never wither.
 * neighbours = herb ids on the adjacent plots (for companion pest protection).
 */
export function advance(p, now, neighbours = []) {
  const ready = bkkDay(p.readyAt), today = bkkDay(now), q = { ...p, log: [...(p.log || [])] }
  const comp = neighbours.some((h) => h && (PROFILE[HERB[h]?.eff]?.comp === HERB[p.herb]?.eff || (HERB_TRAITS[h] || []).includes('companion')))
  while (q.day < today && q.day < ready) {
    if (!(q.day === q.plantDay && ready > q.plantDay)) { q.sum += scoreOf(q, q.firstCare === q.day); q.n++ }
    const d = nextDay(q.day), wx = WEATHER[weatherOf(d)], k = (HERB_TRAITS[q.herb] || []).includes('weather') ? 2 : 1
    const gh = value(0, 0.75, q.tr.greenhouse), cut = (x) => Math.trunc(x * k * (1 - gh))
    q.water = clamp(q.water + cut(wx.w), 0, 4); q.light = clamp(q.light + cut(wx.l), 1, 3)
    q.nutrients = Math.max(Math.floor(value(0, 2, q.tr.fertilizer)), q.nutrients - 1)
    const pr = profileOf(q.herb)
    if (q.tr.irrigation >= 5) q.water = pr.w; else if (q.tr.irrigation >= 3) q.water += Math.sign(pr.w - q.water)
    const chance = Math.max(0, (q.water >= 3 ? 0.25 : 0.1) - (comp ? 0.1 : 0))
    if (U(`garden:${q.herb}:${q.at}`, `pest:${d}`) < chance) q.pest = Math.min(2, q.pest + 1)
    q.day = d; q.ap = 0; q.careDay = d
    q.log = [...q.log, { day: d, wx: weatherOf(d) }].slice(-10)
  }
  if (q.careDay !== today && today <= ready) { q.ap = 0; q.careDay = today }
  return q
}
export const legalCare = (p, now) => {
  const ready = now >= p.readyAt
  return Object.fromEntries(Object.entries(CARE).map(([k, c]) => {
    let why = null
    if (ready) why = 'โตเต็มที่แล้ว เก็บเกี่ยวได้'
    else if (p.ap >= AP_DAY) why = 'วันนี้ดูแลครบ 2 ครั้งแล้ว'
    else if (k === 'water' && p.water >= 4) why = 'น้ำเต็มแล้ว'
    else if (k === 'drain' && p.water <= 0) why = 'ดินแห้งสุดแล้ว'
    else if (k === 'shade' && p.light <= 1) why = 'ร่มสุดแล้ว'
    else if (k === 'sun' && p.light >= 3) why = 'แดดเต็มแล้ว'
    else if (k === 'fertilize' && p.nutrients >= 4) why = 'ปุ๋ยเต็มแล้ว'
    else if (k === 'pest' && p.pest <= 0) why = 'ไม่มีแมลง'
    return [k, why]
  }))
}
export function care(p, act, now) {
  const C = CARE[act]; if (!C) return { ok: false, error: 'bad' }
  const why = legalCare(p, now)[act]; if (why) return { ok: false, error: why }
  const d = C.d, q = { ...p, ap: p.ap + 1 }
  if (d.w) q.water = clamp(q.water + d.w, 0, 4)
  if (d.l) q.light = clamp(q.light + d.l, 1, 3)
  if (d.n) q.nutrients = clamp(q.nutrients + d.n, 0, 4)
  if (d.p) q.pest = clamp(q.pest + d.p, 0, 2)
  if (!q.firstCare || q.firstCare !== q.day) q.firstCare = q.day
  return { ok: true, plot: q, events: [{ kind: act, labelTh: C.th, from: scoreOf(p), to: scoreOf(q, true) }] }
}
/** the best single care now (V2 ties: pest, water/drain, shade/sun, fertilize); null when nothing helps (UI: "พอดีแล้ว") */
export function suggest(p, now) {
  const L = legalCare(p, now), base = scoreOf(p, true)
  let best = null
  for (const k of ['pest', 'water', 'drain', 'shade', 'sun', 'fertilize']) { if (L[k]) continue; const s = scoreOf(care(p, k, now).plot, true); if (s > base && (!best || s > best.s)) best = { k, s } }
  return best
}
export const QUALITY = [[90, 'perfect', 'เพอร์เฟกต์'], [75, 'excellent', 'ยอดเยี่ยม'], [60, 'fine', 'ดี'], [0, 'normal', 'ธรรมดา']]
export const qualityOf = (score) => QUALITY.find(([t]) => score >= t)
/** quality now (forecast while growing; final at harvest, including the ready day once) */
/** the garden game's share: +2 / +1 quality a good day, at most +6 on one plant */
export const HAND_MAX = 6
export const handOf = (q) => (q >= 0.8 ? 2 : q >= 0.5 ? 1 : 0)
export function quality(p, final = false) {
  const extra = final ? scoreOf(p) : 0, n = p.n + (final ? 1 : 0)
  const mean = n ? (p.sum + extra) / n : scoreOf(p)
  const bonus = Math.floor(value(0, 20, p.tr.seed)) + [0, 2, 4, 6][p.mastery || 0] + Math.min(HAND_MAX, p.hand || 0)
  const score = clamp(Math.round(mean + bonus), 0, 100)
  return { score, mean: Math.round(mean), bonus, band: qualityOf(score) }
}
export function harvest(p, now) {
  if (now < p.readyAt) return { ok: false, error: 'ยังไม่โต' }
  const qv = quality(p, true)
  const yieldN = p.nursery ? 0 : qv.score >= 75 ? 3 : 2
  return { ok: true, quality: qv, yield: yieldN }
}
/** growth stage for the picture: seed → sprout → leaf → mature at 0/25/55/100% of the real growth */
export const stageOf = (p, now) => { const f = (now - p.at) / (p.readyAt - p.at); return f >= 1 ? 3 : f >= 0.55 ? 2 : f >= 0.25 ? 1 : 0 }
export const STAGE_TH = ['เมล็ด', 'ต้นอ่อน', 'แตกใบ', 'โตเต็มที่']
