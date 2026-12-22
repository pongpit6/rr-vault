// "ใช้ได้วันละ" and the 30-day line. Fixtures only. Run: node tests/check-cashflow.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m) } }
try {
  const C = await s.ssrLoadModule('/src/lib/cashflow.js'), L = await s.ssrLoadModule('/src/lib/ledger.js')
  const today = '2026-12-10', settings = { payday: { day: 25 }, earmarkFrom: 'w', allocation: { targets: { cash: 'w', reserve: 'r' } } }
  const run = (accounts, txns, subs = [], more = {}) => {
    const accById = Object.fromEntries(accounts.map((a) => [a.id, a])), raw = L.computeBalances(accounts, txns, settings), { bal } = L.rebalanceReserve(accounts, raw, settings)
    const cycles = Object.fromEntries(accounts.map((a) => [a.id, L.cardCycle(a, txns, accById, settings, today)]).filter(([, c]) => c))
    return C.cashflow({ accounts, txns, accById, balances: bal, summary: L.summarize(accounts, bal), subs, cycles, settings, fx: 30, today, ...more })
  }
  const W = { id: 'w', type: 'cash', name: 'กระเป๋า', opening: 0 }, R = { id: 'r', type: 'reserve', name: 'กันหนี้', opening: 0 }
  const old = { id: 'i0', kind: 'income', category: 'cat-salary', amount: 30000, account: 'w', split: { w: 15000, s: 15000 }, date: '2026-11-25' }
  const S = { id: 's', type: 'saving', name: 'ออม' }
  {
    const r = run([W, R, S], [old])
    ok(r.cash === 15000 && r.toPay === 15 && r.payDate === '2026-12-25', `days to payday, today included (${r.toPay} ${r.payDate})`)
    ok(r.perDay === 1000 && r.must === 0, `plain division (${r.perDay})`)
    ok(r.salary.full === 30000 && r.salary.toCash === 15000, 'only the part of the salary that reached the wallet is used')
    ok(r.usual.ready && r.usual.perDay === 0 && r.line.length === 31, 'line has 30 days after today')
    ok(r.line[14].v === 15000 && r.line[15].v === 30000, 'salary lands on payday')
  }
  {
    const sub = (id, amount, account, nextDate, cycle = 'monthly') => ({ id, name: id, amount, account, nextDate, cycle, active: true, currency: 'THB' })
    const CC = { id: 'c', type: 'credit', name: 'บัตร', opening: 0, statementDay: 20, dueDay: 5 }
    const r = run([W, R, S, CC], [old], [sub('a', 600, 'w', '2026-12-12'), sub('b', 900, 'c', '2026-12-20'), sub('late', 500, 'w', '2026-12-25'), sub('sav', 700, 's', '2026-12-13'), { ...sub('off', 9999, 'w', '2026-12-12'), active: false }])
    ok(r.must === 1500 && r.before.length === 2, `payments before payday: wallet and card ones, not on payday, not from savings, not switched off (${r.must})`)
    ok(r.perDay === 900, `(15000 − 1500) ÷ 15 (${r.perDay})`)
    const w = run([W, R, S], [old], [sub('wk', 100, 'w', '2026-12-10', 'weekly')])
    ok(w.must === 300, `a weekly payment counts every time it falls (${w.must})`)
    const usd = run([W, R, S], [old], [{ ...sub('u', 10, 'w', '2026-12-12'), currency: 'USD' }]); ok(usd.must === 300, 'foreign payments in baht')
  }
  {
    // a card bill is already out of ใช้ได้เลย, so it is never taken twice
    const CC = { id: 'c', type: 'credit', name: 'บัตร', opening: 0, statementDay: 1, dueDay: 15 }
    const buy = { id: 'x', kind: 'expense', category: 'cat-food', amount: 3000, account: 'c', date: '2026-11-28' }
    const r = run([W, R, S, CC], [old, buy])
    ok(r.cash === 12000 && r.must === 0 && r.covered.reduce((a, x) => a + x.amount, 0) === 3000, `card bill covered by the reserve (${r.cash} ${r.must})`)
    // another wallet has money while the reserve cannot cover the bill: the missing part is a must
    const W2 = { id: 'w2', type: 'cash', name: 'เงินสด', opening: 5000 }, big = { ...buy, amount: 17000 }
    const q = run([W, R, S, CC, W2], [old, big])
    ok(q.cash === 5000 && q.must === 2000 && q.perDay === 200, `only the part the reserve cannot cover (${q.cash} ${q.must} ${q.perDay})`)
  }
  {
    const LN = { id: 'l', type: 'loan', name: 'กู้', opening: -10000, installment: 1000, dueDay: 15 }
    const r = run([W, R, S, LN], [old])
    ok(r.cash === 14000 && r.must === 0 && r.perDay === 933, `an installment already kept is not taken again (${r.cash} ${r.must} ${r.perDay})`)
    ok(r.line[4].v === 14000 && r.line[5].v === 13000, 'the line drops on the due day, when the next one is set aside')
  }
  {
    const eat = Array.from({ length: 30 }, (_, i) => ({ id: 'e' + i, kind: 'expense', category: 'cat-food', amount: 200, account: 'w', date: C.addDays(today, -i - 1) }))
    const r = run([{ ...W, opening: 6000 }, R, S], [{ ...old, date: '2026-10-25' }, { ...old, id: 'i1' }, ...eat, { id: 'z', kind: 'expense', category: 'cat-sub', subId: 'n', amount: 999, account: 'w', date: '2026-12-01' }, { id: 't', kind: 'expense', category: 'cat-food', amount: 50, account: 'w', date: today }])
    ok(r.usual.perDay === 200 && r.usual.days === 30, `usual spending without regular payments and without today (${r.usual.perDay})`)
    ok(Math.abs(r.line[0].v - r.line[1].v - 200) < 0.01, 'one usual day a day')
    ok(r.low.date === '2026-12-24' && r.low.v < r.cash, `lowest day is the eve of payday (${r.low.date})`)
  }
  {
    const r = run([W, R, S], [{ ...old, date: '2026-12-05' }]); ok(!r.ready && r.perDay === 1000, 'short history: no line, the daily figure still works')
    const broke = run([{ ...W, opening: -16000 }, R, S], [old]); ok(broke.perDay === 0, 'never below zero')
    ok(run([W, R, S], []).salary === null, 'no salary written down yet')
    const late = run([W, R, S], [old], [], { today: '2026-12-27' }); ok(late.waiting && late.line[1].inn === 15000, 'salary not written down after payday: expected tomorrow')
    const got = run([W, R, S], [old, { ...old, id: 'i2', date: '2026-12-25' }], [], { today: '2026-12-27' }); ok(!got.waiting && got.toPay === 29, `written down: next payday (${got.toPay})`)
  }
} catch (e) { fails++; console.log(e) }
console.log(`${n - fails}/${n} cash-flow checks passed`); await s.close(); process.exit(fails ? 1 : 0)
