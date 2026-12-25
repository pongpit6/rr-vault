/** สรุปสัปดาห์ (owner 22 Dec 2026): one week, Monday to Sunday, in a minute: money, habits, game. Read-only sums of rows already
 *  recorded: spending = kind "expense", income = kind "income", exactly as the home page counts them. */
import { addDaysISO } from './bkkDate'
import { HABITS, countsOf } from './habits'
import { round2 } from './format'

export const mondayOf = (iso) => addDaysISO(iso, -((new Date(iso + 'T12:00:00Z').getUTCDay() + 6) % 7))
/** which week to show: on Sunday the week that is ending, any other day the one before */
export const reviewMonday = (today) => { const m = mondayOf(today); return addDaysISO(m, 6) === today ? m : addDaysISO(m, -7) }
/** the card shows itself on Sunday and Monday */
export const reviewDay = (today) => { const d = new Date(today + 'T12:00:00Z').getUTCDay(); return d === 0 || d === 1 }

export function moneyOf(txns, mon) {
  const days = Array.from({ length: 7 }, (_, i) => ({ d: addDaysISO(mon, i), out: 0 })), end = days[6].d, byCat = {}; let out = 0, inc = 0, n = 0
  for (const t of txns) { if (t.date < mon || t.date > end) continue; if (t.kind === 'income') inc += t.amount; if (t.kind === 'expense') { out += t.amount; n++; byCat[t.category || 'cat-uncat'] = (byCat[t.category || 'cat-uncat'] || 0) + t.amount; days.find((x) => x.d === t.date).out += t.amount } }
  return { out: round2(out), inc: round2(inc), n, days: days.map((x) => ({ ...x, out: round2(x.out) })), top: Object.entries(byCat).map(([id, v]) => ({ id, v: round2(v) })).sort((a, b) => b.v - a.v).slice(0, 3) }
}
export function habitsOf(days, noSpend, mon, today) {
  const ctx = { noSpend }, list = Array.from({ length: 7 }, (_, i) => addDaysISO(mon, i))
  const rows = HABITS.map((h) => { const marks = list.map((d) => (d > today ? null : countsOf(h.id, { date: d, ...(days[d] || {}) }, ctx))); return { ...h, marks, n: marks.filter(Boolean).length } })
  return { rows, total: rows.reduce((a, r) => a + r.n, 0), daysActive: list.filter((d, i) => rows.some((r) => r.id !== 'nospend' && r.marks[i])).length }
}
/** FIAT and EXP written in the adventure log of that week */
export function gameOf(log, mon) {
  const end = addDaysISO(mon, 6); let fiat = 0, xp = 0, n = 0
  for (const d of log || []) { if (d.day < mon || d.day > end) continue; for (const e of d.items) { n++; for (const m of String(e.amount || '').matchAll(/([+\-−]?)\s*([\d,]+)\s*(FIAT|E?XP)/g)) { const v = +m[2].replace(/,/g, '') * (m[1] === '-' || m[1] === '−' ? -1 : 1); if (v > 0) { if (m[3] === 'FIAT') fiat += v; else xp += v } } } }
  return { fiat, xp, n }
}
export function reviewOf({ txns = [], days = {}, noSpend = {}, log = [], today, mon = reviewMonday(today) }) {
  const now = moneyOf(txns, mon), was = moneyOf(txns, addDaysISO(mon, -7)), hb = habitsOf(days, noSpend, mon, today), hb0 = habitsOf(days, noSpend, addDaysISO(mon, -7), today)
  const core = hb.rows.filter((r) => r.id !== 'nospend'), best = [...core].sort((a, b) => b.n - a.n)[0], next = [...core].sort((a, b) => a.n - b.n).find((r) => r.n < 5) || null
  return { mon, end: addDaysISO(mon, 6), money: { ...now, was: was.out, diff: was.out ? (now.out - was.out) / was.out : null }, habits: { ...hb, was: hb0.total, best: best?.n ? best : null }, game: gameOf(log, mon), next }
}
