/**
 * How a plot of the old herb garden grew (spec V3 §11). The garden itself is his land now (lib/land, 31 Dec 2026); this is kept for one thing: a plot that
 * still grew there is counted to its end with the rules it was planted under, so that moving in takes nothing from him (lib/rpg.js landIn).
 */
import { hash, clamp, U } from './core'
import { value } from './progress'
import { HERBS, HERB } from '../herbFish'

const HOUR = 3600000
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
const bkkDay = (ms) => new Date(ms + 7 * HOUR).toISOString().slice(0, 10)
const nextDay = (d) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10) }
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
  p = { sum: 0, n: 0, day: p.plantDay || bkkDay(p.at), plantDay: bkkDay(p.at), water: 2, light: 2, nutrients: 2, pest: 0, ...p, tr: p.tr || {} }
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
/** quality at the harvest: the mean of its days, and what the upgrades and Potion Pot had added (at most 6) */
const HAND_MAX = 6
export function quality(p, final = false) {
  const extra = final ? scoreOf(p) : 0, n = p.n + (final ? 1 : 0)
  const mean = n ? (p.sum + extra) / n : scoreOf(p)
  const bonus = Math.floor(value(0, 20, p.tr.seed)) + [0, 2, 4, 6][p.mastery || 0] + Math.min(HAND_MAX, p.hand || 0)
  const score = clamp(Math.round(mean + bonus), 0, 100)
  return { score }
}
