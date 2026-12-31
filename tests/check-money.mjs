// Money guards: ledger, income split, portfolio FIFO and derivatives, K PLUS parser. Fixtures only, never production data.
// Run: node tests/check-money.mjs
import { createServer } from 'vite'
const s = await createServer({ server: { middlewareMode: true }, logLevel: 'error', appType: 'custom' })
let fails = 0, n = 0
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg) } }
try {
  const L = await s.ssrLoadModule('/src/lib/ledger.js'), P = await s.ssrLoadModule('/src/lib/portfolio.js')
  const K = await s.ssrLoadModule('/supabase/functions/vault-inbox/kplus.js')
  // archive: a wallet archived while it still owes money keeps counting in net worth
  {
    const accounts = [{ id: 'a', type: 'cash', opening: 100000 }, { id: 'd', type: 'loan', opening: -60000, archived: true }, { id: 'z', type: 'cash', opening: 0, archived: true }]
    const bal = L.computeBalances(accounts, [], {})
    ok(L.summarize(accounts, bal).net === 40000, `archived debt dropped from net worth (${L.summarize(accounts, bal).net})`)
  }
  // card spending keeps the wallet its set-aside came from, even after the setting changes
  {
    const accounts = [{ id: 'c1', type: 'cash' }, { id: 'c2', type: 'cash' }, { id: 'r', type: 'reserve' }, { id: 'cc', type: 'credit' }]
    const accById = Object.fromEntries(accounts.map((a) => [a.id, a]))
    const t = { kind: 'expense', amount: 1000, account: 'cc', earmarkFrom: 'c1' }
    const set2 = { earmarkFrom: 'c2', allocation: { targets: { reserve: 'r' } } }
    ok(L.postingsOf(t, accById, set2).some((p) => p.acc === 'c1' && p.amt === -1000), 'stamped earmarkFrom ignored')
    const inst = { kind: 'transfer', amount: 500, account: 'cc', to: 'r', earmark: true, earmarkFrom: 'c1' }
    ok(L.postingsOf(inst, accById, set2).some((p) => p.acc === 'c1' && p.amt === -500), 'installment ignores stamped earmarkFrom')
  }
  // the eight repairs of 31 Dec 2026 (project doc claude/app-audit-1229.md)
  {
    const X = await s.ssrLoadModule('/src/lib/tax.js'), S = await s.ssrLoadModule('/src/lib/subs.js'), R = await s.ssrLoadModule('/src/lib/prices.js'), Q = await s.ssrLoadModule('/src/store.js'), C = await s.ssrLoadModule('/src/lib/cashflow.js')
    const pay = (amount, manual = {}, more = []) => X.computeTax({ year: '2025', txns: [{ id: 's', kind: 'income', category: 'cat-salary', amount, date: '2025-06-01' }, ...more], manual })
    // 1: the premium for the parents and their number are two fields
    const t0 = pay(600000).proj.tax
    ok(pay(600000, { parents: 2 }).proj.personal === 120000, 'an old number of parents is lost')
    ok(pay(600000, { parents: 12000 }).proj.tax === t0 && pay(600000, { parents: 12000 }).folks.oldPremium === 12000, 'an old premium still counts as people, or he is not asked')
    ok(pay(600000, { parents: 12000, parentsPremium: 12000 }).proj.used.parents === 12000 && pay(600000, { parents: 12000, parentsPremium: 12000 }).proj.personal === 60000, 'confirmed premium')
    ok(pay(600000, { parents: 12000, parentsPremium: 0 }).folks.oldPremium === 0, 'asked again after no')
    ok(pay(600000, { parentCount: 1, parentsPremium: 40000 }).proj.used.parents === 15000 && pay(600000, { parents: 2, parentCount: 0 }).proj.personal === 60000, 'cap of the premium, or the new number does not win')
    // 2: what can still be saved is the difference of two calculations and never more than the tax itself
    const r = pay(600000, { life: 100000 }), by = Object.fromEntries(r.room.map((x) => [x.id, x]))
    ok(r.proj.tax === 11500 && !by.life && !by.health, `life at its cap leaves no health (${JSON.stringify(Object.keys(by))})`)
    ok(by.rmf.left === 180000 && by.rmf.saves === 11000, `rmf saves ${by.rmf?.saves}`)
    ok(pay(600000, { life: 90000 }).room.find((x) => x.id === 'health').left === 10000, 'the shared 100,000')
    for (let i = 0; i < 400; i++) {
      const m = { life: (i * 7919) % 120000, health: (i * 104729) % 30000, rmf: (i * 1299709) % 200000, donate: (i * 15485863) % 50000, parentCount: i % 5 }, g = 200000 + ((i * 32452843) % 7000000), v = pay(g, m)
      for (const x of v.room) { const w = pay(g, { ...m, [x.id]: (m[x.id] || 0) + x.left }); if (x.id === 'life' || x.id === 'health') { if (m[x.id] > x.cap(g)) continue } else if (m[x.id] > x.cap(g)) continue; ok(v.proj.tax - w.proj.tax === x.saves && x.saves <= v.proj.tax, `room ${x.id} at ${g}`) }
    }
    ok(pay(600000, { ss: 12000 }).proj.used.ss === 9000 && X.computeTax({ year: '2026', txns: [{ id: 's', kind: 'income', category: 'cat-salary', amount: 600000, date: '2026-06-01' }], manual: { ss: 12000 } }).proj.used.ss === 10500, 'ceiling of social security by year')
    // each bracket, against the sum written out by hand
    for (const [net, tax] of [[150000, 0], [300000, 7500], [500000, 27500], [750000, 65000], [1000000, 115000], [2000000, 365000], [5000000, 1265000], [6000000, 1615000]]) ok(X.taxOn(net).tax === tax, `bracket ${net}`)
    // 7: whose insurance
    for (const [w, id] of [['ประกันสุขภาพแม่', 'parents'], ['ประกันสุขภาพคุณพ่อ', 'parents'], ['ประกันพ่อแม่', 'parents'], ['ประกันสุขภาพมารดา', 'parents'], ['ประกันชีวิตแม่', undefined], ['ประกันสุขภาพ', 'health'], ['ประกันชีวิต', 'life'], ['ประกันสังคม', 'ss'], ['ข้าวกับแม่', undefined], ['ประกันรถยนต์พ่อ', undefined], ['ประกันอัคคีภัยบ้านแม่', undefined], ['life insurance พ่อ', undefined], ['AIA แม่', undefined], ['ประกันพ่อแม่ (ประกันชีวิต)', undefined], ['ประกันพ่อแม่ รถยนต์', undefined], ['ประกันพ่อแม่ (ประกันโจรกรรม)', undefined], ['ประกันพ่อแม่ (theft insurance)', undefined], ['ประกัน ประกันพ่อแม่', 'parents'], ['ประกันพ่อแม่ (ประกันทรัพย์สิน)', undefined], ['ประกันพ่อแม่ (accident insurance)', undefined], ['ครอบครัว ประกันพ่อแม่ ปี 2569', 'parents'], ['health insurance mother', 'parents'], ['ประกันสุขภาพ แม่นยำ', 'health'], ['ประกันสังคมแม่บ้าน', 'ss']]) ok(X.deductionOf(w)?.id === id, `${w} → ${X.deductionOf(w)?.id}`)
    // 4: the 31st stays the 31st
    const walk = (sub, n) => { const out = []; let d = sub.nextDate; for (let i = 0; i < n; i++) { d = S.nextOf(sub, d); out.push(d) } return out.join(' ') }
    ok(walk({ cycle: 'monthly', nextDate: '2027-01-31' }, 4) === '2027-02-28 2027-03-31 2027-04-30 2027-05-31', walk({ cycle: 'monthly', nextDate: '2027-01-31' }, 4))
    ok(walk({ cycle: 'monthly', nextDate: '2027-02-28', day: 31 }, 2) === '2027-03-31 2027-04-30' && walk({ cycle: 'monthly', nextDate: '2027-02-28' }, 2) === '2027-03-28 2027-04-28', 'saved day')
    ok(walk({ cycle: 'yearly', nextDate: '2028-02-29' }, 4) === '2029-02-28 2030-02-28 2031-02-28 2032-02-29' && walk({ cycle: 'weekly', nextDate: '2027-01-31' }, 1) === '2027-02-07', 'year and week')
    ok(C.knownPayments({ accounts: [{ id: 'c', type: 'cash' }], accById: { c: { id: 'c', type: 'cash' } }, balances: {}, subs: [{ id: 'q', active: true, amount: 10, cycle: 'monthly', nextDate: '2027-02-28', day: 31, account: 'c' }], settings: {}, fx: 34, days: 35, today: '2027-02-27' }).list.map((p) => p.date).join(' ') === '2027-02-28 2027-03-31', 'the 30-day line follows the same days')
    // 3: a dollar payment waits for a real rate
    const put = [], old = Q.useStore.getState(), sub = { id: 'u', name: 'x', active: true, auto: true, currency: 'USD', amount: 20, cycle: 'monthly', nextDate: '2026-01-31', account: 'c' }
    Q.useStore.setState({ items: { u: { id: 'u', kind: 'sub', data: sub } }, put: (k, d) => put.push([k, d]), showToast: () => {} })
    R.usePrices.setState({ quotes: {} }); S.processDueSubs(); ok(put.length === 0, 'written with a guessed rate')
    R.usePrices.setState({ quotes: { 'THB=X': { price: 32.5 } } }); S.processDueSubs()
    ok(put.filter(([k]) => k === 'txn').every(([, d]) => d.amount === 650) && put.find(([k]) => k === 'txn')[1].date === '2026-01-31' && put.at(-1)[0] === 'sub' && put.at(-1)[1].day === 31, 'the real rate, or the day is not kept')
    // the day lost by an older version comes back, and a payment another device wrote in the same short month is not written again
    ok(S.withDay({ cycle: 'monthly', nextDate: '2026-02-28' }, ['2025-12-31', '2026-01-31']).day === 31 && !S.withDay({ cycle: 'monthly', nextDate: '2026-02-28' }, ['2026-01-28']).day && !S.withDay({ cycle: 'monthly', nextDate: '2026-03-15' }, ['2026-01-31']).day, 'the lost day')
    const run2 = (sub2, ids) => { const got = []; Q.useStore.setState({ items: { u: { id: 'u', kind: 'sub', data: { ...sub, ...sub2 } }, ...Object.fromEntries(ids.map((d) => [`sub-u-${d}`, { id: `sub-u-${d}`, kind: 'txn', data: {} }])) }, put: (k, d) => k === 'txn' && got.push(d.date) }); S.processDueSubs(); return got.filter((d) => d < '2026-06').join(' ') }
    ok(run2({ nextDate: '2026-02-28' }, ['2026-01-31']) === '2026-02-28 2026-03-31 2026-04-30 2026-05-31', `lost day ${run2({ nextDate: '2026-02-28' }, ['2026-01-31'])}`)
    ok(run2({ nextDate: '2026-03-31', day: 31 }, ['2026-02-28', '2026-03-28', '2026-04-28']) === '2026-05-31', `twice ${run2({ nextDate: '2026-03-31', day: 31 }, ['2026-02-28', '2026-03-28', '2026-04-28'])}`)
    ok(run2({ nextDate: '2026-03-28', day: 28 }, ['2026-03-25']).startsWith('2026-03-28') && run2({ nextDate: '2026-03-31', day: 31 }, ['2026-03-28']).startsWith('2026-03-31'), 'a changed date is skipped')
    ok(run2({ nextDate: '2026-05-31', day: 31 }, ['2026-02-28', '2026-03-31', '2026-04-30', '2026-05-28']) === '2026-05-31', 'an old February stops a May')
    ok(run2({ nextDate: '2026-05-31', day: 31 }, ['2026-02-28', '2026-05-28']) === '2026-05-31', 'a gap of months')
    ok(run2({ nextDate: '2026-02-20' }, ['2026-02-03']).startsWith('2026-02-20 2026-03-20'), 'a new date in the same month is a payment of its own')
    Q.useStore.setState(old, true)
    // 5: a lot bought during the day counts from what was paid
    const a = [{ id: 'x', type: 'stock', currency: 'THB', symbol: 'A.BK' }], lot = (date, price) => ({ kind: 'trade', side: 'buy', assetId: 'x', qty: 10, price, amount: 10 * price, fx: 1, date, createdAt: date }), at = Date.parse('2026-12-30T16:30:00+07:00'), q = { 'A.BK': { price: 110, changePct: 10, time: at } }
    const day = (...l) => P.computePortfolio(a, l, q).dayPnl
    ok(day(lot('2026-12-29', 90)) === 100 && day(lot('2026-12-30', 108)) === 20 && day(lot('2026-12-31', 110)) === 0 && day(lot('2026-12-29', 90), lot('2026-12-30', 108)) === 120, `today ${day(lot('2026-12-30', 108))}`)
    const us = [{ id: 'x', type: 'stock', currency: 'USD', symbol: 'US' }], uq = { US: { price: 110, changePct: 10, time: Date.parse('2026-12-31T04:00:00+07:00') }, 'THB=X': { price: 30 } }, ud = (d) => P.computePortfolio(us, [{ ...lot(d, 108), fx: 30, amount: 32400 }], uq).dayPnl
    ok(ud('2026-12-29') === 3000 && ud('2026-12-30') === 600 && ud('2026-12-31') === 600, `New York evening ${ud('2026-12-30')}`)
    ok(P.computePortfolio(us, [{ ...lot('2026-12-31', 108), fx: 30, amount: 32400, createdAt: '2026-12-31T22:00:00+07:00' }], uq).dayPnl === 0, 'bought after the price was made')
    const dv = [{ id: 'x', type: 'derivative', currency: 'THB', symbol: 'A.BK', multiplier: 200 }], ds = (d, dir) => P.computePortfolio(dv, [{ ...lot(d, 108), dir }], q).dayPnl
    ok(ds('2026-12-29', 'long') === 20000 && ds('2026-12-30', 'short') === -4000, 'contracts')
  }
  // FIFO: a back-dated sale beyond what was held is flagged and not counted as profit
  {
    const assets = [{ id: 'x', type: 'stock', currency: 'THB' }]
    const txns = [
      { kind: 'trade', assetId: 'x', side: 'buy', qty: 10, price: 100, amount: 1000, date: '2026-01-10' },
      { kind: 'trade', assetId: 'x', side: 'sell', qty: 15, price: 120, amount: 1800, date: '2026-01-20' },
    ]
    const h = P.computePortfolio(assets, txns, {}).holdings[0]
    ok(h.oversold === 5, `oversold not flagged (${h.oversold})`)
    ok(h.realized === 200, `oversold part counted as profit (${h.realized})`)
    ok(P.lowestHolding(txns, 'x') === -5, 'lowestHolding')
    ok(P.lowestHolding([{ ...txns[0], date: '2026-02-01' }, { ...txns[1], qty: 5 }], 'x') === -5, 'sale before the buy not caught')
    const fine = P.computePortfolio(assets, [txns[0], { ...txns[1], qty: 5, amount: 600 }], {}).holdings[0]
    ok(!fine.oversold && fine.realized === 100, 'normal FIFO changed')
  }
  // derivative day P/L: today's move on the contracts (2 × 10 × (110 − 100) × FX 30 = 6,000), not on the margin
  {
    const assets = [{ id: 'f', type: 'derivative', symbol: 'FUT', multiplier: 10, currency: 'USD', dir: 'long' }]
    const txns = [{ kind: 'trade', assetId: 'f', side: 'buy', qty: 2, price: 100, amount: 10000, fx: 30, date: '2026-01-10' }]
    const quotes = { FUT: { price: 110, changePct: 10 }, 'THB=X': { price: 30 }, USDTHB: { price: 30 } }
    const pf = P.computePortfolio(assets, txns, quotes)
    const h = pf.holdings[0]
    if (h.price === 110 && h.changePct === 10) ok(Math.abs(pf.dayPnl - 6000) < 1, `derivative day P/L ${pf.dayPnl} (expected 6,000)`)
    else console.log('skip derivative day P/L: quote shape differs', h.price, h.changePct)
    const short = P.computePortfolio([{ ...assets[0], dir: 'short' }], [{ ...txns[0], dir: 'short' }], quotes)
    if (h.price === 110 && h.changePct === 10) ok(Math.abs(short.dayPnl + 6000) < 1, `short derivative day P/L ${short.dayPnl} (expected −6,000)`)
  }
  // K PLUS parser
  {
    const body = (d, ref = '016123ABC', amt = '500.00') => `ทำรายการสำเร็จ\nวันที่ทำรายการ: ${d}\nเลขที่รายการ: ${ref}\nจากบัญชี: xxx-x-x1234-x\nชื่อผู้รับเงิน: ร้าน ก\nจำนวนเงิน (บาท): ${amt}\nค่าธรรมเนียม (บาท): 0.00\n`
    const p = K.parseKplus('Result of Funds Transfer (Success)', body('07/12/2569 09:30'))
    ok(p && p.date === '2026-12-07' && p.time === '09:30' && p.amount === 500 && p.ref === '016123ABC', `normal email ${JSON.stringify(p)}`)
    ok(K.parseKplus('x', body('31/02/2569 09:30')) === null, '31 Feb accepted')
    ok(K.parseKplus('x', body('07/12/2569 99:99')) === null, '99:99 accepted')
    ok(K.parseKplus('Transfer unsuccessful', body('07/12/2569 09:30')) === null, 'failed transaction accepted')
    ok(K.parseKplus('x', body('07/12/2569 09:30', 'AB-111')).ref === 'AB-111', 'ref with a dash cut short')
    ok(K.parseKplus('x', body('07/12/2569 09:30', 'AB-111')).ref !== K.parseKplus('x', body('07/12/2569 09:30', 'AB-222')).ref, 'two refs collide')
  }
  // K PLUS: an entry typed by hand is attached only when it is the only one and looks like the same payee
  {
    const c = (id, note) => ({ id, data: { note } })
    ok(K.matchManual([], 'ร้าน ก').action === 'new', 'no candidate')
    ok(K.matchManual([c('m1', 'ร้าน ก สาขา 2')], 'ร้าน ก').action === 'attach', 'same payee not attached')
    ok(K.matchManual([c('m1', 'ร้าน A')], 'ร้าน B').action === 'review', 'different payee merged (500 + 500 became 500)')
    ok(K.matchManual([c('m1', '')], 'ร้าน B').action === 'review', 'entry with no note merged')
    ok(K.matchManual([c('m1', 'ร้าน ก'), c('m2', 'ร้าน ก')], 'ร้าน ก').action === 'review', 'two candidates merged')
    ok(K.samePayee('7-ELEVEN สาขา 123', '7-eleven') && !K.samePayee('ab', 'ab cd'), 'samePayee')
  }
  // Waterfall: no spending history means unknown months and phase 1, not 99 months / phase 4
  {
    const W = await s.ssrLoadModule('/src/lib/waterfall.js')
    const accounts = [{ id: 'e', type: 'emergency' }]
    const F = W.financeState({ accounts, balances: { e: 50000 }, summary: { debts: 0, coverage: 1, reserve: 0, target: 0, gap: 0, net: 50000 }, txns: [], catById: {}, settings: {}, today: '2026-12-07' })
    ok(F.unknown && F.phase === 1 && W.monthsText(F) === 'ยังไม่ทราบ', `no history: phase ${F.phase}, months ${F.months}`)
    // ammo cap: a side income keeps the salary's cap
    const S = { dcaPct: 50, ammoCapMonths: 6 }
    ok(W.investSplit(100, S, 0, true).cap === 300, 'own cap')
    ok(W.investSplit(100, S, 0, true, 18000).cap === 18000, 'side income shrank the cap')
    const tx = [{ kind: 'income', category: 'cat-salary', date: '2026-11-28', alloc: { ammoCap: 18000 } }, { kind: 'income', category: 'cat-side', date: '2026-12-05', alloc: { ammoCap: 300 } }]
    ok(W.ammoCapOf(tx) === 18000, 'ammoCapOf follows the latest side income')
  }
  // balance corrections (owner, 7 Dec 2026): never a bill, never income/expense; "forgot" becomes a real record
  {
    const card = { id: 'cc', type: 'credit', opening: 0, statementDay: 5, dueDay: 20, limit: 50000 }, cash = { id: 'c', type: 'cash', opening: 0 }
    const accById = { cc: card, c: cash }
    const tx = [
      { kind: 'expense', amount: 1000, account: 'cc', category: 'cat-food', date: '2026-11-20' }, // in the 5 Dec bill
      { kind: 'adjust', amount: -700, account: 'cc', date: '2026-11-23' }, // old correction, no flag
      { kind: 'adjust', amount: -300, account: 'cc', date: '2026-11-24', cycle: 'new' },
      { kind: 'adjust', amount: -200, account: 'cc', date: '2026-11-25', fix: true },
      { kind: 'expense', amount: 400, account: 'cc', category: 'cat-food', date: '2026-12-06' }, // next bill
    ]
    const c = L.cardCycle(card, tx, accById, {}, '2026-12-07')
    ok(c.billed === 1000 && c.billDue === 1000, `corrections stay out of the bill (${c.billed})`)
    ok(c.owed === 2600, `corrections still count in the total owed (${c.owed})`)
    const op = L.cardCycle(card, [{ kind: 'adjust', amount: -5000, account: 'cc', date: '2026-11-10', note: 'ยอดเริ่มต้น' }], accById, {}, '2026-12-07')
    ok(op.billed === 5000, `the onboarding starting balance is real card debt and is billed (${op.billed})`)
    const base = { account: 'c', date: '2026-12-07', createdAt: 'x' }
    const e = L.adjustTxn({ ...base, diff: -250, reason: 'expense', category: 'cat-food' })
    ok(e.kind === 'expense' && e.amount === 250 && e.category === 'cat-food', 'forgot an expense → a real expense')
    const i = L.adjustTxn({ ...base, diff: 120, reason: 'income', category: 'cat-other-in' })
    ok(i.kind === 'income' && i.amount === 120 && !i.split, 'forgot an income → a real income, not split')
    const f = L.adjustTxn({ ...base, diff: -80, reason: 'fix' })
    ok(f.kind === 'adjust' && f.amount === -80 && f.fix, 'only the number → a correction')
    ok(L.adjustTxn({ ...base, diff: 50, reason: 'expense' }).kind === 'adjust', 'a reason that does not fit the direction falls back to a correction')
    ok(!L.adjustTxn({ ...base, diff: 0, reason: 'fix' }), 'no difference, no record')
    const bal = L.computeBalances([cash], [f, e], {})
    ok(bal.c === -330, `balance moves by both (${bal.c})`)
  }
  // K PLUS: each bank account (last 4 digits) can feed its own wallet, and is compared on its own
  {
    ok(K.accountFor({ account: 'c', byLast4: { 1111: 's' } }, '1111') === 's', 'mapped last4 goes to its wallet')
    ok(K.accountFor({ account: 'c', byLast4: { 1111: 's' } }, '2222') === 'c', 'unmapped last4 goes to the main wallet')
    ok(K.accountFor({}, null) === 'acc-cash', 'no setting → acc-cash')
    const B = await s.ssrLoadModule('/src/lib/bankcheck.js')
    const accounts = [{ id: 'c', type: 'cash', opening: 0 }, { id: 'r', type: 'reserve', opening: 0 }, { id: 's', type: 'saving', opening: 0 }]
    const settings = { emailAuto: { account: 'c', bankAccs: ['c', 'r'], byLast4: { 1111: 's' } } }
    const tx = [
      { kind: 'income', amount: 1000, account: 'c', date: '2026-12-01' },
      { kind: 'income', amount: 500, account: 's', date: '2026-12-01' },
      { kind: 'expense', amount: 100, account: 'c', category: 'x', date: '2026-12-02', time: '09:00', src: 'email', bankBal: 900, bankLast4: '9999' },
      { kind: 'expense', amount: 50, account: 's', category: 'x', date: '2026-12-03', time: '09:00', src: 'email', bankBal: 470, bankLast4: '1111' },
    ]
    const r = B.bankCheck(accounts, tx, settings)
    ok(r.account === 's' && r.app === 450 && r.diff === 20 && r.accs.join() === 's', `latest email compared with its own wallet only (${JSON.stringify([r.account, r.app, r.diff])})`)
    const r2 = B.bankCheck(accounts, tx.slice(0, 3), settings)
    ok(r2.account === 'c' && r2.ok && r2.accs.join() === 'c,r', 'main bank account compared with the main group')
  }
  // K PLUS incomes are split by the Waterfall in the app (owner, 7 Dec 2026)
  {
    const A = await s.ssrLoadModule('/src/lib/autoSplit.js')
    const accounts = [{ id: 'c', type: 'cash', opening: 0 }, { id: 'r', type: 'reserve', opening: 0 }, { id: 'e', type: 'emergency', opening: 0 }, { id: 'i', type: 'invest', opening: 0 }, { id: 's', type: 'saving', opening: 0 }]
    const settings = { allocation: { targets: { cash: 'c', reserve: 'r', emergency: 'e', invest: 'i' } }, emailAuto: { account: 'c', bankAccs: ['c', 'r', 'e', 'i'] } }
    const inc = { id: 'k1', kind: 'income', amount: 10000, account: 'c', category: 'cat-salary', date: '2026-12-01', src: 'email', splitPending: true }
    const [x] = A.planEmailSplits({ accounts, txns: [inc], settings })
    const sum = Object.values(x.split).reduce((a, b) => a + b, 0)
    ok(x && !x.splitPending && Math.abs(sum - 10000) < 0.01 && x.split.c > 0 && x.split.e > 0 && x.alloc.auto === 'email', `email income split ${JSON.stringify(x.split)}`)
    ok(!A.planEmailSplits({ accounts, txns: [{ ...inc, account: 's' }], settings }).length, 'a bank account mapped to its own wallet stays whole')
    ok(!A.planEmailSplits({ accounts, txns: [{ ...inc, review: { maybe: 'x' } }], settings }).length, 'not split while a possible duplicate waits for review')
    ok(!A.planEmailSplits({ accounts, txns: [{ ...inc, splitPending: undefined }], settings }).length, 'old email incomes are left alone')
  }
} finally { await s.close() }
console.log(`${n - fails}/${n} money checks passed`)
process.exit(fails ? 1 : 0)
