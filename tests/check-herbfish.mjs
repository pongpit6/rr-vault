// Herb garden 50 + fish book 50 (herbFish.js, Work's catalogue 9 Dec 2026). Run: node tests/check-herbfish.mjs
import { createServer } from 'vite'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const HF = await sv.ssrLoadModule('/src/lib/herbFish.js')
  const H = 3600000, D = 24 * H
  // catalogue
  ok(HF.HERBS.length === 50 && new Set(HF.HERBS.map((h) => h.id)).size === 50, '50 herbs, unique ids')
  ok(HF.FISHES.length === 50 && new Set(HF.FISHES.map((f) => f.id)).size === 50, '50 fish, unique ids')
  for (const h of HF.HERBS) ok(HF.HERB_TIER[h.rarity].buy === h.buy && HF.HERB_TIER[h.rarity].sell === h.sell && HF.HERB_EFFECT[h.eff] && h.hours >= 24 && h.hours <= 168 && h.fact && h.refs.length, `herb ${h.id}`)
  ok(HF.ZONES.length === 5 && HF.ZONES.every((z) => z.fish.length === 10 && ['common', 'uncommon', 'rare', 'epic'].every((r) => z.fish.some((sp) => HF.FISH_SP[sp].rarity === r))), '5 waters × 10 fish, every rarity')
  ok(JSON.stringify(HF.ZONES.map((z) => z.need)) === '[0,3,6,10,14]', 'waters open at 0/3/6/10/14 kinds')
  for (const f of HF.FISHES) ok(HF.FISH_SELL[f.rarity] === f.sell && f.range && f.life && f.refs.length, `fish ${f.id}`)
  // plots: 2 cares for long herbs at 25% / 55%, a later Bangkok day each, one try a day
  const long = HF.HERBS.find((h) => h.hours > 45), short = HF.HERBS.find((h) => h.hours <= 45)
  const t0 = Date.UTC(2026, 11, 9, 3) // 10:00 Bangkok
  const p = { herb: long.id, at: t0, cares: [] }
  ok(HF.plotState(p, t0).care.state === 'wait' && HF.plotState(p, t0).need === 2, 'long herb needs 2 cares, first waits')
  const at25 = t0 + long.hours * H * 0.25 + 1
  const s25 = HF.plotState(p, Math.max(at25, t0 + D))
  ok(s25.care.state === 'open', 'care opens after 25% on a later day')
  ok(HF.plotState({ ...p, tried: HF.bkkDay(Math.max(at25, t0 + D)) }, Math.max(at25, t0 + D)).care.state === 'tried', 'one try a plot a day')
  const d1 = HF.bkkDay(Math.max(at25, t0 + D)), p1 = { ...p, cares: [d1] }
  const at55 = t0 + long.hours * H * 0.55 + 1
  ok(HF.plotState(p1, Math.max(at55, t0 + D) ).care.state !== 'open' || HF.bkkDay(Math.max(at55, t0 + D)) > d1, 'second care never on the same day')
  ok(HF.plotState({ ...p1, cares: [d1, '2099-01-01'] }, t0 + long.hours * H).yield === 3 && HF.plotState(p, t0 + long.hours * H).yield === 2, 'yield 3 when cared, 2 otherwise')
  ok(HF.plotState({ herb: short.id, at: t0, cares: [] }, t0).need === 1, 'short herb needs 1 care')
  const cc = HF.careCard('p0', p, '2026-12-10'), cc2 = HF.careCard('p0', p, '2026-12-10')
  ok(JSON.stringify(cc) === JSON.stringify(cc2) && cc.options[cc.answer] && cc.why, 'care card is seeded and answerable')
  // herb buff gate
  const inv = { [long.id]: 3 }, herb = { equip: long.id, inv }
  ok(HF.herbFor({ ...herb, used: { day: 'd', n: 3 } }, 'd', { kind: 'normal' }, { spd: 5, def: 5, mag: 5 }).skip === 'ครบวันนี้', '3 herbs a day')
  ok(HF.herbFor(herb, 'd', { kind: 'boss' }, {}).skip === 'บอส', 'no herbs on bosses')
  const fast = HF.HERBS.find((h) => h.eff === 'fast')
  ok(HF.herbFor({ equip: fast.id, inv: { [fast.id]: 1 } }, 'd', { kind: 'normal' }, { spd: 2 }).skip === 'ไม่เข้าเงื่อนไข' && HF.herbFor({ equip: fast.id, inv: { [fast.id]: 1 } }, 'd', { kind: 'elite' }, { spd: 4 }).raw.fast === 2, 'counter herbs wait for a matching monster')
  // pond: seeded casts, rarity weights, pity
  const pd = { dex: {}, pity: {} }
  ok(JSON.stringify(HF.pondCast(pd, '2026-12-09', 2, 'z0')) === JSON.stringify(HF.pondCast(pd, '2026-12-09', 2, 'z0')), 'a cast is seeded')
  const cnt = { common: 0, uncommon: 0, rare: 0, epic: 0 }; let N = 0
  for (let d = 0; d < 800; d++) for (let k = 0; k < 5; k++) { cnt[HF.pondCast(pd, `day${d}`, k, `z${d % 5}`).rarity]++; N++ }
  ok(Object.entries(HF.FISH_W).every(([r, w]) => Math.abs(cnt[r] / N - w) < 0.02), `rarity weights ${JSON.stringify(cnt)}`)
  const z0 = HF.ZONES[0], seven = Object.fromEntries(z0.fish.slice(0, 7).map((sp) => [sp, { n: 1 }]))
  let pp = { dex: seven, pity: {} }
  for (let k = 0; k < HF.PITY_DRY; k++) pp = { ...pp, pity: { z0: HF.pityAfter(pp, 'z0', z0.fish[0], true, false) } }
  ok(pp.pity.z0.on, 'pity turns on after 7 kinds and 20 dry casts')
  const pc = HF.pondCast(pp, 'x', 0, 'z0')
  ok(pc.pity && !seven[pc.sp] && HF.FISH_SP[pc.sp].rarity === z0.fish.slice(7).map((sp) => HF.FISH_SP[sp].rarity).sort((a, b) => ['common', 'uncommon', 'rare', 'epic'].indexOf(a) - ['common', 'uncommon', 'rare', 'epic'].indexOf(b))[0], 'pity cast is the cheapest missing kind')
  const miss = HF.pityAfter(pp, 'z0', pc.sp, false, false), got = HF.pityAfter(pp, 'z0', pc.sp, true, true)
  ok(miss.on && !got.on && got.used, 'a missed pity cast keeps it; a catch ends it for good')
  ok(!HF.pityAfter({ ...pp, pity: { z0: got } }, 'z0', 'x', false, false).on, 'pity only once per water')
  ok(HF.judgeCast({ at: 0.5, zone: 0.2 }, 0.5) === 'perfect' && HF.judgeCast({ at: 0.5, zone: 0.2 }, 0.58) === 'good' && HF.judgeCast({ at: 0.5, zone: 0.2 }, 0.7) === 'miss', 'judge')
  ok(HF.fishPts({ sp: z0.fish.find((sp) => HF.FISH_SP[sp].rarity === 'epic'), grade: 'perfect' }) === 5 && HF.fishPts({ sp: z0.fish[0], grade: 'good' }) === 1, 'supply points')
  const ps = HF.penState({ sp: 'f_betta_splendens', at: 0 }, 7 * D)
  ok(ps.hatched && !ps.grown && HF.penState({ sp: 'f_betta_splendens', at: 0 }, 9 * D).grown, 'betta: 7 days to hatch + 2 to grow')
  ok(HF.quotaLeft({ wk: 'a', fiat: 30 }, 'a', 80) === 50 && HF.quotaLeft({ wk: 'a', fiat: 30 }, 'b', 80) === 80, 'weekly quota resets by week')
} finally { await sv.close() }
console.log(`check-herbfish: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
