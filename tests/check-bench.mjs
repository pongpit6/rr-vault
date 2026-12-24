/** คลังช่าง: things, harvests, stars, weapons, gear from parts, potions, the bridge to the hunt. node tests/check-bench.mjs */
import { createServer } from 'vite'
const S = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' }), L = (f) => S.ssrLoadModule(`/src/lib/${f}.js`)
const B = await L('bench')
const { econFx, V2_CAP } = await L('services')
const { mergeGame3 } = await L('gameMerge')
const { joinXp, fighter } = await L('ring')
const { pondCast } = await L('herbFish')
const { EQ_KINDS, RARITY } = await L('equip')
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m) } }
const D = '2026-12-24', rng = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
// every thing is given by one game and used by another
for (const g of B.GAMES) { ok(B.GIVES[g]?.length, `${g} gives`); ok(B.STAR_FX[g], `${g} star effect`); if (!['delve', 'brawl'].includes(g)) ok(B.TOOLS[g]?.[0] && !B.TOOLS[g][0].cost, `${g}: first tool free`) }
const uses = new Set(['bait', 'seed', 'oil', 'core', 'glass', ...Object.keys(B.WPN_COST), 'scale', 'dust', ...Object.values(B.UPS).map((u) => u.it), ...Object.values(B.MOVES).flatMap((m) => Object.keys(m.cost || {})), ...Object.values(B.TOOLS).flat().flatMap((t) => Object.keys(t.cost || {}))])
for (const [k, it] of Object.entries(B.ITEMS)) { ok(uses.has(k), `${k} has a use`); ok(B.GIVES[it.from].includes(k), `${k} comes from ${it.from}`) }
for (const g of B.GAMES) for (const t of B.TOOLS[g] || []) if (t.cost) ok(Object.keys(t.cost).every((k) => B.ITEMS[k]), `${g}:${t.id} cost exists`)
// harvests: 3 a day, one more for each habit, at most 8; nothing after that
{ let f = {}, got = 0; for (let i = 0; i < 20; i++) { const r = B.settle(f, { game: 'delve', map: 'mine', q: 0.95, won: true, grade: 'S', stage: true, mission: true }, { day: D, habits: 2, rnd: rng(i) }); f = r.f; if (r.gain) got++ } ok(got === 5, `2 habits = 5 harvests (${got})`); ok(B.starsAt(f, 'delve', 'mine') === 3, 'three stars'); ok(f.bench.part.mine === 10 && f.eq.shards === 10, 'parts and shards of S runs'); ok(B.runsLeft(f, D, 2) === 0 && B.runsLeft(f, '2026-12-25', 0) === 3 && B.runsMax(20) === 8, 'a new day, and the ceiling') }
{ const r = B.settle({}, { game: 'pot', map: 'meadow', q: 0.2, won: false, grade: 'D', stage: true, brew: 'xp' }, { day: D }); ok(r.gain.pot.xp === 1 && !Object.keys(r.gain.part).length && r.fresh === 0, 'a lost run still gives one thing, no star') }
{ const f = { bench: { stars: { pot: { meadow: { a: 1, b: 1 } } } } }, r = B.settle(f, { game: 'pot', map: 'meadow', q: 0.6, won: true, grade: 'B', stage: true, mission: true }, { day: D }); ok(B.starsAt(r.f, 'pot', 'meadow') === 3 && r.fresh === 1, 'stars are collected over several runs') }
ok(B.stageWhy({}, 'pot', 'forest') && !B.stageWhy({ bench: { stars: { pot: { meadow: { a: 1 } } } } }, 'pot', 'forest') && B.stageWhy({}, 'pot', 'meadow', []) , 'stages open one after another, on open lands')
// weapons
{ let f = { bench: { it: { ore: 5, steel: 3, rune: 2, dust: 28, scale: 12 } } }, r = B.forgeWeapon(f, { k: 'spear', el: 'fire', grade: 'S', name: ' หอกแรก ' }); ok(r && r.w.q === 4 && r.w.name === 'หอกแรก' && r.f.bench.on === r.u, 'forged and worn'); f = r.f; ok(!B.forgeWeapon(f, { k: 'spear', el: 'fire' }), 'no ore, no weapon'); for (let i = 0; i < 4; i++) f = B.enchant(f, r.u).f; ok(f.bench.wp[r.u].lv === 5 && f.bench.it.dust === 0 && !B.enchant(f, r.u), 'level 5 takes 28 dust'); for (let i = 0; i < 3; i++) f = B.polish(f, r.u).f; ok(!B.polish(f, r.u) && f.bench.it.scale === 0, 'polished three times'); ok(B.benchRaw(f, D).power === 3, 'fire at level 5: power 3'); ok(B.kitOf(f, 'delve').pow === 0.25 && B.kitOf(f, 'delve').wpn.k === 'spear', 'a masterpiece is 25% stronger in the delve'); ok(!B.meltWeapon(f, r.u), 'the worn one does not melt'); f = B.wearWeapon(f, r.u).f; ok(B.meltWeapon(f, r.u).gain.it.ore === 2, 'melting gives a part back') }
// potions
{ let f = { bench: { pot: { power: 2 } }, herb: { flowers: { 'red|single': { n: 1 } } } }; f = B.drink(f, 'power', D, '2026-12-25').f; ok(B.benchRaw(f, D).power === 5 && !B.benchRaw(f, '2026-12-25').power && !B.drink(f, 'power', D, '2026-12-25'), 'one potion a day, until midnight'); const g = B.drink(f, 'power', '2026-12-25', '2026-12-26', 'red|single').f; ok(B.benchRaw(g, '2026-12-26').power === 5 && B.flowersLeft(g, 'red|single') === 0, 'a flower makes it two days') }
// gear
{ let f = { bench: { part: { snow: 400 } } }; const rar = [0, 0, 0, 0]; for (let i = 0; i < 20; i++) { const r = B.makeGear(f, { map: 'snow', kind: EQ_KINDS[i % 12], grade: 'S' }, { rnd: rng(i * 7 + 1) }); f = r.f; rar[r.it.r]++; ok(r.it.r >= ((i + 1) % 10 ? 1 : 2), 'S: at least Rare, every tenth at least Epic') } ok(f.eq.bag.length === 20 && f.bench.part.snow === 0 && !B.makeGear(f, { map: 'snow', kind: 'sword' }), 'twenty parts a piece') }
ok(B.gearOdds('C', false).every((x, i) => Math.abs(x - RARITY[i].drop) < 1e-9), 'plain hammering = the odds of a drop'); for (const g of ['C', 'A', 'S']) for (const t of [false, true]) ok(Math.abs(B.gearOdds(g, t).reduce((a, x) => a + x, 0) - 100) < 1e-9, 'odds add up')
// the hunt: everything maxed never passes the shared ceiling
{ const stars = Object.fromEntries(B.GAMES.map((g) => [g, Object.fromEntries(B.LANDS.map((m) => [m, { a: 1, b: 1, c: 1 }]))])), f = { bench: { stars, wp: { a: { k: 'sword', el: 'fire', lv: 5, q: 4 } }, on: 'a', drink: { k: 'power', to: D } }, bossKills: { meadow: 1, forest: 1, mine: 1 }, souv: ['king_slime', 'ent', 'iron_golem'] }, x = econFx(f, D), raw = B.benchRaw(f, D); ok(raw.power === 8 && raw.win === 1.5 && raw.boss > 3, `raw ${JSON.stringify(raw)}`); ok(x.econPower <= V2_CAP.power && x.econBoss <= V2_CAP.kind && x.econMana <= V2_CAP.mana && x.econStamina <= V2_CAP.stamina, 'inside the ceiling'); ok(JSON.stringify(econFx({}, D)) === JSON.stringify(econFx({ bench: {} }, D)), 'an empty bench changes nothing') }
// claims, once
{ let f = { act: { chase: { stars: 2 } } }; const ctx = { trophies: ['a', 'b'], nightmare: { mine: 2 } }; ok(B.claimsOf(f, ctx).length === 3, 'three things wait'); f = B.claim(f, ctx, 'chase', 'forest').f; f = B.claim(f, ctx, 'nm').f; f = B.claim(f, ctx, 'trophy').f; ok(f.eq.shards === 14 && f.bench.part.forest === 10 && f.bench.part.mine === 20 && !B.claimsOf(f, ctx).length, 'taken once'); const g = B.recordGift(f, D); ok(g && !B.recordGift(g.f, D), 'one shard a day for a record') }
// pets and monsters
ok(B.joyMul(0) === 1.25 && B.joyMul(7) === 1.3 && B.joyMul(100) === 1.4 && B.joyNext(5).days === 2 && !B.joyNext(100), 'the closer, the more'); ok(B.awakeCost(0, 5) === 3 && B.awakeCost(4, 5) === 12 && B.awakeCost(5) === null, 'awakening')
{ const a = fighter('rabbit', { lv: 10 }), b = fighter('rabbit', { lv: 10, bond: 60, aw: 5 }); ok(b.atk > a.atk * 1.28 && b.max > a.max * 1.3 && b.start === 1 && b.sk === 1.25, 'hearts and awakening count'); ok(joinXp({ team: [], own: {} }) >= 0, 'ring stands') }
// the magic bait only changes a cast that uses it
{ let c = 0, r = 0, r2 = 0; for (let i = 0; i < 3000; i++) { const a = pondCast({}, `d${i}`, 0, 'z0'), b = pondCast({}, `d${i}`, 0, 'z0', true); if (a.rarity === 'common') c++; if (['rare', 'epic'].includes(a.rarity)) r++; if (['rare', 'epic'].includes(b.rarity)) r2++ } ok(Math.abs(c / 3000 - 0.45) < 0.03, 'odds without bait unchanged'); ok(r2 > r * 1.3, `with bait rare fish ${r} → ${r2}`) }
// two devices: spent here, earned there
{ const base = { bench: { it: { ore: 5 } } }, m = mergeGame3({ farm: base }, { data: { farm: { bench: { it: { ore: 2 } } } }, rev: 1 }, { data: { farm: { bench: { it: { ore: 7 } } } }, rev: 2 }); ok(m.data.farm.bench.it.ore === 4, 'merge adds opposite changes') }
// spare things: swapped, heaped, brewed; a second rune; and never for free
{ const f = { bench: { it: { oil: 14, scale: 8, mark: 6, rune: 2 }, wp: { a: { k: 'sword', el: 'fire', q: 2, lv: 5, pol: 0 } }, on: 'a' } }, s = B.swap(f, 'oil', 'core'), h = B.heap(f, 'oil', 'meadow'), w = B.brew(f, 'power'), r = B.secondRune(f, 'a', 'ice')
  ok(s.f.bench.it.core === 1 && s.f.bench.it.oil === 11, 'three for one'); ok(!B.swap(f, 'oil', 'oil') && !B.swap(f, 'dust', 'ore'), 'not for itself, not from nothing')
  ok(h.f.bench.it.oil === 4 && h.f.bench.part.meadow === 2 && h.f.eq.shards === 1, 'ten for parts and a shard'); ok(w.f.bench.pot.power === 1 && w.f.bench.it.scale === 4, 'a potion from scales')
  ok(r.f.bench.wp.a.el2 === 'ice' && r.f.bench.it.mark === 0, 'second rune slot'); ok(!B.secondRune(f, 'a', 'fire') && !B.secondRune(s.f, 'zz', 'ice'), 'not the same rune twice'); const raw = B.benchRaw(r.f, 'x'); ok(raw.power === 3 && raw.win === 0.5, `the second rune is half as strong in the hunt (${raw.power}/${raw.win})`)
  ok(B.kitOf(r.f, 'brawl').wpn.el2 === 'ice', 'and whole in the games') }
await S.close(); console.log(`${n - bad}/${n} ok`); process.exit(bad ? 1 : 0)
