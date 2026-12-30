/** 24 sets of costumes for four: every picture is there and fits, a piece is paid once on any number of devices, looks never reach a number of a fight (lib/costumes.js). node tests/check-costumes.mjs */
import { createServer } from 'vite'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
const v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' }), X = (f) => v.ssrLoadModule(`/src/lib/${f}`)
const C = await X('costumes.js'), N = await X('walk/need.js'), D = await X('farmData.js'), F = await X('farm.js'), GM = await X('gameMerge.js'), H = await X('heroStage.js'), S = await X('spriteSheets.js'), R = await X('walk/receipts.js')
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log('✗', t) } }
const png = (f) => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)] }, SP = ['hero', 'healer', 'mage', 'ranger'], DIR = 'public/sprites/cos'
/* the sets */
ok(C.SET_IDS.length === 24, '24 sets'); for (const m of Object.keys(C.PRICE)) ok(C.SET_IDS.filter((s) => C.SETS[s].land === m).length === 3, `three sets of ${m}`)
ok(new Set(C.SET_IDS.map((s) => C.SETS[s].th)).size === 24 && new Set(C.SET_IDS.map((s) => C.SETS[s].cry)).size === 24, 'names and calls differ')
const sfx = readFileSync('src/lib/sfx.js', 'utf8')
for (const s of C.SET_IDS) {
  const x = C.SETS[s]
  ok(x.mats.every((k) => D.MATS[k] && !D.MATS[k].rare) && x.mats[0] !== x.mats[1], `${s}: two everyday materials`); ok(x.mats.every((k) => D.MAP_BY_ID[x.land].mats.includes(k)), `${s}: ${x.mats} drop in ${x.land}`)
  ok(sfx.includes(`  team_${x.tune}: `), `${s}: its tune`); ok(x.txt.length <= 70 && x.cry.length <= 26 && x.c.length === 3, `${s}: short texts`)
  for (const p of SP) {
    for (const k of C.POSES) { const name = `cos/${s}_${p}_${k}`, sh = S.SHEETS[name], f = `public/sprites/${name}.png`; if (!existsSync(f)) { ok(false, `missing ${f}`); continue } const [w, h] = png(f); ok(sh && w === sh.w * sh.n && h === sh.h, `${name}: ${w}×${h}`); ok(Math.max(...sh.seq) < sh.n, `${name}: frames`) }
    ok(existsSync(`${DIR}/${s}_${p}_big.png`), `large picture ${s} ${p}`)
  }
}
if (existsSync(DIR)) ok(readdirSync(DIR).every((f) => { const [s, p, k] = f.slice(0, -4).split('_'); return C.SETS[s] && SP.includes(p) && [...C.POSES, 'big'].includes(k) }), 'no stray pictures')
/* paying */
const farm = (o = {}) => ({ ...F.emptyFarm(), bag: Object.fromEntries([...D.MAPS.flatMap((m) => m.mons.map((x) => [`t:${x.id}`, x.kind === 'normal' ? 4 : 5])), ...Object.keys(D.MATS).map((k) => [k, 30])]), walk: { rc: {} }, ...o })
const f0 = farm(), r = C.tailor(f0, 1000, 'anime', 'healer', 1e12), need = C.needOf('anime')
ok(r && r.fiat === C.fiatOf('anime') && C.owns(r.farm, 'anime', 'healer') && r.farm.cos.worn.healer === 'anime', 'cut and worn at once')
for (const [k, q] of Object.entries(need)) ok(N.haveOf(k, f0.bag) - N.haveOf(k, r.farm.bag) === q, `${k} −${q}`)
ok(D.MAP_BY_ID.meadow.mons.filter((m) => m.kind === 'normal').every((m) => r.farm.bag[`t:${m.id}`] >= 1), 'from the largest pile, no kind used up while others have more')
ok(!C.tailor(r.farm, 1000, 'anime', 'healer'), 'not twice'); ok(!C.tailor(f0, C.fiatOf('anime') - 1, 'anime', 'healer'), 'not without the money'); ok(!C.tailor(farm({ bag: {} }), 1e6, 'anime', 'healer') && !C.tailor(f0, 1e6, 'nope', 'healer') && !C.tailor(f0, 1e6, 'anime', 'nobody'), 'not out of nothing')
ok(Object.values(R.settle ? r.farm.bag : {}).every((q) => q >= 0), 'nothing below zero')
/* wearing */
{ let f = C.wear(r.farm, { knight: 'anime', healer: 'anime' }); ok(C.wornOf(f).knight === null && C.wornOf(f).healer === 'anime', 'only what he has'); ok(C.wornOf(C.wear(f, { healer: null })).healer === null, 'off again'); let g = f, fiat = 1e6; for (const w of C.WHO) { const q = C.tailor({ ...g, bag: farm().bag }, fiat, 'anime', w); if (q) g = q.farm } ok(C.teamSet(g) === 'anime' && C.countOf(g, 'anime') === 4, 'the whole team'); ok(C.teamSet(C.wear(g, { mage: null })) === null && C.teamSet(C.wear(g, { mage: null }), ['knight', 'healer', 'ranger']) === 'anime' && C.teamSet(g, ['knight']) === null, 'counted by those who are there') }
/* pictures by name */
H.setHeroStage(3); H.setHeroSkin('skin_ninja'); H.setDress({ hero: null, healer: 'samurai' }); ok(H.heroSheet('hero_idle') === 'skin_ninja_idle' && H.heroSheet('healer_walk') === 'cos/samurai_healer_walk' && H.heroSheet('mage_walk') === 'mage_walk', 'only who wears one')
H.setDress({ hero: 'thai' }); ok(H.heroSheet('hero_jump') === 'cos/thai_hero_win' && H.heroSheet('hero_roll') === 'cos/thai_hero_walk' && H.sitSheet('hero') === 'cos/thai_hero_sit' && H.bigPic('knight') === 'cos/thai_hero_big' && H.bigPic('mage') === 'big/mate_mage', 'over the skin, everywhere'); H.setDress({}); ok(H.heroSheet('hero_idle') === 'skin_ninja_idle' && H.sitSheet('healer') === 'camp_sit_healer', 'and the skin again')
for (const s of C.SET_IDS) for (const p of SP) for (const k of ['idle', 'atk', 'hurt', 'faint']) if (S.SHEETS[`${p}_${k}`]) ok(S.SHEETS[`cos/${s}_${p}_${k}`].n === S.SHEETS[`${p}_${k}`].n, `${s} ${p} ${k}: as many frames as the usual strip`)
/* two devices */
const D0 = (f, fiat) => ({ farm: f, fiat }), cut = (d, s, w, t) => { const q = C.tailor(d.farm, d.fiat, s, w, t); return D0(q.farm, d.fiat - q.fiat) }, mrg = (b, l, r2) => GM.mergeGame3(b, { data: l, rev: 2 }, { data: r2, rev: 3 }).data
{ const b = D0(farm(), 5000), l = cut(b, 'anime', 'knight', 2e12), r2 = cut(b, 'anime', 'knight', 2e12 + 5), m = mrg(b, l, r2); ok(C.owns(m.farm, 'anime', 'knight') && m.fiat === 5000 - 120, `the same piece on both: paid once (${m.fiat})`); for (const k of Object.keys(need)) ok(N.haveOf(k, m.farm.bag) === N.haveOf(k, l.farm.bag), `the same piece: ${k} once`) }
{ const b = D0(farm(), 5000), l = cut(b, 'anime', 'knight', 2e12), r2 = cut(b, 'thai', 'mage', 2e12 + 5), m = mrg(b, l, r2); ok(C.owns(m.farm, 'anime', 'knight') && C.owns(m.farm, 'thai', 'mage') && m.fiat === 5000 - 240, `two pieces: both there and both paid (${m.fiat})`); ok(N.haveOf('meadow:N', m.farm.bag) === N.haveOf('meadow:N', b.farm.bag) - 42, 'and their trophies') }
{ const bag = {}; for (const [k, q] of Object.entries(C.needOf('anime'))) bag[N.needIcon(k, {})] = q; for (const [k, q] of Object.entries(C.needOf('thai'))) if (!N.isTrophy(k)) bag[k] = Math.max(bag[k] || 0, q); const b = D0(farm({ bag }), 5000), l = cut(b, 'anime', 'knight', 2e12), r2 = cut(b, 'thai', 'mage', 2e12 + 5), m = mrg(b, l, r2); ok(+C.owns(m.farm, 'anime', 'knight') + +C.owns(m.farm, 'thai', 'mage') === 1 && m.fiat === 5000 - 120 && Object.values(m.farm.bag).every((q) => q >= 0), `things for one piece only: one piece, one price (${m.fiat})`) }
{ const b = D0(farm({ bag: { ...farm().bag } }), 5000), l = cut(b, 'anime', 'knight', 2e12), lost = { ...l.farm, bag: { ...b.farm.bag }, cos: { own: {}, worn: {} }, walk: { rc: { 'cos:anime:knight': { t: 2e12, add: {}, no: 1 } } } }, q = C.tailor(lost, 5000, 'anime', 'knight', 2e12 + 9); ok(q && q.farm.walk.rc['cos:anime:knightx'], 'an undone piece may be cut again')
  const m = mrg(D0(lost, 5000), D0(q.farm, 4880), cut(D0(lost, 5000), 'anime', 'knight', 2e12 + 20)); ok(C.owns(m.farm, 'anime', 'knight') && m.fiat === 4880, `and is paid once then (${m.fiat})`) }
/* forgotten receipts, and money that cancels out */
{ const bag = {}; for (const [k, q] of Object.entries(C.needOf('anime'))) bag[N.needIcon(k, {})] = q; const b = D0(farm({ bag }), 5000), hunt = (d, tag) => { let f = d.farm; for (let i = 0; i < 300; i++) f = R.settle(f, `w:f1:${tag}${i}:0`, { add: { 'kills.forest': 1 }, t: 2e12 + 1000 + i }); return D0(f, d.fiat) }
  const m = mrg(b, hunt(cut(b, 'anime', 'knight', 2e12), 'a'), hunt(cut(b, 'anime', 'mage', 2e12 + 5), 'b')); ok(+C.owns(m.farm, 'anime', 'knight') + +C.owns(m.farm, 'anime', 'mage') === 1 && m.fiat === 4880, `after 300 hunts each still one piece for one price (${m.fiat})`) }
{ const b = D0(farm(), 5000), sell = (d) => D0(R.settle(d.farm, 'w:f1:zz:0', { add: { 'kills.forest': 1 }, fiat: 120, t: 2e12 + 50 }), d.fiat + 120), m = mrg(b, sell(cut(b, 'anime', 'knight', 2e12)), sell(cut(b, 'thai', 'mage', 2e12 + 5))); ok(C.owns(m.farm, 'anime', 'knight') && C.owns(m.farm, 'thai', 'mage') && m.fiat === 5000 - 240 + 120, `a piece of the same price as a sale both saw (${m.fiat})`) }
/* no number of a fight or of the economy may read a costume */
for (const f of ['farm.js', 'party.js', 'combat.js', 'equip.js', 'town.js', 'world.js', 'walk/fight.js', 'walk/fighters.js', 'walk/field.js', 'walk/lease.js', 'camp.js']) if (existsSync(`src/lib/${f}`)) ok(!/\bcos\??\.(own|worn)|costumes'/.test(readFileSync(`src/lib/${f}`, 'utf8')), `${f} knows nothing of costumes`)
console.log(`${n - bad}/${n} ok`); await v.close(); process.exit(bad ? 1 : 0)
