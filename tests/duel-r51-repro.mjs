// Replays Work's R5.1 matchup suites with our ported engine and compares every tally exactly.
//   node tests/duel-r51-repro.mjs [main|holdout] [maxPairs]
// Full suites: 26,880 (main) + 15,120 (holdout) games. CI runs a slice through tests/check-duel.mjs.
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'

export async function repro(tag = 'main', maxPairs = Infinity, M = null) {
  let v = null
  if (!M) { v = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' }); M = await v.ssrLoadModule('/src/lib/duel/model.js') }
  const ref = JSON.parse(readFileSync(new URL(`./fixtures/duel-r51-${tag}.json`, import.meta.url), 'utf8'))
  const { n, salt } = ref
  const lineup = M.LINEUP
  const bits = (s) => [...s].reduce((v, c) => Math.imul(v, 31) + c.charCodeAt(0), 0)
  const seed = (a, b, k) => salt + Math.imul(bits(a + '/' + b), 71957) + Math.imul(k + 1, 48331)
  const style = (s, start) => { const b = ((s >>> 13) % 3 - 1) * 0.17; return start ? [-b, b] : [b, -b] }
  const tracked = Object.keys(ref.pairs[0].tally[0]).filter((k) => !['win', 'loss', 'draw', 'points', 'deckOut', 'firstInR1', 'firstInR1Win'].includes(k))
  const blank = () => ({ win: 0, loss: 0, draw: 0, points: 0, deckOut: 0, firstInR1: 0, firstInR1Win: 0, ...Object.fromEntries(tracked.map((id) => [id, 0])) })
  function record(t, s, i, start) {
    const outcome = s.winner === -1 ? 'draw' : s.winner === i ? 'win' : 'loss'
    t[outcome]++; t.points += s.p[i].score
    if (outcome === 'win' && s.reason === 'deck_out') t.deckOut++
    if (i === start) { t.firstInR1++; t.firstInR1Win += outcome === 'win' ? 1 : outcome === 'draw' ? 0.5 : 0 }
    for (const k of tracked) t[k] += s.p[i].events[k] ?? 0
  }
  let pairs = 0, same = 0, games = 0
  const bad = []
  outer: for (const [i, a] of lineup.entries()) for (const b of lineup.slice(i + 1)) {
    if (pairs >= maxPairs) break outer
    const tally = [blank(), blank()]
    for (let k = 0; k < n; k++) for (const start of [0, 1]) {
      const s = seed(a.id, b.id, k)
      const st = M.match(a, b, s, start, style(s, start))
      record(tally[0], st, 0, start); record(tally[1], st, 1, start); games++
    }
    const want = ref.pairs[pairs]
    const ok = want.a === a.id && want.b === b.id && JSON.stringify(tally) === JSON.stringify(want.tally)
    if (ok) same++; else bad.push(`${a.id}/${b.id}`)
    pairs++
  }
  if (v) await v.close()
  return { pairs, same, games, bad }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [tag = 'main', max = 'Infinity'] = process.argv.slice(2)
  const t0 = Date.now()
  const r = await repro(tag, Number(max))
  console.log(tag, `${r.same}/${r.pairs} pairs exact`, `${r.games} games`, `${((Date.now() - t0) / 1000).toFixed(1)}s`, r.bad.slice(0, 5).join(' '))
  process.exit(r.same === r.pairs ? 0 : 1)
}
