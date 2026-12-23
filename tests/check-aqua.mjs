// Aquarium, breeding, collection books, giants and flower crossing (owner 22 Dec 2026): honest odds, no new income,
// nothing dies, old saves keep working, every one of the 100 kinds has a look.
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const src = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const AQ = await s.ssrLoadModule('/src/lib/aqua.js'), HF = await s.ssrLoadModule('/src/lib/herbFish.js'), L = await s.ssrLoadModule('/src/lib/aquaLook.js')
  ok(HF.FISHES.every((f) => L.FISH_LOOK[f.id]) && HF.HERBS.every((h) => L.HERB_LOOK[h.id] && AQ.FLOWER_C[L.HERB_LOOK[h.id].c]), 'every fish and herb has a look')
  { const { existsSync } = await import('node:fs'), at = (n) => existsSync(`public/sprites/${n}.png`); ok(HF.FISHES.every((f) => at(`fish_${f.id}`)) && HF.HERBS.every((h) => at(`herb_${h.id}`)) && AQ.FLOWERS.every((k) => at(`flower_${k.split('|').join('_')}`)), 'every fish, herb and crossed flower has its picture') }
  // breeding
  ok(Object.keys(HF.BREED).every((k) => HF.FISH_SP[k]) && AQ.BREED_LIST.length >= 20 && HF.ZONES.every((z) => z.fish.some((sp) => HF.BREED[sp])), 'every water has fish that can be bred')
  ok(HF.BREED.f_trichopodus_trichopterus.hatch === 4 && HF.BREED.f_betta_splendens.hatch === 7, 'pens already running keep their days')
  for (const [a, b] of [[{}, {}], [{ m: { c: 'red', p: 'n' } }, { m: { c: 'blue', p: 'spot' } }], [{ m: { c: 'gold', p: 'n' } }, { m: { c: 'gold', p: 'glow' } }]]) {
    const N = 20000, c = {}; for (let i = 0; i < N; i++) { const k = AQ.childOf(a, b, `t${i}`); c[k.c] = (c[k.c] || 0) + 1; if (!AQ.COLOURS[k.c] || !AQ.PATTERNS[k.p]) ok(false, 'a real look') }
    const odds = Object.fromEntries(AQ.childOdds(a, b)); ok(Math.abs(Object.values(odds).reduce((x, y) => x + y, 0) - 1) < 1e-9, 'the shown odds add up to 100%')
    for (const k of new Set([...Object.keys(odds), ...Object.keys(c)])) ok(Math.abs((c[k] || 0) / N - (odds[k] || 0)) < 0.012, `shown odds are true: ${k} ${((c[k] || 0) / N).toFixed(3)} vs ${(odds[k] || 0).toFixed(3)}`)
  }
  ok(JSON.stringify(AQ.childOf({}, {}, 'x')) === JSON.stringify(AQ.childOf({}, {}, 'x')), 'the child is fixed when the pen starts')
  // tanks
  const fish = { a: { sp: 'f_channa_striata' }, b: { sp: 'f_danio_rerio' }, c: { sp: 'f_carassius_auratus' } }, T = AQ.tanksOf({ fish, tank: ['a', 'b', 'gone'] })
  ok(T.z0.fish[0] === 'a' && T.z1.fish[0] === 'b' && !T.z4.fish.length && AQ.inTank({ fish, tank: ['a', 'b'] }).size === 2, 'the old show tank opens in the right waters, missing fish are skipped')
  ok(AQ.tanksOf({ fish, aq: { z0: { fish: ['a'], lv: 9, decor: [{ k: 'nope', x: 1 }] } } }).z0.cap === 8 && !AQ.tanksOf({ fish, aq: { z0: { decor: [{ k: 'nope' }] } } }).z0.decor.length, 'bad saves are cleaned')
  ok(AQ.decorOpen({}).length === 5 && AQ.decorOpen({ giants: { z0: 1, z1: 1, z2: 1 } }).includes('ship') && AQ.decorOpen({ feeds: 7 }).includes('shroom'), 'decorations open by collecting')
  // giants, flowers
  ok(!AQ.giantOpen({ dex: {} }, 'z0') && AQ.giantOpen({ dex: Object.fromEntries(HF.ZONE.z0.fish.slice(0, 5).map((x) => [x, {}])) }, 'z0') && AQ.giantKg('z0', 1) === AQ.GIANTS.z0.kg[1] && AQ.giantKg('z0', 0.6) === AQ.GIANTS.z0.kg[0], 'a giant needs 5 kinds; size follows the fight')
  ok(AQ.mixOf('red', 'white') === 'pink' && AQ.mixOf('white', 'red') === 'pink' && AQ.mixOf('blue', 'red') === 'purple' && AQ.mixOf('yellow', 'red') === 'orange', 'colours mix both ways round')
  const reach = new Set(HF.HERBS.map((h) => `${L.herbColour(h.id)}|single`)); for (let r = 0; r < 5; r++) { const l = [...reach]; for (const a of l) for (const b of l) for (let i = 0; i < 30; i++) reach.add(AQ.crossOf(a, b, `${r}${a}${b}${i}`)) } ok(AQ.FLOWERS.every((k) => reach.has(k)), `all ${AQ.FLOWERS.length} flowers can be reached (${reach.size})`)
  ok(!AQ.crossReady({ at: 1000 }, 1000 + 86400000) && AQ.crossReady({ at: 0 }, 2 * 86400000), 'a cross takes two days')
} finally { await s.close() }
const R = src('lib/rpg.js'), body = (name) => { const i = R.indexOf(`const ${name} = `); return R.slice(i, R.indexOf('\n  const ', i + 10)) }
for (const f of ['aqMove', 'aqDecor', 'aqFeed', 'pondGiant', 'herbCross', 'herbCrossTake', 'flowerShow', 'arcadeRecord', 'gardenV3Rush', 'merchV3Rush']) ok(body(f).length > 40 && !/pay\(|addTickets|claimTickets|gold/.test(body(f)), `${f}: pays nothing`)
ok(/pay\(-cost/.test(body('aqUp')) && /pay\(-fee/.test(body('pondBreed')), 'bigger tanks and pens only cost')
ok(/quotaLeft\(pd\.sold, wk, HF\.FISH_SELL_WEEK\)/.test(body('pondSell')), 'bred fish sell inside the same weekly quota')
ok(!/FIAT_|localStorage/.test(src('lib/aqua.js')), 'rules are pure')
console.log(`${n - fails}/${n} aquarium checks passed`)
process.exit(fails ? 1 : 0)
