/** Digital Gate on two devices (lib/dg/ledger.js): real actions on three devices, joined in any order and any number of times. Nothing is paid twice, nothing is lost. node tests/check-gate-save.mjs [stories] [seed] */
import * as G from '../src/lib/dg/game.js'
import * as W from '../src/lib/dg/world.js'
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; if (fails < 12) console.log('FAIL', m) } }
const T0 = Date.UTC(2026, 11, 28, 3), H = 3600e3, J = JSON.stringify, sort = (x) => (x && typeof x === 'object' ? Array.isArray(x) ? x.map(sort) : Object.fromEntries(Object.keys(x).sort().map((k) => [k, sort(x[k])])) : x), eq = (a, b) => J(sort(a)) === J(sort(b))
const prof = { a: { model: 'x', element: 'Data', stage: 'IV', mode: 'battle' }, b: { model: 'y', element: 'Virus', stage: 'III', mode: 'battle' } }
const fresh = (o = {}, w = {}) => { const g = W.normW({ ...G.fresh(), partner: 'A', partnerAt: 1, gated: { A: 1, B: 2 }, coins: 50, bag: { m_vine: 9, m_dew: 9, m_rail: 9, m_chip: 9, m_shard: 20 }, week: { id: '2026-12-28', bonus: false, list: [['any', null], ['stage', 'IV'], ['attr', 'Data']].map(([t, v]) => ({ t, v, goal: 1, kind: 'any', coins: 10, item: 'U1', n: 0, done: false })) }, ...o }); Object.assign(g.w, { step: 9, res: { R1: T0, R2: T0, R4: T0 }, lots: { smith: 1, onsen: 1, stage: 1, lost: 1 }, jobsAt: T0 }, w); return g }
const team = [{ key: 'a', life: { id: 'A' } }]
const M = W.mergeW, all = (a, b) => { const x = M(a, b), y = M(b, a); ok(eq(x, y), 'the same from both sides'); ok(eq(M(x, a), x) && eq(M(x, b), x) && eq(M(x, x), x), 'joining again changes nothing'); return x }
// the cases Codex found (29 Dec)
{ const s = fresh(), a = W.act(s, W.shopBuy(s, 'mat', T0).g, 'p', null, T0), b = W.act(s, W.sideStart(s, 'coin'), 'q', null, T0 + 1), m = all(a, b), x = W.shopList(s, T0)[1]; ok(m.coins === 40 && m.bag[x.item] === (s.bag[x.item] || 0) + 5 && m.w.q.coin && W.shopList(m, T0)[1].sold, `a purchase is paid (${m.coins})`) }
{ const s = fresh(); s.week.list.forEach((r) => { r.n = 1 }); let a = s, b = s; a = W.act(a, G.claimWeek(a, 0).g, 'p', null, T0); b = W.act(b, G.claimWeek(b, 1).g, 'q', null, T0); b = W.act(b, G.claimWeek(b, 2).g, 'q', null, T0); const m = all(a, b); ok(m.coins === 80 && m.bag.U1 === 3 && m.bag.RX === 1 && m.week.bonus, `weekly requests: all points and the bonus once (${m.coins}, ${m.bag.RX})`)
  const m2 = all(W.act(m, W.sideStart(m, 'boat'), 'p', null, T0 + 5), b); ok(m2.bag.RX === 1 && m2.coins === 80, 'and only once later on') }
{ const s = fresh({}, { q: { flags: { s: 1, n: 0 } } }), m = all(W.act(s, W.sideStep(s, 'flags', 0), 'p'), W.act(s, W.sideStep(s, 'flags', 2), 'q')); ok(m.w.q.flags.n === 2, `two marks found apart are two (${m.w.q.flags.n})`) }
{ const s = fresh(); const a = W.act(s, { ...s, w: { ...s.w, tide: 0, pos: { m: 'port' } } }, 'p', null, T0 + 9), b = W.act(s, W.winW(s, { ids: ['F2'], team, prof, rnd: () => 0.99, now: T0 + 5 }).g, 'q', null, T0 + 5), m = all(a, b); ok(m.w.tide === 0 && m.w.pos.m === 'port' && m.wins === 1, 'tide and place by their own time') }
{ const s = fresh(), m = all(W.act(s, W.openChest(s, 'c4').g, 'p', null, T0), W.act(s, W.openChest(s, 'c4').g, 'q', null, T0)); ok(m.coins === 60 && Object.keys(m.w.gear).length === 1, `one chest once (${m.coins}, ${Object.keys(m.w.gear).length})`) }
{ const s = fresh({ coins: 12 }), a = W.act(s, W.shopBuy(s, 'mat', T0).g, 'p', null, T0), b = W.act(s, W.shopBuy(s, 'care', T0).g, 'q', null, T0), m = all(a, b); ok(m.coins === -10, `spent twice: owed and earned back (${m.coins})`); ok(!W.shopBuy(m, 'shard', T0 + 30 * H), 'nothing is sold on credit') }
{ const s = fresh(), old = structuredClone(W.act(s, W.sideStart(s, 'coin'), 'p', null, T0)); old.coins += 7; old.bag.m_vine -= 2; const m = all(old, W.act(old, W.shopBuy(old, 'mat', T0).g, 'q', null, T0)); ok(m.coins === 47, `an older app wrote in between (${m.coins})`) }
{ const s = fresh(), a = W.act(s, W.collect(s, T0 + 5 * H).g, 'p', null, T0 + 5 * H), b = W.act(s, W.collect(s, T0 + 9 * H).g, 'q', null, T0 + 9 * H), m = all(a, b); ok(m.bag.m_rail === b.bag.m_rail && m.coins === b.coins, 'the town works once') }
// random stories: the balance must be what a list of everything that happened says
const STORIES = +(process.argv[2] || 1500); let z = +(process.argv[3] || 7); const rn = () => (z = (z * 48271) % 2147483647) / 2147483647, pick = (k) => Math.floor(rn() * k)
const things = (g) => { const o = { coins: g.coins, wins: g.wins }; for (const [m, x] of [['bag', g.bag], ['xp', g.xp], ['kills', g.w.kills]]) for (const k in x) if (x[k]) o[`${m}.${k}`] = x[k]; return o }
for (let i = 0; i < STORIES; i++) {
  const s = fresh({}, { yard: { id: 'B', at: T0 - 5 * H } }), dev = ['p', 'q', 'r'].map((id) => ({ id, g: s })), log = new Map(), start = things(s); let now = T0, uid = 0
  const put = (q, r, key) => { if (!r) return; const to = r.g || r, a = things(q.g), b = things(to), d = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if ((b[k] || 0) !== (a[k] || 0)) d[k] = (b[k] || 0) - (a[k] || 0); q.g = W.act(q.g, to, q.id, null, now); const kk = key || `u${uid++}`, old = log.get(kk), w = (x) => Object.values(x).reduce((p, v) => p + Math.abs(v), 0); if (!old || w(d) > w(old)) log.set(kk, d) }
  for (let k = 0; k < 18; k++) {
    now += pick(5) * H; const q = dev[pick(3)], g = q.g, u = pick(12)
    if (u < 2) put(q, W.winW(g, { ids: ['F2'], team, prof, rnd: rn, now }))
    else if (u === 2) { const id = ['mat', 'care', 'shard'][pick(3)]; put(q, W.shopBuy(g, id, now)) }
    else if (u === 3) { const c = ['c1', 'c2', 'c4', 'c6'][pick(4)]; put(q, W.openChest(g, c), `chest${c}`) }
    else if (u === 4) put(q, W.collect(g, now), `job${g.w.jobsAt}`)
    else if (u === 5) put(q, W.soak(g, now), `soak${G.day(now)}`)
    else if (u === 6) put(q, W.swap(g, ['m_vine', 'm_dew', 'm_rail'][pick(3)], 'm_chip'))
    else if (u === 7) { const j = pick(3), r = g.week.list[j]; if (r.n >= r.goal && !(g.week.list.filter((x) => !x.done).length === 1)) put(q, G.claimWeek(g, j), `wk${j}`) }
    else if (u === 8) put(q, W.yardTake(g, now), `yard${g.w.yard?.at}`)
    else { const o = dev[pick(3)]; if (o !== q) { const m = all(q.g, o.g); q.g = m; if (rn() < 0.5) o.g = m } }
  }
  const e = M(M(dev[0].g, dev[1].g), dev[2].g), e2 = M(dev[2].g, M(dev[1].g, dev[0].g)); ok(eq(e, e2), 'three devices in any order')
  const want = { ...start }; for (const d of log.values()) for (const k in d) want[k] = (want[k] || 0) + d[k]
  if (e.week.bonus) want['bag.RX'] = 1
  const have = things(e), off = [...new Set([...Object.keys(want), ...Object.keys(have)])].filter((k) => Math.abs((want[k] || 0) - (have[k] || 0)) > 0.01); ok(!off.length, `story ${i}: ${off.map((k) => `${k} ${have[k] || 0} not ${want[k] || 0}`).join(', ')}`)
}
console.log(fails ? `${fails} of ${n} FAILED` : `ok: ${n} checks, ${STORIES} stories`); process.exit(fails ? 1 : 0)
