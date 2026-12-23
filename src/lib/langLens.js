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
export function lensOf(vocab) {
  const g = vocab?.prefs?.gameLang || {}
  const lang = LENS_LANGS.includes(g.lang) && LANGS[g.lang]?.ready ? g.lang : null
  return { lang, kind: lang && g.kind === 'char' && canWrite(lang) ? 'char' : 'word', act: g.act !== false }
}
export const lensLabel = (lens) => (lens?.lang ? `${LANGS[lens.lang].name} · ${lens.kind === 'char' ? 'ตัวอักษร' : 'คำศัพท์'}` : 'ไม่ฝึก')

const charId = (lang, ch) => `${lang}:char:${ch}`
/** the learned items a lens draws from: { id, show, sub, ans, lang, kind, read, ro } */
export async function lensPool(lens, vocab = {}) {
  if (!lens?.lang) return []
  if (lens.kind === 'char') {
    const { COURSE = [] } = await loadCourse(lens.lang)
    const prog = vocab.course?.[lens.lang] || {}
    // only letters of lessons already passed: a game never shows one he has not been taught (owner 23 Dec 2026)
    return COURSE.filter((l) => (prog[l.id]?.best || 0) >= 0.8).flatMap((l) => l.items).filter((it) => it.ch && it.read)
      .map((it) => ({ id: charId(lens.lang, it.ch), lang: lens.lang, kind: 'char', show: it.ch, sub: it.ro || '', ans: it.read, read: it.read, ro: it.ro, ch: it.ch, hook: it.hook }))
  }
  const bank = await loadBank(lens.lang)
  const cards = vocab.cards || {} // words he has met on the vocab page or in a lesson
  return [...bank, ...customOf(vocab, lens.lang)].filter((w) => w.w && w.th && cards[w.id]?.seen)
    .map((w) => ({ id: w.id, lang: lens.lang, kind: 'word', show: w.w, sub: w.alt || '', ans: w.th, read: w.read || '', lv: w.lv || 1 }))
}

const shuffle = (a, rnd = Math.random) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]] } return x }
/** the last items any game asked, kept on this device so a new round never starts with the same ones */
const MEM = 'lq.lens.recent', MEM_N = 60
const memOf = () => { try { return JSON.parse(localStorage.getItem(MEM) || '[]') } catch { return [] } }
export const remember = (id) => { try { localStorage.setItem(MEM, JSON.stringify([...memOf().filter((x) => x !== id), id].slice(-MEM_N))) } catch { /* private window */ } }

/**
 * The next question, from learned items only: a due review first (lowest box first), else free practice with the item asked
 * longest ago. Practice (extra: true) never moves a review box. From box 3 on it is sometimes asked the other way round
 * (the meaning is shown, pick the word). null = fewer than two learned items.
 */
export function lensQuestion(pool = [], vocab = {}, { today = todayISO(), recent = [], rnd = Math.random, memory = memOf() } = {}) {
  if (pool.length < 2) return null
  const cards = vocab.cards || {}, last = [...memory, ...recent], age = (p) => last.lastIndexOf(p.id), skip = new Set(last.slice(-Math.min(12, Math.floor(pool.length / 2))))
  const due = pool.filter((p) => cards[p.id] && cards[p.id].due <= today && cards[p.id].last !== today && !skip.has(p.id)).sort((a, b) => (cards[a.id].box || 0) - (cards[b.id].box || 0))
  const extra = !due.length, rest = shuffle(pool.filter((p) => !skip.has(p.id)), rnd).sort((a, b) => age(a) - age(b)), it = due[0] || rest[0]
  if (!it) return null
  const rev = (cards[it.id]?.box || 0) >= 3 && rnd() < 0.5, q = rev ? { ...it, rev: true, show: it.ans, ans: it.show, sub: '' } : { ...it }, key = rev ? 'show' : 'ans'
  const opts = new Set([q.ans])
  // two items may share a reading or a meaning: such an item is never offered as a wrong answer
  for (const o of shuffle(pool.filter((p) => p[key] && p[key] !== q.ans && (rev ? p.ans !== it.ans : p.show !== it.show)), rnd)) { if (opts.size >= 4) break; opts.add(o[key]) }
  return { ...q, say: it.show, options: shuffle([...opts], rnd), extra, fresh: false }
}

/** a game answer is a real review when the item is due (same boxes as the vocab page); free practice changes nothing */
export function lensGrade(vocab, q, ok, today = todayISO()) {
  remember(q.id)
  if (q.extra) return vocab || {}
  return grade(vocab || {}, q.id, ok, today, q.kind === 'char' ? 'see' : q.write ? 'use' : 'choose')
}

/** status for the header chip and the picker */
export function lensStats(pool = [], vocab = {}, today = todayISO()) {
  const cards = vocab.cards || {}
  let due = 0, done = 0
  for (const p of pool) { const c = cards[p.id]; if (!c) continue; if (c.last === today) done++; else if (c.due <= today) due++ }
  return { due, done, total: pool.length }
}
