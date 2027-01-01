/**
 * What one sitting holds. Everything is taught before it is asked; a wrong answer comes back at the end of the same sitting.
 * Steps: { t: 'word'|'letter'|'rule'|'talk'|'q'|'story', … }, each with b = the block it belongs to (shown above the bar). Pure, rnd comes from outside.
 */
import { todayISO } from '../format'
import { customOf } from '../vocab'
import { recheckSet, rubyPlain } from '../course'
import { chance } from './memory'
import { askLine, askWord, fitsTiles, fromLesson, linesOf, mix, open as isOpenQ, wordOf } from './ask'
import { missed, nowOf, partsOf, setOf, studied, toCheck, weakOf } from './state'
export const BLOCK = { check: 'เช็กบทที่แล้ว', back: 'ทวนคำเก่า', letter: 'ตัวอักษร', fresh: 'เรื่องใหม่', ear: 'ฝึกฟัง', make: 'แต่งประโยค', miss: 'แก้จุดที่พลาด', story: 'อ่านและฟัง' }
const q = (b, x) => x && { t: 'q', b, q: x }, yes = (x) => x.filter(Boolean)
/** seconds a step takes, about */
export const cost = (s) => (s.t === 'word' || s.t === 'letter' ? 18 : s.t === 'rule' ? 40 : s.t === 'talk' ? 50 : s.t === 'story' ? 150 : s.q?.k === 'order' ? 24 : s.q?.k === 'type' ? 26 : 14)
export const minutes = (steps) => Math.max(1, Math.round(steps.reduce((n, s) => n + cost(s), 0) / 60))
const words = (l, lang) => l.body.words.map((r) => wordOf(lang, r, l.id))

/* ---------- a part of a lesson ---------- */
/** part 0 and 1: the words, two at a time, seen then asked · 2: how sentences are built, with practice · 3: the talk and the task */
export function partSteps(path, lang, l, part, { rnd = Math.random, voice = true, type = true, cards = {} } = {}) {
  const W = words(l, lang), half = Math.ceil(W.length / 2), pool = [...W, ...path.LESSONS.filter((x) => x.body && x.sec === l.sec && x.id !== l.id).slice(0, 4).flatMap((x) => words(x, lang))], b = 'fresh'
  const ask = (x, how) => q(b, askWord(x, how, W.length > 3 ? [...W, ...pool.slice(W.length)] : pool, rnd, voice))
  if (part < 2) {
    const mine = part ? W.slice(half) : W.slice(0, half), out = []
    for (let i = 0; i < mine.length; i += 2) { const two = mine.slice(i, i + 2); two.forEach((w) => cards[w.wid] || out.push({ t: 'word', b, w })); // a word he has met already is asked, not shown as new
      two.forEach((w, k) => out.push(ask(w, (i + k) % 2 ? 'hear' : 'see'))) }
    mix(mine, rnd).forEach((w, i) => out.push(ask(w, ['rev', 'hear', 'gap'][i % 3])))
    if (part) { const g = l.body.grammar[0]; if (g) out.push({ t: 'rule', b, g, src: l.id }); const ln = linesOf(l).filter((x) => fitsTiles(x.t, lang, 2, 7)); if (ln.length) out.push(q(b, askLine(mix(ln, rnd)[0], 'build', lang, ln, rnd, voice))) }
    return yes(out)
  }
  const ok = (x) => !isOpenQ(x) && (type || x.k !== 'type')
  if (part === 2) {
    const gs = l.body.grammar.slice(1), ds = l.body.drills.map((d, i) => [d, i]).filter(([d]) => ok(d)), out = [], per = Math.max(1, Math.ceil(ds.length / Math.max(1, gs.length)))
    const use = gs.length ? gs : l.body.grammar.slice(0, 1); use.forEach((g, i) => { out.push({ t: 'rule', b, g, src: l.id }); ds.slice(i * per, (i + 1) * per).forEach(([d, k]) => out.push(q(b, fromLesson(d, l, `d${k}`, lang, voice)))) })
    return yes(out)
  }
  const tv = 0, t = l.body.tasks[tv], out = [{ t: 'talk', b, lines: l.body.dialog.lines, src: l.id }]
  l.body.dialog.qs.forEach((d, k) => out.push(q(b, { ...fromLesson(d, l, `q${k}`, lang, voice), lines: l.body.dialog.lines })))
  const ln = linesOf(l).slice(0, l.body.dialog.lines.length).filter((x) => fitsTiles(x.t, lang)); mix(ln, rnd).slice(0, 2).forEach((x, i) => out.push(q(b, askLine(x, i ? 'build' : 'dict', lang, ln, rnd, voice))))
  if (t) { (t.qs || []).forEach((d, k) => ok(d) && out.push(q(b, { ...fromLesson(d, l, `t${tv}.${k}`, lang, voice), brief: t.brief, data: t.data || '' }))) }
  return yes(out)
}

/* ---------- words that come back ---------- */
/** a word of the bank, or his own, in the shape of a lesson's word */
const ofBank = (w) => ({ wid: w.id, w: w.w, read: w.read, th: w.th, ex: w.exr || w.ex || '', exTh: w.exTh || '', col: w.col || '', alt: w.alt && w.alt !== w.w ? w.alt : '', src: w.lesson || null, bank: 1 })
/** every word he has met in a language: of the lessons, of the bank, his own */
export function met(v, path, bank, lang) {
  const seen = new Map(); for (const l of path?.LESSONS || []) if (l.body) for (const w of words(l, lang)) if (!seen.has(w.wid)) seen.set(w.wid, w)
  for (const w of [...(bank || []), ...customOf(v, lang)]) if (!seen.has(w.id)) seen.set(w.id, ofBank(w))
  const C = v.cards || {}; return [...seen.values()].filter((w) => C[w.wid])
}
/** the ones whose time has come, the most endangered first */
export function dueWords(v, path, bank, lang, today = todayISO()) { const C = v.cards || {}; return met(v, path, bank, lang).filter((w) => C[w.wid].due <= today && C[w.wid].last !== today).sort((a, b) => chance(C[a.wid], today) - chance(C[b.wid], today)) }
/** the harder way of asking grows with the word */
export const howFor = (c, w, rnd = Math.random) => { const box = c?.box || 0, l = box <= 1 ? ['see', 'hear'] : box === 2 ? ['hear', 'rev'] : box === 3 ? ['rev', 'gap', 'hear'] : ['gap', 'type', 'rev', 'hear']; return l[Math.floor(rnd() * l.length)] }
export const backSteps = (list, pool, v, { rnd = Math.random, voice = true, type = true, b = 'back' } = {}) => list.map((w) => { let how = howFor(v.cards?.[w.wid], w, rnd); if (how === 'type' && !type) how = 'rev'; return q(b, askWord(w, how, pool, rnd, voice)) })

/* ---------- letters ---------- */
/** the next letters of the script course: four at a time. course = the script lessons of the language */
export const letterId = (lang, ch) => `${lang}:char:${ch}`
export function nextLetters(v, course, lang, n = 4) { const C = v.cards || {}; for (const l of course?.COURSE || []) { const left = l.items.filter((it) => !C[letterId(lang, it.ch)]); if (left.length) return { lesson: l, items: left.slice(0, n), pool: l.items } } return null }
export const askLetter = (it, how, pool, lang, rnd = Math.random, voice = true) => { const key = how === 'see' || !voice ? 'read' : 'ch', seen = new Set([it[key]]), wrong = []; for (const p of mix(pool, rnd)) { if (seen.has(p[key]) || p.read === it.read && p !== it) continue; seen.add(p[key]); wrong.push(p[key]); if (wrong.length > 2) break } const o = mix([it[key], ...wrong], rnd); return { k: how === 'hear' && voice ? 'listen' : 'choose', say: it.say || it.ch, q: how === 'hear' && voice ? 'ได้ยินตัวไหน' : key === 'read' ? it.ch : `"${it.read}" คือตัวไหน`, ...(how === 'hear' && voice ? {} : { big: key === 'read' ? 2 : 1 }), o, a: o.indexOf(it[key]), wid: letterId(lang, it.ch), key: `c:${lang}:${it.ch}`, skill: 'r', letter: it } }
export function letterSteps(nx, lang, { rnd = Math.random, voice = true } = {}) { if (!nx) return []; const b = 'letter'; return [...nx.items.map((it) => ({ t: 'letter', b, it })), ...mix(nx.items, rnd).map((it, i) => q(b, askLetter(it, i % 2 ? 'hear' : 'see', nx.pool, lang, rnd, voice)))] }
export function dueLetters(v, course, lang, today = todayISO()) { const C = v.cards || {}; return (course?.COURSE || []).flatMap((l) => l.items).filter((it) => { const c = C[letterId(lang, it.ch)]; return c && c.due <= today && c.last !== today }) }

/* ---------- the day ---------- */
/**
 * size 3: only old words and mistakes. 15: check, old words, letters, one part, ear, building, mistakes. 30: two parts and more of the rest.
 * New parts are added until the sitting is about as long as he chose, never more than one lesson (15) or two (30).
 * Old words never come as a heap: at most 5, 8 or 14 in one sitting, however many wait.
 */
export const BACK_N = { 3: 5, 15: 8, 30: 14 }
export function daySession(v, lang, { path, bank = [], course = null, stories = [] }, { size, rnd = Math.random, voice = true, today = todayISO() } = {}) {
  const set = setOf(v), n = size || set.min, op = { rnd, voice, type: true, cards: v.cards || {} }, steps = [], now = nowOf(path, v, lang), prog = v.path?.[lang] || {}, done = []
  const due = dueWords(v, path, bank, lang, today), pool = met(v, path, bank, lang), dl = dueLetters(v, course, lang, today), weak = weakOf(v, lang, today)
  const check = toCheck(path, v, lang, today)[0]
  if (check && n > 3) { const l = check, qs = recheckSet(l, 0, 1 + Math.floor(rnd() * 99999)); const all = [...l.body.drills.map((d, i) => [d, `d${i}`]), ...l.body.tasks.flatMap((t, ti) => t.qs.map((d, i) => [d, `t${ti}.${i}`]))]; const at = (x) => all.find(([d]) => d.k === x.k && d.q === x.q && JSON.stringify(d.a) === JSON.stringify(x.a) && d.say === x.say)?.[1] || 'd0'; qs.filter((x) => !isOpenQ(x)).forEach((x) => { const p = at(x), t = p[0] === 't' ? l.body.tasks[+p[1]] : null; steps.push({ ...q('check', { ...fromLesson(x, l, p, lang, voice), ...(t ? { brief: t.brief, data: t.data || '' } : {}) }), check: l.id }) }) }
  const back = due.slice(0, BACK_N[n] || 8); steps.push(...backSteps(back, pool.length > 4 ? pool : [...pool, ...path.LESSONS[0].body.words.map((r) => wordOf(lang, r, path.LESSONS[0].id))], v, op)); mix(dl, rnd).slice(0, n > 3 ? 4 : 2).forEach((it, i) => steps.push(q('back', askLetter(it, i % 2 ? 'hear' : 'see', course.COURSE.flatMap((l) => l.items).slice(0, 60), lang, rnd, voice))))
  if (n > 3) {
    if (set.sc && course) steps.push(...letterSteps(nextLetters(v, course, lang, n > 15 ? 6 : 4), lang, op))
    let cur = now; const sim = { ...v, path: { ...(v.path || {}), [lang]: { ...prog } } }
    for (let k = 0; k < (n > 15 ? 8 : 4) && !cur.done && (!k || steps.reduce((z, s) => z + cost(s), 0) < (n - 4) * 60); k++) { const from = steps.length; steps.push(...partSteps(path, lang, cur.lesson, cur.part, op)); if (steps.length > from) { steps[steps.length - 1] = { ...steps[steps.length - 1], ends: { id: cur.lesson.id, part: cur.part } }; done.push({ id: cur.lesson.id, part: cur.part }) } const p = sim.path[lang][cur.lesson.id] || {}, pt = partsOf(p); pt[cur.part] = today; sim.path[lang][cur.lesson.id] = { ...p, pt }; cur = nowOf(path, sim, lang) }
    // the road is done: the words of the bank go on, the easy ones first, a few each day
    if (now.done) { const C = v.cards || {}, fresh = bank.filter((w) => !C[w.id] && !w.lesson).sort((a, b) => a.lv - b.lv).slice(0, n > 15 ? 12 : 6).map(ofBank); for (let i = 0; i < fresh.length; i += 2) { const two = fresh.slice(i, i + 2), all = [...fresh, ...pool.slice(0, 30)]; two.forEach((w) => steps.push({ t: 'word', b: 'fresh', w })); two.forEach((w, k) => steps.push(q('fresh', askWord(w, k ? 'hear' : 'see', all, rnd, voice)))) } mix(fresh, rnd).forEach((w, i) => steps.push(q('fresh', askWord(w, i % 2 ? 'gap' : 'rev', [...fresh, ...pool.slice(0, 30)], rnd, voice)))) }
    // the ear, and sentences of his own, from what he has already used
    const past = path.LESSONS.filter((l) => l.body && (studied(prog[l.id]) || l.id === now.lesson?.id && now.part === 3)).slice(-4), lines = past.flatMap(linesOf), more = n > 15 ? 2 : 1
    const st = stories.find((x) => x.sec <= (now.sec || 1) && !v.learn?.[lang]?.read?.[x.id] && path.LESSONS.filter((l) => l.sec === x.sec && studied(prog[l.id])).length >= Math.min(8, 2 + 2 * (x.no || 0)))
    const dayNo = Object.keys(v.learn?.[lang]?.days || {}).length
    if (st && dayNo % 3 === 2) steps.push({ t: 'story', b: 'story', st })
    else if (lines.length > 3) mix(lines, rnd).slice(0, (weak.includes('l') ? 5 : 3) * more).forEach((x, i) => steps.push(q('ear', askLine(x, i % 3 === 2 ? 'dict' : 'mean', lang, lines, rnd, voice) || askLine(x, 'mean', lang, lines, rnd, voice))))
    if (lines.length > 3) { const ln = lines.filter((x) => fitsTiles(x.t, lang)); mix(ln, rnd).slice(0, (weak.includes('g') ? 4 : 2) * more).forEach((x) => steps.push(q('make', askLine(x, 'build', lang, ln, rnd, voice)))) }
  }
  missed(v, lang, today).slice(0, n > 15 ? 6 : 3).forEach((x) => steps.push(q('miss', voice || x.k !== 'listen' ? x : { ...x, k: 'choose', sub: x.say })))
  const seen = new Set(), out = steps.filter((s) => s && (s.t !== 'q' || s.q.src === undefined || !seen.has(s.q.key) && seen.add(s.q.key) || s.ends))
  return { kind: n === 3 ? 'short' : 'day', lang, size: n, steps: out, left: Math.max(0, due.length - back.length), parts: done }
}
/** only old words: when he wants to look back by himself */
export function backSession(v, lang, { path, bank = [] }, { n = 12, rnd = Math.random, voice = true, today = todayISO() } = {}) { const pool = met(v, path, bank, lang), due = dueWords(v, path, bank, lang, today), C = v.cards || {}, rest = pool.filter((w) => C[w.wid].last !== today && !due.includes(w)).sort((a, b) => chance(C[a.wid], today) - chance(C[b.wid], today)); return { kind: 'back', lang, steps: backSteps([...due, ...rest].slice(0, n), pool, v, { rnd, voice }) } }
/** ten minutes on one weak side, from the lessons of a step: explained first, then asked */
export function repairSession(v, lang, { path }, { sec, skill, rnd = Math.random, voice = true, today = todayISO() } = {}) {
  const ls = path.LESSONS.filter((l) => l.body && l.sec === sec), b = 'miss', steps = missed(v, lang, '9999', skill).slice(0, 5).map((x) => q(b, x)), all = ls.flatMap((l) => l.body.drills.map((d, i) => fromLesson(d, l, `d${i}`, lang, voice)).filter((x) => !isOpenQ(x))), lines = ls.flatMap(linesOf), W = ls.flatMap((l) => words(l, lang))
  if (skill === 'v') { const C = v.cards || {}; W.sort((x, y) => (C[x.wid] ? chance(C[x.wid], today) : 0) - (C[y.wid] ? chance(C[y.wid], today) : 0)); const unk = W.filter((w) => !C[w.wid]).slice(0, 6), kn = W.filter((w) => C[w.wid]).slice(0, 10 - unk.length), ten = [...unk, ...kn]; [...unk, ...kn.slice(0, Math.max(0, 5 - unk.length))].forEach((w) => steps.push({ t: 'word', b, w })); mix(ten, rnd).forEach((w, i) => steps.push(q(b, askWord(w, ['gap', 'rev'][i % 2], W, rnd, voice)))) }
  else if (skill === 'l') mix(ls, rnd).slice(0, 3).forEach((l) => { const T = l.body.dialog.lines.map(([, t]) => rubyPlain(t)), mine = linesOf(l).filter((x) => T.includes(rubyPlain(x.t))); steps.push({ t: 'talk', b, lines: l.body.dialog.lines, src: l.id }); mix(mine, rnd).slice(0, 4).forEach((x, i) => steps.push(q(b, askLine(x, i % 3 === 2 ? 'dict' : 'mean', lang, lines, rnd, voice) || askLine(x, 'mean', lang, lines, rnd, voice) || askLine(x, 'build', lang, lines, rnd, voice)))) })
  else if (skill === 'g') { const l2 = mix(ls, rnd).slice(0, 3); l2.forEach((l) => { const g = mix(l.body.grammar, rnd)[0], E = g.ex.map(([t]) => rubyPlain(t)); steps.push({ t: 'rule', b, g, src: l.id }); all.filter((x) => x.src === l.id && x.k !== 'listen').slice(0, 3).forEach((x) => steps.push(q(b, x))); linesOf(l).filter((x) => E.includes(rubyPlain(x.t)) && fitsTiles(x.t, lang)).slice(0, 1).forEach((x) => steps.push(q(b, askLine(x, 'build', lang, lines, rnd, voice)))) }) }
  else mix(ls, rnd).slice(0, 3).forEach((l) => { steps.push({ t: 'talk', b, lines: l.body.dialog.lines, src: l.id, quiet: 1 }); l.body.dialog.qs.forEach((d, k) => steps.push(q(b, { ...fromLesson(d, l, `q${k}`, lang, voice), lines: l.body.dialog.lines, show: 1 }))) })
  return { kind: 'repair', lang, skill, sec, steps: yes(steps) }
}
/** one part by hand from the road */
export const partSession = (v, lang, { path }, l, part, op = {}) => { const steps = partSteps(path, lang, l, part, { cards: partsOf(v.path?.[lang]?.[l.id])[part] ? {} : v.cards || {}, ...op }); if (steps.length) steps[steps.length - 1] = { ...steps[steps.length - 1], ends: { id: l.id, part } }; return { kind: 'part', lang, steps, parts: [{ id: l.id, part }] } }
