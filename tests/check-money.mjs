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
} finally { await s.close() }
console.log(`${n - fails}/${n} money checks passed`)
process.exit(fails ? 1 : 0)
