/**
 * Where he stands in a language. Lives in the vocab item (one for all languages):
 *   learn[lang] = { on, how: 'zero'|'pick'|'test', sec (where the road starts, 1..4), prof {l,r,v,g} 0..4 from the short test, know {lessonId: date} (he says he knows it) ,
 *                   zero (first five minutes done), days {date: {s,r,n}}, read {storyId: date}, exam {sec: {...}} (test.js), weak {l,r,v,g: until}, miss {key: {...}} }
 *   learnSet = { lang, min, th (Thai reading), ro (pinyin, furigana, romanisation), tr (meaning at once), sc (letters), wr (writing by hand) }
 *   path[lang][lessonId] = { pt: [date, date, date, date] (four short parts), s1, s2, s3, rub, re, passed, skip } as before.
 * A level he chose himself and a level he proved are kept apart: choosing never marks a lesson as passed. Speaking is not asked for and not marked. Pure.
 */
import { todayISO } from '../format'
import { addDays } from './memory'
export const SKILLS = { l: 'ฟัง', r: 'อ่าน', v: 'คำศัพท์', g: 'ประโยค' }
export const SECS = [1, 2, 3, 4], PARTS = 4
export const PART_NAME = ['คำแรก', 'คำต่อ', 'รูปประโยค', 'ใช้จริง']
export const SET0 = { lang: 'en', min: 15, th: true, ro: true, tr: true, sc: true, wr: false }
export const MINUTES = [3, 15, 30]
export const CAN = { 1: ['อ่านตัวอักษรและเสียงพื้นฐาน', 'ทักทาย บอกชื่อ บอกว่ามาจากไหน'], 2: ['บอกเวลา ครอบครัว และที่อยู่', 'เล่ากิจวัตรในหนึ่งวัน'], 3: ['สั่งอาหาร ซื้อของ ถามทาง', 'นัดเพื่อนและขอความช่วยเหลือ'], 4: ['เล่าเรื่องที่ผ่านมาและบอกแผน', 'อ่านข้อความ ป้าย และแบบฟอร์มสั้น ๆ'] }
/** his switches. Letters belong to the language: taught from the first when he begins at step 1, not when he begins later (he reads them), until he says otherwise */
export const setOf = (v) => { const s = { ...SET0, lang: v?.pathPrefs?.main || v?.prefs?.lang || 'en', ...(v?.learnSet || {}) }, L = v?.learn?.[s.lang]; return { ...s, sc: L?.sc ?? (L?.sec || 1) === 1 } }
export const learnOf = (v, lang) => v?.learn?.[lang] || {}
export const started = (v, lang) => !!learnOf(v, lang).on || Object.keys(v?.path?.[lang] || {}).length > 0
export const secOf = (id) => Math.ceil(+String(id).split('-')[1] / 8)
export const withLearn = (v, lang, patch) => ({ ...v, learn: { ...(v.learn || {}), [lang]: { ...learnOf(v, lang), ...patch } } })
/** the parts of a lesson that are done; progress from before counts: understood = 2 parts, practised = 3, used = all */
export function partsOf(p) { const pt = [...(p?.pt || [])]; const upTo = p?.passed || p?.skip || p?.s3 ? 4 : p?.s2 ? 3 : p?.s1 ? 2 : 0; for (let i = 0; i < upTo; i++) pt[i] ||= p.s3 || p.s2 || p.s1 || p.passed || p.skip; return Array.from({ length: PARTS }, (_, i) => pt[i] || null) }
export const studied = (p) => partsOf(p).every(Boolean)
export const known = (v, lang, id) => !!learnOf(v, lang).know?.[id]
/** the lesson after which the road begins */
export const startIdx = (v, lang) => ((learnOf(v, lang).sec || 1) - 1) * 8
/** may this lesson be opened: everything in the steps he has reached, and the next one */
export function open(path, v, lang, i) { const L = path.LESSONS, prog = v?.path?.[lang] || {}, here = nowOf(path, v, lang); return i <= Math.max(here.idx, startIdx(v, lang)) || studied(prog[L[i].id]) || L[i].sec <= here.sec }
/** the lesson and part that come now: { lesson, idx, part, sec } or { done: true } */
export function nowOf(path, v, lang) {
  const L = path.LESSONS, prog = v?.path?.[lang] || {}
  for (let i = startIdx(v, lang); i < L.length; i++) { const l = L[i]; if (!l.body || known(v, lang, l.id)) continue; const pt = partsOf(prog[l.id]), part = pt.findIndex((x) => !x); if (part >= 0) return { lesson: l, idx: i, part, sec: l.sec } }
  return { done: true, idx: L.length - 1, sec: 4 }
}
export const secCount = (path, v, lang, sec) => path.LESSONS.filter((l) => l.sec === sec && (studied(v?.path?.[lang]?.[l.id]) || known(v, lang, l.id))).length
/** lessons used to the end on an earlier day that wait for their check (the check gives the lesson its EXP, as before) */
export function toCheck(path, v, lang, today = todayISO()) { const prog = v?.path?.[lang] || {}; return path.LESSONS.filter((l) => { const p = prog[l.id]; return l.body && p && !p.passed && !p.skip && studied(p) && (p.s3 || [...(p.pt || [])].filter(Boolean).sort().pop() || '') < today && (p.re?.date || '') < today }) }
/** a part is finished. The old marks are written too, so an older app and the rest of the game go on reading them */
export function finishPart(v, lang, l, part, score, today = todayISO()) {
  const path = v.path || {}, lp = path[lang] || {}, p = lp[l.id] || {}, pt = partsOf(p); pt[part] ||= today; const c = { ...(p.sc || {}), [part]: score }
  const q = { ...p, pt, sc: c, ...(pt[0] && pt[1] && !p.s1 ? { s1: today } : {}), ...(pt[2] && !p.s2 && pt[0] && pt[1] ? { s2: today } : {}) }
  if (pt.every(Boolean) && !p.s3) { q.s1 ||= today; q.s2 ||= today; q.s3 = today }
  return { ...v, path: { ...path, [lang]: { ...lp, [l.id]: q } } }
}
export const CHECK_PASS = 0.7
/** the check on a later day: 70% = passed (once, for ever); less = it comes again another day, nothing is taken away */
export function finishCheck(v, lang, id, right, total, today = todayISO()) { const path = v.path || {}, lp = path[lang] || {}, p = lp[id] || {}; if (p.passed) return v; const ok = total > 0 && right / total >= CHECK_PASS; return { ...v, path: { ...path, [lang]: { ...lp, [id]: { ...p, re: { date: today, score: right }, ...(ok ? { passed: today } : {}) } } } } }
/** a session is over: the day keeps how much he did */
export function logDay(v, lang, { right = 0, total = 0, min = 0 }, today = todayISO()) { const L = learnOf(v, lang), d = L.days?.[today] || {}, days = { ...(L.days || {}), [today]: { s: (d.s || 0) + 1, r: (d.r || 0) + right, n: (d.n || 0) + total, m: (d.m || 0) + min } }; const keep = Object.keys(days).sort().slice(-400); return withLearn(v, lang, { days: Object.fromEntries(keep.map((k) => [k, days[k]])) }) }
/** the last seven days, and how long he was away */
export function week(v, lang, today = todayISO()) { const D = learnOf(v, lang).days || {}; return Array.from({ length: 7 }, (_, i) => { const d = addDays(today, i - 6); return { d, on: !!D[d] } }) }
export const lastDay = (v, lang) => Object.keys(learnOf(v, lang).days || {}).sort().pop() || null

/* ---------- the book of mistakes ---------- */
export const MISS_MAX = 80
/** wrong → it goes into the book; right on two different later days → it leaves. q is kept small: where it comes from, and the question itself */
export function noteAnswer(v, lang, q, ok, today = todayISO()) {
  if (!q.key) return v; const L = learnOf(v, lang), miss = { ...(L.miss || {}) }, m = miss[q.key]
  if (!ok) { const { word, ...bare } = q; miss[q.key] = { q: m?.q || { ...bare, ...(word ? { word } : {}) }, n: (m?.n || 0) + 1, ok: 0, d: today, sk: q.skill || 'g' }; const ks = Object.keys(miss); if (ks.length > MISS_MAX) ks.sort((a, b) => miss[a].d.localeCompare(miss[b].d)).slice(0, ks.length - MISS_MAX).forEach((k) => delete miss[k]) }
  else if (m) { if (m.d >= today) return v; if ((m.ok || 0) + 1 >= 2) { delete miss[q.key]; return withLearn(v, lang, { miss, fixed: (L.fixed || 0) + 1 }) } miss[q.key] = { ...m, ok: (m.ok || 0) + 1, d: today } }
  else return v
  return withLearn(v, lang, { miss })
}
export const missed = (v, lang, today = todayISO(), skill = null) => Object.entries(learnOf(v, lang).miss || {}).filter(([, m]) => m.d < today && (!skill || m.sk === skill)).sort((a, b) => b[1].n - a[1].n || a[1].d.localeCompare(b[1].d)).map(([, m]) => m.q)
/** the sides that need more: from the last exam, for some days */
export const weakOf = (v, lang, today = todayISO()) => Object.entries(learnOf(v, lang).weak || {}).filter(([, d]) => d >= today).map(([k]) => k)
