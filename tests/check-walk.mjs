/** The walking hunt (lib/walk, lib/questBook.js): every place can be reached, fights end and reward thinking, a win pays the drops of the idle hunt without gold shards,
 *  EXP goes down in steps, crafts have a sure fourth try and bring no money, quests pay once, several devices keep every hunt once. node tests/check-walk.mjs [stories] */
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'vite'
import { bots } from './walk-bots.mjs'
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' }), X = (f) => v.ssrLoadModule(`/src/lib/${f}`)
const L = await X('walk/lands.js'), G = await X('walk/grid.js'), FT = await X('walk/fight.js'), FI = await X('walk/field.js'), C = await X('walk/craft.js'), R = await X('walk/receipts.js'), N = await X('walk/need.js'), M = await X('walk/mons.js'), Q = await X('questBook.js'), F = await X('farm.js'), D = await X('farmData.js'), GM = await X('gameMerge.js'), P = await X('power.js'), S = await X('services.js')
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log('✗', t) } }
const real = Math.random; let sd = 7; const seeded = (k = 7) => { sd = k; Math.random = () => (sd = (sd * 48271) % 2147483647) / 2147483647 }; seeded()

/* ---------- places ---------- */
const pic = (f) => existsSync(`public/sprites/${f}.png`)
for (const [k, p] of Object.entries(L.PROP)) ok(!p.img || (pic(p.img) && p.w > 0), `picture of ${k}`)
for (const w of Q.WORKS) ok(L.PROP[w.prop], `works ${w.prop}`); for (const k of ['arch', 'seedbed', 'heap', 'thorn', 'fire0', 'fire1', 'seed']) ok(L.PROP[k], `prop ${k}`)
for (const id of L.CHAIN) {
  const m = L.build(id), all = Object.fromEntries((m.gates || []).map((g) => [g.id, 1])), D0 = (e) => (e.side === 'N' ? [(e.at + 1) * 32, 34] : e.side === 'S' ? [(e.at + 1) * 32, m.py - 34] : e.side === 'W' ? [28, (e.at + 1) * 32] : [m.px - 28, (e.at + 1) * 32]), from = id === 'town' ? [18 * 32, 14.4 * 32] : D0(m.exits.find((e) => e.side === 'S') || m.exits[0])
  const T = [...(m.packs || []).map((p) => [`pack ${p[0]}`, p[1], p[2]]), ...(m.camps || []).map((p) => [`camp ${p[0]}`, p[1], p[2] + 0.9]), ...(m.gather || []).map((p) => [`plant ${p[0]}`, p[2], p[3] + 0.3]), ...(m.chests || []).map((p) => [`chest ${p[0]}`, p[1], p[2] + 0.7]), ...(m.seeds || []).map((p) => [`seed ${p[0]}`, p[1], p[2] + 0.3]), ...(m.sights || []).map((p) => [p[0], p[1], p[2] + 0.6]), ...(m.elite?.[1] || []).map((p) => ['elite', ...p]), ...(m.boss ? [['boss', m.boss[1], m.boss[2] + 1]] : []), ...m.exits.map((e) => [`way to ${e.to}`, ...D0(e).map((v) => v / 32)]), ...(id === 'town' ? Object.entries(L.FOLK).map(([k, f]) => [k, f.x, f.y + 0.5]) : [])]
  for (const [what, x, y] of T) { const p = G.findPath(m, from, [x * 32, y * 32], L.shutOf(id, all)), e = p?.at(-1); ok(Math.hypot(from[0] - x * 32, from[1] - y * 32) < 20 || (e && Math.hypot(e[0] - x * 32, e[1] - y * 32) < 27), `${id}: ${what} cannot be reached`) }
  for (const e of m.exits) { ok(L.MAPS[e.to].exits.some((q) => q.to === id), `${id} → ${e.to} has a way back`); ok(G.walkable(L.build(e.to), e.x * 32, e.y * 32), `${id} → ${e.to} lands on free ground`) }
  for (const p of m.packs || []) for (let g = 0; g < 30; g++) ok(L.packOf(id, p[0], g).every((q) => D.MON_BY_ID[q]?.map === m.land && D.MON_BY_ID[q].kind === 'normal'), `${id}:${p[0]} holds only everyday monsters of its land`)
}
{ const f1 = L.build('f1'), at = [23 * 32, 25 * 32], over = [23 * 32, 13 * 32], far = (s) => (G.findPath(f1, at, over, s) || []).length; ok(far(L.shutOf('f1', {})) > far([]) + 6, 'the broken bridge is a detour, the repaired one a short way') }
for (const id of ['f1', 'f2', 'f3']) { const m = L.build(id), s = m.exits.find((e) => e.side === 'S'), k = m.exits.find((e) => e.side === 'N'); if (k) ok(G.findPath(m, [(s.at + 1) * 32, m.py - 40], [(k.at + 1) * 32, 40], L.shutOf(id, {})), `${id} can be crossed with every gate shut`) }
for (const m of D.MAP_BY_ID.forest.mons) ok(M.MOVES[m.id]?.length >= 2 && M.MOVES[m.id].every((x) => x.say && x.k), `moves of ${m.id}`)

/* ---------- fights ---------- */
const B = bots(FT), land = P.monPower(D.normalsOf(D.MAP_BY_ID.forest)[0]), team = ['knight', 'healer', 'mage', 'ranger'].map((id) => ({ id, lv: 20, pts: 60, hp: 1 }))
const run = (foes, mult, bot, times, timing = 0) => { let w = 0, a = 0, h = 0, most = 0; for (let i = 0; i < times; i++) { const s = FT.begin({ power: land * mult, party: team, foes, seed: i * 7919 + 3 }), r = B.play(s, B[bot], timing); w += r.win; a += r.acts; most = Math.max(most, r.n); h += r.S.units.filter((u) => u.side === 'us').reduce((x, u) => x + Math.max(0, u.hp) / u.max, 0) / 4; ok(r.S.end, `a fight with ${foes} ends`) } return { win: w / times, acts: a / times, hp: h / times, most } }
for (const foes of [['deer'], ['bat', 'monkey'], ['wolf', 'wolf', 'wolf']]) { const r = run(foes, FI.EVEN.pack, 'greedy', 60); ok(r.win >= 0.95, `an everyday pack is no wall: ${foes} ${r.win}`); ok(r.acts >= 4 && r.acts <= 26, `and no wait: ${foes} ${r.acts}`) }
{ const boss = D.bossOf(D.MAP_BY_ID.forest).id, go = (b, t = 0, n = 90) => run([boss], FI.EVEN.boss, b, n, t), dull = go('basic'), hard = go('greedy'), smart = go('careful'), keen = go('careful', 0.7), ahead = go('ahead', 0, 16), lazy = go('stall', 0, 30)
  ok(dull.win < 0.3 && smart.win >= hard.win + 0.15 && ahead.win > 0.85, `the boss asks for thinking: strikes ${dull.win}, strongest ${hard.win}, care ${smart.win}, ahead ${ahead.win}`); ok(keen.hp >= smart.hp, `good timing helps: ${keen.hp} ${smart.hp}`); ok(smart.acts < 80, `boss turns ${smart.acts}`); ok(lazy.win < 0.3, `defending all the time wins nothing: ${lazy.win}`) }
/* the second round: commands, own mechanics, habits, moves of their own */
{ const mk = (foes, o = {}) => FT.begin({ power: land * 1.4, party: team, foes, seed: 9, ...o }), turn = (s, id, mana = 10) => { const u = FT.unit(s, id); u.at = s.t; s.turn = id; s.mana = mana; s.extra = null; s.relay = null; return u }, has = (ev, e, to) => ev?.some((x) => x.e === e && (!to || x.to === to)), foeGo = (s, u, plan) => { u.plan = { say: 'x', ...plan }; u.halt = false; u.at = s.t; s.turn = u.id; return FT.foeTurn(s) }
  for (const w of FT.TEAM) { ok(FT.LEARN[w].length === 8, `${w} has eight skills`); ok(FT.carried({}, w, 1).length === 3 && FT.carried({}, w, 4).length === 4 && FT.carried({}, w, 8).length === 5, `${w}: three, four, five by level`); ok(FT.carried({ [w]: [FT.LEARN[w].at(-1)] }, w, 1).every((k) => !FT.SKILLS[k].lv), `${w}: nothing above his level`); ok(FT.DEFEND[w], `${w} defends in his own way`) }
  for (const [k, q] of Object.entries(FT.SKILLS)) ok(q.txt.length <= 44 && q.th && pic('walk_skills2'), `${k}: a text that fits`)
  {
    const s = mk(['toad_king'], { first: 'us', seed: 1, power: P.monPower(D.MON_BY_ID.toad_king) }), f = FT.unit(s, 'f0')
    ok(f.plan.k === 'call' && has(FT.act(s, 'bash', f.id), 'read') && f.halt, 'Bash interrupts the frog call')
    FT.pass(s, 'keep')
    let blows = 0
    for (let i = 0; i < 40 && f.acts < 1 + FT.COOLDOWN; i++) {
      if (s.turn !== f.id) FT.defend(s)
      else if (has(FT.foeTurn(s), 'hurt')) blows++
    }
    ok(blows === 2 && s.right.toad_king === 1 && f.plan.k === 'call', 'Toad King attacks twice before DEFEND can answer another call')
  }
  {
    const s = mk(['bat'], { first: 'us', stance: 'burst', seed: 32, power: P.monPower(D.MON_BY_ID.bat) * 1.5 }), f = FT.unit(s, 'f0')
    f.hp = 59; FT.wait(s)
    ok(f.plan.answer === 'finish' && FT.setStance(s, 'conserve'), 'Burst can finish the bat in one hit')
    const copy = FT.clone(s)
    ok(FT.act(copy, FT.BASE[copy.turn], f.id).some((e) => e.e === 'hit' && e.n === 58), 'the same attack falls one HP short in Conserve')
    ok(f.plan.answer === 'heal' && has(FT.act(s, 'mend', 'knight'), 'read'), 'the sign changes to a working answer with the stance')
  }
  for (const [mon, part] of [['sphinx', 'claw'], ['ice_dragon', 'horn']]) {
    const s = mk([mon], { first: 'us' }), f = FT.unit(s, 'f0')
    f.sh = 100; f.max = 1e9; f.hp = 6e8; FT.plan(s, f)
    const damage = f.plan.m
    foeGo(s, f, f.plan)
    for (let i = 1; i <= 5; i++) {
      turn(s, 'mage')
      if (i === 4) { f.parts.find((p) => p.id === part).hp = 1; FT.aimAt(s, f.id, part) }
      const ev = FT.act(s, 'spark', f.id)
      if (i === 4) ok(has(ev, 'snap') && s.trial?.left === 1, mon + ' loses the part on trial command four')
      if (i === 5) ok(has(ev, 'failed') && f.plan.k === 'hit' && f.plan.m === damage / 2, mon + ' halves the pending punishment on failure')
    }
  }
  for (const [pair, attack] of [[['knight', 'ranger'], 'p'], [['healer', 'mage'], 'm']]) {
    const s = mk(['sphinx'], { seed: 7 }), f = FT.unit(s, 'f0')
    f.sh = 100; f.max = 1e9; f.hp = 6e8
    FT.plan(s, f)
    for (const u of FT.alive(s, 'us')) if (!pair.includes(u.id)) u.hp = 0
    const ev = foeGo(s, f, f.plan)
    ok(s.trial.left === 5 && s.trial.seq.join() === [attack, attack, 'd'].join() && ev.find((x) => x.e === 'signal').seq === s.trial.seq, 'only the two surviving attacks are asked for ' + pair)
    for (const id of pair) { turn(s, id, 0); FT.act(s, FT.BASE[id], f.id) }
    turn(s, pair[0], 0)
    ok(has(FT.defend(s), 'solved') && !s.trial, 'riddle can be solved without a potion or mana ' + pair)
  }
  {
    const s = mk(['skeleton'], { first: 'us', seed: 1, power: P.monPower(D.MON_BY_ID.skeleton) }), f = FT.unit(s, 'f0')
    f.sh = 1; f.hp = 103
    const hand = FT.unit(s, 'ranger')
    hand.at = s.t; hand.atk = 250
    FT.wait(s)
    ok(s.turn === hand.id && f.plan.answer === 'shield', 'ATTACK is offered on the last shield before a skeleton rises')
    const ev = FT.act(s, FT.BASE[hand.id], f.id)
    ok(has(ev, 'getup') && has(ev, 'read') && f.hp > 0 && f.halt && s.right.skeleton === 1, 'a lethal hit answers the old shield even when the skeleton revives')
    turn(s, f.id)
    ok(has(FT.foeTurn(s), 'halted') && !f.screen, 'revival cannot restore the interrupted move')
  }
  // DEFEND: half, its gift not twice in a row
  { // The extra command is the last chance to answer the first riddle.
    const s = mk(['sphinx'], { seed: 7, power: P.monPower(D.MON_BY_ID.sphinx) }), f = FT.unit(s, 'f0')
    f.hp = f.max * 0.6; FT.plan(s, f); foeGo(s, f, f.plan)
    turn(s, 'healer'); FT.defend(s); turn(s, 'ranger'); FT.defend(s)
    turn(s, 'knight'); FT.act(s, 'slash', f.id)
    f.sh = 1; turn(s, 'mage'); FT.act(s, 'spark', f.id)
    ok(s.trial.left === 1 && s.trial.i === 2 && s.relay?.from === 'mage', 'the fourth command broke the shield')
    FT.pass(s, 'knight')
    const at = FT.unit(s, 'knight').at
    ok(FT.canDefend(s) && has(FT.defend(s), 'solved') && !s.trial && !s.extra && FT.unit(s, 'knight').at === at, 'Sphinx accepts the last DEFEND on a relay without spending the next turn')
  }
  {
    const s = mk(['frost_knight'], { first: 'us', power: P.monPower(D.MON_BY_ID.frost_knight) }), f = FT.unit(s, 'f0')
    f.parts.find((p) => p.id === 'shield').hp = 1
    FT.aimAt(s, f.id, 'shield')
    ok(f.plan.k === 'horn' && FT.act(s, FT.BASE[s.turn], f.id).some((e) => e.e === 'snap' && e.timed), 'Frost Knight loses the lit shield')
    turn(s, f.id); FT.foeTurn(s)
    ok(f.plan.i === 0 && f.plan.k === 'hit' && f.plan.m < 1 && f.firm, 'shield opener retries in weakened form')
    f.hp = f.max * 0.5; turn(s, f.id); FT.foeTurn(s)
    ok(f.did?.includes(0) && !f.firm && !f.horn && f.plan.k === 'call', 'only the opener has used its interruption')
    s.relay = { from: 'mage', foe: f.id }
    ok(has(FT.pass(s, 'knight'), 'halt'), 'a knight can still stop the penguin summon')
    turn(s, f.id); FT.foeTurn(s)
    ok(f.plan.k === 'call' && f.firm && !FT.alive(s, 'foe').some((q) => q.mon === 'penguin'), 'the call waits one turn')
    turn(s, f.id); FT.foeTurn(s)
    ok(FT.alive(s, 'foe').filter((q) => q.mon === 'penguin').length === 1, 'one penguin arrives after the interruption')
  }
  {
    const s = mk(L.packOf('s1', 'f', 0), { seed: 134, first: 'foe', party: [team[0]], power: P.monPower(D.MON_BY_ID.turtle_s), loadout: { knight: ['ripo'] } }), f = FT.unit(s, 'f0')
    f.hp = 1; FT.act(s, 'ripo')
    ok(f.mon === 'turtle_s' && f.plan.k === 'mend' && s.turn === f.id && FT.unit(s, 'knight').ripo, 'swamp turtle announces a healing blow against riposte')
    const ev = FT.foeTurn(s)
    ok(has(ev, 'down', f.id) && !has(ev, 'heal') && s.end === 'win' && ev.filter((e) => e.e === 'end').length === 1, 'riposte ends the healing blow before it can heal')
  }
  { const s = mk(['bat']), k = turn(s, 'knight'); FT.defend(s); ok(k.def && k.courage === 1, 'the hero defends and gains courage'); turn(s, 'knight'); FT.defend(s); ok(k.courage === 1, 'not twice in a row'); const a = mk(['bat'], { seed: 4 }), b = mk(['bat'], { seed: 4 }), hurt = (z, d) => { const m = FT.unit(z, 'mage'); m.def = d; return foeGo(z, FT.unit(z, 'f0'), { k: 'hit', m: 1, t: 'p', to: 'mage' }).find((e) => e.e === 'hurt').n }; const full = hurt(a, false), half = hurt(b, true); ok(Math.abs(half / full - 0.5) < 0.03, `half the damage: ${half} of ${full}`) }
  { const s = mk(['bat']), u = turn(s, 'mage', 3); FT.defend(s); ok(s.mana === 5 && u.lastKey === 'defend', 'Pyre gathers two mana') } { const s = mk(['bat']), u = turn(s, 'ranger'); const t = s.t; FT.defend(s); ok(Math.abs(u.at - t - 0.75 / u.spd) < 1e-6, 'Finn comes sooner') }
  // waiting: once, behind the next, nothing ends or begins anew
  { const s = mk(['bat', 'deer']), u = turn(s, 'mage'); u.def = true; ok(FT.canWait(s) && FT.wait(s), 'he can wait'); ok(s.turn !== 'mage' && u.waited, 'the next one goes first'); for (let i = 0; i < 9 && s.turn !== 'mage' && !s.end; i++) { if (FT.unit(s, s.turn).side === 'foe') FT.foeTurn(s); else FT.defend(s) } ok(s.turn === 'mage' && !FT.canWait(s), 'then it is his turn, and he cannot wait again') }
  // a look ahead changes nothing
  { const s = mk(['wolf', 'pixie']); turn(s, 'ranger'); const was = JSON.stringify(s), l = FT.preview(s, 'snare', 'f0'), n = FT.preview(s, 'defend'); ok(JSON.stringify(s) === was && l[0] === 'ranger' && l.length === 8 && n.length === 8, 'the look ahead leaves the fight alone'); ok(l.indexOf('f0') >= FT.order(s).indexOf('f0'), 'a slowed one stands further back') }
  // his report of 31 Dec: holding a button over a monster that parts in two broke the page (the half was named on the line before it stood there)
  { const PASS = await X('walk/monsWorld.js'); let n = 0, bad = 0, halves = 0; for (const id of Object.keys(PASS.WORLD).filter((k) => PASS.WORLD[k].p === 'split')) for (let sd = 1; sd <= 16; sd++) { const s = mk([id], { seed: sd * 77 }); for (let t = 0; t < 90 && !s.end; t++) { if (s.relay) { FT.pass(s, null); continue } const u = FT.unit(s, s.turn); if (u.side === 'foe') { FT.foeTurn(s); continue } s.mana = 10; const keys = [...FT.carried(s.loadout, u.id, u.lv)], to = FT.open(s)[0]?.id; for (const k of [...keys, 'defend', 'wait']) { n++; const c = FT.clone(s); if (k !== 'wait' && k !== 'defend' && FT.act(c, k, to)?.some((x) => x.e === 'split')) halves++; if (FT.preview(s, k, to).some((q) => q !== 'fall' && !FT.unit(s, q))) bad++ } const k = keys[(t + sd) % keys.length]; if (!FT.act(s, k, to)) FT.defend(s) } }
    ok(n > 500 && halves > 20 && !bad, `the look ahead names only who stands there: ${n} looks, ${halves} partings, ${bad} strangers`); ok(/if \(!u && id !== 'fall'\) return null/.test(readFileSync('src/components/walk/WalkHunt.jsx', 'utf8')), 'and the line skips a stranger') }
  // courage, heart, standing fast, challenge
  { const s = mk(['bat']), k = turn(s, 'knight'); foeGo(s, FT.unit(s, 'f0'), { k: 'hit', m: 0.3, t: 'p', to: 'knight' }); ok(k.courage === 1, 'being hit gives courage'); k.courage = 3; turn(s, 'knight'); s.loadout = { knight: ['heart', 'stand', 'taunt', 'twin'] }; const h = FT.hint(s, 'heart', 'f0').n, b = FT.hint(s, 'slash', 'f0').n; ok(Math.abs(h / b - 2.35) < 0.05, `three courage: ${h / b}`); FT.act(s, 'heart', 'f0'); ok(k.courage === 0, 'and it is spent') }
  { const s = mk(['bat', 'wolf'], { loadout: { knight: ['stand', 'taunt', 'twin'] } }), k = turn(s, 'knight'); ok(FT.barred(s, 'stand') === 'brave', 'standing fast asks for courage'); k.courage = 2; FT.act(s, 'stand'); k.hp = 5; const ev = foeGo(s, FT.unit(s, 'f0'), { k: 'hit', m: 5, t: 'p', to: 'knight' }); ok(k.hp === 1 && has(ev, 'stood'), 'he stays up with one HP'); k.courage = 3; turn(s, 'knight'); ok(FT.barred(s, 'stand') === 'once', 'once a fight'); FT.unit(s, 'f1').plan = { k: 'hit', m: 1, t: 'p', to: 'healer', say: 'x' }; FT.act(s, 'taunt', 'f1'); ok(FT.aimOf(s, FT.unit(s, 'f1'))[0] === 'knight', 'the challenge draws the blow') }
  // the song ends when she is hurt
  { const s = mk(['bat'], { loadout: { healer: ['dawn', 'clean', 'share'] } }), m = FT.unit(s, 'mage'); turn(s, 'healer'); FT.act(s, 'dawn'); m.hp = Math.round(m.max / 2); const was = m.hp; for (const u of s.units) u.at = u.id === 'mage' ? s.t + 0.01 : s.t + 9; const f = FT.unit(s, 'f0'); f.at = s.t; s.turn = 'f0'; f.plan = { k: 'guard', say: 'x' }; FT.foeTurn(s); ok(m.hp > was && s.turn === 'mage', 'the song heals whose turn begins'); foeGo(s, f, { k: 'hit', m: 1, t: 'p', to: 'healer' }); ok(!s.song, 'and stops when she is hurt') }
  // elements, seal, trap, cut, scout
  { const s = mk(['treant'], { loadout: { mage: ['ember', 'frost', 'seal', 'wall', 'leap'] } }), u = turn(s, 'mage'); FT.act(s, 'ember', 'f0'); turn(s, 'mage'); ok(FT.hint(s, 'frost', 'f0').chain && !FT.hint(s, 'ember', 'f0').chain, 'another element, not the same'); FT.act(s, 'seal'); ok(u.focus === 1.6, 'power gathered'); foeGo(s, FT.unit(s, 'f0'), { k: 'hit', m: 0.3, t: 'm', to: 'mage' }); ok(u.focus === 1.2, 'less when he is hit') }
  { const s = mk(['pixie', 'wolf'], { loadout: { ranger: ['thorn', 'cut', 'scout'] } }), f = FT.unit(s, 'f0'); f.plan = { k: 'mend', v: 0.25, say: 'x' }; turn(s, 'ranger'); FT.act(s, 'cut', 'f0'); ok(f.halt, 'the arrow stops a move that is no blow'); s.relay = null; f.halt = false; turn(s, 'ranger'); FT.act(s, 'thorn', 'f0'); f.sh = 1; f.open = false; const ev = foeGo(s, f, { k: 'hit', m: 1, t: 'p', to: 'mage' }); ok(has(ev, 'sprung') && has(ev, 'halted') && f.open, 'the trap springs, breaks the shield and stops the move'); turn(s, 'ranger'); s.relay = null; FT.act(s, 'scout', 'f1'); ok(FT.unit(s, 'f1').seen && FT.unit(s, 'f1').then, 'seen through') }
  // the moves that are only theirs, and their answers
  const solo = (id, x = {}) => { const s = mk([id, 'bat'], x); return [s, FT.unit(s, 'f0')] }, move = (id, i) => { const m = M.MOVES[id].filter((q) => q.sig)[i || 0]; return { ...m, when: undefined } }
  for (const m of D.MAP_BY_ID.forest.mons) { ok(M.MOVES[m.id].some((x) => x.sig) || M.passiveOf(m.id), `${m.id} has a move of its own`); ok(M.TIPS[m.id], `${m.id}: its answer is told`); ok(M.BRAINS[M.brainOf(m.id)], `${m.id} has a habit`) }
  { const [s, f] = solo('treant'); foeGo(s, f, move('treant')); const u = turn(s, 'knight'), hp = u.hp; FT.act(s, 'slash', 'f0'); ok(u.hp < hp, 'bark throws steel back'); s.relay = null; const h = turn(s, 'mage'), was = h.hp; FT.act(s, 'spark', 'f0'); ok(h.hp === was, 'but not magic') }
  { const [s, f] = solo('beetle'); foeGo(s, f, move('beetle')); turn(s, 'knight'); const a = FT.hint(s, 'slash', 'f0').n; FT.act(s, 'slash', 'f0'); s.relay = null; turn(s, 'knight'); f.open = false; ok(FT.hint(s, 'slash', 'f0').n > a * 8, 'the horn takes the first blow only') }
  { const [s, f] = solo('monkey'); turn(s, 'knight'); FT.act(s, 'slash', 'f0'); s.relay = null; f.open = false; foeGo(s, f, move('monkey')); ok(f.ape === 'p', 'it has learned steel'); turn(s, 'mage'); const ev = FT.act(s, 'spark', 'f0'); ok(has(ev, 'fooled') && !f.ape, 'magic fools it') }
  { const [s, f] = solo('raccoon'); s.mana = 5; foeGo(s, f, move('raccoon')); ok(s.mana === 3 && f.loot === 2, 'two mana hidden'); f.sh = 1; f.open = false; turn(s, 'knight', 3); FT.act(s, 'slash', 'f0'); ok(s.mana === 6 && !f.loot, `and given back: ${s.mana}`) }
  { const [s, f] = solo('fox_fire'); foeGo(s, f, { ...move('fox_fire'), to: 'mage' }); const m = FT.unit(s, 'mage'); ok(m.bomb?.n === 3, 'a false flame'); const hp = m.hp; for (let i = 0; i < 3; i++) { turn(s, 'ranger'); FT.act(s, 'shot', 'f1'); s.relay = null } ok(!m.bomb && m.hp < hp, 'it bursts after three acts'); foeGo(s, f, { ...move('fox_fire'), to: 'mage' }); turn(s, 'mage'); FT.act(s, 'frost', 'f1'); ok(!m.bomb, 'ice puts it out') }
  { const [s, f] = solo('mushroom_p'); f.hp = 1; f.sh = 2; turn(s, 'knight'); const ev = FT.act(s, 'slash', 'f0'); ok(has(ev, 'spore') && FT.unit(s, 'healer').poison, 'spores when it falls with a shield'); const [z, g] = solo('mushroom_p'); g.hp = 1; g.open = true; g.sh = 0; turn(z, 'knight'); ok(!has(FT.act(z, 'slash', 'f0'), 'spore'), 'none when the shield was broken') }
  { const [s, f] = solo('pixie'); f.plan = { ...move('pixie'), to: null }; f.sh = 1; f.open = false; turn(s, 'knight'); FT.act(s, 'slash', 'f0'); ok(f.halt, 'the thread of life is cut with its shield') }
  { const [s, f] = solo('bat'); f.hp = Math.round(f.max / 2); const was = f.hp, m = FT.unit(s, 'mage'); m.ward = 9999; foeGo(s, f, { ...move('bat'), to: 'mage' }); ok(f.hp === was, 'armour leaves the bat hungry') }
  { const s = mk(['bandit']); s.units.push({ ...FT.foe('goblin', 1, 3, land), helper: true, at: 9 }); const f = FT.unit(s, 'f0'); foeGo(s, f, { ...move('bandit'), to: 'healer' }); ok(s.victim?.id === 'healer', 'a victim is named'); ok(FT.points(s, FT.unit(s, 'f1'), FT.unit(s, 'healer')) > FT.points(s, FT.unit(s, 'f1'), FT.unit(s, 'ranger')) + 40, 'and his men look for that one') }
  // habits: they lean, they are never sure
  { const lean = (brain, set) => { const s = mk(['bat']), f = FT.unit(s, 'f0'); f.brain = brain; set(s, f); const p = FT.alive(s, 'us').map((q) => [q.id, FT.points(s, f, q)]), sum = p.reduce((a, [, n]) => a + n, 0); return Object.fromEntries(p.map(([k, n]) => [k, n / sum])) }; const b = lean('beast', (s, f) => { f.hit = 'ranger' }), y = lean('sly', (s) => { const h = FT.unit(s, 'healer'); h.hp = h.max * 0.2; h.healed = s.turns }), c = lean('chief', (s) => { s.breaker = 'mage'; FT.unit(s, 'mage').rep = 3 }); ok(b.ranger > 0.5 && y.healer > 0.5 && c.mage > 0.5, `they lean: ${b.ranger} ${y.healer} ${c.mage}`); for (const q of [b, y, c]) ok(Object.values(q).every((v) => v > 0.02 && v < 0.93), 'but are never sure') }
  // nobody is slowed twice in full
  { const s = mk(['spider', 'spider']), m = FT.unit(s, 'mage'); m.at = s.t + 1; const w = m.at; foeGo(s, FT.unit(s, 'f0'), { k: 'hit', m: 0.1, t: 'p', late: 0.5, to: 'mage' }); const one = m.at - w; m.at = w; m.lated = true; foeGo(s, FT.unit(s, 'f1'), { k: 'hit', m: 0.1, t: 'p', late: 0.5, to: 'mage' }); ok(m.at - w < one * 0.3, 'a second web hardly counts') }
  // the review of 30 Dec 2026: helpers that fall at once keep a place, forced moves, true scouting, one guard only, death by fire
  { let calls = 0; for (let i = 0; i < 160; i++) { const s = mk(['ent'], { seed: i * 31 + 2, power: land * 1.6, loadout: { mage: ['meteor', 'ember', 'bolt'] } }); let n = 0; while (!s.end && n++ < 200) { if (s.relay) { FT.pass(s, 'keep'); continue } const u = FT.unit(s, s.turn), ev = u.side === 'foe' ? FT.foeTurn(s) : B.press(s, u.id === 'mage' && !FT.barred(s, 'meteor') ? ['meteor', FT.alive(s, 'foe')[0].id] : B.careful(s)); for (const e of ev) if (e.e === 'call') { calls++; if (!(e.n >= 0 && e.n < 3)) ok(false, `a helper without a place ${e.n}`) } } } ok(calls > 50, `helpers were called ${calls}`) }
  { const s = mk(['ent'], { loadout: { ranger: ['cut'] } }), f = FT.unit(s, 'f0'); f.plan = { ...move('ent') }; turn(s, 'ranger'); const ev = FT.act(s, 'cut', 'f0'); ok(!f.halt && has(ev, 'firm'), 'a move that changes the fight is not cut off'); for (let i = 0; i < 2; i++) { s.relay = { from: 'mage', foe: 'f0' }; f.halt = false; f.plan = { ...move('ent') }; FT.pass(s, 'knight') } ok(!f.halt && f.firm, 'and stopped once at most') }
  { let right = 0, seen = 0; for (let i = 0; i < 80; i++) { const s = mk(['fox_fire', 'monkey'], { seed: i * 17 + 9, loadout: { ranger: ['scout'] } }), f = FT.unit(s, 'f0'); turn(s, 'ranger'); FT.act(s, 'scout', 'f0'); s.relay = null; if (f.hp <= 0) continue; const say = f.then, m = M.MOVES.fox_fire.find((q) => q.say === say); f.halt = false; f.at = s.t; s.turn = 'f0'; FT.foeTurn(s); if (s.end || (m.when && !m.when(s, f) && f.plan.say !== say)) continue; seen++; right += f.plan.say === say; ok(!f.then, 'told once') } ok(seen > 40 && right === seen, `scouting tells the truth: ${right}/${seen}`) }
  { let n = 0, off = []; for (const id of Object.keys(M.MOVES)) for (let i = 0; i < 40; i++) { const s = mk([id, 'wolf'], { seed: i * 13 + 4, loadout: { ranger: ['scout'] } }), f = FT.unit(s, 'f0'); f.hp = f.max *= 9; f.slip = false; turn(s, 'ranger'); FT.act(s, 'scout', 'f0'); s.relay = null; f.halt = false; const say = f.then, m = M.MOVES[id].find((q) => q.say === say); if (say) (globalThis.told ??= new Set()).add(id); for (const u of FT.alive(s, 'us')) { u.hp = u.max *= 9; u.brave0 = u.courage } f.at = s.t; s.turn = 'f0'; FT.foeTurn(s); if (id === 'candle' && FT.unit(s, 'knight').courage > FT.unit(s, 'knight').brave0 && f.plan.say === 'ดับใจฮีโร่') { n++; continue } /* the blow that was told gave the hero courage, and courage wakes this one */ if (s.end || f.gone || !say || (m?.when && !m.when(s, f)) || (say === 'รอดูคำตอบ' && !s.trial)) continue; n++; if (f.plan.say !== say) off.push(`${id}: ${say} / ${f.plan.say}`) } ok(Object.keys(M.MOVES).every((id) => globalThis.told.has(id)), `the scout tells the next move of every kind: ${Object.keys(M.MOVES).filter((id) => !globalThis.told.has(id))}`); ok(n > 400 && !off.length, `every monster keeps the next move that was told: ${n}, ${[...new Set(off)].slice(0, 5)}`) }
  { const s = mk(['ent']), f = FT.unit(s, 'f0'); f.plan = { ...move('ent'), once: 1 }; f.firm = true; s.relay = { from: 'mage', foe: 'f0' }; const t = FT.relayTxt(s, 'knight'), ev = FT.pass(s, 'knight'); ok(t !== FT.RELAY.knight && ev.find((e) => e.e === 'pass').txt === t && has(ev, 'firm'), 'the relay does not promise what cannot be done') }
  { const go = (smoke) => { const s = mk(['fox_fire'], { seed: 3 }), f = FT.unit(s, 'f0'); f.plan = { k: 'bomb', say: 'x', x: 2.1, i: 2, to: 'mage' }; if (smoke) { turn(s, 'knight'); ok(!!FT.item(s, 'smoke') && !FT.item(s, 'smoke'), 'smoke works on the false fire, and once') } f.at = s.t; s.turn = 'f0'; FT.foeTurn(s); return FT.unit(s, 'mage').bomb.m }; const a = go(false), b = go(true); ok(a > 0 && Math.abs(b - a / 2) < 1e-6, `smoke halves the false fire ${a} ${b}`); const s = mk(['wolf']); FT.unit(s, 'f0').plan = { k: 'guard', say: 'x', i: 0 }; turn(s, 'knight'); ok(!FT.item(s, 'smoke') && !s.items, 'smoke is not wasted on nothing') }
  { for (const [notes, known, want] of [[true, {}, true], [false, {}, false], [false, { bandit: 0, goblin: 50, raccoon: 50 }, true]]) { const s = mk(['bandit'], { notes, known }), f = FT.unit(s, 'f0'); f.plan = { k: 'call', say: 'x', call: ['goblin', 'raccoon'], i: 3 }; f.at = s.t; s.turn = 'f0'; FT.foeTurn(s); const h = s.units.filter((u) => u.helper); ok(h.length === 2 && h.every((u) => !!u.seen === want), `helpers are read by the same rule ${notes} ${JSON.stringify(h.map((u) => u.seen))}`) } }
  { const take = (ripo) => { const s = mk(['wolf'], { seed: 1 }), k = FT.unit(s, 'knight'); k.cover = 'mage'; k.ripo = ripo; return foeGo(s, FT.unit(s, 'f0'), { k: 'hit', m: 1, t: 'p', to: 'mage' }).find((e) => e.e === 'hurt').n }; ok(take(true) === take(false), 'covering and countering do not add up') }
  { const [s, f] = solo('mushroom_p'); f.hp = 1; f.st = 'burn'; ok(has(foeGo(s, f, { k: 'hit', m: 1, t: 'p', to: 'mage' }), 'spore'), 'it bursts when fire fells it too'); const [z, g] = solo('raccoon'); z.mana = 1; g.loot = 2; g.hp = 1; g.st = 'burn'; foeGo(z, g, { k: 'hit', m: 1, t: 'p', to: 'mage' }); ok(z.mana >= 3, 'and what it hid comes back') }
  { const s = mk(['wolf']); for (const u of FT.alive(s, 'us')) u.hp = 0; ok(!FT.aimOf(s, FT.unit(s, 'f0')).length, 'nobody left to aim at') }
  // all four
  { const s = mk(['bat', 'deer']), [a, b] = [FT.unit(s, 'f0'), FT.unit(s, 'f1')]; b.open = true; b.sh = 0; a.sh = 1; turn(s, 'ranger'); FT.act(s, 'shot', 'f0'); ok(s.relay?.fin && !s.relay.only, 'two open: all four may strike'); const hp = b.hp, ev = FT.pass(s, 'fin'); ok(has(ev, 'finish') && b.hp < hp && s.fin, 'and they do'); ok(ev.filter((e) => e.e === 'hit' && e.to === 'f1').length === 4 || b.hp === 0, 'every one of them'); a.hp = a.max; b.hp = b.max; a.open = false; b.open = true; a.sh = 1; if (!s.end) { turn(s, 'ranger'); FT.act(s, 'shot', 'f0'); ok(!s.relay?.fin, 'once a fight') } }
  { const s = mk(['bat', 'deer']); FT.unit(s, 'f0').sh = 1; turn(s, 'ranger', 3); FT.act(s, 'shot', 'f0'); const m = s.mana; ok(s.relay && FT.pass(s, 'fin') === null && s.relay && FT.pass(s, 'keep') && s.mana === m + FT.KEEP, 'the chance can be kept as mana, a finish needs two') }
}
{ let same = 0, seen = 0; for (const seed of [5, 13, 59, 81]) { const s = FT.begin({ power: land, party: team, foes: ['wolf', 'wolf'], seed, notes: true }); for (let i = 0; i < 40 && !s.end; i++) { const was = Object.fromEntries(FT.alive(s, 'foe').map((u) => [u.id, u.after])); if (s.relay) { FT.pass(s, FT.alive(s, 'us').find((u) => u.id !== s.relay.from).id); continue } const u = FT.unit(s, s.turn); if (u.side === 'foe') { FT.foeTurn(s); if (u.hp > 0 && u.plan && !u.halt) { seen++; same += u.plan.i === was[u.id] } } else B.press(s, B.greedy(s)) } } ok(seen > 2 && same / seen > 0.7, `the notebook tells the truth: ${same}/${seen}`) }

/* ---------- what a win pays ---------- */
const emptyF = () => ({ ...F.emptyFarm(), bag: {} }), ctx = { power: land * 3, skills: {}, joined: ['healer', 'mage'], hard: 0, traces: {}, mana: 0, fx: {}, today: '2026-12-30' }, t0 = Date.parse('2026-12-30T05:00:00Z'), W = '2026-12-28'
/* The announced answer is playable at level one. A stopped mate cannot carry the other half of a joint move. */
{
  for (const [id, sig] of Object.entries(M.SIGN)) {
    // Total cost in hits, excluding a regular turn spent on the follow-up.
    const extra = sig.poison || sig.scald || sig.drain || ['mend', 'link', 'call'].includes(sig.k)
    const value = sig.k === 'bomb' ? sig.x : sig.next ? sig.m + sig.next.m * (sig.k === 'gather' ? 2 : 1) - 1 : sig.m * (sig.n || 1) + (extra ? 0.35 : 0)
    ok(sig.all ? value >= 1.6 && value <= 1.9 : value >= 1.4 && value <= 1.6, id + ' signature cost')
    const s = FT.begin({ power: land * 100, party: team.map((q) => ({ ...q, lv: 1 })), foes: [id], seed: 44, first: 'foe' })
    const f = FT.signOf(s), action = B.reader(s)
    ok(f && f.plan.need === sig.answer && M.ANSWER[f.plan.answer] && FT.unit(s, s.turn).side === 'us', id + ' gives a command before striking')
    const ev = B.press(s, action)
    ok(ev?.filter((x) => x.e === 'read').length === 1 && f.halt && s.right[id] === 1, id + ' answer ' + action)
  }
  for (const id of Object.keys(M.SIGN)) for (const who of FT.TEAM) {
    const s = FT.begin({ power: land, party: [{ id: who, lv: 1, pts: {} }], foes: [id], seed: 44, first: 'foe' })
    const f = FT.signOf(s), action = B.reader(s), ev = B.press(s, action), reward = ev?.find((x) => x.e === 'read')
    ok(reward && s.right[id] === 1 && reward.mana !== (f.exposed === FT.COUNTER), who + ' alone answers ' + id + ' with ' + action)
  }
  for (const [a, b, say] of M.PAIRS) for (const foes of [[a, b], [b, a]]) {
    const s = FT.begin({ power: land, party: team, foes, seed: 3, first: 'us' }), leader = FT.signOf(s), mate = FT.unit(s, leader.plan.pair)
    ok(leader.mon === a && mate.mon === b && leader.plan.say === say && !mate.plan.answer, 'shared sign ' + say)
    if (leader.plan.to && mate.plan.to) ok(leader.plan.to === mate.plan.to, 'joint aim ' + say)
    if (foes[0] === a) mate.halt = true; else mate.hp = 0
    s.turn = leader.id
    const ev = FT.foeTurn(s)
    ok(!ev.some((x) => x.say === say), 'the joint move is gone')
  }
  {
    const s = FT.begin({ power: land, party: team, foes: ['wolf', 'spider'], first: 'us', reads: { wolf: { a: 1, b: 1, c: 1 } } })
    const f = FT.signOf(s), hand = 'mage', at = FT.unit(s, hand).at
    ok(f.mon === 'spider', 'prefer the unfinished page')
    s.relay = { from: 'knight', foe: 'f0' }; FT.pass(s, hand)
    ok(f.plan.answer === 'defend' && FT.defend(s)?.some((e) => e.e === 'read') && FT.unit(s, hand).at === at, 'a relay can answer without spending the next turn')
  }
  {
    const s = FT.begin({ power: land, party: team, foes: ['rabbit', 'bee'], first: 'us' }), f = FT.signOf(s)
    const mate = FT.unit(s, f.plan.pair)
    mate.trap = true; mate.sh = 1; mate.hp = mate.max = 1e9; s.turn = mate.id
    const ev = FT.foeTurn(s)
    ok(f.halt && !FT.signOf(s) && ev.filter((q) => q.e === 'read').length === 1, 'a trap stops the joint move as the mate begins its turn')
  }
  const s = FT.begin({ power: land, party: team, foes: ['rabbit', 'bee'], first: 'us' }), f = FT.signOf(s)
  for (const u of s.units) u.hp = u.max = 1e9
  const moves = []
  for (let i = 0; i < 7; i++) { f.at = s.t; s.turn = f.id; moves.push(!!f.plan.sig); FT.foeTurn(s) }
  ok(moves.join() === 'true,false,false,true,false,false,true', 'two own actions between signatures')
  for (const id of ['pixie', 'monkey', 'goblin', 'raccoon']) {
    const s = FT.begin({ power: land, party: team, foes: [id] }), f = FT.signOf(s)
    s.turn = f.id; s.mana = 0
    const ev = FT.foeTurn(s)
    ok(ev.some((x) => x.e === 'foe' && x.k === 'hit') && ev.some((x) => x.e === 'hurt') && !f.bagged && !f.ape, id + ' falls back when empty')
  }
  for (const [id, sig] of Object.entries(M.SIGN)) if (sig.next) {
    const s = FT.begin({ power: land, party: team, foes: [id], first: 'us' }), f = FT.signOf(s), to = f.plan.to
    for (const u of s.units) u.hp = u.max = 1e9
    s.turn = f.id; FT.foeTurn(s)
    ok(f.plan.say === sig.next.say && f.plan.to === to && !f.plan.sig, id + ' keeps the promised move and target')
  }
  const f0 = emptyF(), found = (f, k, n) => FI.win(f, { key: 'f1:' + k, id: 'w:f1:' + k + ':0' }, [{ id: 'wolf' }], ctx, { right: { wolf: n }, now: t0 }).farm
  const a = found(f0, 'a', 2), b = found(f0, 'b', 1), joint = GM.mergeGame3({ farm: f0 }, { data: { farm: a }, rev: 1 }, { data: { farm: b }, rev: 2 }).data.farm
  const old = structuredClone(joint); delete old.walk.reads
  const preserved = GM.mergeGame3({ farm: joint }, { data: { farm: joint }, rev: 3 }, { data: { farm: old }, rev: 4 }).data.farm
  ok(Object.keys(preserved.walk.reads.wolf).length === M.STAMP, 'older client cannot erase the stamp')
  ok(Object.keys(joint.walk.reads.wolf).length === M.STAMP && Object.keys(found(joint, 'c', 1).walk.reads.wolf).length === M.STAMP, 'the third answer stamps the page once')
}
/* Real spawns, same seeds for every choice. Times estimate a prompt press at double speed, including the unscaled beat. */
{
  const lv = { meadow: 6, forest: 12, mine: 16, swamp: 20, desert: 25, snow: 30, volcano: 36, shadow: 46 }, stats = {}
  const seen = new Set(), pairs = new Set()
  const sample = (name, options, bot = name) => {
    const s = FT.begin({ ...options, plain: name === 'plain' }), r = B.play(s, B[bot]), list = stats[name] ??= []
    ok(s.end && r.n < 500, 'fight ends with ' + options.foes)
    list.push({ win: +r.win, hp: s.units.filter((u) => u.side === 'us').reduce((a, u) => a + u.hp / u.max, 0) / 4, turns: r.acts, seconds: r.acts * 0.8 + (r.n - r.acts) * 0.72, right: Object.values(s.right).reduce((a, b) => a + b, 0) })
  }
  for (const [l, level] of Object.entries(lv)) {
    const party = FT.TEAM.map((id) => ({ id, lv: level, pts: {} })), base = P.monPower(D.normalsOf(D.MAP_BY_ID[l])[0])
    const packs = L.mapsOf(l).flatMap((m) => L.MAPS[m].packs.map(([id]) => [m, id]))
    for (let i = 0; i < 30; i++) for (const [j, [map, id]] of packs.entries()) {
      const opts = { party, power: base * FI.EVEN.pack, foes: L.packOf(map, id, i), seed: (i * 99 + j * 11) * 7919 + 13 }
      const lead = FT.signOf(FT.begin(opts))
      seen.add(lead.mon); if (lead.plan.pair) pairs.add(lead.plan.say)
      if (i >= 2) continue
      for (const bot of ['basic', 'careful', 'reader', 'plain']) sample(bot, opts, bot === 'plain' ? 'basic' : bot)
    }
    for (let i = 0; i < 24; i++) for (const kind of ['elite', 'boss']) {
      const opts = { party, power: base * FI.EVEN[kind], foes: [(kind === 'boss' ? D.bossOf : D.eliteOf)(D.MAP_BY_ID[l]).id], seed: i * 7919 + 13 }
      if (kind === 'boss') sample('boss', opts, 'careful')
      for (const bot of ['safe', 'fast']) sample(bot, opts)
    }
  }
  const avg = (k, prop) => 100 * stats[k].reduce((n, x) => n + x[prop], 0) / stats[k].length
  const med = (k, prop) => stats[k].map((x) => x[prop]).sort((a, b) => a - b)[stats[k].length >> 1]
  const basic = avg('basic', 'hp'), care = avg('careful', 'hp'), win = avg('careful', 'win'), boss = avg('boss', 'win'), plain = avg('plain', 'hp'), edge = avg('safe', 'win') - avg('fast', 'win'), seconds = med('careful', 'seconds')
  for (const id of Object.keys(M.SIGN)) ok(seen.has(id), id + ' stamp can be earned in real packs')
  for (const [, , say] of M.PAIRS) ok(pairs.has(say), say + ' appears in real packs')
  console.log('even, %', { basic, care, win, plain, boss, edge, seconds, turns: med('careful', 'turns'), basicTurns: med('basic', 'turns'), reader: avg('reader', 'hp') })
  ok(basic >= 38 && basic <= 50 && care >= 68 && care <= 82 && Math.abs(win - 96.7) < 3, 'pack survival and HP')
  ok(plain > basic + 2 && avg('reader', 'hp') > care && avg('reader', 'right') > avg('basic', 'right'), 'ignoring the signs costs HP')
  ok(boss >= 83 && boss <= 94 && edge >= 3 && edge <= 15, 'careful bosses and choosing the safer part first')
  ok(seconds >= 15 && seconds <= 25 && med('careful', 'turns') <= 18 && med('basic', 'turns') <= 23, 'the field stays quick')
}
{ const P0 = await X('walk/parts.js')
  ok(P0.FX['scarecrow:pitch'] === 'คราดหักแล้ว หุ่นจะใช้ท่าฟางบาดใส่คนเดียวแทนการซัดตะปูใส่ทั้งทีม', 'pitchfork explains the change from the whole team to one target')
  const { PartPic } = await v.ssrLoadModule('/src/components/walk/PartPic.jsx')
  const tiles = new Set(Object.keys(P0.PIECES).map((id) => PartPic({ id })?.props.style.background))
  const sheet = readFileSync('public/sprites/wk_parts.png')
  ok(tiles.size === 32 && !tiles.has(undefined) && sheet.readUInt32BE(16) === 128 && sheet.readUInt32BE(20) === 256, 'one 32px inventory icon per part')
  for (const [fx, part] of Object.entries(P0.PIECES)) {
    const id = part.mon, s = FT.begin({ power: land, party: team, foes: [id], seed: 42, first: 'us' }), f = FT.unit(s, 'f0'), p = f.parts.find((q) => q.fx === fx)
    f.slip = false; f.sh = 100; f.hp = f.max = 1e9; f.plan = { ...M.movesOf(id)[part.moves[0]], i: part.moves[0] }
    FT.aimAt(s, f.id, p.id); p.hp = p.max = 1e8
    const hit = () => FT.act(s, FT.BASE[s.turn], f.id), at = f.at, e = hit(), n = e.find((z) => z.e === 'hit').n
    ok(P0.lit(f, p) && Math.abs(p.max - p.hp - n * 1.5 / 0.65) <= 2, fx + ' takes the announced bonus')
    p.hp = 1; const before = s.mana, ev = hit()
    ok(ev.some((z) => z.e === 'snap' && z.timed) && f.halt && f.exposed === 1.3 && f.at > at && s.mana === before + (p.id === 'crown' ? 3 : 2), fx + ' interruption and mana')
    if (s.relay) FT.pass(s, 'keep')
    const k = FT.BASE[s.turn], h = FT.hint(s, k, f.id).n; hit(); ok(!f.exposed && h > 0, fx + ' one opening')
    for (const i of part.moves) { const m = { ...M.movesOf(id)[i], i }, weak = P0.weaker(f, m); ok(m.k && weak.say !== m.say && (m.w !== 99 || weak.once && weak.i === i && (weak.k === m.k || id === 'king_slime')), fx + ' changes ' + m.say) }
    if (id === 'king_slime' && p.id === 'crown') {
      f.hp = f.max * 0.5; f.halt = false; FT.plan(s, f); s.turn = f.id; FT.foeTurn(s)
      ok(FT.alive(s, 'foe').filter((q) => q.helper && !q.shMax && !q.sh).length === 2, 'unshielded little slimes')
    }
  }
  { // Both parts fall before the first free turn. The call still comes first.
    const s = FT.begin({ power: land, party: team, foes: ['scarecrow'], first: 'us' }), f = FT.unit(s, 'f0')
    f.sh = 100; f.max = f.hp = 1e9
    for (const p of f.parts) {
      p.hp = 1; FT.aimAt(s, f.id, p.id); FT.act(s, FT.BASE[s.turn], f.id)
      const i = P0.PIECES[p.fx].moves[0], weak = P0.weaker(f, { ...M.movesOf(f.mon)[i], i })
      ok(weak.k === 'hit' && !weak.all, p.id + ' becomes a single slash')
    }
    f.hp = f.max * 0.4; f.halt = false; FT.plan(s, f); s.turn = f.id; FT.foeTurn(s)
    ok(FT.alive(s, 'foe').filter((q) => q.mon === 'crow').length === 2, 'the crows still come')
    for (const p of f.parts) {
      ok(f.plan.say === P0.PIECES[p.fx].say, 'promised blow after ' + p.id)
      s.turn = f.id; FT.foeTurn(s)
    }
  }
  {
    const s = FT.begin({ power: land, party: team, foes: ['iron_golem'], first: 'us' }), f = FT.unit(s, 'f0'), at = f.at
    f.max = f.hp = 1e9; f.sh = 100; f.parts[1].hp = 1; f.plan = { ...M.movesOf(f.mon)[0], i: 0, to: s.turn }
    FT.aimAt(s, f.id, 'plate'); FT.act(s, FT.BASE[s.turn], f.id)
    ok(f.open && s.relay && f.at === at && !f.halt, 'breaking a plate off beat opens the relay without a push')
  }
  { // Breaking skin off the beat leaves the announced move and turn time alone.
    const s = FT.begin({ power: land, party: team, foes: ['king_slime'], first: 'us' }), f = FT.unit(s, 'f0'), u = FT.unit(s, s.turn)
    f.sh = 100; f.hp = f.max = 1e9; f.parts[1].hp = 1; f.plan = { ...M.movesOf(f.mon)[0], i: 0, to: u.id }
    const at = f.at, k = FT.BASE[u.id], blow = () => FT.act(s, k, f.id)
    FT.aimAt(s, f.id, 'jelly'); const ev = blow()
    ok(ev.some((q) => q.e === 'snap' && !q.timed) && !f.halt && !f.exposed && f.at === at, 'untimed break earns no interruption, push or opening')
    for (const scale of [1.25, 1.25, 1.25, 1.05, 1.05]) {
      s.turn = u.id
      const damage = (o) => FT.reckon(s, u, o, FT.SKILLS[k])
      ok(Math.abs(damage(f) / damage({ ...f, peel: null }) - scale) < 1e-6, 'jelly skin body bonus ' + scale)
      blow()
    }
  }
  { // The same riddle returns after one interruption, with the same place in the phase order.
    const s = FT.begin({ power: land, party: team, foes: ['sphinx'], first: 'us' }), f = FT.unit(s, 'f0')
    f.sh = 100; f.max = 1e9; f.hp = 6e8; f.parts[0].hp = 1
    FT.plan(s, f); FT.aimAt(s, f.id, 'claw')
    const i = f.plan.i, damage = f.plan.m
    FT.act(s, FT.BASE[s.turn], f.id); s.turn = f.id; FT.foeTurn(s)
    ok(f.firm && f.plan.k === 'signal' && f.plan.i === i && f.plan.m === damage / 2 && !s.trial, 'riddle comes back weaker')
    s.turn = f.id; FT.foeTurn(s)
    ok(s.trial?.left === 5 && f.did.includes(i) && !f.firm, 'repeated riddle has five commands')
  }
  const f = emptyF(), enc = { id: 'w:m3:boss:0', key: 'm3:boss' }, win = (key) => FI.win(f, enc, [{ id: 'king_slime' }], ctx, { keeps: [key], now: t0 }).farm
  const join = (b, l, r) => GM.mergeGame3({ farm: b }, { data: { farm: l }, rev: 2 }, { data: { farm: r }, rev: 1 }).data.farm
  const a = win('king_slime:crown'), b = win('king_slime:jelly'), both = join(f, a, b), old = structuredClone(both); delete old.walk.keeps
  ok(Object.keys(both.walk.keeps).length === 2 && Object.keys(join(both, both, old).walk.keeps).length === 2 && both.kills.meadow === a.kills.meadow, 'two keepsakes even on one pack, one payment, older client')
  const intact = FI.win(f, enc, [{ id: 'king_slime' }], ctx, { now: t0 }).farm
  const later = FI.win(intact, { ...enc, id: 'w:m3:boss:1' }, [{ id: 'king_slime' }], ctx, { keeps: ['king_slime:crown'], now: FI.backAt(intact.walk.sp[enc.key], enc.key, 'boss') }).farm
  for (const merged of [join(f, a, later), join(f, later, a)]) {
    ok(merged.walk.keeps['king_slime:crown'] === 1 && merged.kills.meadow === later.kills.meadow && merged.huntXp.total === later.huntXp.total, 'different spawns pay both wins but keep only one crown')
    ok(join(a, merged, a).walk.keeps['king_slime:crown'] === 1, 'the crown remains unique on the next sync')
  }
}
{ const f = emptyF(), l = FI.standing(f, 'f1', t0), e = l.find((x) => x.mons.length === 2), r = FI.win(f, e, e.mons.map((id) => ({ id })), ctx, { now: t0 }); ok(r && r.farm.kills.forest === 2, 'every monster of a pack is a kill'); ok(FI.win(r.farm, e, [{ id: 'wolf' }], ctx, { now: t0 }) === null, 'the same pack pays once')
  ok(!FI.standing(r.farm, 'f1', t0 + 20 * 6e4).some((x) => x.key === e.key) && FI.standing(r.farm, 'f1', t0 + 36 * 6e4).some((x) => x.key === e.key && x.id !== e.id), 'it comes back after 25 to 35 minutes with a new number') }
{ const tally = (hand) => { seeded(11); const f = emptyF(), out = {}; f.kills = { forest: 0 }; for (let i = 0; i < 30000; i++) { const l = F.handWin(f, D.MON_BY_ID[i % 3 ? 'wolf' : 'deer'], { ...ctx, ...(hand ? {} : {}) }, {}); for (const [k, q] of Object.entries(l.drops || {})) out[k] = (out[k] || 0) + q } return out }, a = tally(true), keys = Object.keys(a); ok(!keys.some((k) => /shard|gold/i.test(k)) && !a.gshard, `no gold shards by hand: ${keys}`); ok(a.wood > 0 || a.herb > 0, 'the ordinary things of the land') }
{ ok(FI.stepOf(0) === 0.5 && FI.stepOf(59) === 0.5 && FI.stepOf(60) === 0.25 && FI.stepOf(149) === 0.25 && FI.stepOf(150) === 0.1 && FI.stepOf(9999) === 0.1, 'EXP steps 50, 25, 10%')
  let f = emptyF(), xp = [], now = t0; for (let i = 0; i < 260; i++) { const r = FI.win(f, { key: 'f1:a', id: `x${i}` }, [{ id: 'wolf' }], ctx, { now }); f = r.farm; xp.push(r.xp) } const s = (a, b) => xp.slice(a, b).reduce((x, y) => x + y, 0) / (b - a), full = F.huntXpOf(D.MON_BY_ID.wolf); ok(Math.abs(s(0, 60) / full - 0.5) < 0.05 && Math.abs(s(60, 150) / full - 0.25) < 0.04 && Math.abs(s(150, 260) / full - 0.1) < 0.04, `EXP by hand ${s(0, 60) / full} ${s(60, 150) / full} ${s(150, 260) / full}`); ok(f.walk.day.n === 260, 'kills of the day are counted'); ok(Object.keys(f.walk.rc).length <= R.KEEP, 'the receipts stay few') }

/* ---------- crafts ---------- */
const rich = () => { const b = {}; for (const m of Object.keys(D.MATS)) b[m] = 400; for (const l of Object.keys(D.MAP_BY_ID)) for (const m of D.MAP_BY_ID[l].mons || []) b[`t:${m.id}`] = 200; return { ...emptyF(), bag: b } }
for (const [id, c] of Object.entries(C.CRAFTS)) {
  if (c.npc === 'kitchen') { ok(C.craft(rich(), id, 'k', 5) === null, `${id} comes from his kitchen, no maker gives it away`); continue }
  ok(C.MAKERS.includes(c.npc) && L.FOLK[c.npc] && !L.FOLK[c.npc].hired, `${id}: its maker always lives in the town`); ok(Object.keys(c.need).every((k) => /:/.test(k) ? ['N', 'E', 'B'].includes(k.split(':')[1]) : D.MATS[k]), `${id}: known things`)
  const lost = C.lossOf(id); ok(Object.keys(lost).every((k) => N.COMMON(k) && lost[k] <= Math.ceil(c.need[k] / 2)), `${id}: a miss eats at most half, common things only`)
  let f = rich(), tries = 0; while (tries < 9) { tries++; const r = C.craft(f, id, `t${tries}`, 5, () => 0.9999); ok(r, `${id} can be tried`); f = r.farm; if (r.ok) break } ok(tries <= 4 && f.walk.kit[id] === 1, `${id}: made at the latest with the fourth try (${tries})`); ok((f.fiat || 0) === 0 && !Object.keys(f.bag).some((k) => k === id), `${id} is no thing of the bag that could be sold`)
}
ok(C.craft(rich(), 'plate', 'a', 0) === null && C.craft(emptyF(), 'mist', 'a', 5) === null, 'a closed recipe or an empty bag makes nothing')
{ const p = C.chance({}, 'arch', 0); ok(p === 60 && C.chance({ miss: { arch: 1 } }, 'arch', 0) === 75 && C.chance({}, 'arch', 5) === 70, 'chance: +15 after a miss, +2 a heart') }
{ const f = C.useIdle({ ...rich(), walk: { kit: { banner: 2 } } }, 'banner', 'u1', t0), g = C.useIdle(f, 'banner', 'u2', t0); ok(g.walk.idle.to === t0 + 6 * 864e5 && g.walk.kit.banner === 0, 'a second banner makes it longer, not stronger'); ok(C.walkRaw(g, t0 + 5 * 864e5).power === 3 && !C.walkRaw(g, t0 + 7 * 864e5).power, 'and it ends'); ok((S.econFx({ ...g }).econPower || 0) <= S.econFx({ ...g, walk: { idle: { id: 'banner', to: Date.now() + 9e9 } } }).econPower, 'it goes through the one ceiling of the economy') }

{ const T = await X('town.js'); ok(/^\d{4}-\d\d-\d\d$/.test(T.weekKey()) && /^\d{4}-\d\d-\d\d$/.test(W), `these tests name weeks as the app does: ${T.weekKey()} ${W}`) }
/* ---------- quests ---------- */
for (const q of Q.QUESTS) { ok(L.FOLK[q.npc] && !L.FOLK[q.npc].hired, `${q.id}: giver lives in the town`); ok(!('fiat' in q.get) && !('gold' in q.get) && q.get.shards <= 8, `${q.id}: no money`); ok(Object.keys(q.get.kit || {}).every((k) => C.CRAFTS[k]), `${q.id}: known gifts`); ok(!q.need1 || Q.Q_BY_ID[q.need1], `${q.id}: known way`) }
{ const fd = L.CHAIN.flatMap((k) => [...(L.MAPS[k].seeds || []).map((s) => s[0]), ...(L.MAPS[k].sights || []).map((s) => s[0])]); for (const q of Q.QUESTS) for (const k of q.keys || []) ok(fd.includes(k), `${q.id}: ${k} lies somewhere`); for (const k of L.CHAIN) for (const c of L.MAPS[k].chests || []) ok(FI.CHESTS[c[0]], `chest ${c[0]}`) }
{ const f = rich(), h = Q.hand(f, 'sm1', W); ok(h.walk.open.g_bridge && h.hearts.npc_smith === 1 && h.eq.shards === (f.eq?.shards || 0) + 3 && h.bag.wood === 388, 'the bridge is repaired and paid'); ok(Q.hand(h, 'sm1', W) === null, 'once'); const r1 = Q.hand(f, 'ta1', W), r2 = Q.hand(r1, 'ta1', W); ok(r2 && r2.bag.hide === 388, 'repeatable ones repeat'); ok(Q.hand(emptyF(), 'ta1', W) === null, 'not without the things') }
{ let f = rich(), k = 0; for (const m of Object.keys(f.bag)) f.bag[m] = 9999; while (k < 80) { const g = Q.gift(f, k % 2 ? 'forest' : 'mine'); if (!g) break; f = g; k++ } ok(k === Q.WORKS.at(-1).at && Q.worksStage(f) === Q.WORKS.length, `the works end after ${k}`) }
{ const q = Q.tidy({ 'patrol@2026-12-21': 3, 'patrol@2026-12-28': 2, 'd:sm1': 1 }, W); ok(!q['patrol@2026-12-21'] && q['patrol@2026-12-28'] === 2 && q['d:sm1'], 'old weeks go, lasting things stay') }

/* ---------- two devices apart (found by the review of 30 Dec 2026) ---------- */
{ const both = (b, l, r) => GM.mergeGame3(b, { data: l, rev: 2 }, { data: r, rev: 3 }).data, doc = (f, fiat = 0) => ({ fiat, econLog: [], farm: f }), w0 = (f, k = {}) => ({ ...f, walk: { ...FI.walkOf(f), rc: {}, ...k } }), ent = (key, id = `w:${key}:0`) => ({ key, id })
  // the step of EXP is counted once for both, and the sums agree
  { const b = w0(emptyF(), { day: { d: '2026-12-30', n: 59 } }), k = (key, t) => FI.win(b, ent(key), [{ id: 'treant' }], ctx, { now: t0 + t, even: true }).farm, one = FI.win(k('f1:f', 0), ent('f2:h'), [{ id: 'treant' }], ctx, { now: t0 + 9, even: true }).farm, m = both(doc(b), doc(k('f1:f', 0)), doc(k('f2:h', 9))).farm
    ok(m.walk.day.n === 61 && m.mxp.knight === one.mxp.knight && Math.abs(m.walk.xr - one.walk.xr) < 1e-3 && m.huntXp.total === one.huntXp.total && m.huntXp.day === one.huntXp.day, `EXP of two devices ${m.mxp.knight}+${m.walk.xr} = one device ${one.mxp.knight}+${one.walk.xr}`) }
  // pieces sold at once: paid once, nothing left to pay again; the same pack gives the same on both
  { let seen = 0; const b = w0({ ...emptyF(), eq: { bag: [], worn: {}, shards: 0, museum: {}, auto: { 0: 'sell', 1: 'sell', 2: 'sell', 3: 'sell', 4: 'sell' }, pend: 0 } }); for (let i = 0; i < 400; i++) { const e = ent('f3:boss', `w:f3:boss:${i}`), q = (t) => FI.win(b, e, [{ id: 'ent' }], ctx, { now: t0 + t }), l = q(0), r = q(50); if (JSON.stringify(l.loot) !== JSON.stringify(r.loot)) { ok(false, 'the same pack gives the same'); break } if (!l.fiat) continue; seen++; const m = both(doc(b), doc(l.farm, l.fiat), doc(r.farm, r.fiat)), o = FI.win(b, ent('f3:boss', `w:f3:other:${i}`), [{ id: 'ent' }], ctx, { now: t0 + 60 }), m2 = both(doc(b), doc(l.farm, l.fiat), doc(o.farm, o.fiat)); if (m.fiat !== l.fiat || m2.fiat !== l.fiat + o.fiat || m.farm.eq.pend || m2.farm.eq.pend) { ok(false, `sold pieces ${l.fiat} ${o.fiat} → ${m.fiat} ${m2.fiat}`); break } } ok(seen > 5, `sold pieces were seen (${seen})`) }
  { let seen = 0; const b = w0({ ...emptyF(), eq: { bag: [], worn: {}, shards: 0, museum: {}, auto: {}, pend: 0 } }); for (let i = 0; i < 200; i++) { const e = ent('f3:boss', `w:f3:boss:${i}`), q = (t) => FI.win(b, e, [{ id: 'ent' }], ctx, { now: t0 + t }).farm, l = q(0); if (!l.eq.bag.length) continue; seen++; const m = both(doc(b), doc(l), doc(q(5))).farm; if (m.eq.bag.length !== l.eq.bag.length) { ok(false, `one pack, one piece: ${m.eq.bag.length}`); break } } ok(seen > 5, `pieces were seen (${seen})`) }
  // an undone hand-in can be tried again
  { const b = w0({ ...emptyF(), bag: { herb: 8, fruit: 6, 't:wolf': 8 } }), l = Q.hand(b, 'fa1', W, t0), r = Q.hand(b, 'al1', W, t0 + 5), m = both(doc(b), doc(l), doc(r)).farm; ok(!m.bag.herb && !m.walk.q['n:al1'], 'things for one hand-in only: the later one is undone'); const again = Q.hand({ ...m, bag: { herb: 8, 't:wolf': 8 } }, 'al1', W, t0 + 99); ok(again && again.walk.q['n:al1'] === 1, 'and can be handed in again') }
  // a quest for something counted that he handed in stays his, in whatever way the copies meet; one hand-in is never paid twice
  { const wk = W, key = `d:gu7@${wk}`, bb = w0({ ...emptyF(), eq: { bag: [], worn: {}, shards: 0, museum: {}, auto: {} } }, { q: { [`glow@${wk}`]: 2 } }), mk = (loot) => Q.marksOf(wk, { won: loot }), third = (f, pack, t) => FI.win(f, ent(pack), [{ id: 'wolf', glow: true }], ctx, { now: t0 + t, marks: mk }).farm, paidOnce = (m, say) => ok(m.walk.q[key] === 1 && m.eq.shards === 6 && m.walk.kit.lure === 1 && m.walk.kit.tonic === 1 && m.hearts.npc_guild === 1, `${say}: ${m.walk.q[key]} times, ${m.eq.shards} shards, ${JSON.stringify(m.walk.kit)}`), two = (b, x, y, say) => { for (const [p, q] of [[x, y], [y, x]]) paidOnce(both(doc(b), doc(p), doc(q)).farm, say) }, many = (f, n, t) => { let o = f; const g0 = f.walk.sp['f3:a']?.g || 0; for (let i = g0; i < g0 + n; i++) o = FI.win(o, ent('f3:a', `w:f3:a:${i}`), [{ id: 'deer' }], ctx, { now: t0 + t + i * 1000 }).farm; return o }
    const day = FI.win(bb, ent('f1:a'), [{ id: 'wolf' }], ctx, { now: t0, marks: mk }).farm, night = Q.hand(third(bb, 'f1:a', 50), 'gu7', wk, t0 + 90); two(bb, day, night, 'the win counts for the other copy, the reward stays')
    two(bb, Q.hand(third(bb, 'f1:a', 50), 'gu7', wk, t0 + 90), Q.hand(third(bb, 'f2:a', 60), 'gu7', wk, t0 + 99), 'both devices finish the week')
    // an undone hand-in, forgotten by one copy after a long day
    { const u = { ...bb, walk: { ...bb.walk, rc: { [`q:gu7:${wk}`]: { t: t0 - 9, add: {}, no: 1 } } } }, a = Q.hand(third(many(u, 262, 1000), 'f1:a', 4e6), 'gu7', wk, t0 + 5e6), b = Q.hand(third(u, 'f2:a', 60), 'gu7', wk, t0 + 6e6); ok(a.walk.rc[`q:gu7:${wk}`] && b.walk.rc[`q:gu7:${wk}x`], 'two numbers for one hand-in'); two(u, a, b, 'a second number is no second reward'); const m = both(doc(u), doc(a), doc(b)), again = both(m, m, { ...m, farm: many(m.farm, 3, 7e6) }).farm; paidOnce(again, 'nor later') }
    // over a week: one copy has tidied and forgotten, the other comes home with its own hand-in
    { const a0 = Q.hand(third(bb, 'f1:a', 50), 'gu7', wk, t0 + 90), next = '2027-01-04', a = many({ ...a0, walk: { ...a0.walk, q: Q.tidy(a0.walk.q, next) } }, 262, 7e8), b = Q.hand(third(bb, 'f2:a', 60), 'gu7', wk, t0 + 99); ok(!a.walk.q[`glow@${wk}`] && a.walk.q[key] === 1, 'the counter is gone, the hand-in is remembered'); two(bb, a, b, 'the next week') }
    { const full = w0({ ...emptyF(), eq: { bag: [], worn: {}, shards: 0, museum: {}, auto: {} } }, { q: { [`glow@${wk}`]: 3 } }), a = Q.hand(full, 'gu7', wk, t0 + 90), b = { ...full, walk: { ...full.walk, q: Q.tidy(full.walk.q, '2027-01-04') } }; two(full, a, b, 'an honest reward outlives the tidying of the other copy') }
    // forty weeks later, the receipts of the quests forgotten as well
    { R.limit.quests = 6; R.limit.keep = 4; R.limit.weekly = 6; let a = Q.hand(third(bb, 'f1:a', 50), 'gu7', wk, t0 + 90); const b = Q.hand(third(bb, 'f2:a', 60), 'gu7', wk, t0 + 99); for (let i = 1; i < 41; i++) { const w9 = new Date(Date.UTC(2027, 0, 4 + i * 7)).toISOString().slice(0, 10); a = Q.hand({ ...a, walk: { ...a.walk, q: { ...Q.tidy(a.walk.q, w9), [`glow@${w9}`]: 3 } } }, 'gu7', w9, t0 + i * 6e8) } R.limit.quests = 400; R.limit.weekly = 120; R.limit.keep = R.KEEP; ok(!a.walk.rc[`q:gu7:${wk}`] && a.eq.shards === 41 * 6, 'its receipt is gone'); for (const [p, q] of [[a, b], [b, a]]) { const m = both(doc(bb), doc(p), doc(q)).farm; ok(m.eq.shards === 41 * 6 && m.walk.kit.lure === 41 && m.walk.q[key] === 1, `forty weeks away and still paid once: ${m.eq.shards}`) } }
    // the square is finished after fifty gifts, on two devices as well; a weekly reward outlives any number of small hand-ins
    { ok(R.limit.gifts === Q.WORKS.at(-1).at, 'the same end of the works'); const b0 = { ...rich(), bag: Object.fromEntries(Object.keys(rich().bag).map((k) => [k, 9999])) }, g0 = w0({ ...b0, eq: { bag: [], worn: {}, shards: 0, museum: {}, auto: {} } }, { q: { gifts: 49, [`glow@${wk}`]: 3, [`bosses@${wk}`]: 3 } }), a = Q.gift(g0, 'forest', t0 + 5), b = Q.gift(g0, 'meadow', t0 + 9); for (const [p, q] of [[a, b], [b, a]]) { const m = both(doc(g0), doc(p), doc(q)).farm; ok(Q.giftsOf(m) === 50 && m.eq.shards === 2 && m.bag[Object.keys(N.takeOf(Q.giftNeed('meadow'), g0.bag))[2].slice(4)] === 9999, `not one gift too many: ${Q.giftsOf(m)}`) }
      const lots = (f, id, n) => { let o = Q.hand(f, id, wk, t0 + 90); for (let i = 0; i < n; i++) o = Q.hand(o, 'fa1', wk, t0 + 1000 + i); return o }; R.limit.quests = 12; R.limit.keep = 5; const c = lots(g0, 'gu7', 20), d = lots(g0, 'gu6', 20); for (const [p, q] of [[c, d], [d, c]]) { const m = both(doc(g0), doc(p), doc(q)).farm; ok(m.hearts.npc_guild === 2 && m.walk.kit.tonic === 2 && m.eq.shards >= 14, `both weekly rewards stay: ${m.hearts.npc_guild} hearts, ${m.walk.kit.tonic} tonics`) } R.limit.quests = 400; R.limit.keep = R.KEEP }
    // two different ones, both long ago
    { const f2 = w0({ ...emptyF(), eq: { bag: [], worn: {}, shards: 0, museum: {}, auto: {} } }, { q: { [`glow@${wk}`]: 3, [`bosses@${wk}`]: 3 } }), a = many(Q.hand(f2, 'gu7', wk, t0 + 90), 262, 1e6), b = many({ ...Q.hand(f2, 'gu6', wk, t0 + 95), walk: { ...Q.hand(f2, 'gu6', wk, t0 + 95).walk, sp: { 'f3:a': { g: 500, t: 1 } } } }, 262, 1e6); for (const [p, q] of [[a, b], [b, a]]) { const m = both(doc(f2), doc(p), doc(q)).farm; ok(m.eq.shards === 14 && m.hearts.npc_guild === 2, `two quests on two devices, long days after: ${m.eq.shards} shards, ${m.hearts.npc_guild} hearts`) } }
    // gifts: one that cannot be paid any more is undone, the next one is free to be given, and nothing comes twice
    { const L2 = (l) => Object.fromEntries(D.MAP_BY_ID[l].mons.filter((m) => m.kind !== 'normal').map((m) => [`t:${m.id}`, 20])), bag = { wood: 90, herb: 90, fiber: 90, hide: 90, fruit: 90, [`t:${D.normalsOf(D.MAP_BY_ID.meadow)[0].id}`]: 6, [`t:${D.normalsOf(D.MAP_BY_ID.forest)[0].id}`]: 60, ...L2('meadow'), ...L2('forest') }, g0 = w0({ ...emptyF(), bag, eq: { bag: [], worn: {}, shards: 0, museum: {}, auto: {} } }), a = C.craft(g0, 'whistle', 'k1', 5, () => 0, t0).farm, b = Q.gift(Q.gift(g0, 'meadow', t0 + 9), 'forest', t0 + 10); ok(a && b, 'a whistle here, two gifts there'); for (const [p, q] of [[a, b], [b, a]]) { const m = both(doc(g0), doc(p), doc(q)).farm; ok(Q.giftsOf(m) === 1 && m.eq.shards === 2, `one gift left of two: ${Q.giftsOf(m)}`); const n = Q.gift(m, 'forest', t0 + 20); ok(n && Q.giftsOf(n) === 2 && n.eq.shards === 4, 'and the next can be given'); const z = both(doc(g0), doc(n), doc(q)).farm; ok(Q.giftsOf(z) === 2 && z.eq.shards === 4, `an old copy changes nothing: ${Q.giftsOf(z)} ${z.eq.shards}`) } } }
  // two banners on two devices are six days
  { const b = w0(emptyF(), { kit: { banner: 2 } }), m = both(doc(b), doc(C.useIdle(b, 'banner', 'a', t0)), doc(C.useIdle(b, 'banner', 'b', t0 + 1000))).farm; ok(!m.walk.kit.banner && m.walk.idle.to === t0 + 6 * 864e5, 'two banners, six days') }
  // sold on one, kept and worn on the other: the piece stays, the money goes
  { const e0 = { bag: [], worn: {}, shards: 0, museum: {}, pend: 0 }, sell = { 0: 'sell', 1: 'sell', 2: 'sell', 3: 'sell', 4: 'sell' }, bA = w0({ ...emptyF(), eq: { ...e0, auto: {} } }); let seen = 0; for (let i = 0; i < 300; i++) { const e = ent('f3:boss', `w:f3:boss:${i}`), A = FI.win({ ...bA, eq: { ...bA.eq, auto: sell } }, e, [{ id: 'ent' }], ctx, { now: t0 }), Z = FI.win(bA, e, [{ id: 'ent' }], ctx, { now: t0 + 5 }); if (!A.fiat || !Z.farm.eq.bag.length) continue; seen++; const u = Z.farm.eq.bag[0].u, z = { ...Z.farm, eq: { ...Z.farm.eq, worn: { healer: { weapon: u } } } }; for (const m of [both(doc(bA), doc(A.farm, A.fiat), doc(z)), both(doc(bA), doc(z), doc(A.farm, A.fiat))]) if (m.fiat !== 0 || m.farm.eq.bag.filter((q) => q.u === u).length !== 1) { ok(false, `piece and money: ${m.fiat} ${m.farm.eq.bag.length}`); i = 999 } } ok(seen > 0, `such a piece was seen (${seen})`) }
  // two of the same card from two packs
  { const b = w0(emptyF()), hit = []; for (const [k, m] of [['f1:e', 'wolf'], ['f2:e', 'wolf']]) for (let g = 0; g < 9000 && hit.filter((h) => h.key === k).length < 1; g++) { const e = ent(k, `w:${k}:${g}`), r = FI.win(b, e, [{ id: m }], ctx, { now: t0 }); if (r.farm.cards?.wolf) hit.push(e) } ok(hit.length === 2, 'cards were seen'); const [l, r] = hit.map((e, i) => FI.win(b, e, [{ id: 'wolf' }], ctx, { now: t0 + i }).farm), m = both(doc(b), doc(l), doc(r)).farm; ok(m.cards.wolf === 2, `two cards: ${m.cards.wolf}`); const same = both(doc(b), doc(l), doc(FI.win(b, hit[0], [{ id: 'wolf' }], ctx, { now: t0 + 9 }).farm)).farm; ok(same.cards.wolf === 1, 'the same pack brings one') }
  // a third device that still counts a hand-in undone meanwhile
  { const b = w0({ ...emptyF(), bag: { wood: 12, stone: 15, 't:wolf': 8 } }), z = Q.hand(b, 'sm1', W, t0 + 50), s1 = both(doc(b), doc(z), doc(b)), a = Q.hand(b, 'sm2', W, t0), s2 = both(doc(b), doc(a), s1), cc = FI.win(s1.farm, ent('f1:a'), [{ id: 'deer' }], ctx, { now: t0 + 90 }).farm, m = both(s1, { ...s1, farm: cc }, s2).farm; ok(!m.walk.open.g_bridge && m.hearts.npc_smith === 1 && m.kills.forest === 1, `undone stays undone: ${JSON.stringify([m.walk.open, m.hearts, m.kills])}`) }
  // more packs than receipts are kept
  { const b = w0(emptyF()); let f = b, kills = 0; for (let i = 0; i < 270; i++) { const ids = i % 2 ? ['wolf', 'deer'] : ['wolf']; kills += ids.length; f = FI.win(f, ent(`f1:${'abcdefghi'[i % 9]}`, `w:f1:${'abcdefghi'[i % 9]}:${Math.floor(i / 9)}`), ids.map((id) => ({ id })), ctx, { now: t0 + i * 1000 }).farm } const s1 = both(doc(b), doc(f), doc(b, 5)), cc = FI.win(b, ent('f1:a'), [{ id: 'wolf' }], ctx, { now: t0 + 5 }).farm, m = both(doc(b), doc(cc), s1).farm; ok(s1.farm.walk.day.n === kills && s1.farm.kills.forest === kills && s1.farm.mxp.knight === f.mxp.knight, `a long day: ${s1.farm.walk.day.n} of ${kills}`); ok(m.kills.forest === kills && m.walk.sp['f1:a'].g === 30 && m.walk.day.n === kills, `an old pack is not paid again: ${m.kills.forest} ${m.walk.sp['f1:a'].g}`) }
  // review 3: a long day on one device against two old packs on the other
  { const b = w0({ ...emptyF(), eq: { bag: [], worn: {}, shards: 0, museum: {}, auto: {}, pend: 0 } }); let f = b, z = b; const pk = (i) => { const key = `f${1 + (i % 3)}:${'abcdefgh'[Math.floor(i / 3) % 8]}`, g = Math.floor(i / 24); return [ent(key, `w:${key}:${g}`), i % 4 ? [{ id: 'wolf' }, { id: 'deer' }] : [{ id: 'treant' }]] }; for (let i = 0; i < 330; i++) f = FI.win(f, ...pk(i), ctx, { now: t0 + i * 1000 }).farm; let c = 0; for (let i = 0; i < 40 && c < 3; i += 7) { z = FI.win(z, ...pk(i), ctx, { now: t0 + i * 1000 + 300 }).farm; c++ } for (const m of [both(doc(b), doc(f), doc(z)).farm, both(doc(b), doc(z), doc(f)).farm]) ok(m.kills.forest === f.kills.forest && m.walk.day.n === f.walk.day.n && Math.abs(m.mxp.knight + m.walk.xr - f.mxp.knight - f.walk.xr) < 0.01 && m.huntXp.total === f.huntXp.total && m.eq.bag.length === f.eq.bag.length, `nothing lost beside a long day: ${JSON.stringify([[m.kills.forest, m.walk.day.n, m.mxp.knight, m.walk.xr, m.huntXp, m.eq.bag.length], [f.kills.forest, f.walk.day.n, f.mxp.knight, f.walk.xr, f.huntXp, f.eq.bag.length]])}`)
    // a hand-in whose receipt is no longer kept is not paid again
    const r1 = { ...b, bag: { wood: 60, stone: 60, herb: 60, fruit: 60, 't:wolf': 60, 't:bandit': 20, 't:ent': 20 } }, hand = (x, t) => ['sm1', 'sm2', 'fa1'].reduce((a, q) => Q.hand(a, q, W, t0 + t), Q.gift(FI.gather(FI.openChest(x, 'c1', t0 + t).farm, 'f1', 0, t0 + t).farm, 'forest', t0 + t)); let l = hand(r1, 0); const r = hand(r1, 50), one = l; for (let i = 0; i < 270; i++) l = R.settle(l, `u:${i}`, { add: {}, t: t0 + 1000 + i }); ok(l.walk.rc['q:sm1:0'] && !l.walk.rc['c:c1'], 'what is done once in a life keeps its receipt, a chest does not'); const twice = hand(r1, 0), more = Q.gift(['sm2', 'fa1'].reduce((a, q) => Q.hand(a, q, W, t0 + 50), twice), 'forest', t0 + 50), flat = (f) => JSON.stringify([f.bag, f.walk.kit, f.eq.shards, f.walk.q, f.hearts].map((o) => (o && typeof o === 'object' ? Object.entries(o).sort() : o)))
    for (const m of [both(doc(r1), doc(l), doc(r)).farm, both(doc(r1), doc(r), doc(l)).farm]) ok(flat(m) === flat(more), `the bridge, plant and chest once; what may be given often was given on both, paid with the things of both: ${JSON.stringify([m.walk.q, m.eq.shards, more.eq.shards])}`)
    // a fight still open for a pack that has come back twelve times since
    ok(FI.win(f, ent('f1:a'), [{ id: 'wolf' }], ctx, { now: t0 }) === null && FI.ranAway(f, ent('f1:a')) === null, 'an old open fight pays nothing') }
  // a card by chance here, the card for so many wins there
  { let pity = null; const b = w0({ ...emptyF(), dex: { wolf: 197 } }); let a = null; for (let g = 0; g < 9000 && !(a && pity); g++) { const e = ent('f1:e', `w:f1:e:${g}`), q = FI.win(b, e, [{ id: 'wolf' }], ctx, { now: t0 }); if (!a && q.farm.cards?.wolf) a = q.farm; const e2 = ent('f2:e', `w:f2:e:${g}`), q2 = !pity && FI.win(b, e2, [{ id: 'wolf' }, { id: 'wolf' }, { id: 'wolf' }], ctx, { now: t0 + 5 }); if (q2 && q2.farm.cardPity?.wolf && q2.farm.cards.wolf === 1) pity = q2.farm } for (const m of [both(doc(b), doc(a), doc(pity)).farm, both(doc(b), doc(pity), doc(a)).farm]) ok(m.cards.wolf === 2 && m.cardPity.wolf === 1, `both cards stay: ${m.cards.wolf}`); const m2 = both(doc(b), doc(pity), doc(FI.win(b, ent('f3:e'), [{ id: 'wolf' }, { id: 'wolf' }, { id: 'wolf' }], ctx, { now: t0 + 9 }).farm)).farm; ok(m2.cards.wolf === 1, `the card for so many wins comes once: ${m2.cards.wolf}`) }
  // over midnight
  { const b = w0(emptyF(), { day: { d: '2026-12-30', n: 58 } }), W2 = [{ id: 'treant' }, { id: 'treant' }], o = { even: true }, day = 864e5, cN = { ...ctx, today: '2026-12-31' }, a = FI.win(b, ent('f1:e'), W2, ctx, { ...o, now: t0 }).farm, z1 = FI.win(b, ent('f2:e'), W2, ctx, { ...o, now: t0 + 9 }).farm, z = FI.win(z1, ent('f1:a'), W2, cN, { ...o, now: t0 + day }).farm, one = FI.win(FI.win(a, ent('f2:e'), W2, ctx, { ...o, now: t0 + 9 }).farm, ent('f1:a'), W2, cN, { ...o, now: t0 + day }).farm; for (const m of [both(doc(b), doc(a), doc(z)).farm, both(doc(b), doc(z), doc(a)).farm]) ok(m.mxp.knight === one.mxp.knight && Math.abs(m.walk.xr - one.walk.xr) < 1e-3 && m.huntXp.total === one.huntXp.total && m.walk.day.n === one.walk.day.n && Math.abs(m.huntXp.day - one.huntXp.day) <= 1, `over midnight ${JSON.stringify([m.mxp.knight, m.walk.xr, m.huntXp, m.walk.day, one.mxp.knight, one.walk.xr, one.huntXp, one.walk.day])}`) }
  // review 4: one device forgets old receipts, over several days; the outcome is that of one device playing everything in order
  { R.limit.keep = 14; const wrong4 = {}, W4 = (q, x) => { (wrong4[q] ??= []).push(x) }, sum = (o) => Object.values(o || {}).reduce((x, y) => x + y, 0); for (let i = 0; i < 400; i++) {
      const sell = i % 2 ? { 0: 'sell', 1: 'sell', 2: 'sell', 3: 'sell', 4: 'sell' } : {}, b = w0({ ...emptyF(), eq: { bag: [], worn: {}, shards: 0, museum: {}, auto: {}, pend: 0 } }, i % 3 ? {} : { day: { d: '2026-12-30', n: 40 } }), mon = ['wolf', 'spider', 'mushroom_p', 'ent'][i % 4], n = 20 + Math.floor(Math.random() * 60), days = 1 + (i % 3), pk = (j) => ent(`f1:${'abcd'[j % 4]}`, `w:f1:${'abcd'[j % 4]}:${Math.floor(j / 4) + i * 50}`), at = (j) => t0 + Math.floor((j * days) / n) * 864e5 + j * 1000, cx = (t) => ({ ...ctx, today: t < t0 + 6e7 ? '2026-12-30' : t < t0 + 15e7 ? '2026-12-31' : '2027-01-01' })
      const play = (f, j, late = 0) => FI.win({ ...f, walk: { ...f.walk, sp: { ...f.walk.sp, [pk(j).key]: { g: Math.max(f.walk.sp[pk(j).key]?.g || 0, Math.floor(j / 4) + i * 50), t: 1 } } } }, pk(j), [{ id: mon }, { id: mon }], cx(at(j)), { now: at(j) + late }), cash = (r, o) => { o.fiat += r.fiat || 0; return r.farm }
      const A = { f: { ...b, eq: { ...b.eq, auto: sell } }, fiat: 0 }, Z = { f: b, fiat: 0 }; for (let j = 0; j < n; j++) A.f = cash(play(A.f, j), A); const few = i % 5 === 0 ? 0 : Math.floor(Math.random() * 3); for (let j = 0; j < few; j++) Z.f = cash(play(Z.f, j, 300), Z)
      for (const [x, y] of [[A, Z], [Z, A]]) { const md = both(doc(b), doc(x.f, x.fiat), doc(y.f, y.fiat)), m = md.farm, o = A.f; if (m.kills.forest !== o.kills.forest || m.walk.day.n !== o.walk.day.n || m.walk.day.d !== o.walk.day.d) W4('kills', [i, m.kills, o.kills, m.walk.day, o.walk.day]); if (Math.abs(m.mxp.knight + m.walk.xr - o.mxp.knight - o.walk.xr) > 0.01 || m.huntXp.total !== o.huntXp.total) W4('exp', [i, few, n, days, m.mxp.knight, m.walk.xr, o.mxp.knight, o.walk.xr, m.huntXp, o.huntXp]); if (sum(m.cards) !== sum(o.cards)) W4('cards', [i, m.cards, o.cards]); if (m.eq.shards !== o.eq.shards) W4('shards', [i]); const worth = (g, c) => g.eq.bag.length * 1e6 + c; if (md.fiat > A.fiat || (md.fiat === A.fiat && m.eq.bag.length !== o.eq.bag.length) || (md.fiat < A.fiat && m.eq.bag.length <= o.eq.bag.length)) W4('pieces', [i, few, md.fiat, A.fiat, m.eq.bag.length, o.eq.bag.length, worth(m, md.fiat)]) } }
    R.limit.keep = R.KEEP; for (const q of ['kills', 'exp', 'cards', 'shards', 'pieces']) { ok(!wrong4[q], `one device forgets: ${q} ${wrong4[q]?.length}`); if (wrong4[q]) console.log(JSON.stringify(wrong4[q][0])) } }
  { const b = w0(emptyF()), hit = (key, m) => { for (let g = 0; g < 20000; g++) { const e = ent(key, `w:${key}:${g}`), r = FI.win(b, e, [{ id: m }], ctx, { now: t0 }); if (r.farm.cards?.[m]) return r.farm } }; for (const m of ['spider', 'mushroom_p']) { const q = both(doc(b), doc(hit('f1:f', m)), doc(hit('f3:d', m))).farm; ok(q.cards[m] === 2, `two cards of ${m}: ${q.cards[m]}`) } }
  // the same plant counts once
  { const b = w0(emptyF()), g = (t) => FI.gather(b, 'f1', 0, t0 + t, Q.marksOf(W, { gathered: 1 })).farm, m = both(doc(b), doc(g(0)), doc(g(5))).farm; ok(m.walk.q[`gather@${W}`] === 1, 'the same plant on two devices counts once') } }
{ const s = FT.begin({ power: land, party: team, foes: ['wolf', 'wolf'], seed: 3 }), u = s.units.find((q) => q.side === 'foe'); u.plan = { ...u.plan, k: 'hit', m: 1, all: false, to: 'mage' }; FT.unit(s, 'mage').hp = 0; const w = FT.aimOf(s, u); ok(w.length === 1 && FT.unit(s, w[0]).hp > 0, 'the warning shows whom the blow falls on'); u.at = 0; s.turn = u.id; const ev = FT.foeTurn(s); ok(ev.find((q) => q.e === 'hurt')?.to === w[0], 'and it falls there') }
{ const s = FT.begin({ power: land, party: team.map((m) => ({ ...m, hp: 1 })), foes: ['wolf'], seed: 3 }); for (const u of s.units) if (u.side === 'us' && u.id !== 'knight') u.hp = 0; s.turn = 'knight'; ok(FT.barred(s, 'guard') === 'none', 'nobody to stand before: the move is closed') }

{ const d = (bag, worn = {}) => ({ fiat: 0, farm: { eq: { bag, worn } } }), I = (u, x = {}) => ({ u, b: 'eq_mine_sword', ...x }), b = d([I('a'), I('b'), I('c')]), l = d([I('a', { lock: 1 }), I('c'), I('n1')]), r = d([I('a'), I('b'), I('n2')]); for (const [x, y] of [[2, 3], [3, 2]]) { const m = GM.mergeGame3(b, { data: l, rev: x }, { data: r, rev: y }).data.farm.eq.bag.map((q) => q.u).sort().join(); ok(m === 'a,n1,n2', `the bag of equipment piece by piece: ${m}`) } }

{ // bag and stall: a piece is in one place, none is lost, whatever two devices do with them
  const I = (u) => ({ u, b: 'eq_mine_sword', r: 1 }), S1 = (u) => ({ item: I(u), price: 50, at: '2026-12-30T05:00:00Z' }), d = (bag, stall) => ({ fiat: 0, farm: { eq: { bag: bag.map(I), stall: stall.map(S1), worn: {} } } }), go = (b, l, r) => [[2, 3], [3, 2]].map(([x, y]) => { const e = GM.mergeGame3(b, { data: l, rev: x }, { data: r, rev: y }).data.farm.eq; return [e.bag.map((q) => q.u).sort().join(''), e.stall.map((q) => q.item.u).sort().join('')].join('|') })
  ok(go(d(['a', 'b'], []), d(['b'], ['a']), d(['a'], ['b'])).every((x) => x === '|ab'), 'both listed another piece: both are listed'); ok(go(d([], ['a', 'b']), d(['a'], ['b']), d(['b'], ['a'])).every((x) => x === 'ab|'), 'both took another one back: both are in the bag')
  { const b = d(['a', 'b'], ['c']), l = structuredClone(b), z = structuredClone(b); l.farm.eq.bag[0].r = 2; l.farm.eq.stall[0].checked = '2026-12-30T06:00:00Z'; z.farm.eq.auto = { 0: 'sell' }; z.farm.eq.bag[1].lock = 1; for (const [x, y] of [[2, 3], [3, 2]]) for (const [p, q] of [[l, z], [z, l]]) { const e = GM.mergeGame3(b, { data: p, rev: x }, { data: q, rev: y }).data.farm.eq; ok(e.bag.find((w) => w.u === 'a').r === 2 && e.bag.find((w) => w.u === 'b').lock === 1 && e.stall[0].checked === '2026-12-30T06:00:00Z' && e.auto[0] === 'sell', `work on a piece stays: ${JSON.stringify(e)}`) } }
  seeded(77); for (let i = 0; i < 4000; i++) { const U = ['a', 'b', 'c', 'd', 'e'], P = U.map(() => Math.floor(Math.random() * 3)), mv = (p) => p.map((x) => (x && Math.random() < 0.4 ? Math.floor(Math.random() * 3) : x)), at = (p, extra) => d([...U.filter((_, k) => p[k] === 1), ...(extra ? [extra] : [])], U.filter((_, k) => p[k] === 2)), l = mv(P), r = mv(P), res = go(at(P), at(l, 'L'), at(r, 'R')); let good = true
    for (const x of res) { const [g, s] = x.split('|'); U.forEach((u, k) => { const want = P[k] && l[k] && r[k], n = g.split(u).length + s.split(u).length - 2; if (n !== (want ? 1 : 0)) good = false; if (want && l[k] === P[k] && !(r[k] === 1 ? g : s).includes(u)) good = false }); if (!g.includes('L') || !g.includes('R')) good = false } if (!good) { ok(false, `pieces in two places: ${JSON.stringify([P, l, r, res])}`); break } } ok(true, '') }

/* ---------- three devices and a server ---------- */
const STORIES = +(process.argv[2] || 250), wrong = {}
seeded(31); const rn = () => Math.random(), cnt = (d) => { const f = d.farm; return JSON.stringify([f.bag, f.kills, f.bossKills, f.mxp, f.eq?.shards, f.walk?.kit, f.walk?.q, f.walk?.day, f.hearts, f.walk?.open, Object.entries(f.walk?.sp || {}).map(([k, x]) => [k, x.g]).sort()].map((o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o).filter(([, x]) => x).sort() : o))) }
for (let i = 0; i < STORIES; i++) {
  const b0 = { fiat: 0, farm: { ...rich(), walk: { kit: { mist: 2 } } } }; for (const k of ['wood', 'herb', 'fruit']) b0.farm.bag[k] = Math.floor(rn() * 40)
  // every third story keeps nine receipts only: when both devices forgot some of their own a pack may be lost, never paid twice
  R.limit.keep = i % 3 ? R.KEEP : 9; const won = new Map(); let srv = { doc: b0, rev: 1 }, rev = 1, now = t0, u = 0; const dev = [0, 1, 2].map(() => ({ base: b0, loc: b0, rev: 1 })), c = (q, x) => { (wrong[q] ??= []).push([i, x]) }
  const step = (d) => { const f = d.farm, r = rn(); let g = null; if (r < 0.5) { const l = FI.standing(f, ['f1', 'f2', 'f3'][Math.floor(rn() * 3)], now), e = l[Math.floor(rn() * l.length)]; if (e) won.set(e.id, e); g = e && FI.win(f, e, e.mons.map((id) => ({ id })), ctx, { now, marks: (l2) => Q.marksOf(W, { won: l2 }) })?.farm } else if (r < 0.62) g = FI.gather(f, 'f1', Math.floor(rn() * 4), now)?.farm; else if (r < 0.75) g = C.craft(f, ['mist', 'frame', 'bread'][Math.floor(rn() * 3)], `c${i}-${++u}`, 1, rn, now)?.farm; else if (r < 0.87) g = FI.useKit(f, 'mist', `u${i}-${++u}`, now); else g = Q.hand(f, ['sm1', 'sm2', 'fa1', 'gu1'][Math.floor(rn() * 4)], W, now); return g ? { ...d, farm: g } : d }
  const sync = (q) => { const a = GM.mergeGame3(q.base, { data: q.loc, rev: q.rev }, { data: srv.doc, rev: srv.rev }).data, b = GM.mergeGame3(q.base, { data: srv.doc, rev: srv.rev }, { data: q.loc, rev: q.rev }).data; if (cnt(a) !== cnt(b)) c('order', [cnt(a), cnt(b)]); if (JSON.stringify(a) !== JSON.stringify(srv.doc)) srv = { doc: a, rev: ++rev }; q.base = q.loc = srv.doc; q.rev = srv.rev }
  for (let k = 0; k < 24; k++) { now += rn() < 0.1 ? 40 * 6e4 : 6e4; const q = dev[Math.floor(rn() * 3)]; if (rn() < 0.72) { const d = step(q.loc); if (d !== q.loc) { q.loc = d; q.rev = ++rev } } else sync(q) }
  for (const q of [...dev, ...dev]) sync(q)
  { const f = srv.doc.farm, l = [...won.values()], n = l.reduce((a, e) => a + e.mons.length, 0); const k9 = [f.kills.forest || 0, f.walk.day?.n || 0]; if (R.limit.keep === R.KEEP ? k9.some((x) => x !== n) : k9.some((x) => x > n)) c('packs', [f.kills.forest, f.walk.day?.n, n]); for (const k of new Set(l.map((e) => e.key))) if (f.walk.sp[k].g !== l.filter((e) => e.key === k).length) c('places', [k, f.walk.sp[k].g]) }
  if (R.limit.keep !== R.KEEP) continue
  const f = srv.doc.farm, rc = Object.entries(f.walk.rc || {}).filter(([, x]) => !x.no), sum = (p) => rc.reduce((a, [, x]) => a + (x.add[p] || 0), 0)
  for (const p of ['hearts.npc_smith', 'hearts.npc_farmer', 'hearts.npc_guild', 'walk.open.g_bridge', 'walk.q.n:sm2']) if ((R.at(f, p) || 0) !== sum(p)) c('hearts', [p, R.at(f, p), sum(p)])
  for (const k of ['wood', 'herb', 'fruit']) if ((f.bag[k] || 0) !== b0.farm.bag[k] + sum(`bag.${k}`)) c('goods', [k, f.bag[k], b0.farm.bag[k], sum(`bag.${k}`)])
  if ((f.walk.kit?.mist || 0) !== 2 + sum('walk.kit.mist')) c('kit', f.walk.kit); if ((f.kills.forest || 0) !== sum('kills.forest')) c('kills', [f.kills, sum('kills.forest')]); if ((f.eq?.shards || 0) !== (b0.farm.eq?.shards || 0) + sum('eq.shards')) c('shards', f.eq?.shards)
  for (const [p, x] of Object.entries(f.bag)) if (x < 0) c('below zero', [p, x]); if (dev.some((q) => cnt(q.loc) !== cnt(srv.doc))) c('agree', 0)
}
R.limit.keep = R.KEEP; for (const k of ['order', 'goods', 'kit', 'kills', 'shards', 'below zero', 'agree', 'packs', 'places', 'hearts']) { ok(!wrong[k], `devices: ${k} ${wrong[k]?.length} times`); if (wrong[k]) console.log(JSON.stringify(wrong[k][0]).slice(0, 1500)) }
// Exercise the real camera and callout layout without loading bitmap sheets in Node.
{
  globalThis.Image = class {}
  const { Stage, signCommand, openingLine } = await v.ssrLoadModule('/src/components/walk/stage.js'), field = L.build('m1')
  {
    const s = Object.assign(Object.create(Stage.prototype), { me: {}, cv: {} })
    s.down(60, 510, true)
    s.move(62, 514)
    ok(!s.me.hold.drag, 'thumb jitter leaves tap-to-walk available')
    s.move(91, 485)
    ok(s.me.hold.drag && s.me.hold.ox === 60 && s.me.hold.oy === 510, 'stick keeps its touch origin')
    s.up(91, 485)
    ok(!s.me.hold && !s.me.path, 'release a short drag without a stray destination')
    s.down(300, 510)
    s.move(250, 450)
    ok(!s.me.hold.drag, 'ordinary map input stays independent of the stick')
    s.let()
    ok(!s.me.hold && !s.moving, 'pinch or cancel clears movement')
  }
  for (const foes of [['spider'], ['spider', 'wolf']]) {
    const s = FT.begin({ power: land, party: team, foes, first: 'foe', seed: 7 })
    const ours = FT.unit(s, s.turn).side === 'us', [line] = openingLine(s, 'foe')
    ok(ours === (foes.length === 1) && (ours ? line.includes('เราได้ออกท่าก่อน') : line.includes('ได้ตีก่อนเรา')), 'ambush describes the actual first hand ' + foes)
  }
  const { doorAt } = await v.ssrLoadModule('/src/components/walk/radar.js')
  for (const [width, height, signTop, low] of [[360, 640, 203, 179], [390, 844, 203, 179], [844, 390, 58, 0], [1920, 950, 58, 154]]) {
    { // A finishing blow can put the label past the edge of the camera.
      const s = Object.create(Stage.prototype), d = width < 900 ? 2 : 1, draws = []
      Object.assign(s, { W: width * d, dpr: d, nums: [], t: 0 })
      for (const x of [-12, width + 12]) s.word(x, 150, 'WEAK')
      s.t = 0.14
      s.numbers({ setTransform() {}, measureText: () => ({ width: 60 * d }), strokeText() {}, fillText: (_, x) => draws.push(x / d) }, { k: d, x: 0, y: 0 })
      ok(draws.length === 2 && draws[0] >= 36 && draws[1] <= width - 36 && draws[1] > draws[0], width + ' both weakness labels stay on screen')
    }
    for (const side of ['N','E','S','W']) {
      const s = Object.create(Stage.prototype), d = width < 900 ? 2 : 1, door = { e: { side, at: 29 }, th: 'เมืองของเรา' }
      Object.assign(s, { cv: {}, brow: 58, sill: width < 900 ? 64 : 0, m: { px: 1920, py: 1920 }, shake: 0, doors: [door] })
      const [x,y] = doorAt(s.m, door.e)
      s.me = { x, y, d: 1, v: 0 }; s.aim = { x, y }
      s.size(width, height, d)
      const c = s.camera(0.016), X = x * c.k + c.x, Y = y * c.k + c.y, words = []
      s.boards({ setTransform() {}, fillRect() {}, fillText(t) { words.push(t) }, measureText: () => ({ width: 98 * d }) }, c)
      const [l,t,r,b] = door.box
      ok(s.aimBoard && words[0]?.includes('เมืองของเรา') && l >= 0 && r <= s.W && t >= 58 * d && b <= s.H && b - t >= 44 * d && s.boardAt((l+r)/2,(t+b)/2) === door, width + ' one readable tappable exit ' + side)
      ok(X < l - 20 * c.k || X > r + 20 * c.k || Y < t || Y - 50 * c.k > b, width + ' exit clears the hero ' + side)
      if (side === 'W' && width < 700) {
        s.notice = { left: 8, right: width - 136, bottom: 180, height: 52 }
        s.me = { x: x + 240, y: y + 240 }
        const draw = () => s.boards({ setTransform() {}, fillRect() {}, fillText() {}, measureText: () => ({ width: 98 * d }) }, { k: d, x: -x * d, y: (150 - y) * d })
        draw()
        ok(door.box[1] >= 186 * d && !s.boardAt(50 * d, 150 * d), width + ' message clears exit and its tap area')
        s.notice = null; draw()
        ok(s.boardAt(50 * d, 150 * d) === door, width + ' exit returns when the message fades')
      }
    }
    for (const edge of [10, 1990]) {
      const s = Object.create(Stage.prototype), d = width < 900 ? 2 : 1
      Object.assign(s, { cv: {}, me: { x: edge, y: edge, d: 1, v: 0 }, brow: 58, sill: 64, m: { px: 2000, py: 2000 }, shake: 0 })
      s.size(width, height, d)
      const c = s.camera(0.016), x = (edge * c.k + c.x) / d, y = (edge * c.k + c.y) / d
      ok(width < 700 ? y > 250 && y <= height - 140 : x >= 240 && x <= width - 240, width + ' walker clear at map edge')
    }
    for (const foes of [['wolf', 'spider', 'wolf'], ['scarecrow'], ['king_slime', 'slime_g', 'slime_g'], ['scarecrow', 'crow', 'crow'], ['sphinx']]) {
      const s = Object.create(Stage.prototype), S = FT.begin({ power: land, foes, party: team, first: 'us', notes: true })
      Object.assign(s, { cv: {}, signTop, low, me: { x: 500, y: 500 }, mates: [], trail: [], m: field, shake: 0, icon: () => {} })
      s.size(width === 844 ? width - 364 : width, height, width < 900 ? 2 : 1)
      const kind = FT.unit(S, 'f0').kind, calls = foes[1] === 'crow' ? S.units.splice(-2) : []
      s.begin(S, { kind, py: 500, mobs: [] })
      for (const u of calls) { S.units.push(u); s.join(u, s.me) }
      const V = s.fight.V
      if (foes[0] === 'sphinx') {
        const f = V.f0.u
        f.sh = 100; f.max = 1e9; f.hp = 6e8; f.parts[0].hp = 1
        FT.plan(S, f); FT.aimAt(S, f.id, 'claw'); FT.act(S, FT.BASE[S.turn], f.id)
      }
      const c = s.camera(0.016), words = [], g = new Proxy({ fillText: (t) => words.push(t), measureText: (t) => ({ width: t.length * 14 * s.dpr }) }, { get: (o, k) => o[k] || (() => {}) })
      s.signs(g, c, s.fight)
      const b = s.signBox, label = width + ' ' + foes[0]
      if (foes[0] === 'sphinx') {
        const f = V.f0.u
        S.turn = f.id; FT.foeTurn(S)
        ok(f.plan.k === 'signal' && words.includes('ต่อไป · ' + f.plan.say), label + ' predicts the riddle retry before the weak swipe')
      }
      const watch = FT.signOf(S)
      if (watch) {
        const key = signCommand(S, watch), letter = 'ABC'[watch.slot]
        ok(FT.alive(S, 'foe').every((q) => V[q.id].hy >= V[watch.id].hy), label + ' caller nearest the sign')
        ok(s.fight.target === watch.id && words.some((t) => t.startsWith(letter + ' · ')), label + ' points at the announced foe')
        ok(['A', 'B', 'C'].every((t) => words.includes(t)), label + ' labels match the target keys')
        ok(key === 'attack' || key === 'defend' || (key && !FT.barred(S, key)), label + ' shows a playable answer')
      }
      ok(b.x >= 0 && b.y >= signTop && b.x + b.w <= s.W / s.dpr, label + ' visible sign')
      for (const o of Object.values(V)) {
        if (V.f0.u.parts && o.u.side === 'foe' && o !== V.f0) {
          const gap = (V.f0.hx - o.hx - (V.f0.big ? 64 : 42)) * c.k / s.dpr - 33 * s.ui
          ok(gap > 0, label + ' helper HP clear of the leader')
        }
        const feet = (o.hy * c.k + c.y) / s.dpr
        ok(feet - (o.big ? 96 : 54) * c.k / s.dpr > b.y + b.h && feet + 26 * s.ui < height - low, label + ' clear of ' + o.u.id)
      }
    }
  }
  // Both the hero and the pet operate on the very same pieces. Only the win or gather creates a receipt.
  {
    const { Loot, bagDrop, gearDrop, queuePickup } = await v.ssrLoadModule('/src/components/walk/loot.js'), { FETCH, companion } = await X('walk/pet.js')
    const { PET_DEFAULT, SHOP } = await X('party.js')
    for (const p of [PET_DEFAULT, ...SHOP.filter((q) => q.type === 'pet')]) {
      ok(companion(p.id, {})?.id === p.id && ['', '_2', '_3'].every((suffix) => pic(p.sprite + suffix + '_run')), p.id + ' has all run poses')
    }
    const floor = { px: 800, py: 640, w: 25, h: 20, block: Array.from({ length: 40 }, () => new Uint8Array(50)) }
    const make = (tier, on = true) => {
      const s = { m: floor, shut: [], me: { x: 260, y: 200, d: 1, v: 0 }, mates: [], ents: [], cb: {}, got: [], loot: new Loot(), chips() {} }
      s.loot.setPet(companion(tier == null ? null : 'pet_cat', { petTrain: { pet_cat: tier } }), on)
      s.tick = (n = 1, full = true) => { while (n--) s.loot.step(1 / 60, s, (p) => s.got.push(p), full) }
      s.lie = (id, x, rare = false) => { const p = { id, k: 'item', n: 1, x, y: 200, rare, st: 'lie', t: 1 }; s.loot.l.push(p); return p }
      return s
    }
    const ids = (s) => s.got.map((p) => p.id).join()
    {
      const s = make(2), pet = s.loot.pet, sword = { b: 'eq_meadow_sword', r: 0 }
      Object.assign(s.lie('ink', 195), bagDrop('ink', 2))
      Object.assign(s.lie('sword', 390), gearDrop(sword))
      let celebrated = false
      for (let i = 0; i < 360; i++) {
        s.tick()
        if (pet.phase === 'take' && pet.wait > 0.3 && pet.cargo.at(-1)?.id === sword) celebrated = true
      }
      ok(!celebrated && s.got[0]?.id === sword && s.got[1]?.id === 'ink' && gearDrop({ r: 1 }).rare, 'the Common sword goes before the nearer Rare ink without a celebration')
    }
    {
      const s = Object.assign(Object.create(Stage.prototype), make(2), { cv: {}, trail: [] })
      const lines = []
      s.cb.onPick = (p) => lines.push([p.id, p.n])
      Object.assign(s.lie('wood', 180), bagDrop('wood', 3))
      Object.assign(s.lie('ink', 370), bagDrop('ink', 2))
      for (let i = 0; i < 300 && s.loot.pet.cargo.length < 2; i++) s.tick()
      ok(s.loot.pet.cargo.length === 2, 'the pet is carrying both drops as the next fight starts')
      s.size(390, 844, 2)
      const S = FT.begin({ power: land, party: team, foes: ['wolf'], glow: [true], first: 'us' })
      s.begin(S, { kind: 'pack', mobs: [] })
      s.finishDrops(); s.tick(120)
      ok(JSON.stringify(lines) === '[["wood",3],["ink",2]]' && !s.got.length && !s.loot.collecting, 'interrupted flight queues both names and counts exactly once')
      const f = FT.unit(S, 'f0'), c = s.camera(0.016)
      let shields = 0
      const g = new Proxy({ fillRect() { if (this.fillStyle === '#7dd3fc') shields++ }, measureText: () => ({ width: 50 }) }, { get: (o, k) => o[k] || (() => {}) })
      s.icon = () => {}
      s.signs(g, c, s.fight)
      ok(f.aura && f.sh === 4 && shields === 4, 'glowing wolf shows all four shields')
      shields = 0; f.sh--; s.signs(g, c, s.fight)
      ok(shields === 3, 'the very first shield loss is visible')
    }
    for (const id of ['ink', 'crystal', 'page', 't:king_slime']) {
      const s = make(2), p = s.loot.pet
      Object.assign(s.lie(id, 195), bagDrop(id, 1))
      Object.assign(s.lie('wood', 390), bagDrop('wood', 1))
      let joy = false
      for (let i = 0; i < 300; i++) {
        s.tick()
        if (p.phase === 'take' && p.wait > 0.3 && p.cargo.at(-1)?.id === id) joy = true
      }
      ok(joy && ids(s) === 'wood,' + id, id + ' is celebrated after the farther common drop')
    }
    const lines = ['eq:gear', 'ink', 'wood', 'stone', 'fruit', 'herb', 'ink'].reduce((q, key) => queuePickup(q, { key, n: 1 }), [])
    ok(lines.length === 6 && lines[1].n === 2 && lines.map((l) => l.key).join() === 'eq:gear,ink,wood,stone,fruit,herb', 'all counts stay queued behind equipment, matching pieces share one line')
    for (const s of [make(null), make(2, false)]) {
      s.lie('wood', 370); s.tick(180)
      ok(!s.got.length && s.loot.l[0].st === 'lie', 'no pet or switched off waits for the hero')
      s.me.x = 370; s.tick(100)
      ok(ids(s) === 'wood' && !s.loot.l.length, 'hands still work')
    }
    let previous = Infinity
    for (const [tier, rules] of FETCH.entries()) {
      const s = make(tier), pet = s.loot.pet
      s.lie('rare', 191, true); for (const x of [410, 310, 370, 340]) s.lie(String(x), x)
      let most = 0, arrival = 0, joy = false
      for (let n = 1; n <= 650; n++) {
        s.tick(); most = Math.max(most, pet.cargo.length)
        if (pet.phase === 'take' && !arrival) arrival = n
        if (pet.phase === 'take' && pet.cargo.at(-1).rare && pet.wait > 0.3) joy = true
      }
      ok(most === rules.load && arrival < previous && (!tier || rules.reach > FETCH[tier - 1].reach), 'training affects trips, reach and speed ' + tier)
      previous = arrival
      ok(joy && ids(s) === '310,340,370,410,rare' && !s.loot.l.length, 'nearest first and a pause for the rare piece ' + tier)
    }
    // Advance the hero's trail and the three party members at the same spacing used by Stage.
    for (const [dx,dy] of [[0,-1],[0,1],[1,0],[-1,0],[0.71,0.71],[-0.71,-0.71]]) {
      const s = make(2), a = s.me, pet = s.loot.pet
      Object.assign(a, { x: dx < 0 ? 660 : 140, y: dy < 0 ? 530 : 110, v: 132, d: dx < 0 ? -1 : 1 })
      s.trail = Array.from({ length: 80 }, () => [a.x,a.y]); s.ms = {}; s.mates = ['healer','ranger','mage']
      let gap = Infinity, far = 0
      for (let tick = 0; tick < 210; tick++) {
        a.x += a.v * dx / 60; a.y += a.v * dy * 0.88 / 60
        if (Math.hypot(a.x - s.trail[0][0], a.y - s.trail[0][1]) > 4) { s.trail.unshift([a.x,a.y]); s.trail.pop() }
        s.tick()
        s.mates.forEach((id,i) => {
          const q = s.ms[id] ??= { x: a.x, y: a.y }, pos = s.trail[9 * (i + 1)]
          q.x += (pos[0] - q.x) * (1 - Math.exp(-0.2)); q.y += (pos[1] - q.y) * (1 - Math.exp(-0.2))
          if (tick > 90) gap = Math.min(gap, Math.hypot(q.x - pet.x, q.y - pet.y))
        })
        if (tick > 90) far = Math.max(far, Math.hypot(a.x - pet.x, a.y - pet.y))
      }
      ok(gap >= 28 && far < 90, 'visible beside the party on the road ' + [dx,dy])
    }
    const gate = make(2), runner = gate.loot.pet
    gate.shut = [{ x: 10, y: 6, w: 1, h: 5 }]; gate.lie('wood', 410)
    let solid = 0, outbound = false, bringing = false
    for (let i = 0; i < 250; i++) {
      gate.tick()
      if (!G.walkable(floor, runner.x, runner.y, gate.shut)) solid++
      if (Math.abs(runner.x - 320) < 10) {
        if (runner.phase === 'run') outbound = true
        if (runner.phase === 'back' && runner.cargo.length) bringing = true
      }
    }
    ok(outbound && bringing && !solid && ids(gate) === 'wood', 'goes around solid ground on both legs of a pickup')
    const late = make(1)
    const collecting = []
    late.cb.onCollect = (active) => collecting.push(active)
    late.lie('far',410); late.lie('near',320).t = 0; late.tick(240)
    ok(ids(late) === 'near,far', 'the nearest drop can land second')
    ok(collecting.join() === 'true,false', 'full-screen rewards wait through both legs and the flight to the bag')
    const edge = make(2)
    edge.m = L.build('f1'); edge.mates = ['mage','healer','ranger']; edge.me.x = 128; edge.me.y = 1011
    edge.tick(1, false)
    const cat = edge.loot.pet
    ok(cat.y < edge.me.y && G.walkable(edge.m, cat.x, cat.y, []) && !edge.m.things.some((o) => {
      const p = L.PROP[o.k]
      return p?.h > 70 && Math.abs(o.x - cat.x) < p.w / 2 && o.y - p.h < cat.y && o.y > cat.y
    }), 'the cat stays out from under the trees at the south herb patch')
    const layers = [], depth = make(2)
    depth.tick()
    Object.assign(depth, { packs: [{ kind: 'boss', mobs: [{ x: 282, y: 190 }] }], folk: [] })
    depth.loot.companion(layers, {}, depth)
    ok(layers.length === 1 && layers[0][0] < 190, 'a small companion stays behind the edge of a big monster')
    for (const [id,map] of Object.entries(L.MAPS)) if (map.gather) {
      const m = L.build(id)
      for (const [i,entry] of map.gather.entries()) for (const full of [false,true]) {
        const s = make(2), e = { gather: i, x: entry[2] * 32, y: entry[3] * 32, act: 'เก็บ' }
        s.m = m; s.me.x = e.x; s.me.y = e.y + 19; s.ents = [e]
        s.cb.onGather = () => { s.ents = []; return { id: entry[1], k: 'item', t: 0, n: 1 } }
        s.tick(120, full)
        ok(ids(s) === entry[1], 'nearby gather reaches ' + id + '/' + i + (full ? ' running' : ' reduced'))
      }
    }
    const race = make(1), target = race.lie('herb', 410)
    race.tick(18); ok(race.loot.pet.target === target, 'running towards a piece')
    race.me.x = target.x; race.tick(180)
    ok(ids(race) === 'herb' && !race.loot.pet.cargo.length, 'hero beats pet to a piece once')
    const carries = make(0)
    carries.lie('fruit', 360); carries.tick(38)
    ok(carries.loot.pet.cargo.length === 1, 'in the mouth')
    carries.me.x = 360; carries.loot.setPet(companion('pet_cat', {}), false); carries.tick(100)
    ok(ids(carries) === 'fruit', 'switching off mid-return finishes once')
    const quiet = make(3)
    quiet.lie('rare', 200, true); quiet.lie('wood', 360); quiet.tick(21, false)
    ok(ids(quiet) === 'wood' && !quiet.loot.pet.moving, 'reduced motion takes one without running')
    quiet.tick(90, false); ok(ids(quiet) === 'wood,rare', 'reduced motion delivers the next one')
    const b = emptyF(), enc = { key: 'f1:pet', id: 'w:f1:pet:0' }, win = () => FI.win(b, enc, [{ id: 'wolf', glow: true }, { id: 'spider', glow: true }], ctx, { now: t0 })
    const left = win(), right = win(), drops = left.loot.flatMap((l) => Object.entries(l.drops).map(([id,n]) => ({ id, n, k: 'item' })))
    const record = JSON.stringify(left.farm), count = (a) => a.reduce((n,p) => n + p.n, 0)
    for (const [tier, at] of [[null, 1], [0, 60], [2, 105], [3, 950]]) {
      const s = make(tier)
      s.loot.spill(s, drops, 380, 200); s.tick(at)
      const all = [...s.got, ...s.loot.rest()]
      s.tick(120)
      ok(count(all) > 0 && count(all) === count(drops) && new Set(all).size === all.length && (at !== 950 || s.got.length === all.length), 'spilled, held and flying items survive interruption ' + at)
      ok(record === JSON.stringify(left.farm) && record === JSON.stringify(right.farm), 'one unchanged win with or without pet')
    }
    const merged = GM.mergeGame3({ farm: b }, { data: { farm: left.farm }, rev: 2 }, { data: { farm: right.farm }, rev: 1 }).data.farm
    ok(Object.keys(merged.walk.rc).length === 1 && Object.entries(left.farm.bag).every(([k,n]) => merged.bag[k] === n) && !FI.win(merged, enc, [{ id: 'wolf' }], ctx, { now: t0 }), 'same drops on two devices only count once')
    const moving = make(1)
    moving.lie('herb', 380); moving.lie('fruit', 410)
    moving.tick(24)
    moving.me.v = 186
    for (let i = 0; i < 110; i++) { moving.me.y += 186 / 60; moving.tick() }
    ok(ids(moving) === 'herb,fruit', 'the bag catches both pieces while the hero runs on')
    const plant = { gather: 0, act: 'เก็บ', x: 370, y: 200 }, seed = { find: 'seed', act: 'เก็บ', x: 280, y: 200 }
    const herbs = make(3), slow = make(0), blocked = make(3)
    let picked = null, calls = 0
    for (const s of [herbs, slow, blocked]) {
      s.ents = [plant, seed]; s.cb.onGather = (e) => {
        calls++; s.ents = [seed]
        const r = FI.gather(b, 'f1', e.gather, t0); picked = r.farm
        return { k: 'item', id: r.k, n: r.n, t: 0 }
      }
    }
    blocked.shut = [{ x: 10, y: 6, w: 1, h: 2 }]
    const first = make(3); first.ents = [plant]
    first.cb.onGather = () => { calls++ }
    first.tick(4); first.ents = []; first.tick(120)
    slow.tick(180); blocked.tick(180); herbs.fight = {}; herbs.tick(120)
    ok(!calls, 'out of range, blocked and fighting pets leave the plant alone')
    herbs.fight = null; herbs.tick(180)
    const hand = FI.gather(b, 'f1', 0, t0 + 1).farm
    const both = GM.mergeGame3({ farm: b }, { data: { farm: picked }, rev: 2 }, { data: { farm: hand }, rev: 1 }).data.farm
    ok(calls === 1 && herbs.got.length === 1 && !FI.gather(picked, 'f1', 0, t0 + 1) && both.bag.herb === picked.bag.herb && both.walk.gt['f1:0'].g === 1, 'same gather receipt and cooldown across devices')
  }
  delete globalThis.Image
}
Math.random = real; console.log(bad ? `FAIL ${bad} of ${n}` : `ok: ${n} checks of the walking hunt, ${STORIES} stories of three devices`); await v.close(); process.exit(bad ? 1 : 0)
