import { useMemo } from 'react'
import { liveVocab, useStore, selectList } from '../store'
import { todayISO } from './format'
import { learntOf } from './vocab'
import { pathStats } from './course'
import { bkkDayOf, bkNow, addDaysISO as addBkk } from './bkkDate'

/**
 * Daily habits. Each day is its own synced item (id `hd-YYYY-MM-DD`, kind 'habitday') so two devices
 * editing different days never clash. Books are 'book' items, vocabulary progress lives in one 'vocab' item,
 * and transient state (asleep since…, last meal) in 'habit-state'.
 *
 * Economy: doing a habit pays FIAT (capped per day, ×up to 2 for streaks). GOLD only comes from milestones:
 * streak 7/30/100 (once each per habit, then every further 100), finishing a book, every 100 words learnt,
 * and one weekly quest (any habit on 5 of 7 days).
 */
export const HABITS = [
  { id: 'read', name: 'อ่านหนังสือ', short: 'อ่าน', emoji: '📖', color: '#4f46e5' },
  { id: 'exercise', name: 'ออกกำลังกาย', short: 'ออกกำลัง', emoji: '💪', color: '#f97316' },
  { id: 'meditate', name: 'นั่งสมาธิ', short: 'สมาธิ', emoji: '🧘', color: '#0d9488' },
  { id: 'sleep', name: 'นอนหลับ', short: 'นอน', emoji: '😴', color: '#7c3aed' },
  { id: 'nocarb', name: 'ไม่กินแป้ง/น้ำตาล', short: 'ไม่แป้ง', emoji: '🥗', color: '#16a34a' },
  { id: 'vocab', name: 'เรียนภาษา', short: 'ภาษา', emoji: '🔤', color: '#0284c7' },
  { id: 'nospend', name: 'ไม่ใช้เงิน', short: 'ไม่ใช้เงิน', emoji: '✨', color: '#d97706' },
]
export const HABIT_BY_ID = Object.fromEntries(HABITS.map((h) => [h.id, h]))
export const MOVES = [
  { id: 'push', name: 'วิดพื้น', emoji: '🙌' },
  { id: 'squat', name: 'สควอท', emoji: '🦵' },
  { id: 'sit', name: 'ซิทอัพ', emoji: '🔥' },
]
export const SETS = 4, REPS = 25
export const BACKFILL_DAYS = 7 // forgot to tap? you can fix the last 7 days
export const SLEEP_TARGET = '21:30'
export const DAILY_FIAT_CAP = 150

const dayId = (d) => `hd-${d}`
/** Bangkok calendar day of a moment (Date or timestamp) — one clock for the whole app */
export const isoOf = (d) => bkkDayOf(d)
export const addDays = (iso, n) => addBkk(iso, n)
const hm = (iso) => { const d = bkNow(iso); return d.getHours() * 60 + d.getMinutes() }
const minsOf = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m }

/** Did this day count for habit h? (and how strongly, 0–1) */
export function doneOf(h, day = {}, ctx = {}) {
  switch (h) {
    case 'read': return (day.read?.pages || 0) > 0 ? 1 : 0
    case 'exercise': { const ex = day.exercise || {}; const sets = MOVES.reduce((s, m) => s + Math.min(SETS, ex[m.id] || 0), 0); return ex.rest ? 0 : sets / (SETS * MOVES.length) }
    case 'meditate': return (day.meditate || 0) >= 5 ? 1 : 0
    case 'sleep': return day.sleep?.hours >= 6 ? 1 : 0
    case 'nocarb': return day.nocarb ? 1 : 0
    case 'vocab': return (day.vocab?.rounds || 0) > 0 ? 1 : 0
    case 'nospend': return ctx.noSpend?.[day.date] ? 1 : 0
    default: return 0
  }
}

/** a partial exercise day keeps the streak alive from this share of the sets */
export const EX_STREAK_MIN = 0.5
/** Does this day count toward streaks, totals and chests? Exercise needs half the sets; the rest any amount. */
export const countsOf = (h, day = {}, ctx = {}) => (h === 'exercise' ? doneOf(h, day, ctx) >= EX_STREAK_MIN : doneOf(h, day, ctx) > 0)

/** FIAT for one habit on one day (before streak multiplier and the daily cap). */
export function fiatOf(h, day = {}, ctx = {}) {
  switch (h) {
    case 'read': return Math.min(30, Math.round(day.read?.pages || 0))
    case 'exercise': { const f = doneOf('exercise', day); return Math.round(f * 24 + (f >= 1 ? 6 : 0)) }
    case 'meditate': { const m = day.meditate || 0; return m >= 5 ? Math.min(30, 15 + (m - 5) * 2) : 0 }
    case 'sleep': { const s = day.sleep; if (!s?.hours) return 0; return (s.hours >= 8 ? 30 : s.hours >= 6 ? 15 : 0) + (s.onTime ? 10 : 0) }
    case 'nocarb': return day.nocarb ? 20 : 0
    case 'vocab': return Math.min(30, (day.vocab?.rounds || 0) * 10)
    default: return 0 // no-spend pays through its own button (rpg.markNoSpend)
  }
}

const MILESTONES = [[7, 1], [30, 3], [100, 10]]
/** GOLD earned from a habit's best streak: 7→1, 30→3, 100→10, then +10 per further 100. */
export const streakGold = (best) => MILESTONES.reduce((s, [n, g]) => s + (best >= n ? g : 0), 0) + (best >= 200 ? Math.floor((best - 100) / 100) * 10 : 0)

export function computeHabits({ days = {}, books = [], vocab = {}, state = {}, noSpend = {}, today = todayISO() }) {
  const ctx = { noSpend }
  const get = (d) => ({ date: d, ...(days[d] || {}) })
  const out = {}
  // rest days ("พักวันนี้" for the whole day, or the exercise rest toggle) pause a streak without breaking it
  const restOf = (id, day) => id !== 'nospend' && !!(day.pause || (id === 'exercise' && day.exercise?.rest))
  const recorded = Object.keys(days).concat(Object.keys(noSpend)).filter(Boolean).sort()
  const first = recorded[0] || today
  for (const h of HABITS) {
    // current streak: today counts if done, otherwise it is still "open" and yesterday's run stands
    let cur = 0
    let d = countsOf(h.id, get(today), ctx) ? today : addDays(today, -1)
    for (let guard = 0; guard < 2000 && d >= first; guard++) {
      const day = get(d)
      if (countsOf(h.id, day, ctx)) cur++
      else if (!restOf(h.id, day)) break
      d = addDays(d, -1)
    }
    // best streak + totals, walking every calendar day since the first record
    let best = 0, run = 0, total = 0
    for (let x = first, guard = 0; x <= today && guard < 4000; x = addDays(x, 1), guard++) {
      const day = get(x)
      if (countsOf(h.id, day, ctx)) { total++; run++; best = Math.max(best, run) } else if (!restOf(h.id, day) && x !== today) run = 0
    }
    best = Math.max(best, cur)
    // last 30 days hit-rate (rest days are left out of the count)
    let hit = 0, counted = 0
    for (let i = 0; i < 30; i++) { const day = get(addDays(today, -i)); if (restOf(h.id, day)) continue; counted++; hit += countsOf(h.id, day, ctx) ? 1 : 0 }
    out[h.id] = { ...h, today: doneOf(h.id, get(today), ctx), rest: restOf(h.id, get(today)), streak: cur, best, total, rate30: counted ? hit / counted : 0, gold: streakGold(best) }
  }
  // FIAT: per day, capped, with a streak multiplier from that day's run (approximated by the current streak for today)
  let fiat = 0
  const fiatDays = {} // FIAT by day (before the town boost), so the gym boost only counts from the day it was built (town.js)
  for (const [d, day] of Object.entries(days)) {
    let f = 0
    for (const h of HABITS) f += fiatOf(h.id, { date: d, ...day }, ctx)
    fiat += Math.min(DAILY_FIAT_CAP, f)
    if (f > 0) fiatDays[d] = Math.min(DAILY_FIAT_CAP, f)
  }
  const mult = 1 + Math.min(30, Math.max(...HABITS.map((h) => out[h.id].streak))) / 30 // up to ×2
  const todayFiat = Math.min(DAILY_FIAT_CAP, HABITS.reduce((s, h) => s + fiatOf(h.id, get(today), ctx), 0))
  fiat = Math.round(fiat + todayFiat * (mult - 1))
  if (todayFiat * (mult - 1)) fiatDays[today] = (fiatDays[today] || 0) + todayFiat * (mult - 1)

  // reading
  const finished = books.filter((b) => b.finishedAt).sort((a, b) => b.finishedAt.localeCompare(a.finishedAt))
  const reading = books.filter((b) => !b.finishedAt && !b.dropped)
  const pagesTotal = Object.values(days).reduce((s, d) => s + (d.read?.pages || 0), 0)
  // exercise
  const reps = Object.values(days).reduce((s, d) => { for (const m of MOVES) s[m.id] += Math.min(SETS, d.exercise?.[m.id] || 0) * REPS; return s }, { push: 0, squat: 0, sit: 0 })
  // meditation & sleep
  const medMin = Object.values(days).reduce((s, d) => s + (d.meditate || 0), 0)
  const sleeps = Object.entries(days).filter(([, d]) => d.sleep?.hours).sort(([a], [b]) => a.localeCompare(b)).map(([date, d]) => ({ date, ...d.sleep }))
  const last7 = sleeps.filter((s) => s.date > addDays(today, -7))
  const avgSleep = last7.length ? last7.reduce((s, x) => s + x.hours, 0) / last7.length : null
  // vocab
  const cards = vocab.cards || {}
  const learnt = learntOf({ ...vocab, cards })

  // weekly quest: any habit on ≥5 days of a week (Mon–Sun) → 1 GOLD; each rest day lowers the bar by one (never below 3)
  const weeks = new Map(), pauses = new Map()
  for (const d of Object.keys(days)) {
    const dt = new Date(d + 'T12:00:00'), mon = addDays(d, -((dt.getDay() + 6) % 7))
    if (HABITS.some((h) => h.id !== 'nospend' && doneOf(h.id, get(d), ctx) > 0)) weeks.set(mon, (weeks.get(mon) || 0) + 1)
    else if (days[d]?.pause) pauses.set(mon, (pauses.get(mon) || 0) + 1)
  }
  const weekGoal = (mon) => Math.max(3, 5 - (pauses.get(mon) || 0))
  const thisMon = addDays(today, -((new Date(today + 'T12:00:00').getDay() + 6) % 7))
  const weeklyGold = [...weeks.entries()].filter(([mon, n]) => n >= weekGoal(mon) && mon <= thisMon).length
  const thisWeek = weeks.get(thisMon) || 0
  const thisWeekGoal = weekGoal(thisMon)

  const gold = HABITS.reduce((s, h) => s + out[h.id].gold, 0) + finished.length * 2 + Math.floor(learnt / 100) + Object.keys(vocab.courseSets || {}).length + weeklyGold

  // life rank: average 30-day hit-rate of the six personal habits
  const core = HABITS.filter((h) => h.id !== 'nospend')
  const life = core.reduce((s, h) => s + out[h.id].rate30, 0) / core.length
  const lifeRank = life >= 0.8 ? { id: 'hero', name: 'วีรบุรุษแห่งวินัย', emoji: '🦸' } : life >= 0.6 ? { id: 'knight', name: 'อัศวินแห่งนิสัย', emoji: '🛡️' } : life >= 0.35 ? { id: 'squire', name: 'ผู้ฝึกตน', emoji: '⚔️' } : { id: 'novice', name: 'เริ่มต้นการเดินทาง', emoji: '🌱' }

  const activeDays = Object.keys(days).filter((d) => HABITS.some((h) => h.id !== 'nospend' && doneOf(h.id, get(d), ctx) > 0))
  return {
    by: out, activeDays, fiat, fiatDays, todayFiat, mult, gold, weeklyGold, thisWeek, thisWeekGoal, paused: !!days[today]?.pause, life, lifeRank,
    reading, finished, pagesTotal, reps, medMin, sleeps, avgSleep, learnt, sleeping: state.sleeping || null,
    lastMeal: state.lastMeal || null, eating: state.eating || null, fastHours: state.fastHours || 16, path: pathStats(vocab),
  }
}

/* ---------- hook + actions ---------- */
export function useHabits() {
  const items = useStore((s) => s.items)
  const put = useStore((s) => s.put)
  const rpgNoSpend = useStore((s) => s.items.rpg?.data?.noSpend) || {}
  const days = useMemo(() => Object.fromEntries(selectList(items, 'habitday').map((d) => [d.date, d])), [items])
  const books = useMemo(() => selectList(items, 'book'), [items])
  const vocab = items.vocab && !items.vocab.deleted ? items.vocab.data : {}
  const state = items['habit-state'] && !items['habit-state'].deleted ? items['habit-state'].data : {}
  const today = todayISO()
  const H = useMemo(() => computeHabits({ days, books, vocab, state, noSpend: rpgNoSpend, today }), [days, books, vocab, state, rpgNoSpend, today])

  const dayOf = (d = today) => ({ date: d, ...(useStore.getState().items[dayId(d)]?.data || {}) })
  const patchDay = (patch, d = today) => { const cur = dayOf(d); put('habitday', { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch), id: dayId(d), date: d }) }
  const patchState = (p) => put('habit-state', { ...(useStore.getState().items['habit-state']?.data || {}), ...p, id: 'habit-state' })
  const allMeals = () => mealsOf(Object.fromEntries(selectList(useStore.getState().items, 'habitday').map((d) => [d.date, d])))
  const addMeal = (start, end) => {
    const last = useStore.getState().items['habit-state']?.data?.lastMeal
    if (!last || end > last) patchState({ lastMeal: end })
    const m = start ? { start, end } : end
    patchDay((c) => ({ meals: [...(c.meals || []), m].sort((x, y) => mealOf(x).end.localeCompare(mealOf(y).end)).slice(-8) }), isoOf(new Date(start || end)))
  }

  return {
    ...H, days, books, vocab, state, today, dayOf, patchDay,
    // exercise: +1 set of a move (or set exact), rest day toggle
    addSet: (move, d) => patchDay((c) => ({ exercise: { ...(c.exercise || {}), rest: false, [move]: Math.min(SETS, ((c.exercise || {})[move] || 0) + 1) } }), d),
    setSets: (move, n, d) => patchDay((c) => ({ exercise: { ...(c.exercise || {}), rest: false, [move]: Math.max(0, Math.min(SETS, n)) } }), d),
    allSets: (d) => patchDay({ exercise: { push: SETS, squat: SETS, sit: SETS, rest: false, done: true } }, d),
    // "จบวันนี้แค่นี้": lock today's sets as final (partial days still pay their share); call again to edit
    finishExercise: (d) => patchDay((c) => ({ exercise: { ...(c.exercise || {}), rest: false, done: !(c.exercise || {}).done } }), d),
    restDay: (d) => patchDay((c) => ({ exercise: { ...(c.exercise || {}), rest: !(c.exercise || {}).rest } }), d),
    addMeditation: (min, d) => patchDay((c) => ({ meditate: Math.round((c.meditate || 0) + min) }), d),
    togglePause: (d) => patchDay((c) => ({ pause: !c.pause }), d),
    toggleNoCarb: (d) => patchDay((c) => ({ nocarb: !c.nocarb }), d),
    // sleep: bed now → wake now (sleep is credited to the wake day)
    goToBed: (at = new Date().toISOString()) => patchState({ sleeping: at }),
    cancelBed: () => patchState({ sleeping: null }),
    wakeUp: (at = new Date().toISOString(), bedAt) => {
      const bed = bedAt || useStore.getState().items['habit-state']?.data?.sleeping
      if (!bed) return null
      const hours = Math.max(0, (new Date(at) - new Date(bed)) / 3600000)
      if (hours > 16) { patchState({ sleeping: null }); return null }
      const b = hm(bed), onTime = b >= 18 * 60 ? b <= minsOf(SLEEP_TARGET) : false
      const wakeDay = isoOf(new Date(at))
      patchDay({ sleep: { bed, wake: at, hours: Math.round(hours * 10) / 10, onTime } }, wakeDay)
      patchState({ sleeping: null })
      return { hours, onTime }
    },
    setSleep: (bed, wake) => {
      const hours = Math.max(0, (new Date(wake) - new Date(bed)) / 3600000)
      const b = hm(bed), onTime = b >= 18 * 60 ? b <= minsOf(SLEEP_TARGET) : false
      patchDay({ sleep: { bed, wake, hours: Math.round(hours * 10) / 10, onTime } }, isoOf(new Date(wake)))
    },
    // meals: { start, end } (old saves keep a bare end time). The fasting clock runs from the latest meal's end.
    ateNow: (at = new Date().toISOString()) => addMeal(null, at),
    addMeal: (start, end) => addMeal(start, end),
    startMeal: (at = new Date().toISOString()) => patchState({ eating: at }),
    finishMeal: (at = new Date().toISOString()) => {
      const st = useStore.getState().items['habit-state']?.data?.eating
      if (!st) return null
      const end = at < st ? st : at
      addMeal(st, end); patchState({ eating: null })
      return { start: st, end, mins: Math.round((new Date(end) - new Date(st)) / 60000) }
    },
    cancelMeal: () => patchState({ eating: null }),
    removeMeal: (d, i) => {
      patchDay((c) => ({ meals: (c.meals || []).filter((_, j) => j !== i) }), d)
      // the fasting clock follows whatever meal is now the latest
      setTimeout(() => { const all = allMeals(); patchState({ lastMeal: all.length ? all[all.length - 1].end : null }) }, 0)
    },
    // backfill: mark a habit done / not done on a day in the last 7 days (forgot to tap)
    canBackfill: (d) => d <= today && d >= addDays(today, -BACKFILL_DAYS),
    setDone: (id, d, on, v = {}) => {
      if (!(d <= today && d >= addDays(today, -BACKFILL_DAYS))) return
      const patch = {
        exercise: () => ({ exercise: on ? { push: SETS, squat: SETS, sit: SETS, rest: false } : {} }),
        meditate: () => ({ meditate: on ? Math.max(5, Math.round(v.min || 10)) : 0 }),
        nocarb: () => ({ nocarb: !!on }),
        read: (c) => ({ read: on ? { pages: Math.max(1, Math.round(v.pages || 10)), books: c.read?.books || [] } : null }),
        vocab: (c) => ({ vocab: on ? { rounds: Math.max(1, c.vocab?.rounds || 0), correct: c.vocab?.correct || 0, total: c.vocab?.total || 0 } : null }),
        sleep: () => {
          if (!on) return { sleep: null }
          // bed "HH:MM" the night before (or same day after midnight), wake "HH:MM" on day d
          const [bh, bm] = (v.bed || '21:30').split(':').map(Number), [wh, wm] = (v.wake || '05:30').split(':').map(Number)
          const wake = new Date(`${d}T${String(wh).padStart(2, '0')}:${String(wm).padStart(2, '0')}:00+07:00`) // times are Bangkok wall-clock
          let gap = (wh * 60 + wm) - (bh * 60 + bm); if (gap <= 0) gap += 1440
          const bed = new Date(+wake - gap * 60000)
          const hours = Math.round(((wake - bed) / 3600000) * 10) / 10
          const b = bh * 60 + bm, onTime = b >= 18 * 60 ? b <= minsOf(SLEEP_TARGET) : false
          return { sleep: { bed: bed.toISOString(), wake: wake.toISOString(), hours, onTime } }
        },
      }[id]
      if (patch) patchDay(patch, d)
    },
    setFastHours: (n) => patchState({ fastHours: n }),
    // reading
    saveBook: (b) => put('book', { started: today, page: 0, ...b }),
    readTo: (book, page, d = today) => {
      const to = Math.max(0, Math.min(book.pages || 99999, Math.round(page)))
      const delta = Math.max(0, to - (book.page || 0))
      const done = book.pages && to >= book.pages
      put('book', { ...book, page: to, log: [...(book.log || []), { date: d, page: to }].slice(-400), finishedAt: done ? (book.finishedAt || d) : null })
      if (delta) patchDay((c) => ({ read: { pages: (c.read?.pages || 0) + delta, books: [...new Set([...(c.read?.books || []), book.id])] } }), d)
      return { delta, done }
    },
    // vocab
    saveVocab: (v) => put('vocab', { ...vocabBase(), ...v, id: 'vocab' }),
    vocabRound: (correct, total, d = today) => patchDay((c) => ({ vocab: { rounds: (c.vocab?.rounds || 0) + 1, correct: (c.vocab?.correct || 0) + correct, total: (c.vocab?.total || 0) + total } }), d),
  }
}

/** what a save of the lessons builds on. After a reset: nothing, marked with the moment of that reset, which is the same on every device */
export const vocabBase = () => { const i = useStore.getState().items.vocab; return i?.deleted ? { born: i.rev } : liveVocab() }
/** a stored meal: { start, end } or (older saves) a bare end time */
export const mealOf = (x) => (typeof x === 'string' ? { start: null, end: x } : x)
/** every meal in date order, each with how long it took and how long you had fasted before it */
export function mealsOf(days = {}) {
  const all = Object.entries(days).flatMap(([d, day]) => (day.meals || []).map((x, i) => ({ ...mealOf(x), date: d, i }))).sort((a, b) => a.end.localeCompare(b.end))
  return all.map((m, k) => {
    const prev = all[k - 1], from = m.start || m.end
    return { ...m, mins: m.start ? Math.round((new Date(m.end) - new Date(m.start)) / 60000) : null, fastBefore: prev ? Math.max(0, (new Date(from) - new Date(prev.end)) / 3600000) : null }
  })
}

/** Hours since the last meal and when the eating window opens again. */
export function fastingOf(lastMeal, fastHours = 16, now = Date.now()) {
  if (!lastMeal) return null
  const since = (now - new Date(lastMeal)) / 3600000
  const next = new Date(new Date(lastMeal).getTime() + fastHours * 3600000)
  return { since, next, done: since >= fastHours, pct: Math.min(1, since / fastHours) }
}

/* vocabulary engine: see ./vocab.js */

/** one line describing what was done on a day for habit h (calendar tooltips and day panels) */
export function dayDetail(h, date, day = {}, ctx = {}) {
  const t = (iso) => new Date(iso).toLocaleTimeString('th-TH', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' })
  switch (h) {
    case 'read': return day.read?.pages ? `อ่าน ${day.read.pages} หน้า` : 'ไม่ได้อ่าน'
    case 'exercise': { const ex = day.exercise || {}; if (ex.rest) return 'วันพักกล้ามเนื้อ'; const parts = MOVES.map((m) => `${m.name} ${Math.min(SETS, ex[m.id] || 0)}/${SETS}`); const f = doneOf('exercise', day); return f > 0 ? `${parts.join(' · ')} (${Math.round(f * 100)}%)` : 'ไม่ได้ออกกำลังกาย' }
    case 'meditate': return day.meditate ? `นั่งสมาธิ ${day.meditate} นาที` : 'ไม่ได้นั่งสมาธิ'
    case 'sleep': { const s = day.sleep; return s?.hours ? `${s.bed ? `เข้านอน ${t(s.bed)} · ` : ''}${s.wake ? `ตื่น ${t(s.wake)} · ` : ''}${s.hours} ชม.${s.onTime ? ' · นอนตรงเวลา' : ''}` : 'ไม่มีบันทึกการนอน' }
    case 'nocarb': { const n = (day.meals || []).length; return `${day.nocarb ? 'ไม่กินแป้ง/น้ำตาล ✓' : 'ไม่ได้กด “ไม่กินแป้ง”'}${n ? ` · กิน ${n} มื้อ` : ''}` }
    case 'vocab': return day.vocab?.rounds ? `เรียนภาษา ${day.vocab.rounds} รอบ` : 'ไม่ได้เรียนภาษา'
    case 'nospend': return ctx.noSpend?.[date] ? 'วันไม่ใช้เงิน ✓' : 'ไม่ได้บันทึกเป็นวันไม่ใช้เงิน'
    default: return ''
  }
}
