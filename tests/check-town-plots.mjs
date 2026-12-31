// The houses of the town on two to four devices that meet the server in any order: every building is paid once, gives its stones back once, and stands or does not.
import { createServer } from 'vite'
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' }), X = (f) => v.ssrLoadModule(`/src/lib/${f}`)
const M = await X('gameMerge.js'), T = await X('townMerge.js'), { BUILDINGS } = await X('town.js'), J = JSON.stringify; let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c && bad++ < 8) console.log('✗', m) }
const PRICE = { house: 150, farm: 200, bank: 330, library: 270 }, KINDS = Object.keys(PRICE).filter((k) => BUILDINGS[k]), GOLD = { bank: 2 }
let tick = 0, ids = 0; const now = () => new Date(Date.UTC(2026, 11, 31) + ++tick * 1000).toISOString()
const build = (d, i, type, old) => { const plots = [...d.town.plots]; if (plots[i]) return d; plots[i] = { type, lv: 1, at: now(), f: PRICE[type], g: GOLD[type] || 0, ...(old ? {} : { u: `h${++ids}` }) }; return { ...d, fiat: d.fiat - PRICE[type], gold: d.gold - (GOLD[type] || 0), town: { ...d.town, plots } } }
const raise = (d, i) => { const plots = [...d.town.plots], b = plots[i]; if (!b || b.lv > 2) return d; plots[i] = { ...b, lv: b.lv + 1, up: now(), f: (b.f || 0) + PRICE[b.type] * 2 }; return { ...d, fiat: d.fiat - PRICE[b.type] * 2, town: { ...d.town, plots } } }
const raze = (d, i, old) => { const plots = [...d.town.plots], b = plots[i]; if (!b) return d; plots[i] = null; const r = Math.round(PRICE[b.type] * .3), x = now(), e = { d: '2026-12-31', i, type: b.type, lv: 0, r, at: x }; return { ...d, fiat: d.fiat + r, town: { ...d.town, plots, ...(old ? { log: [...(d.town.log || []), e] } : { gone: T.goneWith(d.town, b, i, r, x), log: [...(d.town.log || []), { ...e, b: T.bidOf(b, i) }] }) } } }
const doc = (plots, fiat = 1000, gold = 9) => ({ fiat, gold, town: { hall: 1, plots } }), meet = (b, l, r, first = true) => M.mergeGame3(b, { data: l, rev: first ? 2 : 1 }, { data: r, rev: first ? 1 : 2 }).data
const all = (d) => d.town.plots.filter(Boolean)
for (const f of [true, false]) for (const old of [false, true]) {
  // Codex, closing check of 31 Dec, 1: one house pulled down on two devices, with a new house in between and a copy that comes twice
  { const b = doc([{ type: 'house', lv: 1, at: 'a', f: 150, g: 0 }, null]), A = raze(b, 0, old), B = build(b, 1, 'house'), S = meet(b, B, A, f), C = raze(b, 0), S2 = meet(b, C, S, f), S3 = meet(b, A, S2, f); ok(S.fiat === 895, `pulled down and built: ${S.fiat}`); ok(S2.fiat === 895 && all(S2).length === 1, `the stones come back once: ${S2.fiat}`); ok(S3.fiat === 895, `and a copy that comes twice gives nothing: ${S3.fiat}`) }
  // 2: two houses built and pulled down again on two plots
  if (!old) { const b = doc([null, null]), A = raze(build(b, 0, 'house'), 0), B = raze(build(b, 1, 'house'), 1), S = meet(b, A, B, f); ok(S.fiat === 790 && !all(S).length, `both afternoons are paid: ${S.fiat}`); ok(meet(b, A, S, f).fiat === 790, 'also when one comes again') }
  { const b = doc([null]), A = raze(build(b, 0, 'house'), 0), B = raze(build(b, 0, 'house'), 0); ok(meet(b, A, B, f).fiat === 790, 'also on the same plot') }
  { const b = doc([{ type: 'house', lv: 1, at: 'a', f: 150, g: 0 }]), S = meet(b, raise(b, 0), raze(b, 0, old), f); ok(!all(S).length && S.fiat === 1045, `pulled down here and raised there: down, the raising is free: ${S.fiat}`) }
  { const b = doc([{ type: 'house', lv: 1, at: 'a', f: 150, g: 0 }]), S = meet(b, build(raze(b, 0), 0, 'farm'), raise(b, 0), f); ok(all(S)[0]?.type === 'farm' && S.fiat === 845, `a farm in its place: ${S.fiat}`) }
  // a device with the app of PR #154 wins a meeting and leaves a closed house standing
  { const b = doc([{ type: 'house', lv: 1, at: 'a', f: 150, g: 0 }, null]), N1 = raze(b, 0), up = raise({ ...b }, 0), O = { ...up, fiat: b.fiat - 300, town: { ...up.town, gone: N1.town.gone } }, S = meet(b, build(N1, 1, 'house'), O, f); ok(S.fiat === 895 && all(S).length === 1, `a closed house that still stood: ${S.fiat}`) }
  { const b = doc([{ type: 'house', lv: 1 }]), S = meet(b, raze(b, 0), build({ ...b, town: { ...b.town, plots: [b.town.plots[0], null] } }, 1, 'farm'), f); ok(S.fiat === 845 && all(S).length === 1, `a house from long ago: ${S.fiat}`) }
}
// any story: devices play apart, meet the server in any order, and an answer of the server may get lost (the device comes again with what is there already)
let seed = +(process.argv[2] || 41); const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, any = (l) => l[Math.floor(rnd() * l.length)]
let clash = 0, razed = 0, again = 0
for (let s = 0; s < 4000; s++) {
  const N = 2 + Math.floor(rnd() * 3), start = doc([{ type: 'house', lv: 1, at: 'a', f: 150, g: 0 }, null, null, { type: 'farm', lv: 1 }, null]), lossy = s % 2 === 0; let S = start, other = 0, w = 1; const D = Array.from({ length: N }, () => ({ base: start, d: start })), down = {}, seen = {}, story = []
  const note = (d) => d.town.plots.forEach((p, i) => { if (p) (seen[T.bidOf(p, i)] ??= {})[p.lv] = num(p) }), num = (p) => ({ f: p.f || 0, g: p.g || 0 }); note(start)
  const sync = (q) => { const m = JSON.stringify(q.d) === JSON.stringify(q.base) ? S : JSON.stringify(q.base) === JSON.stringify(S) ? q.d : meet(q.base, q.d, S, rnd() < .5); S = m; if (lossy && rnd() < .2) { again++; return } q.base = q.d = m }
  for (let k = 0; k < 12 + rnd() * 14; k++) {
    const j = Math.floor(rnd() * N), q = D[j], i = Math.floor(rnd() * 5), a = rnd(), was = q.d.town.plots[i]
    if (a < .3) { const type = any(KINDS); if (q.d.town.plots.filter((p) => p?.type === type).length < BUILDINGS[type].max) q.d = build(q.d, i, type); story.push(`${j} builds ${type} ${i}`) } else if (a < .42) { q.d = raise(q.d, i); story.push(`${j} raises ${i}`) } else if (a < .62) { if (was) { const id = T.bidOf(was, i); razed++; q.d = raze(q.d, i); (down[id] ??= []).push(q.d.town.gone[id]) } story.push(`${j} razes ${i}`) }
    else if (a < .7 && !lossy) { w = (w * 3) % 100003; other += w; q.d = { ...q.d, fiat: q.d.fiat + w } } else { sync(q); story.push(`${j} syncs`) }
    note(q.d)
  }
  for (let r = 0; r < 2; r++) for (const q of D) { const m = JSON.stringify(q.d) === JSON.stringify(q.base) ? S : meet(q.base, q.d, S, rnd() < .5); S = q.base = q.d = m }
  for (const q of D) q.d = S
  const stand = Object.fromEntries(S.town.plots.map((p, i) => [p && T.bidOf(p, i), p]).filter(([k]) => k)), G = S.town.gone || {}; let cost = 0, gold = 0
  const start0 = 150 // what stood at the start was paid before
  for (const [id, lv] of Object.entries(seen)) {
    const p = stand[id], c = down[id]; if (c) { ok(!p, `pulled down means gone ${id} ${story.join(', ')}`); const g = G[id]; ok(g && !g.v && c.some((x) => x.f === g.f && x.r === g.r), `one account closed ${id}`); cost += (g?.f || 0) - (g?.r || 0); gold += g?.g || 0 } else if (p) { ok(lv[p.lv] && lv[p.lv].f === (p.f || 0), `paid for what stands ${id}`); cost += p.f || 0; gold += p.g || 0 } else { clash++; ok(G[id]?.v === 1, `neither here nor there: it was never built ${id} ${J(G[id])} ${story.join(', ')}`) }
  }
  ok(S.fiat === 1000 + start0 + other - cost, `the purse is right: ${S.fiat}, wanted ${1000 + start0 + other - cost} · ${story.join(', ')}`); ok(S.gold === 9 - gold, `GOLD is right: ${S.gold}, wanted ${9 - gold}`)
  for (const [t, B] of Object.entries(BUILDINGS)) ok(S.town.plots.filter((p) => p?.type === t).length <= B.max, `never more than there may be: ${t}`)
}
console.log(bad ? `FAIL ${bad} of ${n}` : `ok: ${n} checks, 4000 stories, ${razed} pulled down, ${clash} plots built on twice, ${again} answers lost`); await v.close(); process.exit(bad ? 1 : 0)
