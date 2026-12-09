// Crystal Duel checks. The rules + bot in src/lib/duel/model.js are a 1:1 port of Work's R5.1 balance model
// (CD892-R5.1). These checks replay a slice of Work's matchup suite exactly (tests/duel-r51-repro.mjs runs all
// 42,000 games), check that the app's stepper (one human vs one bot) replays model.match() exactly, and that
// the screen's ATK/HP breakdown adds up to the engine.
// Run: node tests/check-duel.mjs
import { createServer } from 'vite'
import { repro } from './duel-r51-repro.mjs'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const M = await sv.ssrLoadModule('/src/lib/duel/model.js')
  const P = await sv.ssrLoadModule('/src/lib/duel/play.js')
  const SHOW = (await sv.ssrLoadModule('/src/lib/duel/cards.json')).default
  const DECKS = (await sv.ssrLoadModule('/src/lib/duel/decks.json')).default
  const show = Object.fromEntries(SHOW.map((c) => [c.id, c]))

  // 1. catalogue: 892 cards, the display data matches the engine's numbers
  ok(M.REVISION === 'CD892-R5.1' && DECKS.revision === 'CD892-R5.1', 'revision R5.1')
  ok(SHOW.length === 892 && Object.keys(M.LINEUP).length === 15, '892 cards, 15 decks')
  let statOk = 0
  for (const c of SHOW) {
    const e = M.card(c.id)
    if (e && e.cost === c.mana && (e.atk ?? null) === (c.atk ?? null) && (e.hp ?? null) === (c.hp ?? null) && c.art && c.name && c.rules) statOk++
    else ok(false, `${c.id} stats/art`)
  }
  ok(statOk === 892, `card stats match the engine (${statOk})`)
  ok(SHOW.filter((c) => c.group === 'ไพ่ยิปซี').length === 78, '78 tarot cards')

  // 2. decks: legal and the same as decks.json (guides for all 15)
  for (const d of M.LINEUP) {
    const per = {}
    for (const id of d.list) per[show[id].copyGroup] = (per[show[id].copyGroup] || 0) + 1
    ok(d.list.length === 20 && d.list.filter((id) => M.card(id).type === 'unit').length >= 12 && Math.max(...Object.values(per)) <= 2 && M.card(d.leader).type === 'leader', `${d.id} legal`)
    const shown = DECKS.decks.find((x) => x.id === d.id), counts = {}
    for (const id of d.list) counts[id] = (counts[id] || 0) + 1
    ok(shown && shown.commanderId === d.leader && JSON.stringify(Object.entries(counts).sort()) === JSON.stringify(Object.entries(shown.cards).sort()) && shown.opening && shown.finisher && shown.counter && shown.key.length, `${d.id} matches decks.json`)
  }

  // 3. Work's matchup suite: the first pairs, every tally exact (all 105 pairs × 2 suites: tests/duel-r51-repro.mjs)
  const r = await repro('main', 6, M)
  ok(r.same === r.pairs && r.pairs === 6, `Work's R5.1 main suite slice exact (${r.same}/${r.pairs} pairs, ${r.games} games)`)

  // 4. the stepper (replay with recorded answers) equals model.match() when the human answers like Work's bot
  let same = 0, parts = 0, partsOk = 0
  for (let k = 0; k < 24; k++) {
    const a = M.LINEUP[k % 15], b = M.LINEUP[(k * 7 + 3) % 15], seed = 4100 + k * 53, start = k & 1
    const ref = M.match(a, b, seed, start, [0, 0])
    const g = P.newDuel({ me: a.id, foe: b.id, seed, start, level: 2 })
    for (let guard = 0; guard < 5000 && !g.over; guard++) {
      if (g.need) g.answers.push({ kind: g.need.kind, v: M.BOT }); else g.credits++
      P._run(g)
      if (g.p) for (const s of [0, 1]) for (const i of [0, 1, 2]) {
        if (!g.p[s].board[i]) continue
        const sp = P.statParts(g, s, i); parts++
        if (sp.atk.reduce((t, z) => t + z.n, 0) === M.attackPower(g.p[s], g.p[1 - s], i) && sp.hp.reduce((t, z) => t + z.n, 0) === M.maxHp(g.p[s].board[i])) partsOk++
      }
    }
    if (g.over && g.winner === ref.winner && g.reason === ref.reason && JSON.stringify(g.p.map((x) => [x.score, x.hand, x.grave, x.deck])) === JSON.stringify(ref.p.map((x) => [x.score, x.hand, x.grave, x.deck]))) same++
  }
  ok(same === 24, `stepper replays match() exactly (${same}/24)`)
  ok(parts > 1000 && partsOk === parts, `stat breakdown matches the engine (${partsOk}/${parts})`)

  // 5. a random human (mulligan, actions, combos, reactions, discards) vs every bot level finishes legal games
  let done = 0, asked = 0
  for (let s = 1; s <= 32; s++) {
    const lv = 1 + (s % 4)
    const g = P.newDuel({ me: M.LINEUP[s % 15].id, foe: M.LINEUP[(s * 5) % 15].id, seed: s * 977, level: lv })
    let pick = s
    const rnd = (n) => { pick = (pick * 1103515245 + 12345) & 0x7fffffff; return pick % n }
    for (let guard = 0; !g.over && guard < 4000; guard++) {
      const need = g.need
      if (!need) { P.botStep(g); continue }
      if (need.kind === 'mulligan') P.mulligan(g, [0, 1, 2, 3, 4].filter(() => rnd(2)))
      else if (need.kind === 'reaction') P.react(g, rnd(2) ? need.options[rnd(need.options.length)].id : null)
      else if (need.kind === 'discard') P.discard(g, need.hand[rnd(need.hand.length)])
      else if (need.kind === 'ally') { asked++; P.allyPick(g, need.lanes[rnd(need.lanes.length)]) }
      else if (need.follow && rnd(3) === 0) P.skipFollow(g)
      else { const o = P.options(g); const pass = o.findIndex((x) => x.kind === 'pass'); P.act(g, guard % 9 === 8 && pass >= 0 ? o[pass] : o[rnd(o.length)]) }
    }
    done += g.over
  }
  ok(done === 32, `random human vs levels 1–4 finish 32 games (${done})`)
  ok(asked > 0, `human picks the neighbour for entry buffs (${asked} picks)`)
  ok(P.dieOf(12345) >= 1 && P.dieOf(12345) <= 6 && new Set(Array.from({ length: 600 }, (_, k) => P.dieOf(k * 7919))).size === 6, 'die shows 1–6')

  // 6. help-text numbers and town duelists
  const R = await sv.ssrLoadModule('/src/lib/duel/rules.js'), N = await sv.ssrLoadModule('/src/lib/duel/npcs.js')
  ok(JSON.stringify(R.DUEL_MANA) === JSON.stringify(M.manaCurve) && R.DUEL_ROUNDS === P.ROUNDS && R.DUEL_WIN_AT === P.WIN_AT, 'rules.js matches the engine')
  ok(M.LINEUP.every((d) => d.list.length === R.DUEL_DECK), 'deck size in rules.js')
  const town = await sv.ssrLoadModule('/src/lib/town.js')
  const lives = new Set([...town.RESIDENTS.map((x) => x.id), ...Object.keys(town.WORKSHOP)])
  for (const d of N.DUELISTS) ok(P.DECK_BY_ID[d.deck] && P.LEVELS[d.level] && lives.has(d.id) && d.hi && d.win && d.lose, `duelist ${d.id}`)
} finally { await sv.close() }
console.log(`${n - fails}/${n} duel checks passed`)
process.exit(fails ? 1 : 0)
