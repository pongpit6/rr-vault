// Central balance engine (src/lib/power.js): the numbers must stay exactly what the old formulas gave
// (copied below as they were in farm.js before the move), plus the bug fixes that came with it.
// Run: node tests/check-power.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; if (fails < 30) console.log('FAIL', msg) } }
// seeded random so a failure can be replayed
let seed = 12345
const R = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
const pick = (a) => a[Math.floor(R() * a.length)]
const maybe = (v) => (R() < 0.5 ? v : undefined)
try {
  const P = await s.ssrLoadModule('/src/lib/power.js'), F = await s.ssrLoadModule('/src/lib/farm.js'), D = await s.ssrLoadModule('/src/lib/farmData.js')
  const { NIGHT } = await s.ssrLoadModule('/src/lib/timeOfDay.js')
  const camp = await s.ssrLoadModule('/src/lib/camp.js'), town = await s.ssrLoadModule('/src/lib/town.js'), tarot = await s.ssrLoadModule('/src/lib/fortune/tarot.js')
  const monPower = D.monPower
  D.BALANCE.v2 = false // parity with the old formulas first; the v2 rules are checked below

  /* ---------- the old formulas, frozen ---------- */
  const oldParty = ({ level, gear = [], party = [], skills = {}, traces = {}, fx = {} }) => {
    const tiers = gear.reduce((s, g) => s + g.tier, 0)
    const joined = party.filter((p) => p.joined && p.id !== 'knight').length
    let p = 10 + level * 4 + tiers * 10 + joined * 6
    const pct = (fx.card?.power || 0) + (skills.blade || 0) * 5 + (party.find((x) => x.id === 'mage')?.joined ? (skills.arcane || 0) * 4 : 0) + (traces.paid ? 10 : 0) + (fx.rl_sword || 0) + (fx.enh?.weapon || 0) + (fx.shadowPower || 0) + (fx.eqPower || 0)
    return Math.round(p * (1 + pct / 100))
  }
  const oldWin = (power0, mon, fx = {}) => {
    const power = power0 * (1 + (fx.mastery?.[mon.id]?.power || 0) / 100)
    const mp = monPower(mon) * (1 - (fx.card?.weaken || 0) / 100)
    const pts = (fx.rl_shield || 0) + (fx.enh?.armor || 0) + (fx.shadowGuard || 0) + (fx.eqWin || 0) + (mon.kind !== 'normal' ? fx.shadowBoss || 0 : 0)
    const capped = pts <= 20 ? pts : 20 + 0.5 * (pts - 20) // option C soft cap (8 Dec 2026)
    return Math.max(0.05, Math.min(0.97, 0.5 + (power - mp) / (2 * mp) + capped / 100))
  }
  const oldMapWin = (map, power, fx) => { const m = D.normalsOf(map); return m.reduce((s, x) => s + oldWin(power, x, fx), 0) / m.length }
  const oldCore = (power, mon, fx, beaten = 0) => oldWin(power * Math.max(0.5, 1 - 0.08 * beaten) / (mon.map === 'core' ? 1 : 2), mon, fx)
  const oldRaid = (guard, mon) => { const mp = monPower(mon); return Math.max(0.05, Math.min(0.95, 0.5 + (guard - mp) / (2 * mp))) }

  const mons = D.MAPS.flatMap((m) => m.mons)
  ok(mons.length >= 120, `expected 120+ monsters, got ${mons.length}`)
  const randFx = () => ({
    card: maybe({ power: Math.floor(R() * 30), weaken: maybe(Math.floor(R() * 15)) }),
    rl_sword: maybe(Math.floor(R() * 20)), rl_shield: maybe(Math.floor(R() * 10)), enh: maybe({ weapon: Math.floor(R() * 20), armor: Math.floor(R() * 8) }),
    shadowPower: maybe(Math.floor(R() * 40)), shadowGuard: maybe(Math.floor(R() * 16)), shadowBoss: maybe(Math.floor(R() * 12)),
    eqPower: maybe(Math.floor(R() * 25)), eqWin: maybe(Math.floor(R() * 6)),
    mastery: maybe(Object.fromEntries(mons.slice(0, 60).map((m) => [m.id, { power: Math.floor(R() * 15) }]))),
  })
  const members = ['knight', 'healer', 'mage', 'ranger']
  for (let i = 0; i < 4000; i++) {
    const fx = randFx()
    const a = { level: 1 + Math.floor(R() * 120), gear: Array.from({ length: Math.floor(R() * 6) }, () => ({ tier: Math.floor(R() * 5) })), party: members.map((id) => ({ id, joined: id === 'knight' || R() < 0.6 })), skills: { blade: Math.floor(R() * 6), arcane: Math.floor(R() * 6) }, traces: { paid: R() < 0.5 }, fx }
    const pw = P.partyPower(a)
    ok(pw === oldParty(a), `partyPower ${JSON.stringify(a).slice(0, 120)}: ${pw} vs ${oldParty(a)}`)
    ok(F.partyPower(a) === pw, 'farm.js re-export of partyPower differs')
    const parts = P.powerParts(a)
    ok(parts.power === pw && Math.round(parts.flat * (1 + parts.pct / 100)) === pw, 'powerParts does not add up')
    const mon = pick(mons), power = Math.floor(R() * 30000)
    ok(P.winChance(power, mon, fx) === oldWin(power, mon, fx), `winChance ${mon.id} @${power}`)
    ok(F.winChance(power, mon, fx) === oldWin(power, mon, fx), 'farm.js re-export of winChance differs')
    const beaten = Math.floor(R() * 5)
    ok(P.coreWinChance(power, mon, fx, beaten) === oldCore(power, mon, fx, beaten), `coreWinChance ${mon.id}`)
    ok(P.raidWinChance(power, mon) === oldRaid(power, mon), `raidWinChance ${mon.id}`)
    ok(P.nightPower(power) === power / NIGHT.monPow, 'nightPower')
    ok(P.comebackReach(power, mon) === Math.min(1, power / monPower(mon)), 'comebackReach')
    const wp = P.winParts(power, mon, fx)
    ok(wp.chance === Math.max(P.WIN_MIN, Math.min(P.WIN_MAX, wp.raw)), 'winParts chance is not the clamped raw value')
  }
  for (const m of D.MAPS) for (const pw of [50, 300, 1200, 5000]) ok(P.mapWinRate(m, pw, {}) === oldMapWin(m, pw, {}), `mapWinRate ${m.id}`)
  ok(F.CORE_POW === 2 && F.CORE_FATIGUE === 0.08, 'core constants changed')

  /* ---------- power v2 (level curve, soft cap, monster tier scale, matchup) ---------- */
  D.BALANCE.v2 = true
  {
    const C = await s.ssrLoadModule('/src/lib/combatStats.js')
    ok(Math.abs(P.basePower(60) - 668.57) < 0.01 && P.basePower(1) === 14 && Math.abs(P.basePower(40) - 428.57) < 0.01, `basePower curve ${P.basePower(1)} ${P.basePower(40)} ${P.basePower(60)}`)
    ok(P.softCap(40) === 40 && P.softCap(60) === 60 && Math.abs(P.softCap(160) - 110) < 1e-9, 'soft cap')
    const wolf = D.MON_BY_ID.wolf, sl = D.MON_BY_ID.shadow_lord
    ok(D.monPower(wolf) === Math.round(48 * 1.07), `tier scale tier 2 (${D.monPower(wolf)})`)
    ok(D.monPower(sl) === Math.round(588 * 2.2 * 1.49), `tier scale shadow boss (${D.monPower(sl)})`)
    const a = { level: 30, gear: [{ tier: 2 }], party: [{ id: 'knight', joined: true }], skills: { blade: 5 }, traces: {}, fx: { shadowPower: 80 } }
    const pp = P.powerParts(a)
    ok(pp.pctRaw === 105 && Math.abs(pp.pct - (25 + P.SHADOW_CAP)) < 1e-9 && pp.power === Math.round(pp.flat * (1 + pp.pct / 100)), 'powerParts v2 cap: shadow power outside the soft cap, up to SHADOW_CAP')
    const pp2 = P.powerParts({ ...a, skills: { blade: 5 }, fx: { shadowPower: 20, rl_sword: 80 } })
    ok(Math.abs(pp2.pct - (60 + 0.5 * 45 + 20)) < 1e-9, 'soft cap 0.5 on the rest, shadows added after')
    // matchup: a full party is close to even; a lopsided one can be up to ±MATCH_CAP; never outside the cap
    const full = C.partyStats(['knight', 'healer', 'mage', 'ranger'].map((id) => ({ id, lv: 30 })))
    const vals = mons.map((m) => C.matchup(full, m))
    ok(Math.max(...vals.map(Math.abs)) <= 4, `full party matchup spread ${Math.min(...vals)}..${Math.max(...vals)}`)
    const solo = C.partyStats([{ id: 'knight', lv: 30 }])
    ok(mons.every((m) => Math.abs(C.matchup(solo, m)) <= C.MATCH_CAP), 'matchup over the cap')
    ok(C.matchup(solo, D.MON_BY_ID.ghost) > 0 && C.matchup(C.partyStats([{ id: 'mage', lv: 30 }]), D.MON_BY_ID.iron_golem) > 0, 'STR should beat ghosts, INT should beat the iron golem')
    ok(P.winParts(500, wolf, { pstats: solo }).ptsBy.match === C.matchup(solo, wolf), 'matchup not in win points')
    ok(mons.every((m) => C.MON_ARCH[m.id]), 'monster without a personality')
    // party stance: burst +10% power (inside the soft cap), guard +4 points, conserve −10%; answering a boss ability +6, a wrong stance −2
    ok(C.stancePts('guard', D.MON_BY_ID.red_dragon) === 4 + C.STANCE_RIGHT && C.stancePts('burst', D.MON_BY_ID.red_dragon) === C.STANCE_WRONG && C.stancePts('balanced', D.MON_BY_ID.red_dragon) === 0 && C.stancePts('burst', wolf) === 0, 'stance points')
    ok(C.stancePts('burst', { id: 'shadow_lord_glow' }) === C.STANCE_RIGHT, 'glowing form keeps its counter')
    const bal = P.powerParts({ ...a, fx: { stance: 'balanced' } }), bu = P.powerParts({ ...a, fx: { stance: 'burst' } }), co = P.powerParts({ ...a, fx: { stance: 'conserve' } })
    ok(bu.pctBy.stance === 10 && co.pctBy.stance === -10 && bu.power > bal.power && co.power < bal.power, 'stance power')
    ok(D.MAPS.flatMap((m) => m.mons).concat(D.CORE_MAP.mons).filter((m) => m.kind !== 'normal').every((m) => C.MON_COUNTER[m.id] && C.MON_ABILITY[m.id]), 'an elite/boss without ability or counter')
    // manual points: 1 per 2 levels, max 10 per stat, worth PT_VALUE
    const base = C.memberStats('knight', 21), pts = C.memberStats('knight', 21, { str: 12, int: 5 })
    ok(pts.str - base.str === 10 * C.PT_VALUE && pts.int === base.int, `points (${pts.str - base.str}, int ${pts.int - base.int}: 10 points available)`)
  }

  /* ---------- guild contracts ---------- */
  {
    const K = await s.ssrLoadModule('/src/lib/contracts.js'), C = await s.ssrLoadModule('/src/lib/combatStats.js')
    const open = D.MAPS.slice(0, 3), offers = K.contractOffers('2026-12-07', open)
    ok(offers.length === 3 && new Set(offers.map((o) => o.arch)).size === 3, 'three different offers')
    ok(JSON.stringify(K.contractOffers('2026-12-07', open)) === JSON.stringify(offers), 'offers not the same on every device')
    ok(offers.every((o) => o.mons.length >= 2 && o.mons.every((id) => C.MON_ARCH[id] === o.arch && open.some((m) => m.mons.some((x) => x.id === id)))), 'offer monsters outside the open maps or personality')
    ok(offers.every((o) => !o.items.gold && !o.items.shard && !o.gold), 'contract pays GOLD or shards')
    const farm = { dex: { [offers[0].mons[0]]: 7 }, glowDex: {} }
    const c = K.acceptRecord(offers[0], farm)
    ok(K.contractProgress(c, farm) === 0, 'kills before accepting counted')
    const later = { dex: { [offers[0].mons[0]]: 12, [offers[0].mons[1]]: 3, wolf: 50 }, glowDex: { [offers[0].mons[1]]: 1 } }
    ok(K.contractProgress(c, later) === Math.min(c.n, 9), `progress ${K.contractProgress(c, later)}`)
    ok(K.contractProgress(c, { dex: { [offers[0].mons[0]]: 999 } }) === c.n, 'progress over the target')
  }

  /* ---------- bug fixes that came with step 1 ---------- */
  // the Core Warden is never won by a meteor, whatever the mage's rank; the meteor still works on other core elites
  {
    const real = Math.random
    const fightOnce = (id) => {
      let k = 0
      Math.random = () => (++k === 2 ? 0.999999 : 0) // call 2 is the fight roll (lost); every other roll succeeds, so a meteor would fire
      try {
        const f = { ...F.emptyFarm(), core: { wins: 0, warden: 0 } }
        return F.fightPack(f, { mana: 0, runs: 0 }, { power: 1, skills: { meteor: 5 }, joined: ['mage'], mana: 99, hard: 0, traces: {}, fx: { card: {} } }, () => true, [id])[0]
      } finally { Math.random = real }
    }
    const w = fightOnce('core_warden')
    ok(w && !w.skills.includes('meteor'), `meteor beat the Core Warden (${JSON.stringify(w)})`)
    const elite = mons.find((m) => m.kind === 'elite')
    const e = fightOnce(elite.id)
    ok(e?.win && e.skills.includes('meteor'), `meteor no longer works on core elites (${JSON.stringify(e)})`)
  }
  // Aran's once-a-day mark uses the Bangkok day: 23:30 UTC is already the next day in Thailand
  ok(F.dayKey(Date.UTC(2026, 11, 7, 23, 30)) === '2026-12-08', 'dayKey is not the Bangkok day')
  ok(F.dayKey(Date.UTC(2026, 11, 7, 16, 59)) === '2026-12-07', 'dayKey rolls over too early')
  // supplies above the cap are kept; only new supplies stop at the cap
  {
    const c = camp.rollSupplies({ sup: 177, rec: { date: '2026-12-06', stam: 30, runs: 0 } }, '2026-12-07', 30, 0)
    ok(c.sup === 177, `supplies above the cap were cut to ${c.sup}`)
    const d = camp.rollSupplies({ sup: 10, rec: { date: '2026-12-06', stam: 30, runs: 5 } }, '2026-12-07', 30, 0)
    ok(d.sup === 35, `new supplies not added (${d.sup})`)
    const e = camp.rollSupplies({ sup: 80, rec: { date: '2026-12-06', stam: 30, runs: 0 } }, '2026-12-07', 30, 0)
    ok(e.sup === 90, `new supplies not capped (${e.sup})`)
  }
  // the gym boost counts from the day it changed; without a log it is the old formula
  {
    const habits = { fiat: 300, fiatDays: { '2026-12-01': 100, '2026-12-05': 100, '2026-12-07': 100 } }
    ok(town.boostedHabitFiat(habits, 50, [], '2026-12-07') === 450, 'no log: old formula')
    ok(town.boostedHabitFiat(habits, 50, [['0000-00-00', 0]], '2026-12-07') === 350, 'gym built today boosted earlier days')
    ok(town.boostedHabitFiat(habits, 0, [['0000-00-00', 0], ['2026-12-03', 50]], '2026-12-07') === 350, 'gym removed today took back earlier boost')
    ok(town.boostedHabitFiat(habits, 50, [['0000-00-00', 50]], '2026-12-07') === 450, 'first record changed the balance')
  }
  // a tarot card does not help fights caught up from before it was drawn
  {
    const at = Date.UTC(2026, 11, 7, 3, 0), day = tarot.bkkDate(at), id = tarot.CARDS?.[0]?.id
    if (id) {
      const fortune = { tarot: { [day]: { id, rev: false, at } } }
      ok(tarot.tarotBuff(fortune, at - 3600e3) === null, 'tarot buff applied before the draw')
      ok(tarot.tarotBuff(fortune, at + 60e3) !== null, 'tarot buff missing after the draw')
    } else ok(false, 'tarot CARDS not exported')
  }
} finally { await s.close() }
console.log(`${n - fails}/${n} power checks passed`)
process.exit(fails ? 1 : 0)
