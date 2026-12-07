// Economy V2 step 3: skill mastery, academy, research tiers. Fixtures only. Run: node tests/check-progression.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const M = await s.ssrLoadModule('/src/lib/mastery.js'), R = await s.ssrLoadModule('/src/lib/research.js'), S = await s.ssrLoadModule('/src/lib/services.js'), P = await s.ssrLoadModule('/src/lib/power.js'), D = await s.ssrLoadModule('/src/lib/farmData.js')
  // costs: 5/10/20 per branch tier → 35 per branch, 70 per skill, 560 for all 8 (GPT addendum)
  ok(M.masterySpent({ blade: { a: 3, b: 3 } }, ['blade', 'storm']) === 70, 'one skill both branches = 70 points')
  const all = Object.fromEntries(Object.keys(M.MASTERY).map((k) => [k, { a: 3, b: 3 }]))
  ok(Object.keys(M.MASTERY).reduce((t, k) => t + M.masterySpent(all, [k]), 0) === 560, 'all mastery = 560 points')
  ok(M.tierValue(M.MASTERY.blade.a, 1) === 1 && M.tierValue(M.MASTERY.blade.a, 2) === 2 && M.tierValue(M.MASTERY.blade.a, 3) === 3, 'tiers give 1/3, 2/3, full')
  ok(M.grandMaster(all, 'blade') && !M.grandMaster({ blade: { a: 3, b: 2 } }, 'blade'), 'grand master needs both branches at III')
  // only the active branch of a Rank-5 skill counts
  ok(M.progressionRaw({ skills: { blade: 5 }, mastery: { blade: { a: 3, b: 3, on: 'b' } } }).tough === 3 && !M.progressionRaw({ skills: { blade: 5 }, mastery: { blade: { a: 3, b: 3, on: 'b' } } }).power, 'only the active branch counts')
  ok(!M.progressionRaw({ skills: { blade: 4 }, mastery: { blade: { a: 3, on: 'a' } } }).power, 'mastery needs the skill at Rank 5')
  // academy: 420 points, 56,500 FIAT for everything; gates
  ok(M.ACADEMY.reduce((t, c) => t + c.sp, 0) === 420 && M.ACADEMY.reduce((t, c) => t + c.fiat, 0) === 56500, 'academy totals 420 points / 56,500 FIAT')
  ok(M.academyGate(M.ACADEMY_BY_ID.pierce, { level: 19, skills: { blade: 5 } }) && !M.academyGate(M.ACADEMY_BY_ID.pierce, { level: 20, skills: { blade: 5 } }), 'level and Rank 5 gate')
  ok(M.academyGate(M.ACADEMY_BY_ID.arrow, { level: 40, joined: ['mage'] }) && !M.academyGate(M.ACADEMY_BY_ID.arrow, { level: 40, joined: ['mage', 'ranger'] }), 'combo needs both members')
  ok(M.academySpent({ learnt: { pierce: 1, unity: 1 } }) === 105, 'academy points counted once per course')
  const ac = { learnt: { pierce: 1, ward: 1, sacred: 1 }, adv: 'pierce', combo: 'sacred' }
  const r1 = M.progressionRaw({ academy: ac }, ['healer'])
  ok(r1.tough === 4 && !r1.magic && r1.boss === 3, 'only the active course in each slot counts')
  // the shared cap holds when everything stacks
  const stack = { skills: { blade: 5, arcane: 5, meteor: 5 }, mastery: { blade: { a: 3, on: 'a' }, arcane: { a: 3, on: 'a' }, meteor: { a: 3, on: 'a' } }, academy: { learnt: { unity: 1, slayer: 1 }, adv: 'unity' }, train: { stat: 'str', adv: true, until: '2999-01-01' } }
  const fx = S.econFx(stack, '2026-12-07', ['healer', 'mage', 'ranger'])
  ok(fx.econPower === Math.min(15, fx.econRaw.power), `every power source together stays inside 15% (raw ${fx.econRaw.power})`)
  const fx2 = S.econFx({ ...stack, skills: { ...stack.skills, revive: 5, arcane: 5 }, mastery: { ...stack.mastery, revive: { b: 3, on: 'b' }, arcane: { b: 3, on: 'b' }, storm: { b: 3, on: 'b' } }, academy: { learnt: { manaflow: 1, harmony: 1 }, adv: 'manaflow', combo: 'harmony' }, train: { stat: 'wis', adv: true, until: '2999-01-01' } }, '2026-12-07', ['healer', 'mage', 'ranger'])
  ok(fx2.econRaw.mana > 6 && fx2.econMana === 6, `mana capped at +6 (raw ${fx2.econRaw.mana})`)
  const boss = D.MON_BY_ID.king_slime
  ok(P.econKindPts({ econBoss: 5, econTough: 5, research: { [boss.id]: { pts: 2 } } }, boss) === 5, 'kind points capped at 5 per monster')
  // research: gates by kind, costs, effects
  const f = { dex: { wolf: 30 }, bag: { 't:wolf': 6 } }
  const nx = R.researchNext(f, 'wolf')
  ok(nx.tier === 1 && nx.killsOk && nx.fiat === 500 && nx.trophy === 5, 'research I: 25 kills, 500 FIAT, 5 trophies')
  ok(R.researchNext({ dex: { king_slime: 4 } }, 'king_slime').killsOk === false && R.researchNext({ dex: { king_slime: 5 } }, 'king_slime').killsOk, 'boss research I needs 5 kills')
  ok(R.researchFx({ research: { wolf: 3, slime_g: 1 } }).wolf.pts === 2 && !R.researchFx({ research: { slime_g: 1 } }).slime_g, 'research II/III give points, I is honour only')
  ok(R.RESEARCH_COST.slice(1).reduce((t, c) => t + c.fiat, 0) * 120 === 600000, 'all 120 species = 600,000 FIAT')
} finally { await s.close() }
console.log(`${n - fails}/${n} progression checks passed`)
process.exit(fails ? 1 : 0)
