// สรุปสัปดาห์ (owner 22 Dec 2026): read-only sums of one week, Monday to Sunday, counted exactly as the home page counts them.
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
let n = 0, fails = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
const s = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const W = await s.ssrLoadModule('/src/lib/weekReview.js')
  ok(W.mondayOf('2026-12-22') === '2026-12-21' && W.mondayOf('2026-12-27') === '2026-12-21' && W.mondayOf('2026-12-21') === '2026-12-21' && W.mondayOf('2027-01-01') === '2026-12-28', 'weeks start on Monday')
  ok(W.reviewMonday('2026-12-27') === '2026-12-21' && W.reviewMonday('2026-12-28') === '2026-12-21' && W.reviewMonday('2026-12-30') === '2026-12-21', 'Sunday shows the week that ends, later days the week before')
  ok(W.reviewDay('2026-12-27') && W.reviewDay('2026-12-28') && !W.reviewDay('2026-12-29'), 'it presents itself on Sunday and Monday')
  const T = (kind, date, amount, category) => ({ kind, date, amount, category }), txns = [T('expense', '2026-12-21', 100.1, 'a'), T('expense', '2026-12-27', 50.2, 'b'), T('expense', '2026-12-28', 999, 'a'), T('expense', '2026-12-20', 300, 'a'), T('income', '2026-12-25', 5000), T('transfer', '2026-12-25', 700), T('payment', '2026-12-26', 900), T('expense', '2026-12-23', 20)]
  const m = W.moneyOf(txns, '2026-12-21'); ok(m.out === 170.3 && m.inc === 5000 && m.n === 3, 'transfers and debt payments are not spending'); ok(m.days[0].out === 100.1 && m.days[6].out === 50.2 && m.days.reduce((a, d) => a + d.out, 0).toFixed(2) === '170.30', 'the bars add up'); ok(m.top[0].id === 'a' && m.top.length === 3 && m.top[2].id === 'cat-uncat', 'largest first, uncategorised kept')
  const days = { '2026-12-21': { read: { pages: 12, min: 20 }, meditate: 10 }, '2026-12-22': { meditate: 10 } }, r = W.reviewOf({ txns, days, noSpend: { '2026-12-24': true }, log: [{ day: '2026-12-22', items: [{ amount: '+120 FIAT · +30 XP' }, { amount: '−50 FIAT' }] }, { day: '2026-12-14', items: [{ amount: '+999 XP' }] }], today: '2026-12-27' })
  ok(r.money.was === 300 && Math.abs(r.money.diff - (170.3 - 300) / 300) < 1e-9, 'compared with the week before'); ok(r.habits.rows.find((h) => h.id === 'meditate').n === 2 && r.habits.best?.id === 'meditate', 'habit days'); ok(r.game.fiat === 120 && r.game.xp === 30, 'game earnings of that week only'); ok(r.next && r.next.n < 5, 'one gentle suggestion')
  const e = W.reviewOf({ today: '2026-12-23' }); ok(e.money.out === 0 && e.money.diff === null && e.habits.total === 0 && e.habits.best === null, 'an empty profile is fine')
  ok(!/put\(|remove\(|setState|\.items\[.*\] *=/.test(readFileSync('src/lib/weekReview.js', 'utf8') + readFileSync('src/components/WeekReview.jsx', 'utf8')), 'nothing is written')
} catch (e) { fails++; console.log('FAIL', e.stack) } finally { await s.close() }
console.log(`${n - fails}/${n} weekly summary checks passed`); process.exit(fails ? 1 : 0)
