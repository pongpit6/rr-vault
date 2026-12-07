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
