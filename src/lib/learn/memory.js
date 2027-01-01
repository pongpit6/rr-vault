/**
 * When a word comes back. FSRS-4.5 (open-spaced-repetition, free formula; written here from the published description, no code copied):
 * each word keeps two numbers, s = days until the chance to remember it falls to 90%, and f = how hard it is for him (1 to 10).
 * A word that goes well waits longer each time, one that was lost comes back tomorrow. Pure.
 *
 * The five boxes stay beside it, because "words learnt" (GOLD for every 100, quests, monuments) counts boxes: a box may only go up
 * when the old waiting time of that box is over, so the new timing can never make that count run faster than before.
 */
export const BOX_DAYS = [0, 1, 3, 7, 21, 60]
export const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE') }
export const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5)
const W = [0.5701, 1.4436, 4.1386, 10.9355, 5.1443, 1.2006, 0.8627, 0.0362, 1.629, 0.1342, 1.0166, 2.1174, 0.0839, 0.3204, 1.4676, 0.219, 2.8237]
const DECAY = -0.5, FACTOR = 19 / 81, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), r4 = (v) => Math.round(v * 1e4) / 1e4
/** the chance to remember after t days */
export const recall = (t, s) => (1 + (FACTOR * Math.max(0, t)) / s) ** DECAY
const d0 = (g) => clamp(W[4] - (g - 3) * W[5], 1, 10)
/** grade g: 1 forgotten, 2 with help, 3 known */
export function next(c, g, t) {
  if (!c) return { s: r4(W[g - 1]), f: r4(d0(g)) }
  const f = clamp(W[7] * W[4] + (1 - W[7]) * (c.f - W[6] * (g - 3)), 1, 10), R = recall(t, c.s)
  const s = g === 1 ? Math.min(c.s, W[11] * c.f ** -W[12] * ((c.s + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - R)))
    : c.s * (1 + Math.exp(W[8]) * (11 - c.f) * c.s ** -W[9] * (Math.exp(W[10] * (1 - R)) - 1) * (g === 2 ? W[15] : 1))
  return { s: r4(clamp(s, 0.1, 3650)), f: r4(f) }
}
/** the memory of a card; one from before the change starts from the waiting time it had earned */
export const memOf = (c) => (!c || !c.last ? null : c.s ? { s: c.s, f: c.f || 5 } : { s: Math.max(0.5, BOX_DAYS[Math.min(5, c.box || 1)] || 1), f: clamp(5 + (c.wrong || 0) * 0.4 - (c.right || 0) * 0.1, 2, 9) })
export const MAX_WAIT = 365
/** one answer: the new memory, the day it comes back, and the box beside it */
export function answer(c, g, today) {
  const old = memOf(c), t = c?.last ? Math.max(0, daysBetween(c.last, today)) : 0
  const m = old && t === 0 && c.seen ? old : next(old, g, t) // a second answer on the same day teaches nothing new about the days
  const wait = g === 1 ? 1 : clamp(Math.round(m.s), 1, MAX_WAIT)
  const was = c?.box || 0, ripe = !c?.last || today >= (c.bd || c.due || ''), box = g === 1 ? 1 : ripe ? Math.min(5, was + 1) : Math.max(1, was)
  return { s: g === 1 && old && t === 0 ? r4(Math.min(m.s, 1)) : m.s, f: m.f, due: addDays(today, wait), box, bd: box === was && !ripe ? c.bd || c.due : addDays(today, BOX_DAYS[box]) }
}
/** how likely he still knows it today; the most endangered first */
export const chance = (c, today) => { const m = memOf(c); return m ? recall(Math.max(0, daysBetween(c.last, today)), m.s) : 0 }
