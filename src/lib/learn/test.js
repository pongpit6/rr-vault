/**
 * Two kinds of tests. Pure; rnd comes from outside.
 *
 * 1. Where to begin (place): at most 5 questions for each side, listening, reading, words, sentences. It begins at the step he guesses and goes up or down:
 *    a step counts when 2 answers in it are right, and is given up at 2 that are not ("ไม่รู้" is not wrong, only not known). He may stop at any time.
 *    The questions come from the lessons, which a newcomer has not seen. It only says where the road should begin; it proves nothing.
 *
 * 2. The exam of a step (exam): 32 questions that stand in no lesson, 8 for each side; passed = 26 of 32 and at least 6 of 8 in each side
 *    (a guesser with four options reaches 6 of 8 about four times in a thousand). Without a voice on the device listening is left out and the result says so:
 *    20 of 24. Questions he has not seen yet come first (24 a side: three exams without a repeat). Passed → the lessons of the step count as passed by exam (skip: no EXP, as
 *    the old test). Seven days later 12 other questions ask whether it stayed: 9 are enough; less names the sides to look at again, nothing is taken away.
 *    8 questions a side are a rough sign, not a certificate: the screens never name CEFR, JLPT, HSK or TOPIK as a result.
 */
import { todayISO } from '../format'
import { addDays } from './memory'
import { askWord, fromLesson, mix, open as isOpenQ, wordOf } from './ask'
import { SKILLS, learnOf, studied, withLearn } from './state'
const K = Object.keys(SKILLS)

/* ---------- where to begin ---------- */
export const PLACE_MAX = 5
export function placeBank(path, lang, voice = true, rnd = Math.random) {
  const B = {}; for (const k of K) B[k] = { 1: [], 2: [], 3: [], 4: [] }
  for (const l of path.LESSONS) { if (!l.body) continue; const s = l.sec, W = l.body.words.map((r) => wordOf(lang, r, l.id))
    l.body.dialog.qs.forEach((d, i) => B.r[s].push({ ...fromLesson(d, l, `q${i}`, lang, voice), lines: l.body.dialog.lines, show: 1, skill: 'r' }))
    W.forEach((w, i) => i % 3 === 0 && B.v[s].push(askWord(w, 'see', W, rnd, voice)))
    ;[...l.body.drills.map((d, i) => [d, `d${i}`]), ...l.body.tasks.flatMap((t, ti) => t.qs.map((d, i) => [d, `t${ti}.${i}`, t]))].forEach(([d, p, t]) => { if (isOpenQ(d) || d.k === 'type') return; const x = { ...fromLesson(d, l, p, lang, voice), ...(t ? { brief: t.brief, data: t.data || '' } : {}) }; if (d.k === 'listen') { if (voice) B.l[s].push({ ...x, skill: 'l' }) } else if (!t) B.g[s].push({ ...x, skill: 'g' }) })
  }
  for (const k of K) for (const s of [1, 2, 3, 4]) { const all = mix(B[k][s], rnd), sure = (x) => !x.o || x.o.length > 2; B[k][s] = [...all.filter(sure), ...all.filter((x) => !sure(x))] } // true or false can be guessed: only when nothing else is left
  return B
}
export const placeBegin = (guess = 1, voice = true) => ({ at: Object.fromEntries(K.filter((k) => voice || k !== 'l').map((k) => [k, { s: guess, r: {}, w: {}, n: 0, top: 0, low: 5, end: false }])), turn: 0, n: 0, used: [] })
/** the next question, or null when every side is settled */
export function placeNext(P, B) { const ks = Object.keys(P.at); for (let i = 0; i < ks.length; i++) { const k = ks[(P.turn + i) % ks.length], a = P.at[k]; if (a.end) continue; const x = B[k][a.s].find((z) => !P.used.includes(z.key)); if (x) return { k, x }; a.end = true } return null }
export function placeAnswer(P, k, key, ok) {
  const a = { ...P.at[k], r: { ...P.at[k].r }, w: { ...P.at[k].w } }, s = a.s; a.n++; if (ok) a.r[s] = (a.r[s] || 0) + 1; else a.w[s] = (a.w[s] || 0) + 1
  if ((a.r[s] || 0) >= 2) { a.top = Math.max(a.top, s); if (s >= 4 || a.low <= s + 1) a.end = true; else a.s = s + 1 } else if ((a.w[s] || 0) >= 2) { a.low = Math.min(a.low, s); if (s <= 1 || a.top >= s - 1) a.end = true; else a.s = s - 1 }
  if (a.n >= PLACE_MAX) a.end = true
  const ks = Object.keys(P.at); return { ...P, at: { ...P.at, [k]: a }, n: P.n + 1, used: [...P.used, key], turn: (ks.indexOf(k) + 1) % ks.length }
}
/** the side's step (0..4) and where the road should begin: after what both words and sentences carry, one step back when reading lags behind */
export function placeResult(P) { const prof = Object.fromEntries(Object.entries(P.at).map(([k, a]) => [k, a.top])), base = Math.min(prof.v ?? 0, prof.g ?? 0), sec = Math.min(4, Math.max(1, base + 1)); return { prof, sec: (prof.r ?? base) < base - 1 ? Math.max(1, sec - 1) : sec } }

/* ---------- the exam of a step ---------- */
export const EX_N = 8, EX_SIDE = 6, KEEP_N = 3, KEEP_OK = 9, KEEP_DAYS = 7, FIX_DAYS = 3
const loaders = import.meta.glob('../../data/exam/*.js')
const banks = {}
export async function loadExam(lang, sec) { const k = `${lang}${sec}`; if (!banks[k]) { const f = loaders[`../../data/exam/${k}.js`]; banks[k] = f ? (await f()).default.map((x, i) => ({ ...x, key: `e:${k}:${i}` })) : [] } return banks[k] }
export const examOf = (v, lang, sec) => learnOf(v, lang).exam?.[sec] || {}
/** a raw line of the bank as a question of the screens */
export const asQ = (x) => ({ key: x.key, skill: x.s, why: x.why, k: x.s === 'l' ? 'listen' : x.k === 'order' ? 'order' : 'choose', q: x.k === 'order' ? x.th : x.q, ...(x.k === 'order' ? { sub: 'เรียงเป็นประโยค', a: x.a, toks: String(x.a[0]).split(/\s+/) } : { o: x.o, a: x.a }), ...(x.say ? { say: x.say } : {}), ...(x.text ? { text: x.text } : {}), ...(x.th && x.k !== 'order' ? { sub: x.th } : {}) })
/** n of a side: the ones not seen first, then the ones seen longest ago */
function draw(bank, seen, side, n, rnd) { const all = mix(bank.filter((x) => x.s === side), rnd), at = new Map(seen.map((k, i) => [k, i])); return all.sort((a, b) => (at.has(a.key) ? at.get(a.key) : -1) - (at.has(b.key) ? at.get(b.key) : -1)).slice(0, n) }
const shuffled = (x, rnd) => { if (x.k === 'order' || !x.o) return x; const right = x.o[x.a], o = mix(x.o, rnd); return { ...x, o, a: o.indexOf(right) } }
export function examPaper(bank, v, lang, sec, { voice = true, keep = false, rnd = Math.random } = {}) { const seen = examOf(v, lang, sec).seen || []; return ['v', 'g', 'r', 'l'].filter((k) => voice || k !== 'l').flatMap((k) => draw(bank, seen, k, keep ? KEEP_N : EX_N, rnd)).map((x) => asQ(shuffled(x, rnd))) }
/** answers = [{ k: side, ok, key }] */
export function mark(answers, keep = false) { const side = {}; for (const a of answers) { const s = (side[a.k] ||= { ok: 0, n: 0 }); s.n++; if (a.ok) s.ok++ } const total = answers.filter((a) => a.ok).length, n = answers.length, sides = Object.keys(side), need = keep ? Math.ceil(n * 0.75) : n === EX_N * 4 ? 26 : Math.ceil(n * 0.83); return { side, total, n, need, ok: n > 0 && total >= need && (keep || sides.every((k) => side[k].ok >= EX_SIDE)), weak: sides.filter((k) => (keep ? side[k].ok < 2 : side[k].ok < EX_SIDE)), ear: !!side.l } }
export function finishExam(v, lang, sec, answers, { keep = false, path = null, today = todayISO() } = {}) {
  const E = examOf(v, lang, sec), R = mark(answers, keep), all = learnOf(v, lang).exam || {}, keys = answers.map((a) => a.key), seen = [...(E.seen || []).filter((k) => !keys.includes(k)), ...keys]
  const row = { d: today, t: R.total, n: R.n, s: Object.fromEntries(Object.entries(R.side).map(([k, x]) => [k, x.ok])), ok: R.ok, ...(keep ? { keep: 1 } : {}) }, log = [...(E.log || []), row].slice(-12)
  const e = { ...E, seen, log, ...(keep ? { kept: R.ok ? today : E.kept || null, asked: today } : R.ok && !E.ok ? { ok: today, ear: R.ear } : R.ok && R.ear && !E.ear ? { ear: true } : {}) }
  const sides = R.weak.length ? R.weak : R.ok ? [] : Object.entries(R.side).sort((a, b) => a[1].ok - b[1].ok).slice(0, 1).map(([k]) => k), weak = { ...(learnOf(v, lang).weak || {}) }; for (const k of Object.keys(R.side)) if (sides.includes(k)) weak[k] = addDays(today, keep ? 7 : 14); else delete weak[k]
  let out = withLearn(v, lang, { exam: { ...all, [sec]: e }, weak }); if (!keep && R.ok && path) { const lp = { ...(out.path?.[lang] || {}) }; for (const l of path.LESSONS) if (l.sec === sec && !lp[l.id]?.passed && !lp[l.id]?.skip) lp[l.id] = { ...(lp[l.id] || {}), skip: today }; out = { ...out, path: { ...(out.path || {}), [lang]: lp } } }
  return { v: out, R }
}
/** the step whose "did it stay" is due */
export const keepDue = (v, lang, today = todayISO()) => [1, 2, 3, 4].find((s) => { const e = examOf(v, lang, s); return e.ok && !e.kept && addDays(e.asked || e.ok, KEEP_DAYS) <= today }) || null
/** how ready he looks: how many lessons of the step are done, and the share of his right answers of the last days */
export const ready = (path, v, lang, sec) => { const ls = path.LESSONS.filter((l) => l.sec === sec), done = ls.filter((l) => studied(v.path?.[lang]?.[l.id])).length; return { done, n: ls.length, all: done === ls.length } }
export const freshLeft = (bank, v, lang, sec) => { const seen = new Set(examOf(v, lang, sec).seen || []); return Math.min(...K.map((k) => Math.floor(bank.filter((x) => x.s === k && !seen.has(x.key)).length / EX_N))) }
