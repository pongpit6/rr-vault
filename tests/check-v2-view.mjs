// V2 shared status reader (activities/view.js): hub, Today and boards read one phase. Run: node tests/check-v2-view.mjs
import { createServer } from 'vite'
const sv = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const VW = await sv.ssrLoadModule('/src/lib/activities/view.js'), SV = await sv.ssrLoadModule('/src/lib/activities/siege.js')
  const ctx = (today) => ({ loaded: true, today, week: '2026-12-14', now: Date.parse(`${today}T05:00:00Z`) })
  ok(VW.getActivityView('siege', null, { loaded: false }).phase === 'loading', 'not loaded: "กำลังตรวจรอบ", no ready label')
  ok(VW.getActivityView('siege', {}, ctx('2026-12-15')).phase === 'ready', 'no run: ready')
  ok(VW.getActivityView('siege', { campLast: { siege: '2026-12-14' } }, ctx('2026-12-15')).phase === 'done', 'run ended this week: done')
  // a real siege run: day 1 planned and both waves through → wait for tomorrow, not "ready"
  const run = SV.newCampaign({ week: '2026-12-14', diff: 'normal' })
  {
    const r = { run, actions: [], startDay: '2026-12-15', id: 'siege_x' }
    ok(VW.getActivityView('siege', { act: { runs: { siege: r } } }, ctx('2026-12-15')).phase === 'play', 'fresh run: play')
    // day 1 played through (auto plan replay) → tomorrow
    const st0 = SV.state(run, [], 0), r2 = { ...r, actions: [{ d: 0, a: 'plan', place: st0.place || SV.DEFAULT_PLACE, builds: [] }, { d: 0, a: 'mid', builds: [], em: [] }] }
    const v = VW.getActivityView('siege', { act: { runs: { siege: r2 } } }, ctx('2026-12-15'))
    ok(v.phase === 'wait' && /พรุ่งนี้วันที่ 2/.test(v.label) && v.nextAt, `day done: wait for day 2 (${v.label})`)
    ok(VW.getActivityView('siege', { act: { runs: { siege: r2 } } }, ctx('2026-12-16')).phase === 'play', 'next day: play')
    ok(VW.getActivityView('siege', { act: { runs: { siege: r2 } } }, ctx('2026-12-20')).phase === 'claim', 'after day 3: claim')
  }
  ok(VW.getActivityView('boss', { act: { runs: {} } }, ctx('2026-12-15')).phase === 'ready', 'boss no run: ready')
  ok(VW.getActivityView('board', { act: { runs: {} }, missions: {} }, ctx('2026-12-15')).phase === 'ready', 'board empty: ready')
  ok(Object.keys(VW.PHASE_STYLE).length === 8, '8 phases styled')
} finally { await sv.close() }
console.log(`${n - fails}/${n} V2 status reader checks passed`)
process.exit(fails ? 1 : 0)
