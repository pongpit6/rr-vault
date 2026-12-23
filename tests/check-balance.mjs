// Balance of 23 Dec 2026: every map pays more than the last, equipment has identity, bad luck ends, shadows and pets are worth their price.
// Run: node tests/check-balance.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const D = await s.ssrLoadModule('/src/lib/farmData.js'), F = await s.ssrLoadModule('/src/lib/farm.js'), E = await s.ssrLoadModule('/src/lib/equip.js'), P = await s.ssrLoadModule('/src/lib/party.js'), G = await s.ssrLoadModule('/src/lib/forge.js'), T = await s.ssrLoadModule('/src/lib/town.js'), W = await s.ssrLoadModule('/src/lib/power.js')
  // worth of an everyday win on each map (trophy + materials at the live odds)
  const worth = D.MAPS.map((m) => { const x = D.normalsOf(m); return F.LOOT.trophy * D.trophyPrice(x[0]) + F.LOOT.mat * x.reduce((t, q) => t + Object.entries(q.mats).reduce((a, [k, w]) => a + D.MATS[k].price * w, 0), 0) / x.length })
  worth.forEach((v, i) => i && ok(v > worth[i - 1] * 1.02, `${D.MAPS[i].id} pays more than ${D.MAPS[i - 1].id} (${worth[i - 1].toFixed(2)} → ${v.toFixed(2)})`))
  ok(worth[7] / worth[0] < 4, 'the last map is not a gold mine')
  ok(F.LOOT.shard.normal === 0.0045 && E.EQ_DROP.normal === 0.01 && E.RARITY[3].drop === 1, 'drop odds of gold shards and equipment are untouched')
  // equipment
  const it = (b, r, o = []) => ({ u: b + r, b: `eq_${b}`, r, o })
  ok(E.powerOf(it('shadow_sword', 2)) >= 2.9 * E.powerOf(it('shadow_headTop', 2)), 'a weapon weighs about three hats')
  ok(E.EQ_KINDS.every((k) => E.KIND_WEIGHT[k] || E.innateOf(it(`mine_${k}`, 1))), 'every kind of piece is good at something')
  const wear = (map, r, k = 10) => { const f = { eq: { bag: [], worn: {} } }; for (const m of ['knight', 'healer', 'mage', 'ranger']) { f.eq.worn[m] = {}; E.EQ_SLOTS.slice(0, k).forEach((sl) => { const kind = sl === 'weapon' ? E.WEAPON_OF[m] : sl.startsWith('acc') ? 'acc' : sl, u = m + sl; f.eq.bag.push({ u, b: `eq_${map}_${kind}`, r, o: [] }); f.eq.worn[m][sl] = u }) } return f }
  ok(E.setOf([]).bonus === 0 && E.setOf(wear('mine', 0).eq.bag.slice(0, 2)).step === 0 && E.setOf(wear('mine', 0).eq.bag.slice(0, 3)).bonus === 0.1 && E.setOf(wear('mine', 0).eq.bag.slice(0, 10)).bonus === 0.5, 'set steps at 3, 6 and 9 pieces')
  ok(E.eqFx(wear('shadow', 2)).eqPower > E.eqFx(wear('shadow', 1)).eqPower && E.eqFx(wear('shadow', 4)).eqPower <= E.EQ_POWER_CAP, 'Epic still beats Rare on the last map, inside the cap')
  for (const o of E.EQ_OPTS) ok(E.eqFx(wear('shadow', 4))[`eq${o.k[0].toUpperCase()}${o.k.slice(1)}`] <= o.cap, `a full Immortal set stays inside the cap of ${o.k}`)
  ok(E.eqPoints(wear('mine', 1)) === Math.round(wear('mine', 1).eq.bag.reduce((t, x) => t + E.powerOf(x), 0) * 1.5), 'points shown include the set bonus')
  // bad luck ends
  const tries = (p, a) => { let e = 0, q = 1; for (let i = 0; q > 1e-9 && i < 99; i++) { e += q; q *= 1 - Math.min(1, p + a * i) } return e }
  ok(E.immortalP({ luck: 18 }) >= 1 - 1e-9 && E.upgradeCost({ b: 'eq_mine_sword', r: 2, luck: 8 }).p >= 1 - 1e-9, 'enough misses make it certain')
  ok(E.IMMORTAL.shards * tries(E.IMMORTAL.p, E.EQ_LUCK.imm) < 320, 'an Immortal is a long goal, not an impossible one')
  ok(F.enhStep(9, 3).p === 0.2 + 3 * F.LUCK_PP && F.enhStep(9).p === 0.2 && F.enhStep(10, 5) === null, 'enhancing: misses add up at that step only')
  ok(F.enhLuck({ enh: { ring: 6 }, enhLuck: { ring: { 7: 2, 8: 5 } } }, 'ring') === 2, 'luck is read for the step being tried')
  // the hammer
  ok(G.focusPp(6) === 0.06 && G.focusPp(99) === 0.06 && G.focusPp(-3) === 0 && G.focusPp('x') === 0, 'blows add at most 6 points')
  ok(G.judge(0.5).q === 'perfect' && G.judge(0.6).q === 'good' && G.judge(0.9).q === 'miss', 'blows are judged by place')
  for (let t = 0; t < 9; t += 0.13) for (let i = 0; i < 3; i++) { const x = G.markerAt(t, i); ok(x >= 0 && x <= 1, 'marker stays on the bar') }
  // shadows: the dearest is worth the most against a boss or in power; second effects are read
  const fx = F.shadowFx({ shadows: { sh_dragon: 1, sh_astro: 1 }, shadowWorn: ['sh_dragon', 'sh_astro'] })
  ok(fx.shadowPower === 20 && fx.shadowGuard === 9 && fx.shadowRaid === 30, `second effects add up (${JSON.stringify(fx)})`)
  for (const x of F.SHADOWS) for (const v of [x.val, ...Object.values(x.also || {})]) ok(x.text.includes(`+${v}`) || x.text.includes(`${v}%`), `${x.id}: the text says ${v}`)
  ok(W.SHADOW_CAP >= 44, 'three power shadows all count')
  // pets
  for (const id of Object.keys(P.PET_PERK)) ok(P.petPerkOf(id, 2, true).value > P.petPerkOf(id, 2).value && P.petPerkOf(id, 3).value > P.petPerkOf(id, 1).value, `${id}: growing and playing both help`)
  // land
  const L = T.LAND.slice(1).map((x) => x.townPct); ok(L.every((v, i) => !i || v > L[i - 1]), 'every land level adds town income')
} catch (e) { fails++; console.log(e) }
console.log(`${n - fails}/${n} balance checks passed`); await s.close(); process.exit(fails ? 1 : 0)
