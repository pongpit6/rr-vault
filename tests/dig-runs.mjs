/** expeditions that stand one step before their end, for tests/dig-ui.py: node tests/dig-runs.mjs → JSON */
import { createServer } from 'vite'
const S = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'silent' }), X = await S.ssrLoadModule('/src/lib/activities/trail.js')
const day = (n) => new Date(Date.now() + 7 * 3600e3 - n * 86400e3).toISOString().slice(0, 10), out = {}
const make = (obj, right) => {
  for (const m of X.MAPS) for (let v = 0; v < 3; v++) {
    const run = { ...X.newExpedition({ week: '2026-12-21', tr: {}, pets: 0 }), map: m.id, obj, variant: v }; let C; try { C = X.contentOf(run) } catch { continue }
    const goal = obj === 'treasure' ? (right ? C.target : C.cands.find((c) => c !== C.target)) : obj === 'temple' ? C.seals[right ? C.order[0] : C.order[1]] : C.site; if (goal == null) continue
    const path = X.pathTo(run, 0, goal), ap = X.paramsOf(run).ap, d = Math.ceil(path.length / ap); if (!path.length || d > 3) continue
    const actions = path.map((to, i) => ({ d: Math.floor(i / ap), a: 'move', to })), st = X.state(run, actions, d); if (st.day !== d || st.node !== goal || !X.legal(run, st, C).some((l) => l.a === 'final' || l.a === 'seal')) continue
    return { id: `t-${obj}-${right}`, startDay: day(d), run, actions }
  }
  return null
}
/** a run that is played to the point where the answer is proven (search over steps and days) */
const proven = (obj) => {
  for (const m of X.MAPS) {
    const run = { ...X.newExpedition({ week: '2026-12-21', tr: {}, pets: 0 }), map: m.id, obj, variant: 0 }; let C; try { C = X.contentOf(run) } catch { continue }
    let F = [{ st: X.startState(run, C), l: [] }]; const seen = new Set(), adj = X.adjOf(X.MAP_BY[m.id], 0), key = (q) => `${q.node}|${q.day}|${q.ap}|${q.known.slice().sort()}`
    for (let k = 0; k < 26 && F.length; k++) { const N = []; for (const { st, l } of F) { if (X.provable(C, st) && X.legal(run, st, C).some((q) => q.a === 'final' && q.cost <= st.ap + (st.spare || 0))) return { id: `t-${obj}`, startDay: day(st.day), run, actions: l }; const go = [...adj[st.node].map((to) => ({ a: 'move', to })), { a: 'inspect' }]; for (const x of go) { const n = X.apply(run, st, x, C); if (n && !seen.has(key(n))) { seen.add(key(n)); N.push({ st: n, l: [...l, { d: st.day, ...x }] }) } } const e = X.endDay(run, st); if (!e.failed && !seen.has(key(e))) { seen.add(key(e)); N.push({ st: e, l }) } } F = N }
  }
  return null
}
for (const k of ['tracking', 'relic']) out[k === 'tracking' ? 'nest' : 'relic'] = proven(k)
for (const [k, o, r] of [['treasure', 'treasure', true], ['empty', 'treasure', false], ['seal', 'temple', true]]) out[k] = make(o, r)
console.log(JSON.stringify(out))
await S.close()
