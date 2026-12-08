// Crystal Duel checks. The rules + bot in src/lib/duel/model.js are a 1:1 port of Work's R3 balance model,
// so these checks replay Work's reference traces and the full 66-pair holdout table (31,680 games) exactly.
// Run: node tests/check-duel.mjs
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
const json = (p) => JSON.parse(readFileSync(p, 'utf8'))
try {
  const M = await sv.ssrLoadModule('/src/lib/duel/model.js')
  const SHOW = (await sv.ssrLoadModule('/src/lib/duel/cards.json')).default
  const DECKS = (await sv.ssrLoadModule('/src/lib/duel/decks.json')).default
  const deck = (id) => M.LINEUP.find((d) => d.id === id)
  const styleOf = (seed, start) => { const s = ((seed >>> 13) % 3 - 1) * 0.23; return start ? [-s, s] : [s, -s] }

  // 1. catalogue: every card has rules for the sim, and its stats match the cards we show
  const show = Object.fromEntries(SHOW.map((c) => [c.id, c]))
  ok(Object.keys(M.CARDS).length === 814 && SHOW.length === 814, '814 cards')
  for (const [id, c] of Object.entries(M.CARDS)) {
    const s = show[id]
    ok(s && c.ability, `${id} has display data and an ability`)
    if (s) ok(s.mana === c.cost && (s.atk ?? null) === (c.atk ?? null) && (s.hp ?? null) === (c.hp ?? null), `${id} stats match`)
  }

  // 2. the 12 preset decks: 20 cards, ≥12 units, ≤2 per card family, a commander, same list as decks.json
  ok(M.LINEUP.length === 12, '12 decks')
  for (const d of M.LINEUP) {
    const units = d.list.filter((id) => M.card(id).type === 'unit').length
    const per = {}; for (const id of d.list) { const o = id.replace(/_glow$/, '').replace(/^(pet_\w+)_\d$/, '$1'); per[o] = (per[o] ?? 0) + 1 }
    ok(d.list.length === 20 && units >= 12 && Math.max(...Object.values(per)) <= 2, `${d.id} legal`)
    ok(M.card(d.leader).type === 'leader', `${d.id} commander`)
    const shown = DECKS.decks.find((x) => x.id === d.id)
    const counts = {}; for (const id of d.list) counts[id] = (counts[id] ?? 0) + 1
    ok(shown && shown.commanderId === d.leader && JSON.stringify(Object.entries(counts).sort()) === JSON.stringify(Object.entries(shown.cards).sort()), `${d.id} matches decks.json`)
  }

  // 3. Work's per-card probes: each of the 814 cards is played into a fixed scene and its effect fires,
  //    with the same outcome as Work's fixtures; plus Work's checks of every R3 card change
  const specs = json('tests/fixtures/duel-specs.json'), probes = json('tests/fixtures/duel-probes.json')
  let fired = 0
  for (const id of Object.keys(M.CARDS)) {
    const r = M.probeCatalogCard(id, specs[id] ?? M.CARDS[id].spec, deck('rush'), deck('fort'))
    fired += r.played && r.effect
    ok(JSON.stringify(r) === JSON.stringify(probes.results[id]), `probe ${id}`)
  }
  ok(fired === 814, `all 814 card effects fire (${fired})`)
  let changes = null; try { changes = M.verifyRebalance(M.CARDS, Object.fromEntries(M.LINEUP.map((d) => [d.id, d]))) } catch (e) { console.log(e.message) }
  ok(JSON.stringify(changes) === JSON.stringify(probes.changes), 'R3 change checks')

  // 4. Work's reference traces: same actions, same scores each round, same winner
  const traces = json('tests/fixtures/duel-traces.json').filter((s) => s.input.revision === 'r3')
  for (const s of traces) {
    const { deckA, deckB, seed, start } = s.input, styles = styleOf(seed, start), trace = []
    const r = M.match(deck(deckA), deck(deckB), seed, start, styles, (e) => trace.push(e))
    const got = { input: s.input, styles: styles.map((x) => x || 0), winner: r.winner, rounds: r.round, score: r.p.map((p) => p.score), tripleCombos: r.p.map((p) => p.events.triple ?? 0), trace }
    ok(JSON.stringify(got) === JSON.stringify(s), `trace ${deckA}/${deckB} ${seed}`)
  }

  // 5. holdout table: all 66 pairs × 240 seeds × both starters equal Work's numbers exactly
  const ref = json('tests/fixtures/duel-holdout.json')
  const fp = (key) => [...key].reduce((v, ch) => Math.imul(v, 31) + ch.charCodeAt(0), 0)
  let draws = 0, games = 0
  for (const pr of ref.pairs) {
    const T = [{ w: 0, l: 0, d: 0, triples: 0, score: 0 }, { w: 0, l: 0, d: 0, triples: 0, score: 0 }]
    const set = ref.salt + Math.imul(fp(pr.a + '/' + pr.b), 71579)
    for (let k = 0; k < ref.seeds; k++) for (const start of [0, 1]) {
      const seed = set + Math.imul(k + 1, 48331)
      const s = M.match(deck(pr.a), deck(pr.b), seed, start, styleOf(seed, start))
      games++; draws += s.winner === -1
      for (const p of [0, 1]) { const r = T[p]; r[s.winner === -1 ? 'd' : s.winner === p ? 'w' : 'l']++; r.triples += Number((s.p[p].events.triple ?? 0) > 0); r.score += s.p[p].score }
    }
    ok(JSON.stringify(T) === JSON.stringify(pr.tally), `holdout ${pr.a}/${pr.b}`)
  }
  // 6. the app's step-by-step match (play.js) is the same game as match(): drive side 0 with Work's bot
  //    through the stepper and compare with match() for the same seed (bot side = level 2 = Work's bot)
  const P = await sv.ssrLoadModule('/src/lib/duel/play.js')
  let sameGames = 0, stepGames = 0
  for (const [k, a] of M.LINEUP.entries()) for (const b of M.LINEUP.slice(k)) for (const seed of [11, 4242, 987654]) for (const start of [0, 1]) {
    const styles = styleOf(seed, start)
    const ref = M.match(a, b, seed, start, styles)
    const g = P.newDuel({ me: a.id, foe: b.id, seed, start, level: 2, style: styles[1] })
    const mine = M.rng(seed ^ 0x6ad51c0)
    for (let guard = 0; !g.over && guard < 2000; guard++) {
      if (P.botTurn(g)) { P.botStep(g); continue }
      const pick = P.botChoose(g.p[0], g.p[1], mine, styles[0], g.follow, 2)
      if (pick) P.act(g, pick); else P.skipFollow(g)
    }
    stepGames++
    sameGames += g.over && g.winner === ref.winner && g.p[0].score === ref.p[0].score && g.p[1].score === ref.p[1].score && g.round === ref.round
  }
  ok(sameGames === stepGames, `stepper replays match() exactly (${sameGames}/${stepGames})`)
  // the screen's attack/HP breakdown adds up to the engine's numbers on every unit after every action
  let partsOk = 0, partsN = 0; const kinds = {}; let srcMissing = 0
  for (const [k, a] of M.LINEUP.entries()) for (const seed of [5, 77]) {
    const b = M.LINEUP[(k + 5) % 12], g = P.newDuel({ me: a.id, foe: b.id, seed, level: 2 }), mine = M.rng(seed ^ 0x6ad51c0)
    for (let guard = 0; !g.over && guard < 2000; guard++) {
      if (P.botTurn(g)) P.botStep(g); else { const pick = P.botChoose(g.p[0], g.p[1], mine, 0, g.follow, 2); if (pick) P.act(g, pick); else P.skipFollow(g) }
      for (const s of [0, 1]) for (const i of [0, 1, 2]) { const sp = P.statParts(g, s, i); if (!sp) continue; partsN++
        partsOk += sp.atk.reduce((n, z) => n + z.n, 0) === sp.atkTotal && sp.hp.reduce((n, z) => n + z.n, 0) === sp.hpMax && sp.atk.every((z) => z.n > 0 || z.kind === 'base')
        for (const z of [...sp.atk, ...sp.hp]) if (z.kind !== 'base') { kinds[z.kind] = (kinds[z.kind] || 0) + 1; if (z.kind === 'round' && !z.from) srcMissing++ } }
    }
  }
  ok(partsN > 1000 && partsOk === partsN, `stat breakdown matches the engine (${partsOk}/${partsN})`)
  console.log('  breakdown kinds seen', JSON.stringify(kinds), 'round buffs without a source', srcMissing)
  ok(kinds.round > 0 && srcMissing === 0, 'round buffs always name where they came from')

  // easy bot still plays legal, finished games
  let easyDone = 0
  for (let s = 1; s <= 40; s++) {
    const g = P.newDuel({ me: 'rush', foe: 'fort', seed: s, level: 1 })
    for (let guard = 0; !g.over && guard < 2000; guard++) {
      if (P.botTurn(g)) { P.botStep(g); continue }
      const o = P.options(g); if (!o.length) { P.skipFollow(g); continue }
      P.act(g, o[(s * 7 + guard) % o.length]); P.settle(g)
    }
    easyDone += g.over
  }
  ok(easyDone === 40, `easy bot + random human finish 40 games (${easyDone})`)
  // 7. help-text numbers and town duelists
  const R = await sv.ssrLoadModule('/src/lib/duel/rules.js'), N = await sv.ssrLoadModule('/src/lib/duel/npcs.js')
  ok(JSON.stringify(R.DUEL_MANA) === JSON.stringify(M.manaCurve) && R.DUEL_ROUNDS === P.ROUNDS && R.DUEL_WIN_AT === P.WIN_AT, 'rules.js matches the engine')
  ok(M.LINEUP.every((d) => d.list.length === R.DUEL_DECK), 'deck size in rules.js')
  const town = await sv.ssrLoadModule('/src/lib/town.js')
  const lives = new Set([...town.RESIDENTS.map((r) => r.id), ...Object.keys(town.WORKSHOP)])
  for (const d of N.DUELISTS) ok(P.DECK_BY_ID[d.deck] && P.LEVELS[d.level] && lives.has(d.id) && d.hi && d.win && d.lose, `duelist ${d.id}`)
  console.log(`holdout ${games} games · draws ${(draws / games * 100).toFixed(1)}%`)
} finally { await sv.close() }
console.log(`${n - fails}/${n} duel checks passed`)
process.exit(fails ? 1 : 0)
