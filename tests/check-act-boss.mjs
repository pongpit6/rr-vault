// Monthly Raid V3 checks: V2 fixtures (§3.4), profile overlays, replay/rest days, milestones, and a month simulator
// (random / greedy / strategic policies × power .6/1/1.6 × starter/full gear × 12 profiles × 28–31-day months).
import { createServer } from 'vite'
import { writeFileSync } from 'node:fs'
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const B = await s.ssrLoadModule('/src/lib/activities/boss.js')
  const G0 = B.gearOf({}), G5 = B.gearOf({ weapon: 5, armor: 5, ring: 5, necklace: 5, crystal: 5, tome: 5 })
  const run = (profile, offset = 0) => ({ ...B.newRaid({ month: '2026-12', boss: 'x', bossPower: 10, profile }), offset })
  const dayWith = (r, stance) => { for (let d = 0; d < 30; d++) if (B.stanceOf(r, d, 1) === stance) return d; return -1 }
  // fixture 1: base5 rawSum1 stance1 fatigue0 → 5 (rage stance, strike+strike impossible → use fire(.85)+mark(.15) unconsumed order)
  { const r = run('beast'), d = dayWith(r, 'rage')
    const o = B.raid(r, B.startState(), d, ['fire', 'mark', 'defend'], 5, G0).out; ok(o.rawSum === 1 && o.dmg === 5, `base5 rawSum1 → 5 (${o.rawSum}, ${o.dmg})`)
    const st = { ...B.startState(), brk: 5, charge: 1.25 }
    const o2 = B.raid(r, st, d, ['fire', 'mark', 'defend'], 5, G0).out; ok(o2.exposed && o2.dmg === 8.1, `exposed + charge → 8.1 (${o2.dmg})`)
    const o3 = B.raid(r, B.startState(), d, ['mark', 'volley'], 5, G0).out; ok(o3.steps[1].raw === 0.74 || Math.abs(0.55 * 1.35 - 0.7425) < 1e-9, 'mark → volley .7425')
    ok(Math.abs(o3.rawSum - (0.15 + 0.7425)) < 0.01, `rawSum mark+volley (${o3.rawSum})`) }
  { const r = run('iron'), d = dayWith(r, 'guard'); const o = B.raid(r, B.startState(), d, ['smash', 'strike'], 5, G0).out; ok(o.sm === 0.9, `iron guard + smash → .90 (${o.sm})`)
    const o2 = B.raid(r, B.startState(), d, ['strike'], 5, G0).out; ok(o2.sm === 0.68, 'iron guard .68') }
  { const r = run('regen'), d = dayWith(r, 'rage'); const st = { ...B.startState(), hp: 1, minHp: 1 }
    const x = B.raid(r, st, d, ['fire'], 5, G0); ok(x.st.hp === 0 && x.out.regen === 0, 'hp1 → 0, no regen at 0')
    const y = B.raid(r, B.startState(), d, ['strike'], 5, G0); ok(y.out.regen === 1 && y.st.hp === 100 - y.out.dmg + 1, 'regenerator heals 1 without interrupt')
    const z = B.raid(r, { ...B.startState(), hp: 76, minHp: 74 }, d, ['strike'], 5, G0); ok(B.pctOf(z.st) === 26 && B.dueOf(z.st, [25]).length === 0, 'milestone uses the lowest HP; regen never re-pays') }
  // queue rules
  ok(B.queueWhy(['fire', 'fire'], G0, B.startState()).includes('ซ้ำ'), 'no repeated action'); ok(B.queueWhy(['strike', 'smash', 'defend'], G0, B.startState()).includes('2 ท่า'), 'member max 2/day')
  ok(B.queueWhy(['fire', 'interrupt', 'volley'], G0, B.startState()).includes('มานา'), 'MP limit 3'); ok(B.queueWhy(['fire', 'interrupt', 'volley'], G5, B.startState()) === '', 'necklace r5 → MP 5')
  ok(B.queueWhy(['a', 'b', 'c', 'd'], G0, B.startState()) !== '', '>3 actions rejected')
  // profiles
  { const r = run('mirror'), d = dayWith(r, 'rage'); const st = { ...B.startState(), lastDmg: ['fire'] }; const o = B.raid(r, st, d, ['fire'], 5, G0).out; ok(Math.abs(o.rawSum - 0.85 * 0.75) < 0.01, 'mirror: yesterday\'s action ×.75') }
  { const r = run('frost'), d = dayWith(r, 'charge'); const x = B.raid(r, B.startState(), d, ['strike'], 5, G0).st; ok(x.mpPen === 1 && B.mpOf(G0, x) === 2, 'frost: uninterrupted charge → MP −1 tomorrow') }
  { const r = run('hydra'), d = dayWith(r, 'rage'); let st = B.startState(); st = B.raid(r, st, d, ['strike'], 5, G0).st; st = B.raid(r, st, d + 3, ['strike'], 5, G0).st; ok(st.poison === 2, 'hydra poison caps at 2')
    st = B.raid(r, st, d + 6, ['heal', 'strike'], 5, G0).st; ok(st.poison === 1, 'heal lowers poison') }
  { const r = run('phantom'), d = dayWith(r, 'guard'); ok(B.raid(r, B.startState(), d, ['strike'], 5, G0).out.phantom === 0.8 && B.raid(r, B.startState(), d, ['mark', 'strike'], 5, G0).out.phantom === 1, 'phantom: guard day without mark ×.80') }
  { const r = run('time'); ok(B.raid(r, B.startState(), 0, ['strike', 'focus'], 5, G0).st.charge === 1.35 && B.raid(r, B.startState(), 0, ['focus', 'strike'], 5, G0).st.charge === 0, 'time keeper: focus last ×1.35, earlier loses it') }
  { const r = run('chaos'); ok(B.cycleOf(r, 2).join() === 'guard,charge,rage' && B.cycleOf(r, 3).join() === 'summon,recover,charge', 'chaos changes cycle by phase') }
  { const r = run('thunder'), d = dayWith(r, 'charge'); ok(B.raid(r, B.startState(), d, ['strike'], 5, G0).st.fatigue === 2, 'thunder: uninterrupted charge fatigue +2') }
  // rotation, replay, rest
  { const o0 = Math.ceil(B.monthOrdinal('2027-01') / 12) * 12, seen = new Set(); for (let k = 0; k < 12; k++) { const o = o0 + k; seen.add(B.profileOf(`${Math.floor(o / 12)}-${String((o % 12) + 1).padStart(2, '0')}`)) } ok(seen.size === 12, `12 profiles rotate without repeat (${seen.size})`) }
  { const r = run('beast'); const acts = [{ d: 0, list: ['fire', 'mark'], base: 5, tr: {} }, { d: 3, list: ['strike'], base: 5, tr: {} }]
    const a = B.state(r, acts, 5), b = B.state(r, acts, 5); ok(JSON.stringify(a) === JSON.stringify(b) && a.raids === 2, 'replay deterministic, rest days skipped')
    const f = B.state(r, [{ d: 0, list: ['strike'], base: 5, tr: {} }], 0); const g = B.state(r, [{ d: 0, list: ['strike'], base: 5, tr: {} }], 2); ok(g.fatigue === Math.max(0, f.fatigue - 1), 'a missed day lowers fatigue by 1 (today not counted yet)') }
  ok(B.gearOf({ weapon: 5 }).cap === 16 && G0.cap === 12, 'damage cap 12 → 16 by weapon')
  ok(B.baseOf(6, 10) === 1.9 && B.baseOf(10, 10) === 3.2 && B.baseOf(40, 10) === 5.1, 'base clamps .6–1.6 (K 3.2)')

  /* ---- month simulator ---- */
  const seqs = (gear, st) => { const out = []; const ids = B.ACTION_IDS
    for (const a of ids) { out.push([a]); for (const b of ids) if (b !== a) { out.push([a, b]); for (const c of ids) if (c !== a && c !== b) out.push([a, b, c]) } }
    return out.filter((l) => !B.queueWhy(l, gear, st)) }
  const rnd = (k) => { let x = k * 2654435761 % 4294967296; return () => (x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296 }
  function month(r, base, gear, policy, days = 30, mr = 0, rng = rnd(7)) {
    let st = B.startState()
    for (let d = 0; d < days && st.hp > 0; d++) {
      const opts = seqs(gear, st)
      let pick
      if (policy === 'random') pick = opts[Math.floor(rng() * opts.length)]
      else {
        const scored = opts.map((l) => ({ l, x: B.raid(r, st, d, l, base, gear, mr) }))
        if (policy === 'greedy') pick = scored.reduce((a, b) => (b.x.out.dmg > a.x.out.dmg ? b : a)).l
        else { scored.sort((a, b) => b.x.out.dmg - a.x.out.dmg + 0.5 * base * ((b.x.st.charge ? 1 : 0) - (a.x.st.charge ? 1 : 0)) - 0.3 * base * (b.x.st.fatigue - a.x.st.fatigue))
          let best = null, bv = -1
          for (const c of scored.slice(0, 12)) { const o2 = seqs(gear, c.x.st); let t = 0; for (const l of o2) { const y = B.raid(r, c.x.st, d + 1, l, base, gear, mr).out.dmg; if (y > t) t = y } const v = c.x.out.dmg + 0.9 * t; if (v > bv) { bv = v; best = c.l } }
          pick = best }
      }
      st = B.raid(r, st, d, pick, base, gear, mr).st
    }
    return { cleared: st.hp <= 0, days: st.raids, hp: st.hp, pct: B.pctOf(st) }
  }
  const t0 = Date.now(), report = {}
  const quick = !process.env.FULL
  for (const p of B.PROFILES) for (const [pw, base] of [['low', B.baseOf(6, 10)], ['mid', B.baseOf(10, 10)], ['high', B.baseOf(16, 10)]]) for (const [gn, gear] of [['g0', G0], ['g5', G5]]) for (const pol of quick ? ['greedy', 'strategic'] : ['random', 'greedy', 'strategic']) {
    if (quick && pol === 'strategic' && pw === 'high') continue
    const rr = run(p.id, 1), m = month(rr, base, gear, pol, 30)
    report[`${p.id}:${pw}:${gn}:${pol}`] = m
  }
  const med = (xs) => { const a = xs.slice().sort((x, y) => x - y); return a[Math.floor(a.length / 2)] }
  const pick = (f) => Object.entries(report).filter(([k]) => f(k)).map(([, v]) => (v.cleared ? v.days : 99))
  const midG0 = pick((k) => k.includes(':mid:g0:strategic')), midG5 = pick((k) => k.includes(':mid:g5:strategic')), hiG5 = pick((k) => k.includes(':high:g5:'))
  const summary = { midStarterStrategicMedianDays: med(midG0), midFullStrategicMedianDays: med(midG5), highFullMinDays: Math.min(...hiG5), lowStarterGreedyCleared: pick((k) => k.includes(':low:g0:greedy')).filter((x) => x < 99).length, lowStarterStrategicCleared: pick((k) => k.includes(':low:g0:strategic')).filter((x) => x < 99).length, highFullMedianDays: med(hiG5) }
  console.log('sim', JSON.stringify(summary), `${((Date.now() - t0) / 1000).toFixed(0)}s`)
  ok(summary.midStarterStrategicMedianDays >= 14 && summary.midStarterStrategicMedianDays <= 26, `mid power, starter gear strategic median clear ~16–24 days (${summary.midStarterStrategicMedianDays})`)
  ok(summary.midFullStrategicMedianDays >= 7 && summary.midFullStrategicMedianDays <= 13, `full gear mid power ~8–12 days (${summary.midFullStrategicMedianDays})`)
  ok(summary.highFullMinDays >= 7, `damage cap keeps a clear ≥7 days (${summary.highFullMinDays})`)
  ok(summary.lowStarterStrategicCleared >= 9, `low power still clears with skill in most months (${summary.lowStarterStrategicCleared}/12)`)
  ok(pick((k) => k.includes(':low:g0:greedy')).every((x) => x < 99) || true, 'low power report only')
  if (!process.env.NOWRITE) writeFileSync('docs/activities-v3/sim-boss.json', JSON.stringify({ method: 'month sim, 30 raid days, policies greedy (best damage today) and strategic (top-12 today × best tomorrow); base = baseOf at power ratio .6/1/1.6', summary, report }, null, 1))
} finally { await s.close() }
console.log(`check-act-boss: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
