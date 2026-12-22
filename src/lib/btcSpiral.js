/**
 * วงก้นหอย BTC (owner 22 Dec 2026): one turn = 4 calendar years, clockwise from the top (2009, 2013, 2017, 2021, 2025), distance from
 * the centre = price on a log scale, 16 mood phases of three months. After an idea by Rational Root; drawing, names and texts are ours.
 * The colour compares the price with what short-term holders paid. That on-chain figure is not in our free source, so it is ESTIMATED
 * from price alone (an 80-day exponential average) and always labelled "ประมาณ".
 */
import { GENESIS } from './powerlaw'
export const COST_DAYS = 80
export const PHASES = ['ศรัทธา', 'พักฐาน', 'ตื่นเต้น', 'เคลิ้มสุดขีด', 'ชะล่าใจ', 'ไม่ยอมรับ', 'ตื่นตระหนก', 'ยอมแพ้', 'หดหู่', 'อดทน', 'เงียบเหงา', 'ไม่เชื่อ', 'ลังเล', 'มีหวัง', 'ใจเย็น', 'มองบวก']
const DAY = 86400000, FIRST = 2009
const yearStart = (y) => Date.UTC(y, 0, 1)
/** days since genesis → turns since 1 Jan 2009 (2.25 = one year into the 2017 turn) */
export function turnAt(d) { const ms = GENESIS + d * DAY, y = new Date(ms).getUTCFullYear(); return (y + (ms - yearStart(y)) / (yearStart(y + 1) - yearStart(y)) - FIRST) / 4 }
/** the inverse, to the nearest day */
export function dayOfTurn(t) { const y = FIRST + t * 4, y0 = Math.floor(y + 1e-9); return (yearStart(y0) + (y - y0) * (yearStart(y0 + 1) - yearStart(y0)) - GENESIS) / DAY }
export const phaseOf = (t) => PHASES[Math.min(15, Math.floor((((t % 1) + 1) % 1) * 16 + 1e-9))]
export const cycleName = (k) => `${FIRST + k * 4}–${String(FIRST + k * 4 + 3).slice(2)}`

/** [[day, price]] → every day filled in, with the estimated cost, the gap (price ÷ cost − 1) and its z-score over the last four years */
export function spiralOf(hist, live = null, now = null) {
  if (!hist?.length) return []
  const rows = hist.slice()
  if (live && now) { const t = Math.floor(now); while (rows.length && rows[rows.length - 1][0] >= t) rows.pop(); rows.push([t, live]) }
  const out = [], k = 2 / (COST_DAYS + 1); let e = null, i = 0, p = rows[0][1]
  for (let d = rows[0][0]; d <= rows[rows.length - 1][0]; d++) {
    while (i < rows.length && rows[i][0] <= d) p = rows[i++][1]
    e = e == null ? p : e + k * (p - e)
    out.push({ d, p, cost: e, gap: p / e - 1, t: turnAt(d), z: 0 })
  }
  let sum = 0 // running sum of squares of ln(price ÷ cost) over 1,460 days
  const sq = out.map((r) => Math.log(r.p / r.cost) ** 2)
  for (let j = 0; j < out.length; j++) { sum += sq[j]; if (j >= 1460) sum -= sq[j - 1460]; const sd = Math.sqrt(Math.max(0, sum) / Math.min(j + 1, 1460)); out[j].z = Math.log(out[j].p / out[j].cost) / Math.max(sd, 0.05) }
  return out
}
/** the high (Aug of the first year … Feb) and the low (Oct of the second year … Mar) of every turn whose window is over */
export function turningPoints(rows) {
  const out = []; if (!rows.length) return out
  const last = rows[rows.length - 1].d, day = (y, m) => (Date.UTC(y, m, 1) - GENESIS) / DAY
  for (let y = FIRST; ; y += 4) {
    if (day(y, 7) > last) break
    for (const [kind, a, b] of [['top', day(y, 7), day(y + 1, 2)], ['low', day(y + 1, 9), day(y + 2, 3)]]) {
      if (b > last) continue
      const w = rows.filter((r) => r.d >= a && r.d < b); if (w.length < 60) continue
      out.push({ kind, ...w.reduce((m, r) => ((kind === 'top' ? r.p > m.p : r.p < m.p) ? r : m)) })
    }
  }
  return out
}
/** the same calendar moment in every earlier turn, and what the price did over the following year */
export function sameMoment(rows) {
  if (!rows.length) return []
  const at = (d) => (d >= rows[0].d && d <= rows[rows.length - 1].d ? rows[Math.round(d) - rows[0].d] || null : null), now = rows[rows.length - 1], out = []
  for (let k = Math.floor(now.t); k >= 0; k--) {
    const r = at(dayOfTurn(k + (now.t % 1))); if (!r) continue
    const y = at(r.d + 365); out.push({ k, d: r.d, p: r.p, gap: r.gap, after: y ? y.p / r.p - 1 : null, now: k === Math.floor(now.t) })
  }
  return out
}
/** radius 0…1 for a price; the scale grows with the price so a new high always fits */
export const RADIUS_LO = 0.03
export const outerPrice = (rows) => Math.max(1e6, ...rows.slice(-1500).map((r) => r.p * 1.6))
export const radiusOf = (p, hi = 1e6) => Math.max(0.03, (Math.log10(Math.max(p, RADIUS_LO)) - Math.log10(RADIUS_LO)) / (Math.log10(hi) - Math.log10(RADIUS_LO)))
/** the day under a point of the drawing: angle a (0…1 clockwise from the top) and radius r (0…1) → the nearest turn there */
export function pickAt(rows, a, r, hi, only = null) {
  let best = null
  for (let k = 0; k <= Math.floor(rows[rows.length - 1].t); k++) {
    if (only != null && k !== only) continue
    const i = Math.round(dayOfTurn(k + a)) - rows[0].d, x = rows[i]; if (!x) continue
    const e = Math.abs(radiusOf(x.p, hi) - r); if (!best || e < best.e) best = { e, i }
  }
  return best && best.e < 0.16 ? rows[best.i] : null
}
const STOPS = [[-2, [190, 18, 60]], [-0.8, [244, 114, 82]], [0, [250, 204, 21]], [0.8, [132, 204, 22]], [2, [22, 163, 74]]]
export function gapColor(z) {
  const x = Math.max(-2, Math.min(2, z))
  for (let i = 1; i < STOPS.length; i++) if (x <= STOPS[i][0]) { const [a, A] = STOPS[i - 1], [b, B] = STOPS[i], u = (x - a) / (b - a); return `rgb(${A.map((v, j) => Math.round(v + (B[j] - v) * u)).join(',')})` }
  return 'rgb(22,163,74)'
}
