/**
 * Questions made from what the lessons hold (words, lines with their meaning). Shapes are those of course.js (choose, listen, type, order), plus
 * wid = the word it grades, key = its place in the book of mistakes, src = the lesson it comes from, th = the meaning shown with the answer. Pure, rnd comes from outside.
 */
import { rubyPlain, rubyKana } from '../course'
export const mix = (l, rnd = Math.random) => { const x = [...l]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]] } return x }
const RUBY1 = /\{[^{}|]+\|[^{}]+\}/g
/** tiles of a line: words by their spaces; Chinese by its marked words. Ends of sentences stay on their word */
export function tiles(t, lang) {
  const s = String(t || '').trim()
  if (/[—→✓✗=/]|\.\.\.|…/.test(s)) return [] // notes about grammar are not sentences
  if (lang === 'zh') { const out = []; let last = 0; for (const m of s.matchAll(RUBY1)) { const gap = s.slice(last, m.index).trim(); if (gap && out.length) out[out.length - 1] += gap; else if (gap) out.push(gap); out.push(m[0]); last = m.index + m[0].length } const end = s.slice(last).trim(); if (end && out.length) out[out.length - 1] += end; return out.length ? out : [] }
  return s.split(/\s+/).filter(Boolean)
}
export const fitsTiles = (t, lang, lo = 3, hi = 9) => { const n = tiles(t, lang).length; return n >= lo && n <= hi }
/** a word of a lesson as an object: [word, thai reading, meaning, example, its meaning, goes with, other writing] */
export const wordOf = (lang, row, src) => { const [w, read, th, ex, exTh, col, alt, id] = row; return { wid: id || `${lang}:${w}`, w, read, th, ex: ex || '', exTh: exTh || '', col: col || '', alt: alt && alt !== w ? alt : '', src } }
/** what is read aloud for a word: the first form, by its reading */
const marked = (x) => x.alt && !String(x.w).includes('{')
export const sound = (x) => (marked(x) ? `{${String(x.w).split(' / ')[0]}|${x.alt}}` : String(x.w).split(' / ')[0])
export const face = (x) => (marked(x) ? `{${x.w}|${x.alt}}` : x.w)
/** wrong options that could be right ones: other words of the same lesson first, never one with the same meaning */
/** letters stand beside letters, words beside words, and about as long as the right one: nothing is out at a glance */
const letterish = (w) => /^(เสียง|ตัว|สระ|พยัญชนะ)/.test(w.th || ''), far = (x, p) => (letterish(x) !== letterish(p) ? 9 : 0) + Math.min(3, Math.floor(Math.abs(rubyPlain(x.w).length - rubyPlain(p.w).length) / 2))
function others(x, pool, key, n, rnd) { const seen = new Set([x[key]]), out = []; for (const p of mix(pool, rnd).map((p) => [far(x, p), p]).sort((a, b) => a[0] - b[0]).map((a) => a[1])) { const v = p[key]; if (!v || seen.has(v) || (key !== 'th' && p.th === x.th)) continue; seen.add(v); out.push(p); if (out.length >= n) break } return out }
const opts = (right, wrong, rnd) => { const o = mix([right, ...wrong], rnd); return { o, a: o.indexOf(right) } }
export function askWord(x, how, pool, rnd = Math.random, voice = true) {
  const base = { wid: x.wid, src: x.src, key: `w:${x.wid}:${how}`, word: x }, n = 3
  if (how === 'hear' && voice) return { ...base, k: 'listen', say: sound(x), q: 'ได้ยินคำว่าอะไร', ...opts(x.th, others(x, pool, 'th', n, rnd).map((p) => p.th), rnd), skill: 'l' }
  if (how === 'rev') return { ...base, k: 'choose', q: `"${x.th}" คือคำไหน`, ...opts(face(x), others(x, pool, 'w', n, rnd).map(face), rnd), big: 1, skill: 'v' }
  if (how === 'gap' && gapOf(x)) return { ...base, k: 'choose', q: gapOf(x), sub: x.exTh, ...opts(face(x), others(x, pool, 'w', n, rnd).map(face), rnd), big: 1, skill: 'v' }
  if (how === 'type' && x.wid.startsWith('en:') && /^[a-z' -]+$/i.test(x.w)) return { ...base, k: 'type', q: `พิมพ์คำว่า "${x.th}"`, hint: `${x.w[0]}${' _'.repeat(Math.max(0, x.w.length - 1))}`, a: [x.w], skill: 'v' }
  return { ...base, key: `w:${x.wid}:see`, k: 'choose', q: face(x), big: 2, ...opts(x.th, others(x, pool, 'th', n, rnd).map((p) => p.th), rnd), skill: 'v' }
}
/** the example with the word taken out, when the word is there as it is */
export function gapOf(x) { const w = String(x.w); if (!x.ex || w.length < 2 && !/[\u3400-\u9fff]/.test(w)) return ''; const plain = x.ex.replace(RUBY1, (m) => { const [b] = m.slice(1, -1).split('|'); return b === rubyPlain(w) ? '\u0001' : m }); if (plain.includes('\u0001')) return plain.replace('\u0001', '____')
  if (x.wid.startsWith('en:')) { const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'); return re.test(x.ex) ? x.ex.replace(re, '____') : '' }
  return x.wid.startsWith('zh:') ? '' : x.ex.includes(w) ? x.ex.replace(w, '____') : '' }
/** a line with its meaning: mean = hear, choose the meaning · dict = hear, lay the tiles · build = read the meaning, lay the tiles */
export function askLine(line, how, lang, pool, rnd = Math.random, voice = true) {
  const { t, th, src, i } = line, base = { src, key: `l:${src}:${i}:${how}`, th }, toks = tiles(t, lang)
  if (how === 'mean' && voice) { const wrong = mix(pool.filter((p) => p.th && p.th !== th), rnd).slice(0, 2).map((p) => p.th); return wrong.length < 2 ? null : { ...base, k: 'listen', say: t, q: 'พูดว่าอะไร', ...opts(th, wrong, rnd), line: t, skill: 'l' } }
  if (!fitsTiles(t, lang)) return null
  if (how === 'dict' && voice) return { ...base, k: 'order', say: t, q: 'ฟังแล้วเรียงให้ตรงกับที่ได้ยิน', a: [toks.join(' ')], toks, skill: 'l' }
  return { ...base, key: `l:${src}:${i}:build`, k: 'order', q: th, sub: 'เรียงเป็นประโยค', a: [toks.join(' ')], toks, skill: 'g' }
}
/** the lines of a lesson that mean something: its dialogue, and the examples of its grammar */
export function linesOf(l) { const b = l.body; if (!b) return []; const out = []; b.dialog.lines.forEach(([, t, th]) => th && out.push({ t, th })); (b.grammar || []).forEach((g) => g.ex.forEach(([t, th]) => th && /[ก-๙]/.test(th) && /[.?!。？！]\s*$/.test(t) && !/[・·+]|จังหวะ/.test(t + th) && out.push({ t, th }))); b.words.forEach(([, , , ex, exTh]) => ex && exTh && out.push({ t: ex, th: exTh })); const seen = new Set(); return out.filter((x) => !seen.has(rubyPlain(x.t)) && seen.add(rubyPlain(x.t))).map((x, i) => ({ ...x, src: l.id, i })) }
/** a question of the lessons with its place; without a voice a listening one is read instead */
export function fromLesson(q, l, place, lang, voice = true) {
  const key = `q:${l.id}:${place}`, x = { ...q, src: l.id, key, skill: q.k === 'listen' ? 'l' : q.k === 'choose' && /^q/.test(place) ? 'r' : 'g' }
  if (q.k === 'listen' && !voice) return { ...x, k: 'choose', sub: q.say, skill: 'r' }
  if (q.k === 'order') { const t = tiles((q.a || [])[0], lang); return { ...x, toks: t.length > 1 ? t : String(q.a[0]).split(/\s+/) } }
  if (q.k === 'type') {
    const key = (q.a || []).find((s) => !String(s).startsWith('/')) || '', t = tiles(key, lang); if (t.length >= 2 && t.length <= 9) return { ...x, toks: t, qt: asLaid(q.q) }
    // one word, and no keyboard for it: its signs are laid, among a few that do not belong
    if (lang !== 'en' && key) { const sg = signs(key); if (sg.length <= 10) { const have = new Set(sg.map(rubyPlain)), more = []; for (const w of l.body.words) for (const c of signs(w[0])) if (more.length < 3 && !have.has(rubyPlain(c)) && /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(c)) { have.add(rubyPlain(c)); more.push(c) } return { ...x, toks: sg, more, qt: asLaid(q.q) } } }
  }
  return x
}
/** the signs of a word, a marked one whole */
export const signs = (s) => (String(s).replace(/\s+/g, '').match(/\{[^{}|]+\|[^{}]+\}|[\s\S]/gu) || [])
const asLaid = (s) => String(s).replace(/พิมพ์คำว่า/g, 'เรียงคำว่า').replace(/พิมพ์|เขียน/g, 'เรียง').replace(/\s*\((?:คานะ|อักษรจีน|อักษร|ฮันกึล)[^)]*\)|เป็นคานะหรือโรมาจิ|หรือเรียงโรมาจิ/g, '')
/** a question that asks for free words of his own (any answer of a form) cannot be marked fairly */
export const open = (q) => q.k === 'type' && (q.a || []).every((s) => String(s).startsWith('/'))
/** the answer of laid tiles */
export const laid = (toks) => toks.join(' ')
/** compared as the tiles show it, or as any accepted answer */
export const plainOf = (s) => rubyPlain(s).replace(/[\s.,!?。、，！？…]/g, '').toLowerCase()
export const kanaOf = (s) => rubyKana(s)
