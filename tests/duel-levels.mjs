// How strong each bot level is against Normal (= Work's bot) on R5.1: node tests/duel-levels.mjs [games]
import { createServer } from 'vite'
const v = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
const P = await v.ssrLoadModule('/src/lib/duel/play.js'), M = await v.ssrLoadModule('/src/lib/duel/model.js')
const N = Number(process.argv[2] || 600), L = M.LINEUP
for (const lv of [1, 3, 4]) {
  let s = 0
  for (let k = 0; k < N; k++) {
    const a = L[k % 15], b = L[(k * 7 + 4) % 15], seed = 90001 + k * 131, start = k & 1
    let st = null
    const r = M.match(a, b, seed, start, [0, 0], null, null, { onState: (x) => { st = x }, actionChoice: (side, info) => (side === 0 ? P.botAnswer(lv, info, st.p[0], st.p[1]) : M.BOT) })
    s += r.winner === 0 ? 1 : r.winner === -1 ? 0.5 : 0
  }
  console.log(`level ${lv} (${P.LEVELS[lv].name}) vs Normal: ${(100 * s / N).toFixed(1)}%`)
}
await v.close()
