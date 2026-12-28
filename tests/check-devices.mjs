/** Three devices and a server over four weeks: rewards, missions, purchases, waiting tickets, the shop's limits, in any order of play and sync (lib/gameMerge.js, lib/receipts.js).
 *  At the end: every ticket and every thing is explained by one receipt, no limit is broken, all devices agree. node tests/check-devices.mjs [stories] [seed] */
import { createServer } from 'vite'
const STORIES = +(process.argv[2] || 3000)
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const L = (f) => v.ssrLoadModule(`/src/${f}`), G = await L('lib/gameMerge.js'), MS = await L('lib/missions.js')
let s = +(process.argv[3] || 9), tm = 1; const rn = () => (s = (s * 48271) % 2147483647) / 2147483647, pick = (n) => Math.floor(rn() * n), W = ['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11']
const add = (f, b) => { const bag = { ...f.bag }; for (const [k, n] of Object.entries(b)) bag[k] = (bag[k] || 0) + n; return bag }
const lim = (f, i, l) => (f.exch?.[i]?.key === l ? f.exch[i].n : 0)
// one step of play (O = as an app before 28 Dec 2026 wrote it: no receipts)
const step = (d, w, O) => { const f = d.farm, u = rn(); let t = MS.settleTickets(f.tickets, w)
  if (u < .25) { const j = pick(6), k = `siege:${j}`, n = 2 + j % 3, b = { wood: 5 + j }; if (t.done.includes(k)) return d; let t2 = MS.claimTickets(t, n, w, k, true, { b }).tickets; if (O) { t2 = { ...t2 }; delete t2.amt; if (t.amt) t2.amt = t.amt } return { ...d, farm: { ...f, tickets: t2, bag: add(f, b) } } }
  if (u < .5) { const j = pick(6), id = `m${j}`; if (!f.missions[id]) return d; const m = { ...f.missions }; delete m[id]; const n = 1 + j % 3, b = { stone: 10 + j }, at = ++tm; if (O) { const a = Math.min(n, 30 - (t.got || 0)); return { ...d, farm: { ...f, missions: m, tickets: { ...t, bal: t.bal + a, got: (t.got || 0) + a }, bag: add(f, b), msLog: [...f.msLog, { at }] } } } return { ...d, farm: { ...f, missions: m, tickets: MS.claimTickets(t, n, w, `mission:${id}`, false, { b }).tickets, bag: add(f, b), msLog: [...f.msLog, { at, rid: `mission:${id}` }] } } }
  const X = [['ink', 6, { b: { ink: 2 } }], ['fiat', 10, { c: { fiat: 100 } }], ['page', 5, { b: { page: 1 }, l: w, m: 1 }], ['gold', 12, { c: { gold: 1 }, l: '2026-12', m: 1 }], ['flag', 9, { s: 'flag', l: 'ever', m: 1 }], ['badge', 9, { s: 'badge', l: 'ever', m: 1 }]]
  if (u < .8) { const [i, c, x] = X[pick(6)]; if (t.bal < c || (x.l && lim(f, i, x.l) >= 1)) return d; const z = O ? { tickets: { ...t, bal: t.bal - c } } : MS.spendTickets(t, c, w, { i, ...x }); return { ...d, fiat: d.fiat + (x.c?.fiat || 0), gold: d.gold + (x.c?.gold || 0), ...(x.s ? { cosmetics: { ...d.cosmetics, [x.s]: 1 } } : {}), farm: { ...f, tickets: z.tickets, bag: add(f, x.b || {}), ...(x.l ? { exch: { ...f.exch, [i]: { key: x.l, n: lim(f, i, x.l) + 1 } } } : {}) } } }
  if (u < .9) return { ...d, fiat: d.fiat - 10 * (1 + pick(5)) }
  return { ...d, farm: { ...f, bag: add(f, { wood: 1 + pick(4) }) } } }
const nums = (d) => ({ fiat: d.fiat, gold: d.gold, wood: d.farm.bag.wood || 0, stone: d.farm.bag.stone || 0, ink: d.farm.bag.ink || 0, page: d.farm.bag.page || 0, cos: Object.keys(d.cosmetics).sort().join('+'), tk: d.farm.tickets.bal + (d.farm.tickets.pend || []).reduce((a, p) => a + p.n, 0) })
const bad = {}, ex = {}; for (let i = 0; i < STORIES; i++) { const g = pick(31), cap = rn() < .4, b0 = { fiat: 1000, gold: 0, cosmetics: {}, econLog: [], farm: { exch: {}, msLog: [], missions: Object.fromEntries([0,1,2,3,4,5].map((j) => [`m${j}`, { j }])), bag: {}, tickets: { bal: cap ? pick(31) : g, got: cap ? 30 : g, week: W[0], done: [], pend: cap && rn() < .5 ? [{ key: 'z', n: 1 + pick(45), at: 1 }] : [] } } }
  let srv = { doc: b0, rev: 1 }, rev = 1, w = 0, loss = 0; const dev = [0, 1, 2].map(() => ({ base: b0, loc: b0, rev: 1 })), hist = []
  const c = (q) => { bad[q] = (bad[q] || 0) + 1; ex[q] ??= [i, b0.farm.tickets, srv.doc.farm.tickets, nums(srv.doc)] }
  const sync = (q) => { const m = G.mergeGame3(q.base, { data: q.loc, rev: q.rev }, { data: srv.doc, rev: srv.rev }).data, m2 = G.mergeGame3(q.base, { data: srv.doc, rev: srv.rev }, { data: q.loc, rev: q.rev }).data; if (JSON.stringify(nums(m)) !== JSON.stringify(nums(m2))) c('order'); if (JSON.stringify(m) !== JSON.stringify(srv.doc)) srv = { doc: m, rev: ++rev }; q.base = q.loc = srv.doc; q.rev = srv.rev }
  for (let k = 0; k < 16; k++) { if (rn() < .15) w = Math.min(3, w + 1); const q = dev[pick(3)]; if (rn() < .7) { let d; do { d = step(q.loc, W[w], false) } while (d.farm === q.loc.farm && d.fiat !== q.loc.fiat); if (d.fiat === q.loc.fiat && JSON.stringify(d.farm.tickets.amt) === JSON.stringify(q.loc.farm.tickets.amt) && d !== q.loc) continue; if (d !== q.loc) { q.loc = d; q.rev = ++rev } } else sync(q) }
  for (const q of [...dev, ...dev]) sync(q)
  const M = srv.doc, A = Object.entries(M.farm.tickets.amt || {}), n = nums(M), got = A.filter(([, x]) => !x.no && x.n > 0), buy = A.filter(([, x]) => x.n < 0), cnt = (i) => buy.filter(([, x]) => x.i === i).length
  if (n.tk !== nums(b0).tk + got.reduce((a, [, x]) => a + x.a, 0) + buy.reduce((a, [, x]) => a + x.n, 0)) c('SUM')
  if (n.wood !== got.reduce((a, [, x]) => a + (x.b?.wood || 0), 0) || n.stone !== got.reduce((a, [, x]) => a + (x.b?.stone || 0), 0)) c('GOODS')
  if (n.ink !== 2 * cnt('ink') || n.page !== cnt('page') || n.fiat !== 1000 + 100 * cnt('fiat') || n.gold !== cnt('gold') || cnt('gold') > 1 || n.cos !== ['badge', 'flag'].filter((q) => cnt(q)).join('+') || cnt('flag') > 1 || cnt('badge') > 1) c('SHOP')
  for (const [i, x] of Object.entries(M.farm.exch)) if (x.n !== buy.filter(([, y]) => y.i === i && y.l === x.key).length) c('LIMIT')
  if (M.farm.tickets.bal < 0 || M.farm.tickets.got > 30) c('CAP'); if (dev.some((q) => JSON.stringify(nums(q.loc)) !== JSON.stringify(n))) c('AGREE') }
console.log(Object.keys(bad).length ? 'FAIL ' + JSON.stringify(bad) : `ok: ${STORIES} stories of three devices, nothing lost and nothing made`); for (const [k, e] of Object.entries(ex)) console.log(k, JSON.stringify(e).slice(0, 1500)); await v.close(); process.exit(Object.keys(bad).length ? 1 : 0)
