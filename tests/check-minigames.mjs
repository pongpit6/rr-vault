// Small activities (minigames.js): treasure hunt, NPC sparring. Fixtures only. Run: node tests/check-minigames.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const G = await s.ssrLoadModule('/src/lib/minigames.js'), D = await s.ssrLoadModule('/src/lib/farmData.js')
  // treasure hunt: every case over 200 weeks is solvable: all clues together single out the target among the suspects
  let solvable = 0, two = 0
  for (let i = 0; i < 200; i++) {
    const cs = G.huntCase(`w${i}`, D.MAPS.slice(0, 1 + (i % 8)))
    const sig = (id) => G.huntClues(id).map((c) => c.text).join('|')
    if (cs.suspects.filter((x) => sig(x) === sig(cs.target)).length === 1) solvable++
    // can 2 clues ever be enough? (some pair of clues leaves only the target)
    const cl = G.huntClues(cs.target)
    if (cl.some((a, ai) => cl.some((b, bi) => bi > ai && cs.suspects.filter((x) => { const c2 = G.huntClues(x); return c2[ai].text === a.text && c2[bi].text === b.text }).length === 1))) two++
    ok(cs.suspects.includes(cs.target) && new Set(cs.suspects).size === cs.suspects.length, `case ${i} well formed`)
  }
  ok(solvable === 200, `every case solvable (${solvable}/200)`)
  ok(two >= 150, `gold (2 clues) reachable in most cases (${two}/200)`)
  ok(JSON.stringify(G.huntCase('2026-12-07')) === JSON.stringify(G.huntCase('2026-12-07')), 'same case on every device')
  const cs = G.huntCase('2026-12-07')
  ok(G.huntState(cs, { opened: ['tier', 'kind'], solved: true }).medal.id === 'gold' && G.huntState(cs, { opened: ['tier', 'kind'], wrong: ['x'], solved: true }).medal.id === 'silver', 'medal by budget used')
  ok(G.huntState(cs, { opened: ['a', 'b', 'c', 'd', 'e', 'f'] }).failed, 'budget runs out')
  ok(G.HUNT_MEDAL.every((m) => !m.reward.shard && !m.reward.gold && !m.reward.star), 'no GOLD, shards or stars')
  // sparring: rules, determinism, hint accuracy matches the league
  ok(G.roundWinner('atk', 'foc') === 1 && G.roundWinner('def', 'atk') === 1 && G.roundWinner('foc', 'def') === 1 && G.roundWinner('atk', 'def') === -1 && G.roundWinner('atk', 'atk') === 0, 'move triangle')
  ok(JSON.stringify(G.sparRound('m1', 'guard', 0)) === JSON.stringify(G.sparRound('m1', 'guard', 0)), 'rounds are seeded')
  for (const x of G.SPAR) {
    let right = 0, N = 4000; for (let i = 0; i < N; i++) { const r = G.sparRound(`t${i}`, x.npc, 0); if (r.hint === r.move) right++ }
    ok(Math.abs(right / N - x.acc) < 0.03, `${x.npc} hint right ${(right / N).toFixed(2)} ≈ ${x.acc}`)
    // following the hint and countering wins most matches in easy leagues, fewer in hard ones
    const counter = { atk: 'def', def: 'foc', foc: 'atk' }
    let won = 0; for (let i = 0; i < 2000; i++) { const id = `p${i}`, mine = []; let sc; do { mine.push(counter[G.sparRound(id, x.npc, mine.length).hint]); sc = G.sparScore(id, x.npc, mine) } while (!sc.over); if (sc.won) won++ }
    x.rate = won / 2000
  }
  ok(G.SPAR[0].rate > 0.9 && G.SPAR[3].rate < G.SPAR[0].rate && G.SPAR[3].rate > 0.25, `win rates by league ${G.SPAR.map((x) => x.rate.toFixed(2)).join('/')}`)
  console.log('spar win rates (counter the hint):', G.SPAR.map((x) => `${x.npc} ${(x.rate * 100).toFixed(0)}%`).join(', '))
  ok(G.SPAR.reduce((t, x) => t + x.fiat * G.SPAR_PAID, 0) === 1000, 'at most 1,000 FIAT a week from sparring')
} finally { await s.close() }
console.log(`check-minigames: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
