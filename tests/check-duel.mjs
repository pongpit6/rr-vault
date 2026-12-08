// Crystal Duel resolver checks: Work's R3 §11 cases and the extra R3 scenarios, plus invariants over many bot games.
// Run: node tests/check-duel.mjs
import { createServer } from 'vite'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const E = await sv.ssrLoadModule('/src/lib/duel/engine.js'), B = await sv.ssrLoadModule('/src/lib/duel/bot.js')
  const { CARD } = E
  const filler = Array(20).fill('boar')
  /** empty board, given hands, round r, side 0 to act */
  const setup = ({ hand0 = [], hand1 = [], mana = [7, 7], round = 2, deck0 = filler, deck1 = filler } = {}) => {
    const st = E.newMatch({ decks: [deck0, deck1], commanders: ['skin_samurai', 'skin_samurai'], seed: 7, starter: 0 })
    E.startMatch(st)
    st.round = round; st.starter = 0; st.turn = 0
    for (const s of [0, 1]) { st.p[s].hand = [...[hand0, hand1][s]]; st.p[s].mana = mana[s] }
    return st
  }
  let U = 0
  const put = (st, s, lane, id, extra = {}) => { const c = CARD[id]; const u = { uid: `t${++U}`, id, side: s, lane, hp: c.hp, maxHp: c.hp, ready: true, att: null, shield: 0, buff: 0, frozen: 0, firstHit: false, flags: {}, ...extra }; st.p[s].board[lane] = u; return u }
  const play = (st, id, more = {}) => { const i = st.p[st.turn].hand.indexOf(id); return E.act(st, { type: 'play', i, id, ...more }) }
  const attack = (st, u) => E.act(st, { type: 'attack', uid: u.uid })

  // 1. new unit in a lane with an enemy: can be played, not ready, still blocks points and counters
  { const st = setup({ hand0: ['boar'] }); const e = put(st, 1, 0, 'boar'); play(st, 'boar', { lane: 0 }); const u = st.p[0].board[0]
    ok(u && !u.ready && !E.legalActions({ ...st, turn: 0 }, 0).some((a) => a.type === 'attack' && a.uid === u.uid), '1 new unit is not ready')
    st.turn = 1; attack(st, e); ok(u.hp === 1 && e.hp === 1, '1 a new unit still counters') }
  // 2. both HP 2 power 2 → both removed
  { const st = setup(); const a = put(st, 0, 0, 'skeleton'), b = put(st, 1, 0, 'skeleton'); attack(st, a); ok(!st.p[0].board[0] && !st.p[1].board[0], '2 both removed') }
  // 3. ninja into a shield that stops all damage → no spell follow-up
  { const st = setup({ hand0: ['tree_hawk'] }); const nj = put(st, 0, 0, 'sh_ninja'), g = put(st, 1, 0, 'iron_golem', { shield: 9 }); attack(st, nj)
    ok(st.turn === 1 && !st.chain, '3 ninja gets no spell when HP did not drop') }
  // 4. bunny → move → ninja attacks → 1-mana spell: three actions
  { const st = setup({ hand0: ['pet_bunny_1', 'tree_hawk'], mana: [2, 7] }); const nj = put(st, 0, 0, 'sh_ninja'); const g = put(st, 1, 1, 'iron_golem'); const sl = put(st, 1, 2, 'slime_g')
    play(st, 'pet_bunny_1', { tgt: nj.uid, dest: 1 })
    ok(nj.lane === 1 && nj.ready && E.unitPower(st, nj) === 4, '4 bunny moves the ninja, keeps ready, +1 power')
    ok(st.turn === 0 && E.legalActions(st).some((a) => a.type === 'attack' && a.follow), '4 attack follow-up offered')
    E.act(st, { type: 'attack', uid: nj.uid, follow: true })
    ok(g.hp < 7 && nj.hp > 0, '4 ninja damaged the golem and survived')
    const sp = E.legalActions(st).find((a) => a.follow && a.id === 'tree_hawk' && a.tgt === sl.uid)
    ok(!!sp, '4 1-mana spell follow-up offered'); E.act(st, sp)
    ok(sl.hp === 2 && st.p[0].mana === 0 && st.stats.triples[0] === 1 && st.turn === 1, '4 three-action chain ends after the spell') }
  // 5. meteor removes a skeleton holding a sword: unit banished, sword to the grave, death draw still happens
  { const st = setup({ hand0: ['tree_meteor'] }); const sk = put(st, 1, 0, 'skeleton', { att: 'eq_meadow_sword' }); const h1 = st.p[1].hand.length
    play(st, 'tree_meteor', { tgt: sk.uid }); const P1 = st.p[1]
    ok(P1.banish.includes('skeleton') && !P1.grave.includes('skeleton') && P1.grave.includes('eq_meadow_sword') && P1.hand.length === h1 + 1, '5 meteor banishes only the unit, death draw works') }
  // 6. ice dragon freezes a survivor for this round only
  { const st = setup(); const d = put(st, 0, 0, 'ice_dragon'), t = put(st, 1, 0, 'iron_golem'); attack(st, d)
    ok(t.frozen === st.round && !E.legalActions({ ...st, turn: 1 }, 1).some((a) => a.type === 'move' && a.uid === t.uid), '6 frozen unit cannot move this round')
    st.round++; ok(!E.isFrozen(st, t), '6 free again next round') }
  // 7. snow wolf with a pet: +1 power and first clash hit −1
  { const st = setup(); const w = put(st, 1, 0, 'snow_wolf', { att: 'pet_fox_1' }), a = put(st, 0, 0, 'boar'); ok(E.unitPower(st, w) === 3, '7 snow wolf +1 with a pet'); attack(st, a); ok(w.hp === 5 - 2, '7 clash armour −1') }
  // 8. tavern revives a 1-cost slime in the middle: full HP, not ready, no entry heal, no deploy quest step
  { const st = setup({ hand0: ['bld_tavern_3'] }); st.p[0].grave = ['slime_g']; st.p[0].quest = { id: 'pin_1', prog: 0 }; const f = put(st, 0, 0, 'boar', { hp: 1 })
    play(st, 'bld_tavern_3', { lane: 1, choice: 'slime_g' }); const r = st.p[0].board[1]
    ok(r && r.id === 'slime_g' && !r.ready && r.hp === 3 && f.hp === 1 && st.p[0].quest.prog === 0, '8 tavern revive skips entry heal and deploy quest') }
  // 9. drawing with 8 cards in hand discards the drawn card
  { const st = setup({ hand0: Array(8).fill('boar') }); st.p[0].hand.push(); const g0 = st.p[0].grave.length; st.p[0].board[0] = null
    const c = put(st, 0, 0, 'pixie'); st.p[0].hand = Array(8).fill('boar'); st.p[0].hand[0] = 'mat_ink'; play(st, 'mat_ink'); // ink: draw 1 at 7 cards → 8
    ok(st.p[0].hand.length === 8, '9a draw to 8')
    const st2 = setup({ hand0: [...Array(8).fill('boar')] }); st2.p[0].mana = 0; st2.turn = 1; st2.p[1].hand = []; E.act(st2, { type: 'pass' }); E.act(st2, { type: 'pass' })
    ok(st2.p[0].hand.length === 8 && st2.p[0].grave.length >= 1, '9b round draw at 8 cards goes to the discard pile') }
  // 10. a new field replaces the old one
  { const st = setup({ hand0: ['map_meadow', 'map_snow'] }); play(st, 'map_meadow', { lane: 0 }); st.turn = 0; play(st, 'map_snow', { lane: 2 })
    ok(st.p[0].field.id === 'map_snow' && st.p[0].field.lane === 2 && st.p[0].grave.includes('map_meadow'), '10 field replaced') }
  // 11. pass → play → the first passer may act again; two passes end the round
  { const st = setup({ hand1: ['boar'] }); const r0 = st.round; E.act(st, { type: 'pass' }); play(st, 'boar', { lane: 0 }); ok(st.turn === 0 && st.round === r0, '11 first passer acts again'); E.act(st, { type: 'pass' }); E.act(st, { type: 'pass' }); ok(st.round === r0 + 1, '11 two passes end the round') }
  // R3 extra scenarios
  { const st = setup(); st.p[0].spells = [1]; ok(!E.legalActions(st).some((a) => a.cmdr), 'R3 scholar needs a 2+ mana spell first (commander samurai here)') }
  { const st = E.newMatch({ decks: [filler, filler], commanders: ['skin_scholar', 'skin_scholar'], seed: 3, starter: 0 }); E.startMatch(st); st.p[0].spells = [1]; ok(!E.legalActions(st).some((a) => a.cmdr), 'R3 scholar locked after only 1-mana spells'); st.p[0].spells = [1, 3]; st.p[0].mana = 5; ok(E.legalActions(st).some((a) => a.cmdr), 'R3 scholar open after a 3-mana spell') }
  { const st = setup(); const sk = put(st, 1, 0, 'skull_mage_glow'); const a = put(st, 0, 0, 'iron_golem'); const h = st.p[1].hand.length; attack(st, a); ok(!st.p[1].board[0] && st.p[1].hand.length === h, 'R3 skull mage draws only with another undead') }
  { const st = setup(); const sk = put(st, 1, 0, 'skull_mage_glow'); put(st, 1, 1, 'skeleton'); const a = put(st, 0, 0, 'iron_golem'); const h = st.p[1].hand.length; attack(st, a); ok(st.p[1].hand.length === h + 1, 'R3 skull mage draws with another undead') }
  { const st = E.newMatch({ decks: [filler, filler], commanders: ['skin_dark', 'skin_dark'], seed: 3, starter: 0 }); E.startMatch(st); st.p[0].grave = ['boar', 'skeleton']
    const opts = E.legalActions(st).filter((a) => a.cmdr); ok(opts.length === 1 && opts[0].choice === 'skeleton', 'R3 dark knight recalls only undead') }
  { const st = E.newMatch({ decks: [filler, filler], commanders: ['skin_ranger', 'skin_ranger'], seed: 3, starter: 0 }); E.startMatch(st); const sp = put(st, 0, 0, 'spider'); const w = put(st, 0, 2, 'wolf')
    E.act(st, E.legalActions(st).find((a) => a.cmdr && a.tgt === sp.uid && a.dest === 1)); ok(sp.lane === 1 && sp.buff === 0, 'R3 ranger moves a non-beast without the bonus') }
  { const st = setup({ hand0: ['tree_arcane', 'tree_arcane'] }); const sk = put(st, 1, 0, 'lich'), b = put(st, 1, 1, 'boar', { hp: 4 }); play(st, 'tree_arcane', { tgt: sk.uid }); ok(sk.hp === 1, 'R3 arcane deals 4 to undead'); st.turn = 0; play(st, 'tree_arcane', { tgt: b.uid }); ok(b.hp === 1, 'R3 arcane deals 3 to others') }
  { const st = setup(); const g = put(st, 0, 1, 'iron_golem'); ok(E.unitPower(st, g) === 4, 'R3 iron golem +1 in the middle'); const g2 = put(st, 0, 0, 'iron_golem'); ok(E.unitPower(st, g2) === 3, 'R3 golem no bonus outside') }
  { const st = setup({ hand0: ['tree_bless'], mana: [7, 7] }); st.turn = 1; const d = put(st, 0, 0, 'boar', { hp: 2 }); const a = put(st, 1, 0, 'boar'); attack(st, a); ok(d.hp === 1 && st.p[0].grave.includes('tree_bless'), 'reaction saves a unit (−2) and goes to the discard pile') }

  // invariants over bot games: 20 cards per side, mana ≥0, hand ≤8, HP within 1..max
  const decks = E.DECKS; let games = 0, bad = 0
  for (let g = 0; g < 120; g++) {
    const A = decks[g % 12], Bd = decks[(g * 5 + 3) % 12]
    const st = E.newMatch({ decks: [E.deckList(A), E.deckList(Bd)], commanders: [A.commanderId, Bd.commanderId], seed: 99 + g, starter: g % 2 })
    for (const s of [0, 1]) E.mulligan(st, s, E.botMulligan(st, s)); E.startMatch(st)
    const rng = E.rngFrom(g + 5); let steps = 0
    while (!st.over && steps < 900) {
      E.act(st, B.botPick(st, { rnd: rng })); steps++
      for (const s of [0, 1]) { const P = st.p[s]; const cnt = P.deck.length + P.hand.length + P.grave.length + P.banish.length + (P.field ? 1 : 0) + (P.quest ? 1 : 0) + P.board.filter(Boolean).reduce((t, u) => t + 1 + (u.att ? 1 : 0), 0)
        if (cnt !== 20 || P.mana < 0 || P.hand.length > 8 || P.board.some((u) => u && (u.hp <= 0 || u.hp > u.maxHp))) { bad++; if (bad < 4) console.log('invariant', s, cnt, P.mana, P.hand.length, st.log.slice(-3)) } }
    }
    games++; if (!st.over) bad++
  }
  ok(bad === 0, `invariants over ${games} bot games (${bad} problems)`)
  for (const d of decks) ok(!E.deckProblem(E.deckList(d), d.commanderId), `deck ${d.id} is legal`)
} catch (e) { fails++; console.log('ERROR', e) }
await sv.close()
console.log(`check-duel: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
