/**
 * Two devices, one Gate (29 Dec 2026). What can be counted (light shards, things, EXP, bond, wins, chip and core steps)
 * is kept twice: as the number the game reads, and as who added what. Every open page writes only its own row, so two
 * saves are joined by taking the longer row of each writer: nothing is paid twice, nothing is lost, in any order, any
 * number of times. What can happen only once (a chest, a side story, a round of the town's work) has a key instead; both
 * devices may have done it, it counts once. A balance both have spent goes below zero and is earned back.
 * Choices (look, tide, place, each slot of the gear) carry the time they were made: the later one holds, choice by choice.
 * One piece is worn by one: when two devices gave it to two, the later one wears it. A round of the town's work is one
 * event of its own, so a device that fetched two rounds and one that fetched them singly agree. Old daily events are
 * folded into their writer's row only after the server has them (tidy); what remains of them is a short mark.
 */
const MAPS = { bag: (g) => g.bag, xp: (g) => g.xp, bond: (g) => g.bond, chips: (g) => g.chips, train: (g) => g.train, gear: (g) => g.gear, kills: (g) => g.w.kills }
const TOP = { bond: 100, chips: 2, train: 5, gear: 5 }, COUNT = ['coins', 'wins']
const flat = (g) => { const o = {}; for (const k of COUNT) if (g[k]) o[k] = g[k]; for (const m in MAPS) { const x = MAPS[m](g) || {}; for (const k in x) if (x[k]) o[`${m}.${k}`] = x[k] } return o }
const plus = (o, v, s = 1) => { for (const k in v) { o[k] = +(((o[k] || 0) + s * v[k]).toFixed(4)); if (!o[k]) delete o[k] } return o }
const size = (v) => Object.values(v).reduce((a, n) => a + Math.abs(n), 0), same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b)
/** rounds of work that lie over each other (the clock tower shortened them on one device): the earlier one counts */
const jobOf = (k) => { const m = /^job:(\d+):(\d+)$/.exec(k); return m && [+m[1], +m[1] + +m[2]] }
function idle({ ev, did = [] }) { const out = new Set(); let end = 0; for (const k of Object.keys(ev).filter(jobOf).sort((x, y) => jobOf(x)[0] - jobOf(y)[0] || jobOf(x)[1] - jobOf(y)[1])) { const [a, b] = jobOf(k); if (a < end || did.some(([p, q]) => a < q && b > p)) out.add(k); else end = b } return out }
/** hours of work already folded away, as a few stretches: whatever lies over them is a twin */
const joinHours = (l) => l.map((x) => [...x]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).reduce((o, x) => { const p = o.at(-1); if (p && x[0] <= p[1]) p[1] = Math.max(p[1], x[1]); else o.push(x); return o }, [])
const total = (led) => { const o = {}, no = idle(led); for (const d in led.sh) plus(o, led.sh[d].v); for (const k in led.ev) if (!no.has(k)) plus(o, led.ev[k].v); return o }
/** what is worn, from who wrote which slot when: a piece sits in the slot that took it last */
const slots = (eq) => { const o = {}; for (const l in eq || {}) for (const s in eq[l]) if (eq[l][s]) o[`${l}|${s}`] = eq[l][s]; return o }
function worn(wr, gear) { const at = {}, eq = {}; for (const k of Object.keys(wr).sort()) { const [t, id] = wr[k]; if (id && gear[id] && (!at[id] || t >= at[id][0])) at[id] = [t, k] } for (const id in at) { const [l, s] = at[id][1].split('|'); (eq[l] ??= {})[s] = id } return eq }
const mark = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36) }
const cap = (k, n) => Math.min(TOP[k.split('.')[0]] ?? Infinity, n)
const view = (g, t) => { for (const k of COUNT) g[k] = t[k] || 0; for (const m in MAPS) { const x = MAPS[m](g); for (const k in x) x[k] = 0 } for (const q in t) { const i = q.indexOf('.'); if (i > 0) MAPS[q.slice(0, i)](g)[q.slice(i + 1)] = cap(q, t[q]) } return g }

/** a save from before, or one an older app wrote on since: what no row explains goes into the row "$0" */
export function open(g) {
  const led = g.w.led ? { sh: { ...g.w.led.sh }, ev: { ...g.w.led.ev }, ts: { ...g.w.led.ts }, wr: { ...g.w.led.wr }, no: { ...g.w.led.no }, did: g.w.led.did || [] } : { sh: {}, ev: {}, ts: {}, wr: {}, no: {}, did: [] }, t = total(led), now = flat(g), d = {}
  for (const k of new Set([...Object.keys(t), ...Object.keys(now)])) { const n = (now[k] || 0) - cap(k, t[k] || 0); if (Math.abs(n) > 1e-3) d[k] = n }
  if (!led.sh.$0 || size(d)) led.sh.$0 = { n: (led.sh.$0?.n || 0) + 1, v: plus({ ...led.sh.$0?.v }, d) }
  const a = slots(worn(led.wr, g.w.gear)), b = slots(g.w.eq); for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[k] !== b[k]) led.wr[k] = [g.w.led ? Math.max(g.w.at || 0, (led.wr[k]?.[0] || 0) + 1) : 0, b[k] || null]
  return { ...g, w: { ...g.w, led } }
}

/* ---------- writing ---------- */
const CHOICE = ['look', 'meal', 'yard', 'wait', 'tide', 'pos', 'hunt', 'heat'], EACH = ['pity'], EACH0 = ['worn', 'focus', 'inherit'], CHOICE0 = ['squad', 'hard', 'timing']
const DAILY = /^(job|talk|song|soak|mail|snap|yard|up|break|shop|dig|deed):/, KEEP = 30 * 864e5
const dayOf = (t) => new Date(t + 7 * 3600e3).toISOString().slice(0, 10)
/** the things of a change that can happen only once: [key, what it brought] (null = all of it) */
function once(a, b, { breakGives = () => 0, rounds = () => [] } = {}) {
  const A = a.w, B = b.w, out = [], news = (x, y) => Object.keys(y || {}).filter((k) => y[k] && !x?.[k])
  if (b.wins > a.wins) return out
  for (const id of news(A.gone, B.gone)) if (A.gear[id]) out.push([`break:${id}`, { 'bag.m_shard': breakGives(A.gear[id]) }])
  if (out.length) return out
  const add = (k) => out.push([k, null]), wk = b.week, old = a.week?.id === wk?.id ? a.week : null
  if (old) wk.list.forEach((r) => { const o = old.list.find((x) => x.t === r.t && x.v === r.v); if (r.done && !o?.done) add(`week:${wk.id}:${r.t}:${r.v}`) })
  if (old && wk.bonus && !old.bonus) out.unshift([`week:${wk.id}:bonus`, { 'bag.RX': 1 }])
  for (const m in b.line) if (b.line[m].step > (a.line[m]?.step || 0)) add(`line:${m}:${b.line[m].step}`)
  for (const k in B.q) if (B.q[k].s === 2 && A.q[k]?.s !== 2) add(`side:${k}`)
  for (const k of news(A.done, B.done)) add(`done:${k}`)
  if (A.jobsAt && B.jobsAt !== A.jobsAt) return [...out, ...rounds(a, b)]
  if (B.shopDay) for (const id of B.shopDay.sold) if (A.shopDay?.d !== B.shopDay.d || !A.shopDay.sold.includes(id)) add(`shop:${B.shopDay.d}:${id}`)
  for (const m of ['train', 'gear', 'chips']) for (const k in b[m]) if (b[m][k] === (a[m][k] || 0) + 1) add(`rank:${m}:${k}:${b[m][k]}`)
  if (B.song !== A.song && B.song) add(`song:${dayOf(B.song)}`)
  if (B.soak !== A.soak && B.soak) add(`soak:${dayOf(B.soak)}`)
  if (B.mail !== A.mail && B.mail) add(`mail:${dayOf(B.mail)}`)
  if (B.snap !== A.snap && B.snap) add(`snap:${dayOf(B.snap)}`)
  if (A.yard && !B.yard) add(`yard:${A.yard.at}`)
  for (const k in b.bondDay) if (b.bondDay[k] !== a.bondDay[k]) add(`talk:${k}:${b.bondDay[k]}`)
  for (const k of [...B.suits.filter((x) => !A.suits.includes(x)), ...B.heads.filter((x) => !A.heads.includes(x))]) add(`sew:${k}`)
  for (const [n, l] of [['medal', 'medals'], ['good', 'shop']]) for (const k of b[l]) if (!a[l].includes(k)) add(`${n}:${k}`)
  for (const k in B.gear) if (A.gear[k] && B.gear[k].u > A.gear[k].u) add(`up:${k}:${B.gear[k].u}`)
  return out
}
/** a → b was one action of the page `me`: note it. `key` names something that happens once and cannot be read from the two states */
export function track(a, b, me, { key = null, now = Date.now(), ...how } = {}) {
  if (a === b || !b) return b
  a = open(a); const led = { sh: { ...a.w.led.sh }, ev: { ...a.w.led.ev }, ts: { ...a.w.led.ts }, wr: { ...a.w.led.wr }, no: a.w.led.no, did: a.w.led.did }, d = plus(flat(b), flat(a), -1), t = Math.max(now, 1)
  const list = key ? [[key, null]] : once(a, b, how), born = Object.keys(b.w.gear).filter((k) => !a.w.gear[k])
  for (const [k, v] of list) { const mine = v || { ...d }, g = !v && born.length ? { g: born } : {}; if (!v && !size(d) && !born.length) continue; if (led.ev[k]) continue; led.ev[k] = { d: me, t, v: mine, ...g }; plus(d, mine, -1); if (!v) break }
  const row = led.sh[me] || { n: 0, v: {} }; if (size(d)) led.sh[me] = { n: row.n + 1, v: plus({ ...row.v }, d) }
  const p = slots(a.w.eq), q = slots(b.w.eq); for (const k of new Set([...Object.keys(p), ...Object.keys(q)])) if (p[k] !== q[k]) led.wr[k] = [Math.max(t, (led.wr[k]?.[0] || 0) + 1), q[k] || null]
  for (const k of CHOICE) if (!same(a.w[k], b.w[k])) led.ts[k] = t
  for (const k of CHOICE0) if (!same(a[k], b[k])) led.ts[k] = t
  for (const [L, x, y] of [[EACH, a.w, b.w], [EACH0, a, b]]) for (const m of L) for (const k of new Set([...Object.keys(x[m] || {}), ...Object.keys(y[m] || {})])) if (!same(x[m]?.[k], y[m]?.[k])) led.ts[`${m}.${k}`] = t
  return { ...b, w: { ...b.w, led } }
}

/** after the server took this save: what is a month old and of a daily kind goes into the row of its writer, a mark of its name stays for a year */
export function tidy(g, me, now = Date.now()) {
  const led = g.w.led; if (!led) return g
  const f = dayOf(now - KEEP), over = idle(led), given = new Set(Object.values(led.ev).flatMap((e) => e.g || [])), old = Object.keys(led.ev).filter((k) => led.ev[k].d === me && !led.ev[k].g && !over.has(k) && !(/^(break|up):/.test(k) && given.has(k.split(':')[1])) && DAILY.test(k) && dayOf(led.ev[k].t) < f); if (!old.length) return g
  const ev = { ...led.ev }, no = { ...led.no }, v = { ...led.sh[me]?.v }
  const did = joinHours([...(led.did || []), ...old.map(jobOf).filter(Boolean)])
  for (const k of old) { const d = dayOf(ev[k].t); plus(v, ev[k].v); if (!jobOf(k)) no[d] = [...new Set([...(no[d] || '').split(' ').filter(Boolean), mark(k)])].sort().join(' '); delete ev[k] }
  const last = dayOf(now - 370 * 864e5); for (const d in no) if (d < last) delete no[d]
  return { ...g, w: { ...g.w, led: { ...led, ev, no, did, sh: { ...led.sh, [me]: { n: (led.sh[me]?.n || 0) + 1, v } } } } }
}

/* ---------- joining ---------- */
/** a, b: two saves; out: them joined field by field by the older rules (story, people, lists), changed in place here */
export function join(a, b, out) {
  a = open(a); b = open(b); const x = a.w.led, y = b.w.led, sh = { ...x.sh }, ev = {}, ts = { ...x.ts }
  for (const d in y.sh) { const p = sh[d], q = y.sh[d]; if (!p || q.n > p.n) sh[d] = q; else if (d === '$0' && q.n === p.n && !same(p.v, q.v)) { const v = { ...p.v }; for (const k in q.v) v[k] = Math.max(v[k] || 0, q.v[k]); sh[d] = { n: p.n, v } } }
  const rank = (p, q) => size(q.v) - size(p.v) || (p.d < q.d ? -1 : p.d > q.d ? 1 : p.t - q.t), lost = []
  const no = {}; for (const d of new Set([...Object.keys(x.no || {}), ...Object.keys(y.no || {})])) no[d] = [...new Set(`${x.no?.[d] || ''} ${y.no?.[d] || ''}`.split(' ').filter(Boolean))].sort().join(' ')
  const gone = new Set(Object.values(no).flatMap((q) => q.split(' ')))
  for (const k of new Set([...Object.keys(x.ev), ...Object.keys(y.ev)])) {
    const c = [x.ev[k], y.ev[k]].filter(Boolean).sort(rank); if (gone.has(mark(k)) && DAILY.test(k)) { for (const e of c) lost.push(...(e.g || [])); continue }
    ev[k] = c[0]; for (const e of c.slice(1)) for (const id of e.g || []) if (!c[0].g?.includes(id)) lost.push(id) // one chest, one piece
  }
  for (const id of lost) { delete out.w.gear[id]; out.w.gone[id] = 1 }
  for (const k in ev) if (/^(break|up):/.test(k) && lost.includes(k.split(':')[1])) delete ev[k] // what was done with a piece that never was
  const later = (k, get) => { const p = x.ts[k] || 0, q = y.ts[k] || 0; if (q > p) ts[k] = q; return p !== q ? (q > p ? b : a) : !p ? null : String(JSON.stringify(get(a))) < String(JSON.stringify(get(b))) ? a : b }
  for (const k of CHOICE) { const s = later(k, (g) => g.w[k]); if (s) out.w[k] = s.w[k] } for (const k of CHOICE0) { const s = later(k, (g) => g[k]); if (s) out[k] = s[k] }
  for (const [L, at] of [[EACH, (g) => g.w], [EACH0, (g) => g]]) for (const m of L) for (const k of new Set([...Object.keys(at(a)[m] || {}), ...Object.keys(at(b)[m] || {})])) { const s = later(`${m}.${k}`, (g) => at(g)[m]?.[k]); if (!s) continue; const v = at(s)[m]?.[k]; at(out)[m] = { ...at(out)[m] }; if (v === undefined) delete at(out)[m][k]; else at(out)[m][k] = v }
  // the five requests of a week: by what they ask, not by their place; all done on two devices together = the bonus, once
  if (a.week && b.week && a.week.id === b.week.id) {
    const of = (r) => `${r.t}:${r.v}`, W = (a.week.list.length === b.week.list.length ? (JSON.stringify(a.week.list.map(of)) < JSON.stringify(b.week.list.map(of)) ? a : b) : a.week.list.length > b.week.list.length ? a : b).week, all = [...a.week.list, ...b.week.list]
    const list = W.list.map((r) => { const s = all.filter((q) => of(q) === of(r)); return { ...r, n: Math.max(...s.map((q) => q.n)), done: s.some((q) => q.done) || !!ev[`week:${W.id}:${of(r)}`] } }), bonus = a.week.bonus || b.week.bonus || list.every((r) => r.done)
    out.week = { ...W, list, bonus }; const k = `week:${W.id}:bonus`; if (bonus && !ev[k] && !(a.week.bonus || b.week.bonus)) ev[k] = { d: '$', t: 0, v: { 'bag.RX': 1 } }
  }
  const wr = { ...x.wr }; for (const k in y.wr) { const p = wr[k], q = y.wr[k]; if (!p || q[0] > p[0] || (q[0] === p[0] && String(q[1]) > String(p[1]))) wr[k] = q }
  const led = { sh, ev, ts, wr, no, did: joinHours([...(x.did || []), ...(y.did || [])]) }; out.w.led = led; out.w.eq = worn(wr, out.w.gear)
  for (const m in MAPS) { const t = {}; for (const g of [a, b]) for (const k in MAPS[m](g)) t[k] = 0; if (m === 'kills') out.w.kills = t; else out[m] = t }
  return view(out, total(led))
}

/** the row this page writes to: one for each open page of a device, used again when the page is closed */
let mine = null
export function rowOf() {
  return (mine ??= (async () => {
    let dev = null; try { dev = localStorage.getItem('lq.dg.dev'); if (!dev) { dev = Math.random().toString(36).slice(2, 8); localStorage.setItem('lq.dg.dev', dev) } } catch { /* private mode */ }
    if (!dev || !globalThis.navigator?.locks) return `${dev || ''}~${Math.random().toString(36).slice(2, 8)}`
    for (let i = 0; i < 20; i++) { const ok = await new Promise((res) => { navigator.locks.request(`lq-dg-${dev}-${i}`, { ifAvailable: true }, (l) => { res(!!l); return l ? new Promise(() => {}) : null }).catch(() => res(false)) }); if (ok) return `${dev}${i}` }
    return `${dev}~${Math.random().toString(36).slice(2, 8)}`
  })())
}
