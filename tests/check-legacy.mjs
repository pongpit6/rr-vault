// Economy V2 step 4: town projects, GOLD collectibles, legacy research (legacy.js). Fixtures only. Run: node tests/check-legacy.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const L = await s.ssrLoadModule('/src/lib/legacy.js'), S = await s.ssrLoadModule('/src/lib/services.js'), T = await s.ssrLoadModule('/src/lib/town.js')
  ok(L.PROJECTS.reduce((t, p) => t + p.fiat, 0) === 315000, 'town projects total 315,000 FIAT')
  ok(L.PROJECTS.map((p) => p.land).join() === '2,3,4,4,5', 'land gates 2/3/4/4/5')
  ok(L.GOLD_ITEMS.reduce((t, x) => t + x.gold, 0) === 138 && L.GOLD_ITEMS.length === 8, '8 GOLD collectibles = 138 GOLD')
  const all = { projects: Object.fromEntries(L.PROJECTS.map((p) => [p.id, '2026-12-07'])) }
  ok(L.projectHappy(all) === 15 && L.projectHappy({}) === 0, 'hall of fame +5, cathedral +10 happiness')
  ok(L.researchDiscount(all) === 0.05 && L.academyDiscount(all) === 0.1 && L.stallBonus(all) === 2, 'archive 5%, institute 10%, museum +2 stall')
  ok(L.discounted(56500, 0.1) === 50850, 'academy discount math')
  // cathedral stays inside the shared cap
  const fx = S.econFx({ petTrain: { pet_piggy: 3 } }, '2026-12-07', [], 'pet_piggy', L.projectRaw(all))
  ok(fx.econStamina === 4 && fx.econMana === 2, `cathedral stamina/mana reach econFx (${fx.econStamina}/${fx.econMana})`)
  const fx2 = S.econFx({ train: { stat: 'wis', adv: true, until: '2999-01-01' }, petTrain: { pet_turtle: 3 }, shadows: { sh_sun: 1, sh_mage: 1 }, shadowWorn: ['sh_sun'], shadowTrain: { sh_sun: 3 } }, '2026-12-07', [], 'pet_turtle', L.projectRaw(all))
  ok(fx2.econMana === 6, `mana with cathedral capped at 6 (raw ${fx2.econRaw.mana})`)
  // town happiness includes projects
  const t0 = T.computeTown({ town: { hall: 1 } }), t1 = T.computeTown({ town: { hall: 1, ...all } })
  ok(t1.happyRaw - t0.happyRaw === 15, `town happiness +15 from projects (${t1.happyRaw - t0.happyRaw})`)
  // legacy
  ok(L.legacyWeekLeft({ legacy: { week: 'w1', n: 7 } }, 'w1') === 3 && L.legacyWeekLeft({ legacy: { week: 'w0', n: 10 } }, 'w1') === 10, 'weekly limit 10 resets each week')
  const i1 = L.legacyInfo(160)
  ok(i1.got.map((t) => t.name).join() === 'Bronze,Silver' && i1.next.name === 'Gold', 'legacy tiers')
  const i2 = L.legacyInfo(2100)
  ok(i2.eternal === 2 && i2.nextEternal === 2500 && !i2.next, 'eternal every 500 after 1,000')
} finally { await s.close() }
console.log(`check-legacy: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
