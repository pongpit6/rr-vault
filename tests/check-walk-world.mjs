/** The eight lands of the walking hunt (30 Dec 2026): the ways out can be seen and walked through, every monster lives somewhere, fights with every one end, the new holds and ails have answers,
 *  grades of the tap, glowing ones are stronger, every land is fair, the things of the new lands work, every sound exists. node tests/check-walk-world.mjs */
import { readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'vite'
import { bots } from './walk-bots.mjs'
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' }), X = (f) => v.ssrLoadModule(`/src/${f}`)
const L = await X('lib/walk/lands.js'), G = await X('lib/walk/grid.js'), FT = await X('lib/walk/fight.js'), FI = await X('lib/walk/field.js'), C = await X('lib/walk/craft.js'), M = await X('lib/walk/mons.js'), D = await X('lib/farmData.js'), P = await X('lib/power.js'), Q = await X('lib/questBook.js'), RD = await X('components/walk/radar.js'), GR = await X('components/walk/ground.js'), A = await X('lib/appSounds.js')
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log('✗', t) } }
let sd = 11; Math.random = () => (sd = (sd * 48271) % 2147483647) / 2147483647
const LANDS = ['meadow', 'forest', 'mine', 'swamp', 'desert', 'snow', 'volcano', 'shadow']

/* ---------- the ways out ---------- */
ok(L.CHAIN.length === 25, `town and 24 maps: ${L.CHAIN.length}`); for (const l of LANDS) ok(L.mapsOf(l).length === 3, `${l} has three maps`)
{ const seen = new Set(['town']), go = ['town']; while (go.length) for (const e of L.MAPS[go.pop()].exits) if (!seen.has(e.to)) { seen.add(e.to); go.push(e.to) } ok(L.CHAIN.every((k) => seen.has(k)), 'every map can be walked to from the town') }
const met = new Set()
for (const id of L.CHAIN) {
  const m = L.build(id); ok(m.th && m.en, `${id} has its names`); ok(GR.groundOf(m).map && GR.groundOf(m).tiles !== null, `${id} has a ground`); ok(m.exits.length, `${id} has a way out`)
  for (const e of m.exits) {
    const [x, y] = RD.doorAt(m, e), from = G.near(m, m.px / 2, m.py / 2, [], 400) || [m.px / 2, m.py / 2]
    ok(G.walkable(m, x, y), `${id} → ${e.to}: he can stand in the way out`); const p = G.findPath(m, from, [x, y], []), z = p?.at(-1); ok(z && Math.hypot(z[0] - x, z[1] - y) < 27, `${id} → ${e.to}: a tap on its sign leads there with every gate shut`)
    // walking on towards the rim must take him through, wherever in the way he goes
    const step = { N: [0, -4], S: [0, 4], W: [-4, 0], E: [4, 0] }[e.side]; for (const off of [-20, 0, 20]) { let a = x + (step[1] ? off : 0), b = y + (step[0] ? off : 0), out = null; for (let i = 0; i < 24 && !out; i++) { out = L.exitAt(m, a, b); a += step[0]; b += step[1] } ok(out?.to === e.to, `${id} → ${e.to}: leads out at ${off}`) }
    const t = L.build(e.to); ok(!L.exitAt(t, e.x * 32, e.y * 32), `${id} → ${e.to}: he does not fall straight back`); ok(!(t.packs || []).some((q) => Math.hypot(q[1] - e.x, q[2] - e.y) < 3.9), `${id} → ${e.to}: no pack waits at the door`)
  }
  for (const p of m.packs || []) for (let g = 0; g < 40; g++) L.packOf(id, p[0], g).forEach((q) => met.add(q))
  for (const [i] of (m.vents || []).entries()) { let fire = 0, warn = 0, was = null, bare = 0; for (let t = 0; t < 40; t += 0.05) { const s = L.ventAt(i, t); if (s === 'fire') { fire++; if (was !== 'warn' && was !== 'fire' && t > 0.1) bare++ } if (s === 'warn') warn++; was = s } ok(fire && warn >= 8 && !bare, `${id} vent ${i} always warns first`); ok(fire < 400, `${id} vent ${i} rests`) }
  for (const [a, b, c, d] of m.doors2 || []) ok(G.near(m, a * 32, b * 32 + 44, []) && G.near(m, c * 32, d * 32 + 44, []), `${id}: both ends of a shadow door are free`)
}
for (const l of LANDS) for (const q of D.normalsOf(D.MAP_BY_ID[l])) ok(met.has(q.id), `${q.id} lives somewhere`)
for (const [k, c] of Object.entries(FI.CHESTS)) ok(L.CHAIN.some((id) => (L.MAPS[id].chests || []).some((q) => q[0] === k)) && Object.keys(c).every((x) => C.CRAFTS[x]), `chest ${k}`)

/* ---------- the monsters ---------- */
const lv = { meadow: 6, forest: 12, mine: 16, swamp: 20, desert: 25, snow: 30, volcano: 36, shadow: 46 }, B = bots(FT), seen = new Set()
const team = (l, hp = 1) => ['knight', 'healer', 'mage', 'ranger'].map((id) => ({ id, lv: lv[l], pts: {}, hp })), land = (l) => P.monPower(D.normalsOf(D.MAP_BY_ID[l])[0])
for (const l of LANDS) for (const m of D.MAP_BY_ID[l].mons) {
  const mv = M.movesOf(m.id); ok(mv?.length >= 2 && mv.every((x) => x.k && x.say && x.w > 0), `${m.id}: moves`); ok(M.TIPS[m.id]?.length > 8, `${m.id}: its answer is told`); ok(M.BRAINS[M.brainOf(m.id)], `${m.id}: a habit`); ok([undefined, null, 'fire', 'ice', 'bolt'].includes(M.elOf(m.id)?.el), `${m.id}: element`)
  if (l !== 'forest') ok(mv.some((x) => x.sig) || M.passiveOf(m.id), `${m.id}: something of its own`)
  for (let i = 0; i < 5; i++) { const S = FT.begin({ power: land(l) * (m.kind === 'boss' ? 1.6 : 1.1), party: team(l), foes: i % 2 && m.kind === 'normal' ? [m.id, D.normalsOf(D.MAP_BY_ID[l])[i].id] : [m.id], seed: i * 101 + 7, glow: [i === 3] }), r = B.play(S, B[['careful', 'greedy', 'basic', 'careful', 'stall'][i]], 0.5); ok(S.end && r.n < 500, `${m.id}: the fight ends (${r.n})`); ok(S.units.every((u) => Number.isFinite(u.hp) && Number.isFinite(u.at)), `${m.id}: numbers stay numbers`) }
}
/* one of every hold is met and leads to its event */
{ const mk = (id, o = {}) => FT.begin({ power: 9e4, party: team('shadow'), foes: [id, 'bat'], seed: 5, ...o }), kinds = new Set(LANDS.flatMap((l) => D.MAP_BY_ID[l].mons.flatMap((m) => M.movesOf(m.id).map((x) => x.k)))); for (const k of ['fly', 'dig', 'mirror', 'gather', 'screen', 'shell', 'link', 'swap', 'charge', 'signal']) ok(kinds.has(k), `somebody uses ${k}`)
  const who = (k) => LANDS.flatMap((l) => D.MAP_BY_ID[l].mons).find((m) => M.movesOf(m.id).some((x) => x.k === k)).id, act = (S, u, plan) => { u.at = S.t; S.turn = u.id; u.plan = plan; return FT.foeTurn(S) }, turn = (S, id) => { S.relay = null; S.extra = null; S.turn = id; FT.unit(S, id).at = S.t; S.mana = 10 }
  { const S = mk(who('dig')), f = FT.unit(S, 'f0'); act(S, f, { ...M.movesOf(f.mon).find((x) => x.k === 'dig'), i: 0 }); ok(f.under && !FT.open(S).includes(f), 'who is under the ground cannot be struck'); turn(S, 'mage'); ok(FT.item(S, 'lure')?.some((e) => e.e === 'lit' && e.to === 'f0') && !f.under, 'the firefly lantern brings it out'); ok(FT.item(S, 'lure') === null, 'and is not wasted when nobody hides') }
  { const S = mk(who('fly')), f = FT.unit(S, 'f0'); turn(S, 'ranger'); const n0 = FT.hint(S, 'shot', 'f0').n; act(S, f, { ...M.movesOf(f.mon).find((x) => x.k === 'fly'), i: 0 }); turn(S, 'ranger'); ok(f.air && FT.hint(S, 'shot', 'f0').n < n0 * 0.6, 'steel hardly reaches who flies') }
  { const S = mk('sphinx'), f = FT.unit(S, 'f0'); f.hp = f.max = 1e9; f.shMax = f.sh = 60; act(S, f, { ...M.movesOf('sphinx').find((x) => x.k === 'signal'), i: 0 }); ok(S.trial?.by === 'f0' && S.trial.seq.length >= 2, 'the sphinx asks'); let out = []; for (let i = 0; i < 6 && S.trial; i++) { const q = S.trial.seq[S.trial.i]; if (q === 'd') { turn(S, 'knight'); FT.unit(S, 'knight').lastKey = null; out = FT.defend(S) } else { turn(S, q === 'p' ? 'knight' : 'mage'); out = FT.act(S, q === 'p' ? 'slash' : 'spark', 'f0') } } ok(!S.trial && f.open, `the right answer breaks its shield: ${out.map((e) => e.e)}`) }
}
/* the ground of a fight: elements, oils, things */
{ const S = FT.begin({ power: land('snow') * 2, party: team('snow', 0.6), foes: ['snowman', 'yeti'].filter((k) => D.MON_BY_ID[k]).concat(['ice_imp']).slice(0, 2), seed: 3, whet: true, warm: true }), turn = (id) => { S.relay = null; S.extra = null; S.turn = id; FT.unit(S, id).at = S.t; S.mana = 10 }, f = FT.alive(S, 'foe')[0]
  f.el = 'fire'; f.hp = f.max = 1e6; f.slip = false; S.known = { [f.mon]: 9 }; turn('knight'); const plain = FT.hint(S, 'slash', f.id).n; ok(FT.item(S, 'fireoil', 'knight')?.some((e) => e.e === 'oil'), 'oil on the blade'); ok(FT.hint(S, 'slash', f.id).n > plain * 1.1 && FT.hint(S, 'slash', f.id).weak, 'and it burns who fears fire')
  f.sh = f.shMax = 40; f.open = false; const a = FT.act(S, 'slash', f.id); ok(a.some((e) => e.e === 'whet') && 40 - f.sh >= 3 && !S.whet, `the whetstone cuts the shield once: ${40 - f.sh}`); for (let i = 0; i < 2; i++) { turn('knight'); FT.act(S, 'slash', f.id) } ok(!FT.unit(S, 'knight').oil, 'three strokes and the oil is gone')
  S.items = 0; turn('healer'); FT.unit(S, 'mage').cold = true; const hp = FT.unit(S, 'mage').hp; ok(FT.item(S, 'soup') && !FT.unit(S, 'mage').cold && FT.unit(S, 'mage').hp > hp, 'hot soup warms and heals') }
{ let cold = [0, 0]; for (const warm of [false, true]) for (let i = 0; i < 60; i++) { const id = LANDS.flatMap((l) => D.MAP_BY_ID[l].mons).find((m) => M.movesOf(m.id).some((x) => x.cold)).id, S = FT.begin({ power: 9e4, party: team('snow'), foes: [id], seed: i, warm }), f = FT.unit(S, 'f0'); f.at = S.t; S.turn = 'f0'; f.plan = { ...M.movesOf(id).find((x) => x.cold), to: 'mage', i: 0 }; FT.foeTurn(S); if (FT.alive(S, 'us').some((u) => u.cold)) cold[+warm]++ } ok(cold[0] > 30 && cold[1] === 0, `the fur cloak keeps the cold away ${cold}`) }
/* the grades of the tap */
{ const hit = (g) => { const S = FT.begin({ power: 9e4, party: team('forest').map((p) => p), foes: ['wolf'], seed: 77 }), f = FT.unit(S, 'f0'); f.hp = f.max = 1e7; for (const u of S.units) u.crit = 0; S.turn = 'knight'; FT.unit(S, 'knight').at = S.t; return FT.act(S, 'slash', 'f0', g).find((e) => e.e === 'hit').n }, a = [0, 1, 2].map(hit); ok(Math.abs(a[1] / a[0] - 1.1) < 0.02 && Math.abs(a[2] / a[0] - 1.2) < 0.02, `GOOD +10, PERFECT +20: ${a}`)
  const hurt = (g) => { const S = FT.begin({ power: 3e3, party: team('forest'), foes: ['wolf'], seed: 77 }), f = FT.unit(S, 'f0'), m = FT.unit(S, 'mage'); m.hp = m.max = 1e6; f.at = S.t; S.turn = 'f0'; f.plan = { k: 'hit', m: 1, t: 'p', to: 'mage', i: 0, say: 'x' }; FT.foeTurn(S, g); return 1e6 - m.hp }, b = [0, 1, 2].map(hurt); ok(b[0] > b[1] && b[1] > b[2] && b[2] > 0, `a parry lessens, never takes all: ${b}`) }

/* ---------- glowing ones ---------- */
{ const a = FT.begin({ power: 3e3, party: team('forest'), foes: ['wolf', 'deer'], seed: 3 }), b = FT.begin({ power: 3e3, party: team('forest'), foes: ['wolf', 'deer'], seed: 3, glow: [true, false] }), q = (s, i) => FT.unit(s, `f${i}`); ok(q(b, 0).max > q(a, 0).max * 1.2 && q(b, 0).atk > q(a, 0).atk * 1.08 && q(b, 0).shMax >= q(a, 0).shMax, 'a glowing one is stronger'); ok(q(b, 1).max === q(a, 1).max, 'its friend is not')
  const f = { ...(await X('lib/farm.js')).emptyFarm(), kills: Object.fromEntries(LANDS.map((l) => [l, 400])) }, night = Date.parse('2026-12-30T16:00:00Z'), noon = Date.parse('2026-12-30T05:00:00Z'), count = (t0) => { let g = 0, all = 0; for (let k = 0; k < 40; k++) { const f2 = { ...f, walk: { sp: Object.fromEntries(L.CHAIN.flatMap((id) => (L.MAPS[id].packs || []).map((p) => [`${id}:${p[0]}`, { g: k, t: 1 }]))) } }; for (const id of L.CHAIN) for (const p of FI.standing(f2, id, t0)) { all += p.mons.length; g += p.glow.filter(Boolean).length } } return [g, all] }
  const [g, all] = count(night), [d] = count(noon), T = (await X('lib/timeOfDay.js')).NIGHT; ok(d === 0, 'nothing glows by day'); ok(Math.abs(g / all - T.glow) < T.glow * 0.25, `by night as often as in the idle hunt: ${(g / all).toFixed(4)} of ${T.glow}`) }

/* ---------- every land is fair ---------- */
const N = +(process.argv[2] || 40), run = (l, sets, mult, bot, tap = 0) => { let w = 0; for (let i = 0; i < N; i++) { const S = FT.begin({ power: land(l) * mult, party: team(l), foes: sets[i % sets.length], seed: i * 7919 + 13, known: Object.fromEntries(D.MAP_BY_ID[l].mons.map((m) => [m.id, 20])) }); w += +B.play(S, B[bot], tap).win } return w / N }
for (const l of LANDS) { const ids = D.normalsOf(D.MAP_BY_ID[l]).map((m) => m.id), packs = ids.map((x, i) => (i % 3 ? [x, ids[(i * 5 + 3) % ids.length]] : [x, ids[(i + 1) % ids.length], ids[(i + 4) % ids.length]])), O = [[D.bossOf(D.MAP_BY_ID[l]).id]]
  const p = run(l, packs, FI.EVEN.pack, 'careful'), c = run(l, O, FI.EVEN.boss, 'careful'), k = run(l, O, FI.EVEN.boss, 'careful', 0.7), b = run(l, O, FI.EVEN.boss, 'basic'); ok(p >= 0.85, `${l}: everyday packs ${p}`); ok(c >= 0.4, `${l}: the boss falls to care ${c}`); ok(k >= 0.8 && k >= c, `${l}: and to care with good taps ${k}`); ok(b <= 0.35, `${l}: not to strikes alone ${b}`); if (process.argv[3]) console.log(l, { p, c, k, b }) }

/* ---------- things and quests of the lands ---------- */
for (const l of LANDS) for (const g of l === 'meadow' ? ['N'] : ['N']) ok(Object.values(C.CRAFTS).some((c) => c.need[`${l}:${g}`]) || Q.QUESTS.some((q) => q.need?.[`${l}:${g}`]), `${l}: everyday trophies are of use`)
ok(C.landsOf('octo').length === 5 && C.lasts({ up: { boots: 9 } }, 'boots', 8) && !C.lasts({ up: { boots: 9 } }, 'boots', 10), 'recipes know their lands, things that last end')
{ const m = Q.marksOf('W1', { won: [{ mon: 'shadow_lord' }, { mon: 'iron_golem', glow: true }, { mon: 'rabbit' }] }); ok(m['walk.q.lordEver'] === 1 && m['walk.q.bosses@W1'] === 1 && m['walk.q.elites@W1'] === 1 && m['walk.q.golem@W1'] === 1 && m['walk.q.glow@W1'] === 1 && m['walk.q.meadow@W1'] === 1, `counters ${JSON.stringify(m)}`) }

/* ---------- sounds ---------- */
{ const src = readFileSync('src/lib/sfx.js', 'utf8'), has = (k) => new RegExp(`(^|[\\s{,])['"]?${k}['"]?: \\(`, 'm').test(src), files = [...readdirSync('src/components/walk').map((f) => `src/components/walk/${f}`), 'src/lib/appSounds.js'], used = new Set(); for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/(?:sfx|touch)\('([a-z_0-9]+)'/g)) used.add(m[1]); for (const k of [...used, ...A.RANK]) ok(has(k), `sound ${k}`)
  const it = (kind, data, deleted = false) => ({ kind, data, deleted }), S = A.soundOf; ok(S(null, it('txn', { kind: 'income' })) === 'a_in' && S(null, it('txn', { kind: 'expense' })) === 'a_out' && S(it('txn', {}), it('txn', {}, true)) === 'a_drop' && S(it('txn', {}, true), it('txn', { kind: 'income' })) === 'a_undo', 'money in, out, thrown away, taken back')
  ok(S(null, it('habitday', { nocarb: true })) === 'a_check' && S(it('habitday', { nocarb: true }), it('habitday', { nocarb: false })) === 'a_uncheck' && S(null, it('rpg', {})) === null, 'ticks, and the game speaks for itself'); ok(A.soundOfChange({}, { a: it('txn', { kind: 'payment' }), b: it('account', {}) }, { a: true, b: true }) === 'a_paid', 'one sound for one act'); ok(A.soundOfChange({}, { a: it('txn', { kind: 'income' }) }, {}) === null, 'a pull is silent') }
console.log(bad ? `FAIL ${bad} of ${n}` : `check-walk-world: ${n}/${n} ok`); await v.close(); process.exit(bad ? 1 : 0)
