// Crystal Duel: bot-vs-bot simulation of the 12 R3 decks, compared with Work's numbers.
// Run: node tests/duel-sim.mjs [gamesPerPair=40] [level=2]
import { createServer } from 'vite'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
const E = await sv.ssrLoadModule('/src/lib/duel/engine.js'), B = await sv.ssrLoadModule('/src/lib/duel/bot.js')
const DATA = (await sv.ssrLoadModule('/src/lib/duel/decks.json')).default
const N = +(process.argv[2] || 40), LEVEL = +(process.argv[3] || 2)
if (process.env.W) Object.assign(B.W, JSON.parse(process.env.W))
const decks = E.DECKS
for (const d of decks) { const p = E.deckProblem(E.deckList(d), d.commanderId); if (p) console.log('DECK PROBLEM', d.id, p) }
const res = Object.fromEntries(decks.map((d) => [d.id, { w: 0, l: 0, d: 0, triples: 0 }]))
const pair = {}
let games = 0, rounds = 0, actions = 0, stuck = 0; const follows = {}
const t0 = Date.now()
for (let i = 0; i < decks.length; i++) for (let j = i + 1; j < decks.length; j++) {
  const A = decks[i], Bk = decks[j]
  for (let g = 0; g < N; g++) {
    const seed = 1000003 * (i + 1) + 7919 * (j + 1) + g * 104729
    const starter = g % 2
    const st = E.newMatch({ decks: [E.deckList(A), E.deckList(Bk)], commanders: [A.commanderId, Bk.commanderId], seed, starter, names: [A.id, Bk.id] })
    for (const s of [0, 1]) E.mulligan(st, s, E.botMulligan(st, s))
    E.startMatch(st)
    const rng = E.rngFrom(seed ^ 0x9e3779b9)
    const bias = [[-0.23, 0.23], [0, 0], [0.23, -0.23]][g % 3]
    let steps = 0
    while (!st.over && steps < 900) { const a = B.botPick(st, { level: LEVEL, bias: bias[st.turn], rnd: rng }); if (a.follow) follows[st.names[st.turn]] = (follows[st.names[st.turn]] || 0) + 1; if (!E.act(st, a)) { stuck++; E.act(st, { type: 'pass' }) } steps++ }
    if (!st.over) stuck++
    games++; rounds += st.round; actions += steps
    const r = st.winner
    if (r === 0) { res[A.id].w++; res[Bk.id].l++ } else if (r === 1) { res[Bk.id].w++; res[A.id].l++ } else { res[A.id].d++; res[Bk.id].d++ }
    res[A.id].triples += st.stats.triples[0] > 0 ? 1 : 0; res[Bk.id].triples += st.stats.triples[1] > 0 ? 1 : 0
    const k = `${A.id}/${Bk.id}`; pair[k] = pair[k] || [0, 0, 0]; pair[k][r === 0 ? 0 : r === 1 ? 1 : 2]++
  }
}
const secs = ((Date.now() - t0) / 1000).toFixed(0)
console.log(`games ${games} (${N}/pair, bot L${LEVEL}) · ${secs}s · avg rounds ${(rounds / games).toFixed(2)} · actions/game ${(actions / games).toFixed(0)} · stuck ${stuck}`)
let inBand = 0, maxDiff = 0, draws = 0
for (const d of decks) {
  const r = res[d.id], n = r.w + r.l + r.d, rate = r.w / n, work = DATA.workRates[d.id]
  draws += r.d
  if (rate >= 0.45 && rate <= 0.55) inBand++
  maxDiff = Math.max(maxDiff, Math.abs(rate - work))
  console.log(`${d.id.padEnd(10)} ${(rate * 100).toFixed(1).padStart(5)}%  Work ${(work * 100).toFixed(1)}%  Δ ${((rate - work) * 100).toFixed(1).padStart(5)}  W-L-D ${r.w}-${r.l}-${r.d}  triples ${((r.triples / n) * 100).toFixed(1)}%`)
}
const worst = Object.entries(pair).map(([k, [a, b, d]]) => [k, a / (a + b + d), b / (a + b + d)]).flatMap(([k, a, b]) => [[k, a], [k.split('/').reverse().join('/'), b]]).sort((x, y) => y[1] - x[1])[0]
console.log(`in 45–55%: ${inBand}/12 · max |Δ vs Work| ${(maxDiff * 100).toFixed(1)} pts · draws ${((draws / 2 / games) * 100).toFixed(1)}% (Work ${(DATA.workDraw * 100).toFixed(1)}%) · most lopsided pair ${worst[0]} ${(worst[1] * 100).toFixed(1)}%`)
console.log("follow-ups:", JSON.stringify(follows))
await sv.close()
