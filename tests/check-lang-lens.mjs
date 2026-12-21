// Language lens (owner 21 Dec 2026): one language at a time for the games, answers are real reviews of the
// vocab boxes, due reviews first, at most LENS_NEW_PER_DAY new items a day, never pays, never in Crystal Duel.
import { readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'vite'
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const L = await s.ssrLoadModule('/src/lib/langLens.js')
  const V = await s.ssrLoadModule('/src/lib/vocab.js')
  const today = '2026-12-21'
  // the picker: one language, letters only where there is a writing course
  ok(L.lensOf({}).lang === null, 'no language until the player picks one')
  ok(L.lensOf({ prefs: { gameLang: { lang: 'ja', kind: 'char' } } }).kind === 'char', 'Japanese letters')
  ok(L.lensOf({ prefs: { gameLang: { lang: 'en', kind: 'char' } } }).kind === 'word', 'English has no letter course: words')
  ok(L.lensOf({ prefs: { gameLang: { lang: 'xx' } } }).lang === null, 'an unknown language is ignored')
  for (const lang of L.LENS_LANGS) {
    for (const kind of L.canWrite(lang) ? ['char', 'word'] : ['word']) {
      const pool = await L.lensPool({ lang, kind }, {})
      ok(pool.length >= (kind === 'char' ? 5 : 500), `${lang}/${kind}: pool has items (${pool.length})`)
      ok(pool.every((p) => p.lang === lang && p.kind === kind && p.show && p.ans && p.id.startsWith(`${lang}:`)), `${lang}/${kind}: every item is that language only`)
      const q = L.lensQuestion(pool, {}, { today })
      ok(q && q.options.length === 4 && new Set(q.options).size === 4 && q.options.includes(q.ans), `${lang}/${kind}: four different answers, one right`)
      ok(q.fresh, `${lang}/${kind}: with no progress the first question is new`)
    }
  }
  // due reviews come first (lowest box first) and an item answered today never comes back
  const pool = await L.lensPool({ lang: 'ja', kind: 'word' }, {})
  const [a, b, c] = pool
  const vocab = { cards: { [a.id]: { box: 3, due: '2026-12-20', last: '2026-12-10', seen: 4 }, [b.id]: { box: 1, due: '2026-12-21', last: '2026-12-19', seen: 2 }, [c.id]: { box: 2, due: '2026-12-25', last: today, seen: 3 } } }
  ok(L.lensQuestion(pool, vocab, { today }).id === b.id, 'the lowest-box due review comes first')
  ok(L.lensQuestion(pool, vocab, { today, recent: [b.id] }).id === a.id, 'then the next due review')
  for (let i = 0; i < 30; i++) ok(L.lensQuestion(pool, vocab, { today }).id !== c.id, 'never an item answered today')
  // grading is the vocab page's own grading
  const g = L.lensGrade({}, { id: a.id, kind: 'word' }, true, today)
  ok(g.cards[a.id].box === 1 && g.cards[a.id].last === today && g.cards[a.id].right === 1, 'a right answer moves the review box like the vocab page')
  const w = L.lensGrade(vocab, { id: a.id, kind: 'word' }, false, today)
  ok(w.cards[a.id].box === 1 && w.cards[a.id].wrong === 1, 'a wrong answer drops to box 1')
  ok(JSON.stringify(V.grade({}, a.id, true, today)) === JSON.stringify(L.lensGrade({}, { id: a.id, kind: 'word' }, true, today)), 'same result as vocab.grade')
  // new items are capped per day; due reviews are not
  let v = {}
  for (let i = 0; i < L.LENS_NEW_PER_DAY; i++) { const q = L.lensQuestion(pool, v, { today }); v = L.lensGrade(v, q, true, today) }
  ok(L.newToday(v, pool, today) === L.LENS_NEW_PER_DAY && L.lensQuestion(pool, v, { today }) === null, `at most ${L.LENS_NEW_PER_DAY} new items a day`)
  const st = L.lensStats(pool, v, today)
  ok(st.done === L.LENS_NEW_PER_DAY && st.left === 0, 'stats count today and what is left')
} finally { await s.close() }
// presentation and review only: no pay, no drops, and Crystal Duel never imports it
const lib = readFileSync(new URL('../src/lib/langLens.js', import.meta.url), 'utf8'), ui = readFileSync(new URL('../src/components/LangLens.jsx', import.meta.url), 'utf8')
ok(!/\b(pay|addTickets|fiat|gold|drop)\s*\(/i.test(lib + ui) && !/rpg\.\w+\(/.test(ui), 'the lens never pays or touches game data')
ok(!/vocabRound/.test(ui), 'a game answer does not tick the real-life vocab habit for the day')
const duel = readdirSync(new URL('../src/components', import.meta.url)).filter((f) => /^Duel/.test(f)).map((f) => readFileSync(new URL(`../src/components/${f}`, import.meta.url), 'utf8')).join('\n')
ok(!/LangLens|langLens/.test(duel), 'Crystal Duel does not use the lens')
const farm = readFileSync(new URL('../src/components/FarmKit.jsx', import.meta.url), 'utf8'), craft = readFileSync(new URL('../src/components/activity/CraftV3.jsx', import.meta.url), 'utf8'), rpgS = readFileSync(new URL('../src/screens/VaultRpg.jsx', import.meta.url), 'utf8')
ok(/<HuntLens sceneRef=\{sceneBox\} \/>/.test(farm), 'the hunt tab shows the word spell panel')
ok(/res\.medal \? <RuneEngrave \/> : null/.test(craft), 'a finished craft piece can be engraved')
ok(/<LensChip \/>/.test(rpgS), 'the game header has the language chip')
console.log(`${n - fails}/${n} language lens checks passed`)
process.exit(fails ? 1 : 0)
