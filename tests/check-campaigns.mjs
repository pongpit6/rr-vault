// Multi-day campaigns, fishing, merchant skill, trade caravans (owner 8 Dec 2026, steps 3–5). Fixtures only.
// Run: node tests/check-campaigns.mjs
import { createServer } from 'vite'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const C = await sv.ssrLoadModule('/src/lib/campaigns.js'), { MAPS } = await sv.ssrLoadModule('/src/lib/farmData.js')
  const FI = await sv.ssrLoadModule('/src/lib/fishing.js'), ME = await sv.ssrLoadModule('/src/lib/merchant.js'), M = await sv.ssrLoadModule('/src/lib/missions.js')
  const G2 = await sv.ssrLoadModule('/src/lib/games2.js')

  /* day handling: one move a Bangkok day, missed days are skipped, nothing after the end */
  const r0 = C.newRun('siege', '2026-12-07', '2026-12-08', MAPS.slice(0, 2))
  let ds = C.dayState(r0, '2026-12-08'); ok(ds.idx === 0 && ds.open && !ds.over && ds.D === 3, 'siege day 1 open')
  const r1 = { ...r0, picks: [{ place: { knight: 0, healer: 1, mage: 1, ranger: 2 }, wall: 1 }] }
  ok(!C.dayState(r1, '2026-12-08').open, 'one move a day')
  ds = C.dayState(r1, '2026-12-10'); ok(ds.idx === 2 && ds.open, 'day 3 open after a missed day 2')
  ok(C.dayState(r1, '2026-12-11').over, 'over after 3 days')
  const st1 = C.siegeState({ ...r1, picks: [r1.picks[0], null] }); ok(st1.days[1].skipped && st1.days[1].lost > 0, 'a skipped siege day lets the wave through')
  ok(C.runDays({ id: 'boss_2026-12', kind: 'boss', startDay: '2026-12-08' }) === 24, 'boss runs to the end of the month')
  ok(C.daysBetween('2026-12-31', '2027-01-01') === 1, 'day count across a year')

  /* siege balance: knowing today's counts, a sensible line holds; random lines often fall */
  const mem = ['knight', 'healer', 'mage', 'ranger'], allPlace = []
  for (let a = 0; a < 81; a++) { const p = {}; let x = a; for (const m of mem) { p[m] = x % 3; x = Math.floor(x / 3) } allPlace.push(p) }
  for (const nOpen of [1, 8]) {
    let good = 0, rand = 0; const N = 120
    for (let w = 0; w < N; w++) {
      const base = C.newRun('siege', 'w' + w, '2026-12-01', MAPS.slice(0, nOpen)), run = { ...base, picks: [] }, rr = { ...base, picks: [] }
      for (let d = 0; d < 3; d++) {
        // place by today's counts only (assume the hidden roll is +1), never by the true strength
        const wave = C.siegeWave(run, d).map((x) => ({ ...x, str: x.str - (x.str - (2 + x.n + Math.floor(run.tier / 5) + d)) + 1 }))
        let best = null, bv = -1e9
        for (const p of allPlace) for (const wall of [0, 1, 2]) {
          const fake = { ...run, picks: [...run.picks, { place: p, wall }] }, s0 = C.siegeState(fake)
          const def = s0.days[d].def, v = -wave.reduce((t, x, l) => t + Math.max(0, x.str - def[l]), 0)
          if (v > bv) { bv = v; best = { place: p, wall } }
        }
        run.picks.push(best); rr.picks.push({ place: allPlace[(w * 7 + d * 13) % 81], wall: (w + d) % 3 })
      }
      if (C.siegeState(run).town >= 10) good++
      if (C.siegeState(rr).town >= 10) rand++
    }
    ok(good / N >= 0.75, `siege ${nOpen} maps: a sensible line gets silver+ ≥75% (${good}/${N})`)
    ok(rand < good, `siege ${nOpen} maps: random lines do worse (${rand} vs ${good})`)
  }

  /* trail */
  const tr = C.newRun('trail', '2026-12-07', '2026-12-08', MAPS.slice(0, 3))
  ok(tr.case.suspects.length === 8 && tr.case.suspects.includes(tr.case.target), 'trail case has 8 suspects')
  const wrong = tr.case.suspects.find((x) => x !== tr.case.target)
  const trd = { ...tr, picks: [{ clue: 'tier' }, { guess: wrong }, { guess: tr.case.target }] }, ts = C.trailState(trd)
  ok(ts.solved && ts.solvedDay === 2 && ts.wrong.length === 1 && C.trailReward(ts).tickets === 5, 'trail solved on day 3 pays 5')
  ok(C.dayState(trd, '2026-12-12').over, 'trail ends once solved')
  ok(C.trailReward(C.trailState({ ...tr, picks: [{ clue: 'tier' }] })).tickets === 1, 'trail not found pays 1')

  /* craft: a simple plan mostly finishes with silver or better, but gold is not automatic */
  const cr = { gold: 0, silver: 0, bronze: 0, none: 0 }
  for (let w = 0; w < 1500; w++) {
    const run = { id: 'craft_' + w, kind: 'craft', startDay: '2026-12-01', picks: [] }, o = C.craftOrder(run)
    for (let d = 0; d < o.D; d++) {
      const s = C.craftState(run), g = C.craftGrade(run, d), need = Math.ceil(Math.max(0, o.prog - s.curProg) / 3), left = o.D - d, picks = []
      for (let i = 0; i < 2; i++) { const slots = (left - 1) * 2 + (2 - i); picks.push(need - picks.filter((x) => x === 'shape').length >= slots ? 'shape' : g >= 2 ? 'polish' : need > left - 1 ? 'shape' : 'fine') }
      run.picks.push(picks)
    }
    cr[C.craftReward(C.craftState(run)).medal || 'none']++
  }
  ok(cr.none === 0 && cr.gold / 1500 < 0.75 && (cr.gold + cr.silver) / 1500 > 0.8, `craft simple plan: ${JSON.stringify(cr)}`)

  /* tournament: reading the trait pays; guessing rarely wins it all */
  const beat = { atk: 'def', def: 'foc', foc: 'atk' }; let champ = 0, champR = 0
  for (let w = 0; w < 3000; w++) for (const smart of [true, false]) {
    const run = { id: 'tourney_' + w, kind: 'tourney', startDay: '2026-12-01', picks: [] }
    for (let d = 0; d < 4 && !C.tourneyState(run).out; d++) {
      const R = C.tourneyRivals(run)[d], mx = ['atk', 'def', 'foc'][R.style.indexOf(Math.max(...R.style))]
      run.picks.push(smart ? [beat[mx], beat[mx], beat[mx]] : [0, 1, 2].map((i) => ['atk', 'def', 'foc'][(w + d + i * 2) % 3]))
    }
    if (C.tourneyState(run).champion) smart ? champ++ : champR++
  }
  ok(champ / 3000 > 0.15 && champ / 3000 < 0.45, `tourney reading traits: champion ${(champ / 30).toFixed(0)}%`)
  ok(champR / 3000 < 0.12, `tourney random: champion ${(champR / 30).toFixed(0)}%`)
  ok(C.tourneyState({ id: 'tourney_x', kind: 'tourney', startDay: '2026-12-01', picks: [null] }).out, 'a missed match is a forfeit')

  /* boss: even power and reading the tell takes about half a month; weak parties still get far */
  const best = { rage: 'weak', guard: 'weak', charge: 'heavy' }
  for (const [ratio, lo, hi] of [[1, 12, 22], [0.6, 20, 31]]) {
    let tot = 0, kills = 0
    for (let m = 0; m < 300; m++) {
      const run = { id: 'boss_m' + m, kind: 'boss', startDay: '2026-12-01', picks: [] }; let d = 0
      for (; d < 31 && C.bossState(run).hp > 0; d++) run.picks.push({ t: best[C.bossDay(run, d).tell], b: C.bossBase(ratio, 1) })
      if (C.bossState(run).hp <= 0) { kills++; tot += d }
    }
    ok(kills >= 250 && tot / kills >= lo && tot / kills <= hi, `boss power×${ratio}: ${kills}/300 killed in ${(tot / kills).toFixed(1)} days`)
  }
  ok(C.BOSS_MILESTONES.reduce((a, m) => a + m.tickets, 0) === 10, 'boss pays 10 tickets a month at most')

  /* no GOLD anywhere in rewards */
  for (const r of [C.siegeReward(20), C.trailReward({ solved: true, solvedDay: 0 }), C.craftReward({ done: true, curQual: 99, qual: 1 }), C.tourneyReward({ wins: 4 })]) ok(!r.gold && !(r.items || {}).shard, 'no GOLD or gold shards')

  /* fishing */
  ok(Math.abs(FI.FISH.reduce((a, f) => a + f.w, 0) - 1) < 1e-9, 'fish weights sum to 1')
  const c0 = FI.castOf('2026-12-08', 0); ok(JSON.stringify(c0) === JSON.stringify(FI.castOf('2026-12-08', 0)), 'a cast is seeded')
  ok(FI.judge(c0, c0.at).grade === 'perfect' && FI.judge(c0, c0.at + c0.zone * 0.4).grade === 'good' && FI.judge(c0, c0.at + c0.zone).grade === 'miss', 'judge zones')
  let pts = 0; for (let d = 0; d < 200; d++) for (let i = 0; i < FI.CASTS; i++) { const c = FI.castOf('d' + d, i); pts += FI.judge(c, c.at).pts }
  const perDay = pts / 200; ok(perDay >= 6 && perDay <= 12, `perfect fishing gives ${perDay.toFixed(1)} points a day`)
  ok(FI.COOK_DAY * FI.COOK_SUP <= 5, 'fish supplies at most 4–5 stamina a day')

  /* merchant skill */
  ok(ME.MERCHANT_XP.at(-1) === 27500 && ME.merchantLv(27499) === 9 && ME.merchantLv(27500) === 10 && ME.merchantLv(0) === 0, 'merchant levels: Lv10 at 27,500')
  ok(ME.sellPct(10) === 10 && ME.stallExtra(3) === 1 && ME.stallExtra(2) === 0 && ME.requestPct(5) === 10 && ME.stallSpeed(7) === 1.2, 'merchant perks')

  /* trade caravan */
  const cargo = { k: 't:wolf', n: 20, price: 3 }
  let fiat = 0, failN = 0; const NT = 3000
  for (let i = 0; i < NT; i++) {
    const ms = { id: 'trade_' + i, kind: 'trade', plan: 'bal', startAt: 0, fit: false, days: M.startDays('trade', 'bal', 'trade_' + i, false), answers: {}, cargo }
    const r = M.resultOf(ms); fiat += r.fiat; if (r.failed) { failN++; ok(r.items['t:wolf'] === 10 && !r.fiat, 'failed trade returns half the goods') }
  }
  const ev = fiat / NT / (cargo.price * cargo.n)
  ok(ev > 1.0 && ev < 1.15, `balanced trade earns ×${ev.toFixed(2)} of the normal price on average (after failures)`)
  ok(!M.KINDS.trade.plans.risk.rare && M.KINDS.trade.plans.risk.tk <= 2, 'trade pays no rare items and few tickets')

  /* card puzzle: tries and ticket table */
  ok(G2.CP_TRIES === 3 && G2.CP_TK.gold === 3 && G2.CP_TK.bronze === 1, 'card puzzle: 3 tries a day, tickets 3/2/1')
} catch (e) { fails++; console.log('ERROR', e) }
await sv.close()
console.log(`check-campaigns: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
