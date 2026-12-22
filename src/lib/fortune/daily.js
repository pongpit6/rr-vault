/**
 * ดวงวันนี้ on one page (owner 22 Dec 2026: "อ่านปุ๊บเข้าใจปั๊บ มองภาพก็เข้าใจ").
 * Nothing is computed anew: it gathers what the three systems already say. They are shown side by side and never mixed into one score.
 */
import { natal, dayIdx, rate, hoursOf } from './bazi'
import { eventsOf } from './baziReact'
import { baziTopics } from './baziTopics'
import { bkkMs, birthPlanet, possiblePlanets, taksaAt, pairScore } from './taksa'
import { taksaTopics } from './taksaTopics'
import { topicRows } from './readingTopics'

/** the five levels of the formulas, as weather: easier to read at a glance than a coloured badge */
export const WEATHER = [
  { id: 'storm', th: 'พายุ', icon: 'em_storm', color: '#fb7185', line: 'ทำทีละอย่าง เรื่องใหญ่ค่อยตัดสินใจ' },
  { id: 'rain', th: 'ฝนปรอย', icon: 'em_rain', color: '#fb923c', line: 'เผื่อเวลาไว้หน่อย ตรวจให้แน่ก่อนตกลง' },
  { id: 'cloud', th: 'เมฆบาง', icon: 'Cloud', color: '#cbd5e1', line: 'เหมาะกับงานประจำที่ค้างอยู่' },
  { id: 'fair', th: 'แดดอ่อน', icon: 'em_dawn', color: '#7dd3fc', line: 'เดินตามแผนที่วางไว้ได้' },
  { id: 'sun', th: 'ฟ้าใส', icon: 'Sun', color: '#4ade80', line: 'เริ่มเรื่องที่ตั้งใจไว้ได้เลย' },
]
export const taksaLevel = (s) => (s >= 2 ? 4 : s >= 1 ? 3 : s > -0.5 ? 2 : s > -1.5 ? 1 : 0)

/** each reading's headline as a traffic light. The words decide; nothing is scored. */
export const SIGNS = { go: { th: 'เดินหน้า', color: '#4ade80', mark: '▲' }, slow: { th: 'ค่อย ๆ', color: '#fde047', mark: '●' }, care: { th: 'ระวัง', color: '#fb923c', mark: '!' }, calm: { th: 'ปกติ', color: '#cbd5e1', mark: '–' } }
const CARE = /^(ระวัง|อย่า|เลี่ยง)/, GO = /^(มีจังหวะ|ดีสำหรับ|เปิด|ลอง|เริ่ม|เดินหน้า|ใช้|แสดง|สร้าง|เรียนรู้|ชวน|ปิดงาน|เสนอ|เหมาะ|โอกาส|ต่อยอด|ฉลอง|รับ|สนุก|ขยับ)/
export const signOf = (headline = '') => (/^(ยัง)?ไม่มี/.test(headline) ? 'calm' : CARE.test(headline) ? 'care' : GO.test(headline) ? 'go' : 'slow')

const TZ = 7 * 3600e3
const parts = (ms) => { const d = new Date(ms + TZ); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours() + d.getUTCMinutes() / 60, wd: d.getUTCDay() } }
/** the clock hours a double hour covers: 0 → 0–1, 1 → 1–3 … 11 → 21–23, 12 → 23–24 (already the next day's first hour) */
export const hourSpan = (h) => (h === 0 ? [0, 1] : h === 12 ? [23, 24] : [h * 2 - 1, h * 2 + 1])
export const spanText = ([a, b]) => `${String(a).padStart(2, '0')}:00–${String(b % 24).padStart(2, '0')}:00`

/** neighbouring double hours of the same kind become one stretch: [{from, to, lvl}] */
export function stretches(hours, want) {
  const out = []
  for (const h of hours) {
    if (!want(h.lvl)) continue
    const [a, b] = hourSpan(h.h), last = out[out.length - 1]
    if (last && last.to === a) { last.to = b; last.lvl = Math.max(last.lvl, h.lvl) } else out.push({ from: a, to: b, lvl: h.lvl })
  }
  return out
}

export function birthStar(birth) {
  const ms = bkkMs(birth.date, birth.unknownTime ? '12:00' : birth.time), opts = birth.unknownTime ? possiblePlanets(birth.date) : null
  return { ms, bp: opts ? (opts.includes(birth.planet) ? birth.planet : opts[0]) : birthPlanet(ms) }
}

export function daily(birth, now = Date.now()) {
  const p = parts(now), N = natal(birth), c = dayIdx(p.y, p.m, p.d), r = rate(N, c, { label: 'วัน' }), events = eventsOf(N, c, 'วัน')
  const hours = hoursOf(N, p.y, p.m, p.d), nowH = p.h >= 23 ? 12 : Math.floor((p.h + 1) / 2)
  const week = Array.from({ length: 7 }, (_, i) => {
    const q = parts(now + i * 864e5), ci = dayIdx(q.y, q.m, q.d), ev = eventsOf(N, ci, 'วัน').filter((e) => e.rank >= 5)
    return { i, y: q.y, m: q.m, d: q.d, wd: q.wd, lvl: rate(N, ci, { label: 'วัน' }).lvl, ev: ev[0] || null }
  })
  const { ms, bp } = birthStar(birth), at = taksaAt(ms, now, bp)
  const star = at ? { at, bp, lvl: taksaLevel(pairScore(at.main.planet, at.sub.planet, bp)), rows: taksaTopics(at.main.planet, at.sub.planet, bp), endsIn: Math.max(0, Math.ceil((at.sub.end - now) / 864e5)) } : null
  return { N, p, c, lvl: r.lvl, r, events, rows: baziTopics(N, r, c, events, 'วัน'), hours, nowH, good: stretches(hours, (l) => l >= 3), care: stretches(hours, (l) => l <= 1), week, star }
}
/** the next stretch that has not ended yet, or null */
export const nextStretch = (list, h) => list.find((s) => s.to > h) || null
/** the first thing to know about a period: a warning the chart itself shows, else anything it shows, else the first topic */
export function leadOf(rows) { return rows.find((x) => x.headline.startsWith('ระวัง') && x.reason?.startsWith('จุดที่เห็นในผัง')) ?? rows.find((x) => x.reason?.startsWith('จุดที่เห็นในผัง')) ?? rows[0] }
export const hourRows = (N, h) => baziTopics(N, h, h.c, eventsOf(N, h.c, 'ยาม'), 'ยาม')
export const tarotRows = (topics, id, rev) => topicRows(topics[id][rev ? 'reversed' : 'upright'])
