/**
 * The words and lessons of two devices that both learned something before they met. Nothing learned is lost: of every word the later answer counts, of every lesson the
 * marks of both, of every day and exam the larger. Settings come from the device that saved last. It needs no shared copy, and meeting twice changes nothing. Pure.
 */
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x), J = JSON.stringify
const first = (a, b) => (!a ? b : !b ? a : String(a) <= String(b) ? a : b), keys = (a, b) => [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])]
const each = (a, b, f) => Object.fromEntries(keys(a, b).map((k) => [k, a?.[k] === undefined ? b[k] : b?.[k] === undefined ? a[k] : J(a[k]) === J(b[k]) ? a[k] : f(a[k], b[k], k)]))
const order = (x, y, by) => { for (const f of by) { const a = f(x) ?? '', b = f(y) ?? ''; if (a !== b) return a > b ? x : y } return J(x) >= J(y) ? x : y }
// each part is chosen by values that the merging itself does not change, so that a third meeting chooses the same
const card = (x, y) => { const c = order(x, y, [(q) => q.last, (q) => q.due, (q) => q.s || 0, (q) => q.f || 0, (q) => q.box || 0, (q) => q.bd]), { use, ...k } = c; return { ...k, seen: Math.max(x.seen || 0, y.seen || 0), right: Math.max(x.right || 0, y.right || 0), wrong: Math.max(x.wrong || 0, y.wrong || 0), ...(x.use || use || y.use ? { use: Math.max(x.use || 0, y.use || 0) } : {}) } }
const lesson = (x, y) => { const o = { ...x, ...y }; for (const k of Object.keys(o)) { if (x[k] === undefined || y[k] === undefined || J(x[k]) === J(y[k])) { o[k] = x[k] ?? y[k]; continue } o[k] = k === 'pt' ? Array.from({ length: 4 }, (_, i) => first(x.pt[i], y.pt[i]) || null) : k === 'sc' ? each(x.sc, y.sc, (p, q) => Math.max(p ?? 0, q ?? 0)) : k === 're' ? order(x.re, y.re, [(q) => q.date, (q) => q.score || 0]) : ['s1', 's2', 's3', 'passed', 'skip'].includes(k) ? first(x[k], y[k]) : J(x[k]) >= J(y[k]) ? x[k] : y[k] } return o }
const exam = (x, y) => { const log = [...new Map([...(x.log || []), ...(y.log || [])].map((r) => [J(r), r])).values()].sort((a, b) => a.d.localeCompare(b.d) || J(a).localeCompare(J(b))).slice(-12), a = (x.seen || []).length >= (y.seen || []).length ? x : y, b = a === x ? y : x; return { ...b, ...a, log, seen: [...(b.seen || []).filter((k) => !(a.seen || []).includes(k)), ...(a.seen || [])], ...(x.ok || y.ok ? { ok: first(x.ok, y.ok) } : {}), ...(x.ear || y.ear ? { ear: true } : {}), ...(x.kept || y.kept ? { kept: first(x.kept, y.kept) } : {}), ...(x.asked || y.asked ? { asked: [x.asked, y.asked].filter(Boolean).sort().pop() } : {}) } }
const dayOf = (L) => Object.keys(L?.days || {}).sort().pop() || ''
/** n = the newer device's, o = the older's */
const language = (n, o) => {
  const out = { ...o, ...n, days: each(n.days, o.days, (x, y) => ({ s: Math.max(x.s || 0, y.s || 0), r: Math.max(x.r || 0, y.r || 0), n: Math.max(x.n || 0, y.n || 0), m: Math.max(x.m || 0, y.m || 0) })), read: each(n.read, o.read, first), exam: each(n.exam, o.exam, exam) }
  if (n.on || o.on) out.on = first(n.on, o.on); if (n.zero || o.zero) out.zero = first(n.zero, o.zero)
  // a mistake that one device has put right must not come back from the other, unless it was made after that
  const late = dayOf(n), M = each(n.miss, o.miss, (x, y) => order(x, y, [(q) => q.d, (q) => q.ok || 0])); for (const k of Object.keys(M)) if (!n.miss?.[k] && o.miss?.[k] && n.miss && o.miss[k].d <= late && dayOf(o) < late) delete M[k]; out.miss = M
  if (n.fixed || o.fixed) out.fixed = Math.max(n.fixed || 0, o.fixed || 0)
  for (const k of ['days', 'read', 'exam', 'miss']) if (!Object.keys(out[k] || {}).length) delete out[k]
  return out
}
const list = (n, o, id) => { const seen = new Set((n || []).map(id)); return [...(n || []), ...(o || []).filter((x) => !seen.has(id(x)))] }
export function mergeVocab(local, remote) {
  const [n, o] = local.rev >= remote.rev ? [local.data || {}, remote.data || {}] : [remote.data || {}, local.data || {}], out = { ...o, ...n }
  const put = (k, x) => { if (n[k] !== undefined || o[k] !== undefined) out[k] = x }
  put('cards', each(n.cards, o.cards, card)); put('path', each(n.path, o.path, (x, y) => each(x, y, lesson))); put('course', each(n.course, o.course, (x, y) => each(x, y, (p, q) => order(p, q, [(z) => z.best || 0])))); put('courseSets', each(n.courseSets, o.courseSets, first)); put('learn', each(n.learn, o.learn, language))
  put('custom', list(n.custom, o.custom, (x) => x.id)); put('customCats', list(n.customCats, o.customCats, (x) => x.id)); put('pathLog', list(n.pathLog, o.pathLog, J).sort((a, b) => String(b.d).localeCompare(String(a.d))).slice(0, 300))
  for (const k of ['learnSet', 'prefs', 'pathPrefs']) if (isObj(n[k]) || isObj(o[k])) out[k] = { ...(o[k] || {}), ...(n[k] || {}) }
  const same = J(sort(out)) === J(sort(remote.data)); return { data: out, push: !same }
}
const sort = (x) => (Array.isArray(x) ? x.map(sort) : isObj(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sort(x[k])])) : x)
/** the server's copy lacks something this device had already handed over (the other device saved over it in the same moment) */
const amount = (v) => { let n = 0; for (const c of Object.values(v?.cards || {})) n += c.seen || 1; for (const L of Object.values(v?.path || {})) for (const p of Object.values(L)) n += (p.pt || []).filter(Boolean).length + ['s1', 's2', 's3', 'passed', 'skip'].filter((k) => p[k]).length; for (const L of Object.values(v?.learn || {})) { for (const d of Object.values(L.days || {})) n += d.s || 0; for (const e of Object.values(L.exam || {})) n += (e.log || []).length } return n }
export const behind = (local, remote) => amount(remote) < amount(local)
