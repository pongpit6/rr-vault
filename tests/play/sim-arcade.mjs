// balance of the games of the arcade kit (sky, pinball, angler): node tests/play/sim-arcade.mjs <id> <N>
import { createServer } from 'vite'
const S = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' }), [id, N = 16] = process.argv.slice(2)
const T = await S.ssrLoadModule('/src/lib/play/stages.js'), K = await S.ssrLoadModule('/src/lib/arcade/kit.js'), G = await S.ssrLoadModule(`/src/lib/arcade/${id}.js`)
for (const [nm, sk, kit] of [['low', 0.4, {}], ['mid', 0.7, {}], ['good', 0.92, {}], ['full', 0.92, { pow: 0.25, life: 1, first: 1 }]]) {
  const o = []; for (const m of T.LANDS) { const st = T.stageOf(id, m); let w = 0, t = 0, mi = 0, q = 0; const x = {}; for (let i = 0; i < N; i++) { const r = K.playBot(G, `s${i}${m}`, { ...st.opt, kit }, sk); w += r.won ?? r.s.landed ? 1 : 0; t += r.s.t; q += r.q; mi += st.mission.done(r.s) ? 1 : 0; for (const [k, f] of Object.entries({ r: r.s.ramp?.n, R: r.s.rooms, s: r.s.score / 1000, Q: r.s.quests })) if (f != null) x[k] = (x[k] || 0) + f / N } o.push(`${m.slice(0, 6)} ${Math.round((w / N) * 100)}% m${Math.round((mi / N) * 100)} q${(q / N).toFixed(2)} ${Math.round(t / N)}s ${Object.entries(x).map(([k, v]) => k + v.toFixed(1)).join(' ')}`) }
  console.log(nm, o.join(' | '))
}
await S.close()
