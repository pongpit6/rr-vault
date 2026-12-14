// Crystal Duel step 3 rules: packs, dust, decks, COIN, drops, visitors, bot levels.
// Run: node tests/check-duel-collection.mjs
import { createServer } from 'vite'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const C = await sv.ssrLoadModule('/src/lib/duel/collection.js'), E = await sv.ssrLoadModule('/src/lib/duel/fb/engine.js')
  const LINEUP = Object.values(C.PRESET)
  // decks: every preset is legal under our deck rule; the unit count agrees with the engine
  for (const d of LINEUP) {
    ok(C.deckProblem(d) === null, `preset ${d.id} legal: ${C.deckProblem(d)}`)
    ok(d.list.filter(C.isUnit).length === d.list.filter((id) => C.CARD[id].engine.type === 'unit').length && d.list.filter(C.isUnit).length >= C.DECK_MIN_UNITS, `${d.id} unit count`)
  }
  ok(C.STARTERS.every((s) => C.PRESET[s]), 'starters exist')
  ok(C.deckProblem({ list: LINEUP[0].list.slice(0, 19), leader: LINEUP[0].leader }) !== null, 'short deck refused')
  ok(C.deckProblem(LINEUP[0], {}) !== null, 'deck you do not own refused')
  const three = { list: [...LINEUP[0].list.slice(0, 17), ...Array(3).fill(LINEUP[0].list[0])], leader: LINEUP[0].leader }
  ok(C.deckProblem(three) !== null, '3 copies refused')
  // the 12 presets cover only a small part of the pool
  const cover = new Set(LINEUP.flatMap((d) => [...d.list, d.leader]))
  ok(cover.size / 892 < 0.3, `presets cover ${cover.size}/892`)
  ok(LINEUP.length === 21, '21 presets')
  // packs
  ok(C.LINES.every((l) => l.pool.length >= C.LINE_MIN), 'lines have ≥30 cards')
  ok(JSON.stringify(C.openPack('all', 99)) === JSON.stringify(C.openPack('all', 99)), 'pack is reproducible from its seed')
  const t = {}; let cards = 0
  for (const l of C.LINES) for (let k = 0; k < 300; k++) { const p = C.openPack(l.id, k * 7919 + l.id.length); ok(p.length === C.PACK_SIZE && p.every((id) => l.pool.includes(id)), `pack ${l.id} from its line`); if (l.id === 'all') for (const id of p) { t[C.CARD[id].rarity] = (t[C.CARD[id].rarity] || 0) + 1; cards++ } }
  for (let k = 300; k < 20000; k++) for (const id of C.openPack('all', k * 2654435761)) { t[C.CARD[id].rarity] = (t[C.CARD[id].rarity] || 0) + 1; cards++ }
  const rate = (r) => t[r] / cards
  ok(Math.abs(rate('common') - 0.6) < 0.01 && Math.abs(rate('rare') - (0.1 * 0.2 + 0.25 * 0.2)) < 0.006 && rate('legendary') > 0.001 && rate('legendary') < 0.004, `pack rarity rates ${JSON.stringify(t)}`)
  // copies and dust
  const a = C.addCards({}, ['wolf', 'wolf', 'wolf', 'red_dragon'])
  ok(a.cards.wolf === 2 && a.dust === C.DUST[C.CARD.wolf.rarity] && a.cards.red_dragon === 1, 'third copy becomes dust')
  ok(Object.keys(C.CRAFT).every((r) => C.CRAFT[r] > C.DUST[r] * 4), 'crafting costs more than 4 dusted copies')
  // COIN
  ok(C.coinFor('win', 2, 0, false) === C.COIN_WIN[2] + C.COIN_FIRST_WIN && C.coinFor('win', 2, 1, true) === C.COIN_WIN[2], 'first win of the day bonus once')
  ok(C.coinFor('win', 2, C.FULL_MATCHES, true) === Math.round(C.COIN_WIN[2] / 2) && C.coinFor('win', 4, C.MAX_MATCHES, true) === 0, 'half after 8, none after 20')
  ok(C.coinFor('loss', 3, 0, false) === C.COIN_LOSS && C.coinFor('draw', 1, 0, false) === C.COIN_DRAW, 'loss/draw pay')
  ok([1, 2, 3, 4].every((l, i, x) => !i || C.COIN_WIN[l] > C.COIN_WIN[x[i - 1]]), 'harder pays more')
  // drops
  const r = C.rngOf(5)
  ok(['rare', 'epic', 'legendary'].includes(C.CARD[C.dropFor('dragons', 2, true, {}, r)].rarity), 'first win drops rare+')
  let dropped = 0; for (let k = 0; k < 4000; k++) dropped += !!C.dropFor('pets', 2, false, {}, r)
  ok(Math.abs(dropped / 4000 - C.DROP_CHANCE[2]) < 0.03, `drop chance ${dropped / 4000}`)
  // visitors
  for (const day of ['2026-12-08', '2026-12-09', '2027-01-01', '2027-03-15']) {
    const v = C.visitorsOf(day)
    ok(JSON.stringify(v) === JSON.stringify(C.visitorsOf(day)) && v.length >= 1 && v.length <= 2, `visitors ${day}`)
    for (const x of v) ok(C.PRESET[x.deck] && [3, 4].includes(x.level) && C.CARD[x.sig] && C.CARD[x.sig].region === x.region && ['rare', 'epic', 'legendary'].includes(C.CARD[x.sig].rarity), `visitor ${x.id} ${x.name}`)
  }
  // weekly league
  const G = await sv.ssrLoadModule('/src/lib/duel/league.js')
  ok(G.RANKS.length === 5 && G.RANKS.every((r, i) => !i || (r.level >= G.RANKS[i - 1].level && r.coin > G.RANKS[i - 1].coin)), 'ranks get harder and pay more')
  for (let rank = 0; rank < 5; rank++) for (let k = 0; k < 5; k++) {
    const o = G.leagueOpponent('2026-12-07', '2026-12-08', rank, k)
    ok(JSON.stringify(o) === JSON.stringify(G.leagueOpponent('2026-12-07', '2026-12-08', rank, k)) && C.PRESET[o.deck] && o.level === G.RANKS[rank].level, `league opponent r${rank} #${k}`)
  }
  let L = G.emptyLeague('w1')
  L = G.addResult(L, 'loss', 'd1'); ok(L.pts === 0 && L.n === 1, 'league points never below 0')
  for (let k = 0; k < 4; k++) L = G.addResult(L, 'win', 'd1')
  ok(G.leagueLeft(L, 'd1') === 0 && G.leagueLeft(L, 'd2') === G.LEAGUE_DAY, 'league matches per day')
  ok(L.pts === 12 && G.settleWeek(L).to === 1 && G.settleWeek(L).coin === G.RANKS[0].coin, 'bronze 12 points moves up and pays')
  ok(G.settleWeek({ ...G.emptyLeague('w'), rank: 3, pts: 2, n: 6 }).to === 2, 'crystal low points drops')
  ok(G.settleWeek({ ...G.emptyLeague('w'), rank: 3, pts: 2, n: 3 }).to === 3, 'no drop under 5 matches')
  ok(G.settleWeek({ ...G.emptyLeague('w'), rank: 0, pts: 0, n: 9 }).to === 0, 'bronze never drops')
  ok(G.settleWeek({ ...G.emptyLeague('w'), rank: 4, pts: 99, n: 30 }).to === 4 && G.settleWeek({ ...G.emptyLeague('w'), rank: 4, pts: 99, n: 30 }).title, 'legend stays and gets the title')
  ok(G.settleWeek({ ...G.emptyLeague('w'), rank: 2, pts: 5, n: 2 }).coin === 0, 'no reward under 3 matches')
  const rl = G.rollLeague({ ...G.emptyLeague('w1'), rank: 1, pts: 20, n: 8, best: 1 }, 'w2')
  ok(rl.L.week === 'w2' && rl.L.rank === 2 && rl.L.pts === 0 && rl.settled.to === 2 && G.rollLeague(rl.L, 'w2').settled === null, 'week rollover')
  // play statistics (live tuning)
  const SS = await sv.ssrLoadModule('/src/lib/duel/stats.js')
  ok(SS.WATCH.every((id) => C.CARD[id]), 'watch-list cards exist')
  let st = SS.emptyStats()
  st = SS.addStat(st, { result: 'win', myKey: 'preset:rush', oppDeck: 'fort', level: 1, kind: 'town', played: ['wolf', 'wolf', 'grad_doctor'], rounds: 5, score: [6, 2] })
  st = SS.addStat(st, { result: 'draw', myKey: 'preset:rush', oppDeck: 'fort', level: 1, kind: 'league', played: ['wolf'], rounds: 7, score: [3, 3] })
  st = SS.addStat(st, { result: 'loss', myKey: 'custom', oppDeck: 'shadow', level: 3, kind: 'visitor', played: [], rounds: 4, score: [0, 6] })
  ok(st.n === 3 && st.rounds === 16 && st.margin === -2, 'stats totals')
  ok(st.cards.wolf.n === 2 && st.cards.wolf.w === 1 && st.cards.grad_doctor.n === 1, 'a card counts once per game')
  ok(SS.rate(st.byDeck['preset:rush']) === 0.75 && SS.games(st.byOpp.fort) === 2 && st.byLevel['3'].l === 1, 'win rate counts draws as half')
  const rep = SS.report(st, (id) => C.CARD[id]?.name)
  ok(rep.includes('grad_doctor') && rep.includes('preset:rush: 2 games') && rep.includes('[watch list]'), 'report text')
  // bot levels (FB-01 policies) vs the Legacy bot over all 21×21 preset pairs, both seats. The reference policies are
  // close in strength (the package says so); we only check the higher levels are not weaker than Legacy.
  const M = await sv.ssrLoadModule('/src/lib/duel/fb/match.js')
  const vs = (pol) => { let w = 0, n2 = 0; for (const a of LINEUP) for (const b of LINEUP) for (const seat of [0, 1]) {
    const e = new E.Engine(C.CARD, { opening_bonus_seat: 0, policies: seat ? ['legacy', pol] : [pol, 'legacy'] })
    const [x, y] = seat ? [b, a] : [a, b], r = e.play_game(x.id, x.list, x.leader, y.id, y.list, y.leader, 5000 + n2)
    n2++; w += r.winner === seat ? 1 : r.winner === -1 ? 0.5 : 0 } return w / n2 }
  const rates = Object.fromEntries([2, 3, 4].map((l) => [l, vs(M.LEVELS[l].policy)]))
  console.log('vs Legacy:', Object.entries(rates).map(([l, r]) => `${M.LEVELS[l].name} ${(r * 100).toFixed(1)}%`).join(' · '))
  ok(Object.values(rates).every((r) => r > 0.48) && rates[4] > 0.5, 'higher bot levels are not weaker than Legacy')
  ok(Object.values(M.LEVELS).every((l) => M.POLICIES.includes(l.policy)) && M.LEVELS[1].policy === 'legacy', 'levels map to reference policies (Easy = Legacy default)')
} finally { await sv.close() }
console.log(`check-duel-collection: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
