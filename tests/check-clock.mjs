// One clock for the whole app (owner, 14 Dec 2026): days, weeks and hours follow Bangkok time (UTC+7) whatever
// time zone the device is set to. Runs the same checks with the process clock in four different zones.
// Run: node tests/check-clock.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true, hmr: false }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', process.env.TZ, msg) } }
try {
  const B = await s.ssrLoadModule('/src/lib/bkkDate.js'), T = await s.ssrLoadModule('/src/lib/town.js')
  const D = await s.ssrLoadModule('/src/lib/timeOfDay.js'), C = await s.ssrLoadModule('/src/lib/cards.js')
  const H = await s.ssrLoadModule('/src/lib/habits.js'), F = await s.ssrLoadModule('/src/lib/format.js'), L = await s.ssrLoadModule('/src/lib/ledger.js')
  const card = { id: 'c1', type: 'credit', statementDay: 20, dueDay: 5, opening: 0 }
  const txns = [{ id: 'a', kind: 'expense', account: 'c1', amount: 1000, date: '2026-11-10' }, { id: 'b', kind: 'adjust', account: 'c1', amount: -200, date: '2026-11-23', fix: true }, { id: 'c', kind: 'expense', account: 'c1', amount: 300, date: '2026-11-25' }]
  const ref = JSON.stringify(L.cardCycle(card, txns, { c1: card }, {}, '2026-12-14'))
  for (const tz of ['Asia/Bangkok', 'UTC', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
    process.env.TZ = tz
    // the week starts Monday 00:00 Bangkok
    ok(T.weekKey(new Date('2026-12-13T17:30:00Z')) === '2026-12-14', 'Mon 00:30 BKK is the new week')
    ok(T.weekKey(new Date('2026-12-13T16:30:00Z')) === '2026-12-07', 'Sun 23:30 BKK is still last week')
    ok(T.weekKey(new Date('2026-12-20T16:59:00Z')) === '2026-12-14', 'Sun 23:59 BKK end of week')
    // the day starts 00:00 Bangkok
    ok(B.bkkDayOf('2026-12-13T17:30:00Z') === '2026-12-14' && B.bkkDayOf('2026-12-13T16:59:00Z') === '2026-12-13', 'Bangkok day of a timestamp')
    ok(F.todayISO() === B.todayBkk(), 'todayISO is the Bangkok day')
    ok(H.isoOf(new Date('2026-12-13T17:30:00Z')) === '2026-12-14', 'habit day is the Bangkok day')
    ok(H.addDays('2026-03-08', 1) === '2026-03-09' && H.addDays('2026-11-01', -1) === '2026-10-31', 'day math across DST changes')
    // hours: 22:00 Bangkok is night, 10:00 is day, everywhere
    ok(D.todOf(new Date('2026-12-14T15:00:00Z')).id === 'night' && D.todOf(new Date('2026-12-14T03:00:00Z')).id === 'day', 'time of day in Bangkok')
    ok(B.bkkHour('2026-12-14T15:00:00Z') === 22, 'Bangkok hour')
    ok(C.sundayOf(new Date('2026-12-13T05:00:00Z')) === '2026-12-13' && C.sundayOf(new Date('2026-12-13T17:30:00Z')) === null, 'card shop Sunday in Bangkok')
    ok(B.bkkDayEnd('2026-12-14') === Date.parse('2026-12-14T17:00:00Z'), 'day ends 00:00 Bangkok')
    ok(JSON.stringify(L.cardCycle(card, txns, { c1: card }, {}, '2026-12-14')) === ref, 'card bill split is the same in every zone')
  }
} finally { await s.close() }
console.log(`check-clock: ${n - fails}/${n}`)
process.exit(fails ? 1 : 0)
