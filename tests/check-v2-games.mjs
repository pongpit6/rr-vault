// V2 spec (15 Dec 2026) per-game rules, cases from spec ch. 15. Run: node tests/check-v2-games.mjs
import { createServer } from 'vite'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const L = (p) => sv.ssrLoadModule(p)
try {
  /* ---------- 01 siege ---------- */
  {
    const SV = await L('/src/lib/activities/siege.js')
    const v2 = SV.newCampaign({ week: '2026-12-21', diff: 'expert' }), v1 = { ...v2, rv: undefined }
    ok(SV.costOf(v2, 'tower') === 1 && SV.costOf(v1, 'tower') === 2 && SV.costOf(v2, 'wall') === 1, 'tower costs 1 on new runs only')
    // S01: expert with 1 supply left, tower on an empty lane: tower 1, supply 0, one build used
    let st = { ...SV.startState(v2), place: SV.DEFAULT_PLACE }
    const P = SV.paramsOf(v2); ok(P.supply === 1, `expert supply 1 (got ${P.supply})`)
    const s1 = SV.applyPlan(v2, st, SV.DEFAULT_PLACE, [{ b: 'tower', lane: 0 }])
    ok(s1 && s1.used === 1 && s1.builds === 1 && P.supply - s1.used === 0, 'S01: tower placed, supply 0, one build')
    ok(SV.applyPlan(v2, st, SV.DEFAULT_PLACE, [{ b: 'tower', lane: 0 }, { b: 'tower', lane: 1 }]) === null, 'S01: no second build without supply')
    // S02: medals on a 20-HP town
    const med = (town) => SV.medalOf({ town, max: 20 })
    ok(JSON.stringify([0, 1, 9, 10, 15, 16].map(med)) === JSON.stringify([null, 'bronze', 'bronze', 'silver', 'silver', 'gold']), 'S02: 0/1/9/10/15/16 → lose/bronze/bronze/silver/silver/gold')
    // flags need a hand-played run
    const fake = { over: true, town: 20, max: 20, subs: Array.from({ length: 6 }, () => ({ lost: 0 })), log: [{ a: 'plan' }], spent: 2, wallWork: false }
    ok(JSON.stringify(SV.flagsOf({ diff: 'expert' }, fake)) === JSON.stringify(['flawless', 'nowall', 'thrift', 'master']), 'all four flags on a perfect expert run')
    ok(SV.flagsOf({ diff: 'normal' }, { ...fake, log: [{ a: 'plan', auto: true }] }).length === 0, 'an auto day gives no flag')
    // tower-only plan on hard is now viable more often (spec table: hard 32 → 51 of 52 weeks)
    let pass1 = 0, pass2 = 0
    for (let w = 0; w < 52; w++) {
      const wk = new Date(Date.UTC(2026, 0, 5) + w * 7 * 864e5).toISOString().slice(0, 10)
      for (const [rv, set] of [[1, 'a'], [2, 'b']]) {
        const run = { ...SV.newCampaign({ week: wk, diff: 'hard' }), rv }; let s = SV.startState(run), k = 0
        for (let d = 0; d < 3 && !s.over; d++) {
          const b1 = [{ b: 'tower', lane: (d + k++) % 3 }].filter((x) => !SV.buildWhy(run, { ...s, temp: { trap: [0, 0, 0], tower: [0, 0, 0], medic: [0, 0, 0], reinforce: [0, 0, 0], shadowDef: [0, 0, 0], shadowCut: [0, 0, 0], kind: [null, null, null] }, used: 0, builds: 0 }, x.b, x.lane))
          s = SV.applyPlan(run, s, SV.DEFAULT_PLACE, b1) || SV.applyPlan(run, s, SV.DEFAULT_PLACE, [])
          if (s.phase === 'mid') { const b2 = [{ b: 'tower', lane: (d + k++) % 3 }].filter((x) => !SV.buildWhy(run, s, x.b, x.lane)); s = SV.applyMid(run, s, b2, []) || SV.applyMid(run, s, [], []) }
        }
        if (s.town > 0) { if (set === 'a') pass1++; else pass2++ }
      }
    }
    ok(pass2 >= pass1 && pass2 >= 45, `hard, towers only: passes ${pass1} → ${pass2} of 52`)
  }
} finally { await sv.close() }
console.log(`${n - fails}/${n} V2 game checks passed`)
process.exit(fails ? 1 : 0)
