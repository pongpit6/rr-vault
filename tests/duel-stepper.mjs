import { createServer } from 'vite'
const v = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
const P = await v.ssrLoadModule('/src/lib/duel/play.js'), M = await v.ssrLoadModule('/src/lib/duel/model.js')
let same = 0, N = 30, t0 = Date.now(), runs = 0
for (let k = 0; k < N; k++) {
  const L = M.LINEUP, a = L[k % 15], b = L[(k * 7 + 3) % 15], seed = 1000 + k * 37, start = k & 1
  const ref = M.match(a, b, seed, start, [0, 0])
  const g = P.newDuel({ me: a.id, foe: b.id, seed, start, level: 2 })
  for (let guard = 0; guard < 5000 && !g.over; guard++) {
    if (g.need) g.answers.push({ kind: g.need.kind, v: M.BOT }); else g.credits++
    P._run(g); runs++
  }
  const ok = g.over && g.winner === ref.winner && JSON.stringify(g.p.map(x => [x.score, x.hand, x.grave])) === JSON.stringify(ref.p.map(x => [x.score, x.hand, x.grave]))
  if (ok) same++
}
console.log('stepper==match', same, '/', N, 'reruns', runs, (Date.now() - t0) + 'ms', ((Date.now() - t0) / runs).toFixed(2) + 'ms/rerun')
await v.close()
