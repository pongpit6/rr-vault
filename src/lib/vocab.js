/**
 * Vocabulary engine for 4 languages (English, Japanese, Chinese, Korean).
 *
 * Word banks live in src/data/vocab/<lang>.js and load only when that language is opened. One line per word:
 *   word | alt | reading | meaning | cat | level | example | example meaning
 *   alt = kana (ja) or pinyin (zh), empty for en/ko · reading = how to say it in Thai letters · level 1 easy, 2 mid, 3 hard
 *
 * Progress (item "vocab"): cards[id] = { box, due, last, seen, right, wrong, s, f, bd }. When a word comes back is worked out
 * in learn/memory.js from how it goes for him; a word in box 3+ counts as learnt. Right moves a box up, wrong drops to box 1.
 * A word seen today never comes back the same day (wrong answers are repeated inside the round instead).
 */
import { todayISO } from './format'
import { BOX_DAYS, addDays, answer } from './learn/memory'

export const LANGS = {
  en: { name: 'อังกฤษ', flag: '🇬🇧', voice: 'en-US', ready: true },
  ja: { name: 'ญี่ปุ่น', flag: '🇯🇵', voice: 'ja-JP', ready: true, course: true },
  zh: { name: 'จีน', flag: '🇨🇳', voice: 'zh-CN', ready: true, course: true },
  ko: { name: 'เกาหลี', flag: '🇰🇷', voice: 'ko-KR', ready: true, course: true },
}
export const CATS = {
  daily: { name: 'ชีวิตประจำวัน', emoji: '🌅' }, food: { name: 'อาหาร', emoji: '🍜' }, shop: { name: 'ช้อปปิ้ง', emoji: '🛍️' },
  travel: { name: 'การเดินทาง', emoji: '✈️' }, work: { name: 'งานและออฟฟิศ', emoji: '💼' }, money: { name: 'การเงินและการลงทุน', emoji: '💰' },
  health: { name: 'สุขภาพและร่างกาย', emoji: '💪' }, feel: { name: 'อารมณ์และความรู้สึก', emoji: '💗' }, home: { name: 'บ้าน', emoji: '🏠' },
  nature: { name: 'ธรรมชาติและอากาศ', emoji: '🌿' }, tech: { name: 'เทคโนโลยี', emoji: '📱' }, talk: { name: 'วลีสนทนา', emoji: '💬' },
}
export const LEVELS = { 1: 'ง่าย', 2: 'กลาง', 3: 'ยาก' }
export const MODES = {
  auto: { name: 'ผสมอัตโนมัติ', emoji: '✨', hint: 'ยากขึ้นตามที่จำได้' },
  choose: { name: 'เลือกคำแปล', emoji: '🔤', hint: 'เห็นคำ เลือกความหมาย' },
  reverse: { name: 'แปลกลับ', emoji: '🔁', hint: 'เห็นความหมาย เลือกคำ' },
  listen: { name: 'ฟังแล้วตอบ', emoji: '🔊', hint: 'ฟังเสียง เลือกความหมาย' },
  spell: { name: 'สะกดคำ', emoji: '⌨️', hint: 'เห็นความหมาย พิมพ์คำเอง' },
  flash: { name: 'แฟลชการ์ด', emoji: '🃏', hint: 'พลิกดูคำตอบ แล้วบอกว่าจำได้ไหม' },
  sentence: { name: 'เติมประโยค', emoji: '🧩', hint: 'เลือกคำที่หายไปจากประโยค' },
}
// typing the word only makes sense with a Latin keyboard
export const modesFor = (lang) => Object.keys(MODES).filter((m) => lang === 'en' || m !== 'spell')

export const LEARNT_BOX = 3
export const nextDue = (box, from = todayISO()) => addDays(from, BOX_DAYS[Math.min(5, Math.max(1, box))])
export const isWordId = (id) => !id.includes(':char:')
/** a word under two writings of its id ({月曜日|げつようび} and 月曜日) is one word */
export const wordKey = (id) => id.replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1').toLowerCase()
const learntKeys = (cards) => Object.entries(cards || {}).filter(([id, c]) => isWordId(id) && (c.box || 0) >= LEARNT_BOX).map(([id]) => wordKey(id))
/** words that stood twice, both learned, when the two writings became one: they were counted twice, and GOLD that was earned is not taken back */
export const twiceOf = (cards) => { const seen = new Set(), two = new Set(); for (const k of learntKeys(cards)) { if (seen.has(k)) two.add(k); seen.add(k) } return [...two].sort() }
/** how many words are learned (GOLD for every 100). Until twice is written down the count is the old one */
export function learntOf(v) { const ks = learntKeys(v?.cards), one = new Set(ks); return v?.twice ? one.size + v.twice.filter((k) => one.has(k)).length : ks.length }

/* ---------- banks ---------- */
// a bank can span several files; they are joined in order
const join = (...ps) => Promise.all(ps).then((ms) => ({ default: ms.map((m) => m.default).join('\n') }))
const loaders = {
  en: () => join(import('../data/vocab/en.js'), import('../data/vocab/en2.js')),
  ja: () => join(import('../data/vocab/ja.js'), import('../data/vocab/ja2.js')),
  zh: () => join(import('../data/vocab/zh.js'), import('../data/vocab/zh2.js')),
  ko: () => join(import('../data/vocab/ko.js'), import('../data/vocab/ko2.js')),
}
const banks = {}
const courseLoaders = {
  ja: () => import('../data/vocab/ja-course.js'),
  zh: () => import('../data/vocab/zh-course.js'),
  ko: () => import('../data/vocab/ko-course.js'),
}
const exLoaders = import.meta.glob('../data/vocab/*-ex.js')
const courses = {}
export async function loadCourse(lang) {
  if (courses[lang]) return courses[lang]
  if (!courseLoaders[lang]) return { COURSE: [], SETS: {} }
  return (courses[lang] = await courseLoaders[lang]())
}
export function parseBank(lang, raw) {
  const seen = new Set() // the first entry of a word wins, so ids stay unique
  return raw.trim().split('\n').map((line) => line.trim()).filter((l) => l && !l.startsWith('#') && l.includes('|')).filter((l) => { const w = l.split('|')[0].trim().toLowerCase(); return !seen.has(w) && seen.add(w) }).map((line) => {
    const [w, alt, read, th, cat, lv, ex, exTh] = line.split('|').map((x) => (x || '').trim())
    return { id: `${lang}:${w}`, lang, w, alt, read, th, cat: CATS[cat] ? cat : 'daily', lv: +lv || 1, ex, exTh }
  })
}
export async function loadBank(lang) {
  if (banks[lang]) return banks[lang]
  if (!LANGS[lang]?.ready) return (banks[lang] = [])
  const m = await loaders[lang]()
  const bank = parseBank(lang, m.default)
  // example sentences with their readings stand in files of their own
  try { const x = exLoaders[`../data/vocab/${lang}-ex.js`]; if (x) { const E = new Map((await x()).default.trim().split('\n').map((l) => l.split('|||')).map(([w, ...r]) => [w, r])); for (const w of bank) { const e = !w.ex && E.get(w.w); if (e) { [w.exr, w.exTh] = e; w.ex = w.exr.replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1') } } } } catch { /* words without an example still work */ }
  // curriculum words: tag the bank words a lesson teaches, add the ones the bank doesn't have yet
  try {
    const { loadPath } = await import('./course')
    const path = await loadPath(lang), byW = new Map(bank.map((w) => [w.w.toLowerCase(), w]))
    for (const l of path.LESSONS) for (const row of l.body?.words || []) { const [w, read, th, ex0, exTh, col, alt = ''] = row
      const ex = String(ex0 || '').replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1')
      // words written with ruby markup ({何|なん}) show the plain word; the id keeps the markup so saved progress still matches
      const plain = String(w).replace(/\{([^|{}]+)\|[^{}]+\}/g, '$1'), kana = String(w).replace(/\{[^|{}]+\|([^{}]+)\}/g, '$1')
      const hit = byW.get(plain.toLowerCase())
      if (hit) { row[7] = hit.id; hit.lesson ||= l.id; // the lesson grades the word under the id the bank knows, so one word is never two
        if (col && !hit.col) hit.col = col; continue }
      const x = { id: `${lang}:${w}`, lang, w: plain, alt: alt || (kana !== plain ? kana : ''), read, th, cat: 'talk', lv: 1, ex, exTh, col, lesson: l.id }
      bank.push(x); byW.set(plain.toLowerCase(), x)
    }
  } catch { /* the course is optional */ }
  return (banks[lang] = bank)
}
export const bankNow = (lang) => banks[lang] || null

/** the user's own words for a language (older entries used `en` for the word) */
export const customOf = (vocab, lang) => (vocab.custom || []).filter((c) => (c.lang || 'en') === lang)
  .map((c) => ({ id: c.id, lang: c.lang || 'en', w: c.w || c.en, alt: c.alt || '', read: c.read || '', th: c.th, cat: c.cat || 'mine', lv: c.lv || 1, mine: true }))

/* ---------- picking a round ---------- */
const shuffle = (a) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]] } return x }

/** the word stands in its example as it is (a Korean verb is conjugated there: no blank can be made of it) */
export const hasWord = (ex = '', word = '') => !!ex && (/^[a-z' -]+$/i.test(word) ? new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(ex) : ex.includes(word))
function modeFor(card, pref, w, ear = true) {
  const ex = hasWord(w.ex, w.w); if (pref !== 'auto') return pref === 'sentence' && !ex || pref === 'listen' && !ear ? 'choose' : pref
  const box = card?.box || 0
  const pool = box <= 1 ? ['choose'] : box === 2 ? ['reverse', 'listen'] : box === 3 ? ['listen', 'reverse', ex ? 'sentence' : 'choose'] : [w.lang === 'en' ? 'spell' : 'reverse', ex ? 'sentence' : 'listen', 'flash']
  if (!ear) pool.forEach((m, i) => { if (m === 'listen') pool[i] = 'choose' })
  return pool[Math.floor(Math.random() * pool.length)]
}

function optionsFor(w, all, key) {
  const same = all.filter((x) => x.id !== w.id && x[key] && x[key] !== w[key])
  const near = same.filter((x) => x.cat === w.cat)
  const pool = near.length >= 6 ? near : same
  const opts = new Set([w[key]])
  for (const x of shuffle(pool)) { if (opts.size >= 4) break; opts.add(x[key]) }
  return shuffle([...opts])
}

/**
 * 10 questions: due reviews first (lowest box first), then new words from the easiest level.
 * Filters: lvs (levels), cats (categories, 'mine' = own words). Words answered today are skipped.
 */
export function pickRound(vocab, { lang = 'en', bank = [], lvs = [], cats = [], mode = 'auto', ear = true, n = 10, today = todayISO() } = {}) {
  const cards = vocab.cards || {}
  const all = [...bank, ...customOf(vocab, lang)]
  const fits = (w) => (!lvs.length || lvs.includes(w.lv) || w.mine) && (!cats.length || cats.includes(w.cat) || (cats.includes('lesson') && w.lesson))
  const list = all.filter(fits)
  const due = list.filter((w) => cards[w.id] && cards[w.id].due <= today && cards[w.id].last !== today).sort((a, b) => (cards[a.id].box || 0) - (cards[b.id].box || 0))
  const fresh = shuffle(list.filter((w) => !cards[w.id])).sort((a, b) => a.lv - b.lv)
  const pick = [...due.slice(0, n), ...fresh].slice(0, n)
  return pick.map((w) => {
    const m = modeFor(cards[w.id], mode, w, ear)
    const q = { ...w, mode: m }
    if (m === 'choose' || m === 'listen') q.options = optionsFor(w, all, 'th')
    if (m === 'reverse' || m === 'sentence') q.options = optionsFor(w, all, 'w')
    if (m === 'sentence') q.blank = blankOut(w.ex, w.w)
    return q
  })
}

/** "I ___ coffee every morning." (falls back to the whole sentence + the word if the form changed) */
export function blankOut(ex = '', word = '') {
  const re = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
  return re.test(ex) ? ex.replace(re, '_____') : `${ex}  (_____)`
}

/** first answer of the round decides the box; a repeat inside the same round only practises */
/** modes where you produce the word yourself: a right answer there counts toward "ใช้ได้" (can use), not only "เข้าใจ" */
export const USE_MODES = ['spell', 'sentence', 'reverse', 'use']
export const USE_N = 2
export function grade(vocab, id, ok, today = todayISO(), mode = null) {
  const cards = { ...(vocab.cards || {}) }
  const c = cards[id] || { box: 0, seen: 0, right: 0, wrong: 0 }
  const use = (c.use || 0) + (ok && USE_MODES.includes(mode) ? 1 : 0)
  cards[id] = { ...answer(cards[id], ok ? (ok === 'help' ? 2 : 3) : 1, today), seen: (c.seen || 0) + 1, right: (c.right || 0) + (ok ? 1 : 0), wrong: (c.wrong || 0) + (ok ? 0 : 1), last: today, ...(use ? { use } : {}) }
  return { ...vocab, cards }
}

/** spelling check that forgives case, extra spaces and a missing "to " */
export const sameWord = (a = '', b = '') => {
  const n = (s) => s.toLowerCase().replace(/^to\s+/, '').replace(/[^a-z0-9' ]/g, '').replace(/\s+/g, ' ').trim()
  return n(a) === n(b)
}

export function statsFor(vocab, lang, bank = []) {
  const cards = vocab.cards || {}
  const ids = [...bank, ...customOf(vocab, lang)].map((w) => w.id)
  const today = todayISO()
  let learnt = 0, due = 0, started = 0, use = 0
  for (const id of ids) { const c = cards[id]; if (!c) continue; started++; if ((c.box || 0) >= LEARNT_BOX) learnt++; if ((c.use || 0) >= USE_N) use++; if (c.due <= today && c.last !== today) due++ }
  return { total: ids.length, learnt, due, started, use }
}

/* ---------- speech (the phone's own voices, works offline) ---------- */
export function speak(text, lang = 'en', slow = false) {
  try {
    const s = window.speechSynthesis
    if (!s || !text) return false
    s.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = LANGS[lang]?.voice || 'en-US'
    const v = s.getVoices().find((x) => x.lang?.replace('_', '-').startsWith(u.lang)) || s.getVoices().find((x) => x.lang?.startsWith(u.lang.slice(0, 2)))
    if (v) u.voice = v
    u.rate = (lang === 'en' ? 0.9 : 0.8) * (slow ? 0.65 : 1)
    s.speak(u)
    return true
  } catch { return false }
}
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window
