// Card puzzle, workshop order, camp expedition, Kingdom Defense (games2.js). Fixtures only. Run: node tests/check-games2.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const G = await s.ssrLoadModule('/src/lib/games2.js'), D = await s.ssrLoadModule('/src/lib/farmData.js')
  // card puzzle: 24 stages; three level-1 cards of that map always reach a medal; early stages work with basics only
  ok(G.CP_STAGES.length === 24, '24 stages')
  let gold3 = 0, goldStrong = 0
  for (const st of G.CP_STAGES) {
    const own = D.MAP_BY_ID[st.map].mons.slice(1, 4).map((m) => G.cpCard(m.id, 1, false, st.map))
    const b = G.cpBest(st, own); ok(b, `${st.id} solvable with 3 level-1 cards of its map`); if (b === 'gold') gold3++
    const strong = D.MAP_BY_ID[st.map].mons.slice(-3).map((m) => G.cpCard(m.id, 10, false, st.map))
    if (G.cpBest(st, strong) === 'gold') goldStrong++
  }
  ok(goldStrong >= 20, `strong cards reach gold on most stages (${goldStrong}/24)`)
  ok(G.CP_STAGES.filter((st) => G.cpBest(st, [])).length >= 8, 'basics alone clear the first stages')
  ok(gold3 >= 6 && gold3 <= 18, `gold with weak cards only sometimes (${gold3}/24)`)
  const st0 = G.CP_STAGES[0]
  ok(!G.cpPlay(st0, [], [['b_slash', 'b_slash']]).ok, 'a basic card once per turn')
  ok(G.cpPlay(st0, [], [['b_slash', 'b_guard', 'b_mend'], ['b_slash', 'b_guard', 'b_mend'], ['b_slash', 'b_guard', 'b_mend']]).win, 'basics win stage 1 in 3 turns')
  // workshop: every possible order has gold plans
  const K = Object.keys(G.WS_ACTS), pairs = new Set()
  for (let i = 0; i < 200; i++) { const o = G.wsOrder('w' + i); pairs.add(`${o.p}/${o.q}`) }
  for (const pq of pairs) {
    const [p, q] = pq.split('/').map(Number), o = { p, q }; let gold = 0
    const go = (a) => { if (a.length === G.WS_STEPS) { if (G.wsRun(o, a).medal === 'gold') gold++; return } for (const k of K) go([...a, k]) }
    go([]); ok(gold > 0, `workshop order ${pq} has gold plans (${gold})`)
  }
  ok(G.wsRun({ p: 9, q: 3 }, ['fine']).bad, 'fine work needs focus')
  // expedition: gold reachable every week; results seeded
  const M = ['knight', 'healer', 'mage', 'ranger'], P = Object.keys(G.CE_PACE)
  let gw = 0
  for (let i = 0; i < 52; i++) { const t = G.ceTrip('w' + i); let g = false
    for (const a of M) for (const b of M) for (const c of M) { if (new Set([a, b, c]).size < 3) continue; for (const x of P) for (const y of P) for (const z of P) if (G.ceRun(t, [[a, x], [b, y], [c, z]]).medal === 'gold') g = true }
    if (g) gw++ }
  ok(gw === 52, `expedition gold reachable every week (${gw}/52)`)
  const t0 = G.ceTrip('2026-12-07'); ok(JSON.stringify(G.ceRun(t0, [['knight', 'std'], ['mage', 'std'], ['ranger', 'std']])) === JSON.stringify(G.ceRun(t0, [['knight', 'std'], ['mage', 'std'], ['ranger', 'std']])), 'expedition rolls are seeded')
  // Kingdom Defense: every siege winnable with 4 members + 2 shadows; gold harder with more maps
  for (const nm of [1, 4, 8]) { let win = 0
    for (let i = 0; i < 20; i++) { const sg = G.kdSiege('w' + i, D.MAPS.slice(0, nm)); let w = false
      for (let a = 0; a < 729 && !w; a++) { const p = { knight: a % 3, healer: Math.floor(a / 3) % 3, mage: Math.floor(a / 9) % 3, ranger: Math.floor(a / 27) % 3, s1: Math.floor(a / 81) % 3, s2: Math.floor(a / 243) % 3 }
        for (const walls of [[[0, 1, 2], [0, 1, 2]], [[], [], [0, 1, 2], [0, 1, 2]]]) if (G.kdRun(sg, p, walls).win) w = true }
      if (w) win++ }
    ok(win === 20, `defence winnable with ${nm} maps open (${win}/20)`) }
  ok(G.kdRun(G.kdSiege('x'), {}, [[0, 0, 0, 0, 0, 0, 0]]).bad, 'walls cost supply')
  // rewards: never GOLD, shards or stars
  for (const r of [...Object.values(G.WS_REWARD), ...Object.values(G.CE_REWARD), ...Object.values(G.KD_REWARD), ...['gold', 'silver', 'bronze'].map((m) => G.cpReward(st0, m))]) ok(!r.gold && !r.items?.shard && !r.items?.star, 'no GOLD/shards/stars')
} finally { await s.close() }
console.log(`check-games2: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
