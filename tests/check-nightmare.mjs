// Nightmare maps (owner 22 Dec 2026): end-game strength on every map, stars open one by one, and the drops, FIAT, GOLD and
// EXP of a nightmare are exactly those of the normal map. Run: node tests/check-nightmare.mjs
import { createServer } from 'vite'
import { readFileSync } from 'fs'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const R0 = Math.random
try {
  const N = await s.ssrLoadModule('/src/lib/nightmare.js'), F = await s.ssrLoadModule('/src/lib/farm.js'), D = await s.ssrLoadModule('/src/lib/farmData.js'), P = await s.ssrLoadModule('/src/lib/power.js'), C = await s.ssrLoadModule('/src/lib/cards.js')
  const map = D.MAPS[0], base = () => ({ ...F.emptyFarm(), map: 'meadow', bossKills: { meadow: 1 } })
  ok(N.nmStar({ ...base(), nm: { on: { meadow: 2 } } }, map, 40) === 1, 'a star cannot be chosen before the one under it is cleared')
  ok(N.nmStar({ ...base(), nm: { on: { meadow: 2 }, best: { meadow: 1 } } }, map, 29) === 0 && !N.nmOpen({ ...base(), bossKills: {} }, map, 60), 'opens at level 30 after the boss')
  ok(N.nmStar({ ...base(), mapMode: 'safe', nm: { on: { meadow: 1 } } }, map, 40) === 0, 'only a pinned map can be a nightmare')
  for (const m of D.MAPS) for (let st = 1; st < 5; st++) ok(N.nmPower(m.mons[0], st + 1, m.tier) > N.nmPower(m.mons[0], st, m.tier), 'each star is stronger')
  const pr = { M3: [675, 25], M9: [1569, 49], Y1: [2052, 57] }, tab = {}
  for (const [k, [pw, pts]] of Object.entries(pr)) tab[k] = [1, 3, 5].map((st) => [N.nmMapRate(D.MAPS[3], pw, { rl_shield: pts }, st), N.nmChance(pw, D.bossOf(D.MAPS[3]), { rl_shield: pts }, st, 4)].map((x) => Math.round(x * 100)))
  console.log('normal/boss at 1·3·5 stars', JSON.stringify(tab))
  ok(tab.M9[2][1] < 70 && tab.Y1[2][1] < 85 && tab.M9[0][1] > tab.M9[2][1], 'five stars are a real fight for a year-old party')
  // the same random numbers give the same drops with and without the nightmare
  const seed = (q) => { let a = q >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
  const ctx = { power: 1e6, level: 45, skills: {}, joined: ['mage', 'ranger', 'healer'], hard: 0, traces: {}, mana: 0, fx: {}, at: new Date('2026-12-22T05:00:00Z') }
  let diff = 0; for (let i = 0; i < 1500; i++) { const run = (nm) => { Math.random = seed(i * 7 + 1); const f = { ...base(), kills: { meadow: 1 }, ...(nm ? { nm: { on: { meadow: 1 }, best: {}, k: {}, card: {} } } : {}) }; const l = F.fight(f, { mana: 0 }, ctx, 'meadow'); return [l.mon, JSON.stringify(l.drops), l.card?.id || '', !!l.eq].join() }; if (run(false) !== run(true)) diff++ }
  Math.random = R0; ok(diff === 0, `drops are the same as the normal map (${diff} differ)`)
  // play a map to five stars
  const f = { ...base(), nm: { on: { meadow: 5 }, best: {}, k: {}, card: {} } }; let fights = 0; while (N.nmTotal(f) < 5 && fights++ < 400) F.fight(f, { mana: 0 }, { ...ctx, power: 1e7 }, 'meadow')
  ok(N.nmTotal(f) === 5 && f.bossKills.meadow === 1, `five stars after ${fights} fights; the normal boss counter is untouched`); ok(fights >= 70, 'a star takes 15 wins and its boss')
  ok(Object.values(f.nm.card).reduce((a, b) => a + b, 0) >= fights, 'nightmare wins add to the card milestones'); ok(C.pityCount({ dex: { bee: 190 }, nm: { card: { bee: 10 } } }, 'bee') === 200, 'milestone count = wins + bonus')
  ok(N.nmTitles(f).length === 1 && N.auraOf({ nm: { ...f.nm, aura: 'moss' } })?.id === 'moss' && !N.auraOf({ nm: { ...f.nm, aura: 'ember' } }), 'titles and hero lights follow the stars')
  for (const m of D.MAPS) ok(N.NM_PAGES[m.id].length === 5 && N.NM_TITLE[m.id], `book of ${m.id}`)
  ok(!/fiat|gold|shard/i.test(readFileSync('src/lib/nightmare.js', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')), 'nightmares pay nothing')
} finally { Math.random = R0; await s.close() }
console.log(`${n - fails}/${n} nightmare checks passed`); process.exit(fails ? 1 : 0)
