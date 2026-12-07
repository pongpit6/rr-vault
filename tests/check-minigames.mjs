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
  // boss phases: every month template can be cleared, and gold (mana ≤ 4) is reachable but not trivial
  const cmds = Object.keys(G.BP_CMDS), pairs = cmds.flatMap((a, i) => cmds.slice(i + 1).map((b) => [a, b])).filter(([a, b]) => G.BP_CMDS[a].who !== G.BP_CMDS[b].who)
  const months = Array.from({ length: 48 }, (_, i) => `20${27 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`)
  const seen = new Set()
  for (const m of months) {
    const bp = G.bossPuzzle(m, D.MAPS); const key = JSON.stringify(bp.phases); if (seen.has(key)) continue; seen.add(key)
    let clears = 0, gold = 0, all = 0
    for (const p1 of pairs) for (const p2 of pairs) for (const p3 of pairs) { all++; const r = G.bossResolve(bp, [p1, p2, p3]); if (r.cleared) { clears++; if (r.medal.id === 'gold') gold++ } }
    ok(clears > 0 && gold > 0, `template ${key} clearable (${clears}) with gold (${gold})`)
    ok(clears / all < 0.05, `template ${key} not trivial (${(clears / all * 100).toFixed(2)}% of random plans clear)`)
  }
  ok(seen.size === 4, `all 4 phase templates appear over 4 years (${seen.size})`)
  ok(G.bossPuzzle('2027-01', D.MAPS.slice(0, 2)).boss && D.MON_BY_ID[G.bossPuzzle('2027-01', D.MAPS.slice(0, 2)).boss].kind === 'boss', 'monthly boss is a boss of an open map')
  // pet scouting: trail only uses talents of owned pets; best pair can clear when two talents cover it
  const tr = G.scoutTrail('2026-12-07', ['pet_fox', 'pet_owl', 'pet_cat'])
  ok(tr.obs.every((o) => ['scent', 'fly', 'narrow'].includes(o)), 'trail from owned talents')
  const best = Math.max(...[['pet_fox', 'pet_owl'], ['pet_fox', 'pet_cat'], ['pet_owl', 'pet_cat']].map((p) => G.scoutRun(tr, p).n))
  ok(best >= 2, `best pair clears ${best}/4`)
  ok(G.scoutRun({ obs: ['scent', 'scent', 'scent', 'fly'], mat: 'herb' }, ['pet_fox', 'pet_owl']).n === 3, 'a pet clears at most twice')
  ok(JSON.stringify(G.scoutRun({ obs: ['scent', 'scent', 'fly', 'fly'], mat: 'herb' }, ['pet_fox', 'pet_owl']).haul) === JSON.stringify({ herb: 16, ink: 1, mcrystal: 1 }), 'full clear haul')
} finally { await s.close() }
console.log(`check-minigames: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
