// Crystal Duel: round-robin of the 12 R3 decks with the reference bot, compared with Work's holdout table.
// Run: node tests/duel-sim.mjs [seedsPerPair=240] [salt=431659047]
// With the defaults this is exactly Work's holdout (31,680 games); another salt gives a fresh sample.
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
const M = await sv.ssrLoadModule('/src/lib/duel/model.js')
const ref = JSON.parse(readFileSync('tests/fixtures/duel-holdout.json', 'utf8'))
const SEEDS = +(process.argv[2] || 240), SALT = +(process.argv[3] || ref.salt)
const fp = (key) => [...key].reduce((v, ch) => Math.imul(v, 31) + ch.charCodeAt(0), 0)
const blank = () => ({ w: 0, l: 0, d: 0, triples: 0, score: 0 })
const res = Object.fromEntries(M.LINEUP.map((d) => [d.id, blank()]))
let games = 0, draws = 0, rounds = 0
const t0 = Date.now()
for (const [i, a] of M.LINEUP.entries()) for (const b of M.LINEUP.slice(i + 1)) {
  const set = SALT + Math.imul(fp(a.id + '/' + b.id), 71579)
  for (let k = 0; k < SEEDS; k++) for (const start of [0, 1]) {
    const seed = set + Math.imul(k + 1, 48331), st = ((seed >>> 13) % 3 - 1) * 0.23
    const s = M.match(a, b, seed, start, start ? [-st, st] : [st, -st])
    games++; draws += s.winner === -1; rounds += s.round
    for (const [p, id] of [[0, a.id], [1, b.id]]) { const r = res[id]; r[s.winner === -1 ? 'd' : s.winner === p ? 'w' : 'l']++; r.triples += Number((s.p[p].events.triple ?? 0) > 0); r.score += s.p[p].score }
  }
}
const pct = (x) => (x * 100).toFixed(1)
console.log(`games ${games} · ${((Date.now() - t0) / 1000).toFixed(1)}s · avg rounds ${(rounds / games).toFixed(2)} · draws ${pct(draws / games)}%`)
console.log('deck        win%   Work   diff  triples')
for (const d of M.LINEUP) {
  const r = res[d.id], n = r.w + r.l + r.d, w = ref.decks[d.id], wn = w.w + w.l + w.d
  console.log(`${d.id.padEnd(10)} ${pct(r.w / n).padStart(5)}  ${pct(w.w / wn).padStart(5)}  ${pct(r.w / n - w.w / wn).padStart(5)}  ${pct(r.triples / n)}%`)
}
await sv.close()
