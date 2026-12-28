// Language lens (owner 21 Dec 2026): one language at a time for the games, answers are real reviews of the
// vocab boxes, due reviews first, only learned items, never while a press is due, never pays, never in Crystal Duel.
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
  // only what has been learned: letters of passed lessons, words with a card (owner 23 Dec 2026)
  for (const lang of L.LENS_LANGS) {
    if (L.canWrite(lang)) {
      const { COURSE } = await V.loadCourse(lang), pass = Object.fromEntries(COURSE.slice(0, 4).map((l) => [l.id, { best: 1 }]))
      ok((await L.lensPool({ lang, kind: 'char' }, {})).length === 0, `${lang}: no lesson passed, no letters`)
      const pool = await L.lensPool({ lang, kind: 'char' }, { course: { [lang]: { ...pass, [COURSE[4].id]: { best: 0.5 } } } }), taught = new Set(COURSE.slice(0, 4).flatMap((l) => l.items.map((x) => x.ch)))
      ok(pool.length > 4 && pool.every((p) => taught.has(p.ch)), `${lang}: only letters of the four passed lessons (${pool.length})`)
    }
    const bank = await V.loadBank(lang), met = bank.slice(3, 40), cards = Object.fromEntries(met.map((w) => [w.id, { box: 2, seen: 1, due: '2027-01-01', last: '2026-12-01' }]))
    const pool = await L.lensPool({ lang, kind: 'word' }, { cards })
    ok(pool.length === met.length && pool.every((p) => cards[p.id] && p.lang === lang), `${lang}: only words he has met (${pool.length})`)
  }
  const bank = await V.loadBank('ja'), all = Object.fromEntries(bank.slice(0, 30).map((w) => [w.id, { box: 2, due: '2026-12-25', last: '2026-12-10', seen: 2 }]))
  const [a, b, c] = bank, vocab = { cards: { ...all, [a.id]: { box: 3, due: '2026-12-20', last: '2026-12-10', seen: 4 }, [b.id]: { box: 1, due: '2026-12-21', last: '2026-12-19', seen: 2 }, [c.id]: { box: 2, due: '2026-12-25', last: today, seen: 3 } } }
  const pool = await L.lensPool({ lang: 'ja', kind: 'word' }, vocab), ask = (o = {}) => L.lensQuestion(pool, vocab, { today, memory: [], ...o })
  ok(ask().id === b.id && !ask().extra, 'the lowest-box due review comes first')
  ok(ask({ recent: [b.id] }).id === a.id, 'then the next due review')
  // practice after the reviews: everything learned comes round before anything repeats, and no box moves
  const calmV = { cards: { ...vocab.cards, [a.id]: all[a.id], [b.id]: all[b.id] } }, mem = [a.id, b.id], seen = []
  for (let i = 0; i < 28; i++) { const q = L.lensQuestion(pool, calmV, { today, memory: mem }); ok(q.extra && q.options.includes(q.ans) && new Set(q.options).size === q.options.length && q.options.length >= 2, 'practice question is sound'); seen.push(q.id); mem.push(q.id) }
  ok(new Set(seen).size === 28, `28 practice questions, no word twice (${new Set(seen).size})`)
  const qx = L.lensQuestion(pool, calmV, { today, memory: mem }); ok(L.lensGrade(vocab, qx, true, today) === vocab, 'practice never moves a review box')
  ok(L.lensQuestion(pool.slice(0, 1), vocab, { today, memory: [] }) === null && L.lensQuestion([], vocab) === null, 'too little learned: no question')
  { const box5 = { cards: Object.fromEntries(pool.map((p) => [p.id, { box: 5, due: '2027-01-01', last: '2026-12-01', seen: 9 }])) }, rev = Array.from({ length: 40 }, () => L.lensQuestion(pool, box5, { today, memory: [] })).filter((q) => q.rev); ok(rev.length > 5 && rev.every((q) => q.say === q.ans && q.options.includes(q.ans)), 'a word known well is sometimes asked the other way round') }
  // grading is the vocab page's own grading
  const g = L.lensGrade({}, { id: a.id, kind: 'word' }, true, today)
  ok(g.cards[a.id].box === 1 && g.cards[a.id].last === today && g.cards[a.id].right === 1, 'a right answer moves the review box like the vocab page')
  const w = L.lensGrade(vocab, { id: a.id, kind: 'word' }, false, today)
  ok(w.cards[a.id].box === 1 && w.cards[a.id].wrong === 1, 'a wrong answer drops to box 1')
  ok(JSON.stringify(V.grade({}, a.id, true, today)) === JSON.stringify(L.lensGrade({}, { id: a.id, kind: 'word' }, true, today)), 'same result as vocab.grade')
  ok(L.lensStats(pool, vocab, today).total === pool.length, 'stats count the learned ones')
  ok(L.lensOf({ prefs: { gameLang: { lang: 'ja' } } }).act === true && L.lensOf({ prefs: { gameLang: { lang: 'ja', act: false } } }).act === false, 'words inside action games can be switched off')
  // a word only comes while the game rests: for the next 0.8 s nothing may touch a player who does nothing
  const A = await s.ssrLoadModule('/src/lib/arcade/index.js'), C = await s.ssrLoadModule('/src/lib/arcade/calm.js'), K = await s.ssrLoadModule('/src/lib/arcade/kit.js')
  for (const id of Object.keys(C.CALM)) {
    let runs = 0, rests = 0, hurt = 0
    for (let r = 0; r < 14; r++) {
      const st = A.GAMES[id].init(`calm${r}`, {}), rnd = K.rng(`c${r}`)
      let asked = 0
      for (let i = 0; i < 60 * Math.min(120, st.dur) && !st.over; i++) {
        A.GAMES[id].step(st, { ...K.NOINPUT, ...A.GAMES[id].bot(st, 1, rnd) }, K.DT); st.ev.length = 0
        if (st.t > 4 + asked * 4 && C.calmNow(id, st)) { // every rest, about four seconds apart: more than a real run ever asks
          asked++; rests++; const before = JSON.stringify([st.hearts, st.hits, st.missed, st.lost, st.me?.hp])
          const copy = structuredClone({ ...st, r: undefined }); copy.r = K.rng(`x${r}`); try { for (let j = 0; j < 42; j++) A.GAMES[id].step(copy, { ...K.NOINPUT }, K.DT) } catch { continue }
          if (JSON.stringify([copy.hearts, copy.hits, copy.missed, copy.lost, copy.me?.hp]) !== before) hurt++
        }
      }
      runs++
    }
    console.log(`  calm ${id}: ${rests} words in ${runs} runs, ${hurt} hit within 0.7 s`)
    ok(hurt <= rests * 0.08, `${id}: a word never lands on a press (${hurt}/${rests})`); ok(rests >= 10, `${id}: rests often enough to be asked (${rests})`)
  }
  ok(Object.keys(A.GAMES).every((id) => !!C.CALM[id] !== C.BEFORE.includes(id)), 'every game has its rests, or its word comes before the start')
} finally { await s.close() }
// presentation and review only: no pay, no drops, and Crystal Duel never imports it
const lib = readFileSync(new URL('../src/lib/langLens.js', import.meta.url), 'utf8'), ui = readFileSync(new URL('../src/components/LangLens.jsx', import.meta.url), 'utf8')
ok(!/\b(pay|addTickets|fiat|gold|drop)\s*\(/i.test(lib + ui) && !/rpg\.\w+\(/.test(ui), 'the lens never pays or touches game data')
ok(!/vocabRound/.test(ui), 'a game answer does not tick the real-life vocab habit for the day')
const duel = readdirSync(new URL('../src/components', import.meta.url)).filter((f) => /^Duel/.test(f)).map((f) => readFileSync(new URL(`../src/components/${f}`, import.meta.url), 'utf8')).join('\n')
ok(!/LangLens|langLens/.test(duel), 'Crystal Duel does not use the lens')
const farm = readFileSync(new URL('../src/components/FarmKit.jsx', import.meta.url), 'utf8'), craft = readFileSync(new URL('../src/components/play/ModeCard.jsx', import.meta.url), 'utf8'), rpgS = readFileSync(new URL('../src/screens/VaultRpg.jsx', import.meta.url), 'utf8')
ok(/<HuntLens sceneRef=\{sceneBox\} \/>/.test(farm), 'the hunt tab shows the word spell panel')
ok(/id === 'craft' && r\.medal && <RuneEngrave \/>/.test(craft), 'a finished craft piece can be engraved')
ok(/<LensChip \/>/.test(rpgS), 'the game header has the language chip')
console.log(`${n - fails}/${n} language lens checks passed`)
process.exit(fails ? 1 : 0)
