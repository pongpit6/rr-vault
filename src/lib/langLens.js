/**
 * Language lens (owner 21 Dec 2026: "เล่นไป ฝึกไป ... ควรมีให้เลือกได้ว่าอยากเอาภาษาอะไรมาฝึก ไม่งั้นมันปนกันมั่ว").
 * One language at a time for every game, picked in the game header and saved with the vocab progress
 * (vocab.prefs.gameLang = { lang, kind }). kind: 'char' = letters from the writing course (ja/zh/ko),
 * 'word' = the word bank. A right or wrong answer in a game is a real review: it moves the word's review box
 * exactly like the vocab page. It never pays FIAT, GOLD, tickets or drops. Crystal Duel never uses it.
 */
import { LANGS, loadBank, loadCourse, grade, customOf } from './vocab'
import { todayISO } from './format'

export const LENS_LANGS = ['en', 'ja', 'zh', 'ko']
export const canWrite = (lang) => lang === 'ja' || lang === 'zh' || lang === 'ko'
/** new words or letters a game may introduce per day (reviews that are due are never capped) */
export const LENS_NEW_PER_DAY = 10

export function lensOf(vocab) {
  const g = vocab?.prefs?.gameLang || {}
  const lang = LENS_LANGS.includes(g.lang) && LANGS[g.lang]?.ready ? g.lang : null
  return { lang, kind: lang && g.kind === 'char' && canWrite(lang) ? 'char' : 'word' }
}
export const lensLabel = (lens) => (lens?.lang ? `${LANGS[lens.lang].name} · ${lens.kind === 'char' ? 'ตัวอักษร' : 'คำศัพท์'}` : 'ไม่ฝึก')

const charId = (lang, ch) => `${lang}:char:${ch}`
/** the items a lens draws from: { id, show, sub, ans, lang, kind, read, ro } */
export async function lensPool(lens, vocab = {}) {
  if (!lens?.lang) return []
  if (lens.kind === 'char') {
    const { COURSE = [] } = await loadCourse(lens.lang)
    const prog = vocab.course?.[lens.lang] || {}
    const passed = COURSE.filter((l) => (prog[l.id]?.best || 0) >= 0.8)
    // letters from the lessons already passed, plus the next lesson so there is always something new
    const next = COURSE[passed.length] ? [COURSE[passed.length]] : []
    return [...passed, ...next].flatMap((l) => l.items).filter((it) => it.ch && it.read)
      .map((it) => ({ id: charId(lens.lang, it.ch), lang: lens.lang, kind: 'char', show: it.ch, sub: it.ro || '', ans: it.read, read: it.read, ro: it.ro, ch: it.ch, hook: it.hook }))
  }
  const bank = await loadBank(lens.lang)
  return [...bank, ...customOf(vocab, lens.lang)].filter((w) => w.w && w.th)
    .map((w) => ({ id: w.id, lang: lens.lang, kind: 'word', show: w.w, sub: w.alt || '', ans: w.th, read: w.read || '', lv: w.lv || 1 }))
}

const shuffle = (a, rnd = Math.random) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]] } return x }
/** how many new items the games introduced today (a card first seen today) */
export const newToday = (vocab = {}, pool = [], today = todayISO()) => pool.filter((p) => { const c = vocab.cards?.[p.id]; return c && c.last === today && (c.seen || 0) <= 1 }).length

/**
 * The next question: a due review first (lowest box first), else a new item (easiest first, at most
 * LENS_NEW_PER_DAY a day). Never an item answered today, never one of `recent`. null = nothing left today.
 */
export function lensQuestion(pool = [], vocab = {}, { today = todayISO(), recent = [], rnd = Math.random } = {}) {
  if (!pool.length) return null
  const cards = vocab.cards || {}, skip = new Set(recent)
  const due = pool.filter((p) => cards[p.id] && cards[p.id].due <= today && cards[p.id].last !== today && !skip.has(p.id)).sort((a, b) => (cards[a.id].box || 0) - (cards[b.id].box || 0))
  let it = due[0]
  if (!it && newToday(vocab, pool, today) < LENS_NEW_PER_DAY) it = shuffle(pool.filter((p) => !cards[p.id] && !skip.has(p.id)), rnd).sort((a, b) => (a.lv || 1) - (b.lv || 1))[0]
  if (!it) return null
  const opts = new Set([it.ans])
  for (const o of shuffle(pool.filter((p) => p.ans && p.ans !== it.ans), rnd)) { if (opts.size >= 4) break; opts.add(o.ans) }
  return { ...it, options: shuffle([...opts], rnd), fresh: !cards[it.id] }
}

/** a game answer is a real review (same boxes as the vocab page); returns the new vocab data */
export function lensGrade(vocab, q, ok, today = todayISO()) {
  return grade(vocab || {}, q.id, ok, today, q.kind === 'char' ? 'see' : q.write ? 'use' : 'choose')
}

/** status for the header chip and the picker */
export function lensStats(pool = [], vocab = {}, today = todayISO()) {
  const cards = vocab.cards || {}
  let due = 0, done = 0
  for (const p of pool) { const c = cards[p.id]; if (!c) continue; if (c.last === today) done++; else if (c.due <= today) due++ }
  return { due, done, left: Math.max(0, LENS_NEW_PER_DAY - newToday(vocab, pool, today)), total: pool.length }
}
