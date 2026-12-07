// Economy V2 step 3b: runes, shadow training, pet training (drill.js). Fixtures only. Run: node tests/check-drill.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const Dr = await s.ssrLoadModule('/src/lib/drill.js'), S = await s.ssrLoadModule('/src/lib/services.js'), F = await s.ssrLoadModule('/src/lib/farm.js'), P = await s.ssrLoadModule('/src/lib/party.js'), E = await s.ssrLoadModule('/src/lib/equip.js')
  // sockets by rarity and prices (GPT addendum)
  ok([0, 1, 2, 3, 4].map((r) => Dr.socketsOf({ r })).join() === '0,0,1,2,3', 'sockets: Epic 1 / Legend 2 / Immortal 3')
  ok(Dr.RUNE_OPEN.map((x) => `${x.fiat}/${x.shards}`).join() === '2500/5,7500/15,15000/30', 'rune prices 2,500/7,500/15,000 FIAT + 5/15/30 shards')
  ok(Dr.runeNext({ r: 2, rn: ['power'] }) === null && Dr.runeNext({ r: 3, rn: ['power'] }).fiat === 7500, 'next socket price / full item')
  ok(Dr.SHADOW_TRAIN.map((x) => `${x.fiat}/${x.fights}`).join() === '1000/300,2500/1000,5000/3000', 'shadow training prices and battles')
  ok(Dr.PET_TRAIN.join() === '500,1500,4000', 'pet training prices')
  // every shadow and pet maps to a real channel with values
  for (const x of F.SHADOWS) ok(Dr.DRILL_V[Dr.shadowCh(x.id)], `shadow ${x.id} channel`)
  const PK = { legendMat: 'mat', legendRare: 'rare', shadowPower: 'power', shadowGuard: 'win', xpPct: 'xp', shadowMana: 'mana', stamina: 'stamina', legendQuake: 'free' }
  for (const [id, x] of Object.entries(P.PET_PERK)) ok(Dr.petCh(id) === PK[x.key], `pet ${id} trains its own perk channel`)
  // runes count only on worn items of members in the party, never past the item's sockets
  const it = (u, r, rn) => ({ u, b: E.EQ_ITEMS[0].id, r, o: [], rn })
  const farm = { eq: { bag: [it('a', 3, ['power', 'power']), it('b', 2, ['mat', 'rare']), it('c', 4, ['win'])], worn: { knight: { weapon: 'a', body: 'b' }, mage: { body: 'c' } } } }
  const r1 = Dr.drillRaw(farm, [])
  ok(r1.power === 2 && r1.mat === 1 && !r1.rare, `sockets past the rarity are ignored (${JSON.stringify(r1)})`)
  ok(!Dr.drillRaw(farm, ['healer']).win && Dr.drillRaw(farm, ['mage']).win === 0.5, 'runes of a member outside the party do not count')
  // shadow training: only fielded, trained, first two
  const sf = { shadows: { sh_samurai: 1, sh_dragon: 1, sh_frost: 1 }, shadowWorn: ['sh_samurai', 'sh_dragon', 'sh_frost'], shadowTrain: { sh_samurai: 3, sh_dragon: 1, sh_frost: 3 } }
  ok(Dr.shadowActive(sf).join() === 'sh_samurai,sh_dragon', 'only the first two trained shadows count')
  const r2 = Dr.drillRaw(sf)
  ok(r2.power === 4 && !r2.win, `shadow training values (${JSON.stringify(r2)})`)
  ok(Dr.shadowNext({ shadowTrain: { sh_frost: 3 } }, 'sh_frost') === null && Dr.shadowNext({ shadowFights: { sh_frost: 50 } }, 'sh_frost').have === 50, 'next tier / max tier')
  // pet training counts only for the pet that walks with the party
  ok(Dr.drillRaw({ petTrain: { pet_drake: 3 } }, [], 'pet_drake').power === 3 && !Dr.drillRaw({ petTrain: { pet_drake: 3 } }, [], 'pet_fox').power, 'pet training follows the equipped pet')
  ok(Dr.drillRaw({ petTrain: { pet_piggy: 3 } }, [], 'pet_piggy').stamina === 2, 'piggy trains stamina')
  // the shared cap holds when everything stacks (30 power runes + shadows + pet + training hall)
  const bag = Array.from({ length: 10 }, (_, i) => it('u' + i, 4, ['power', 'power', 'power']))
  const worn = { knight: Object.fromEntries(bag.map((x, i) => ['s' + i, x.u])) }
  const big = { eq: { bag, worn }, ...sf, petTrain: { pet_drake: 3 }, train: { stat: 'str', adv: true, until: '2999-01-01' } }
  const fx = S.econFx(big, '2026-12-07', [], 'pet_drake')
  ok(fx.econRaw.power > 30 && fx.econPower === 15, `power capped at 15% (raw ${fx.econRaw.power})`)
  const fx2 = S.econFx({ petTrain: { pet_piggy: 3, pet_phoenix: 3 }, shadows: { sh_monk: 1 }, shadowWorn: ['sh_monk'], shadowTrain: { sh_monk: 3 } }, '2026-12-07', [], 'pet_phoenix')
  ok(fx2.econFree === 3 && fx2.econRaw.free === 3, `free strike channel ${fx2.econFree}`)
  ok(S.econFx({ petTrain: { pet_piggy: 3 } }, '2026-12-07', [], 'pet_piggy').econStamina === 2, 'stamina channel reaches econFx')
  ok(S.econFx({ petTrain: { pet_bunny: 3 } }, '2026-12-07', [], 'pet_bunny').econXp === 6, 'xp channel reaches econFx')
  // raid front line: only fielded shadows, 2 slots, +5% for fighting specialists
  const fl = { shadows: { sh_samurai: 1, sh_boxer: 1, sh_frost: 1 }, shadowWorn: ['sh_samurai', 'sh_boxer', 'sh_frost'], shadowFront: ['sh_boxer', 'sh_samurai', 'sh_frost'] }
  ok(Dr.frontLine(fl).join() === 'sh_boxer,sh_samurai' && Dr.frontBonus(fl) === 5, `front line 2 slots, boxer (trophy) adds nothing (${Dr.frontBonus(fl)})`)
  ok(Dr.frontBonus({ ...fl, shadowFront: ['sh_samurai', 'sh_frost'] }) === 10 && Dr.frontBonus({ ...fl, shadowWorn: [], shadowFront: ['sh_samurai'] }) === 0, 'front bonus max +10%, only fielded')
  // drop rates untouched
  ok(F.LOOT.shard.normal === 0.0045 && E.EQ_DROP.normal === 0.01 && E.RARITY.map((r) => r.drop).join() === '70,22,7,1,0', 'drop rates unchanged')
} finally { await s.close() }
console.log(`check-drill: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
